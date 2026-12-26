/**
 * Bids nobody asked for: now and then an investor who looks for such companies
 * offers to buy some of the player's shares of a private one, for less than they
 * think such shares go for. The player says yes, to all or part of it, or no, or
 * lets it lapse. Without a player holding private shares nothing here draws a number.
 */
import { knowsOfBidFor, syncBoard } from './board';
import { ymd } from './calendar';
import { companiesOf } from './captable';
import { buyersOfIdea } from './founding';
import { isDecidingExit } from './governance';
import { isByIdea } from './ideaWorth';
import type { Asker } from './ideaWorth';
import { aiEstimateValue, matchingInvestors } from './investors';
import { starsAbove } from './knowledge';
import { balance, newId } from './ledger';
import { addNews } from './news';
import { cancelBid } from './pending';
import { buyersPart, dealsOf, lockedShares, playerOf, saleBlock, sellPrivate } from './playerBooks';
import { chance, hash01, pick, rand } from './rng';
import { addSways, swayOf } from './sways';
import { leverOf } from './traits';
import { WORLD } from './types';
import type { Bid, Cents, Company, ErrorCode, Id, InvestorProfile, PlayerState, World } from './types';
import { companyOf } from './util';

/** The least part of the price that is worth telling, if it comes from what the buyer thinks of the player. */
const WORTH_TELLING = 0.02;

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
  // Fewer come to who takes their time, more to who is quick to sell.
  if (!chance(w, monthlyChance(w, c) * (1 - leverOf(w, player, 'patience', c.id, true)))) return;
  const bidders = possibleBidders(w, player, c);
  if (bidders.length === 0) return;
  const { price: [low, high] } = w.pack.params.model.bids;
  const { holderId: buyerId, ticketMin, ticketMax } = pick(w, bidders);
  // Whoever deals better gets a part of the band for themself; nobody pays more than they think the shares go for.
  const dealt = dealsOf(w, player, c.id) - leverOf(w, buyerId, 'bargain', c.id, true);
  const usual = Math.min(1, low + (rand(w) + dealt) * (high - low));
  const part = () => buyersPart(w, player, buyerId, usual);
  const size = rand(w);
  const going = aiEstimateValue(w, buyerId, c.id) / c.sharesOutstanding;
  const pricePerShare = Math.floor(part() * going);
  if (pricePerShare < 1) return;
  const most = Math.min(ticketMax, balance(w, buyerId));
  const ticket = ticketMin + Math.floor(size * (most - ticketMin + 1));
  const shares = Math.min(sellable(w, player, c), Math.floor(ticket / pricePerShare));
  putBid(w, state, c, buyerId, shares, pricePerShare);
  if (shares >= 1) addSways(w, 'bidReceived', c.id, swayOf(w, 'price', buyerId, part, WORTH_TELLING));
}

/** Tells the player of a bid, if it is for any shares. */
function putBid(w: World, state: PlayerState, c: Company, buyerId: Id, shares: number, pricePerShare: Cents): void {
  if (shares < 1) return;
  const { days } = w.pack.params.model.bids;
  const bid: Bid = {
    id: newId(w), companyId: c.id, buyerId, shares, pricePerShare, openedDay: w.day, expiresDay: w.day + days,
  };
  state.bids[bid.id] = bid;
  const data = { bidId: bid.id, buyerId, shares, pricePerShare };
  addNews(w, { kind: 'bidReceived', companyId: c.id, personId: null, data }, true);
}

/** Keeps the draw of the month in which each investor asks for shares of what the player has founded apart from the others with `hash01`. */
const MONTH_DRAW = 35;

/** What the buyer would pay today for shares of a company valued for its idea, if they are still among those who ask for them. */
const askerOf = (w: World, c: Company, buyerId: Id): Asker | undefined =>
  buyersOfIdea(w, c, w.pack.params.model.bids.price[0]).find(({ holderId }) => holderId === buyerId);

/** The bid of this month for shares of a company valued for its idea: each of those who ask this year (`askersOf`) comes in a month of theirs, for all they would put in. */
function maybeBidForIdea(w: World, player: Id, state: PlayerState, c: Company): void {
  const { y, m } = ymd(w.day);
  const asker = buyersOfIdea(w, c, w.pack.params.model.bids.price[0])
    .find(({ holderId }) => Math.floor(12 * hash01(w.seed, MONTH_DRAW, y, holderId)) === m - 1);
  if (asker === undefined) return;
  const pricePerShare = Math.floor(asker.value / c.sharesOutstanding);
  if (pricePerShare >= 1) putBid(w, state, c, asker.holderId, Math.min(sellable(w, player, c), Math.floor(asker.amountMost / pricePerShare)), pricePerShare);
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
    if (isByIdea(w, c)) maybeBidForIdea(w, id, state, c);
    else maybeBid(w, id, state, c);
  }
}

/** Why a bid no longer stands today, or null if it does. */
function lapseOf(w: World, player: Id, bid: Bid): 'expired' | 'company' | 'withdrawn' | null {
  const c = w.companies[bid.companyId];
  if (c === undefined || c.listed || isDecidingExit(w, c.id)) return 'company';
  if (w.day >= bid.expiresDay) return 'expired';
  // Whoever has bought into another of the player's since, or has come into their hands, asks no more.
  if (isByIdea(w, c) && askerOf(w, c, bid.buyerId) === undefined) return 'withdrawn';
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
  if (isByIdea(w, c) && shares * bid.pricePerShare > (askerOf(w, c, bid.buyerId)?.amountMost ?? 0)) return 'buyerShort';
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
