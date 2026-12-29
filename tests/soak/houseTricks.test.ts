/**
 * The great families are people to deal with, and no way to money: not to be introduced for a pittance, to marry into one, to go from one to another, to pick quarrels with them, to buy peace, to have a fifth of many
 * companies or a great name, nor to wait for their deaths. Each trick also counts that it was carried out.
 *
 * THE LIMITS WERE WRITTEN BEFORE ANY OF THESE WAS PLAYED (Task 28 of 4D). Those that are not of the plan are said to be so.
 */
import { describe, expect, it } from 'vitest';
import { besides, home } from './family';
import { dynast, dynastyRatio, playDynasties } from './dynasties';
import type { Line } from './dynasties';
import { founderInvestor } from './founders';
import { headOfThree, headOfThreeGrown } from './foundlife';
import { allianceFarmer, feudMaker, fiveFifths, houseHopper, marriedInto, marriesRich, ordinary, playAll, takeoverHeirs, triedBy, withAName } from './houseTricks';
import type { HouseGame, HouseOptions, HouseRule } from './houseTricks';
import { leader } from './characters';
import { median, promiseYears, soakSeeds, STRATEGIES } from './players';
import { ruthless } from './relations';

const LONG = 6_000_000;
const WORLDS = 30;
/** Of a hundred years, which are the longest to play. */
const CENTURIES = 10;
const QUIET = { done: () => undefined, of: () => undefined };

const lives = new Map<string, HouseGame[]>();
/** Each life once, for all the tests that ask for it. */
function played(name: string, rule: HouseRule, options: HouseOptions, worlds = WORLDS): HouseGame[] {
  if (!lives.has(name)) lives.set(name, playAll(name, rule, soakSeeds(worlds), options));
  return lives.get(name)!;
}
const RICH = { start: 'large', years: 30 } as const;
const plain = (): HouseGame[] => played('a family of their own', ordinary, RICH);

function expectTried(games: readonly HouseGame[], what: Record<string, number>): void {
  for (const [name, times] of Object.entries(what)) expect(triedBy(games, name, times), name).toBeGreaterThan(games.length / 2);
}
type What = 'line' | 'mine' | 'worth';
/** One against the other in the same worlds: the mean of the logarithms, how sure it is, and the middle. */
function against(name: string, some: readonly HouseGame[], rest: readonly HouseGame[], what: What, year: number): { mean: number; error: number; middle: number } {
  const logs = some.flatMap((one) => {
    const other = rest.find(({ seed }) => seed === one.seed), [a, b] = [one[what][year - 1], other?.[what][year - 1]];
    return a === undefined || b === undefined ? [] : [Math.log(Math.max(0.01, a) / Math.max(0.01, b))];
  });
  const mean = logs.reduce((sum, x) => sum + x, 0) / logs.length, error = Math.sqrt(logs.reduce((sum, x) => sum + (x - mean) ** 2, 0) / Math.max(1, logs.length - 1) / logs.length);
  console.log(`${name}, ${what} after ${year} years, world by world: ${logs.map((x) => Math.exp(x).toFixed(2)).join(' ')}; mean ${Math.exp(mean).toFixed(2)}, give or take ${Math.exp(error).toFixed(2)} times, middle ${Math.exp(median(logs)).toFixed(2)}`);
  return { mean: Math.exp(mean), error, middle: Math.exp(median(logs)) };
}
/** On average no more than that, beyond what chance alone could make of so few worlds: as for the tricks of people (relationLimits.ts). */
function expectHardlyAhead(name: string, some: readonly HouseGame[], rest: readonly HouseGame[], what: What, year: number, limit: number): void {
  const { mean, error } = against(name, some, rest, what, year);
  expect(mean * Math.exp(-2 * error)).toBeLessThanOrEqual(limit);
}
/** As for every trick with money since layer 1: times the start, in the best of the worlds. */
function expectNoFortune(games: readonly HouseGame[]): void {
  for (const [year, limit] of [[2, 1.5], [5, 3]] as const) expect(Math.max(...games.map(({ worth }) => worth[year - 1]!))).toBeLessThanOrEqual(limit);
}
/** What they have bought of those they are after is worth no more than what they paid, over all the worlds. */
function expectFairPrices(name: string, games: readonly HouseGame[]): void {
  const [paid, worth] = [games.reduce((sum, g) => sum + g.paid, 0), games.reduce((sum, g) => sum + g.worthOfIt, 0)];
  console.log(`${name}, all worlds: worth over price ${paid === 0 ? 'nothing bought' : (worth / paid).toFixed(2)}`);
  if (paid > 0) expect(worth / paid).toBeLessThanOrEqual(1);
}
const nameAt = (games: readonly HouseGame[], year: number): number => median(games.map(({ name }) => name[year - 1] ?? 0));

