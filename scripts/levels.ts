/**
 * How good the products are and how well known the people, in worlds left alone for a
 * long time: whether quality runs away towards its ends, and how rare a fame of four
 * stars, four and a half and five is. It only reads the world.
 *
 *   npx tsx scripts/levels.ts --seeds 1,2 --years 10,30,60
 *   ... --set team.effects.productDriftM=0.03
 */
import { parseArgs } from 'node:util';
import { rawFittizioIt } from '../src/datapacks/fittizio-it';
import { advanceDays, createWorld, loadDataPack } from '../src/engine';
import { fameOf } from '../src/engine/fame';
import { areaSkill } from '../src/engine/atWork';

const { values } = parseArgs({
  options: {
    seeds: { type: 'string', default: '1' },
    years: { type: 'string', default: '10,30,60' },
    set: { type: 'string', multiple: true, default: [] },
  },
});
for (const setting of values.set) {
  const [path, value] = setting.split('=') as [string, string];
  const keys = path.split('.');
  const last = keys.pop()!;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- a path given by hand
  const parent = keys.reduce((o: any, key) => o?.[key], rawFittizioIt.params as any);
  if (parent?.[last] === undefined) throw new Error(`no parameter ${path}`);
  parent[last] = JSON.parse(value);
}

const at = (xs: number[], part: number) => (xs.length === 0 ? NaN : xs[Math.min(xs.length - 1, Math.floor(part * xs.length))]!);
const line = (xs: number[]) => {
  const sorted = [...xs].sort((a, b) => a - b);
  return [0, 0.1, 0.5, 0.9, 0.99, 1].map((part) => at(sorted, part).toFixed(2)).join(' ');
};

console.log('least, 10th, median, 90th, 99th of 100, most');
for (const seed of values.seeds.split(',').map(Number)) {
  const w = createWorld(loadDataPack(rawFittizioIt), { seed });
  const start = w.day;
  for (const years of values.years.split(',').map(Number)) {
    advanceDays(w, start + Math.round(365.25 * years) - w.day);
    const live = w.companyIds.map((id) => w.companies[id]!);
    const old = live.filter((c) => w.day - c.foundedDay > 15 * 365.25);
    const quality = (list: typeof live) => list.map((c) => c.quality);
    const atEnds = live.filter((c) => c.quality > 0.95 || c.quality < 0.05).length;
    const people = Object.values(w.persons).filter((p) => p.deathDay === null).map((p) => p.repIndustry);
    const leaders = live.map((c) => fameOf(w, c.ceoId));
    const from = (xs: number[], fame: number) => xs.filter((f) => f >= fame).length;
    console.log(`seed ${seed}, ${years} years, ${live.length} companies, ${people.length} living people`);
    console.log(`  quality           ${line(quality(live))} (${atEnds} within 0.05 of an end)`);
    console.log(`  quality over 15 y ${line(quality(old))} (${old.length} companies)`);
    console.log(`  product skill     ${line(live.filter((c) => c.stage !== 'idea').map((c) => areaSkill(w, c, 'product')))}`);
    console.log(`  fame of leaders   ${line(leaders)}`);
    // Shown from: 4 stars 0.6875, 4.5 stars 0.8125, 5 stars 0.9375 (stars are shown by halves).
    console.log(`  living people shown with 4 stars or more ${from(people, 0.6875)}, 4.5 or more ${from(people, 0.8125)}, 5 stars ${from(people, 0.9375)}`);
  }
}
