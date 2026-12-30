/** Samples of what the player leaves, of the day somebody dies and of the story of a dynasty, on which the pages are built before the engine makes one: see ../samples.test.ts. */
import type { EstateView, GiftTerms, HeirDayView, HeirView, LifeKind, LifeLine, LifePerson, NewsView, PactOffer, PassingView, RetirementView, StoryView, TaxNeedView } from '../../../src/engine/viewTypes';
import type { Bequest, Id, Relation, Will } from '../../../src/engine/types';
import { BRUNO, LEO, NINA } from './family';

export const ANNA: LifePerson = { id: 900, firstName: 'Anna', lastName: 'Bruni', sex: 'f' };
const RITA: LifePerson = { id: 902, firstName: 'Rita', lastName: 'Bruni', sex: 'f' };
export const ALFA = { id: 20, name: 'Alfa' }, GROUP = { id: 900_000_000, name: 'Bruni Partecipazioni' };
const heir = (person: LifePerson, relation: HeirView['relation'], more: Partial<HeirView>): HeirView => ({
  person, relation, isMinor: false, part: 0.3333, value: 4_000_000_00, debt: 0, tax: 300_000_00, cash: 500_000_00,
  shares: [{ ...ALFA, shares: 400, part: 0.2 }, { ...GROUP, shares: 333_333, part: 0.3333 }], takes: 'well', ...more,
});

/** With no will: equal parts, and nobody left who decides for the group. */
export const ESTATE_NO_WILL: EstateView = {
  isOfAge: true, held: [{ company: ALFA, isHolding: false, part: 0.6, isMine: true }, { company: GROUP, isHolding: true, part: 1, isMine: true }],
  total: 12_000_000_00, cash: 1_500_000_00, tax: 900_000_00, taxYears: 5, taxRule: { exempt: 1_000_000_00, rate: 0.05 },
  heirs: [heir(LEO, 'child', { part: 0.3334 }), heir(NINA, 'child', { isMinor: true }), heir(BRUNO, 'spouse', {})],
  rules: [
    { company: ALFA, isHolding: false, value: 2_400_000_00, part: 0.6, inside: 0, now: { id: ANNA.id, name: 'Anna Bruni', kind: 'person' }, after: null, isSure: false, isMine: false },
    { company: GROUP, isHolding: true, value: 8_100_000_00, part: 1, inside: 3, now: { id: ANNA.id, name: 'Anna Bruni', kind: 'person' }, after: null, isSure: false, isMine: false },
  ],
  relatives: [{ person: BRUNO, relation: 'spouse', age: 61 }, { person: LEO, relation: 'child', age: 38 }, { person: NINA, relation: 'child', age: 17 }, { person: RITA, relation: 'sibling', age: 66 }],
  will: null, block: null, retirement: { block: null, fromAge: 60 },
  slighted: [], need: null, needs: [], ways: [{ company: ALFA, most: 180_000_00 }], heirPacts: [], isLast: false, gifts: { left: 12, countYears: 10, answerYears: 5, made: [] }, due: [], pacts: [], pactYears: 5, arrivals: null, omitted: null,
};
/** With one that gives nearly all to the eldest: who has little will not take it well; gifts made, a tax still being paid, a pact. */
export const ESTATE: EstateView = {
  ...ESTATE_NO_WILL, slighted: [NINA.id],
  heirs: [
    heir(LEO, 'child', { part: 0.8, value: 9_600_000_00, tax: 720_000_00, shares: [{ ...ALFA, shares: 1_200, part: 0.6 }, { ...GROUP, shares: 1_000_000, part: 1 }] }),
    heir(NINA, 'child', { isMinor: true, part: 0.12, value: 1_440_000_00, tax: 108_000_00, shares: [], takes: 'badly' }), heir(BRUNO, 'spouse', { part: 0.08, value: 960_000_00, tax: 72_000_00, shares: [], takes: 'less' }),
  ],
  rules: ESTATE_NO_WILL.rules.map((rule) => ({ ...rule, after: { id: LEO.id, name: 'Leo Bruni', kind: 'person' }, isSure: true, isMine: true })),
  will: { writtenIso: '2060-02-01', heirId: LEO.id, shares: { [ALFA.id]: [[LEO.id, 1000]] }, cash: [[NINA.id, 600], [BRUNO.id, 400]], rest: [[LEO.id, 1000]] },
  gifts: {
    left: 10, countYears: 10, answerYears: 5, made: [
      { to: LEO, iso: '2059-11-02', company: ALFA, value: 200_000_00, tax: 20_000_00 }, { to: NINA, iso: '2060-01-10', company: null, value: 50_000_00, tax: 0 },
    ],
  },
  due: [{ fromId: 899, from: { id: 899, firstName: 'Ugo', lastName: 'Bruni', sex: 'm' }, left: 240_000_00, parts: 2, nextIso: '2061-01-01' }],
  pacts: [{ id: 44, company: ALFA, lead: ANNA, members: [{ ...ANNA, part: 0.3 }, { ...RITA, part: 0.3 }], sinceIso: '2058-05-01', untilIso: '2063-05-01', part: 0.6 }],
  arrivals: { most: 3, ages: [25, 45], wouldEnd: false },
};
/** Parts that do not come to the whole. */
export const ESTATE_REFUSED: EstateView = { ...ESTATE, block: 'willParts' };

