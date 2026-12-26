/**
 * The step to version 10, in which the player can found companies. A game begun before gets it by the rules of a new one;
 * a player who founds nothing has nothing more in their game, and it goes on exactly as it would have.
 * Frozen once released: it imports nothing, and the numbers it gives old games are written out here.
 */

/** A copy of `src/datapacks/fittizio-it/founder.json` as it was when this step was released. */
export const FOUNDER_FOR_OLD_GAMES = {
  minCapital: { base: 4000000, perIntensity: 0.5, roundTo: 500000 },
  cost: 0.05,
  leanCosts: 0.7,
  shares: 10000,
  quality: {
    mean: 0.45, byAbility: 0.35, perSectorYear: 0.01, sectorYearsMost: 10,
    luck: 0.12, luckYears: 2, perYoung: 0.05, range: [0.02, 0.98],
  },
  leaders: { payM: [150000, 350000], sharesPermille: [20, 120] },
  poolMostPermille: 200,
  lock: { stages: ['idea', 'seed'], monthsMost: 0 },
  idea: {
    opinionError: 0.5, byAbility: 0.5, byFame: 1, byMood: 1.5, perLeft: 0.75, leftYears: 5,
    worth: [0.15, 0.4, 0.8, 1.6, 3], premiumOn: 5000000,
    askersPerYear: [0, 0, 0.8, 3, 6], askersGrown: 20, askerMost: 1500000, takeMost: 1.5, offerBelow: [0.02, 0.15],
    fadeCurve: 40,
    rounds: { chance: [0, 0.15, 0.55, 0.7, 0.8], months: [0, 4, 14, 14, 14], partMost: [0.2, 0.2, 0.2, 0.25, 0.25], askBelowMonths: 9 },
  },
};

/* eslint-disable @typescript-eslint/no-explicit-any -- old shapes have no type */
export function toFounding(raw: any): any {
  return {
    ...raw,
    pack: { ...raw.pack, params: { ...raw.pack.params, founder: structuredClone(FOUNDER_FOR_OLD_GAMES) } },
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */
