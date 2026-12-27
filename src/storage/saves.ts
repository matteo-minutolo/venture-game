/**
 * The games kept in the browser (IndexedDB): for each, one automatic save and
 * `MAX_MANUAL` manual ones, each a gzipped world.
 */
import { openDB } from 'idb';
import type { DBSchema, IDBPDatabase } from 'idb';
import { isoFromDay } from '../engine/calendar';
import { deserialize, serialize } from '../engine/save';
import type { Cents, Day, Estimate, World } from '../engine/types';
import { gunzip, gzip } from './gzip';

export const MAX_GAMES = 10;
export const MAX_MANUAL = 5;

export type Slot = 'auto' | 1 | 2 | 3 | 4 | 5;

export interface GameMeta {
  id: string;
  name: string;
  createdAt: number;
  lastPlayedAt: number;
  /** In-game date of the latest save; empty until there is one. */
  dateIso: string;
  netWorth: Cents;
  /** The net worth as the player knows it; absent until saved by a version that keeps it. */
  worth?: Estimate;
  /** The number of the world; absent until there is a save, as above. */
  seed?: number;
  /** Its world has names from a file of the player's: whatever leaves the browser is private. */
  hasRealNames?: boolean;
}

export interface SaveMeta {
  gameId: string;
  slot: Slot;
  savedAt: number;
  dateIso: string;
  label: string;
  /** Compressed size. */
  bytes: number;
}

/** `changed`: the place no longer holds what the caller expected. */
export type StorageErrorCode = 'tooManyGames' | 'storageFull' | 'notFound' | 'unavailable' | 'changed';

/** Its message is its code. */
export class StorageError extends Error {
  constructor(readonly code: StorageErrorCode, options?: ErrorOptions) {
    super(code, options);
    this.name = 'StorageError';
  }
}

/** A save as stored; a write in progress is under the slot `tmp:<slot>`. */
type SaveRecord = Omit<SaveMeta, 'slot'> & { slot: Slot | `tmp:${Slot}`; data: ArrayBuffer };

interface Schema extends DBSchema {
  games: { key: string; value: GameMeta };
  saves: {
    key: [string, Slot | `tmp:${Slot}`];
    value: SaveRecord;
    /** Everything but the data, so that saves can be listed without reading megabytes of them. */
    indexes: { meta: [string, Slot | `tmp:${Slot}`, number, string, string, number] };
  };
}

/** A world ready to be stored or exported. */
export interface PackedWorld {
  /** Gzipped JSON, as in a file. */
  data: ArrayBuffer;
  /** The number of the world. */
  seed: number;
  day: Day;
  dateIso: string;
  /** The middle of `worth`. */
  netWorth: Cents;
  /** What the list of games shows. */
  worth: Estimate;
  /** The player's; 0 without one. */
  cash: Cents;
  /** How many month ends in a row the player has been in the red. */
  monthsInRed: number;
  gameOver: boolean;
  /** Nobody was left to go on as: a story that has ended is worth keeping, where a game that is lost is not. */
  ended?: true;
  /** Some of its names come from a file of the player's. */
  hasRealNames: boolean;
}

const DB_NAME = 'venture-game';
/** 2: the saves have the index `meta`. */
const DB_VERSION = 2;
const SLOTS: readonly Slot[] = ['auto', 1, 2, 3, 4, 5];

let clock: () => number = () => Date.now();
let connection: Promise<IDBPDatabase<Schema>> | null = null;
/** The last write asked for: each waits for the one before, so that the latest one wins. */
let lastWrite: Promise<unknown> = Promise.resolve();
let askedToPersist = false;

/** Where `createdAt`, `lastPlayedAt` and `savedAt` come from. */
export function setClock(now: () => number): void {
  clock = now;
}

/** Forgets the open connection; the next call opens a new one. */
export function closeStorage(): void {
  void connection?.then((db) => db.close(), () => {});
  connection = null;
  lastWrite = Promise.resolve();
  askedToPersist = false;
}

function database(): Promise<IDBPDatabase<Schema>> {
  if (connection === null) {
    const forget = () => {
      if (connection === opening) connection = null;
    };
    const opening: Promise<IDBPDatabase<Schema>> = (async () =>
      openDB<Schema>(DB_NAME, DB_VERSION, {
        upgrade(db, oldVersion, _newVersion, tx) {
          if (oldVersion < 1) {
            db.createObjectStore('games', { keyPath: 'id' });
            db.createObjectStore('saves', { keyPath: ['gameId', 'slot'] });
          }
          const saves = tx.objectStore('saves');
          // For a while version 1 was made with the index already.
          if (!saves.indexNames.contains('meta')) {
            saves.createIndex('meta', ['gameId', 'slot', 'savedAt', 'dateIso', 'label', 'bytes']);
          }
        },
        // A newer version of the game in another tab wants the database.
        blocking() {
          void opening.then((db) => db.close());
          forget();
        },
        terminated: forget,
      }))().catch((error: unknown) => {
      forget();
      throw new StorageError('unavailable', { cause: error });
    });
    connection = opening;
  }
  return connection;
}

