/**
 * What the first job writes for all the others (prove-plan/plan.json): everything there is to play, and which machine plays what. Made once,
 * so that no machine has to find out again what the suite asks for, and all agree.
 */
import { existsSync, readdirSync, readFileSync, rmSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gameFile } from '../../tests/soak/games';
import { machinesFor, sharesOf } from './request';
import type { Request, Task } from './request';
import { runSuite } from './run';
import type { Done, MachineReport } from './machine';
import { nameOf, secondsOf } from './times';
import type { Times } from './times';

/** A game of the suite, by name, or something else to be played; `seconds` of one core, as far as is known. */
export type Item = { seconds: number } & ({ key: string; file: string } | { task: Task });
export interface Plan {
  /** One for each machine, the longest first. */
  shares: Item[][];
  /** Games of the suite that the runs of before had already given back. */
  already: number;
}

export const PLAN = 'prove-plan/plan.json';
export const readPlan = (): Plan => JSON.parse(readFileSync(PLAN, 'utf8')) as Plan;

/** Every game the suite asks for, once, with the file that asks for it first. */
export async function gamesOfSuite(request: Request): Promise<{ key: string; file: string }[]> {
  const folder = resolve('prove-list');
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder);
  await runSuite(request, { SOAK_GAMES: folder, SOAK_GAMES_STEP: 'list' });
  const lists = readdirSync(folder).filter((name) => name.endsWith('.list')).sort();
  if (lists.length === 0) throw new Error('the soak suite asked for no game');
  const games = new Map<string, string>();
  for (const list of lists) {
    const file = list.replace(/\.test\.ts\.list$/, '');
    const asked = readFileSync(join(folder, list), 'utf8').trim().split('\n').map((line) => JSON.parse(line) as string);
    // Two different rules under one name would pass for the same game.
    const twice = asked.find((key, i) => key.includes('.test.ts > ') && asked.indexOf(key) !== i);
    if (twice !== undefined) throw new Error(`asked for twice by ${list}: ${twice}`);
    for (const key of asked) if (!games.has(key)) games.set(key, file);
  }
  return [...games].map(([key, file]) => ({ key, file }));
}

const isSame = (a: Task, b: Task) => JSON.stringify(a) === JSON.stringify(b);

/** Shares out what the runs of before have not given back: `out` holds their games, and `before` what else they did. */
export function planOf(request: Request, games: readonly { key: string; file: string }[], tasks: readonly Task[], before: readonly Done[], out: string, times: Times): Plan {
  const left = games.filter(({ key }) => !existsSync(join(out, gameFile(key))));
  const items: Item[] = [
    ...left.map((one) => ({ ...one, seconds: secondsOf(one.key, times) })),
    ...tasks.filter((task) => !before.some((done) => done.result !== undefined && isSame(done.task, task))).map((task) => ({ task, seconds: secondsOf(nameOf(task, request), times) })),
  ];
  const seconds = items.reduce((sum, item) => sum + item.seconds, 0);
  return { shares: sharesOf(items, (item) => item.seconds, machinesFor(seconds)), already: games.length - left.length };
}

/** What the machines of a folder left, besides the games: of this run, or of those of before. */
export const reportsIn = (folder: string, name: RegExp): MachineReport[] => (existsSync(folder) ? readdirSync(folder) : [])
  .filter((file) => name.test(file)).map((file) => JSON.parse(readFileSync(join(folder, file), 'utf8')) as MachineReport)
  .sort((a, b) => a.machine - b.machine);
export const NOW = /^machine-\d+\.json$/, EARLIER = /^earlier-\d+-machine-\d+\.json$/;
