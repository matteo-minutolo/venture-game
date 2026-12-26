import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { readRequest, tasksOf } from '../../scripts/prove/request';
import { EARLIER, NOW, planOf, reportsIn } from '../../scripts/prove/share';
import { gameFile } from '../soak/games';

let out: string;
beforeEach(() => {
  out = mkdtempSync(join(tmpdir(), 'share-'));
});
afterEach(() => rmSync(out, { recursive: true }));

const request = readRequest(JSON.stringify({ soak: { firstSeed: 1 }, screens: [{ plays: ['flipper'], seeds: [1, 2] }] }), 'prove/x');
const tasks = tasksOf(request, [['flipper']]);
const games = ['a', 'b', 'c'].map((name) => ({ key: `${name}.test.ts > x, 5 years, seed 1`, file: name }));
const times = { perYear: { a: 100, b: 1, c: 1 }, games: {} };

it('at first shares out everything, by how long it takes', () => {
  const { shares, already } = planOf(request, games, tasks, [], out, times);
  expect(already).toBe(0);
  expect(shares.flat()).toHaveLength(5);
  expect(shares[0]![0]).toEqual({ ...games[0], seconds: 500 });
});

it('going on from a run, only what it has not given back: games by their files, the rest by its reports; what broke is tried again', () => {
  writeFileSync(join(out, gameFile(games[0]!.key)), '');
  const before = [{ task: tasks[0]!, result: { times: [1] }, seconds: 1 }, { task: tasks[1]!, error: 'killed', seconds: 1 }];
  const { shares, already } = planOf(request, games, tasks, before, out, times);
  expect(already).toBe(1);
  expect(shares.flat().map((item) => ('key' in item ? item.file : item.task))).toEqual(expect.arrayContaining(['b', 'c', tasks[1]]));
  expect(shares.flat()).toHaveLength(3);
  // With nothing left there is still one machine, for the results to be put together.
  for (const { key } of games) writeFileSync(join(out, gameFile(key)), '');
  expect(planOf(request, games, [], [], out, times).shares).toEqual([[]]);
});

it('tells the reports of this run from those of before', () => {
  writeFileSync(join(out, 'machine-1.json'), JSON.stringify({ machine: 1 }));
  writeFileSync(join(out, 'machine-0.json'), JSON.stringify({ machine: 0 }));
  writeFileSync(join(out, 'earlier-77-machine-0.json'), JSON.stringify({ machine: 0, seconds: 9 }));
  expect(reportsIn(out, NOW).map(({ machine }) => machine)).toEqual([0, 1]);
  expect(reportsIn(out, EARLIER)).toHaveLength(1);
});
