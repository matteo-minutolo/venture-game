/**
 * Bids nobody asked for: now and then an investor who looks for such companies
 * offers to buy some of the player's shares of a private one, for less than they
 * think such shares go for. The player says yes, to all or part of it, or no, or
 * lets it lapse. Without a player holding private shares nothing here draws a number.
 */
import { knowsOfBidFor, syncBoard } from './board';
import { companiesOf } from './captable';
import { isDecidingExit } from './governance';
import { aiEstimateValue, matchingInvestors } from './investors';
import { starsAbove } from './knowledge';
import { balance, newId } from './ledger';
import { addNews } from './news';
import { cancelBid } from './pending';
import { lockedShares, playerOf, saleBlock, sellPrivate } from './playerBooks';
import { chance, pick, rand } from './rng';
import { WORLD } from './types';
import type { Bid, Company, ErrorCode, Id, InvestorProfile, PlayerState, World } from './types';
import { companyOf } from './util';

/** What everybody sees of the company and of its CEO, in stars above the average. */
function publicStarsAbove(w: World, c: Company): number {
  return (starsAbove(w, WORLD, c, 'quality') + starsAbove(w, WORLD, c, 'ceo')) / 2;
}

/** The chance that somebody bids this month for shares of the company. */
function monthlyChance(w: World, c: Company): number {
  const { perYear, perStar } = w.pack.params.model.bids;
  return Math.min(1, Math.max(0, (perYear / 12) * (1 + perStar * publicStarsAbove(w, c))));
}

/**
 * Investors after such companies with the cash for their smallest ticket, by
 * ascending id. Not its shareholders, whose better estimate a bid would give away.
 */
function possibleBidders(w: World, player: Id, c: Company): InvestorProfile[] {
  return matchingInvestors(w, c).filter(({ holderId, ticketMin }) =>
    holderId !== player && (c.shares[holderId] ?? 0) === 0 && balance(w, holderId) >= Math.max(1, ticketMin));
}

/** The shares of the company that the player has and may sell, or could if they were not up for sale. */
const sellable = (w: World, player: Id, c: Company) => (c.shares[player] ?? 0) - (lockedShares(w, c)?.shares ?? 0);

/**
 * The bid of this month for the player's shares of the company, if any. The price
 * comes from what the buyer can tell of the company from where they stand, never
 * from its true value; the size is a ticket of theirs, as for a funding round.
 */
function maybeBid(w: World, player: Id, state: PlayerState, c: Company): void {
  if (!chance(w, monthlyChance(w, c))) return;
  const bidders = possibleBidders(w, player, c);
  if (bidders.length === 0) return;
  const { price: [low, high], days } = w.pack.params.model.bids;
  const { holderId: buyerId, ticketMin, ticketMax } = pick(w, bidders);
  const part = low + rand(w) * (high - low);
  const size = rand(w);
  const going = aiEstimateValue(w, buyerId, c.id) / c.sharesOutstanding;
  const pricePerShare = Math.floor(part * going);
  if (pricePerShare < 1) return;
  const most = Math.min(ticketMax, balance(w, buyerId));
  const ticket = ticketMin + Math.floor(size * (most - ticketMin + 1));
  const shares = Math.min(sellable(w, player, c), Math.floor(ticket / pricePerShare));
  if (shares < 1) return;
  const bid: Bid = {
    id: newId(w), companyId: c.id, buyerId, shares, pricePerShare, openedDay: w.day, expiresDay: w.day + days,
  };
  state.bids[bid.id] = bid;
  const data = { bidId: bid.id, buyerId, shares, pricePerShare };
  addNews(w, { kind: 'bidReceived', companyId: c.id, personId: null, data }, true);
}

/** This month's new bids: one at most for each private company the player holds, by ascending id. */
export function stepBidsMonth(w: World): void {
  const player = playerOf(w);
  if (player === null || player.state.gameOver) return;
  const { id, state } = player;
  const sought = new Set(Object.values(state.bids).map((bid) => bid.companyId));
  for (const companyId of companiesOf(w, id)) {
    const c = companyOf(w, companyId);
    // Whoever knows what is about to be paid for the company would trade without risk.
    if (c.listed || sought.has(c.id) || isDecidingExit(w, c.id) || knowsOfBidFor(w, c.id)) continue;
    maybeBid(w, id, state, c);
  }
}

/** Why a bid no longer stands today, or null if it does. */
function lapseOf(w: World, player: Id, bid: Bid): 'expired' | 'company' | 'withdrawn' | null {
  const c = w.companies[bid.companyId];
  if (c === undefined || c.listed || isDecidingExit(w, c.id)) return 'company';
  if (w.day >= bid.expiresDay) return 'expired';
  if (sellable(w, player, c) === 0 || balance(w, bid.buyerId) < bid.pricePerShare) return 'withdrawn';
  return null;
}

/** Calls off the bids that have run out, or that the buyer or the player can no longer honour. */
export function stepBidsDay(w: World): void {
  const player = playerOf(w);
  if (player === null || player.state.gameOver) return;
  // Keys that are ids are read in ascending order.
  for (const bid of Object.values(player.state.bids)) {
    const reason = lapseOf(w, player.id, bid);
    if (reason !== null) cancelBid(w, bid, reason);
  }
}

/** Sells the buyer that many of the shares they asked for, at their price; says why not otherwise. */
export function acceptBid(w: World, bidId: Id, shares: number): ErrorCode | null {
  const { state } = playerOf(w)!;
  const bid = state.bids[bidId];
  if (bid === undefined) return 'notFound';
  if (!Number.isSafeInteger(shares) || shares < 1 || shares > bid.shares) return 'invalidAmount';
  const c = w.companies[bid.companyId];
  if (c === undefined) return 'notFound';
  if (c.listed || isDecidingExit(w, c.id)) return 'notAllowed';
  if (knowsOfBidFor(w, c.id)) return 'purchaseKnown';
  const block = saleBlock(w, c, shares);
  if (block !== null) return block;
  // The buyer has spent the money since: what they can still pay for stays on offer.
  if (shares * bid.pricePerShare > balance(w, bid.buyerId)) return 'buyerShort';
  delete state.bids[bidId];
  sellPrivate(w, c.id, bid.buyerId, shares, bid.pricePerShare);
  const data = { side: 'sell', shares, pricePerShare: bid.pricePerShare };
  addNews(w, { kind: 'playerTrade', companyId: c.id, personId: null, data }, true);
  // A seat follows the stake at once.
  syncBoard(w, c);
  return null;
}

/** Turns a bid down, leaving no trace; says why not otherwise. */
export function refuseBid(w: World, bidId: Id): ErrorCode | null {
  const { state } = playerOf(w)!;
  if (state.bids[bidId] === undefined) return 'notFound';
  delete state.bids[bidId];
  return null;
}
