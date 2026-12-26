/** Sample people, on which the interface is built before the engine can answer: see ../samples.test.ts. */
import { dayFromIso } from '../../../src/engine/calendar';
import { bornLook } from '../../../src/engine/looks';
import type { AbilityView, PersonView } from '../../../src/engine/viewTypes';
import type { KnownFace } from '../../../src/ui/store';
import { ability, personView } from '../helpers';

/** Seen from outside: good at finance, and still able to go far. */
export const ABILITIES_FROM_OUTSIDE: AbilityView[] = [
  ability('lead', { at: 2.5, upTo: 3.5 }),
  ability('finance', { at: 3, upTo: 4.5 }),
  ability('operations', { at: 2, upTo: 2.5 }),
  ability('commercial', { at: 2, upTo: 3 }),
  ability('product', { at: 1.5, upTo: 1.5 }),
];

/** Lia Sala, head of finance. */
export const PERSON: PersonView = personView({
  abilities: ABILITIES_FROM_OUTSIDE,
  schooling: { level: 'degree', field: 'finance' },
});

/** The same, for who works with her. */
export const COLLEAGUE: PersonView = personView({
  abilities: ABILITIES_FROM_OUTSIDE.map(({ ability: which, at, upTo }) => ability(which, { at, upTo, sureness: 'well' })),
  schooling: { level: 'degree', field: 'finance' },
});

/** The same in a game begun before abilities were five: all alike, as far as she can go, and no studies. */
export const PERSON_OF_OLD: PersonView = personView({
  abilities: ABILITIES_FROM_OUTSIDE.map(({ ability: which }) => ability(which, { at: 3, upTo: 3 })),
  schooling: null,
});

const about = (low: number, high: number) => ({ low, high, exact: false });
const exactly = (value: number) => ({ low: value, high: value, exact: true });
const MLN = 1_000_000_00;

/** A card on which only what is given differs from that of somebody of whom little is known. */
const card = (change: Partial<PersonView>): PersonView => ({
  ...personView({ abilities: ABILITIES_FROM_OUTSIDE, attention: 0, roles: [], owns: [], wealth: null, wealthOf: 'all', life: [] }),
  ...change,
});

/** Eighty years, four companies, a family. */
export const TYCOON = card({
  id: 401, name: 'Elvira Corsanti', age: 80, bornIso: '1956-03-14', fameStars: 4.5, attention: 85, schooling: { level: 'degree', field: 'lead' },
  family: { id: 22, name: 'Corsanti', relatives: [{ id: 402, name: 'Fabrizio Corsanti', sex: 'm', tie: 'relative' }, { id: 403, name: 'Marina Corsanti', sex: 'f', tie: 'relative' }, { id: 404, name: 'Renato Corsanti', sex: 'm', tie: 'relative', isDead: true }] },
  roles: [
    { companyId: 20, companyName: 'Corsanti Tessuti', kind: 'chair', area: null, sinceIso: '2026-04-02' },
    { companyId: 30, companyName: 'Lanificio Brenta', kind: 'director', area: null, sinceIso: '2028-06-01' },
    { companyId: 31, companyName: 'Tessitura Adda', kind: 'director', area: null, sinceIso: '2031-01-15' },
  ],
  owns: [
    { companyId: 20, companyName: 'Corsanti Tessuti', stake: 0.512 }, { companyId: 31, companyName: 'Tessitura Adda', stake: about(0.2, 0.3) },
    { companyId: 30, companyName: 'Lanificio Brenta', stake: 0.084 },
  ],
  wealth: about(310 * MLN, 390 * MLN),
  pastRoles: [{ companyId: 20, companyName: 'Corsanti Tessuti', kind: 'ceo', area: null, fromIso: '1984-05-01', toIso: '2026-04-02' }],
  life: [
    { year: 1956, kind: 'born', companyId: null, name: null }, { year: 1984, kind: 'ceo', companyId: 20, name: 'Corsanti Tessuti' },
    { year: 2009, kind: 'exec', companyId: null, name: 'Filatura Ollona' }, { year: 2014, kind: 'bankrupt', companyId: null, name: null },
    { year: 2026, kind: 'left', companyId: 20, name: 'Corsanti Tessuti' }, { year: 2028, kind: 'exec', companyId: 30, name: 'Lanificio Brenta' },
  ],
});

/** Twenty-four years and nothing to tell yet. */
export const UNKNOWN = card({
  id: 501, name: 'Nadia Oreggi', age: 24, bornIso: '2011-09-30', fameStars: 1, schooling: { level: 'diploma', field: 'product' },
  family: { id: 61, name: 'Oreggi', relatives: [] }, life: [{ year: 2011, kind: 'born', companyId: null, name: null }],
});

