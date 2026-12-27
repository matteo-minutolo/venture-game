/** Samples of what the player leaves, of the day somebody dies and of the story of a dynasty, on which the pages are built before the engine makes one: see ../samples.test.ts. */
import type { EstateView, GiftTerms, HeirView, LifePerson, NewsView, PactOffer, PassingView, StoryView } from '../../../src/engine/viewTypes';
import { BRUNO, LEO, NINA } from './family';

const ANNA: LifePerson = { id: 900, firstName: 'Anna', lastName: 'Bruni', sex: 'f' };
const RITA: LifePerson = { id: 902, firstName: 'Rita', lastName: 'Bruni', sex: 'f' };
const ALFA = { id: 20, name: 'Alfa' }, GROUP = { id: 2_000_000_000, name: 'Bruni Partecipazioni' };
const heir = (person: LifePerson, relation: HeirView['relation'], more: Partial<HeirView>): HeirView => ({
  person, relation, isMinor: false, part: 0.3333, value: 4_000_000_00, tax: 300_000_00, cash: 500_000_00,
  shares: [{ ...ALFA, shares: 400, part: 0.2 }, { ...GROUP, shares: 333_333, part: 0.3333 }], takes: 'well', ...more,
});

/** With no will: equal parts, and nobody left who decides for the group. */
export const ESTATE_NO_WILL: EstateView = {
  total: 12_000_000_00, tax: 900_000_00, taxYears: 5, untaxed: 3_000_000_00,
  heirs: [heir(LEO, 'child', { part: 0.3334 }), heir(NINA, 'child', { isMinor: true }), heir(BRUNO, 'spouse', {})],
  rules: [
    { company: ALFA, isHolding: false, now: { id: ANNA.id, name: 'Anna Bruni', kind: 'person' }, after: null, isMine: false },
    { company: GROUP, isHolding: true, now: { id: ANNA.id, name: 'Anna Bruni', kind: 'person' }, after: null, isMine: false },
  ],
  relatives: [{ person: BRUNO, relation: 'spouse', age: 61 }, { person: LEO, relation: 'child', age: 38 }, { person: NINA, relation: 'child', age: 17 }, { person: RITA, relation: 'sibling', age: 66 }],
  will: null, block: null, retirement: { block: null, fromAge: 60, keeps: 480_000_00 },
  gifts: { left: 12, made: [] }, due: null, pacts: [], arrivals: null,
};
/** With one that gives nearly all to the eldest: who has little will not take it well; gifts made, a tax still being paid, a pact. */
export const ESTATE: EstateView = {
  ...ESTATE_NO_WILL,
  heirs: [
    heir(LEO, 'child', { part: 0.8, value: 9_600_000_00, tax: 720_000_00, shares: [{ ...ALFA, shares: 1_200, part: 0.6 }, { ...GROUP, shares: 1_000_000, part: 1 }] }),
    heir(NINA, 'child', { isMinor: true, part: 0.12, value: 1_440_000_00, tax: 108_000_00, shares: [], takes: 'badly' }), heir(BRUNO, 'spouse', { part: 0.08, value: 960_000_00, tax: 72_000_00, shares: [], takes: 'less' }),
  ],
  rules: ESTATE_NO_WILL.rules.map((rule) => ({ ...rule, after: { id: LEO.id, name: 'Leo Bruni', kind: 'person' }, isMine: true })),
  will: { writtenIso: '2060-02-01', heirId: LEO.id, shares: { [ALFA.id]: [[LEO.id, 1000]] }, cash: [[NINA.id, 600], [BRUNO.id, 400]], rest: [[LEO.id, 1000]] },
  gifts: {
    left: 10, made: [
      { to: LEO, iso: '2059-11-02', company: ALFA, value: 200_000_00, tax: 20_000_00 }, { to: NINA, iso: '2060-01-10', company: null, value: 50_000_00, tax: 0 },
    ],
  },
  due: { left: 240_000_00, parts: 2, nextIso: '2061-01-01' },
  pacts: [{ id: 44, company: ALFA, lead: ANNA, members: [{ ...ANNA, part: 0.3 }, { ...RITA, part: 0.3 }], sinceIso: '2058-05-01', untilIso: '2063-05-01', part: 0.6 }],
  arrivals: { most: 3, ages: [25, 45] },
};
/** Parts that do not come to the whole. */
export const ESTATE_REFUSED: EstateView = { ...ESTATE, block: 'willParts' };

