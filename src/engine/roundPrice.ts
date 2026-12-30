/** Between which prices of a share new capital may be asked for: the one rule for the page, the command and the opening. It knows nothing of the world. */
import type { Cents } from './types';

/** What the limits hang on in a company valued for its idea, where they change with the amount. */
export interface PriceByAmount {
  /** The least that whoever asks may ask for, however little the money. */
  least: Cents;
  /** What investors take the company for before the money comes in, at the most. */
  before: Cents;
  shares: number;
  /** The most new shares, and the part of the company that they would be. */
  newMost: number;
  partMost: number;
}

export interface PriceTerms {
  minPrice: Cents;
  maxPrice: Cents;
  /** Absent where the limits are the same whatever the amount. */
  byAmount?: PriceByAmount;
}

/**
 * The lowest and the highest price of a share for that much money. In a company valued for its idea the new shares are never more than
 * `newMost`.
 */
export function priceLimits({ minPrice, maxPrice, byAmount }: PriceTerms, target: Cents): [Cents, Cents] {
  if (byAmount === undefined) return [minPrice, maxPrice];
  const { least, before, shares, newMost } = byAmount;
  const lowest = Math.max(1, Math.ceil(target / newMost));
  const highest = Math.max(lowest, Math.floor(before / shares));
  return [Math.min(highest, Math.max(lowest, least)), highest];
}

/** What more a price as low as nothing adds to the chance that somebody comes to a round that investors would not hear of. */
const CHEAPER = 0.15;
/** However well all goes, it is no more than this. */
const MOST_CHANCE = 0.5;

/** The chance that investors come to a round asked for against the odds (`boldRound`, rounds.ts), 0..1, at that price of a share: more the less it is than the highest. The page and the opening go by this one rule. */
export function boldChance(base: number, price: Cents, highest: Cents): number {
  return Math.min(MOST_CHANCE, base + CHEAPER * Math.max(0, 1 - price / highest));
}
