/** Samples of the player's career and of candidates for a post: see ../samples.test.ts. */
import type { CandidateView, CareerView } from '../../../src/engine/viewTypes';
import { ability } from '../helpers';

/** A post that costs nothing to leave. */
const FREE = { fameLost: 0, leftEarly: false, inCrisis: false, sharesBack: 0, trades: null };

/** Anna Bruni after three years: chairs Alfa, sits on the board of Beta, once sat on that of Gamma. */
export const CAREER: CareerView = {
  me: { id: 1, name: 'Anna Bruni' },
  posts: [
    { companyId: 20, companyName: 'Alfa', kind: 'chair', area: null, sinceIso: '2028-04-01', attention: 10, payM: 0, resign: FREE },
    { companyId: 30, companyName: 'Beta', kind: 'director', area: null, sinceIso: '2027-10-01', attention: 5, payM: 0, resign: FREE },
  ],
  attention: 15,
  attentionLimit: 100,
  focus: 1,
  abilities: [
    ability('lead', { at: 3, upTo: 4, sureness: 'exact' }),
    ability('finance', { at: 2.5, upTo: 3.5, sureness: 'exact' }),
    ability('operations', { at: 2.5, upTo: 3.5, sureness: 'exact' }),
    ability('commercial', { at: 2.5, upTo: 4, sureness: 'exact' }),
    ability('product', { at: 2, upTo: 3, sureness: 'exact' }),
  ],
  fameStars: 1.5,
  fameRank: 412,
  fameTotal: 2_310,
  history: [
    { dateIso: '2028-01-01', fameStars: 1, abilities: [2.5, 2.5, 2.5, 2, 2] },
    { dateIso: '2029-01-01', fameStars: 1, abilities: [3, 2.5, 2.5, 2.5, 2] },
    { dateIso: '2030-01-01', fameStars: 1.5, abilities: [3, 2.5, 2.5, 2.5, 2] },
  ],
  schooling: { level: 'degree', field: 'lead' },
  study: null,
  studied: [],
  raised: null,
  traitYear: { year: 2029, isOver: true, lines: [{ trait: 'metodico', what: 'costs', way: 'helped', amount: 14_000_00 }, { trait: 'temerario', what: 'setback', way: 'hurt', amount: 1, cents: 20_000_00 }] },
  pastPosts: [
    { companyId: 40, companyName: 'Gamma', kind: 'director', area: null, fromIso: '2027-04-01', toIso: '2028-02-10' },
  ],
  offers: [],
  applications: [],
  salaryM: { gross: 0, net: 0, generic: 3_000_00 },
  ledOnlyNewborn: false,
  loans: [],
  busy: [],
  offeredNoLead: false,
  warnings: [],
};

/** Just begun: no post, nothing behind. */
export const CAREER_AT_START: CareerView = { ...CAREER, posts: [], attention: 0, fameStars: 1, history: [], pastPosts: [] };

/** In a game begun before abilities were five. */
export const CAREER_OF_OLD: CareerView = {
  ...CAREER, schooling: null, abilities: CAREER.abilities.map((view) => ability(view.ability, { at: 3, upTo: 3, sureness: 'exact' })),
};

/** For the head of Alfa: one who works elsewhere, and one who is free. */
export const CANDIDATES: CandidateView[] = [
  {
    person: { id: 501, name: 'Nora Galli', fameStars: 2.5 }, age: 48, ability: ability('lead', { at: 3.5, upTo: 4 }),
    payM: 14_000_00, post: { kind: 'cLevel', companyId: 50, companyName: 'Delta' },
  },
  {
    person: { id: 502, name: 'Tito Serra', fameStars: 1 }, age: 33, ability: ability('lead', { at: 2.5, upTo: 4.5 }),
    payM: 9_000_00, post: null,
  },
];
