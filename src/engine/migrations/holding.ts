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
  discount: { base: 0.15, perLevel: 0.03, minority: 0.1, noDividend: 0.05, years: 3, leastPaid: 0.01, most: 0.4 },
  tax: { dividend: 0.012, sale: 0.012, leastPart: 0.1, leastDays: 365 },
  boardPart: 0.2,
  lossPart: 0.02,
  listing: { years: 3, companies: 2, least: 10000000000, float: 0.25, inLine: 2, yearsApart: 2 },
  buyout: { answerDays: 30, everyDays: 90 },
  groups: { most: 150, chance: 0.9, second: 0.33, years: 5, partOfCash: 0.1, found: 0.035, end: 0.05, branch: 0.04, gift: 0.04, list: 0.06, split: 0.09, fold: 0.07, pact: 0.012, quarrel: 0.15, elsewhere: 0.04 },
};

/** And of `holdingNotes.json`: what whoever is in a holding with somebody keeps in mind of them. */
export const NOTES_OF_HOLDINGS = { weights: { ownDeal: -20 }, years: { ownDeal: 5 } };

/** What `holdingEvents.json` held then: the life cards about a group, which go after all the others. */
export const HOLDING_CARDS_FOR_OLD_GAMES: readonly unknown[] = [
  { id: 'socioVuoleIlDividendo', theme: 'money', who: ['groupPartner'], age: [18, 120], needs: ['groupUnpaid'], weight: 1, options: [{ base: 0.55, always: [], good: [], bad: [{ k: 'opinion', delta: -9 }] }, { base: 0.65, always: [{ k: 'attention', points: 5, months: 1 }], good: [{ k: 'opinion', delta: 11 }], bad: [{ k: 'opinion', delta: -3 }] }, { base: 0.6, always: [{ k: 'attention', points: 9, months: 1 }, { k: 'money', sum: 'small', price: [15000, 150000] }], good: [{ k: 'opinion', delta: 18 }], bad: [{ k: 'opinion', delta: 4 }] }, { trait: 'carismatico', base: 0.6, always: [{ k: 'attention', points: 3, months: 1 }], good: [{ k: 'opinion', delta: 16 }], bad: [{ k: 'opinion', delta: -8 }] }], prudent: 0 },
  { id: 'socioVuoleUscire', theme: 'money', who: ['groupPartner'], age: [18, 120], needs: [], weight: 0.7, options: [{ base: 0.6, always: [], good: [], bad: [{ k: 'opinion', delta: -7 }] }, { base: 0.6, always: [{ k: 'attention', points: 4, months: 1 }], good: [{ k: 'opinion', delta: 11 }], bad: [{ k: 'opinion', delta: -5 }] }, { base: 0.65, always: [{ k: 'attention', points: 8, months: 2 }], good: [{ k: 'opinion', delta: 9 }, { k: 'meets', who: 'investor' }], bad: [{ k: 'opinion', delta: 6 }] }], prudent: 0 },
  { id: 'offertaPerUnRamo', theme: 'money', who: ['contact'], age: [18, 120], needs: ['group'], weight: 1, options: [{ base: 0.7, always: [], good: [], bad: [{ k: 'opinion', delta: -7 }] }, { base: 0.75, always: [{ k: 'attention', points: 2, months: 1 }], good: [{ k: 'opinion', delta: 5 }], bad: [{ k: 'opinion', delta: -2 }] }, { base: 0.6, always: [{ k: 'attention', points: 8, months: 1 }], good: [{ k: 'opinion', delta: 4 }, { k: 'meets', who: 'investor' }], bad: [{ k: 'opinion', delta: -4 }] }], prudent: 0 },
  { id: 'capiCheLitigano', theme: 'work', who: ['groupLeader'], age: [18, 120], needs: ['otherLeader'], weight: 1, options: [{ base: 0.5, always: [], good: [], bad: [{ k: 'opinion', delta: -9 }] }, { base: 0.65, always: [{ k: 'attention', points: 10, months: 1 }], good: [{ k: 'opinion', delta: 14 }], bad: [{ k: 'opinion', delta: -3 }] }, { base: 0.55, always: [{ k: 'attention', points: 3, months: 1 }], good: [{ k: 'opinion', delta: 5 }, { k: 'learn', ability: 'lead', part: 0.008 }], bad: [{ k: 'opinion', delta: -11 }] }, { trait: 'diplomatico', base: 0.7, always: [{ k: 'attention', points: 4, months: 1 }], good: [{ k: 'opinion', delta: 12 }], bad: [{ k: 'opinion', delta: -6 }] }], prudent: 0 },
  { id: 'prezzoDellAltraMeta', theme: 'money', who: ['groupPartner'], age: [18, 120], needs: ['namedPrice'], weight: 40, options: [{ base: 0.6, always: [], good: [], bad: [{ k: 'opinion', delta: -6 }] }, { base: 0.55, always: [{ k: 'attention', points: 6, months: 1 }], good: [{ k: 'opinion', delta: 14 }], bad: [{ k: 'opinion', delta: -5 }] }, { base: 0.7, always: [{ k: 'attention', points: 3, months: 1 }, { k: 'money', sum: 'medium', price: [80000, 600000] }], good: [{ k: 'learn', ability: 'finance', part: 0.012 }], bad: [{ k: 'learn', ability: 'finance', part: 0.004 }] }], prudent: 0 },
  { id: 'nomeSulCampanello', theme: 'work', who: [], age: [18, 120], once: true, needs: ['group'], weight: 0.8, options: [{ base: 0.6, always: [], good: [], bad: [{ k: 'fame', delta: -0.002 }] }, { base: 0.7, always: [{ k: 'money', sum: 'small', price: [20000, 120000] }], good: [{ k: 'fame', delta: 0.004 }], bad: [] }, { base: 0.6, always: [{ k: 'money', sum: 'medium', price: [150000, 1200000] }], good: [{ k: 'fame', delta: 0.01 }], bad: [{ k: 'fame', delta: -0.003 }] }], prudent: 0 },
  { id: 'unUfficioPerLaFamiglia', theme: 'family', who: ['grownChild', 'childInLaw', 'grandchild'], age: [18, 120], needs: ['group', 'theyAreIdle'], weight: 1, options: [{ base: 0.5, always: [], good: [], bad: [{ k: 'opinion', delta: -9 }] }, { base: 0.6, always: [{ k: 'attention', points: 2, months: 1 }], good: [{ k: 'opinion', delta: 8 }], bad: [{ k: 'opinion', delta: -8 }] }, { base: 0.65, always: [{ k: 'attention', points: 9, months: 1 }], good: [{ k: 'opinion', delta: 17 }], bad: [{ k: 'opinion', delta: -2 }] }], prudent: 0 },
  { id: 'pranzoDeiCapi', theme: 'work', who: ['groupLeader'], age: [18, 120], needs: ['otherLeader'], weight: 0.8, options: [{ base: 0.55, always: [], good: [], bad: [{ k: 'opinion', delta: -7 }] }, { base: 0.75, always: [{ k: 'attention', points: 3, months: 1 }, { k: 'money', sum: 'small', price: [20000, 150000] }], good: [{ k: 'opinion', delta: 10 }], bad: [{ k: 'opinion', delta: 2 }] }, { base: 0.6, always: [{ k: 'attention', points: 8, months: 1 }, { k: 'money', sum: 'medium', price: [120000, 900000] }], good: [{ k: 'opinion', delta: 21 }], bad: [{ k: 'opinion', delta: -3 }] }], prudent: 0 },
  { id: 'dividendoATavola', theme: 'family', who: ['groupKin'], age: [18, 120], needs: ['groupUnpaid'], weight: 1, options: [{ base: 0.5, always: [], good: [], bad: [{ k: 'opinion', delta: -9 }] }, { base: 0.6, always: [{ k: 'attention', points: 3, months: 1 }], good: [{ k: 'opinion', delta: 12 }], bad: [{ k: 'opinion', delta: -5 }] }, { base: 0.7, always: [{ k: 'attention', points: 7, months: 1 }], good: [{ k: 'opinion', delta: 14 }], bad: [{ k: 'opinion', delta: 2 }] }, { trait: 'schietto', base: 0.55, always: [{ k: 'attention', points: 2, months: 1 }], good: [{ k: 'opinion', delta: 17 }], bad: [{ k: 'opinion', delta: -10 }] }], prudent: 0 },
  { id: 'dueFigliDueUffici', theme: 'family', who: ['groupLeader'], age: [18, 120], needs: ['childrenLead'], weight: 1.5, options: [{ base: 0.6, always: [], good: [], bad: [{ k: 'opinion', delta: -8 }] }, { base: 0.6, always: [{ k: 'attention', points: 8, months: 1 }], good: [{ k: 'opinion', delta: 17 }], bad: [{ k: 'opinion', delta: 4 }] }, { base: 0.6, always: [{ k: 'attention', points: 2, months: 1 }], good: [{ k: 'opinion', delta: 11 }], bad: [{ k: 'opinion', delta: -5 }] }], prudent: 0 },
  { id: 'holdingDimenticata', theme: 'money', who: [], age: [18, 120], once: true, needs: ['holdingInLine'], weight: 1, options: [{ base: 0.6, always: [], good: [], bad: [{ k: 'fame', delta: -0.002 }] }, { base: 0.7, always: [{ k: 'attention', points: 8, months: 1 }], good: [{ k: 'learn', ability: 'finance', part: 0.012 }], bad: [{ k: 'learn', ability: 'finance', part: 0.003 }] }, { base: 0.75, always: [{ k: 'money', sum: 'medium', price: [80000, 600000] }], good: [{ k: 'learn', ability: 'finance', part: 0.008 }, { k: 'fame', delta: 0.003 }], bad: [{ k: 'learn', ability: 'finance', part: 0.002 }] }], prudent: 0 },
  { id: 'lunghezzaDellAtto', theme: 'work', who: [], age: [18, 120], once: true, needs: ['group'], weight: 0.8, options: [{ base: 0.6, always: [], good: [], bad: [{ k: 'fame', delta: -0.002 }] }, { base: 0.65, always: [{ k: 'attention', points: 5, months: 1 }], good: [{ k: 'learn', ability: 'finance', part: 0.012 }], bad: [{ k: 'learn', ability: 'finance', part: 0.003 }] }, { base: 0.7, always: [{ k: 'money', sum: 'small', price: [15000, 120000] }], good: [{ k: 'fame', delta: 0.004 }], bad: [] }], prudent: 0 },
  { id: 'treRiunioniUguali', theme: 'work', who: ['groupLeader'], age: [18, 120], needs: ['underTwoHoldings'], weight: 1, options: [{ base: 0.55, always: [], good: [], bad: [{ k: 'opinion', delta: -8 }] }, { base: 0.75, always: [{ k: 'attention', points: 3, months: 1 }], good: [{ k: 'opinion', delta: 12 }], bad: [{ k: 'opinion', delta: -1 }] }, { base: 0.65, always: [{ k: 'attention', points: 9, months: 1 }], good: [{ k: 'opinion', delta: 18 }], bad: [{ k: 'opinion', delta: 4 }] }, { trait: 'metodico', base: 0.7, always: [{ k: 'attention', points: 4, months: 1 }], good: [{ k: 'opinion', delta: 18 }], bad: [{ k: 'opinion', delta: -5 }] }], prudent: 0 },
  { id: 'pranzoInSeduta', theme: 'family', who: ['groupKin'], age: [18, 120], needs: ['kinTogether'], weight: 1, options: [{ base: 0.55, always: [], good: [], bad: [{ k: 'opinion', delta: -8 }] }, { base: 0.7, always: [{ k: 'attention', points: 4, months: 1 }], good: [{ k: 'opinion', delta: 9 }], bad: [{ k: 'opinion', delta: 1 }] }, { base: 0.65, always: [{ k: 'attention', points: 8, months: 1 }], good: [{ k: 'opinion', delta: 17 }], bad: [{ k: 'opinion', delta: 3 }] }, { trait: 'conviviale', base: 0.7, always: [{ k: 'attention', points: 4, months: 1 }], good: [{ k: 'opinion', delta: 17 }], bad: [{ k: 'opinion', delta: -5 }] }], prudent: 0 },
  { id: 'prontoChiSiamo', theme: 'work', who: [], age: [18, 120], once: true, needs: ['group'], weight: 0.8, options: [{ base: 0.6, always: [], good: [], bad: [{ k: 'fame', delta: -0.003 }] }, { base: 0.7, always: [{ k: 'money', sum: 'small', price: [30000, 250000] }], good: [{ k: 'fame', delta: 0.005 }], bad: [{ k: 'fame', delta: -0.001 }] }, { base: 0.65, always: [{ k: 'attention', points: 6, months: 1 }], good: [{ k: 'learn', ability: 'commercial', part: 0.012 }], bad: [{ k: 'learn', ability: 'commercial', part: 0.003 }] }], prudent: 0 },
  { id: 'manoAlzata', theme: 'money', who: ['groupPartner'], age: [18, 120], needs: [], weight: 0.8, options: [{ base: 0.5, always: [], good: [], bad: [{ k: 'opinion', delta: -9 }] }, { base: 0.65, always: [{ k: 'attention', points: 4, months: 1 }], good: [{ k: 'opinion', delta: 12 }], bad: [{ k: 'opinion', delta: 1 }] }, { base: 0.7, always: [{ k: 'attention', points: 8, months: 1 }], good: [{ k: 'opinion', delta: 15 }, { k: 'learn', ability: 'lead', part: 0.005 }], bad: [{ k: 'opinion', delta: 5 }] }], prudent: 0 },
];

/** The first of the ids that are of holdings. */
const FIRST_HOLDING_ID = 900_000_000;

/* eslint-disable @typescript-eslint/no-explicit-any -- old shapes have no type */
export function toHoldings(raw: any): any {
  const { bonds } = raw.pack.params;
  return {
    ...raw,
    pack: {
      ...raw.pack,
      lifeEvents: [...raw.pack.lifeEvents, ...structuredClone(HOLDING_CARDS_FOR_OLD_GAMES)],
      params: {
        ...raw.pack.params, holding: structuredClone(HOLDINGS_FOR_OLD_GAMES),
        bonds: { ...bonds, weights: { ...bonds.weights, ...NOTES_OF_HOLDINGS.weights }, years: { ...bonds.years, ...NOTES_OF_HOLDINGS.years } },
      },
    },
    holdingIds: [],
    nextHoldingId: FIRST_HOLDING_ID,
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */
