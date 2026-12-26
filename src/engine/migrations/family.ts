/**
 * The step to version 13, in which the player has a family of their own and is the first of a dynasty.
 * Frozen once released: it imports nothing, and the numbers it gives old games are written out here.
 */

/** A copy of `src/datapacks/fittizio-it/family.json` as it was when this step was released, but for `reach`: in a game begun before, only the family of the player follows these rules. */
export const FAMILIES_FOR_OLD_GAMES = {
  dynasty: {
    reach: 'player', living: 40, distantYears: 30, cardsAYear: 2, mourningDays: 30, noticesAYear: 6,
    relatives: {
      marryY: [[18, 0], [22, 0.05], [27, 0.13], [38, 0.06], [50, 0.015], [65, 0]], childY: [[18, 0.25], [30, 0.25], [38, 0.1], [45, 0]], most: 3, partY: 0.006, sameSex: 0.05, yearsApart: [-6, 8],
    },
  },
  marriage: {
    offers: 3,
    known: 1,
    places: { friends: { cost: [5000, 15000, 50000] }, work: { cost: [0, 0, 0] }, town: { cost: [3000, 10000, 40000] }, charity: { cost: [20000, 60000, 300000] } },
    yearsApart: 12,
    gestures: {
      evening: { cost: [8000, 25000, 80000], attention: 3, warmth: 6 },
      trip: { cost: [60000, 200000, 1000000], attention: 8, warmth: 14 },
      present: { cost: [20000, 60000, 300000], attention: 0, warmth: 5 },
      relatives: { cost: [5000, 10000, 30000], attention: 5, warmth: 9 },
    },
    gesturesAMonth: 2,
    warmth: { first: 20, yes: 70, leastMonths: 9, fadeM: 3 },
    wedding: [500000, 2500000, 12000000],
    cold: { below: 15, months: 12 },
    settlement: { part: 0.25, most: 0.5 },
    againYears: 6,
    spouseLiving: 0.4,
  },
  children: {
    chance: [[18, 0.5], [30, 0.5], [38, 0.3], [45, 0]],
    most: 6,
    waitMonths: 9,
    nameDays: 60,
    adoption: { aYear: 3, ages: [0, 8], cost: 600000 },
    edge: 0.5,
    mostEdge: 0.125,
    traits: [{ at: 8, chance: 1 }, { at: 16, chance: 0.5 }],
    livingM: [40000, 90000, 250000],
  },
  upbringing: {
    ages: [6, 11, 14],
    answerDays: 30,
    schools: { state: { costY: 0, ahead: 0 }, private: { costY: 1200000, ahead: 0.06 }, abroad: { costY: 4500000, ahead: 0.1 } },
    mentor: { fromAge: 14, opinion: 20, stars: 3.5, adds: 0.04 },
  },
  placing: { tooHighBy: 1, years: 2, lesson: 1.5, leave: 1.5 },
  health: {
    oldFrom: 90,
    old: { serious: [1, 3], lastStretch: [2, 3] },
    conditions: {
      tired: { attention: 5, fromAge: 18, perYear: 0, months: [0, 0], most: 1 },
      ailment: { attention: 3, fromAge: 60, perYear: 0.08, months: [0, 0], most: 2 },
      mild: { attention: 10, fromAge: 18, perYear: 0.06, months: [2, 4], most: 1 },
      serious: { attention: 20, fromAge: 18, perYear: 0.01, months: [4, 18], most: 1 },
      lastStretch: { attention: 40, fromAge: 18, perYear: 0, months: [2, 6], most: 1 },
    },
    care: [
      { costM: 0, last: 1, quicker: 0, eases: 0 }, { costM: 300000, last: 0.9, quicker: 0.4, eases: 0.25 }, { costM: 1500000, last: 0.82, quicker: 0.8, eases: 0.5 },
    ],
    rest: { upTo: 40, quicker: 0.2 },
    strain: { months: 12, most: 0.15 },
  },
};

/** What the new kinds of notes count for, and for how long: for each a number that an old game does not have. */
export const NOTES_OF_FAMILIES = {
  weights: { marriedIn: 20, left: -30, wishDenied: -20, wishHelped: 15, passedOver: -15 },
  years: { marriedIn: 8, left: 10, wishDenied: 8, wishHelped: 8, passedOver: 5 },
};

/** The first of the ids that are of the family of the player. */
const FIRST_KIN_ID = 3_000_000_000;

/* eslint-disable @typescript-eslint/no-explicit-any -- old shapes have no type */
export function toFamilies(raw: any): any {
  const { params } = raw.pack;
  const { weights, years } = params.bonds;
  const me = raw.playerId === null ? null : raw.persons[raw.playerId];
  // Whoever plays has done so since the first day: nobody has taken their place yet.
  const dynasty = me === null ? null : {
    familyId: me.familyId, founderId: me.id, nextKinId: FIRST_KIN_ID, heads: [{ personId: me.id, from: raw.startDay, to: null, why: 'founded' }],
  };
  return {
    ...raw,
    player: raw.player === null ? null : { ...raw.player, courtship: null },
    pack: {
      ...raw.pack,
      params: {
        ...params, bonds: { ...params.bonds, weights: { ...weights, ...NOTES_OF_FAMILIES.weights }, years: { ...years, ...NOTES_OF_FAMILIES.years } }, ...structuredClone(FAMILIES_FOR_OLD_GAMES),
      },
    },
    dynasty,
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */
