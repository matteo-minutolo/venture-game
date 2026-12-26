/** Samples of what others think of the player and of whom they know: see ../samples.test.ts. */
import type { GestureView, OpinionView, PeopleView, PersonView } from '../../../src/engine/viewTypes';
import { personView } from '../helpers';

/** A friend of some years, by what has happened and a little by character. */
export const OPINION: OpinionView = {
  value: 66, tie: { tie: 'friend', sinceIso: '2030-05-01', teaches: null },
  reasons: [
    { kind: 'savedCompany', value: 27, dateIso: '2029-02-01', companyName: 'Alfa', cardId: null },
    { kind: 'event', value: 18, dateIso: '2030-05-01', companyName: null, cardId: 'nuovaAmicizia' },
    { kind: 'hired', value: 14, dateIso: '2028-01-10', companyName: 'Alfa', cardId: null },
    { kind: 'character', value: 7, dateIso: null, companyName: null, cardId: null },
  ],
};

/** A rival, for whom it is all against. */
export const OPINION_AGAINST: OpinionView = {
  value: -58, tie: { tie: 'rival', sinceIso: '2030-05-01', teaches: null },
  reasons: [
    { kind: 'pushedOut', value: -44, dateIso: '2029-02-01', companyName: 'Beta', cardId: null }, { kind: 'votedAgainst', value: -8, dateIso: '2030-02-01', companyName: 'Beta', cardId: null },
    { kind: 'character', value: -6, dateIso: null, companyName: null, cardId: null },
  ],
};

/** What may be asked of them: one that may, and one for each reason why not. */
export const GESTURES: GestureView[] = [
  { how: 'time', ability: null, via: null, cost: 300_00, attention: 5, months: 1, likely: 'likely', block: null },
  { how: 'time', ability: null, via: null, cost: 300_00, attention: 5, months: 1, likely: 'likely', block: 'askedLately', againIso: '2030-09-04' },
  { how: 'time', ability: null, via: null, cost: 300_00, attention: 5, months: 1, likely: 'likely', block: 'enoughThisMonth' },
  { how: 'time', ability: null, via: null, cost: 300_00, attention: 5, months: 1, likely: 'open', block: 'insufficientCash' },
  { how: 'peace', ability: null, via: null, cost: 0, attention: 5, months: 1, likely: 'risky', block: 'noQuarrel' },
  { how: 'mentor', ability: 'finance', via: null, cost: 0, attention: 5, months: 1, likely: 'open', block: 'hasMentor' },
  { how: 'mentor', ability: 'product', via: null, cost: 0, attention: 5, months: 1, likely: 'open', block: 'nothingToTeach' },
  { how: 'introduction', ability: null, via: { id: 302, name: 'Elio Neri' }, cost: 300_00, attention: 5, months: 1, likely: 'open', block: 'noWay' },
];

export const PERSON_WHO_THINKS: PersonView = personView({
  opinion: OPINION, gestures: GESTURES, owes: [{ defId: 'prestitoAmico', option: 1, person: { id: 301, firstName: 'Lia', lastName: 'Sala', sex: 'f' }, companyName: null, sum: 3_200_00, sinceIso: '2030-03-04', endIso: '2031-03-04' }],
});

export const PEOPLE: PeopleView = {
  total: 3, counts: { all: 3, friends: 1, rivals: 1, mentors: 0, colleagues: 1, contacts: 1, family: 0 },
  rows: [
    { person: { id: 301, name: 'Lia Sala', fameStars: 2.5 }, age: 44, post: { kind: 'cLevel', companyId: 20, companyName: 'Alfa' }, opinion: 66, reason: OPINION.reasons[0]!, tie: 'friend', metIso: '2028-01-10' },
    { person: { id: 302, name: 'Elio Neri', fameStars: 1.5 }, age: 38, post: null, opinion: null, reason: null, tie: null, metIso: '2030-01-10' },
    { person: { id: 303, name: 'Bice Sala', fameStars: 3 }, age: 61, post: null, opinion: -58, reason: OPINION_AGAINST.reasons[0]!, tie: 'rival', metIso: '2027-06-01' },
  ],
};