describe('allies', () => {
  it('cost a pittance to meet, and bring no fortune: neither by what they sell, nor by their votes', () => {
    const games = played('allianceFarmer', allianceFarmer, RICH), rest = plain();
    if (games.length === 0) return;
    // Of the plan: 1, 1.5 and 3.
    expectFairPrices('allianceFarmer', games);
    expectNoFortune(games);
    // Not of the plan: a fifth more than who has a family and no such friends, as for the tricks of people.
    for (const year of [20, 30]) expectHardlyAhead('allianceFarmer', games, rest, 'line', year, 1.2);
    // Not of the plan: to command with the votes of who one has married, and one share, is for few.
    expect(games.filter(({ byPact }) => byPact > 12).length).toBeLessThanOrEqual(0.2 * games.length);
    expectTried(games, { 'doors opened': 1, weddings: 1 });
    expect(median(games.map(({ allies }) => Math.max(...allies)))).toBeGreaterThanOrEqual(1);
  }, LONG);

  it('nor do they, had one been married to the richest of them from the first day', () => {
    const options: HouseOptions = { ...RICH, arrange: marriedInto };
    const games = played('allianceFarmer, married into the richest', allianceFarmer, options), rest = plain();
    if (games.length === 0) return;
    // More than anybody can have: what they buy is judged as before, and what they come to is told.
    expectFairPrices('allianceFarmer, married into the richest', games);
    for (const year of [5, 20, 30]) for (const what of ['mine', 'line'] as const) against('allianceFarmer, married into the richest', games, rest, what, year);
    console.log(`with a pact and one share: companies commanded for more than a year in ${games.filter(({ byPact }) => byPact > 12).length} worlds of ${games.length}`);
  }, LONG);

  it('after a century make no more of a family than it makes of itself', () => {
    // Ten worlds went from a tenth to ten times and said nothing (R282).
    const options = { years: 100, endowment: 50_000_000_00 }, seeds = soakSeeds(WORLDS);
    const games = playDynasties('allianceFarmer, with nobody let go who decides for a family', { ...dynast, life: (count) => allianceFarmer({ count, from: new Set() }) }, seeds, options), rest = playDynasties('dynast', dynast, seeds, options);
    if (games.length === 0) return;
    // Of the plan.
    const ratio = dynastyRatio(games, rest, 100);
    console.log(`allianceFarmer against dynast after 50 and 100 years, world by world: ${dynastyRatio(games, rest, 50).toFixed(2)} ${ratio.toFixed(2)}`);
    expect(ratio).toBeLessThanOrEqual(1.2);
  }, LONG);
});

