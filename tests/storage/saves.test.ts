import 'fake-indexeddb/auto';
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import { openDB } from 'idb';
import { gzipSync } from 'node:zlib';
import { serialize } from '../../src/engine/save';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { exportToFile, importFromFile } from '../../src/storage/file';
import {
  cleanTemporaries, closeStorage, keepCopy, createGame, deleteGame, deleteSave, listGames, listSaves, MAX_GAMES, MAX_MANUAL,
  readPacked, readSave, setClock, storageEstimate, writePacked, writeSave,
} from '../../src/storage/saves';
import { isoFromDay } from '../../src/engine/calendar';
import type { World } from '../../src/engine/types';
import { mkWorld } from '../engine/helpers';

let time: number;
let w1: World;
let w2: World;

beforeEach(() => {
  closeStorage();
  globalThis.indexedDB = new IDBFactory();
  time = 1000;
  setClock(() => (time += 1));
  w1 = mkWorld(1);
  w2 = mkWorld(2);
  w2.day += 100;
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const realPut = IDBObjectStore.prototype.put;

/** Makes the next write of a save fail: of the temporary record, or of the slot itself. */
function failNextPut(at: 'temporary' | 'slot' = 'temporary'): void {
  let failed = false;
  vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, value, key) {
    const slot = (value as { slot?: unknown }).slot;
    const isTemporary = typeof slot === 'string' && slot.startsWith('tmp');
    if (!failed && this.name === 'saves' && isTemporary === (at === 'temporary')) {
      failed = true;
      if (at === 'temporary') throw new DOMException('full', 'QuotaExceededError');
      const request = realPut.call(this, value, key);
      this.transaction.abort();
      return request;
    }
    return realPut.call(this, value, key);
  });
}

/** Leaves behind what a tab closed half way through a write would. */
async function strand(gameId: string, slot: number | 'auto'): Promise<void> {
  const db = await openDB('venture-game');
  await db.put('saves', { gameId, slot: `tmp:${slot}`, data: new ArrayBuffer(8) });
  db.close();
}

/** What is really in the store, temporary records included. */
async function storedSlots(): Promise<unknown[]> {
  const db = await openDB('venture-game');
  const keys = await db.getAllKeys('saves');
  db.close();
  return keys.map((key) => (key as unknown[])[1]);
}

describe('games', () => {
  it('enforces limits', async () => {
    for (let i = 0; i < MAX_GAMES; i++) await createGame(`g${i}`);
    await expect(createGame('g11')).rejects.toThrow('tooManyGames');
    await expect(createGame('g11')).rejects.toMatchObject({ code: 'tooManyGames' });
    expect(await listGames()).toHaveLength(10);
  });

  it('are created with an id of their own', async () => {
    const a = await createGame('a');
    const b = await createGame('b');
    expect(a.id).not.toBe(b.id);
    expect(a).toMatchObject({ name: 'a', createdAt: 1001, lastPlayedAt: 1001, netWorth: 0, dateIso: '' });
  });

  it('are listed with the most recently played first', async () => {
    const a = await createGame('a');
    await createGame('b');
    expect((await listGames()).map((g) => g.name)).toEqual(['b', 'a']);
    await writeSave(a.id, 'auto', w1, 'x');
    expect((await listGames()).map((g) => g.name)).toEqual(['a', 'b']);
  });

  it('are brought up to date by a save', async () => {
    const { id, createdAt } = await createGame('a');
    const meta = await writeSave(id, 1, w2, 'first', 123_00);
    expect(meta).toMatchObject({
      gameId: id, slot: 1, label: 'first', dateIso: isoFromDay(w2.day), savedAt: createdAt + 1,
    });
    expect(meta.bytes).toBeGreaterThan(0);
    expect((await listGames())[0]).toEqual({
      id, name: 'a', createdAt, lastPlayedAt: meta.savedAt, dateIso: meta.dateIso, netWorth: 123_00, seed: w2.seed,
    });
    // Without a figure, the last one stays.
    await writeSave(id, 2, w1, 'second');
    expect((await listGames())[0]).toMatchObject({ netWorth: 123_00, dateIso: isoFromDay(w1.day) });
  });

  it('are deleted with all their saves, leaving the others', async () => {
    const a = await createGame('a');
    const b = await createGame('b');
    await writeSave(a.id, 'auto', w1, 'x');
    await writeSave(a.id, 3, w1, 'x');
    await writeSave(b.id, 3, w2, 'y');
    await deleteGame(a.id);
    expect((await listGames()).map((g) => g.id)).toEqual([b.id]);
    expect(await listSaves(a.id)).toEqual([]);
    expect(await storedSlots()).toEqual([3]);
    await expect(readSave(a.id, 3)).rejects.toMatchObject({ code: 'notFound' });
  });
});