/** Errors of a write the browser would not take: no room, or the transaction given up. */
function asStorageError(error: unknown): unknown {
  const name = (error as { name?: unknown } | null)?.name;
  return name === 'QuotaExceededError' || name === 'AbortError' || name === 'UnknownError'
    ? new StorageError('storageFull', { cause: error })
    : error;
}

/** Runs the write once those asked before it are over, whether or not they succeeded. */
function inTurn<T>(write: () => Promise<T>): Promise<T> {
  const result = lastWrite.then(write);
  lastWrite = result.catch(() => {});
  return result;
}

/** Where a write to the slot waits before the swap. */
const temporaryOf = (slot: Slot) => `tmp:${slot}` as const;

/** Every record of the game, whatever its slot: arrays sort after all other keys. */
const recordsOf = (gameId: string) => IDBKeyRange.bound([gameId], [gameId, []]);

/** Runs a transaction over both stores, undoing all of it if any part fails. */
async function change<T>(
  work: (stores: ReturnType<typeof bothStores>) => Promise<T>,
): Promise<T> {
  const db = await database();
  const stores = bothStores(db);
  const { done } = stores.tx;
  // Its failure is told below; a second rejection nobody awaits would be noise.
  done.catch(() => {});
  try {
    const result = await work(stores);
    await done;
    return result;
  } catch (error) {
    try {
      stores.tx.abort();
    } catch {
      // Already over.
    }
    throw asStorageError(error);
  }
}

function bothStores(db: IDBPDatabase<Schema>) {
  const tx = db.transaction(['games', 'saves'], 'readwrite');
  return { tx, games: tx.objectStore('games'), saves: tx.objectStore('saves') };
}

/** Most recently played first. */
export async function listGames(): Promise<GameMeta[]> {
  const games = await (await database()).getAll('games');
  return games.sort((a, b) => b.lastPlayedAt - a.lastPlayedAt || b.createdAt - a.createdAt);
}

/** `isPlayed` is false for a game only brought in, which goes after those played. Throws `tooManyGames`. */
export function createGame(name: string, { isPlayed = true } = {}): Promise<GameMeta> {
  return change(async ({ games }) => {
    if ((await games.count()) >= MAX_GAMES) throw new StorageError('tooManyGames');
    const now = clock();
    const meta: GameMeta = {
      id: crypto.randomUUID(), name, createdAt: now, lastPlayedAt: isPlayed ? now : 0, dateIso: '', netWorth: 0,
    };
    await games.add(meta);
    return meta;
  });
}

/** The game and all its saves, together. */
export function deleteGame(id: string): Promise<void> {
  return change(async ({ games, saves }) => {
    await games.delete(id);
    await saves.delete(recordsOf(id));
  });
}

/** The automatic save first, then the manual ones by slot. */
export async function listSaves(gameId: string): Promise<SaveMeta[]> {
  const saves: SaveMeta[] = [];
  const { store } = (await database()).transaction('saves');
  let cursor = await store.index('meta').openKeyCursor(recordsOf(gameId));
  while (cursor !== null) {
    const [, slot, savedAt, dateIso, label, bytes] = cursor.key;
    if (SLOTS.includes(slot as Slot)) saves.push({ gameId, slot: slot as Slot, savedAt, dateIso, label, bytes });
    cursor = await cursor.continue();
  }
  return saves.sort((a, b) => SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot));
}

function askToPersist(): void {
  if (askedToPersist) return;
  askedToPersist = true;
  try {
    // Without it the browser may clear the saves when space runs short.
    navigator.storage.persist().catch(() => {});
  } catch {
    // Not offered here.
  }
}

/**
 * Saves the world in the slot, replacing what was there only once the new save
 * has been stored: a write that fails leaves the old one. `netWorth` is what the
 * list of games shows; without it the last one stays. The world is read before
 * this returns, so it may change afterwards. Throws `storageFull`, or
 * `notFound` if there is no such game. Every failure rejects the promise.
 */
export async function writeSave(
  gameId: string,
  slot: Slot,
  w: World,
  label: string,
  netWorth?: Cents,
): Promise<SaveMeta> {
  const json = serialize(w);
  const dateIso = isoFromDay(w.day);
  const { seed } = w;
  const hasRealNames = w.identities !== undefined;
  return store(gameId, slot, async () => ({ data: await gzip(json), seed, dateIso, netWorth, hasRealNames }), label);
}

interface WriteOptions {
  /**
   * When the save that the place should hold now was made, or null if it should be empty:
   * throws `changed` if it is not so. Without it the place is replaced whatever it holds.
   */
  expected?: number | null;
  /** False if the player has not played the game now. */
  isPlayed?: boolean;
}

