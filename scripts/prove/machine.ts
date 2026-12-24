/**
 * The share of one machine: `machine.ts <which> <of how many>`. Uses all its cores, and leaves in
 * prove-out one file for each game of the soak suite and one with everything else.
 */
import { readdirSync, readFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, cpus } from 'node:os';
import { join, resolve } from 'node:path';
import { checkOnMachine } from './check';
import { readRequest, shareOf, tasksOf } from './request';
import type { Task } from './request';
import { listScreens, perform, run } from './run';

export interface Done { task: Task; result?: unknown; error?: string; seconds: number }
export interface MachineReport { machine: number; cpu: string; cores: number; node: string; seconds: number; games: number; done: Done[] }

const [machine, machines] = process.argv.slice(2).map(Number) as [number, number];
const request = readRequest(readFileSync('prove.json', 'utf8'), process.env.GITHUB_REF_NAME!);
if (request.check !== undefined) {
  await checkOnMachine(request.check, machine);
  process.exit();
}
const out = resolve('prove-out');
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
const start = performance.now();
const secondsSince = (from: number) => (performance.now() - from) / 1000;

/** Runs the soak suite in one process, in a step of tests/soak/games.ts; how its tests end means nothing here. */
const suite = (step: 'list' | 'play', files = request.soak!.files ?? ['']) => run('npx', [
  'vitest', 'run', ...files.map((file) => `tests/soak/${file}${file === '' ? '' : '.test.ts'}`),
  '--mode', 'soak', '--maxWorkers=1', '--silent', '--reporter=dot',
], { SOAK_GAMES: out, SOAK_GAMES_STEP: step, SOAK_FIRST_SEED: String(request.soak!.firstSeed) }).catch(() => '');

/** Every game the suite asks for, once, in an order that is the same on all machines. */
async function gamesOfSuite(): Promise<string[]> {
  await suite('list');
  const lists = readdirSync(out).filter((name) => name.endsWith('.list')).sort();
  if (lists.length === 0) throw new Error('the soak suite asked for no game');
  const games = new Set<string>();
  for (const list of lists) {
    const asked = readFileSync(join(out, list), 'utf8').trim().split('\n').map((line) => JSON.parse(line) as string);
    // Two different rules under one name would pass for the same game.
    const twice = asked.find((key, i) => key.includes('.test.ts > ') && asked.indexOf(key) !== i);
    if (twice !== undefined) throw new Error(`asked for twice by ${list}: ${twice}`);
    asked.forEach((key) => games.add(key));
  }
  return [...games];
}

/** Files of the suite whose games take minutes each. */
const LONG_FILES = ['world', 'longGame'];

const queue: (() => Promise<unknown>)[] = [];
let games = 0;
if (request.soak !== undefined) {
  const mine = shareOf(await gamesOfSuite(), machine, machines);
  games = mine.length;
  writeFileSync(join(out, 'mine.json'), JSON.stringify(mine));
  // Each goes through the whole suite, and plays what the others have not taken: the longest first, not to be left alone at the end.
  const long = LONG_FILES.filter((file) => request.soak!.files?.includes(file) ?? true);
  for (let i = 0; i < availableParallelism(); i++) {
    queue.push(async () => {
      if (long.length > 0) await suite('play', long);
      await suite('play');
    });
  }
}
const done: Done[] = [];
const plays = (await listScreens(request)).map(({ names }) => names);
for (const task of shareOf(tasksOf(request, plays), machine, machines)) {
  queue.push(async () => {
    const from = performance.now();
    try {
      done.push({ task, result: await perform(request, task), seconds: secondsSince(from) });
    } catch (error) {
      done.push({ task, error: String((error as Error & { stderr?: string }).stderr || error).slice(-2000), seconds: secondsSince(from) });
    }
  });
}
await Promise.all(Array.from({ length: availableParallelism() }, async () => {
  for (let next = queue.shift(); next !== undefined; next = queue.shift()) await next();
}));

const report: MachineReport = {
  machine, cpu: cpus()[0]!.model, cores: availableParallelism(), node: process.version, seconds: secondsSince(start), games, done,
};
writeFileSync(join(out, `machine-${machine}.json`), JSON.stringify(report));
console.log(`${games} games of the suite and ${done.length} others in ${report.seconds.toFixed(0)} s on ${report.cores} cores, ${report.cpu}`);
