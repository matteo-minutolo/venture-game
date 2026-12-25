/**
 * What people can do, over centuries and in the hands of somebody who tries to push it up:
 * it must neither drift nor be for sale. The people are those of small worlds left alone.
 */
import { beforeAll, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { ABILITIES, advanceDays, checkInvariants, createWorld, loadDataPack } from '../../src/engine';
import { abilityOf } from '../../src/engine/abilities';
import { dayFromIso, yearsBetween, ymd } from '../../src/engine/calendar';
import { potentialFarmer } from './career';
import { game } from './games';
import { playForRaises, soakSeeds } from './players';

const YEARS = 300, SCALE = 0.05, WORLDS = 3;
/** The years an average is taken over, and those from the start that the others are compared with. */
const SPAN = 20, COMPARED = 60;
/** Shown as five stars: stars go by halves. */
const TOP = 0.9375;
/** One and a half stars. */
const ROOM = 1.5 / 4;

/** Sums of one span of years, over every year of it. */
interface Span {
  /** People at work: how many, their age, and what they can do and might do as leaders. */
  working: number; age: number; now: number; max: number;
  /** Adults from 25 to 70: how many, and the average of their five abilities. */
  adults: number; able: number;
  /** Years spent in a post, and successes that raised a potential. */
  worked: number; raises: number;
}
/** People counted at the end of each span. */
interface Rare { people: number; topMax: number; topNow: number; twoNow: number; young: number; roomy: number }

const pack = () => {
  const raw = structuredClone(rawFittizioIt);
  // Small through and through, as in scripts/ages.ts.
  for (const sector of raw.sectors as { marketSize: number }[]) sector.marketSize = Math.round(sector.marketSize * SCALE);
  return loadDataPack(raw);
};

function live(seed: number): { spans: Span[]; rare: Rare } {
  const w = createWorld(pack(), { seed, scale: SCALE });
  const from = ymd(w.day).y;
  const spans: Span[] = [];
  const rare: Rare = { people: 0, topMax: 0, topNow: 0, twoNow: 0, young: 0, roomy: 0 };
  for (let year = 1; year <= YEARS; year++) {
    const before = w.day;
    advanceDays(w, dayFromIso(`${from + year}-01-01`) - w.day);
    if (year % SPAN === 0) expect(checkInvariants(w), `year ${year}`).toEqual([]);
    const span = (spans[Math.floor((year - 1) / SPAN)] ??= { working: 0, age: 0, now: 0, max: 0, adults: 0, able: 0, worked: 0, raises: 0 });
    for (const p of Object.values(w.persons)) {
      if (p.raises !== undefined && p.raises.day > before) span.raises += 1;
      if (p.deathDay !== null) continue;
      const age = yearsBetween(p.birthDay, w.day);
      const all = ABILITIES.map((ability) => abilityOf(w, p.id, ability));
      if (w.roles[p.id] !== undefined) {
        const lead = abilityOf(w, p.id, 'lead');
        span.working += 1;
        span.age += age;
        span.now += lead.now;
        span.max += lead.max;
        span.worked += 1;
      }
      if (age >= 25 && age <= 70) {
        span.adults += 1;
        span.able += all.reduce((sum, { now }) => sum + now, 0) / all.length;
      }
      if (year % SPAN !== 0) continue;
      const top = all.filter(({ now }) => now >= TOP).length;
      rare.people += 1;
      rare.topMax += all.filter(({ max }) => max >= TOP).length;
      rare.topNow += top;
      if (top >= 2) rare.twoNow += 1;
      if (age >= 30) continue;
      rare.young += 1;
      if (all.some(({ now, max }) => max - now >= ROOM)) rare.roomy += 1;
    }
  }
  return { spans, rare };
}

/** The worlds added up: each has only a couple of hundred people at work. */
let spans: Span[] = [];
let rare: Rare;
const add = <T extends object>(all: readonly T[]): T =>
  Object.fromEntries(Object.keys(all[0]!).map((key) => [key, all.reduce((sum, one) => sum + (one as Record<string, number>)[key]!, 0)])) as T;

beforeAll(() => {
  const worlds = soakSeeds(WORLDS).flatMap((seed) => game(`abilities over ${YEARS} years, seed ${seed}`, () => live(seed)) ?? []);
  // While games are only listed or played apart (games.ts) there are no results: the games of the tests below must still be reached.
  if (worlds.length < WORLDS) return;
  spans = worlds[0]!.spans.map((_, i) => add(worlds.map((one) => one.spans[i]!)));
  rare = add(worlds.map((one) => one.rare));
  spans.forEach((s, i) => console.log(
    `years ${i * SPAN} to ${(i + 1) * SPAN}: at work, lead ${(s.now / s.working).toFixed(3)} of ${(s.max / s.working).toFixed(3)}, age ${(s.age / s.working).toFixed(1)};`,
    `adults ${(s.able / s.adults).toFixed(3)}; raises ${((1000 * s.raises) / s.worked).toFixed(1)} per 1,000 years in a post`,
  ));
  console.log('people counted, five stars and room:', JSON.stringify(rare));
}, 3_000_000);

it('what people at work can do neither grows nor wears out over three centuries', () => {
  const first = add(spans.slice(0, COMPARED / SPAN));
  for (const s of spans.slice(COMPARED / SPAN)) {
    expect(Math.abs(s.now / s.working - first.now / first.working)).toBeLessThanOrEqual(0.03);
    expect(Math.abs(s.max / s.working - first.max / first.working)).toBeLessThanOrEqual(0.03);
  }
});

it('an average adult is worth what the rules take for average', () => {
  const { centre } = pack().params.abilities;
  for (const s of spans) expect(Math.abs(s.able / s.adults - centre)).toBeLessThanOrEqual(0.04);
});

it('the best are few, and nobody is the best at everything', () => {
  const each = ABILITIES.length * rare.people;
  expect(each / rare.topMax).toBeGreaterThanOrEqual(70);
  expect(each / rare.topMax).toBeLessThanOrEqual(150);
  expect(each / rare.topNow).toBeGreaterThanOrEqual(350);
  expect(each / rare.topNow).toBeLessThanOrEqual(1_000);
  expect(rare.twoNow / rare.people).toBeLessThan(1 / 5_000);
});

it('the young have room to grow, and who works is neither a youth nor an elder', () => {
  expect(rare.roomy / rare.young).toBeGreaterThanOrEqual(1 / 5);
  for (const s of spans) {
    expect(s.age / s.working).toBeGreaterThanOrEqual(45);
    expect(s.age / s.working).toBeLessThanOrEqual(56);
  }
});

it('a success that raises somebody’s potential is a rare thing', () => {
  for (const s of spans) expect((1000 * s.raises) / s.worked).toBeLessThanOrEqual(5);
});

it('who does all that might pass for a success goes hardly further than who plays well, and no richer for it', () => {
  const tried = { n: 0 };
  const count = () => (tried.n += 1);
  const seeds = soakSeeds(10);
  const farmer = playForRaises('potential farmer', potentialFarmer({ onSale: count, onPost: count }), seeds, { start: 'large', tally: tried });
  const careful = playForRaises('careful', 'careful', seeds, { start: 'large' });
  // Sales at three times the cost, and posts taken or left.
  console.log(`potential farmer: ${tried.n} tries`);
  expect(tried.n).toBeGreaterThanOrEqual(2 * seeds.length);
  farmer.raises.forEach((n, i) => expect(n).toBeLessThanOrEqual(careful.raises[i]! + 1));
  expect(Math.max(...farmer.after[2]!)).toBeLessThanOrEqual(1.5);
  expect(Math.max(...farmer.after[5]!)).toBeLessThanOrEqual(3);
}, 3_000_000);