export const GIFT: GiftTerms = { value: 200_000_00, tax: 20_000_00, block: null };
export const GIFT_REFUSED: GiftTerms = { value: 0, tax: 0, block: 'enoughGifts' };
export const PACT_OFFERS: PactOffer[] = [{ person: RITA, relation: 'sibling', part: 0.3, block: null }, { person: BRUNO, relation: 'spouse', part: 0.05, block: 'wontAgree' }];

const fact = (year: number, kind: LifeKind, name: string | null = null, more: Partial<LifeLine> = {}): LifeLine => ({ year, kind, companyId: null, name, ...more });
const LIFE_OF_ANNA: LifeLine[] = [
  fact(1991, 'born'), fact(2026, 'foundedLed', 'Bottega Prima'), fact(2028, 'bankrupt', 'Bottega Prima'), fact(2030, 'foundedLed', 'Alfa', { companyId: 20 }), fact(2031, 'wed', 'Bruno Sala', { personId: BRUNO.id }), fact(2032, 'friend', 'Marta Conti', { personId: 910 }),
  fact(2034, 'child', 'Leo Bruni', { personId: LEO.id }), fact(2041, 'listed', 'Alfa', { companyId: 20 }), fact(2043, 'child', 'Nina Bruni', { personId: NINA.id }), fact(2048, 'fame', null, { n: 4 }), fact(2052, 'chair', 'Bruni Partecipazioni', { companyId: GROUP.id }),
  fact(2058, 'ill'), fact(2060, 'died', null, { n: 69 }),
];
export const PASSING: PassingView = {
  dead: ANNA, bornIso: '1991-04-02', dayIso: '2060-06-01', age: 69, years: 35, life: LIFE_OF_ANNA,
  parts: [{ person: LEO, value: 6_000_000_00, tax: 450_000_00 }, { person: NINA, value: 6_000_000_00, tax: 450_000_00 }],
  leaves: [BRUNO, LEO, NINA],
  choices: [{ person: LEO, relation: 'child', age: 26, isMinor: false }, { person: NINA, relation: 'child', age: 17, isMinor: true }],
};
const ruler = ({ id, firstName, lastName }: LifePerson) => ({ id, name: `${firstName} ${lastName}`, kind: 'person' });
/** What Leo finds that day: a tax to pay for four years more, and the cash for it. */
export const HEIR_DAY: HeirDayView = {
  person: LEO, relation: 'child', age: 26, isMinor: false, worth: { low: 5_600_000_00, high: 6_400_000_00, exact: false }, cash: 410_000_00,
  held: [
    { company: GROUP, isHolding: true, inside: 3, part: 0.5, ruler: null, leader: ruler(NINA) }, { company: ALFA, isHolding: false, inside: 0, part: 0.6, ruler: ruler(LEO), leader: ruler(LEO) },
  ],
  isLeftOut: false, value: 6_000_000_00, tax: 450_000_00, firstMonth: null, seats: [ALFA], ways: [{ company: ALFA, most: 120_000_00 }], pacts: [], houseM: 0, others: [{ person: NINA, value: 6_000_000_00, tax: 450_000_00 }],
  need: { dues: [{ fromId: ANNA.id, from: ANNA, left: 360_000_00, parts: 4, nextIso: '2061-06-01' }], left: 360_000_00, part: 90_000_00, parts: 4, cash: 410_000_00, earnedY: 60_000_00, shortIso: null },
  posts: [{ companyId: ALFA.id, companyName: 'Alfa', kind: 'ceo', area: null }, { companyId: GROUP.id, companyName: 'Bruni Partecipazioni', kind: 'chair', area: null }],
  gone: { person: ANNA, bornIso: '1991-04-02', dayIso: '2060-06-01', age: 69, years: 35, life: LIFE_OF_ANNA },
};
/** Whom Anna could retire to, and what that one would find. */
export const RETIREMENT: RetirementView = { keeps: 480_000_00, tax: 850_000_00, heirs: [LEO.id, BRUNO.id], day: HEIR_DAY };
/** Nina is seventeen, commands nowhere, and owes nothing. */
export const HEIR_DAY_MINOR: HeirDayView = {
  ...HEIR_DAY, person: NINA, age: 17, isMinor: true, cash: 50_000_00, tax: 0, held: HEIR_DAY.held.map((one) => ({ ...one, part: 0.2, ruler: ruler(LEO) })), ways: [], need: null, others: [{ person: LEO, value: 6_000_000_00, tax: 0 }],
};
/** Only one who may go on: there is nothing to choose. */
export const PASSING_ALONE: PassingView = { ...PASSING, choices: PASSING.choices.slice(0, 1), parts: PASSING.parts.slice(0, 1) };

