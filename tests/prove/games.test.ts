/** The steps in which the games of the soak suite are played apart: see tests/soak/games.ts. */
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

let folder: string;
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'games-'));
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  rmSync(folder, { recursive: true });
});

async function inStep(env: Record<string, string>) {
  vi.resetModules();
  vi.stubEnv('SOAK_GAMES', folder);
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
  const games = await import('../soak/games');
  Object.assign(games.now, { file: () => 'a.test.ts', test: () => 'a > test' });
  return games;
}

it('near the end begins only what fits, and gives back whole games', async () => {
  writeFileSync(join(folder, 'mine.json'), JSON.stringify([['short', 5], ['long', 500]]));
  const { game, gameFile } = await inStep({ SOAK_GAMES_STEP: 'play', SOAK_GAMES_UNTIL: String(Date.now() + 60_000) });
  const played: string[] = [];
  for (const key of ['long', 'short', 'of another machine', 'short']) game(key, () => void played.push(key));
  expect(played).toEqual(['short']);
  expect(readdirSync(folder).filter((name) => !name.endsWith('.claim')).sort()).toEqual([gameFile('short'), 'mine.json'].sort());
});

it('takes back what was played, and says of the rest that it was not, instead of playing it for hours', async () => {
  writeFileSync(join(folder, 'mine.json'), JSON.stringify([['one', 1]]));
  const first = await inStep({ SOAK_GAMES_STEP: 'play' });
  first.game('one', () => 7);
  const last = await inStep({ SOAK_GAMES_STEP: 'collect', SOAK_GAMES_MISSING: 'leave' });
  expect(last.game('one', () => 0)).toBe(7);
  expect(() => last.game('two', () => 0)).toThrow('not played yet: two');
  expect(JSON.parse(readFileSync(join(folder, 'missing.txt'), 'utf8'))).toEqual({ key: 'two', file: 'a.test.ts', test: 'a > test', isLeft: true });
  const here = await inStep({ SOAK_GAMES_STEP: 'collect', SOAK_GAMES_MISSING: 'play' });
  expect(here.game('two', () => 3)).toBe(3);
});