describe('saves', () => {
  let g: string;
  beforeEach(async () => {
    g = (await createGame('g')).id;
  });

  it('give back the world that was written', async () => {
    await writeSave(g, 'auto', w1, 'a');
    expect(JSON.stringify(await readSave(g, 'auto'))).toBe(JSON.stringify(w1));
  });

  it('take the world as it is when asked, whatever happens to it afterwards', async () => {
    const day = w1.day;
    const writing = writeSave(g, 1, w1, 'a');
    w1.day += 1;
    await writing;
    expect((await readSave(g, 1)).day).toBe(day);
  });

  it('are one automatic and five manual, listed in that order', async () => {
    expect(MAX_MANUAL).toBe(5);
    for (const slot of [5, 2, 'auto', 4, 1, 3] as const) await writeSave(g, slot, w1, `${slot}`);
    expect((await listSaves(g)).map((s) => s.slot)).toEqual(['auto', 1, 2, 3, 4, 5]);
    for (const slot of [0, 6, 'tmp:1'] as const) {
      await expect(writeSave(g, slot as 1, w1, 'x')).rejects.toThrow(RangeError);
    }
  });

  it('can be written packed, and read back as they are stored', async () => {
    const data = await (await exportToFile(w2, 'x')).arrayBuffer();
    const packed = { data, day: w2.day, dateIso: isoFromDay(w2.day), seed: 9, netWorth: 7, worth: { low: 5, high: 9, exact: false }, cash: 0, monthsInRed: 0, gameOver: false, hasRealNames: false };
    const meta = await writePacked(g, 1, packed, 'a');
    expect(meta).toMatchObject({ slot: 1, label: 'a', dateIso: packed.dateIso, bytes: data.byteLength });
    expect(await listSaves(g)).toEqual([meta]);
    expect((await listGames())[0]).toMatchObject({ netWorth: 7, worth: packed.worth, seed: 9, dateIso: packed.dateIso });
    expect(JSON.stringify(await readSave(g, 1))).toBe(JSON.stringify(w2));
    expect(new Uint8Array(await (await readPacked(g, 1)).arrayBuffer())).toEqual(new Uint8Array(data));
    await expect(readPacked(g, 2)).rejects.toMatchObject({ code: 'notFound' });
  });

  it('are listed without reading what is in them', async () => {
    await writeSave(g, 1, w1, 'a');
    const getAll = vi.spyOn(IDBObjectStore.prototype, 'getAll');
    const get = vi.spyOn(IDBObjectStore.prototype, 'get');
    expect(await listSaves(g)).toHaveLength(1);
    expect(getAll).not.toHaveBeenCalled();
    expect(get).not.toHaveBeenCalled();
  });

  it('are overwritten, one per slot', async () => {
    await writeSave(g, 1, w1, 'a');
    await writeSave(g, 1, w2, 'b');
    expect(await listSaves(g)).toMatchObject([{ slot: 1, label: 'b' }]);
    expect(await storedSlots()).toEqual([1]);
    expect((await readSave(g, 1)).day).toBe(w2.day);
  });

  it('end up as last asked when written together', async () => {
    const first = writeSave(g, 'auto', w1, 'a');
    const second = writeSave(g, 'auto', w2, 'b');
    await Promise.all([first, second]);
    expect(await listSaves(g)).toMatchObject([{ label: 'b' }]);
  });

  it('can be deleted one at a time', async () => {
    await writeSave(g, 1, w1, 'a');
    await writeSave(g, 2, w1, 'b');
    await deleteSave(g, 1);
    expect((await listSaves(g)).map((s) => s.slot)).toEqual([2]);
    await expect(readSave(g, 1)).rejects.toMatchObject({ code: 'notFound' });
  });

  it('deleted right after being asked for stay deleted', async () => {
    const writing = writeSave(g, 1, w1, 'a');
    const deleting = deleteSave(g, 1);
    await Promise.all([writing, deleting]);
    expect(await storedSlots()).toEqual([]);
  });

  it('tell a delete the browser refuses as a storage error', async () => {
    await writeSave(g, 1, w1, 'a');
    vi.spyOn(IDBObjectStore.prototype, 'delete').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    await expect(deleteSave(g, 1)).rejects.toMatchObject({ name: 'StorageError', code: 'storageFull' });
    vi.restoreAllMocks();
    expect(await storedSlots()).toEqual([1]);
  });

  it('reject, rather than throw, when the world cannot be written', async () => {
    const loop = w1 as unknown as { self: unknown };
    loop.self = loop;
    let result: Promise<unknown> | undefined;
    expect(() => (result = writeSave(g, 1, w1, 'a'))).not.toThrow();
    await expect(result).rejects.toThrow(TypeError);
  });

  it('never hold the temporary record and the new slot at once when swapping', async () => {
    const held: unknown[][] = [];
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, value, key) {
      if (this.name === 'saves' && (value as { slot: unknown }).slot === 1) {
        const keys = this.getAllKeys();
        keys.addEventListener('success', () => held.push(keys.result as unknown[]));
      }
      return realPut.call(this, value, key);
    });
    await writeSave(g, 1, w1, 'a');
    expect(held).toEqual([[]]);
  });

  it('left half written are not listed, and go with their slot or their game', async () => {
    await writeSave(g, 1, w1, 'a');
    await strand(g, 1);
    await strand(g, 2);
    expect((await listSaves(g)).map((s) => s.slot)).toEqual([1]);
    await deleteSave(g, 1);
    expect(await storedSlots()).toEqual(['tmp:2']);
    await deleteGame(g);
    expect(await storedSlots()).toEqual([]);
  });

  it('left half written can all be cleared, leaving the others', async () => {
    const other = (await createGame('other')).id;
    await writeSave(g, 'auto', w1, 'a');
    await writeSave(other, 3, w1, 'b');
    await strand(g, 'auto');
    await strand(other, 5);
    expect(await cleanTemporaries()).toBe(2);
    expect((await storedSlots()).sort()).toEqual([3, 'auto']);
    expect(await cleanTemporaries()).toBe(0);
  });

  it('cannot belong to a game that is not there', async () => {
    await expect(writeSave('nobody', 1, w1, 'a')).rejects.toMatchObject({ code: 'notFound' });
    expect(await storedSlots()).toEqual([]);
  });

  it.each(['temporary', 'slot'] as const)(
    'keeps the old save when writing the %s record fails',
    async (at) => {
      await writeSave(g, 1, w1, 'a', 5);
      const before = await listGames();
      failNextPut(at);
      await expect(writeSave(g, 1, w2, 'b', 9)).rejects.toThrow('storageFull');
      expect((await readSave(g, 1)).day).toBe(w1.day);
      expect(await listSaves(g)).toMatchObject([{ label: 'a' }]);
      expect(await listGames()).toEqual(before);
      expect(await storedSlots()).toEqual([1]);
      // The next write goes through.
      await writeSave(g, 1, w2, 'b');
      expect((await readSave(g, 1)).day).toBe(w2.day);
    },
  );

  it('that are damaged give a typed error', async () => {
    await writeSave(g, 1, w1, 'a');
    const db = await openDB('venture-game');
    const record = await db.get('saves', [g, 1]);
    await db.put('saves', { ...record, data: record.data.slice(0, 40) });
    db.close();
    await expect(readSave(g, 1)).rejects.toMatchObject({ name: 'SaveError', code: 'corrupt' });
  });

  it('are left untouched by the import of a wrong file', async () => {
    await writeSave(g, 1, w1, 'a');
    await expect(importFromFile(new Blob(['hello']))).rejects.toMatchObject({ code: 'corrupt' });
    expect(await listSaves(g)).toHaveLength(1);
  });
});

