/**
 * Samples of founding a company: what the four steps read. Not in ../samples.test.ts yet: the game answers
 * nothing until Task 6, which is to add them there.
 */
import type { FoundingSector, FoundingView, LeaderView } from '../../../src/engine/viewTypes';
import { ability } from '../helpers';

const sector = (id: string, minCapital: number, costsM: number, change: Partial<FoundingSector> = {}): FoundingSector =>
  ({ id, minCapital, costsM, phase: 'normal', experienceYears: 0, ...change });

/** A quiet life and € 250,000: three years in software, where business is good; to lead alone takes all the attention there is. */
export const FOUNDING: FoundingView = {
  cash: 250_000_00,
  cost: 0.05,
  lead: { attention: 100, after: 100, limit: 100, focus: 1, focusAfter: 1, salaryLost: 0 },
  sectors: [
    sector('software', 25_000_00, 7_500_00, { phase: 'boom', experienceYears: 3.2 }),
    sector('alimentare', 40_000_00, 8_000_00),
    sector('immobiliare', 55_000_00, 8_700_00, { phase: 'crisis' }),
  ],
  lockMonths: 36,
  poolMostPermille: 200,
};

/** With € 30,000: only one sector is within reach. */
export const FOUNDING_POOR: FoundingView = { ...FOUNDING, cash: 30_000_00 };

/** They work elsewhere already: leading it too, everything they do is worth less. */
export const FOUNDING_BUSY: FoundingView = {
  ...FOUNDING, lead: { attention: 100, after: 160, limit: 100, focus: 1, focusAfter: 0.625, salaryLost: 0 },
};

/** Where a founder may sell at once: nothing is to be said of waiting. */
export const FOUNDING_UNLOCKED: FoundingView = { ...FOUNDING, lockMonths: 0 };

/** The better they look, the more they ask, in pay or in shares. There may be none. */
export const LEADERS: LeaderView[] = [
  { person: { id: 501, name: 'Nora Galli', fameStars: 2.5 }, age: 48, ability: ability('lead', { at: 3.5, upTo: 4 }), payM: 3_200_00, sharesPermille: 60, post: null },
  { person: { id: 502, name: 'Tito Serra', fameStars: 1.5 }, age: 39, ability: ability('lead', { at: 3, upTo: 4 }), payM: 1_900_00, sharesPermille: 110, post: null },
  {
    person: { id: 503, name: 'Ivo Conti', fameStars: 1 }, age: 33, ability: ability('lead', { at: 2, upTo: 4.5 }), payM: 1_600_00, sharesPermille: 25,
    post: { kind: 'director', companyId: 50, companyName: 'Delta' },
  },
];
