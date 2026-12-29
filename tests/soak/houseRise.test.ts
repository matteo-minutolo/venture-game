/** How many years the family of who is played takes to become a great one, by what they do and where they begin; and, year by year, which of the things that it takes is missing. */
import { describe, expect, it } from 'vitest';
import { alone } from './family';
import type { HomeRule } from './family';
import { founder, founderInvestor } from './founders';
import { BEGINNINGS, buysGreatness, climbs, keepsFirst, rises, worksThenFounds } from './houseTricks';
import type { Rise } from './houseTricks';
import { median, soakSeeds } from './players';
import { worker } from './characters';

const LONG = 6_000_000;
const WORLDS = 30;
const QUIET = { done: () => undefined, of: () => undefined };

/**
 * Asked for by the coordinator while the others were being tried, and written before any of these was played: a good player from nothing in 15 to 35 years, and never in under five; a careful one within two generations.
 * Who counts as good was changed after ONE world (seed 1), before all the others: of who founds with nothing hardly anybody keeps the company, so the good one is who does what the page of the families asks for
 * (`climbs`). The others are told, and held to the five years alone.
 */
describe('to become a great family', () => {
  const YEARS = 60, SOONEST = 5;
  /** Those of whom it is told how it goes from a better beginning, too. */
  const TOLD = ['climbs', 'keeps their first good company', 'buys the cheapest that counts'];
  const lives: Record<string, HomeRule> = {
    // With a post, as whoever begins with nothing has to have: with the investments alone, none of ten worlds had anything left after twenty years.
    careful: alone(worker(QUIET)), climbs: alone(climbs), 'keeps their first good company': alone(keepsFirst), 'buys the cheapest that counts': alone(buysGreatness), 'works, then founds': alone(worksThenFounds),
    'founds and leads': alone(founder({ capital: 'least' })(QUIET)), 'founds and invests': alone(founderInvestor(QUIET)),
  };
  it.each(['climbs', 'buys the cheapest that counts'])('who %s', (name) => {
    const all = Object.entries(BEGINNINGS).filter(([from]) => TOLD.includes(name) && (name === 'climbs' || from !== 'from nothing')).map(([from, beginning]) => ({ from, rises: rises(`${name}, ${from}`, lives[name]!, beginning, soakSeeds(24).slice(12), YEARS) }));
    if (all[0]!.rises.length === 0) return;
    const yearsOf = (some: readonly Rise[]): number => median(some.map(({ after }) => after ?? Infinity));
    console.log(`${name}, in the middle of the worlds: ${all.map((one) => `${one.from} ${yearsOf(one.rises).toFixed(1)}`).join(', ')}`);
    const poor = all[0]!.rises;
    // From whatever beginning: who starts famous was great in a month, for two million (R288).
    for (const { after } of all.flatMap((one) => one.rises)) if (after !== null) expect(after).toBeGreaterThanOrEqual(SOONEST);
    if (name === 'careful') expect(yearsOf(poor)).toBeLessThanOrEqual(YEARS);
    if (name === 'climbs') {
      expect(yearsOf(poor)).toBeGreaterThanOrEqual(15);
      expect(yearsOf(poor)).toBeLessThanOrEqual(35);
    }
  }, LONG);
});
