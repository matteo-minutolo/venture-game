/**
 * The share ledger of companies. `company.shares` (company -> holders) and
 * `world.holdings` (holder -> companies) are only ever changed here, together.
 * Holders with no shares and holders with no companies have no entry at all.
 */
import type { Company, Id, World } from './types';

function companyOf(w: World, companyId: Id): Company {
  const company = w.companies[companyId];
  if (company === undefined) throw new Error(`unknown company ${companyId}`);
  return company;
}

function assertShareCount(n: number): void {
  if (!Number.isSafeInteger(n) || n <= 0) throw new Error(`invalid number of shares: ${n}`);
}

function addToIndex(w: World, holderId: Id, companyId: Id): void {
  const ids = w.holdings[holderId] ?? [];
  if (ids.includes(companyId)) return;
  ids.push(companyId);
  ids.sort((a, b) => a - b);
  w.holdings[holderId] = ids;
}

function removeFromIndex(w: World, holderId: Id, companyId: Id): void {
  const ids = (w.holdings[holderId] ?? []).filter((id) => id !== companyId);
  if (ids.length > 0) w.holdings[holderId] = ids;
  else delete w.holdings[holderId];
}

export function issueShares(w: World, companyId: Id, holderId: Id, n: number): void {
  const company = companyOf(w, companyId);
  assertShareCount(n);
  const outstanding = company.sharesOutstanding + n;
  if (!Number.isSafeInteger(outstanding)) throw new Error(`too many shares: ${outstanding}`);
  company.shares[holderId] = (company.shares[holderId] ?? 0) + n;
  company.sharesOutstanding = outstanding;
  addToIndex(w, holderId, companyId);
}

export function transferShares(w: World, companyId: Id, from: Id, to: Id, n: number): void {
  const company = companyOf(w, companyId);
  assertShareCount(n);
  if (from === to) throw new Error(`holder ${from} cannot transfer shares to itself`);
  const held = company.shares[from] ?? 0;
  if (n > held) throw new Error(`holder ${from} has ${held} shares, cannot transfer ${n}`);
  if (held === n) {
    delete company.shares[from];
    removeFromIndex(w, from, companyId);
  } else {
    company.shares[from] = held - n;
  }
  company.shares[to] = (company.shares[to] ?? 0) + n;
  addToIndex(w, to, companyId);
}

/** Voids every share of a company (bankruptcy or absorption). */
export function cancelAllShares(w: World, companyId: Id): void {
  const company = companyOf(w, companyId);
  for (const holderId of Object.keys(company.shares)) {
    removeFromIndex(w, Number(holderId), companyId);
  }
  company.shares = {};
  company.sharesOutstanding = 0;
}

/** Fraction of the company held, 0..1. */
export function stake(w: World, companyId: Id, holderId: Id): number {
  const company = companyOf(w, companyId);
  if (company.sharesOutstanding === 0) return 0;
  return (company.shares[holderId] ?? 0) / company.sharesOutstanding;
}

/** Largest holding first; ties by ascending holder id. */
export function holdersOf(w: World, companyId: Id): { holderId: Id; shares: number }[] {
  return Object.entries(companyOf(w, companyId).shares)
    .map(([holderId, shares]) => ({ holderId: Number(holderId), shares }))
    .sort((a, b) => b.shares - a.shares || a.holderId - b.holderId);
}

/** Companies the holder has shares in, ascending ids. */
export function companiesOf(w: World, holderId: Id): Id[] {
  return [...(w.holdings[holderId] ?? [])];
}

/** Throws if the company's shares and the holdings index do not agree. */
export function assertCapTableConsistent(w: World, companyId: Id): void {
  const company = companyOf(w, companyId);
  const fail = (what: string): never => {
    throw new Error(`cap table of company ${companyId}: ${what}`);
  };

  let total = 0;
  for (const { holderId, shares } of holdersOf(w, companyId)) {
    if (!Number.isSafeInteger(shares) || shares <= 0) fail(`holder ${holderId} has ${shares}`);
    if (!w.holdings[holderId]?.includes(companyId)) fail(`holder ${holderId} is not indexed`);
    total += shares;
  }
  if (total !== company.sharesOutstanding) {
    fail(`shares sum to ${total}, outstanding is ${company.sharesOutstanding}`);
  }

  for (const [holderId, ids] of Object.entries(w.holdings)) {
    if (ids.length === 0) fail(`holder ${holderId} has an empty index entry`);
    if (ids.some((id, i) => i > 0 && id <= ids[i - 1]!)) {
      fail(`index of holder ${holderId} is not strictly ascending`);
    }
    if (ids.includes(companyId) && !(holderId in company.shares)) {
      fail(`holder ${holderId} is indexed but has no shares`);
    }
  }
}
