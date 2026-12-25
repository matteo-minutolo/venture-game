/**
 * The real worlds the player has given to the game, in this browser and nowhere
 * else. In a database of their own: the games only remember the id of theirs, and are
 * read and written without them. A pack is in view only once it is whole.
 */
import { openDB } from 'idb';
import type { DBSchema, IDBPDatabase } from 'idb';
import type { RealCompany, RealPerson, RealWorld } from '../engine/worldSource';
import { PackError, readRealPack } from './realPack';
import type { DrawLogo } from './realPack';

/** The values a file may have, which are told to the player. */
const COMPANY_VALUES = ['marketCapUsd', 'revenueUsd', 'profitUsd', 'employees', 'foundedYear'] as const satisfies (keyof RealCompany)[];
const PERSON_VALUES = ['wealthUsd', 'birthYear'] as const satisfies (keyof RealPerson)[];
export type CompanyValue = (typeof COMPANY_VALUES)[number];
export type PersonValue = (typeof PERSON_VALUES)[number];

export interface PackMeta {
  id: string;
  title: string;
  createdOn: string;
  companies: number;
  people: number;
  logos: number;
  /** Logos that could not be taken: their companies have none. */
  logosLeftOut: number;
  /** Of how many companies, and of how many people, the file knows each value. */
  known: { companies: Record<CompanyValue, number>; people: Record<PersonValue, number> };
}

/** `at`: under which the rest of the pack is kept, new each time it is loaded. */
type PackRecord = PackMeta & { at: string };
/** Pictures only: a PNG each. */
type LogoRecord = { at: string; key: string; png: ArrayBuffer; dark: boolean };

interface Schema extends DBSchema {
  packs: { key: string; value: PackRecord };
  worlds: { key: string; value: RealWorld };
  logos: { key: [string, string]; value: LogoRecord };
}

const STORES = ['packs', 'worlds', 'logos'] as const;
/** Logos written together. */
const BATCH = 200;

let connection: Promise<IDBPDatabase<Schema>> | null = null;

function database(): Promise<IDBPDatabase<Schema>> {
  if (connection !== null) return connection;
  const forget = () => {
    if (connection === opening) connection = null;
  };
  const opening: Promise<IDBPDatabase<Schema>> = (async () =>
    openDB<Schema>('venture-game-packs', 3, {
      upgrade(db) {
        // The versions before were never published: what they held is loaded again.
        for (const name of [...db.objectStoreNames]) db.deleteObjectStore(name);
        db.createObjectStore('packs', { keyPath: 'id' });
        db.createObjectStore('worlds');
        db.createObjectStore('logos', { keyPath: ['at', 'key'] });
      },
      blocking() {
        void opening.then((db) => db.close());
        forget();
      },
      terminated: forget,
    }))().catch((error: unknown) => {
    forget();
    throw new PackError('unavailable', String(error), { cause: error });
  });
  connection = opening;
  return opening;
}

/** Forgets the open connection; the next call opens a new one. */
export function closePacks(): void {
  void connection?.then((db) => db.close(), () => {});
  connection = null;
}

const logosOf = (at: string) => IDBKeyRange.bound([at], [at, []]);

/** Everything that is kept under `at`, but for the record itself. */
async function drop(db: IDBPDatabase<Schema>, at: string): Promise<void> {
  const tx = db.transaction(['worlds', 'logos'], 'readwrite');
  await Promise.all([tx.objectStore('worlds').delete(at), tx.objectStore('logos').delete(logosOf(at)), tx.done]);
}

function asPackError(error: unknown): PackError {
  if (error instanceof PackError) return error;
  const name = (error as { name?: unknown } | null)?.name;
  const isFull = name === 'QuotaExceededError' || name === 'AbortError' || name === 'UnknownError';
  return new PackError(isFull ? 'storageFull' : 'unavailable', String(error), { cause: error });
}

function countKnown<T, K extends keyof T & string>(all: T[], keys: readonly K[]): Record<K, number> {
  return Object.fromEntries(keys.map((key) => [key, all.filter((x) => x[key] !== null).length])) as Record<K, number>;
}