/** Who founded a company that is still talked about. */
export const FOUNDER_REMEMBERED = card({
  id: 601, name: 'Guido Sartelli', age: 77, bornIso: '1951-01-20', alive: false, diedIso: '2028-11-03', fameStars: 3.5, abilities: [], wealthAtDeath: about(60 * MLN, 80 * MLN),
  family: { id: 90, name: 'Sartelli', relatives: [{ id: 602, name: 'Lucia Sartelli', sex: 'f', tie: 'relative' }] },
  pastRoles: [
    { companyId: 40, companyName: 'Officine Sartelli', kind: 'chair', area: null, fromIso: '2016-02-01', toIso: '2028-11-03' },
    { companyId: 40, companyName: 'Officine Sartelli', kind: 'ceo', area: null, fromIso: '1979-02-01', toIso: '2016-02-01' },
  ],
  life: [
    { year: 1951, kind: 'born', companyId: null, name: null }, { year: 1979, kind: 'ceo', companyId: 40, name: 'Officine Sartelli' },
    { year: 2016, kind: 'left', companyId: 40, name: 'Officine Sartelli' }, { year: 2028, kind: 'died', companyId: null, name: null, n: 77 },
  ],
});

/** All that may be told of the life of somebody else: this one had led a small company before founding theirs. */
export const WHOLE_LIFE = card({
  id: 611, name: 'Ginevra Montaldi', age: 82, bornIso: '1949-05-06', alive: false, diedIso: '2031-09-12', fameStars: 4, abilities: [], wealthAtDeath: about(120 * MLN, 150 * MLN),
  family: { id: 91, name: 'Montaldi', relatives: [] },
  pastRoles: [
    { companyId: 41, companyName: 'Montaldi Ottica', kind: 'chair', area: null, fromIso: '2012-04-01', toIso: '2031-09-12' },
    { companyId: 41, companyName: 'Montaldi Ottica', kind: 'ceo', area: null, fromIso: '1983-10-03', toIso: '2012-04-01' },
  ],
  life: [
    { year: 1949, kind: 'born', companyId: null, name: null }, { year: 1976, kind: 'led', companyId: null, name: null },
    { year: 1983, kind: 'founded', companyId: 41, name: 'Montaldi Ottica' }, { year: 1983, kind: 'ceo', companyId: 41, name: 'Montaldi Ottica' },
    { year: 1998, kind: 'listed', companyId: 41, name: 'Montaldi Ottica' }, { year: 2012, kind: 'chair', companyId: 41, name: 'Montaldi Ottica' },
    { year: 2012, kind: 'left', companyId: 41, name: 'Montaldi Ottica' }, { year: 2019, kind: 'exec', companyId: null, name: 'Lenti del Garda' },
    { year: 2024, kind: 'bankrupt', companyId: null, name: 'Lenti del Garda' }, { year: 2031, kind: 'died', companyId: null, name: null, n: 82 },
  ],
});

/** Marked as bearing the name of a real person; the name itself is invented here. */
export const REAL_NAME = card({
  id: 701, name: 'Ottavio Prandelmi', age: 58, bornIso: null, toldFrom: 2027, fameStars: 5, realName: 'whole', attention: 70,
  family: { id: 14, name: 'Prandelmi', relatives: [] },
  roles: [{ companyId: 50, companyName: 'Prandelmi Energia', kind: 'ceo', area: null, sinceIso: null }],
  pastRoles: [{ companyId: 51, companyName: 'Prandelmi Reti', kind: 'ceo', area: null, fromIso: null, toIso: '2028-06-01' }],
  owns: [{ companyId: 50, companyName: 'Prandelmi Energia', stake: 0.21 }], wealth: about(1_900 * MLN, 2_400 * MLN),
  life: [{ year: 2028, kind: 'left', companyId: 51, name: 'Prandelmi Reti' }],
});

export const MYSELF = card({
  id: 801, name: 'Dario Venturoli', age: 34, bornIso: '2001-07-12', isPlayer: true, fameStars: 2, attention: 60, schooling: { level: 'degree', field: 'product' },
  abilities: ABILITIES_FROM_OUTSIDE.map(({ ability: which, at, upTo }) => ability(which, { at, upTo, sureness: 'exact' })),
  family: { id: 33, name: 'Venturoli', relatives: [] },
  roles: [{ companyId: 60, companyName: 'Quadrivio', kind: 'ceo', area: null, sinceIso: '2033-03-01' }],
  owns: [{ companyId: 60, companyName: 'Quadrivio', stake: 0.64 }, { companyId: 20, companyName: 'Corsanti Tessuti', stake: 0.004 }], wealth: exactly(2_350_000_00),
  life: [{ year: 2001, kind: 'born', companyId: null, name: null }, { year: 2033, kind: 'founded', companyId: 60, name: 'Quadrivio' }],
});

