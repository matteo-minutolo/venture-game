/**
 * The share of one machine: `machine.ts <which>`. Uses all its cores, and leaves in prove-out one file for each game of the soak suite and
 * one with everything else. Near the end of its time it begins nothing that would not fit, and what is still going a little later is
 * stopped: what it has done is handed over as it is, and it says what is left.
 */
import { existsSync, readFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, cpus } from 'node:os';
import { join, resolve } from 'node:path';
import { gameFile } from '../../tests/soak/games';
import { checkOnMachine } from './check';
import { readRequest } from './request';
import type { Task } from './request';
import { perform, runSuite, stopAll } from './run';
import { readPlan } from './share';
import type { Item } from './share';

export interface Done { task: Task; result?: unknown; error?: string; seconds: number }
export interface MachineReport {
  machine: number; cpu: string; cores: number; node: string; seconds: number;
  /** Of the suite, that it gives back. */
  games: number;
  done: Done[];
  /** What there was no time for. */
  left: Item[];
}

const machine = Number(process.argv[2]);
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
const until = Date.now() + request.minutes * 60_000;
/** Milliseconds given, beyond its time, to what has already begun: a game may take longer than was thought. */
const GRACE = 5 * 60_000;

const share = readPlan().shares[machine]!;
const games = share.filter((item) => 'key' in item);
/** Seconds from which a game is long: files that have one are gone through first, not to be left with it alone at the end. */
const LONG = 120;
const cores = availableParallelism();

const queue: (() => Promise<unknown>)[] = [];
const done: Done[] = [];
let isStopped = false;
const putInQueue = (tasks: typeof share) => tasks.forEach((item) => {
  if (!('task' in item)) return;
  const { task, seconds } = item;
  queue.push(async () => {
    if (isStopped || Date.now() + 1000 * seconds > until) return;
    const from = performance.now();
    try {
      done.push({ task, result: await perform(request, task), seconds: secondsSince(from) });
    } catch (error) {
      if (!isStopped) done.push({ task, error: String((error as Error & { stderr?: string }).stderr || error).slice(-2000), seconds: secondsSince(from) });
    }
  });
});
putInQueue(share.filter(({ seconds }) => seconds >= LONG));
if (games.length > 0) {
  writeFileSync(join(out, 'mine.json'), JSON.stringify(games.map(({ key, seconds }) => [key, seconds])));
  const env = { SOAK_GAMES: out, SOAK_GAMES_STEP: 'play', SOAK_GAMES_UNTIL: String(until) };
  const long = [...new Set(games.filter(({ seconds }) => seconds >= LONG).map(({ file }) => file))];
  const files = [...new Set(games.map(({ file }) => file))];
  // Each goes through the files its games are of, and plays what the others have not taken.
  for (let i = 0; i < cores; i++) {
    queue.push(async () => {
      if (long.length > 0) await runSuite(request, env, long);
      if (!isStopped) await runSuite(request, env, files);
    });
  }
}
putInQueue(share.filter(({ seconds }) => seconds < LONG));
const alarm = setTimeout(() => {
  isStopped = true;
  queue.length = 0;
  stopAll();
}, until + GRACE - Date.now());
await Promise.all(Array.from({ length: cores }, async () => {
  for (let next = queue.shift(); next !== undefined; next = queue.shift()) await next();
}));
clearTimeout(alarm);

const isDone = (item: Item) => ('key' in item ? existsSync(join(out, gameFile(item.key))) : done.some(({ task }) => task === item.task));
const left = share.filter((item) => !isDone(item));
const given = games.filter(isDone).length;
const report: MachineReport = { machine, cpu: cpus()[0]!.model, cores, node: process.version, seconds: secondsSince(start), games: given, done, left };
writeFileSync(join(out, `machine-${machine}.json`), JSON.stringify(report));
console.log(`${given} games of the suite and ${done.length} others in ${report.seconds.toFixed(0)} s on ${cores} cores, ${report.cpu}${left.length === 0 ? '' : `; no time for ${left.length}`}`);
process.exit();
