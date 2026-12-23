/** What an operation would lead to, worked out from what the views tell the player. */
import type { Cents, Estimate } from '../engine/types';
import { mulDiv } from '../engine/util';
import type { CompanyView, PositionView, RoundView } from '../engine/viewTypes';

/** What an amount buys if it is allotted in full and the round sells all it offers. */
export function fullAllotment(r: RoundView, amount: Cents): { shares: number; stake: number } {
  const shares = Math.floor(amount / r.pricePerShare);
  const issued = Math.floor(r.targetAmount / r.pricePerShare);
  return { shares, stake: (r.myShares + shares) / (r.sharesOutstanding + issued) };
}

/** Gain and tax of selling some of the player's shares, by the rules of the engine's books. */
export function saleOutcome(
  { cost, shares, lossCarry }: Pick<PositionView, 'cost' | 'shares' | 'lossCarry'>,
  sold: number,
  proceeds: Cents,
  taxRate: number,
): { gain: Cents; tax: Cents } {
  const gain = proceeds - mulDiv(cost, sold, shares).quotient;
  return { gain, tax: Math.round(Math.max(0, gain - lossCarry) * taxRate) };
}

/** Days from the purchase below which a yearly return would say more of chance than of the shares. */
const YEARLY_FROM_DAYS = 90;
const DAYS_IN_YEAR = 365;

/** What selling some of the player's shares at a price comes to, against what they paid for them. */
export interface SaleFigures {
  sold: number;
  /** Of the shares held, 0..1. */
  part: number;
  /** What a share cost on average, to the cent; null for shares that cost nothing. */
  avgCost: Cents | null;
  /** What the shares sold cost, as the books of the game count it. */
  costOfSold: Cents;
  /** At the price, before what the sale itself costs. */
  gross: Cents;
  /** The cost of dealing; none outside the stock market. */
  fees: Cents;
  proceeds: Cents;
  /** Before tax; below zero for a loss. */
  gain: Cents;
  /** On what the shares cost; null for shares that cost nothing. */
  gainPct: number | null;
  tax: Cents;
  /** What stays in cash once the tax is paid. */
  net: Cents;
  /** The gain as a yearly rate since the money was spent; null if the day is not known, or too near. */
  yearly: number | null;
  /** Shares still held after the sale, and what they cost. */
  left: number;
  leftCost: Cents;
}

export function saleFigures(
  { cost, shares, lossCarry, costDays }: Pick<PositionView, 'cost' | 'shares' | 'lossCarry' | 'costDays'>,
  sold: number,
  pricePerShare: Cents,
  { taxRate, dealingCost }: { taxRate: number; dealingCost: number },
): SaleFigures {
  const gross = sold * pricePerShare;
  const fees = Math.round(gross * dealingCost);
  const proceeds = gross - fees;
  // Nothing is sold of nothing.
  const { gain, tax } = saleOutcome({ cost, shares: Math.max(1, shares), lossCarry }, sold, proceeds, taxRate);
  const costOfSold = proceeds - gain;
  const hasCost = costOfSold > 0;
  const isOldEnough = costDays !== null && costDays >= YEARLY_FROM_DAYS;
  return {
    sold,
    part: shares === 0 ? 0 : sold / shares,
    avgCost: cost > 0 && shares > 0 ? Math.round(cost / shares) : null,
    costOfSold,
    gross,
    fees,
    proceeds,
    gain,
    gainPct: hasCost ? gain / costOfSold : null,
    tax,
    net: proceeds - tax,
    yearly: hasCost && isOldEnough ? (proceeds / costOfSold) ** (DAYS_IN_YEAR / costDays) - 1 : null,
    left: shares - sold,
    leftCost: cost - costOfSold,
  };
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
