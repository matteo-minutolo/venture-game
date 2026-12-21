/** What a company really earns and is worth; observers only see estimates of it. */
import { sectorById } from './datapack';
import { balance } from './ledger';
import type { Cents, Company, MonthPoint, World } from './types';

/** Sum of the last 12 months; a shorter history is scaled to a year. */
function annual(c: Company, amount: (p: MonthPoint) => Cents): Cents {
  const months = c.history.slice(-12);
  if (months.length === 0) return 0;
  const sum = months.reduce((total, p) => total + amount(p), 0);
  return Math.round((sum * 12) / months.length);
}

export function annualRevenue(c: Company): Cents {
  return annual(c, (p) => p.revenue);
}

export function annualProfit(c: Company): Cents {
  return annual(c, (p) => p.profit);
}

/** Multiplier on the revenue multiple; 1 when growth is nil or cannot be measured. */
function growthFactor(w: World, c: Company): number {
  const p = w.pack.params.model.growthFactor;
  const n = p.windowMonths;
  if (c.history.length < 2 * n) return 1;
  const revenue = (months: MonthPoint[]) => months.reduce((sum, m) => sum + m.revenue, 0);
  const before = revenue(c.history.slice(-2 * n, -n));
  if (before <= 0) return 1;
  const yearlyGrowth = (revenue(c.history.slice(-n)) / before) ** (12 / n) - 1;
  return Math.min(p.max, Math.max(p.min, 1 + p.slope * yearlyGrowth));
}

/** Value of the business itself, before cash and debt. */
function businessValue(w: World, c: Company): number {
  const model = w.pack.params.model;
  const sector = sectorById(w.pack, c.sectorId);
  if (c.stage === 'mature' || c.stage === 'decline') {
    // A loss is worth nothing, not a multiple of the loss.
    const ebitda = Math.max(0, annualProfit(c));
    return ebitda * sector.ebitdaMultiple * (1 + model.sentimentOnEbitda * w.macro.sentiment);
  }
  const value = annualRevenue(c) * sector.revenueMultiple * growthFactor(w, c);
  return (
    Math.max(value, model.valuationFloor[c.stage]) *
    (1 + model.sentimentOnRevenue * w.macro.sentiment)
  );
}

/** Equity value: business plus cash minus debt, never below 0. */
export function trueValuation(w: World, c: Company): Cents {
  return Math.max(0, Math.round(businessValue(w, c)) + balance(w, c.id) - c.debt);
}

/** What one share is really worth, rounded down, at least 1 cent. */
export function trueValuePerShare(w: World, c: Company): Cents {
  return Math.max(1, Math.floor(trueValuation(w, c) / c.sharesOutstanding));
}
