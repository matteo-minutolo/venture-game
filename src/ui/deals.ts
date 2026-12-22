/** What an operation would lead to, worked out from what the views tell the player. */
import type { Cents, Estimate } from '../engine/types';
import { mulDiv } from '../engine/util';
import type { CompanyView, PositionView, RoundView } from '../engine/viewTypes';

/** The whole company before the round, at the price of the round. */
export const agreedValue = (r: RoundView): Cents => r.pricePerShare * r.sharesOutstanding;

/** What an amount buys if it is allotted in full and the round sells all it offers. */
export function fullAllotment(r: RoundView, amount: Cents): { shares: number; stake: number } {
  const shares = Math.floor(amount / r.pricePerShare);
  const issued = Math.floor(r.targetAmount / r.pricePerShare);
  return { shares, stake: (r.myShares + shares) / (r.sharesOutstanding + issued) };
}

/** Gain and tax of selling some of the player's shares, by the rules of the engine's books. */
export function saleOutcome(
  { cost, shares, lossCarry }: PositionView,
  sold: number,
  proceeds: Cents,
  taxRate: number,
): { gain: Cents; tax: Cents } {
  const gain = proceeds - mulDiv(cost, sold, shares).quotient;
  return { gain, tax: Math.round(Math.max(0, gain - lossCarry) * taxRate) };
}

/** What the player thinks one share is worth. */
export function valuePerShare(view: CompanyView): Estimate {
  const { low, high, exact } = view.row!.valuation;
  const part = (total: Cents) => total / view.sharesOutstanding;
  return { low: Math.floor(part(low)), high: Math.ceil(part(high)), exact };
}

export function sumOf(estimates: Estimate[]): Estimate {
  return estimates.reduce(
    (sum, e) => ({ low: sum.low + e.low, high: sum.high + e.high, exact: sum.exact && e.exact }),
    { low: 0, high: 0, exact: true },
  );
}
