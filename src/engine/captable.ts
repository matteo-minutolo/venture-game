/**
 * The share ledger of companies. `company.shares` (company -> holders),
 * `world.holdings` (holder -> companies) and `world.heldSince` (when each holding
 * started) are only ever changed here, together.
 * Holders with no shares and holders with no companies have no entry at all.
 */
import { personOf } from './beside';
import { isNoted } from './careers';
import { noteDeed } from './deeds';
import { foundedOf, keepNothing, movePaid, trimPool } from './founded';
import { trimBasis } from './basis';
import { isHoldingId } from './holdingIds';
import { mayOwn } from './holdings';
import { multiplyDeals } from './ownDeals';
import { sharesMoved } from './inOrder';
import type { Company, Id, World } from './types';
import { companyOf, insertAscending } from './util';
import { forgetVoices, holdingsIn, noteHolder } from './voices';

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
  noteHolder(w, holderId, companyId, true);
}

function removeFromIndex(w: World, holderId: Id, companyId: Id): void {
  rememberFounder(w, holderId, companyOf(w, companyId));
  const ids = (w.holdings[holderId] ?? []).filter((id) => id !== companyId);
  if (ids.length > 0) w.holdings[holderId] = ids;
  else delete w.holdings[holderId];
  delete w.heldSince[`${holderId}:${companyId}`];
  noteHolder(w, holderId, companyId, false);
}

export function issueShares(w: World, companyId: Id, holderId: Id, n: number): void {
  const company = companyOf(w, companyId);
  assertShareCount(n);
  assertMayOwn(w, holderId, company);
  letIn(w, companyId, holderId);
  forgetVoices(w, companyId);
  const outstanding = company.sharesOutstanding + n;
  if (!Number.isSafeInteger(outstanding)) throw new Error(`too many shares: ${outstanding}`);
  const held = company.shares[holderId] ?? 0;
  if (held === 0) addToIndex(w, holderId, companyId);
  sharesMoved(company);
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
  letIn(w, companyId, to);
  const goOn = staysFounder(w, company, from, to);
  forgetVoices(w, companyId);
  sharesMoved(company);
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
  if (goOn) w.heldSince[`${to}:${companyId}`] = company.foundedDay;
  movePaid(w, companyId, from, to, n);
  trimBasis(w, from, companyId, held, n);
  if (from === w.playerId) trimPool(w, companyId, held - n);
}

/**
 * Makes each share of the company `ratio` shares: every holding, and every count kept
 * of its shares (the rights won in a round, what was given to executives, what its founder keeps for them, what a holding remembers of its last deal). Nobody
 * owns a larger or a smaller part of it.
 */
export function multiplyShares(w: World, companyId: Id, ratio: number): void {
  const company = companyOf(w, companyId);
  assertShareCount(ratio);
  const outstanding = company.sharesOutstanding * ratio;
  if (!Number.isSafeInteger(outstanding)) throw new Error(`too many shares: ${outstanding}`);
  sharesMoved(company);
  for (const holderId in company.shares) company.shares[holderId]! *= ratio;
  company.sharesOutstanding = outstanding;
  for (const grant of company.grants) grant.shares *= ratio;
  for (const right of company.board?.investorRights ?? []) right.shares *= ratio;
  const founded = foundedOf(w, companyId);
  if (founded?.pool !== undefined) founded.pool *= ratio;
  for (const payer of Object.values(founded?.payers ?? {})) payer.shares *= ratio;
  if (founded?.lead?.sharesDue !== undefined) founded.lead.sharesDue *= ratio;
  multiplyDeals(w, companyId, ratio);
}

/** The holder gives those shares back to the company, which has as many fewer: everybody else owns a little more of it. */
export function returnShares(w: World, companyId: Id, holderId: Id, n: number): void {
  const company = companyOf(w, companyId);
  assertShareCount(n);
  const held = company.shares[holderId] ?? 0;
  if (n > held) throw new Error(`holder ${holderId} has ${held} shares, cannot give back ${n}`);
  forgetVoices(w, companyId);
  sharesMoved(company);
  if (n === held) {
    delete company.shares[holderId];
    removeFromIndex(w, holderId, companyId);
  } else company.shares[holderId] = held - n;
  company.sharesOutstanding -= n;
  movePaid(w, companyId, holderId, null, n);
  trimBasis(w, holderId, companyId, held, n);
  if (holderId === w.playerId) trimPool(w, companyId, held - n);
}

/** Voids every share of a company (bankruptcy or absorption). */
export function cancelAllShares(w: World, companyId: Id): void {
  const company = companyOf(w, companyId);
  for (const holderId of Object.keys(company.shares)) {
    removeFromIndex(w, Number(holderId), companyId);
    trimBasis(w, Number(holderId), companyId, 1, 1);
  }
  sharesMoved(company);
  company.shares = {};
  company.sharesOutstanding = 0;
  forgetVoices(w, companyId);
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

/** Whether the holder has been there since the company was founded; only founders have, and holdings of theirs alone, through which they are founders still (`staysFounder`). */
export function isFounder(w: World, c: Company, holderId: Id): boolean {
  if (personOf(w, holderId) === undefined) return isHoldingId(holderId) && isSinceFounded(w, c, holderId);
  return isSinceFounded(w, c, holderId) || holdingsIn(w, c.id).some((id) => isSinceFounded(w, c, id) && ownersAtTop(w, id).includes(holderId));
}

const isSinceFounded = (w: World, c: Company, holderId: Id): boolean => w.heldSince[`${holderId}:${c.id}`] === c.foundedDay;

/** Who has a part of it at the top of every line, no holdings: that very holder, if it is none itself. */
export function ownersAtTop(w: World, holderId: Id): Id[] {
  // Each once: where all have a part of all there are thousands of ways up.
  const seen = new Set([holderId]);
  for (const id of seen) if (isHoldingId(id)) for (const key in w.companies[id]?.shares) seen.add(Number(key));
  return [...seen].filter((id) => !isHoldingId(id));
}

/**
 * Whether shares of a founder that go to that holder leave it with a founder: put in a holding that is of founders alone, moved within it, or taken out again by who has it. The
 * day of the foundation goes along with them, for nobody new has come in.
 */
function staysFounder(w: World, c: Company, from: Id, to: Id): boolean {
  if (!(isHoldingId(from) || isHoldingId(to)) || !isFounder(w, c, from)) return false;
  return isHoldingId(to) ? ownersAtTop(w, to).every((id) => isFounder(w, c, id)) : ownersAtTop(w, from).includes(to);
}

/** Somebody is about to have shares of a holding: if they had no part of it before, it is no more of the founders alone of what is under it, and has it from today. */
function letIn(w: World, holdingId: Id, holderId: Id, seen = new Set<Id>()): void {
  if (!isHoldingId(holdingId) || seen.has(holdingId) || (w.companies[holdingId]?.shares[holderId] ?? 0) > 0) return;
  seen.add(holdingId);
  const before = ownersAtTop(w, holdingId);
  const isNew = ownersAtTop(w, holderId).some((id) => !before.includes(id));
  for (const id of companiesOf(w, holdingId)) {
    const c = companyOf(w, id);
    if (isNew && before.length > 0 && isSinceFounded(w, c, holdingId)) w.heldSince[`${holdingId}:${id}`] = w.day;
    letIn(w, id, holderId, seen);
  }
}
