/**
 * Lets the long games of this suite be played apart, by many processes and machines at once,
 * and gathered afterwards (scripts/prove). A game depends only on who plays, on the seed and on
 * the start, so what it gives is the same wherever it is played. With the plain command,
 * `npm run test:soak`, nothing of this happens: every game is played where it is asked for.
 *
 * `SOAK_GAMES` is a folder and `SOAK_GAMES_STEP` one of three steps:
 *   list     writes down which games are asked for, and plays none;
 *   play     plays those named in `mine.json`, each once however many processes share them, but for those that would end after
 *            `SOAK_GAMES_UNTIL` (milliseconds of the clock), by the seconds that `mine.json` says each takes;
 *   collect  takes them from the folder, and plays only what is missing, or, with `SOAK_GAMES_MISSING=leave`, says that it is.
 * In the first two, tests go wrong for want of results, and nobody looks at how they end.
 */
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deserialize, serialize } from 'node:v8';

/** A comparison made by a test: `what` is how the test writes it. */
export interface Check {
  what: string;
  matcher: string;
  value: number;
  limit: number;
  pass: boolean;
}

interface Played {
  key: string;
  value: unknown;
  /** Why it failed, if it did: an assertion inside the game, or an error. */
  error: { name: string; message: string } | null;
  printed: string[];
  checks: Check[];
  seconds: number;
}

/** A game that no machine gave back, and the test that asked for it; `isLeft`: it was not played at the end either, and the test says nothing. */
export interface Missing { key: string; file: string; test?: string; isLeft: boolean }

const folder = process.env.SOAK_GAMES;
const step = process.env.SOAK_GAMES_STEP;
export const gameFile = (key: string) => `${createHash('sha256').update(key).digest('hex').slice(0, 24)}.game`;
/** Of this machine, with the seconds each is thought to take. */
const mine = step === 'play' ? new Map(JSON.parse(readFileSync(join(folder!, 'mine.json'), 'utf8')) as [string, number][]) : null;
const until = Number(process.env.SOAK_GAMES_UNTIL ?? Infinity);
const fits = (key: string) => Date.now() + 1000 * mine!.get(key)! <= until;

/** Comparisons made since the test began: filled by checks.ts, only while results are gathered. */
export const checks: Check[] = [];

/**
 * The test being run. Told by checks.ts: this file is also read by scripts that run outside of vitest.
 */
export const now = { file: () => '', test: () => '' };

/** Whoever comes first plays it. */
function claimed(key: string): boolean {
  try {
    writeFileSync(join(folder!, `${gameFile(key)}.claim`), '', { flag: 'wx' });
    return true;
  } catch {
    return false;
  }
}

function playAndKeep(key: string, play: () => unknown): void {
  const printed: string[] = [];
  const { log } = console;
  console.log = (...parts: unknown[]) => void printed.push(parts.join(' '));
  const from = checks.length;
  const start = performance.now();
  let value: unknown;
  let error: Played['error'] = null;
  try {
    value = play();
  } catch (e) {
    error = { name: (e as Error).name, message: (e as Error).message };
  } finally {
    console.log = log;
  }
  const played: Played = { key, value, error, printed, checks: checks.splice(from), seconds: (performance.now() - start) / 1000 };
  // Whole or not at all: the machine may be stopped in this moment.
  const file = join(folder!, gameFile(key));
  writeFileSync(`${file}.part`, serialize(played));
  renameSync(`${file}.part`, file);
}

/** Plays a game, or takes it from who played it; undefined only in the steps whose results nobody looks at. */
export function game<T>(key: string, play: () => T): T | undefined {
  if (folder === undefined) return play();
  if (step === 'list') {
    appendFileSync(join(folder, `${now.file()}.list`), `${JSON.stringify(key)}\n`);
    return undefined;
  }
  const file = join(folder, gameFile(key));
  if (step === 'play') {
    if (mine!.has(key) && fits(key) && claimed(key)) playAndKeep(key, play);
    return undefined;
  }
  if (!existsSync(file)) {
    const isLeft = process.env.SOAK_GAMES_MISSING === 'leave';
    appendFileSync(join(folder, 'missing.txt'), `${JSON.stringify({ key, file: now.file(), test: now.test(), isLeft } satisfies Missing)}\n`);
    if (isLeft) throw new Error(`not played yet: ${key}`);
    return play();
  }
  const played = deserialize(readFileSync(file)) as Played;
  checks.push(...played.checks);
  for (const line of played.printed) console.log(line);
  if (played.error !== null) throw Object.assign(new Error(played.error.message), { name: played.error.name });
  return played.value as T;
}

/** The body of a test that is a game of its own, assertions included. */
export const whole = (play: () => void) => (): void => {
  game(`${now.file()} > ${now.test()}`, play);
};
