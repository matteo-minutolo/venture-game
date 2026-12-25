/**
 * What moves a young company, in a world left alone for some years: how much of its
 * monthly growth comes from the idea, from who leads it, from who sells and from how
 * well known its leaders are; and what operations, finance and product are worth.
 * For each: the gap between a good one and a poor one (the tenth and the ninetieth of
 * a hundred, among the companies there are), and between the best and the worst there
 * can be. It only reads the world.
 *
 *   npx tsx scripts/people.ts --seeds 1,2,3 --years 5
 *   ... --set team.effects.commercialGrowth=0.05
 */
import { parseArgs } from 'node:util';
import { rawFittizioIt } from '../src/datapacks/fittizio-it';
import { advanceDays, createWorld, loadDataPack } from '../src/engine';
import { fameSalesM, leadFame } from '../src/engine/fame';
import { growthParts } from '../src/engine/financials';
import { areaSkill, leadSkill } from '../src/engine/atWork';
import type { Company, World } from '../src/engine';

const { values } = parseArgs({
  options: {
    seeds: { type: 'string', default: '1,2,3' },
    years: { type: 'string', default: '5' },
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

const YOUNG: readonly Company['stage'][] = ['seed', 'early', 'growth'];
const quantile = (xs: number[], part: number) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(part * xs.length))]!;
/** The gap between the ninetieth and the tenth of a hundred. */
const gap = (xs: number[]) => quantile(xs, 0.9) - quantile(xs, 0.1);
const pct = (x: number) => `${(100 * x).toFixed(2)}%`;

/** What a point of product skill has added to quality after some months in the post. */
const productBuilt = ({ productDriftM: added, productFadeM: fades }: { productDriftM: number; productFadeM: number }, months: number) =>
  (fades === 0 ? added * months : (added / fades) * (1 - (1 - fades) ** months));

const samples: Record<string, number[]> = {
  idea: [], ceo: [], commercial: [], fame: [], operations: [], finance: [], product: [], fameLevel: [], commercialSkill: [],
};
let world!: World;
for (const seed of values.seeds.split(',').map(Number)) {
  const w = createWorld(loadDataPack(rawFittizioIt), { seed });
  advanceDays(w, Math.round(365.25 * Number(values.years)));
  world = w;
  const { model, team: { effects } } = w.pack.params;
  const built = productBuilt(effects, 24);
  for (const id of w.companyIds) {
    const c = w.companies[id]!;
    if (!YOUNG.includes(c.stage) || c.revenueM <= 0) continue;
    const weight = model.traitWeight[c.stage];
    const parts = growthParts(w, c);
    samples.idea!.push(weight * (parts.quality - model.qualityGrowth * c.polish));
    samples.ceo!.push(weight * parts.ceo);
    samples.commercial!.push(weight * parts.commercial);
    samples.fame!.push(weight * parts.fame);
    // On all the costs, on the overhead, and on quality, which then moves growth as the idea does.
    samples.operations!.push(effects.operationsCosts * (areaSkill(w, c, 'operations') - 0.5));
    samples.finance!.push(effects.financeOverhead * (areaSkill(w, c, 'finance') - 0.5));
    samples.product!.push(built * (areaSkill(w, c, 'product') - 0.5) * model.qualityGrowth * weight);
    samples.fameLevel!.push(leadFame(w, c));
    samples.commercialSkill!.push(areaSkill(w, c, 'commercial'));
    void leadSkill;
  }
}
const { model, team: { effects }, fame } = world.pack.params;
const n = samples.idea!.length;
console.log(`${n} young companies with sales, ${values.seeds} after ${values.years} years`);
console.log('Monthly growth, a good one against a poor one (90th against 10th of 100) | the best against the worst there can be');
const best = {
  idea: model.qualityGrowth * 0.96, ceo: model.ceoGrowth * 0.8, commercial: effects.commercialGrowth * 0.8,
  fame: fameSalesM(world, 1) - fameSalesM(world, 0),
};
for (const key of ['idea', 'ceo', 'commercial', 'fame'] as const) {
  console.log(`  ${key.padEnd(11)} ${pct(gap(samples[key]!)).padStart(7)} a month | ${pct(best[key]).padStart(7)}   (median company ${pct(quantile(samples[key]!, 0.5))})`);
}
const people = gap(samples.ceo!) + gap(samples.commercial!) + gap(samples.fame!);
console.log(`  people (CEO + commercial + fame) ${pct(people)} against idea ${pct(gap(samples.idea!))}: idea to people ${(gap(samples.idea!) / people).toFixed(2)} to 1`);
console.log(`  operations  ${pct(gap(samples.operations!))} of all costs | ${pct(effects.operationsCosts * 0.8)}`);
console.log(`  finance     ${pct(gap(samples.finance!))} of the overhead | ${pct(effects.financeOverhead * 0.8)}; ${pct(effects.financeRoundPrice * 0.8)} on the price of a round at most`);
console.log(`  product     ${pct(gap(samples.product!))} a month more growth after two years in the post | ${pct(productBuilt(effects, 24) * 0.8 * model.qualityGrowth)}`);
console.log(`  lead fame of young companies: 10th ${quantile(samples.fameLevel!, 0.1).toFixed(2)}, median ${quantile(samples.fameLevel!, 0.5).toFixed(2)}, 90th ${quantile(samples.fameLevel!, 0.9).toFixed(2)} (centre ${fame.centre})`);
console.log(`  commercial skill at work: 10th ${quantile(samples.commercialSkill!, 0.1).toFixed(2)}, median ${quantile(samples.commercialSkill!, 0.5).toFixed(2)}, 90th ${quantile(samples.commercialSkill!, 0.9).toFixed(2)}`);
