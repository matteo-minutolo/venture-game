/**
 * What groups cost: the same world with none, and with so many of three, four and five levels, played by turns, so that whatever slows the machine slows them all.
 *
 *   npx tsx scripts/groups.ts [scale] [groups] [months] [levels...]
 *
 * `0` levels: their owners have the same companies, and no holding: what the others are measured against. Times are those the processor worked, and the least of the turns counts:
 * for a day, a month end, a start of a quarter; and at the end the weight of the save, and what it takes to open the group of whoever has the largest.
 */
import { pathToFileURL } from 'node:url';
import { rawFittizioIt } from '../src/datapacks/fittizio-it';
import { addPlayer, advanceDay, createWorld, deserialize, isMonthStart, isQuarterStart, isYearStart, loadDataPack, serialize, throughEstimate, netWorth, moneyPart, levelsUnder } from '../src/engine';
import type { World } from '../src/engine';
import { addWorldGroups } from '../tests/soak/groups';

type Kind = 'day' | 'month' | 'quarter';
const KINDS: readonly Kind[] = ['day', 'month', 'quarter'];
export interface Turn { levels: number; holdings: number; days: Record<Kind, number>; year: number; bytes: number; tree: number }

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

/** `turns` rounds of `months` each, from the same day; the first is not counted. */
export function measureGroups(scale: number, groups: number, months: number, variants: readonly number[], turns = 3): Turn[] {
  const born = createWorld(loadDataPack(rawFittizioIt), { seed: 11, scale });
  addPlayer(born, { firstName: 'Anna', lastName: 'Bruni', sex: 'f', age: 35, start: 'large' });
  const text = serialize(born);
  const all = variants.map((levels) => {
    const w = deserialize(text);
    const tops = addWorldGroups(w, groups, levels);
    return { levels, w, tops, bytes: serialize(w).length, times: { day: [], month: [], quarter: [] } as Record<Kind, number[]>, tree: Infinity };
  });
  for (let turn = 0; turn <= turns; turn++) {
    for (const one of all) {
      const seen: Record<Kind, number[]> = { day: [], month: [], quarter: [] };
      for (let left = months; left > 0;) {
        const before = cpu();
        advanceDay(one.w);
        const spent = cpu() - before;
        if (isMonthStart(one.w.day)) left--;
        if (!isYearStart(one.w.day)) seen[isQuarterStart(one.w.day) ? 'quarter' : isMonthStart(one.w.day) ? 'month' : 'day'].push(spent);
      }
      if (turn > 0) for (const kind of KINDS) if (seen[kind].length > 0) one.times[kind].push(middle(seen[kind]));
      const [top] = one.tops;
      if (one.levels === 0 || top === undefined) continue;
      const before = cpu();
      for (let i = 0; i < 20; i++) openTree(one.w, top);
      one.tree = Math.min(one.tree, (cpu() - before) / 20);
    }
  }
  return all.map(({ levels, w, bytes, times, tree }) => {
    const days = Object.fromEntries(KINDS.map((kind) => [kind, Math.min(...times[kind])])) as Record<Kind, number>;
    return { levels, holdings: w.holdingIds.length, days, year: inAYear(days) / 1000, bytes, tree: levels === 0 ? 0 : tree };
  });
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
  const [scale = 1, groups = 30, months = 3, ...levels] = process.argv.slice(2).map(Number);
  const turns = measureGroups(scale, groups, months, levels.length > 0 ? levels : [0, 3, 4, 5]);
  console.log(`scale ${scale}, ${groups} groups asked for\n${tell(turns)}`);
}