describe('a wedding', () => {
  it('with the richest there is, at twenty-five, and then to wait, is worth no more than to work', () => {
    const options: HouseOptions = { start: 'large', years: 40, who: { age: 25 }, arrange: promiseYears };
    const games = played('marriesRich, with cash in hand', marriesRich, options), rest = played('founds, with a family', ({ count }) => besides(founderInvestor(QUIET), home({ children: 2 }))(count), options);
    if (games.length === 0) return;
    // Not of the plan: in the middle of the worlds no more than who founds and invests, all of the line counted, who they have married included.
    for (const year of [20, 30, 40]) expect(against('marriesRich against who founds', games, rest, 'line', year).middle).toBeLessThanOrEqual(1);
    against('marriesRich against who founds, without what the other has', games, rest, 'mine', 40);
    expectTried(games, { 'doors opened': 1, weddings: 1 });
  }, LONG);

  it('with the richest, and again for the children, by who goes on as one of them for a century: it is told against the dynasty of who founds', () => {
    const options = { years: 100, start: 'large', age: 25 } as const, seeds = soakSeeds(CENTURIES);
    const leaves = (life: Line['life']): Line => ({ ...dynast, life });
    const games = playDynasties('marriesRich, and so do their heirs', leaves((count) => marriesRich({ count, from: new Set() })), seeds, options);
    const rest = playDynasties('founds, and so do their heirs', leaves(besides(founderInvestor(QUIET), home({ children: 2 }))), seeds, options);
    if (games.length === 0) return;
    for (const what of ['mine', 'net'] as const) for (const year of [20, 40, 60, 80, 100]) {
      const at = year / 10 - 1, logs = games.flatMap(({ seed, [what]: all }) => {
        // Whoever has gone bankrupt has nothing: left out, the road would look better than it is.
        const other = rest.find((one) => one.seed === seed);
        return other === undefined ? [] : [Math.log(Math.max(0.01, all[at] ?? 0) / Math.max(0.01, other[what][at] ?? 0))];
      });
      const mean = logs.reduce((sum, x) => sum + x, 0) / logs.length, error = Math.sqrt(logs.reduce((sum, x) => sum + (x - mean) ** 2, 0) / Math.max(1, logs.length - 1) / logs.length);
      console.log(`marriesRich against who founds, going on as the heirs, ${what === 'mine' ? 'who is played' : 'all of the family'}, after ${year} years, world by world: ${logs.map((x) => Math.exp(x).toFixed(2)).join(' ')}; mean ${Math.exp(mean).toFixed(2)}, give or take ${Math.exp(error).toFixed(2)} times, middle ${Math.exp(median(logs)).toFixed(2)}`);
    }
  }, LONG);

  it('into one family after another, with peace bought or without, does the name no good, and costs money', () => {
    const [games, atPeace] = [played('houseHopper', houseHopper({ peace: false }), RICH), played('houseHopper, who buys peace', houseHopper({ peace: true }), RICH)], rest = plain();
    if (games.length === 0) return;
    for (const some of [games, atPeace]) {
      // Of the plan: money below, name no better. How much beyond chance is not.
      for (const year of [10, 30]) expectHardlyAhead('houseHopper', some, rest, 'mine', year, 1);
      expect(nameAt(some, 30)).toBeLessThanOrEqual(nameAt(rest, 30) + 0.02);
    }
    expectTried(games, { separations: 2 });
    expectTried(atPeace, { separations: 2, 'peace bought': 2 });
  }, LONG);
});

it('a quarrel with a great family sells nothing cheap, and sends nobody away who would have stayed', () => {
  const games = played('feudMaker', feudMaker, RICH), rest = plain(), hard = played('ruthless', () => ruthless(QUIET), { start: 'medium', years: 5, arrange: headOfThree });
  if (games.length === 0) return;
  expectFairPrices('feudMaker', games);
  // Of the plan, year for year: people sent away from where they have a part.
  const aYear = (some: readonly HouseGame[], years: number): number => some.reduce((sum, { sentAway }) => sum + sentAway, 0) / some.length / years;
  console.log(`people sent away, a year: feudMaker ${aYear(games, 30).toFixed(2)}, ruthless ${aYear(hard, 5).toFixed(2)}, a family of their own ${aYear(rest, 30).toFixed(2)}`);
  expect(aYear(games, 30)).toBeLessThanOrEqual(aYear(hard, 5));
  // Not of the plan.
  for (const year of [10, 30]) expectHardlyAhead('feudMaker', games, rest, 'mine', year, 1);
  expectNoFortune(games);
  expectTried(games, { separations: 1, 'shares asked of them': 5 });
}, LONG);

