/**
 * What groups cost: the same world with none, and with so many of three, four and five levels, played by turns, so that whatever slows the machine slows them all.
 *
 *   npx tsx scripts/groups.ts [scale] [groups] [months] [levels...]
 *
 * `0` levels: their owners have the same companies, and no holding: what the others are measured against. `-1`: the groups that the world makes by itself, as in any new game. Times are those the processor worked, and the least of the turns counts, each in a process of its own:
 * for a day, a month end, a start of a quarter; and at the end the weight of the save, and what it takes to open the group of whoever has the largest.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { rawFittizioIt } from '../src/datapacks/fittizio-it';
import { addPlayer, advanceDay, createWorld, deserialize, isMonthStart, isQuarterStart, isYearStart, loadDataPack, serialize, throughEstimate, netWorth, moneyPart, levelsUnder, topHoldings } from '../src/engine';
import type { World } from '../src/engine';
import { addWorldGroups } from '../tests/soak/groups';

type Kind = 'day' | 'month' | 'quarter';
const KINDS: readonly Kind[] = ['day', 'month', 'quarter'];
export interface Turn { levels: number; holdings: number; days: Record<Kind, number>; year: number; bytes: number; tree: number }

/** Months played before counting, and the word by which this script asks itself for one variant. */
const WARM_UP = 3, ONE = 'one';
/** Of the levels: the groups that the world makes by itself. */
const AS_THEY_ARE = -1;

const cpu = () => {
  const { user, system } = process.cpuUsage();
  return (user + system) / 1000;
};
const middle = (all: number[]) => [...all].sort((a, b) => a - b)[Math.floor(all.length / 2)] ?? 0;

/** Three quarters of the days of a year are of the first kind, and so on: what a year takes, from what a day of each kind does. */
const inAYear = ({ day, month, quarter }: Record<Kind, number>) => 353 * day + 9 * month + 3 * quarter;

/** Every question that the page of a group asks of what is under it. */
function openTree(w: World, topId: number): void {
  const top = w.companies[topId]!;
  throughEstimate(w, w.playerId!, top);
  netWorth(w, top.ceoId);
  levelsUnder(w, topId);
  for (const id of w.companyIds.slice(0, 40)) moneyPart(w, top.ceoId, id);
}

/** One variant, alone in its process: of two worlds in the same one, the second is slower by up to a fifth, even if they are the same. The first months are not counted. */
function measureOne(file: string, groups: number, months: number, levels: number): Turn {
  const w = deserialize(readFileSync(file, 'utf8'));
  const tops = levels === AS_THEY_ARE ? topHoldings(w).map(({ id }) => id) : addWorldGroups(w, groups, levels), bytes = serialize(w).length;
  const seen: Record<Kind, number[]> = { day: [], month: [], quarter: [] };
  for (let left = months + WARM_UP; left > 0;) {
    const before = cpu();
    advanceDay(w);
    const spent = cpu() - before;
    if (left <= months && !isYearStart(w.day)) seen[isQuarterStart(w.day) ? 'quarter' : isMonthStart(w.day) ? 'month' : 'day'].push(spent);
    if (isMonthStart(w.day)) left--;
  }
  const days = Object.fromEntries(KINDS.map((kind) => [kind, middle(seen[kind])])) as Record<Kind, number>;
  const [top] = tops;
  let tree = 0;
  if (levels !== 0 && top !== undefined) {
    const before = cpu();
    for (let i = 0; i < 100; i++) openTree(w, top);
    tree = (cpu() - before) / 100;
  }
  return { levels, holdings: w.holdingIds.length, days, year: inAYear(days) / 1000, bytes, tree };
}

/** Each variant `turns` times, by turns, each time in a process of its own; of each the least that was measured. */
export function measureGroups(scale: number, groups: number, months: number, variants: readonly number[], turns = 3): Turn[] {
  const folder = mkdtempSync(join(tmpdir(), 'groups-'));
  /** The same world, with groups of its own or with none. */
  const fileOf = (reach: 'world' | 'player') => {
    const raw = structuredClone(rawFittizioIt);
    raw.params.holding.reach = reach;
    const born = createWorld(loadDataPack(raw), { seed: 11, scale }), file = join(folder, `${reach}.json`);
    addPlayer(born, { firstName: 'Anna', lastName: 'Bruni', sex: 'f', age: 35, start: 'large' });
    writeFileSync(file, serialize(born));
    return file;
  };
  const files = { without: fileOf('player'), own: variants.includes(AS_THEY_ARE) ? fileOf('world') : '' };
  try {
    const all = variants.map((): Turn[] => []);
    for (let turn = 0; turn < turns; turn++) {
      // There and back, so that a machine that slows down or warms up favours none.
      const order = variants.map((_, i) => (turn % 2 === 0 ? i : variants.length - 1 - i));
      for (const i of order) {
        const out = execFileSync(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url), ONE, variants[i] === AS_THEY_ARE ? files.own : files.without, String(groups), String(months), String(variants[i])], { encoding: 'utf8' });
        all[i]!.push(JSON.parse(out) as Turn);
      }
    }
    return all.map((found) => {
      const days = Object.fromEntries(KINDS.map((kind) => [kind, Math.min(...found.map((one) => one.days[kind]))])) as Record<Kind, number>;
      return { ...found[0]!, days, year: inAYear(days) / 1000, tree: Math.min(...found.map(({ tree }) => tree)) };
    });
  } finally {
    rmSync(folder, { recursive: true });
  }
}

export function tell(turns: readonly Turn[]): string {
  const base = turns.find(({ levels }) => levels === 0) ?? turns[0]!;
  const head = 'levels  holdings     day ms   month ms   quarter ms   year s   times   save KB more   tree ms';
  return [head, ...turns.map(({ levels, holdings, days, year, bytes, tree }) => [
    String(levels).padStart(6), String(holdings).padStart(9), days.day.toFixed(2).padStart(10), days.month.toFixed(0).padStart(10), days.quarter.toFixed(0).padStart(12), year.toFixed(2).padStart(8),
    (year / base.year).toFixed(3).padStart(7), ((bytes - base.bytes) / 1000).toFixed(0).padStart(14), tree.toFixed(2).padStart(9),
  ].join(''))].join('\n');
}

if (import.meta.url === pathToFileURL(process.argv[1]!).href) {
  const args = process.argv.slice(2);
  if (args[0] === ONE) console.log(JSON.stringify(measureOne(args[1]!, Number(args[2]), Number(args[3]), Number(args[4]))));
  else {
    const [scale = 1, groups = 30, months = 12, ...levels] = args.map(Number);
    console.log(`scale ${scale}, ${groups} groups asked for\n${tell(measureGroups(scale, groups, months, levels.length > 0 ? levels : [0, AS_THEY_ARE, 3, 4, 5]))}`);
  }
}
