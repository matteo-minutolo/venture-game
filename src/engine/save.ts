/**
 * A world as text and back. A saved world is its JSON and nothing else; what is
 * read is brought up to the current shape and checked before anyone plays it.
 *
 * When the shape of `World` changes after saves are in players' hands:
 * 1. raise `SAVE_VERSION` by one;
 * 2. add `migrations[previous]`, which takes the parsed JSON of a `previous`
 *    save and returns it in the new shape (the version number is set for it);
 * 3. if a field was added or removed, `SHAPE` below no longer compiles: update it.
 * A change of the data pack's schema needs a migration of `raw.pack` as well.
 * Migrations are never edited nor removed once released.
 *
 * `migrations` is empty: the shapes worlds had before saving existed have no saves.
 */
import { loadDataPack, DataPackError } from './datapack';
import { checkInvariants } from './invariants';
import type { World } from './types';

export const SAVE_VERSION = 1;

/** From version n to n + 1. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- old shapes have no type
export const migrations: Record<number, (raw: any) => any> = {};

/** `corrupt`: not a save at all; `tooNew`: from a later game; `invalid`: a save that cannot be played. */
export type SaveErrorCode = 'corrupt' | 'tooNew' | 'invalid';

export class SaveError extends Error {
  constructor(
    readonly code: SaveErrorCode,
    /** What is wrong, for a report; not for the player. */
    readonly details?: string[],
  ) {
    super(details === undefined ? code : `${code}: ${details.join('; ')}`);
    this.name = 'SaveError';
  }
}

const MAX_DETAILS = 10;

export function serialize(w: World): string {
  return JSON.stringify({ ...w, version: SAVE_VERSION });
}

type Kind = 'integer' | 'record' | 'array' | 'integerOrNull' | 'recordOrNull';

const SHAPE: Record<keyof World, Kind> = {
  version: 'integer',
  seed: 'integer',
  pack: 'record',
  day: 'integer',
  startDay: 'integer',
  rng: 'record',
  nextId: 'integer',
  cash: 'record',
  persons: 'record',
  families: 'record',
  roles: 'array',
  companies: 'record',
  companyIds: 'array',
  tombstones: 'record',
  holdings: 'record',
  playerId: 'integerOrNull',
  player: 'recordOrNull',
  motions: 'record',
  motionIds: 'array',
  funds: 'record',
  investorProfiles: 'record',
  rounds: 'record',
  roundIds: 'array',
  news: 'array',
  playerNewsCount: 'integer',
  heldSince: 'record',
  tradedToday: 'record',
  macro: 'record',
  markets: 'record',
  settings: 'record',
  attention: 'record',
};

const isRecord = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x);

const IS: Record<Kind, (x: unknown) => boolean> = {
  integer: Number.isSafeInteger,
  record: isRecord,
  array: Array.isArray,
  integerOrNull: (x) => x === null || Number.isSafeInteger(x),
  recordOrNull: (x) => x === null || isRecord(x),
};

function invalid(details: string[]): SaveError {
  return new SaveError('invalid', details.slice(0, MAX_DETAILS));
}

function parse(json: string): Record<string, unknown> {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new SaveError('corrupt');
  }
  if (!isRecord(raw)) throw new SaveError('corrupt');
  return raw;
}

function migrate(save: Record<string, unknown>): Record<string, unknown> {
  const { version } = save;
  if (typeof version !== 'number' || !Number.isInteger(version)) {
    throw invalid([`version is ${JSON.stringify(version)}`]);
  }
  if (version > SAVE_VERSION) throw new SaveError('tooNew');
  let raw = save;
  for (let v = version; v < SAVE_VERSION; v++) {
    const step = migrations[v];
    if (step === undefined) throw invalid([`no migration from version ${v}`]);
    try {
      raw = step(raw);
      raw.version = v + 1;
    } catch (error) {
      throw invalid([`migration from version ${v}: ${String(error)}`]);
    }
  }
  return raw;
}

/** Problems of the parsed world, the cheapest checks first; each step relies on those before. */
function problemsOf(raw: Record<string, unknown>): string[] {
  const shape = Object.entries(SHAPE)
    .filter(([field, kind]) => !IS[kind](raw[field]))
    .map(([field, kind]) => `${field}: missing or not ${kind}`);
  if (shape.length > 0) return shape;
  try {
    // Checked only: the parsed pack is kept, so that the world stays byte for byte the same.
    loadDataPack(raw.pack);
    return checkInvariants(raw as unknown as World);
  } catch (error) {
    // The checks expect a world of the right shape, and may trip over anything else.
    return error instanceof DataPackError ? error.problems : [String(error)];
  }
}

/** The world of a save; throws `SaveError`. */
export function deserialize(json: string): World {
  const raw = migrate(parse(json));
  const problems = problemsOf(raw);
  if (problems.length > 0) throw invalid(problems);
  return raw as unknown as World;
}