/** By title. */
export async function listPacks(): Promise<PackMeta[]> {
  const packs = await (await database()).getAll('packs');
  return packs
    .map(({ id, title, createdOn, companies, people, logos, logosLeftOut, known }) =>
      ({ id, title, createdOn, companies, people, logos, logosLeftOut, known }))
    .sort((a, b) => a.title.localeCompare(b.title, 'it'));
}

/**
 * Reads the file and keeps it, in place of the pack with the same id if there is one,
 * which stays if anything goes wrong. `draw` is lent by the page: a worker cannot draw
 * them all. Throws `PackError`.
 */
export async function importPack(file: Blob, draw: DrawLogo): Promise<PackMeta> {
  const pack = await readRealPack(file);
  const db = await database();
  await clean(db);
  const at = crypto.randomUUID();
  let batch: LogoRecord[] = [];
  let logos = 0;
  const flush = async () => {
    const full = batch;
    batch = [];
    const tx = db.transaction('logos', 'readwrite');
    await Promise.all([...full.map((logo) => tx.store.put(logo)), tx.done]);
  };
  try {
    const leftOut = await pack.readLogos(draw, async ({ key, png, dark }) => {
      logos += 1;
      batch.push({ at, key, png: png.buffer, dark });
      if (batch.length >= BATCH) await flush();
    });
    await flush();
    const { world } = pack;
    for (const c of world.companies) if (c.logo !== null && leftOut.has(c.logo)) c.logo = null;
    const meta: PackMeta = {
      id: world.id,
      title: world.title,
      createdOn: world.createdOn,
      companies: world.companies.length,
      people: world.people.length,
      logos,
      logosLeftOut: leftOut.size,
      known: { companies: countKnown(world.companies, COMPANY_VALUES), people: countKnown(world.people, PERSON_VALUES) },
    };
    const tx = db.transaction(STORES, 'readwrite');
    const packs = tx.objectStore('packs');
    const old = await packs.get(world.id);
    await Promise.all([
      tx.objectStore('worlds').put(world, at),
      packs.put({ ...meta, at }),
      old !== undefined && tx.objectStore('worlds').delete(old.at),
      old !== undefined && tx.objectStore('logos').delete(logosOf(old.at)),
      tx.done,
    ]);
    return meta;
  } catch (error) {
    await drop(db, at).catch(() => {});
    throw asPackError(error);
  }
}

/** All that a pack says, for a new world; null if it is not here. */
export async function readWorld(id: string): Promise<RealWorld | null> {
  const db = await database();
  const pack = await db.get('packs', id);
  return pack === undefined ? null : ((await db.get('worlds', pack.at)) ?? null);
}

/** Null if the pack, or the logo, is not here. */
export async function readLogo(id: string, key: string): Promise<{ picture: Blob; dark: boolean } | null> {
  const db = await database();
  const pack = await db.get('packs', id);
  const logo = pack === undefined ? undefined : await db.get('logos', [pack.at, key]);
  return logo === undefined ? null : { picture: new Blob([logo.png], { type: 'image/png' }), dark: logo.dark };
}

/** All of it or nothing: were the tab closed half way, names nobody sees any more would stay. */
export async function removePack(id: string): Promise<void> {
  const tx = (await database()).transaction(STORES, 'readwrite');
  const packs = tx.objectStore('packs');
  const pack = await packs.get(id);
  await Promise.all([
    packs.delete(id),
    pack !== undefined && tx.objectStore('worlds').delete(pack.at),
    pack !== undefined && tx.objectStore('logos').delete(logosOf(pack.at)),
    tx.done,
  ]);
}

/** Removes what a pack cut short has left behind, as when the tab was closed half way. */
async function clean(db: IDBPDatabase<Schema>): Promise<void> {
  const known = new Set((await db.getAll('packs')).map((p) => p.at));
  const seen = new Set([...(await db.getAllKeys('logos')).map(([at]) => at), ...(await db.getAllKeys('worlds'))]);
  for (const at of seen) if (!known.has(at)) await drop(db, at);
}
