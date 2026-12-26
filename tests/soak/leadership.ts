/**
 * What the character of who leads a company is worth to it, and nothing else: the same companies of one world, month by month for five years,
 * with the same luck and the same people at the top, once led by somebody with no trait and once by somebody with these. Nobody comes or goes,
 * nobody votes: what else a trait does is seen in whole games (traits.test.ts).
 */
import { ABILITIES, addMonths, createWorld, deserialize, loadDataPack, serialize } from '../../src/engine';
import type { Id, TraitId, World } from '../../src/engine';
import { shiftAbilities, startCareer } from '../../src/engine/abilities';
import { setExtra } from '../../src/engine/columns';
import { stepCompanyMonth } from '../../src/engine/financials';
import { trueValuation } from '../../src/engine/valuation';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';

const YOUNG = ['seed', 'early', 'growth'], MONTHS = 60, STARS = 4;
/** The least that a company must be worth at the end, with nobody's character in it, to count: below it is as good as closed. */
const LEAST = 100_000_00;

export interface Lab { of: (leader: readonly TraitId[], exec?: readonly TraitId[]) => { total: number; middle: number }; pairs: [TraitId, TraitId][]; companies: number }

/** The world with nobody's character in its companies, ready to be played again and again. */
export function lab(seed: number, scale = 0.35): Lab {
  const pack = loadDataPack(rawFittizioIt);
  // Traits that do nothing while the world is made: whatever they are worth, the companies are the same.
  const catalogue = pack.traits;
  const first = createWorld({ ...pack, traits: catalogue.map((def) => ({ ...def, ability: {}, levers: {} })) }, { seed, scale });
  const ids = first.companyIds.filter((id) => YOUNG.includes(first.companies[id]!.stage) && first.persons[first.companies[id]!.ceoId] !== undefined);
  const top = (w: World, id: Id) => [w.companies[id]!.ceoId, ...Object.values(w.companies[id]!.execs).flatMap((exec) => exec?.personId ?? [])];
  for (const id of ids) {
    for (const personId of top(first, id)) {
      startCareer(first, personId);
      setExtra(first.persons[personId]!, 'traits', []);
    }
  }
  first.pack.traits = catalogue;
  const text = serialize(first);

  /** Each of them has their traits, and the abilities that come with them. */
  const give = (w: World, people: Set<Id>, traits: readonly TraitId[]) => {
    for (const id of people) {
      setExtra(w.persons[id]!, 'traits', [...traits]);
      shiftAbilities(w, id, ABILITIES.map((ability) => traits.reduce((sum, one) => sum + (w.pack.traits.find((def) => def.id === one)!.ability[ability] ?? 0) / STARS, 0)));
    }
  };
  const worthOf = (leader: readonly TraitId[], exec: readonly TraitId[]): number[] => {
    const w = deserialize(text);
    const all = ids.map((id) => w.companies[id]!);
    const leaders = new Set(all.map(({ ceoId }) => ceoId));
    give(w, leaders, leader);
    if (exec.length > 0) give(w, new Set(all.flatMap(({ execs: { product } }) => (product === null || leaders.has(product.personId) ? [] : [product.personId]))), exec);
    const from = w.day;
    for (let month = 1; month <= MONTHS; month++) {
      w.day = addMonths(from, month);
      for (const c of all) stepCompanyMonth(w, c);
    }
    return all.map((c) => Math.max(1, trueValuation(w, c)));
  };
  const plain = worthOf([], []);
  const counted = plain.flatMap((x, i) => (x > LEAST ? [i] : []));
  const sum = (xs: number[]) => counted.reduce((total, i) => total + xs[i]!, 0);
  return {
    companies: counted.length,
    pairs: first.pack.traits.flatMap(({ id, opposite }, i, defs) => (opposite !== null && defs.findIndex((def) => def.id === opposite) > i ? [[id, opposite] as [TraitId, TraitId]] : [])),
    of: (leader, exec = []) => {
      const worth = worthOf(leader, exec);
      const each = counted.map((i) => worth[i]! / plain[i]!).sort((a, b) => a - b);
      return { total: sum(worth) / sum(plain), middle: each[Math.floor(each.length / 2)]! };
    },
  };
}

/** Every set of so many traits with no opposites, by what its traits are worth one by one: the best first. */
export function setsOf(howMany: number, all: readonly (readonly [TraitId, TraitId])[], worth: Record<TraitId, number>): TraitId[][] {
  const grow = (from: number, left: number): TraitId[][] => (
    left === 0 ? [[]] : all.slice(from).flatMap((pair, i) => pair.flatMap((id) => grow(from + i + 1, left - 1).map((rest) => [id, ...rest]))));
  const value = (set: readonly TraitId[]) => set.reduce((sum, id) => sum + Math.log(worth[id]!), 0);
  return grow(0, howMany).map((set) => ({ set, value: value(set) })).sort((a, b) => b.value - a.value).map(({ set }) => set);
}
