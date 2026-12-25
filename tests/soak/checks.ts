/**
 * Writes down every number a soak test compares with a limit. Loaded before each test file only
 * when games are played apart (see games.ts and vite.config.ts). A comparison that fails still
 * fails its test, but at the end of it, so that those after it are measured too.
 */
import { appendFileSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { afterEach, beforeEach, chai, expect } from 'vitest';
import { checks, now } from './games';

now.file = () => basename(expect.getState().testPath!);
now.test = () => expect.getState().currentTestName!;

const COMPARISONS = ['toBeLessThan', 'toBeLessThanOrEqual', 'toBeGreaterThan', 'toBeGreaterThanOrEqual'] as const;

const sources = new Map<string, string[]>();
const sourceLine = (file: string, line: number) => {
  if (!sources.has(file)) sources.set(file, readFileSync(file, 'utf8').split('\n').map((text) => text.replace(/;?\s*(\/\/.*)?$/, '')));
  return sources.get(file)![line - 1]!.trim();
};

/** The lines of the test that led to a comparison: the one that makes it, and who called it, if it is in a helper. */
function whereFrom(): string {
  const frames = [...new Error().stack!.matchAll(/([^\s(]*\/tests\/soak\/[^:)]+\.test\.ts)[^:)]*:(\d+):\d+/g)]
    .map(([, file, line]) => sourceLine(file!.replace(/^file:\/\//, ''), Number(line)));
  const calls = frames.filter((text) => /expect|within/.test(text));
  return [...new Set([calls.at(-1), calls[0]])].filter((text) => text !== undefined).join(' → ');
}

let failed: unknown[] = [];
for (const matcher of COMPARISONS) {
  chai.util.overwriteMethod(chai.Assertion.prototype, matcher, (original: (...args: unknown[]) => unknown) => (
    function compare(this: object, limit: unknown, ...rest: unknown[]) {
      const value: unknown = chai.util.flag(this, 'object');
      if (typeof value !== 'number' || typeof limit !== 'number') return original.call(this, limit, ...rest);
      const check = { what: whereFrom(), matcher, value, limit, pass: true };
      checks.push(check);
      try {
        return original.call(this, limit, ...rest);
      } catch (error) {
        check.pass = false;
        failed.push(error);
        return undefined;
      }
    }
  ));
}

beforeEach(() => {
  checks.length = 0;
  failed = [];
});

afterEach(() => {
  if (process.env.SOAK_GAMES_STEP !== 'collect') return;
  const file = now.file();
  appendFileSync(join(process.env.SOAK_GAMES!, `${file}.checks`), `${JSON.stringify({ file, test: now.test(), checks })}\n`);
  // Those that failed inside a game played elsewhere come back only as numbers.
  const first = checks.find(({ pass }) => !pass);
  if (failed.length > 0) throw failed[0];
  if (first !== undefined) throw new Error(`${first.what}: ${first.value}, limit ${first.limit}`);
});
