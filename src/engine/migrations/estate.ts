/**
 * The step to version 15, in which who is played may die, and somebody of their family goes on.
 * Frozen once released: it imports nothing, and the numbers it gives old games are written out here.
 */

/** A copy of `src/datapacks/fittizio-it/estate.json` as it was when this step was released, but for its notes: only what the player and their relatives leave is divided and taxed. */
export const ESTATES_FOR_OLD_GAMES = {
  reach: 'player',
  tax: { exemptEach: 100000000, rate: 0.05, years: 5, keepMonths: 6, sharesPart: 0.5 },
  split: { spouseY: 0.1 },
  gifts: { countYears: 10, answerYears: 5, aYear: 12 },
  slighted: { below: 0.5, most: -60 },
  retirement: { fromAge: 60, keepYears: 10 },
  pact: { years: 5, joinFrom: 0, leaveBelow: -40, againYears: 1 },
  passage: { famePart: 0.3, fameStars: 3, contactsFrom: 20, contactsPart: 0.33, contactsMost: 25, houseFrom: 500000000, houseY: 0.02 },
  grace: { fromAge: 60, years: 5, descendants: 3, ages: [25, 45] },
};

/** What the new kinds of notes count for, and in how many years they fade. */
export const NOTES_OF_ESTATES = { weights: { slighted: -20, heirOf: 8 }, years: { slighted: 15, heirOf: 10 } };

