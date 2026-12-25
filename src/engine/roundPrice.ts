/** Between which prices of a share new capital may be asked for: the one rule for the page, the command and the opening. It knows nothing of the world. */
import type { Cents } from './types';

/** What the limits hang on in a company valued for its idea, where they change with the amount. */
export interface PriceByAmount {
  /** The least that whoever asks may ask for, however little the money. */
  least: Cents;
  /** What investors take the company for before the money comes in, at the most, when they are asked for little. */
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
 * `newMost`; and who asks for much is taken to be worth enough for that.
 */
export function priceLimits({ minPrice, maxPrice, byAmount }: PriceTerms, target: Cents): [Cents, Cents] {
  if (byAmount === undefined) return [minPrice, maxPrice];
  const { least, before, shares, newMost, partMost } = byAmount;
  const lowest = Math.max(1, Math.ceil(target / newMost));
  const worth = Math.max(before, Math.ceil(target * (1 - partMost) / partMost));
  const highest = Math.max(lowest, Math.floor(worth / shares));
  return [Math.min(highest, Math.max(lowest, least)), highest];
}
