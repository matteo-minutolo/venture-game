import { gunzipSync } from 'node:zlib';
import { describe, expect, it, vi } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { syncBoard } from '../../src/engine/board';
import { issueShares } from '../../src/engine/captable';
import { loadDataPack } from '../../src/engine/datapack';
import { openMotion } from '../../src/engine/governance';
import { transfer } from '../../src/engine/ledger';
import { overlayIdentities } from '../../src/engine/overlay';
import { SaveError, serialize } from '../../src/engine/save';
import { WORLD } from '../../src/engine/types';
import type { Identities } from '../../src/engine/types';
import { createWorld } from '../../src/engine/worldgen';
import { SimClient } from '../../src/worker/client';
import { createSimHandler } from '../../src/worker/handler';
import { importFromFile } from '../../src/storage/file';
import type { RescueCopy } from '../../src/storage/file';
import { writePacked } from '../../src/storage/saves';
import type { PackedWorld } from '../../src/storage/saves';
import type { FromWorker, ToWorker } from '../../src/worker/protocol';
import { PLAYER } from './helpers';

const OPTIONS = { seed: 1, scale: 0.02 };

function setup() {
  const sent: FromWorker[] = [];
  const handler = createSimHandler((m) => sent.push(m));
  const ticks = () => sent.filter((m) => m.t === 'tick');
  return { sent, handler, ticks };
}

function started() {
  const s = setup();
  s.handler.handle({ t: 'new', options: OPTIONS, player: null });
  return s;
}

/** A clock that moves forward every time it is read. */
function clock(step: number) {
  let t = 0;
  return () => (t += step);
}

