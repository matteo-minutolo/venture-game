/**
 * Measures the engine against its targets, and fails if one is missed:
 *
 *   npx tsx scripts/bench.ts
 *
 * - at full scale, a simulated year takes less than 3 s on average over the first ten;
 * - so does one of a world that has lived a century (some minutes to get there);
 * - at 25 times that scale, the size of the final international world, a world is in order, and
 *   a simulated year takes less than 1.8 ms for each company alive at its end: the 90 s once
 *   allowed, for the 50,000 companies expected then (births have since come to follow the size of
 *   the world, which holds more of them). Creating it takes no longer, for each company it makes,
 *   than it took the version published before the rules for long games: 100 s for 44,177, on the machines of GitHub;
 * - in a world of ten years at full size, a page of the search for people (sought.ts) takes less than a tenth of a second;
 * - at full size, holdings add no more than a twentieth to a year: those of the world, and one group of the player's with thirty companies on five levels (see groups.ts).
 *
 * Times are elapsed times, so run it with nothing else running. The time the
 * processor worked is printed next to them: when it is much shorter, the machine was busy.
 */
import { gzipSync } from 'node:zlib';
import { rawFittizioIt } from '../src/datapacks/fittizio-it';
import {
  addMonths, addPlayer, advanceDays, checkInvariants, createWorld, loadDataPack, serialize, soughtView,
} from '../src/engine';
import type { World } from '../src/engine';
import { meanOf, measureGroups, tell } from './groups';

const SEED = 1;
const YEARS = 10;
const AGE = 100;
const TARGET = {
  yearAverage: 3,
  /** For a single year: a little more than the average, to allow for the noise of the machine. */
  yearAtMost: 4,
  largeScale: 25,
  /** Milliseconds for each company. */
  largeYear: 90_000 / 50_000,
  largeCreation: 100_000 / 44_177,
  /** How many times a year without them. */
  groups: 1.05,
  /** Milliseconds a page of the search may take. */
  searchMs: 100,
};

/** Enough of them for the mean to tell: from one to the other it moves by a hundredth. */
const GROUP_WORLDS = { scale: 8, worlds: 6 };

const failures: string[] = [];

function check(what: string, passed: boolean): void {
  console.log(`  ${passed ? 'PASS' : 'FAIL'}  ${what}`);
  if (!passed) failures.push(what);
}

interface Timed<T> { result: T; seconds: number; text: string }

function timed<T>(run: () => T): Timed<T> {
  const cpu = process.cpuUsage();
  const start = performance.now();
  const result = run();
  const seconds = (performance.now() - start) / 1000;
  const { user, system } = process.cpuUsage(cpu);
  return { result, seconds, text: `${seconds.toFixed(2)} s (processor ${((user + system) / 1e6).toFixed(2)} s)` };
}

const newWorld = (scale: number) => createWorld(loadDataPack(rawFittizioIt), { seed: SEED, scale });
const runYear = (w: World) => advanceDays(w, addMonths(w.day, 12) - w.day);

function census(w: World): string {
  const n = (count: number) => count.toLocaleString('en');
  const living = Object.values(w.persons).filter((p) => p.deathDay === null).length;
  return `${n(w.companyIds.length)} companies, ${n(living)} persons, ${n(Object.keys(w.investorProfiles).length)} investors`;
}

function checkHealth(w: World): void {
  const problems = checkInvariants(w);
  check('the world is in order (checkInvariants)', problems.length === 0);
  for (const problem of problems.slice(0, 10)) console.log(`        ${problem}`);
}

const megabytes = (bytes: number) => `${(bytes / 1024 ** 2).toFixed(1)} MB`;

function printSizes(w: World): void {
  const { rss, heapUsed } = process.memoryUsage();
  console.log(`  memory: ${megabytes(heapUsed)} of objects, ${megabytes(rss)} for the whole process`);
  const text = Buffer.from(serialize(w));
  console.log(`  save: ${megabytes(gzipSync(text).length)} compressed, ${megabytes(text.length)} before`);
}

