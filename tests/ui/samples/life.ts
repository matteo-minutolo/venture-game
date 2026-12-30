/** Samples of what happens in the life of the player, on which its screens are built before the engine brings any: see ../samples.test.ts. */
import type { CareerView, LifeCardView, LifePerson, NewsView } from '../../../src/engine/viewTypes';
import { CAREER } from './career';

export const LIA: LifePerson = { id: 301, firstName: 'Lia', lastName: 'Sala', sex: 'f' };

/** A friend asks for money: one option of who is generous, and one that costs more than there is. */
export const LIFE_CARD: LifeCardView = {
  relation: null,
  id: 5001, defId: 'prestitoAmico', theme: 'money', person: LIA, tie: 'friend', company: null, prudent: 0, openedIso: '2030-03-01', deadlineIso: '2030-03-15', daysLeft: 14,
  options: [
    { option: 2, trait: null, risk: 'open', money: { how: 'lend', amount: 3_200_00, months: 18 }, attention: null, stakes: [], block: null },
    { option: 0, trait: null, risk: 'open', money: null, attention: null, stakes: ['esteem', 'talk'], block: null },
    { option: 3, trait: 'generoso', risk: 'sure', money: { how: 'spend', amount: 800_00, months: null }, attention: null, stakes: [], block: null },
    { option: 1, trait: null, risk: 'risky', money: { how: 'lend', amount: 3_200_00, months: 12 }, attention: { points: 4, months: 1 }, stakes: [], block: 'insufficientCash' },
  ],
};

/** Of what is said of the player: more of it than is true. */
export const LIFE_CARD_SAID: LifeCardView = {
  relation: null,
  id: 5003, defId: 'laPortaDellUfficio', theme: 'public', person: null, tie: null, company: null, prudent: 0, openedIso: '2030-03-01', deadlineIso: '2030-03-15', daysLeft: 11,
  fact: { kind: 'dismissal', name: 'Ugo Prati', companyName: 'Alfa', dateIso: '2029-11-20', weight: 'some', isBeyond: true, about: { kind: 'person', id: 640 }, cost: { followers: 11_250, companies: [{ id: 20, name: 'Alfa' }], months: 6, mayLeave: 1 } },
  options: [
    { option: 2, trait: null, risk: 'open', money: null, attention: null, stakes: [], block: null, answer: { how: 'explains', good: 0.3, bad: 1.2 } },
    { option: 0, trait: null, risk: 'sure', money: null, attention: null, stakes: [], block: null, answer: { how: 'silent', good: 1, bad: null } },
    { option: 3, trait: null, risk: 'likely', money: null, attention: null, stakes: [], block: null, answer: { how: 'denies', good: 0, bad: 2 } },
    { option: 1, trait: null, risk: 'open', money: null, attention: null, stakes: [], block: null, answer: { how: 'sorry', good: 0.5, bad: 1 } },
  ],
};

/** About nobody the world knows, on its last day. */
export const LIFE_CARD_LATE: LifeCardView = {
  relation: null,
  id: 5002, defId: 'compagniDiScuola', theme: 'friends', person: null, tie: null, company: null, prudent: 0, openedIso: '2030-03-01', deadlineIso: '2030-03-15', daysLeft: 1,
  options: [
    { option: 1, trait: null, risk: 'open', money: null, attention: { points: 4, months: 1 }, stakes: [], block: null },
    { option: 0, trait: null, risk: 'likely', money: null, attention: null, stakes: [], block: null },
    { option: 2, trait: null, risk: 'open', money: { how: 'spend', amount: 800_00, months: null }, attention: null, stakes: [], block: null },
  ],
};

/** Two loans, one to nobody the world knows; and what takes their time. */
export const CAREER_WITH_LOANS: CareerView = {
  ...CAREER, attention: 24,
  loans: [
    { defId: 'prestitoAmico', option: 1, person: LIA, companyName: null, sum: 3_200_00, sinceIso: '2030-03-04', endIso: '2031-03-04' },
    { defId: 'piccoloFilm', option: 2, person: null, companyName: null, sum: 10_000_00, sinceIso: '2030-01-10', endIso: '2031-07-10' },
  ],
  busy: [{ points: 5, untilIso: '2030-04-02', defId: null, person: LIA }, { points: 4, untilIso: '2030-04-15', defId: 'compagniDiScuola', person: null }],
};

const line = (id: number, kind: NewsView['kind'], data: NewsView['data'], about: LifePerson | null = LIA): NewsView => ({
  id, dateIso: '2030-03-04', kind, companyId: null, companyName: null, personId: about?.id ?? null, personName: about === null ? null : `${about.firstName} ${about.lastName}`,
  founders: [], acquirer: null, data, about, concernsPlayer: true,
});

/** One of each thing that is told: a choice that ends well, badly, and in a loan; one nobody made; two taken back; loans over and lost; ties. */
export const LIFE_NEWS: NewsView[] = [
  line(-1, 'lifeSettled', { def: 'compagniDiScuola', option: 1, result: 'good', by: 'player' }, null),
  line(-2, 'lifeSettled', { def: 'compagniDiScuola', option: 0, result: 'bad', by: 'silence' }, null),
  line(-3, 'lifeSettled', { def: 'prestitoAmico', option: 1, result: 'lent', by: 'player', lent: 3_200_00 }),
  line(-4, 'lifeClosed', { def: 'prestitoAmico', why: 'died' }),
  line(-5, 'lifeClosed', { def: 'prestitoAmico', why: 'changed' }),
  line(-6, 'loanEnded', { def: 'prestitoAmico', option: 1, sum: 3_200_00, back: 3_200_00, why: 'over', result: 'good' }),
  line(-7, 'loanEnded', { def: 'prestitoAmico', option: 1, sum: 3_200_00, back: 3_200_00, why: 'died' }),
  line(-8, 'loanEnded', { def: 'prestitoAmico', option: 1, sum: 3_200_00, back: 1_000_00, why: 'died' }),
  line(-9, 'loanEnded', { def: 'prestitoAmico', option: 1, sum: 3_200_00, back: 0, why: 'died' }),
];
export const TIE_NEWS: NewsView[] = (['friend', 'rival', 'mentor', 'pupil'] as const).flatMap((tie, i) => [
  line(-20 - 3 * i, 'tieChanged', { tie, how: 'made', why: 'card' }), line(-21 - 3 * i, 'tieChanged', { tie, how: 'ended', why: 'gesture' }),
  line(-22 - 3 * i, 'tieChanged', { tie, how: 'ended', why: 'died' }),
]);
