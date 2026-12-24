/**
 * The packs of real names the player has given to the game, in this browser and nowhere
 * else. In a database of their own: the games only remember the id of theirs, and are
 * read and written without them. A pack is in view only once it is whole.
 */
import { openDB } from 'idb';
import type { DBSchema, IDBPDatabase } from 'idb';
import type { IdentitySource } from '../engine/overlay';
import { PackError, readRealPack } from './realPack';
import type { PackInfo, PackLogo } from './realPack';

export interface PackMeta extends PackInfo {
  companies: number;
  people: number;
  logos: number;
  /** Logos that could not be taken: their companies have none. */
  logosLeftOut: number;
}

/** `at`: under which the rest of the pack is kept, new each time it is loaded. */
type PackRecord = PackMeta & { at: string };
type LogoRecord = Omit<PackLogo, 'data'> & { at: string; data: ArrayBuffer };

interface Schema extends DBSchema {
  packs: { key: string; value: PackRecord };
  sources: { key: string; value: IdentitySource };
  logos: { key: [string, string]; value: LogoRecord };
}

const STORES = ['packs', 'sources', 'logos'] as const;
/** Logos written together. */
const BATCH = 200;

let connection: Promise<IDBPDatabase<Schema>> | null = null;

function database(): Promise<IDBPDatabase<Schema>> {
  if (connection !== null) return connection;
  const forget = () => {
    if (connection === opening) connection = null;
  };
  const opening: Promise<IDBPDatabase<Schema>> = (async () =>
    openDB<Schema>('venture-game-packs', 1, {
      upgrade(db) {
        db.createObjectStore('packs', { keyPath: 'id' });
        db.createObjectStore('sources');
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
  const tx = db.transaction(['sources', 'logos'], 'readwrite');
  await Promise.all([tx.objectStore('sources').delete(at), tx.objectStore('logos').delete(logosOf(at)), tx.done]);
}

function asPackError(error: unknown): PackError {
  if (error instanceof PackError) return error;
  const name = (error as { name?: unknown } | null)?.name;
  const isFull = name === 'QuotaExceededError' || name === 'AbortError' || name === 'UnknownError';
  return new PackError(isFull ? 'storageFull' : 'unavailable', String(error), { cause: error });
}

/** By title. */
export async function listPacks(): Promise<PackMeta[]> {
  const packs = await (await database()).getAll('packs');
  return packs
    .map(({ id, title, createdOn, companies, people, logos, logosLeftOut }) =>
      ({ id, title, createdOn, companies, people, logos, logosLeftOut }))
    .sort((a, b) => a.title.localeCompare(b.title, 'it'));
}

/**
 * Reads the file and keeps it, in place of the pack with the same id if there is one,
 * which stays if anything goes wrong. Throws `PackError`.
 */
export async function importPack(file: Blob): Promise<PackMeta> {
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
    const leftOut = await pack.readLogos(async ({ key, type, data }) => {
      logos += 1;
      batch.push({ at, key, type, data: data.buffer });
      if (batch.length >= BATCH) await flush();
    });
    await flush();
    const { info, source } = pack;
    for (const c of source.companies) if (c.logo !== null && leftOut.has(c.logo)) c.logo = null;
    const meta: PackMeta = {
      ...info, companies: source.companies.length, people: source.people.length, logos, logosLeftOut: leftOut.size,
    };
    const tx = db.transaction(STORES, 'readwrite');
    const packs = tx.objectStore('packs');
    const old = await packs.get(info.id);
    await Promise.all([
      tx.objectStore('sources').put(source, at),
      packs.put({ ...meta, at }),
      old !== undefined && tx.objectStore('sources').delete(old.at),
      old !== undefined && tx.objectStore('logos').delete(logosOf(old.at)),
      tx.done,
    ]);
    return meta;
  } catch (error) {
    await drop(db, at).catch(() => {});
    throw asPackError(error);
  }
}

/** The names of a pack, for a new world; null if it is not here. */
export async function readSource(id: string): Promise<IdentitySource | null> {
  const db = await database();
  const pack = await db.get('packs', id);
  return pack === undefined ? null : ((await db.get('sources', pack.at)) ?? null);
}

/** Null if the pack, or the logo, is not here. */
export async function readLogo(id: string, key: string): Promise<Blob | null> {
  const db = await database();
  const pack = await db.get('packs', id);
  const logo = pack === undefined ? undefined : await db.get('logos', [pack.at, key]);
  return logo === undefined ? null : new Blob([logo.data], { type: logo.type });
}

export async function removePack(id: string): Promise<void> {
  const db = await database();
  const pack = await db.get('packs', id);
  if (pack === undefined) return;
  await db.delete('packs', id);
  await drop(db, pack.at);
}

/** Removes what a pack cut short has left behind, as when the tab was closed half way. */
async function clean(db: IDBPDatabase<Schema>): Promise<void> {
  const known = new Set((await db.getAll('packs')).map((p) => p.at));
  const seen = new Set((await db.getAllKeys('logos')).map(([at]) => at));
  for (const at of seen) if (!known.has(at)) await drop(db, at);
}