describe('places', () => {
  const packed = (w: World) => ({
    data: new Uint8Array(gzipSync(serialize(w))).buffer, day: w.day, dateIso: isoFromDay(w.day), seed: 9, netWorth: 0, worth: { low: 0, high: 0, exact: true }, cash: 0, monthsInRed: 0,
    gameOver: false, hasRealNames: false,
  });
  let g: string;
  beforeEach(async () => {
    g = (await createGame('g')).id;
  });

  it('that no longer hold what was expected are left alone', async () => {
    const first = await writePacked(g, 1, packed(w1), 'a', { expected: null });
    await expect(writePacked(g, 1, packed(w2), 'b', { expected: null })).rejects.toMatchObject({ code: 'changed' });
    await expect(writePacked(g, 1, packed(w2), 'b', { expected: 5 })).rejects.toMatchObject({ code: 'changed' });
    expect(await listSaves(g)).toEqual([first]);
    expect(await storedSlots()).toEqual([1]);
    await writePacked(g, 1, packed(w2), 'b', { expected: first.savedAt });
    expect((await readSave(g, 1)).day).toBe(w2.day);
  });

  it('take a copy of a save only where there is nothing, with its own date', async () => {
    await writeSave(g, 1, w2, 'mio');
    await writeSave(g, 'auto', w1, '');
    const auto = (await listSaves(g))[0]!;
    const before = await listGames();
    const copy = { data: packed(w1).data, dateIso: auto.dateIso, savedAt: auto.savedAt };
    expect(await keepCopy(g, copy, 'Prima')).toMatchObject({ slot: 2, label: 'Prima', savedAt: auto.savedAt, dateIso: auto.dateIso });
    expect((await readSave(g, 2)).day).toBe(w1.day);
    expect(await listGames()).toEqual(before);
    for (const n of [3, 4, 5]) expect(await keepCopy(g, copy, 'Prima')).toMatchObject({ slot: n });
    expect(await keepCopy(g, copy, 'Prima')).toBeNull();
    expect((await listSaves(g)).find((s) => s.slot === 1)).toMatchObject({ label: 'mio' });
  });

  it('of an imported game do not make it the last one played', async () => {
    const other = await createGame('importata', { isPlayed: false });
    await writePacked(other.id, 'auto', packed(w1), '', { isPlayed: false });
    expect((await listGames()).map((x) => x.name)).toEqual(['g', 'importata']);
    await writePacked(other.id, 'auto', packed(w2), '');
    expect((await listGames()).map((x) => x.name)).toEqual(['importata', 'g']);
  });
});