/** The same of the player, of whom more is told. */
export const MY_WHOLE_LIFE = card({
  ...MYSELF, id: 802, age: 61, bornIso: '2001-07-12',
  life: [
    { year: 2028, kind: 'wed', companyId: null, name: 'Sara Conti', personId: 320 }, { year: 2030, kind: 'child', companyId: null, name: 'Tea Conti', personId: 321 },
    { year: 2034, kind: 'ill', companyId: null, name: null }, { year: 2035, kind: 'parted', companyId: null, name: 'Sara Conti', personId: 320 },
    { year: 2001, kind: 'born', companyId: null, name: null }, { year: 2028, kind: 'exec', companyId: null, name: 'Bottega Nivale' },
    { year: 2029, kind: 'leftSeat', companyId: null, name: 'Bottega Nivale' }, { year: 2030, kind: 'bought', companyId: 20, name: 'Corsanti Tessuti' },
    { year: 2031, kind: 'director', companyId: 20, name: 'Corsanti Tessuti' }, { year: 2033, kind: 'founded', companyId: 60, name: 'Quadrivio' },
    { year: 2036, kind: 'sold', companyId: 20, name: 'Corsanti Tessuti' }, { year: 2037, kind: 'soldOut', companyId: 20, name: 'Corsanti Tessuti' },
    { year: 2041, kind: 'listed', companyId: 60, name: 'Quadrivio' }, { year: 2044, kind: 'fame', companyId: null, name: null, n: 4 },
    { year: 2044, kind: 'event', companyId: null, name: null, cardId: 'scuolaConIlTuoNome' },
    { year: 2045, kind: 'friend', companyId: null, name: 'Lia Sala', personId: 301 }, { year: 2046, kind: 'rival', companyId: null, name: 'Bice Sala', personId: 303 }, { year: 2046, kind: 'peace', companyId: null, name: 'Bice Sala', personId: 303 },
    { year: 2047, kind: 'mentor', companyId: null, name: 'Elio Neri', personId: 302 }, { year: 2048, kind: 'pupil', companyId: null, name: 'Gino Riva' },
    { year: 2050, kind: 'takenOver', companyId: 60, name: 'Quadrivio' }, { year: 2055, kind: 'closed', companyId: null, name: 'Seconda Bottega' },
  ],
});

/** Names as long as they come, and too many posts. */
const LONG = 'Manifatture Riunite dell’Alto Adriatico e Figli';
export const NAMES_AT_THE_LIMIT = card({
  id: 901, name: 'Massimiliano-Alessandro Della Quercia Montefiascone', age: 61, bornIso: '1974-12-01', fameStars: 3, attention: 130, schooling: { level: 'top', field: 'finance' },
  family: { id: 48, name: 'Della Quercia Montefiascone', relatives: [{ id: 902, name: 'Maria Guglielmina Della Quercia Montefiascone', sex: 'f', tie: 'relative' }] },
  roles: (['ceo', 'chair', 'director'] as const).map((kind, i) => ({ companyId: 70 + i, companyName: LONG, kind, area: null, sinceIso: '2030-10-10' })),
  owns: [{ companyId: 70, companyName: LONG, stake: about(0.00004, 0.125) }], wealth: about(9_500_000_00, 14 * MLN), wealthOf: 'shares',
  life: [{ year: 2030, kind: 'ceo', companyId: 70, name: LONG }],
});

const born = (year: number) => dayFromIso(`${year}-01-01`);
const face = (id: number, familyId: number, sex: 'm' | 'f', year: number, diedIso?: string): [number, KnownFace] =>
  [id, { look: bornLook(16, familyId, id), sex, birthDay: born(year), deathDay: diedIso === undefined ? null : dayFromIso(diedIso) }];
/** The faces of all of them, as the game would give them. */
export const FACES: ReadonlyMap<number, KnownFace> = new Map([
  face(401, 22, 'f', 1956), face(402, 22, 'm', 1984), face(403, 22, 'f', 1989), face(404, 22, 'm', 1950, '2030-05-01'), face(501, 61, 'f', 2011),
  face(601, 90, 'm', 1951, '2028-11-03'), face(602, 90, 'f', 1990), face(801, 33, 'm', 2001), face(901, 48, 'm', 1974), face(902, 48, 'f', 1970),
  [701, { look: null, sex: 'm', birthDay: born(1977), deathDay: null }],
]);