describe('sim handler', () => {
  it('answers new with ready and a first tick', () => {
    const { sent } = started();
    expect(sent.map((m) => m.t)).toEqual(['ready', 'tick']);
    expect(sent[1]).toMatchObject({ autoPaused: false, header: { dateIso: '2027-01-01', cash: 0 } });
  });

  it('starts a game with a player, who can look at and do things', () => {
    const { handler, sent } = setup();
    handler.handle({ t: 'new', options: OPTIONS, player: PLAYER });
    expect(sent.at(-1)).toMatchObject({ t: 'tick', header: { cash: 500_000_00, gameOver: false } });
    handler.handle({ t: 'command', rid: 1, cmd: { c: 'setLifestyle', level: 0 } });
    ['character', 'portfolio', 'deals', 'overview'].forEach((q, i) =>
      handler.handle({ t: 'query', rid: 2 + i, q, args: [] }));
    expect(sent.filter((m) => m.t === 'reply')).toMatchObject([
      { rid: 1, ok: true, value: { ok: true } },
      { rid: 2, ok: true, value: { name: 'Anna Bruni', lifestyle: 0 } },
      { rid: 3, ok: true, value: [] },
      { rid: 4, ok: true, value: { myOffers: [] } },
      { rid: 5, ok: true, value: { warnings: [] } },
    ]);
  });

  it('starts nothing for an impossible player', () => {
    const { handler, sent } = setup();
    const player = { ...PLAYER, age: 5 };
    expect(() => handler.handle({ t: 'new', options: OPTIONS, player })).toThrow();
    expect(sent).toEqual([]);
    expect(handler.world).toBeNull();
  });

  it('answers queries, and refuses unknown names', () => {
    const { handler, sent } = started();
    handler.handle({ t: 'query', rid: 1, q: 'rankings', args: ['companies', 3] });
    handler.handle({ t: 'query', rid: 2, q: 'nope', args: [] });
    handler.handle({ t: 'query', rid: 3, q: 'toString', args: [] });
    handler.handle({ t: 'query', rid: 4, q: 'company', args: [-1] });
    const replies = sent.filter((m) => m.t === 'reply');
    expect(replies.map((m) => [m.rid, m.ok])).toEqual([[1, true], [2, false], [3, false], [4, false]]);
    expect(replies[0]).toMatchObject({ value: { rows: [{ rank: 1 }, { rank: 2 }, { rank: 3 }], me: null } });
  });

  it('answers about a person, the fame ranking and a board before and after a deal', () => {
    const { handler, sent } = setup();
    handler.handle({ t: 'new', options: OPTIONS, player: PLAYER });
    handler.handle({ t: 'query', rid: 1, q: 'fameRanking', args: [5] });
    const ranking = (sent.at(-1) as { value: { rows: { id: number; name: string }[]; me: { name: string }; total: number } }).value;
    expect(ranking.rows).toHaveLength(5);
    expect(ranking.me.name).toBe('Anna Bruni');
    handler.handle({ t: 'query', rid: 2, q: 'person', args: [ranking.rows[0]!.id] });
    expect(sent.at(-1)).toMatchObject({ rid: 2, ok: true, value: { id: ranking.rows[0]!.id, name: ranking.rows[0]!.name, alive: true } });
    handler.handle({ t: 'query', rid: 3, q: 'person', args: [-1] });
    expect(sent.at(-1)).toMatchObject({ rid: 3, ok: true, value: null });
    handler.handle({ t: 'query', rid: 4, q: 'companies', args: [{}, { by: 'name', dir: 'asc' }, 0, 1] });
    const companyId = (sent.at(-1) as { value: { rows: { id: number }[] } }).value.rows[0]!.id;
    handler.handle({ t: 'query', rid: 40, q: 'company', args: [companyId] });
    const [seller] = (sent.at(-1) as { value: { holders: { holderId: number }[] } }).value.holders;
    const change = { sharesDelta: 10, viaRoundId: null, amount: 0, wantsSeat: false, otherId: seller!.holderId };
    handler.handle({ t: 'query', rid: 5, q: 'boardPreview', args: [companyId, change] });
    // The player has no seat there: whether that board is voting is not said.
    expect(sent.at(-1)).toMatchObject({ rid: 5, ok: true, value: { afterVote: null, atOnce: null } });
    // A purchase from nobody has no preview.
    handler.handle({ t: 'query', rid: 50, q: 'boardPreview', args: [companyId, { ...change, otherId: null }] });
    expect(sent.at(-1)).toMatchObject({ rid: 50, ok: true, value: null });
    handler.handle({ t: 'query', rid: 6, q: 'boardPreview', args: [-1, change] });
    expect(sent.at(-1)).toMatchObject({ rid: 6, ok: true, value: null });
    handler.handle({ t: 'query', rid: 7, q: 'company', args: [companyId] });
    expect(sent.at(-1)).toMatchObject({ rid: 7, ok: true, value: { governance: { ceo: { person: {} } }, asked: [] } });
    handler.handle({ t: 'query', rid: 8, q: 'rules', args: [] });
    expect(sent.at(-1)).toMatchObject({ rid: 8, ok: true, value: { teamCounts: true, stakePerSeat: 0.2 } });
  });

  it('answers with the profile of a company in the words that come with the game, which no save holds', () => {
    const { handler, sent } = started();
    const w = handler.world!;
    const [id] = w.companyIds;
    handler.handle({ t: 'query', rid: 1, q: 'profile', args: [id] });
    handler.handle({ t: 'query', rid: 2, q: 'profile', args: [-1] });
    const replies = sent.filter((m) => m.t === 'reply');
    expect(replies[0]).toMatchObject({
      rid: 1, ok: true,
      value: { id, status: 'live', name: w.companies[id!]!.name },
    });
    // Its story begins with the foundation, whatever followed.
    const { value } = replies[0] as { value: { line: { does: string }; story: { kind: string }[] } };
    expect(value.story[0]).toMatchObject({ kind: 'founded' });
    expect(value.line.does).toMatch(/^[a-z]/);
    expect(replies[1]).toMatchObject({ rid: 2, ok: false });
    expect(serialize(w)).not.toContain('"towns"');
  });

  it('answers a query before any game with an error', () => {
    const { handler, sent } = setup();
    handler.handle({ t: 'query', rid: 1, q: 'header', args: [] });
    expect(sent[0]).toMatchObject({ t: 'reply', rid: 1, ok: false });
  });

  it('advances at max speed for as long as the slice lasts', () => {
    const { handler } = started();
    const day = handler.world!.day;
    handler.handle({ t: 'speed', speed: 'max' });
    const now = clock(1);
    handler.runSlice(50, now);
    expect(handler.world!.day).toBeGreaterThan(day);
    expect(handler.world!.day).toBeLessThanOrEqual(day + 50);
  });

  it('never advances again once a slice has thrown, but still answers', () => {
    const { handler, sent } = started();
    const healthy = handler.world!.macro;
    handler.handle({ t: 'speed', speed: 'max' });
    Object.assign(handler.world!, { macro: null });
    expect(() => handler.runSlice(2000, clock(1))).toThrow();
    // Even if the world could go on, it may have been left half way through a day.
    handler.world!.macro = healthy;
    const { day } = handler.world!;

    handler.handle({ t: 'query', rid: 1, q: 'header', args: [] });
    expect(sent.at(-1)).toMatchObject({ t: 'reply', rid: 1, ok: true });
    for (const speed of ['max', 30] as const) {
      handler.handle({ t: 'speed', speed });
      expect(handler.running).toBe(false);
      handler.runSlice(50, clock(1));
      handler.runSlice(50, clock(1000));
    }
    expect(handler.world!.day).toBe(day);

    // Nor is a broken world changed or saved.
    handler.handle({ t: 'command', rid: 2, cmd: { c: 'setAutoPause', on: true } });
    handler.handle({ t: 'pack', rid: 4 });
    const replies = sent.filter((m) => m.t === 'reply');
    expect(replies.map((m) => [m.rid, m.ok])).toEqual([[1, true], [2, false], [4, false]]);

    // A new game is a new world.
    handler.handle({ t: 'new', options: OPTIONS, player: null });
    handler.handle({ t: 'speed', speed: 'max' });
    expect(handler.running).toBe(true);
  });

  it('advances about 7 days per second at speed 7, and none when paused', () => {
    const { handler } = started();
    const day = handler.world!.day;
    let t = 0;
    const run = () => {
      for (let i = 0; i <= 100; i++, t += 10) handler.runSlice(12, () => t);
    };
    run();
    expect(handler.world!.day).toBe(day);
    handler.handle({ t: 'speed', speed: 7 });
    run();
    expect(handler.world!.day - day).toBeGreaterThanOrEqual(6);
    expect(handler.world!.day - day).toBeLessThanOrEqual(7);
  });

  it('sends at most 10 ticks a second, plus one on a speed change', () => {
    const { handler, ticks } = started();
    handler.handle({ t: 'speed', speed: 30 });
    expect(ticks()).toHaveLength(2);
    for (let t = 0; t <= 1000; t += 10) handler.runSlice(12, () => t);
    expect(ticks().length - 2).toBeGreaterThanOrEqual(8);
    expect(ticks().length - 2).toBeLessThanOrEqual(10);
  });

  it('round-trips a command result and then ticks', () => {
    const { handler, sent } = started();
    handler.handle({ t: 'command', rid: 5, cmd: { c: 'setAutoPause', on: true } });
    expect(sent.slice(-2)).toMatchObject([
      { t: 'reply', rid: 5, ok: true, value: { ok: false, error: 'notAllowed' } },
      { t: 'tick' },
    ]);
  });

  it('loads a world as it is', () => {
    const { handler } = started();
    const other = setup();
    const world = structuredClone(handler.world!);
    other.handler.handle({ t: 'load', world });
    expect(other.sent.map((m) => m.t)).toEqual(['ready', 'tick']);
    expect(other.handler.world).toEqual(world);
  });

  it('packs the world for saving, as it was when asked, and loads it back from a file', async () => {
    const { handler, sent } = started();
    const json = serialize(handler.world!);
    handler.handle({ t: 'pack', rid: 1 });
    handler.handle({ t: 'speed', speed: 'max' });
    handler.runSlice(5, clock(1));
    expect(serialize(handler.world!)).not.toBe(json);
    await vi.waitFor(() => expect(sent.some((m) => m.t === 'reply')).toBe(true));
    const reply = sent.find((m) => m.t === 'reply')!;
    if (!reply.ok) throw new Error(reply.error);
    const packed = reply.value as PackedWorld;
    expect(packed).toMatchObject({ dateIso: '2027-01-01', netWorth: 0, cash: 0, monthsInRed: 0, gameOver: false });

    const other = setup();
    other.handler.handle({ t: 'load', world: new Blob([packed.data]) });
    await vi.waitFor(() => expect(other.sent.map((m) => m.t)).toEqual(['ready', 'tick']));
    expect(serialize(other.handler.world!)).toBe(json);
  });

  it('packs a world of many years, where more money has gone round than a number holds to the cent', async () => {
    const { handler, sent } = started();
    // What the world has paid out, here to accounts of nobody: past 90,000 billion after some 130 years.
    for (const id of [3, 4, 5]) transfer(handler.world!, WORLD, id, 4e15, 'seed');
    handler.handle({ t: 'speed', speed: 'max' });
    handler.runSlice(50, clock(1));
    handler.handle({ t: 'speed', speed: 0 });
    const json = serialize(handler.world!);
    handler.handle({ t: 'pack', rid: 1 });
    await vi.waitFor(() => expect(sent.some((m) => m.t === 'reply')).toBe(true));
    const reply = sent.find((m) => m.t === 'reply')!;
    if (!reply.ok) throw new Error(reply.error);

    const other = setup();
    other.handler.handle({ t: 'load', world: new Blob([(reply.value as PackedWorld).data]) });
    await vi.waitFor(() => expect(other.sent.map((m) => m.t)).toEqual(['ready', 'tick']));
    expect(serialize(other.handler.world!)).toBe(json);
  });

  it('refuses to pack a world that could not be loaded again', () => {
    const { handler, sent } = started();
    handler.world!.cash[handler.world!.companyIds[0]!]! += 1;
    handler.handle({ t: 'pack', rid: 1 });
    expect(sent.at(-1)).toMatchObject({ t: 'reply', rid: 1, ok: false, unfit: 'damaged', problems: [expect.stringContaining('cash')] });
  });

  /** A small world with a player and some history, so that there is something of every kind in it. */
  function grown() {
    const s = setup();
    s.handler.handle({ t: 'new', options: { seed: 1, scale: 0.02 }, player: PLAYER });
    s.handler.handle({ t: 'speed', speed: 'max' });
    s.handler.runSlice(400, clock(1));
    s.handler.handle({ t: 'speed', speed: 0 });
    s.sent.length = 0;
    return s;
  }

  it('refuses to pack what loading would refuse', () => {
    const { handler, sent } = grown();
    const w = handler.world!;
    const person = Object.values(w.persons).find((p) => p.deathDay === null)!;
    const spoil: [string, () => () => void][] = [];
    const at = <T, K extends keyof T>(name: string, record: T, key: K) =>
      spoil.push([name, () => {
        const before = record[key];
        record[key] = NaN as T[K];
        return () => void (record[key] = before);
      }]);
    for (const key of ['a', 'b', 'c', 'd'] as const) at(`rng.${key}`, w.rng, key);
    for (const key of ['nextId', 'seed', 'startDay'] as const) at(key, w, key);
    at('companies.polish', w.companies[w.companyIds[0]!]!, 'polish');
    at('persons.id', person, 'id');
    // In a save it would be null.
    at('persons.deathDay', person, 'deathDay');
    for (const [i, [name, set]] of spoil.entries()) {
      const restore = set();
      handler.handle({ t: 'pack', rid: i });
      expect(sent.at(-1), name).toMatchObject({ t: 'reply', rid: i, ok: false, unfit: 'damaged' });
      restore();
    }
  });

  it('calls too large, and not damaged, a world whose save would be too long to open', async () => {
    const sent: FromWorker[] = [];
    const handler = createSimHandler((m) => sent.push(m), undefined, 100_000);
    handler.handle({ t: 'new', options: OPTIONS, player: null });
    handler.handle({ t: 'pack', rid: 1 });
    await vi.waitFor(() => expect(sent.at(-1)).toMatchObject({ t: 'reply', rid: 1, ok: false, unfit: 'tooLarge' }));
    const { copy, written } = await rescued({ handler, sent, ticks: () => [] });
    expect(copy).toMatchObject({ isDamaged: false, problems: [expect.stringContaining('100000')] });
    expect(Object.keys(written)[0]).toBe('damaged');
  });

  it('says that it could not, and not that the world is damaged, when the save cannot be compressed', async () => {
    const sent: FromWorker[] = [];
    const handler = createSimHandler((m) => sent.push(m), () => Promise.reject(new Error('no memory')));
    handler.handle({ t: 'new', options: OPTIONS, player: null });
    handler.handle({ t: 'pack', rid: 1 });
    await vi.waitFor(() => expect(sent.at(-1)).toMatchObject({ ok: false, unfit: 'failed', problems: ['Error: no memory'] }));
  });

  it('leaves in the copy a word for what cannot be written', async () => {
    const s = started();
    const world = s.handler.world!;
    const [a, b] = world.companyIds as [number, number];
    Object.assign(world.companies[a]!, { itself: world.companies[a] });
    Object.assign(world.companies[b]!, { ceoId: undefined });
    const { written } = await rescued(s);
    expect(written).toMatchObject({ companies: { [a]: expect.stringContaining('TypeError'), [b]: { ceoId: 'undefined' } } });
  });

  /** The marked copy of the game under way, and what is written in it. */
  async function rescued({ handler, sent }: ReturnType<typeof setup>) {
    handler.handle({ t: 'rescue', rid: 90 });
    const answer = () => sent.find((m) => m.t === 'reply' && m.rid === 90);
    await vi.waitFor(() => expect(answer()).toMatchObject({ ok: true }));
    const copy = (answer() as { value: RescueCopy }).value;
    const file = new Blob([copy.data]);
    return { copy, file, written: JSON.parse(gunzipSync(new Uint8Array(copy.data)).toString()) as Record<string, unknown> };
  }

  it('gives a marked copy of a world it refuses to pack, which says what is wrong and holds all the rest', async () => {
    const s = started();
    const world = s.handler.world!;
    world.cash[world.companyIds[0]!]! += 1;
    const { copy, file, written } = await rescued(s);
    expect(copy).toMatchObject({ isDamaged: true, dateIso: '2027-01-01', problems: [expect.stringContaining('cash')] });
    const { damaged, ...rest } = written;
    expect(Object.keys(written)[0]).toBe('damaged');
    expect(damaged).toEqual({ problems: copy.problems, day: world.day, broken: null, app: expect.any(String), realNames: false });
    expect(rest).toEqual(JSON.parse(JSON.stringify(world)));
    await expect(importFromFile(file)).rejects.toMatchObject({ name: 'SaveError', code: 'damaged' });
    // It is only looked at: the game goes on.
    s.handler.handle({ t: 'speed', speed: 'max' });
    expect(s.handler.running).toBe(true);
  });

  it('gives a marked copy of a world that has stopped half way through a day, with the reason', async () => {
    const s = started();
    s.handler.handle({ t: 'speed', speed: 'max' });
    Object.assign(s.handler.world!, { macro: null });
    expect(() => s.handler.runSlice(2000, clock(1))).toThrow();
    s.handler.handle({ t: 'pack', rid: 1 });
    // The game says so in another way: it is not a world found damaged while saving.
    expect(s.sent.at(-1)).not.toHaveProperty('unfit');
    const { written } = await rescued(s);
    expect(written).toMatchObject({ macro: null, damaged: { broken: expect.stringContaining('TypeError') } });
  });

  it('keeps in the copy the numbers that JSON does not know, even when the day itself is one', async () => {
    const s = started();
    const world = s.handler.world!;
    const [a, b] = world.companyIds as [number, number];
    world.companies[a]!.revenueM = NaN;
    world.companies[b]!.revenueM = -Infinity;
    world.day = NaN;
    const { copy, written } = await rescued(s);
    expect(copy.dateIso).toBe('');
    expect(written).toMatchObject({
      day: 'NaN', companies: { [a]: { revenueM: 'NaN' }, [b]: { revenueM: '-Infinity' } },
    });
  });

  it('calls damaged a world that cannot even be checked', () => {
    const { handler, sent } = started();
    Object.assign(handler.world!, { rounds: null });
    handler.handle({ t: 'pack', rid: 1 });
    expect(sent.at(-1)).toMatchObject({ t: 'reply', rid: 1, ok: false, unfit: 'damaged', problems: [expect.any(String)] });
  });

  it('gives a copy of a world whose text is too long for a save', async () => {
    const s = started();
    // As the browser does with a text longer than it can hold: a save is one text, the copy is made in pieces.
    const stringify = vi.spyOn(JSON, 'stringify').mockImplementation(() => {
      throw new RangeError('Invalid string length');
    });
    s.handler.handle({ t: 'pack', rid: 1 });
    stringify.mockRestore();
    const why = ['RangeError: Invalid string length'];
    expect(s.sent.at(-1)).toMatchObject({ t: 'reply', rid: 1, ok: false, unfit: 'tooLarge', problems: why });
    expect((await rescued(s)).copy.problems).toEqual(why);
  });

  describe('with real names', () => {
    function named() {
      const s = setup();
      const w = createWorld(loadDataPack(rawFittizioIt), OPTIONS);
      const at = (n: number) => ({
        id: `z${n}`, name: `Zorblax ${n}`, shortName: `Zorblax ${n}`, sectorId: null, city: null, logo: n % 2 === 0 ? null : `logos/z${n}.svg`,
      });
      overlayIdentities(w, {
        packId: 'prova', title: 'Prova', companies: [0, 1, 2, 3].map(at),
        people: [{ id: 'q', firstName: 'Quixo', lastName: 'Brambazza', sex: null, roles: [{ companyId: 'z0', kind: 'ceo' }] }],
      });
      s.handler.handle({ t: 'load', world: w });
      return s;
    }

    it('packs a world and gives it back with them', async () => {
      const { handler, sent } = named();
      const { identities } = handler.world!;
      expect(Object.keys(identities!.companies).length).toBeGreaterThan(0);
      handler.handle({ t: 'pack', rid: 1 });
      await vi.waitFor(() => expect(sent.at(-1)).toMatchObject({ t: 'reply', rid: 1, ok: true }));
      const other = setup();
      other.handler.handle({ t: 'load', world: new Blob([(sent.at(-1) as { value: PackedWorld }).value.data]) });
      await vi.waitFor(() => expect(other.handler.world).not.toBeNull());
      expect(other.handler.world!.identities).toEqual(identities);
    });

    it.each([
      ['of nobody', (x: Identities) => void x.personIds.push(NaN)],
      ['without the name drawn', (x: Identities) => void delete x.drawnNames[Number(Object.keys(x.companies)[0])]],
      ['of no shape', (x: Identities) => void Object.assign(x, { taken: null })],
    ])('refuses to pack a world with identities %s, whose save would not open', (_, spoil) => {
      const { handler, sent } = named();
      spoil(handler.world!.identities!);
      handler.handle({ t: 'pack', rid: 1 });
      expect(sent.at(-1)).toMatchObject({ rid: 1, ok: false, unfit: 'damaged', problems: [expect.stringContaining('identities')] });
    });

    it('says in the copy of a damaged world that there are real names in it', async () => {
      const s = named();
      expect((await rescued(s)).written).toMatchObject({
        damaged: { realNames: true }, identities: JSON.parse(JSON.stringify(s.handler.world!.identities)),
      });
      expect((await rescued(started())).written).toMatchObject({ damaged: { realNames: false } });
    });
  });

  it('has nothing to rescue without a game', () => {
    const { handler, sent } = setup();
    handler.handle({ t: 'rescue', rid: 1 });
    expect(sent).toMatchObject([{ t: 'reply', rid: 1, ok: false }]);
  });

  it('has a copy that the compiler does not let into the saves', () => {
    // @ts-expect-error -- a copy of a damaged game is not a world ready to be stored
    const store = (copy: RescueCopy) => writePacked('id', 'auto', copy, '');
    expect(store).toBeTypeOf('function');
  });

  it('refuses a file that is not a save, leaving the game as it was', async () => {
    const { handler, sent } = started();
    const { world } = handler;
    handler.handle({ t: 'load', world: new Blob(['hello']) });
    await vi.waitFor(() => expect(sent.at(-1)).toMatchObject({ t: 'loadError', code: 'corrupt' }));
    expect(handler.world).toBe(world);
  });

  it('loads a save given as JSON, paused', () => {
    const { handler } = started();
    const json = serialize(handler.world!);
    handler.handle({ t: 'speed', speed: 'max' });
    handler.handle({ t: 'load', world: json });
    expect(handler.speed).toBe(0);
    expect(serialize(handler.world!)).toBe(json);
  });

  it.each([
    ['corrupt', 'not json'],
    ['tooNew', { version: 99 }],
    ['invalid', {}],
    // Whatever else is in it: it is not even brought up to the current shape.
    ['damaged', { damaged: {}, version: 1 }],
  ])('refuses a %s save with its code, keeping the game under way', (code, save) => {
    const { handler, sent } = started();
    const { world } = handler;
    handler.handle({ t: 'speed', speed: 7 });
    sent.length = 0;
    handler.handle({ t: 'load', world: save as never });
    expect(sent).toMatchObject([{ t: 'loadError', code }]);
    expect(handler.world).toBe(world);
    expect(handler.speed).toBe(7);
  });

  it('can load a game after the previous one broke', () => {
    const { handler } = started();
    const json = serialize(handler.world!);
    handler.handle({ t: 'speed', speed: 'max' });
    Object.assign(handler.world!, { macro: null });
    expect(() => handler.runSlice(2000, clock(1))).toThrow();
    handler.handle({ t: 'load', world: json });
    handler.handle({ t: 'speed', speed: 'max' });
    expect(handler.running).toBe(true);
    handler.runSlice(10, clock(1));
  });

  it('loads a game with a decision pending without pausing for it again', () => {
    const { handler, sent, ticks } = setup();
    handler.handle({ t: 'new', options: OPTIONS, player: { ...PLAYER, start: 'large' } });
    const w = handler.world!;
    const company = Object.values(w.companies).find((c) => !c.listed && c.pendingMotionIds.length === 0)!;
    issueShares(w, company.id, w.playerId!, company.sharesOutstanding);
    // Shares given by hand: the board follows, as after any trade.
    syncBoard(w, company);
    openMotion(w, company.id, 'seekSale', null);
    expect(w.attention.motionIds).toHaveLength(1);
    handler.handle({ t: 'query', rid: 1, q: 'header', args: [] });
    const reply = sent.at(-1) as { value: { pendingDecisions: number } };
    const { pendingDecisions } = reply.value;
    expect(pendingDecisions).toBeGreaterThan(0);

    handler.handle({ t: 'load', world: serialize(w) });
    expect(ticks().at(-1)).toMatchObject({ autoPaused: false, header: { pendingDecisions } });
    expect(handler.speed).toBe(0);
    sent.length = 0;
    handler.handle({ t: 'speed', speed: 'max' });
    let reads = 0;
    // One day only: the clock jumps past the slice after the first.
    handler.runSlice(1, () => ++reads);
    expect(handler.world!.day).toBeGreaterThan(w.day);
    expect(sent.filter((m) => m.t === 'tick' && m.autoPaused)).toEqual([]);
    expect(handler.speed).toBe('max');
  });
});

