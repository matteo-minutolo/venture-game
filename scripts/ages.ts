/**
 * The abilities of people in worlds left alone for centuries: whether what they can do on
 * average drifts, how rare five stars are at each age, and how often a success raises
 * somebody. The world is small through and through, like that of the long tests, unless
 * `--scale 1`, which is that of the game. It only reads the world.
 *
 *   npx tsx scripts/ages.ts --seeds 1 --years 300 --scale 0.05
 *   ... --set abilities.birth.mean=0.46
 */
import { parseArgs } from 'node:util';
import { rawFittizioIt } from '../src/datapacks/fittizio-it';
import { ABILITIES, advanceDays, createWorld, loadDataPack } from '../src/engine';
import { abilityOf, bornPotential } from '../src/engine/abilities';
import { dayFromIso, yearsBetween, ymd } from '../src/engine/calendar';
import type { Person, World } from '../src/engine';

const { values } = parseArgs({
  options: {
    seeds: { type: 'string', default: '1' },
    years: { type: 'string', default: '300' },
    every: { type: 'string', default: '20' },
    scale: { type: 'string', default: '0.05' },
    set: { type: 'string', multiple: true, default: [] },
  },
});
const raw = structuredClone(rawFittizioIt);
for (const setting of values.set) {
  const [path, value] = setting.split('=') as [string, string];
  const keys = path.split('.');
  const last = keys.pop()!;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- a path given by hand
  const parent = keys.reduce((o: any, key) => o?.[key], raw.params as any);
  if (parent?.[last] === undefined) throw new Error(`no parameter ${path}`);
  parent[last] = JSON.parse(value);
}
const scale = Number(values.scale);
for (const sector of raw.sectors as { marketSize: number }[]) sector.marketSize = Math.round(sector.marketSize * scale);

/** Shown as five stars: stars go by halves. */
const TOP = 0.9375;
const mean = (xs: number[]) => (xs.length === 0 ? NaN : xs.reduce((sum, x) => sum + x, 0) / xs.length);
const oneIn = (n: number, among: number) => (n === 0 ? `none of ${among}` : `1 in ${Math.round(among / n)} (${n})`);

/** What is counted of a group of people, over all the moments looked at: somebody who lives long counts at each. */
class Group {
  people = 0;
  born = 0;
  bornTwo = 0;
  potential = 0;
  potentialTwo = 0;
  present = 0;
  presentTwo = 0;

  add(w: World, p: Person): void {
    const count = (xs: number[]) => xs.filter((x) => x >= TOP).length;
    const all = ABILITIES.map((ability) => abilityOf(w, p.id, ability));
    const [born, could, can] = [count(bornPotential(w, p.id)), count(all.map(({ max }) => max)), count(all.map(({ now }) => now))];
    this.people += 1;
    this.born += born;
    this.potential += could;
    this.present += can;
    if (born >= 2) this.bornTwo += 1;
    if (could >= 2) this.potentialTwo += 1;
    if (can >= 2) this.presentTwo += 1;
  }

  /** Each ability of each person counts for the first of a pair, each person for the second. */
  toString(): string {
    const pair = (n: number, two: number) => `${oneIn(n, ABILITIES.length * this.people)}, two or more ${oneIn(two, this.people)}`;
    return `${this.people} people | at birth ${pair(this.born, this.bornTwo)} | potential ${pair(this.potential, this.potentialTwo)} | present ${pair(this.present, this.presentTwo)}`;
  }
}

const AGES = [18, 25, 35, 45, 55, 65, 75] as const;
const groups = new Map<string, Group>();
const groupOf = (name: string) => {
  let group = groups.get(name);
  if (group === undefined) groups.set(name, (group = new Group()));
  return group;
};

for (const seed of values.seeds.split(',').map(Number)) {
  const w = createWorld(loadDataPack(raw), { seed, scale });
  const [from, every] = [ymd(w.day).y, Number(values.every)];
  let [worked, raises] = [0, 0];
  console.log(`seed ${seed}, scale ${scale}: averages of the five abilities of the living over 18, and of those with a post`);
  for (let year = 0; year <= Number(values.years); year++) {
    if (year > 0) {
      const before = w.day;
      advanceDays(w, dayFromIso(`${from + year}-01-01`) - w.day);
      worked += Object.keys(w.roles).length;
      for (const p of Object.values(w.persons)) if (p.raises !== undefined && p.raises.day > before) raises += 1;
    }
    if (year % every !== 0) continue;
    const living = Object.values(w.persons).filter((p) => p.deathDay === null);
    const atWork = living.filter((p) => w.roles[p.id] !== undefined);
    const line = (people: Person[]) => {
      const all = people.flatMap((p) => ABILITIES.map((ability) => abilityOf(w, p.id, ability)));
      const age = mean(people.map((p) => yearsBetween(p.birthDay, w.day)));
      return `${String(people.length).padStart(6)} present ${mean(all.map((a) => a.now)).toFixed(3)} potential ${mean(all.map((a) => a.max)).toFixed(3)} age ${age.toFixed(1)} fame ${mean(people.map((p) => p.repIndustry)).toFixed(2)}`;
    };
    const leading = mean(w.companyIds.map((id) => abilityOf(w, w.companies[id]!.ceoId, 'lead').now));
    const rate = worked === 0 ? '' : ` | raises ${(1000 * raises / worked).toFixed(1)} per 1,000 years in a post`;
    console.log(`  year ${String(year).padStart(3)} | all ${line(living)} | at work ${line(atWork)} | CEOs, lead ${leading.toFixed(3)}${rate}`);
    [worked, raises] = [0, 0];
    for (const p of living) {
      const age = yearsBetween(p.birthDay, w.day);
      groupOf(`${[...AGES].reverse().find((least) => age >= least) ?? 0}+`).add(w, p);
      if (w.roles[p.id] !== undefined) groupOf('at work').add(w, p);
      groupOf('everybody').add(w, p);
    }
  }
}
console.log('five stars, per ability and in two or more, by age; people are counted each time they are looked at');
for (const [name, group] of [...groups].sort(([a], [b]) => a.localeCompare(b))) console.log(`  ${name.padEnd(12)} ${group}`);