/** The same for a world packed already, which costs the caller's thread next to nothing. */
export async function writePacked(
  gameId: string,
  slot: Slot,
  packed: PackedWorld,
  label: string,
  options?: WriteOptions,
): Promise<SaveMeta> {
  return store(gameId, slot, async () => packed, label, options);
}

function store(
  gameId: string,
  slot: Slot,
  pack: () => Promise<
    Pick<PackedWorld, 'data' | 'seed' | 'dateIso' | 'hasRealNames'> & { netWorth: Cents | undefined; worth?: Estimate }
  >,
  label: string,
  { expected, isPlayed = true }: WriteOptions = {},
): Promise<SaveMeta> {
  if (!SLOTS.includes(slot)) throw new RangeError(`invalid slot ${String(slot)}`);
  askToPersist();

  return inTurn(async () => {
    const { data, seed, dateIso, netWorth, worth, hasRealNames } = await pack();
    const meta: SaveMeta = {
      gameId, slot, savedAt: clock(), dateIso, label, bytes: data.byteLength,
    };
    const temporary = temporaryOf(slot);
    await change(async ({ games, saves }) => {
      if ((await games.get(gameId)) === undefined) throw new StorageError('notFound');
      if (expected !== undefined) {
        // From the index, which does not read the data.
        const cursor = await saves.index('meta').openKeyCursor(IDBKeyRange.bound([gameId, slot], [gameId, slot, []]));
        if ((cursor?.key[2] ?? null) !== expected) throw new StorageError('changed');
      }
      await saves.put({ ...meta, slot: temporary, data });
    });
    try {
      await change(async ({ games, saves }) => {
        const game = await games.get(gameId);
        if (game === undefined) throw new StorageError('notFound');
        // Deleted first, so that no more than the old save and the new one take room at once.
        await saves.delete([gameId, temporary]);
        await saves.put({ ...meta, data });
        await games.put({
          ...game, lastPlayedAt: isPlayed ? meta.savedAt : game.lastPlayedAt, dateIso, seed, ...(hasRealNames && { hasRealNames }),
          ...(netWorth !== undefined && { netWorth, worth }),
        });
      });
    } catch (error) {
      await change(({ saves }) => saves.delete([gameId, temporary])).catch(() => {});
      throw error;
    }
    return meta;
  });
}

/**
 * Puts a copy of a save in the first manual place that is empty, or returns null if there
 * is none. It keeps the date of the save, so that it does not pass for a newer one.
 */
export function keepCopy(
  gameId: string,
  { data, dateIso, savedAt }: { data: ArrayBuffer; dateIso: string; savedAt: number },
  label: string,
): Promise<SaveMeta | null> {
  return inTurn(() =>
    change(async ({ games, saves }) => {
      if ((await games.get(gameId)) === undefined) throw new StorageError('notFound');
      for (const slot of SLOTS) {
        if (slot === 'auto' || (await saves.getKey([gameId, slot])) !== undefined) continue;
        const meta: SaveMeta = { gameId, slot, savedAt, dateIso, label, bytes: data.byteLength };
        await saves.put({ ...meta, data });
        return meta;
      }
      return null;
    }));
}

/** Throws `notFound`, or `SaveError` if what is stored cannot be played. */
export async function readSave(gameId: string, slot: Slot): Promise<World> {
  return deserialize(await gunzip(await readPacked(gameId, slot)));
}

/** The save as it is stored, unchecked: for `SimClient.load`, which checks it, or for a file. Throws `notFound`. */
export async function readPacked(gameId: string, slot: Slot): Promise<Blob> {
  const record = await (await database()).get('saves', [gameId, slot]);
  if (record === undefined) throw new StorageError('notFound');
  return new Blob([record.data]);
}

/** The save of the slot, and what a write cut short may have left of one. */
export function deleteSave(gameId: string, slot: Slot): Promise<void> {
  return inTurn(() =>
    change(async ({ saves }) => {
      await saves.delete([gameId, slot]);
      await saves.delete([gameId, temporaryOf(slot)]);
    }));
}

/**
 * Removes what writes cut short have left behind, as when the tab was closed
 * half way, and returns how many records there were. To be called at start-up.
 */
export function cleanTemporaries(): Promise<number> {
  return inTurn(() =>
    change(async ({ saves }) => {
      const stray = (await saves.getAllKeys()).filter(([, slot]) => String(slot).startsWith('tmp:'));
      for (const key of stray) await saves.delete(key);
      return stray.length;
    }));
}

/** Bytes used by the site and allowed to it; null where the browser does not say. */
export async function storageEstimate(): Promise<{ usage: number; quota: number } | null> {
  try {
    const { usage, quota } = await navigator.storage.estimate();
    return usage === undefined || quota === undefined ? null : { usage, quota };
  } catch {
    return null;
  }
}
