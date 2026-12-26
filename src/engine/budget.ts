/**
 * What a world may cost to keep, however long it lives: people and bytes for each living
 * company, and how far its largest amount is from what a number holds to the cent. A
 * collection that only ever grows shows here decades before it hurts a player.
 */
import { serialize } from './save';
import { PUBLIC, WORLD } from './types';
import type { Cents, World } from './types';
import { everyCompany } from './holdings';
import { companiesById } from './util';
import { annualRevenue } from './valuation';

export interface Budget {
  /** Everybody the save keeps, alive or not. */
  peoplePerCompany: number;
  bytesPerCompany: number;
  largestAmount: Cents;
  /** The part of 2^53 the largest amount takes: at 1 the world can no longer be saved. */
  headroom: number;
  /** By sector, what its companies sell in a year over the size of its market. */
  bySector: Record<string, number>;
}

/** The largest amount of money kept anywhere, but for the accounts of nobody, which go round (see ledger.ts). */
function largestAmount(w: World): Cents {
  let largest = 0;
  const see = (amount: number | null) => {
    if (amount !== null && Math.abs(amount) > largest) largest = Math.abs(amount);
  };
  for (const accounts of [w.cash, w.holdingCash ?? {}]) for (const id in accounts) if (Number(id) !== WORLD && Number(id) !== PUBLIC) see(accounts[id]!);
  for (const id in w.markets) see(w.markets[id]!.size);
  for (const c of everyCompany(w)) {
    see(c.price);
    for (const { revenue, profit, cash, valuation } of c.history) [revenue, profit, cash, valuation].forEach(see);
  }
  for (const { value } of w.player?.netWorthHistory ?? []) see(value);
  return largest;
}

export function budgetOf(w: World): Budget {
  const companies = Math.max(1, w.companyIds.length);
  const largest = largestAmount(w);
  const sales: Record<string, number> = {};
  for (const c of companiesById(w)) sales[c.sectorId] = (sales[c.sectorId] ?? 0) + annualRevenue(c);
  return {
    peoplePerCompany: Object.keys(w.persons).length / companies,
    bytesPerCompany: serialize(w).length / companies,
    largestAmount: largest,
    headroom: largest / 2 ** 53,
    bySector: Object.fromEntries(Object.entries(w.markets).map(([id, { size }]) => [id, size > 0 ? (sales[id] ?? 0) / size : 0])),
  };
}
