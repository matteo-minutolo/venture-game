/**
 * The step to version 15, in which who is played may die, and somebody of their family goes on.
 * Frozen once released: it imports nothing, and the numbers it gives old games are written out here.
 */

/** A copy of `src/datapacks/fittizio-it/estate.json` as it was when this step was released, but for its notes: only what the player and their relatives leave is divided and taxed. */
export const ESTATES_FOR_OLD_GAMES = {
  reach: 'player',
  tax: { exemptEach: 100000000, exemptMost: 300000000, brackets: [[0, 0.1], [1000000000, 0.2], [10000000000, 0.3]], years: 5, keepMonths: 6, sharesPart: 0.5 },
  split: { spouseY: 0.1 },
  gifts: { countYears: 10, answerYears: 5, aYear: 12 },
  slighted: { below: 0.5, most: -60 },
  retirement: { fromAge: 60, keepYears: 10 },
  pact: { years: 5, joinFrom: 0, leaveBelow: -40 },
  passage: { famePart: 0.3, fameStars: 3, contactsFrom: 20, contactsPart: 0.33, contactsMost: 25, houseFrom: 500000000, houseY: 0.02 },
  grace: { fromAge: 60, years: 5, descendants: 3, ages: [25, 45] },
};

/** What the new kinds of notes count for, and in how many years they fade. */
export const NOTES_OF_ESTATES = { weights: { slighted: -20, heirOf: 8 }, years: { slighted: 15, heirOf: 10 } };

const DAYS_PER_YEAR = 365.2425;

/* eslint-disable @typescript-eslint/no-explicit-any -- old shapes have no type */
export function toEstates(raw: any): any {
  const { params } = raw.pack;
  const { weights, years } = params.bonds;
  const me = raw.playerId === null ? null : raw.persons[raw.playerId];
  // Nobody played could die until today: who is old already has some years for sure, from the month in which their family counts (arrivals.ts).
  const isOld = me !== null && raw.player?.gameOver === false && raw.day - me.birthDay >= ESTATES_FOR_OLD_GAMES.grace.fromAge * DAYS_PER_YEAR;
  return {
    ...raw,
    pack: {
      ...raw.pack,
      params: {
        ...params, bonds: { ...params.bonds, weights: { ...weights, ...NOTES_OF_ESTATES.weights }, years: { ...years, ...NOTES_OF_ESTATES.years } }, estate: structuredClone(ESTATES_FOR_OLD_GAMES),
      },
    },
    dynasty: raw.dynasty === null || !isOld ? raw.dynasty : { ...raw.dynasty, grace: {} },
    wills: {},
    gifts: [],
    taxDue: [],
    pacts: {},
    passing: null,
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */
