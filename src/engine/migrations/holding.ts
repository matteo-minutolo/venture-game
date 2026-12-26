/**
 * The step to version 14, in which companies may own others and do nothing else.
 * Frozen once released: it imports nothing, and the numbers it gives old games are written out here.
 */

/** A copy of `src/datapacks/fittizio-it/holding.json` as it was when this step was released, but for `reach`: in a game begun before, only the player founds holdings. */
export const HOLDINGS_FOR_OLD_GAMES = {
  reach: 'player',
  maxLevels: 5,
  foundingCost: 500000,
  costY: 2000000,
  perCompanyY: 800000,
  attention: 12,
  reserveMonths: 6,
  sizes: [1000000000, 10000000000],
  discount: { base: 0.1, perLevel: 0.03, minority: 0.1, noDividend: 0.05, years: 3, leastPaid: 0.01, most: 0.4 },
  tax: { dividend: 0.012, sale: 0.012, leastPart: 0.1, leastDays: 365 },
  boardPart: 0.2,
  listing: { years: 3, companies: 2, least: 10000000000, float: 0.25, inLine: 2, yearsApart: 2 },
  buyout: { answerDays: 30, everyDays: 365 },
  groups: { most: 100, chance: 0.7, second: 0.33, years: 5, partOfCash: 0.1, found: 0.02, end: 0.07, branch: 0.04, gift: 0.04, list: 0.02, split: 0.12, fold: 0.08, pact: 0.005, quarrel: 0.25, elsewhere: 0.04 },
};

/** What `holdingEvents.json` held then: the life cards about a group, which go after all the others. */
export const HOLDING_CARDS_FOR_OLD_GAMES: readonly unknown[] = [];

/** The first of the ids that are of holdings. */
const FIRST_HOLDING_ID = 2_000_000_000;

/* eslint-disable @typescript-eslint/no-explicit-any -- old shapes have no type */
export function toHoldings(raw: any): any {
  return {
    ...raw,
    pack: {
      ...raw.pack,
      lifeEvents: [...raw.pack.lifeEvents, ...structuredClone(HOLDING_CARDS_FOR_OLD_GAMES)],
      params: { ...raw.pack.params, holding: structuredClone(HOLDINGS_FOR_OLD_GAMES) },
    },
    holdingIds: [],
    nextHoldingId: FIRST_HOLDING_ID,
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */
