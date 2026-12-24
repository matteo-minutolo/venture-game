/**
 * Grows a world for centuries and writes a line of measures every ten years:
 *
 *   npx tsx scripts/long.ts --seed 700 --years 150 [--scale 1] [--player] [--from world.json.gz] [--keep folder] [--every 50]
 *
 * With `--keep`, the world is written there every `--every` years, to be taken up again with
 * `--from`. A line has the people alive and remembered, the size of the save, the seconds the
 * processor worked for a year, the time to save and to open it, and what the budget says.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { gunzipSync, gzipSync } from 'node:zlib';
import { rawFittizioIt } from '../src/datapacks/fittizio-it';
import {
  addMonths, addPlayer, advanceDays, budgetOf, checkInvariants, createWorld, deserialize, isoFromDay, loadDataPack, marketValue, serialize,
} from '../src/engine';
import type { World } from '../src/engine';
import { companiesById } from '../src/engine/util';
import { annualRevenue } from '../src/engine/valuation';

const { values } = parseArgs({
  options: {
    seed: { type: 'string', default: '700' },
    years: { type: 'string', default: '150' },
    scale: { type: 'string', default: '1' },
    player: { type: 'boolean', default: false },
    from: { type: 'string' },
    keep: { type: 'string' },
    every: { type: 'string', default: '50' },
  },
});

/** What `run` gives, and the seconds of processor it took. */
function worked<T>(run: () => T): [T, number] {
  const before = process.cpuUsage();
  const result = run();
  const { user, system } = process.cpuUsage(before);
  return [result, (user + system) / 1e6];
}

function begin(): World {
  if (values.from !== undefined) return deserialize(gunzipSync(readFileSync(values.from)).toString('utf8'));
  const w = createWorld(loadDataPack(rawFittizioIt), { seed: Number(values.seed), scale: Number(values.scale) });
  if (values.player) addPlayer(w, { firstName: 'Ada', lastName: 'Prova', sex: 'f', age: 30, start: 'medium' });
  return w;
}

const w = begin();
const round = (x: number) => Number(x.toPrecision(3));
/** What has a price of its own in the save: the collections that weigh the most. */
const weights = () => Object.fromEntries(Object.entries(w)
  .map(([name, part]) => [name, JSON.stringify(part)?.length ?? 0] as const)
  .filter(([, bytes]) => bytes > 200_000).sort((a, b) => b[1] - a[1]).map(([name, bytes]) => [name, round(bytes / 1e6)]));

function line(year: number, secondsAYear: number): void {
  const problems = checkInvariants(w);
  const [text, saving] = worked(() => serialize(w));
  const [, opening] = worked(() => deserialize(text));
  const budget = budgetOf(w);
  const companies = companiesById(w);
  const count = (part: object | undefined) => Object.keys(part ?? {}).length;
  const later = w as World & { past?: object };
  console.log(JSON.stringify({
    year, date: isoFromDay(w.day), companies: companies.length, listed: companies.filter((c) => c.listed).length,
    alive: Object.values(w.persons).filter((p) => p.deathDay === null).length,
    remembered: count(w.persons) + count(later.past) - Object.values(w.persons).filter((p) => p.deathDay === null).length,
    families: count(w.families), tombstones: count(w.tombstones), news: w.news.length, playerNews: w.playerNewsCount,
    saveMB: round(text.length / 1e6), gzMB: round(gzipSync(text).length / 1e6),
    yearSeconds: round(secondsAYear), saveSeconds: round(saving), openSeconds: round(opening), heapMB: Math.round(process.memoryUsage().heapUsed / 1e6),
    value: round(companies.reduce((sum, c) => sum + marketValue(w, c), 0) / 100), sales: round(companies.reduce((sum, c) => sum + annualRevenue(c), 0) / 100),
    headroom: round(budget.headroom), MB: weights(), ...(problems.length > 0 && { problems: problems.slice(0, 5) }),
  }));
}

const lived = Math.round((w.day - w.startDay) / 365.2425);
line(lived, 0);
for (let year = lived + 1; year <= Number(values.years); year += 1) {
  const [, seconds] = worked(() => advanceDays(w, addMonths(w.day, 12) - w.day));
  if (year % 10 === 0) line(year, seconds);
  if (values.keep !== undefined && year % Number(values.every) === 0) {
    writeFileSync(join(values.keep, `${values.seed}-y${year}.json.gz`), gzipSync(serialize(w)));
  }
}