export const STORY: StoryView = {
  familyId: 7, family: 'Bruni', endedIso: null,
  chapters: [
    {
      person: ANNA, relation: null, bornIso: '1991-04-02', diedIso: '2060-06-01', why: 'founded', fromIso: '2025-01-01', toIso: '2060-06-01', age: { from: 33, to: 69 }, worth: { first: 80_000_00, last: 12_000_000_00 },
      founded: [{ id: 31, name: 'Bottega Prima' }, ALFA], led: [ALFA, GROUP], lost: [{ id: 31, name: 'Bottega Prima' }], life: LIFE_OF_ANNA, traits: ['prudente', 'paziente'], children: [LEO, NINA],
      lived: [
        { person: LEO, moment: { year: 2058, dateIso: '2058-10-01', result: 'good', mine: true, day: 'firstJob', detail: 'ceo', other: null, companyName: 'Alfa' } },
        { person: NINA, moment: { year: 2039, dateIso: '2039-05-10', result: 'good', mine: true, cardId: 'disegnoSulMuro', option: 0, companyName: null } },
        { person: LEO, moment: { year: 2040, dateIso: '2040-09-01', result: 'good', mine: true, day: 'school', detail: 'first state', other: null, companyName: null } },
        { person: NINA, moment: { year: 2044, dateIso: '2044-09-01', result: 'good', mine: false, day: 'school', detail: 'next private', other: null, companyName: null } },
      ],
    },
    {
      person: LEO, relation: 'child', bornIso: '2034-03-11', diedIso: null, why: 'inherited', fromIso: '2060-06-01', toIso: null, age: { from: 26, to: 40 }, worth: { first: 5_500_000_00, last: 6_100_000_00 }, founded: [], led: [ALFA], lost: [],
      life: [fact(2034, 'born'), fact(2061, 'ceo', 'Alfa', { companyId: 20 }), fact(2066, 'wed', 'Sara Neri', { personId: 911 }), fact(2070, 'child', 'Ada Bruni', { personId: 912 })], traits: ['generoso'], children: [{ id: 912, firstName: 'Ada', lastName: 'Bruni', sex: 'f' }], lived: [],
    },
  ],
};
export const STORY_ENDED: StoryView = { ...STORY, endedIso: '2101-03-01', chapters: STORY.chapters.map((one) => (one.toIso !== null ? one : { ...one, toIso: '2101-03-01', diedIso: '2101-03-01', age: { ...one.age, to: 66 }, children: [], life: [...one.life.filter(({ kind }) => kind !== 'child'), fact(2101, 'died', null, { n: 66 })] })) };