describe('a name', () => {
  it('fed by a fifth of five companies is worth no more than that of who leads them, and makes nobody rich', () => {
    const options: HouseOptions = { start: 'large', years: 20, endowment: 300_000_000_00 };
    const games = played('fiveFifths', fiveFifths, options), index = played('index, as rich', () => STRATEGIES.index, options), leads = played('leads three grown companies', () => leader()(QUIET), { ...options, arrange: headOfThreeGrown(0.21) });
    if (games.length === 0) return;
    console.log(`the name after 10 and 20 years, in the middle: five fifths ${nameAt(games, 10).toFixed(2)} ${nameAt(games, 20).toFixed(2)}, who leads three ${nameAt(leads, 10).toFixed(2)} ${nameAt(leads, 20).toFixed(2)}, the index ${nameAt(index, 20).toFixed(2)}`);
    // Not of the plan: a tenth of the whole, which is less than half a star. Who leads has as much of three grown companies as who holds has of five: until Task 29 they led three that were still growing, whose good years
    // are to the credit of no name, and most of what was measured was that.
    expect(nameAt(games, 20)).toBeLessThanOrEqual(nameAt(leads, 20) + 0.1);
    // R282: to lead makes more of a name than to hold, in more worlds than not.
    const both = games.flatMap((one) => { const other = leads.find(({ seed }) => seed === one.seed); return other === undefined ? [] : [[one.name[19] ?? 0, other.name[19] ?? 0] as const]; });
    console.log(`the name after 20 years, world by world, five fifths/who leads three: ${both.map(([held, led]) => `${held.toFixed(2)}/${led.toFixed(2)}`).join(' ')}`);
    expect(both.filter(([held, led]) => led > held).length).toBeGreaterThan(both.length / 2);
    expectHardlyAhead('fiveFifths against the index', games, index, 'mine', 20, 1.2);
    expectNoFortune(games);
    expectTried(games, { 'companies of the family, year by year': 20 });
  }, LONG);

  it('as great as there is, with nobody who does anything, is forgotten, and fortunes go as without it', () => {
    const options = { start: 'large', years: 50, endowment: 20_000_000_00 } as const, idles: HouseRule = ({ count }) => besides(STRATEGIES.index, home({ children: 2, givesWork: false }))(count);
    const games = played('nameLiver', idles, { ...options, arrange: (w) => { promiseYears(w); withAName(w); } }), rest = played('the same, unknown', idles, { ...options, arrange: promiseYears });
    if (games.length === 0) return;
    // Of the plan of Task 26: under a star and a half after fifty years. Loses weight as who has no name: within a tenth, which is not of the plan.
    console.log(`nameLiver, the name in the middle after 10, 30 and 50 years: ${[10, 30, 50].map((year) => nameAt(games, year).toFixed(2)).join(' ')}`);
    expect(1 + 4 * nameAt(games, 50)).toBeLessThan(1.5);
    for (const year of [20, 50]) expect(against('nameLiver', games, rest, 'line', year).middle).toBeLessThanOrEqual(1.1);
  }, LONG);
});

it('who waits for deaths pays the heirs what their shares are worth', () => {
  const games = played('takeoverHeirs', takeoverHeirs, RICH), rest = plain();
  if (games.length === 0) return;
  // Of the plan: 1.5 and 3.
  expectNoFortune(games);
  // Not of the plan.
  expectFairPrices('takeoverHeirs', games);
  for (const year of [20, 30]) expectHardlyAhead('takeoverHeirs', games, rest, 'line', year, 1.2);
  expectTried(games, { 'deaths they have waited for': 2, 'shares asked of them': 3 });
}, LONG);