/** Just what the client uses of a Worker. */
function fakeWorker() {
  const posted: ToWorker[] = [];
  const worker = {
    onmessage: null as ((e: { data: FromWorker }) => void) | null,
    onerror: null as ((e: { message: string }) => void) | null,
    postMessage: (m: ToWorker) => void posted.push(m),
  };
  const client = new SimClient(worker as unknown as Worker);
  const reply = (data: FromWorker) => worker.onmessage!({ data });
  return { worker, posted, client, reply };
}

describe('SimClient', () => {
  it('matches replies to requests by id, in any order', async () => {
    const { client, posted, reply } = fakeWorker();
    const a = client.query('header');
    const b = client.query('company', 12);
    expect(posted[1]).toMatchObject({ t: 'query', q: 'company', args: [12] });
    const [ra, rb] = posted.map((m) => (m as { rid: number }).rid);
    expect(ra).not.toBe(rb);
    reply({ t: 'reply', rid: rb!, ok: true, value: 'B' });
    reply({ t: 'reply', rid: ra!, ok: false, error: 'boom' });
    await expect(b).resolves.toBe('B');
    await expect(a).rejects.toThrow('boom');
  });

  it('resolves new and load on ready, and commands on their reply', async () => {
    const { client, posted, reply } = fakeWorker();
    const made = client.newGame(OPTIONS, null);
    reply({ t: 'ready' });
    await expect(made).resolves.toBeUndefined();
    const command = client.command({ c: 'setAutoPause', on: false });
    const { rid } = posted.at(-1) as { rid: number };
    reply({ t: 'reply', rid, ok: true, value: { ok: true } });
    await expect(command).resolves.toEqual({ ok: true });
  });

  it('rejects a load that the worker refuses, with the code', async () => {
    const { client, reply } = fakeWorker();
    const refused = client.load('not json');
    const loaded = client.newGame(OPTIONS, null);
    reply({ t: 'loadError', code: 'tooNew' });
    await expect(refused).rejects.toBeInstanceOf(SaveError);
    await expect(refused).rejects.toMatchObject({ code: 'tooNew' });
    reply({ t: 'ready' });
    await expect(loaded).resolves.toBeUndefined();
  });

  it('passes ticks to subscribers until they leave', () => {
    const { client, reply } = fakeWorker();
    const seen: number[] = [];
    const leave = client.onTick((h) => seen.push(h.day));
    const tick = (day: number): FromWorker => ({
      t: 'tick',
      autoPaused: false,
      header: {
        day, dateIso: '', cash: 0, netWorth: { low: 0, high: 0, exact: true },
        pendingDecisions: 0, pendingRoundIds: [], pendingBidIds: [], pendingOfferIds: [], pendingSetbackIds: [], pendingLifeIds: [], pendingFamily: 0, gameOver: false,
      },
    });
    reply(tick(1));
    leave();
    reply(tick(2));
    expect(seen).toEqual([1]);
  });

  it('rejects everything pending when the worker fails', async () => {
    const { client, worker } = fakeWorker();
    const made = client.newGame(OPTIONS, null);
    const query = client.query('header');
    worker.onerror!({ message: 'crash' });
    await expect(made).rejects.toThrow('crash');
    await expect(query).rejects.toThrow('crash');
  });
});