/** What `estateEvents.json` held then: the life cards about what one leaves, which go after all the others. */
export const ESTATE_CARDS_FOR_OLD_GAMES: readonly unknown[] = [
  { id: 'rigaSulFoglio', theme: 'family', who: ['spouse'], age: [50, 120], needs: ['wed', 'noWill'], weight: 1.5, options: [{ base: 0.6, always: [], good: [], bad: [{ k: 'warmth', delta: -6 }] }, { base: 0.65, always: [{ k: 'attention', points: 6, months: 1 }], good: [{ k: 'warmth', delta: 15 }], bad: [{ k: 'warmth', delta: 4 }] }, { base: 0.65, always: [{ k: 'money', sum: 'small', price: [20000, 150000] }], good: [{ k: 'warmth', delta: 10 }, { k: 'learn', ability: 'finance', part: 0.006 }], bad: [{ k: 'warmth', delta: 1 }] }], prudent: 0 },
  { id: 'domandaSulTestamento', theme: 'family', who: ['grownChild'], age: [18, 120], needs: ['hasWill'], weight: 1, options: [{ base: 0.6, always: [], good: [], bad: [{ k: 'opinion', delta: -7 }] }, { base: 0.7, always: [{ k: 'attention', points: 2, months: 1 }], good: [{ k: 'opinion', delta: 15 }], bad: [{ k: 'opinion', delta: -4 }] }, { base: 0.75, always: [{ k: 'attention', points: 4, months: 1 }], good: [{ k: 'opinion', delta: 11 }], bad: [{ k: 'opinion', delta: 2 }] }, { trait: 'schietto', base: 0.65, always: [{ k: 'attention', points: 3, months: 1 }], good: [{ k: 'opinion', delta: 21 }], bad: [{ k: 'opinion', delta: -10 }] }], prudent: 0 },
  { id: 'orologioDaRegalare', theme: 'family', who: ['grownChild', 'grandchild'], age: [60, 120], needs: [], weight: 1, options: [{ base: 0.7, always: [], good: [], bad: [{ k: 'opinion', delta: -5 }] }, { base: 0.65, always: [{ k: 'attention', points: 4, months: 1 }], good: [{ k: 'opinion', delta: 14 }], bad: [{ k: 'opinion', delta: 4 }] }, { base: 0.7, always: [{ k: 'money', sum: 'small', price: [15000, 120000] }], good: [{ k: 'opinion', delta: 13 }], bad: [{ k: 'opinion', delta: 3 }] }], prudent: 0 },
  { id: 'cappottoSullaPorta', theme: 'family', who: ['grownChild'], age: [18, 120], needs: ['gaveToAnother'], weight: 1, options: [{ base: 0.5, always: [], good: [], bad: [{ k: 'opinion', delta: -9 }] }, { base: 0.65, always: [{ k: 'attention', points: 3, months: 1 }], good: [{ k: 'opinion', delta: 12 }], bad: [{ k: 'opinion', delta: -3 }] }, { base: 0.7, always: [{ k: 'attention', points: 7, months: 1 }], good: [{ k: 'opinion', delta: 17 }], bad: [{ k: 'opinion', delta: 4 }] }, { trait: 'leale', base: 0.65, always: [{ k: 'attention', points: 4, months: 1 }], good: [{ k: 'opinion', delta: 20 }], bad: [{ k: 'opinion', delta: -6 }] }], prudent: 0 },
  { id: 'pattoEParereDiverso', theme: 'family', who: ['pactKin'], age: [18, 120], needs: [], weight: 1, options: [{ base: 0.55, always: [], good: [], bad: [{ k: 'opinion', delta: -8 }] }, { base: 0.7, always: [{ k: 'attention', points: 4, months: 1 }], good: [{ k: 'opinion', delta: 12 }], bad: [{ k: 'opinion', delta: 2 }] }, { base: 0.65, always: [{ k: 'attention', points: 9, months: 1 }], good: [{ k: 'opinion', delta: 18 }, { k: 'learn', ability: 'finance', part: 0.004 }], bad: [{ k: 'opinion', delta: 5 }] }, { trait: 'diplomatico', base: 0.7, always: [{ k: 'attention', points: 5, months: 1 }], good: [{ k: 'opinion', delta: 18 }], bad: [{ k: 'opinion', delta: -4 }] }], prudent: 0 },
  { id: 'riunioneSenzaDiTe', theme: 'family', who: ['grownChild', 'childInLaw', 'grandchild'], age: [60, 120], needs: ['leads', 'theyWorkForMe'], weight: 1, options: [{ base: 0.55, always: [], good: [], bad: [{ k: 'opinion', delta: -8 }] }, { base: 0.65, always: [{ k: 'fame', delta: -0.003 }], good: [{ k: 'opinion', delta: 14 }], bad: [{ k: 'opinion', delta: 5 }] }, { base: 0.7, always: [{ k: 'attention', points: 6, months: 1 }], good: [{ k: 'opinion', delta: 16 }], bad: [{ k: 'opinion', delta: 5 }] }, { trait: 'paziente', base: 0.75, always: [{ k: 'attention', points: 4, months: 2 }], good: [{ k: 'opinion', delta: 21 }], bad: [{ k: 'opinion', delta: 6 }] }], prudent: 0 },
  { id: 'fuoriDalloStudio', theme: 'family', who: ['grownChild', 'childInLaw', 'grandchild'], age: [18, 120], myCondition: ['serious', 'lastStretch'], needs: [], weight: 1.5, options: [{ base: 1, always: [{ k: 'attention', points: 1, months: 1 }], good: [], bad: [] }, { base: 0.7, always: [{ k: 'attention', points: 4, months: 1 }], good: [{ k: 'opinion', delta: 13 }], bad: [{ k: 'opinion', delta: 6 }] }, { base: 0.7, always: [{ k: 'attention', points: 7, months: 1 }], good: [{ k: 'opinion', delta: 17 }], bad: [{ k: 'opinion', delta: 9 }] }], prudent: 0 },
  { id: 'cassettiDaVuotare', theme: 'family', who: ['coHeir'], age: [18, 120], needs: ['afterADeath'], weight: 1.5, options: [{ base: 0.7, always: [], good: [], bad: [{ k: 'opinion', delta: -4 }] }, { base: 0.7, always: [{ k: 'attention', points: 9, months: 1 }], good: [{ k: 'opinion', delta: 16 }], bad: [{ k: 'opinion', delta: 7 }] }, { base: 0.65, always: [{ k: 'attention', points: 2, months: 1 }], good: [{ k: 'opinion', delta: 11 }], bad: [{ k: 'opinion', delta: -4 }] }, { trait: 'metodico', base: 0.7, always: [{ k: 'attention', points: 5, months: 1 }], good: [{ k: 'opinion', delta: 17 }], bad: [{ k: 'opinion', delta: 1 }] }], prudent: 0 },
  { id: 'tazzaConLeMatite', theme: 'family', who: ['employee'], age: [18, 120], needs: ['leads', 'ledByTheLast'], weight: 1.5, options: [{ base: 0.6, always: [], good: [], bad: [{ k: 'opinion', delta: -6 }] }, { base: 0.7, always: [{ k: 'attention', points: 5, months: 1 }], good: [{ k: 'opinion', delta: 12 }, { k: 'learn', ability: 'lead', part: 0.006 }], bad: [{ k: 'opinion', delta: 3 }] }, { base: 0.65, always: [{ k: 'money', sum: 'small', price: [30000, 250000] }], good: [{ k: 'opinion', delta: 9 }, { k: 'fame', delta: 0.003 }], bad: [{ k: 'opinion', delta: -3 }] }], prudent: 0 },
  { id: 'partePiuPiccola', theme: 'family', who: ['slighted'], age: [18, 120], needs: ['afterADeath'], weight: 2, options: [{ base: 0.45, always: [], good: [], bad: [{ k: 'opinion', delta: -13 }] }, { base: 0.75, always: [{ k: 'money', sum: 'large', asked: true }], good: [{ k: 'opinion', delta: 25 }], bad: [{ k: 'opinion', delta: 14 }] }, { base: 0.6, always: [{ k: 'attention', points: 9, months: 1 }], good: [{ k: 'opinion', delta: 18 }], bad: [{ k: 'opinion', delta: -3 }] }, { trait: 'negoziatore', base: 0.7, always: [{ k: 'money', sum: 'medium', asked: true }], good: [{ k: 'opinion', delta: 20 }], bad: [{ k: 'opinion', delta: 3 }] }], prudent: 0 },
  { id: 'postoVuotoATavola', theme: 'family', who: ['coHeir'], age: [18, 120], needs: ['afterADeath'], weight: 1.5, options: [{ base: 0.7, always: [], good: [], bad: [{ k: 'opinion', delta: -4 }] }, { base: 0.75, always: [{ k: 'attention', points: 2, months: 1 }], good: [{ k: 'opinion', delta: 10 }], bad: [{ k: 'opinion', delta: 3 }] }, { base: 0.65, always: [{ k: 'attention', points: 5, months: 1 }], good: [{ k: 'opinion', delta: 17 }], bad: [{ k: 'opinion', delta: 8 }] }], prudent: 0 },
  { id: 'telefonataDelleSette', theme: 'family', who: ['retired'], age: [18, 120], needs: [], weight: 1, options: [{ base: 0.5, always: [], good: [], bad: [{ k: 'opinion', delta: -8 }] }, { base: 0.65, always: [{ k: 'attention', points: 4, months: 3 }], good: [{ k: 'opinion', delta: 16 }, { k: 'learn', ability: 'lead', part: 0.008 }], bad: [{ k: 'opinion', delta: 8 }] }, { base: 0.7, always: [{ k: 'money', sum: 'small', price: [8000, 60000] }], good: [{ k: 'opinion', delta: 11 }], bad: [{ k: 'opinion', delta: 3 }] }], prudent: 0 },
];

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
      lifeEvents: [...raw.pack.lifeEvents, ...structuredClone(ESTATE_CARDS_FOR_OLD_GAMES)],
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

/**
 * A game of version 15 may have been saved with the rates of before it was published (R271): from now on it goes by those of today. What is due already stays as it was, and so does the tax that was paid on a gift;
 * but for what only rules that were tried and never chosen could make, which is paid as any other.
 */
export function toOneRate(raw: any): any {
  const estate = raw.pack?.params?.estate;
  if (estate?.tax?.brackets === undefined) return raw;
  const { exemptEach, years, keepMonths, sharesPart } = estate.tax, { rate } = ESTATES_FOR_OLD_GAMES.tax;
  const taxDue = raw.taxDue?.map?.(({ held, ...due }: any) => (held === undefined && due.parts <= years ? due : { ...due, parts: Math.min(due.parts, years) }));
  return { ...raw, ...(taxDue !== undefined && { taxDue }), pack: { ...raw.pack, params: { ...raw.pack.params, estate: { ...estate, tax: { exemptEach, rate, years, keepMonths, sharesPart } } } } };
}
/* eslint-enable @typescript-eslint/no-explicit-any */