function benchFullScale(): void {
  const { result: w, text } = timed(() => newWorld(1));
  console.log(`Full scale: ${census(w)}\n  created in ${text}`);
  const years: number[] = [];
  for (let year = 1; year <= YEARS; year++) {
    const run = timed(() => runYear(w));
    years.push(run.seconds);
    console.log(`  year ${year}: ${run.text}`);
  }
  const average = years.reduce((sum, s) => sum + s, 0) / YEARS;
  const slowest = Math.max(...years);
  check(`average year ${average.toFixed(2)} s, target under ${TARGET.yearAverage} s`, average < TARGET.yearAverage);
  check(`slowest year ${slowest.toFixed(2)} s, at most ${TARGET.yearAtMost} s`, slowest <= TARGET.yearAtMost);
  checkHealth(w);
  console.log(`  after ${YEARS} years: ${census(w)}`);
  printSizes(w);
}

/** The world does more as it grows old: a century on, a year must still take what it took at the beginning. */
function benchAged(): void {
  const w = newWorld(1);
  const { text } = timed(() => {
    for (let year = 0; year < AGE; year++) runYear(w);
  });
  console.log(`\nA world of ${AGE} years: ${census(w)}\n  grown in ${text}`);
  const { seconds, text: three } = timed(() => {
    for (let year = 0; year < 3; year++) runYear(w);
  });
  console.log(`  three more years: ${three}`);
  check(`average year ${(seconds / 3).toFixed(2)} s, target under ${TARGET.yearAverage} s`, seconds / 3 < TARGET.yearAverage);
  checkHealth(w);
  printSizes(w);
}

/** Checks a time against a target for each of the companies there are now. */
function checkPerCompany(what: string, seconds: number, w: World, target: number): void {
  const each = (1000 * seconds) / w.companyIds.length;
  check(`${what} ${seconds.toFixed(1)} s, ${each.toFixed(2)} ms for each company, target under ${target.toFixed(2)} ms`, each < target);
}

function benchLargeScale(): void {
  const { result: w, seconds, text } = timed(() => newWorld(TARGET.largeScale));
  console.log(`\nScale ${TARGET.largeScale}: ${census(w)}\n  created in ${text}`);
  checkPerCompany('creation', seconds, w, TARGET.largeCreation);
  checkHealth(w);
  printSizes(w);
  const year = timed(() => runYear(w));
  console.log(`  first year: ${year.text}`);
  checkPerCompany('year', year.seconds, w, TARGET.largeYear);
  checkHealth(w);
  console.log(`  after a year: ${census(w)}`);
  printSizes(w);
}

/** Looking for somebody among everybody (sought.ts): what the page waits for each time it asks, in a world of ten years. */
function benchSearch(): void {
  const w = newWorld(1);
  for (let year = 0; year < YEARS; year++) runYear(w);
  const plain = { name: '', sort: 'ability' as const, onlyComing: false, offset: 0 };
  const me = addPlayer(w, { firstName: 'Anna', lastName: 'Bruni', sex: 'f', age: 35, start: 'large' });
  console.log(`\nLooking for who leads a new company, among ${census(w)}`);
  for (const [how, more] of [['who would come', { onlyComing: true }], ['everybody, by pay, from the thousandth', { sort: 'pay' as const, offset: 1000 }], ['a name', { name: 'ros' }]] as const) {
    const ask = () => soughtView(w, me, { post: { kind: 'founding', sectorId: w.pack.sectors[0]!.id }, among: 'market', limit: 50, ...plain, ...more });
    const times = Array.from({ length: 9 }, () => 1000 * timed(ask).seconds), first = times[0]!;
    const middle = times.sort((a, b) => a - b)[4]!;
    check(`${how}: ${middle.toFixed(0)} ms, the first time ${first.toFixed(0)}, target under ${TARGET.searchMs}`, middle < TARGET.searchMs);
  }
}

/** What holdings add, in several worlds at full size; how fast the machine is does not count, for it is a part of the same year. */
function benchGroups(): void {
  const all = measureGroups(GROUP_WORLDS.scale, GROUP_WORLDS.worlds), mean = meanOf(all);
  console.log(`\nGroups\n${tell(all)}`);
  check(`a year with groups is ${mean.toFixed(3)} times what it is without their work, target up to ${TARGET.groups}`, mean <= TARGET.groups);
}

benchFullScale();
benchSearch();
benchGroups();
benchAged();
benchLargeScale();
console.log(failures.length === 0 ? '\nAll targets met.' : `\n${failures.length} missed: ${failures.join('; ')}`);
process.exitCode = failures.length === 0 ? 0 : 1;