const line = (id: number, kind: NewsView['kind'], about: LifePerson | null, data: NewsView['data'] = {}, company: { id: number; name: string } | null = null): Pick<NewsView, 'id' | 'kind' | 'data'> & { about: LifePerson | null; companyName: string | null } =>
  ({ id, kind, about, data, companyName: company?.name ?? null });
/** One of each entry that there may be, with what `EstateTold` (legacy.ts) says it has. */
export const ESTATE_TOLD = [
  line(-1, 'willWritten', null, { how: 'first' }), line(-2, 'willMended', ANNA), line(-3, 'giftMade', LEO, { companies: 1, tax: 20_000_00 }), line(-4, 'giftAnswers', LEO, { cash: 40_000_00 }),
  line(-5, 'headDied', ANNA, { age: 69 }), line(-6, 'headRetired', ANNA, { age: 66 }), line(-7, 'inherited', ANNA, { cash: 500_000_00, companies: 2 }), line(-8, 'slighted', NINA), line(-9, 'reconciled', NINA),
  line(-10, 'seatsPassed', ANNA, { n: 1 }, ALFA), line(-11, 'leaderless', ANNA, {}, ALFA), line(-11, 'seatsLeft', ANNA, { n: 14 }), line(-12, 'affairsClosed', ANNA, { sum: 60_000_00 }), line(-13, 'promiseCut', RITA, {}, ALFA), line(-14, 'contactsPassed', ANNA, { n: 4 }),
  line(-15, 'estateTax', null, { tax: 450_000_00, n: 5, part: 90_000_00 }), line(-16, 'taxPart', null, { part: 90_000_00, left: 360_000_00 }), line(-17, 'taxOver', null), line(-18, 'taxSale', null, { sum: 90_000_00 }, ALFA),
  line(-19, 'pactMade', RITA, {}, ALFA), line(-20, 'pactRenewed', null, { n: 5 }, ALFA), line(-21, 'pactLeft', RITA, { why: 'esteem' }, ALFA), line(-22, 'pactLed', RITA, {}, ALFA), line(-23, 'pactOver', null, {}, ALFA),
  line(-27, 'taxWaits', null, { left: 270_000_00 }), line(-28, 'estateSold', NINA, { companies: 2 }),
  line(-24, 'yearsAhead', null, { date: '2065-06-01' }), line(-25, 'descendantsCame', null, { n: 2, names: 'Ada ed Elio' }), line(-26, 'dynastyEnded', LEO), line(-29, 'taxShort', null, { part: 820_000_00, cash: 300_000_00, date: '2061-06-01' }), line(-30, 'lineEnds', ANNA),
  line(-31, 'spouseInherited', ANNA, { sum: 702_300_000_00, fromId: 9, from: 'Rinaldo Sanna', fromSex: 'm', relation: 'parent', companies: 2, large: 1 }),
];