export const GIFT: GiftTerms = { value: 200_000_00, tax: 20_000_00, block: null };
export const GIFT_REFUSED: GiftTerms = { value: 0, tax: 0, block: 'enoughGifts' };
export const PACT_OFFERS: PactOffer[] = [{ person: RITA, relation: 'sibling', part: 0.3, block: null }, { person: BRUNO, relation: 'spouse', part: 0.05, block: 'wontAgree' }];

export const PASSING: PassingView = {
  dead: ANNA, bornIso: '1991-04-02', dayIso: '2060-06-01', age: 69, years: 35,
  parts: [
    { person: LEO, cash: 500_000_00, shares: [{ ...ALFA, shares: 400 }, { ...GROUP, shares: 500_000 }], value: 6_000_000_00, tax: 450_000_00 },
    { person: NINA, cash: 500_000_00, shares: [{ ...ALFA, shares: 400 }, { ...GROUP, shares: 500_000 }], value: 6_000_000_00, tax: 450_000_00 },
  ],
  choices: [{ person: LEO, relation: 'child', age: 38, isMinor: false }, { person: NINA, relation: 'child', age: 17, isMinor: true }],
};

export const STORY: StoryView = {
  family: 'Bruni', endedIso: null,
  chapters: [
    { person: ANNA, why: 'founded', fromIso: '2025-01-01', toIso: '2060-06-01', age: { from: 33, to: 69 }, worth: { first: 80_000_00, last: 12_000_000_00 }, founded: [ALFA], led: [ALFA, GROUP], lost: [{ id: 31, name: 'Bottega Prima' }] },
    { person: LEO, why: 'inherited', fromIso: '2060-06-01', toIso: null, age: { from: 38, to: 40 }, worth: { first: 5_500_000_00, last: 6_100_000_00 }, founded: [], led: [ALFA], lost: [] },
  ],
};
export const STORY_ENDED: StoryView = { ...STORY, endedIso: '2101-03-01', chapters: STORY.chapters.map((one) => ({ ...one, toIso: one.toIso ?? '2101-03-01' })) };

const line = (id: number, kind: NewsView['kind'], about: LifePerson | null, data: NewsView['data'] = {}, company: { id: number; name: string } | null = null): Pick<NewsView, 'id' | 'kind' | 'data'> & { about: LifePerson | null; companyName: string | null } =>
  ({ id, kind, about, data, companyName: company?.name ?? null });
/** One of each entry that there may be, with what `EstateTold` (legacy.ts) says it has. */
export const ESTATE_TOLD = [
  line(-1, 'willWritten', null, { how: 'first' }), line(-2, 'willMended', ANNA), line(-3, 'giftMade', LEO, { companies: 1, tax: 20_000_00 }), line(-4, 'giftAnswers', ANNA, { cash: 40_000_00 }),
  line(-5, 'headDied', ANNA, { age: 69 }), line(-6, 'headRetired', ANNA, { age: 66 }), line(-7, 'inherited', ANNA, { cash: 500_000_00, companies: 2 }), line(-8, 'slighted', NINA), line(-9, 'reconciled', NINA),
  line(-10, 'seatsPassed', ANNA, { n: 1 }, ALFA), line(-11, 'leaderless', ANNA, {}, ALFA), line(-12, 'affairsClosed', ANNA, { sum: 60_000_00 }), line(-13, 'promiseCut', RITA, {}, ALFA), line(-14, 'contactsPassed', ANNA, { n: 4 }),
  line(-15, 'estateTax', null, { tax: 450_000_00, n: 5, part: 90_000_00 }), line(-16, 'taxPart', null, { part: 90_000_00, left: 360_000_00 }), line(-17, 'taxOver', null), line(-18, 'taxSale', null, { sum: 90_000_00 }, ALFA),
  line(-19, 'pactMade', RITA, {}, ALFA), line(-20, 'pactRenewed', null, { n: 5 }, ALFA), line(-21, 'pactLeft', RITA, { why: 'esteem' }, ALFA), line(-22, 'pactLed', RITA, {}, ALFA), line(-23, 'pactOver', null, {}, ALFA),
  line(-27, 'taxWaits', null, { left: 270_000_00 }), line(-28, 'estateSold', NINA, { companies: 2 }),
  line(-24, 'yearsAhead', null, { date: '2065-06-01' }), line(-25, 'descendantsCame', null, { n: 2, names: 'Ada ed Elio' }), line(-26, 'dynastyEnded', LEO),
];
