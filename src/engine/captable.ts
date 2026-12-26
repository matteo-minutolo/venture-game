/**
 * The share ledger of companies. `company.shares` (company -> holders),
 * `world.holdings` (holder -> companies) and `world.heldSince` (when each holding
 * started) are only ever changed here, together.
 * Holders with no shares and holders with no companies have no entry at all.
 */
import { isNoted } from './careers';
import { noteDeed } from './deeds';
import { foundedOf, keepNothing, movePaid, trimPool } from './founded';
import { isHoldingId } from './holdingIds';
import { mayOwn } from './holdings';
import type { Company, Id, World } from './types';
import { companyOf, insertAscending } from './util';

function assertShareCount(n: number): void {
  if (!Number.isSafeInteger(n) || n <= 0) throw new Error(`invalid number of shares: ${n}`);
}

/**
 * The last door against a company that would come to own itself (R204), before anything moves: whoever agrees on a deal has asked `mayOwn` already, before anything was paid,
 * and refused it in words.
 */
function assertMayOwn(w: World, holderId: Id, company: Company): void {
  if (w.holdingIds.length === 0 || (company.shares[holderId] ?? 0) > 0) return;
  const block = mayOwn(w, holderId, company.id);
  if (block !== null) throw new Error(`company ${holderId} may not have shares of ${company.id}: ${block}`);
}

/** Records that a holder without shares of the company is about to have some. */
function addToIndex(w: World, holderId: Id, companyId: Id): void {
  const ids = w.holdings[holderId] ?? [];
  insertAscending(ids, companyId);
  w.holdings[holderId] = ids;
  w.heldSince[`${holderId}:${companyId}`] = w.day;
}

function removeFromIndex(w: World, holderId: Id, companyId: Id): void {
  rememberFounder(w, holderId, companyOf(w, companyId));
  const ids = (w.holdings[holderId] ?? []).filter((id) => id !== companyId);
  if (ids.length > 0) w.holdings[holderId] = ids;
  else delete w.holdings[holderId];
  delete w.heldSince[`${holderId}:${companyId}`];
}

export function issueShares(w: World, companyId: Id, holderId: Id, n: number): void {
  const company = companyOf(w, companyId);
  assertShareCount(n);
  assertMayOwn(w, holderId, company);
  const outstanding = company.sharesOutstanding + n;
  if (!Number.isSafeInteger(outstanding)) throw new Error(`too many shares: ${outstanding}`);
  const held = company.shares[holderId] ?? 0;
  if (held === 0) addToIndex(w, holderId, companyId);
  company.shares[holderId] = held + n;
  company.sharesOutstanding = outstanding;
}

export function transferShares(w: World, companyId: Id, from: Id, to: Id, n: number): void {
  const company = companyOf(w, companyId);
  assertShareCount(n);
  if (from === to) throw new Error(`holder ${from} cannot transfer shares to itself`);
  const held = company.shares[from] ?? 0;
  if (n > held) throw new Error(`holder ${from} has ${held} shares, cannot transfer ${n}`);
  assertMayOwn(w, to, company);
  if (held === n) {
    delete company.shares[from];
    removeFromIndex(w, from, companyId);
    // Put in a holding of theirs, they are not sold.
    if (from === w.playerId && !(isHoldingId(to) && (w.companies[to]?.shares[from] ?? 0) > 0)) noteDeed(w, from, 'soldOut', company);
  } else {
    company.shares[from] = held - n;
  }
  const heldByTo = company.shares[to] ?? 0;
  if (heldByTo === 0) addToIndex(w, to, companyId);
  company.shares[to] = heldByTo + n;
  movePaid(w, companyId, from, to, n);
  if (from === w.playerId) trimPool(w, companyId, held - n);
}

/**
 * Makes each share of the company `ratio` shares: every holding, and every count kept
 * of its shares (the rights won in a round, what was given to executives, what its founder keeps for them). Nobody
 * owns a larger or a smaller part of it.
 */
export function multiplyShares(w: World, companyId: Id, ratio: number): void {
  const company = companyOf(w, companyId);
  assertShareCount(ratio);
  const outstanding = company.sharesOutstanding * ratio;
  if (!Number.isSafeInteger(outstanding)) throw new Error(`too many shares: ${outstanding}`);
  for (const holderId in company.shares) company.shares[holderId]! *= ratio;
  company.sharesOutstanding = outstanding;
  for (const grant of company.grants) grant.shares *= ratio;
  for (const right of company.board?.investorRights ?? []) right.shares *= ratio;
  const founded = foundedOf(w, companyId);
  if (founded?.pool !== undefined) founded.pool *= ratio;
  for (const payer of Object.values(founded?.payers ?? {})) payer.shares *= ratio;
  if (founded?.lead?.sharesDue !== undefined) founded.lead.sharesDue *= ratio;
}

/** The holder gives those shares back to the company, which has as many fewer: everybody else owns a little more of it. */
export function returnShares(w: World, companyId: Id, holderId: Id, n: number): void {
  const company = companyOf(w, companyId);
  assertShareCount(n);
  const held = company.shares[holderId] ?? 0;
  if (n > held) throw new Error(`holder ${holderId} has ${held} shares, cannot give back ${n}`);
  if (n === held) {
    delete company.shares[holderId];
    removeFromIndex(w, holderId, companyId);
  } else company.shares[holderId] = held - n;
  company.sharesOutstanding -= n;
  movePaid(w, companyId, holderId, null, n);
  if (holderId === w.playerId) trimPool(w, companyId, held - n);
}

/** Voids every share of a company (bankruptcy or absorption). */
export function cancelAllShares(w: World, companyId: Id): void {
  const company = companyOf(w, companyId);
  for (const holderId of Object.keys(company.shares)) {
    removeFromIndex(w, Number(holderId), companyId);
  }
  company.shares = {};
  company.sharesOutstanding = 0;
  keepNothing(w, companyId);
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

/** Their shares are about to go, and with them all that says they founded the company: it is written down, if it is one that is remembered. */
export function rememberFounder(w: World, holderId: Id, c: Company): void {
  if (isFounder(w, c, holderId) && isNoted(w, c)) noteDeed(w, holderId, 'founded', c, c.foundedDay);
}

/** Whether the holder has been there since the company was founded; only founders have. */
export function isFounder(w: World, c: Company, holderId: Id): boolean {
  return (
    w.persons[holderId] !== undefined && w.heldSince[`${holderId}:${c.id}`] === c.foundedDay
  );
}