/** What a will would come to, near enough to try the page with: the figures of a sample, and not those of the engine. `byRule`: who has equal parts of what it does not say. */
export function divided(view: EstateView, will: Omit<Will, 'day'> | null, byRule: Id[] = view.heirs.map(({ person }) => person.id)): EstateView {
  const equal = byRule.map((id): Bequest => [id, 1000 / byRule.length]), rest = will === null || will.rest.length === 0 ? equal : will.rest, cash = will === null || will.cash.length === 0 ? rest : will.cash;
  const wholes = view.rules.map((rule) => ({ rule, parts: will?.shares[rule.company.id] ?? rest })), ids = [...new Set([...cash, ...wholes.flatMap(({ parts }) => parts)].filter(([, n]) => n > 0).map(([id]) => id))];
  const partOf = (parts: Bequest[], id: Id) => (parts.find(([one]) => one === id)?.[1] ?? 0) / 1000;
  const heirs = view.relatives.filter(({ person }) => ids.includes(person.id)).map(({ person, relation, age }): HeirView => {
    const value = Math.round(partOf(cash, person.id) * view.cash + wholes.reduce((sum, { rule, parts }) => sum + partOf(parts, person.id) * rule.value, 0)), part = value / view.total, fair = 1 / Math.max(1, byRule.length);
    return {
      person, relation, isMinor: age < 18, part, value, debt: 0, tax: Math.round(part * view.tax), cash: Math.round(partOf(cash, person.id) * view.cash), takes: part < fair / 2 ? 'badly' : part < 0.85 * fair ? 'less' : 'well',
      shares: wholes.flatMap(({ rule, parts }) => (partOf(parts, person.id) === 0 ? [] : [{ ...rule.company, shares: Math.round(partOf(parts, person.id) * 1_000_000), part: partOf(parts, person.id) * rule.part }])),
    };
  });
  const first = will?.heirId ?? heirs[0]?.person.id ?? null;
  return {
    ...view, needs: view.needs.filter(({ personId }) => heirs.some(({ person }) => person.id === personId)), slighted: byRule.filter((id) => (heirs.find(({ person }) => person.id === id)?.part ?? 0) < 0.5 / byRule.length), heirs: [...heirs].sort((a, b) => Number(b.person.id === first) - Number(a.person.id === first)),
    rules: wholes.map(({ rule, parts }) => {
      const [most] = parts.filter(([, n]) => (n / 1000) * rule.part > 0.5), who = most === undefined ? undefined : view.relatives.find(({ person }) => person.id === most[0])?.person;
      return { ...rule, after: who === undefined ? null : { id: who.id, name: `${who.firstName} ${who.lastName}`, kind: 'person' }, isSure: who !== undefined, isMine: who !== undefined && who.id === first };
    }),
  };
}

/** Six who may have something, a holding over nine companies and nineteen others: as much as has to be read in one window. */
export const ESTATE_LARGE: EstateView = (() => {
  const people: [string, 'm' | 'f', Relation, number][] = [['Bruno', 'm', 'spouse', 61], ['Leo', 'm', 'child', 38], ['Nina', 'f', 'child', 34], ['Ada', 'f', 'child', 29], ['Pietro', 'm', 'child', 16], ['Rita', 'f', 'sibling', 66], ['Elio', 'm', 'nephew', 31]];
  const relatives = people.map(([firstName, sex, relation, age], i) => ({ person: i === 0 ? BRUNO : i === 1 ? LEO : i === 2 ? NINA : { id: 920 + i, firstName, lastName: 'Bruni', sex }, relation, age }));
  const names = ['Alfa Tessuti', 'Beta Energia', 'Corvo Software', 'Delta Trasporti', 'Erba Buona', 'Fari del Sud', 'Gelsomina', 'Isola Verde', 'Lago Alto', 'Monte Sole', 'Nave Bianca', 'Officine Riva', 'Porto Vecchio', 'Quercia', 'Rame e Ferro', 'Sale Marino', 'Terra Rossa', 'Uliveto', 'Vento del Nord'];
  const now = { id: ANNA.id, name: 'Anna Bruni', kind: 'person' };
  const rules = [{ company: GROUP, isHolding: true, value: 62_000_000_00, part: 0.9, inside: 9, now, after: null, isSure: false, isMine: false }, ...names.map((name, i) => ({ company: { id: 40 + i, name }, isHolding: false, value: (19 - i) * 700_000_00, part: i % 3 === 0 ? 1 : i % 3 === 1 ? 0.55 : 0.24, inside: 0, now: i % 3 === 2 ? null : now, after: null, isSure: false, isMine: false }))];
  const cash = 9_400_000_00, total = cash + rules.reduce((sum, { value }) => sum + value, 0);
  return divided({ ...ESTATE_NO_WILL, total, cash, tax: Math.round(total * 0.17), rules, relatives, heirs: [], held: rules.map(({ company, isHolding, part, now }) => ({ company, isHolding, part, isMine: now !== null })) }, null, relatives.slice(0, 5).map(({ person }) => person.id));
})();