describe('sim worker', () => {
  it('schedules slices about a frame apart, and back to back only at max speed', async () => {
    vi.useFakeTimers();
    const worker = { postMessage: () => {}, onmessage: (() => {}) as (e: { data: ToWorker }) => void };
    vi.stubGlobal('self', worker);
    const timer = vi.spyOn(globalThis, 'setTimeout');
    await import('../../src/worker/sim.worker');
    const send = (data: ToWorker) => worker.onmessage({ data });
    const delayOfNextSlice = () => {
      timer.mockClear();
      vi.advanceTimersToNextTimer();
      return timer.mock.calls.at(-1)?.[1];
    };

    send({ t: 'new', options: OPTIONS, player: null });
    expect(vi.getTimerCount()).toBe(0);
    send({ t: 'speed', speed: 30 });
    expect(delayOfNextSlice()).toBe(16);
    send({ t: 'speed', speed: 'max' });
    // Every reading of the clock is past the budget, so a slice runs one day.
    let t = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => (t += 20));
    vi.advanceTimersToNextTimer(); // the slice already due
    expect(delayOfNextSlice()).toBe(0);
    send({ t: 'speed', speed: 0 });
    vi.runOnlyPendingTimers();
    expect(vi.getTimerCount()).toBe(0);
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
});
