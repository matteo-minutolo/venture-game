/**
 * Lets a world run on its own, checking its health every month.
 *
 *   npx tsx scripts/soak.ts --years 30 --seed 1 --scale 1
 */
import { parseArgs } from 'node:util';
import { rawFittizioIt } from '../src/datapacks/fittizio-it';
import {
  addMonths, advanceDays, checkInvariants, createWorld, isoFromDay, loadDataPack, richestPersons,
} from '../src/engine';
import type { NewsKind, World } from '../src/engine';

const { values } = parseArgs({
  options: {
    years: { type: 'string', default: '10' },
    seed: { type: 'string', default: '1' },
    scale: { type: 'string', default: '1' },
  },
});

function positive(name: 'years' | 'scale'): number {
  const n = Number(values[name]);
  if (!(n > 0)) throw new RangeError(`--${name} must be a positive number, not ${values[name]}`);
  return n;
}
const [years, scale] = [positive('years'), positive('scale')];
const seed = Number(values.seed);
if (!Number.isInteger(seed)) throw new RangeError(`--seed must be an integer, not ${values.seed}`);

const EVENTS = ['founded', 'bankrupt', 'acquired', 'ipo'] as const satisfies NewsKind[];

/** Seconds taken by `run`. */
function timed(run: () => void): number {
  const start = performance.now();
  run();
  return (performance.now() - start) / 1000;
}

/** News of each kind in the log with an id from `firstId`. */
function countEvents(w: World, firstId: number): Record<(typeof EVENTS)[number], number> {
  const counts = { founded: 0, bankrupt: 0, acquired: 0, ipo: 0 };
  for (const n of w.news) {
    const kind = EVENTS.find((event) => event === n.kind);
    if (kind !== undefined && n.id >= firstId) counts[kind] += 1;
  }
  return counts;
}

function stop(w: World, problems: string[]): never {
  console.error(`Unhealthy world on ${isoFromDay(w.day)}:\n${problems.slice(0, 20).join('\n')}`);
  process.exit(1);
}

const COLUMNS = [
  'date', 'secs', 'live', 'founded', 'bankrupt', 'acquired', 'IPOs', 'listed', 'open rounds',
  'alive', 'richest (M€)',
];
const print = (cells: (string | number)[]) =>
  console.log(cells.map((cell, i) => String(cell).padStart(Math.max(9, COLUMNS[i]!.length))).join(' '));

let w!: World;
const creation = timed(() => {
  w = createWorld(loadDataPack(rawFittizioIt), { seed, scale });
});
const early = checkInvariants(w);
if (early.length > 0) stop(w, early);
console.log(`seed ${seed}, scale ${scale}: world created in ${creation.toFixed(2)} s`);
print(COLUMNS);

let total = 0;
for (let year = 1; year <= years; year++) {
  const events = { founded: 0, bankrupt: 0, acquired: 0, ipo: 0 };
  let seconds = 0;
  for (let month = 0; month < 12; month++) {
    const firstId = w.nextId;
    seconds += timed(() => advanceDays(w, addMonths(w.day, 1) - w.day));
    // Every month, before the log forgets them.
    const counts = countEvents(w, firstId);
    for (const kind of EVENTS) events[kind] += counts[kind];
    const problems = checkInvariants(w);
    if (problems.length > 0) stop(w, problems);
  }
  total += seconds;
  const companies = Object.values(w.companies);
  print([
    isoFromDay(w.day),
    seconds.toFixed(2),
    companies.length,
    events.founded,
    events.bankrupt,
    events.acquired,
    events.ipo,
    companies.filter((c) => c.listed).length,
    Object.values(w.rounds).filter((r) => r.status === 'open').length,
    Object.values(w.persons).filter((p) => p.deathDay === null).length,
    ((richestPersons(w, 1)[0]?.netWorth ?? 0) / 100_000_000).toFixed(1),
  ]);
}
console.log(`${years} years simulated in ${total.toFixed(1)} s`);