/** Many generations: the first half of a book of three hundred years. */
export const STORY_LONG: StoryView = {
  ...STORY, endedIso: '2291-05-04',
  chapters: ['Anna', 'Leo', 'Ada', 'Tito', 'Marta', 'Elio', 'Sofia', 'Dario', 'Irene', 'Ugo'].map((firstName, i, all) => {
    const from = 2025 + i * 27, isLast = i === all.length - 1, sex = i % 2 === 0 ? 'f' : 'm', person: LifePerson = i < 2 ? STORY.chapters[i]!.person : { id: 940 + i, firstName, lastName: 'Bruni', sex };
    return {
      ...STORY.chapters[i % 2]!, person, relation: i === 0 ? null : 'child', why: i === 0 ? 'founded' : i === 4 ? 'retired' : 'inherited', bornIso: `${from - 33}-04-02`, diedIso: `${from + 27 + (i === 3 ? 6 : 0)}-05-04`, fromIso: `${from}-01-01`, toIso: `${from + 27}-05-04`,
      age: { from: 33, to: 60 }, worth: { first: 80_000_00 * 3 ** i, last: 80_000_00 * 3 ** (i + 1) }, children: isLast ? [] : [{ id: 941 + i, firstName: all[i + 1]!, lastName: 'Bruni', sex: i % 2 === 0 ? 'm' : 'f' }],
      founded: Array.from({ length: i % 3 === 0 ? 7 : i % 3 }, (_, n) => ({ id: 1000 + i * 10 + n, name: `${['Bottega', 'Officine', 'Cantieri', 'Filati', 'Molini', 'Vetreria', 'Tipografia'][n]} ${firstName}` })),
      life: LIFE_OF_ANNA.map((line) => ({ ...line, year: line.year - 1991 + from - 33 })),
    } satisfies StoryView['chapters'][number];
  }),
};

/** A founder rich in shares and poor in cash: whoever goes on would have a tax to pay, and nothing to pay it with. */
export const NEED: TaxNeedView = { dues: [{ fromId: ANNA.id, from: ANNA, left: 4_100_000_00, parts: 5, nextIso: '2061-06-01' }], left: 4_100_000_00, part: 820_000_00, parts: 5, cash: 1_300_000_00, earnedY: 90_000_00, shortIso: '2062-06-01' };
export const HEIR_DAY_SHORT: HeirDayView = { ...HEIR_DAY, worth: { low: 29_000_000_00, high: 34_000_000_00, exact: false }, cash: 1_300_000_00, houseM: 52_000_00, need: NEED, ways: [{ company: ALFA, most: 420_000_00 }, { company: GROUP, most: 310_000_00 }] };
/** A quarter of the group, somebody else in command, and a tax of before besides that of today. */
export const HEIR_DAY_FEW: HeirDayView = {
  ...HEIR_DAY_SHORT, held: [{ company: GROUP, isHolding: true, inside: 3, part: 0.25, ruler: { id: 930, name: 'Elio Neri', kind: 'person' }, leader: { id: 930, name: 'Elio Neri', kind: 'person' } }], ways: [], pacts: [{ company: GROUP, people: [NINA, BRUNO] }],
  need: { ...NEED, dues: [...NEED.dues, { fromId: 899, from: { id: 899, firstName: 'Ugo', lastName: 'Bruni', sex: 'm' }, left: 900_000_00, parts: 2, nextIso: '2060-11-01' }], left: 5_000_000_00, part: 1_270_000_00, shortIso: '2060-11-01' },
};
