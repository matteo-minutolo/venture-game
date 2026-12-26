/**
 * What each trait of who leads is worth to a company in five years, and the best and the worst sets of four (tests/soak/leadership.ts).
 *
 *   npx tsx scripts/leadership.ts --seeds 1,2
 *   ... --lever product=0.04 --star ambizioso.lead=0.1       with another size of a lever, or other stars of a trait
 */
import { parseArgs } from 'node:util';
import traits from '../src/datapacks/fittizio-it/traits.json';
import { lab, setsOf } from '../tests/soak/leadership';

const { values } = parseArgs({
  options: {
    seeds: { type: 'string', default: '1,2' }, sets: { type: 'string', default: '6' },
    lever: { type: 'string', multiple: true, default: [] }, star: { type: 'string', multiple: true, default: [] },
  },
});
for (const one of values.lever) {
  const [name, size] = one.split('=') as [string, string];
  if (!(name in traits.params.levers)) throw new Error(`no lever ${name}`);
  (traits.params.levers as Record<string, number>)[name] = Number(size);
}
for (const one of values.star) {
  const [path, size] = one.split('=') as [string, string];
  const [id, ability] = path.split('.') as [string, string];
  const def = traits.catalogue.find((trait) => trait.id === id);
  if (def === undefined) throw new Error(`no trait ${id}`);
  (def.ability as Record<string, number>)[ability] = Number(size);
}
const labs = values.seeds.split(',').map((seed) => lab(Number(seed)));
const mean = (xs: number[]) => Math.exp(xs.reduce((sum, x) => sum + Math.log(x), 0) / xs.length);
const measure = (leader: string[], exec: string[] = []) => {
  const got = labs.map((one) => one.of(leader, exec));
  return { total: mean(got.map(({ total }) => total)), middle: mean(got.map(({ middle }) => middle)) };
};
const show = (name: string, { total, middle }: ReturnType<typeof measure>) => console.log(name.padEnd(64), total.toFixed(3), middle.toFixed(3));
console.log(`${labs.map(({ companies }) => companies).join(' + ')} companies; value in all, and of the middle company, against a leader with no trait`);
const { pairs } = labs[0]!;
const worth: Record<string, number> = {};
for (const id of pairs.flat()) {
  const got = measure([id]);
  worth[id] = got.total;
  show(id, got);
}
for (const id of ['perfezionista', 'pragmatico']) show(`${id}, who looks after the product`, measure([], [id]));
// By what their traits are worth one by one, the best first.
const value = (set: readonly string[]) => set.reduce((sum, id) => sum + Math.log(worth[id]!), 0);
const sets = setsOf(4, pairs).map((set) => ({ set, all: value(set) })).sort((a, b) => b.all - a.all).map(({ set }) => set);
const n = Number(values.sets);
for (const set of [...sets.slice(0, n), ...sets.slice(-n)]) show(set.join('+'), measure(set));
