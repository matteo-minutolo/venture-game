/** Samples of founding a company: what the four steps read. ../samples.test.ts compares them with what the game answers. */
import type { FoundingSector, FoundingView, LeaderView } from '../../../src/engine/viewTypes';
import { ability } from '../helpers';

const sector = (id: string, minCapital: number, costsM: number, change: Partial<FoundingSector> = {}): FoundingSector =>
  ({ id, minCapital, costsM, leanCostsM: Math.round(0.7 * costsM), phase: 'normal', experienceYears: 0, ...change });

/** A quiet life and € 250,000: three years in software, where business is good; to lead alone takes all the attention there is. */
export const FOUNDING: FoundingView = {
  cash: 250_000_00,
  cost: 0.05,
  lead: { attention: 100, after: 100, limit: 100, focus: 1, focusAfter: 1, salaryLost: 0 },
  sectors: [
    sector('software', 25_000_00, 11_580_00, { phase: 'boom', experienceYears: 3.2 }),
    sector('alimentare', 40_000_00, 12_080_00),
    sector('immobiliare', 55_000_00, 12_740_00, { phase: 'crisis' }),
  ],
  lockMonths: 0,
  poolMostPermille: 200,
};

/**
 * Whole months that the money lasts, as the game answers `moneyMonths` [sectorId, capital, payM]: it looks 24 ahead.
 * About what it does: the least lasts two months or so, € 200,000 twelve, for the costs grow with the company.
 */
export function moneyMonths([sectorId, capital, payM]: unknown[]): { months: number; orMore: boolean } {
  const { costsM, leanCostsM } = FOUNDING.sectors.find(({ id }) => id === sectorId)!;
  let left = Number(capital) * (1 - FOUNDING.cost);
  for (let month = 0; month < 24; month++) {
    left -= (payM === null && month < 9 ? leanCostsM : costsM) * 1.04 ** month + Number(payM);
    if (left < 0) return { months: month, orMore: false };
  }
  return { months: 24, orMore: true };
}

/** With € 30,000: only one sector is within reach. */
export const FOUNDING_POOR: FoundingView = { ...FOUNDING, cash: 30_000_00 };

/** They work elsewhere already: leading it too, everything they do is worth less. */
export const FOUNDING_BUSY: FoundingView = {
  ...FOUNDING, lead: { attention: 100, after: 160, limit: 100, focus: 1, focusAfter: 0.625, salaryLost: 0 },
};

/** By numbers that make a founder wait before selling. */
export const FOUNDING_LOCKED: FoundingView = { ...FOUNDING, lockMonths: 36 };

/** The better they look, the more they ask, in pay or in shares. There may be none. */
export const LEADERS: LeaderView[] = [
  { person: { id: 501, name: 'Nora Galli', fameStars: 2.5 }, age: 48, ability: ability('lead', { at: 3.5, upTo: 4 }), payM: 3_200_00, sharesPermille: 60, post: null },
  { person: { id: 502, name: 'Tito Serra', fameStars: 1.5 }, age: 39, ability: ability('lead', { at: 3, upTo: 4 }), payM: 1_900_00, sharesPermille: 110, post: null },
  { person: { id: 503, name: 'Ivo Conti', fameStars: 1 }, age: 33, ability: ability('lead', { at: 2, upTo: 4.5 }), payM: 1_600_00, sharesPermille: 25, post: null },
];