it('a database of the first version keeps its games', async () => {
  const old = await openDB('venture-game', 1, {
    upgrade(db) {
      db.createObjectStore('games', { keyPath: 'id' });
      db.createObjectStore('saves', { keyPath: ['gameId', 'slot'] });
    },
  });
  const day = isoFromDay(w1.day);
  await old.put('games', { id: 'x', name: 'Vecchia', createdAt: 1, lastPlayedAt: 1, dateIso: day, netWorth: 5 });
  await old.put('saves', {
    gameId: 'x', slot: 2, savedAt: 1, dateIso: day, label: 'nota', bytes: 9,
    data: new Uint8Array(gzipSync(serialize(w1))).buffer,
  });
  old.close();
  expect(await listGames()).toMatchObject([{ name: 'Vecchia' }]);
  expect(await listSaves('x')).toEqual([{ gameId: 'x', slot: 2, savedAt: 1, dateIso: day, label: 'nota', bytes: 9 }]);
  expect((await readSave('x', 2)).day).toBe(w1.day);
});

describe('the browser', () => {
  it('is asked once to keep the storage, and may refuse', async () => {
    const persist = vi.fn(() => Promise.reject(new Error('no')));
    vi.stubGlobal('navigator', { storage: { persist } });
    const { id } = await createGame('g');
    await writeSave(id, 1, w1, 'a');
    await writeSave(id, 2, w1, 'b');
    expect(persist).toHaveBeenCalledTimes(1);
  });

  it('tells how much space is used, where it can', async () => {
    vi.stubGlobal('navigator', { storage: { estimate: async () => ({ usage: 5, quota: 100 }) } });
    expect(await storageEstimate()).toEqual({ usage: 5, quota: 100 });
    vi.stubGlobal('navigator', {});
    expect(await storageEstimate()).toBeNull();
    vi.stubGlobal('navigator', { storage: { estimate: () => Promise.reject(new Error('no')) } });
    expect(await storageEstimate()).toBeNull();
  });

  it('that refuses to open a database gives a typed error', async () => {
    vi.spyOn(globalThis.indexedDB, 'open').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    await expect(listGames()).rejects.toMatchObject({ code: 'unavailable' });
    vi.restoreAllMocks();
    expect(await listGames()).toEqual([]);
  });
});
