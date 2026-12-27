/** What the player is waiting for: subscriptions, buy offers, listings and bids received, and how they are called off. */
import { voiceOf } from './blocs';
import { holdingsById } from './holdings';
import { transfer } from './ledger';
import { addNews } from './news';
import { playerOf } from './playerBooks';
import { withdraw, withdrawAll } from './rounds';
import { ESCROW } from './types';
import type { Bid, BuyOffer, Cents, Company, Id, Listing, World } from './types';

/**
 * Why something pending ended: the company is gone or no longer private, or may
 * soon be; the seller said no; the player ran out of money; and, for a bid they
 * received, its days are over, or the buyer no longer has the money or the player the shares;
 * or the player has separated, and part of that money goes to the other, or has a tax to pay on what they inherited; or is not of age, and has to live.
 */
export type CancelReason = 'company' | 'refused' | 'outOfCash' | 'expired' | 'withdrawn' | 'separation' | 'tax' | 'living';

/** The company may already be gone: the entry concerns the player anyway. */
function report(w: World, companyId: Id, data: Record<string, number | string>): void {
  addNews(w, { kind: 'pendingCancelled', companyId, personId: null, data }, true);
}

/** Closes an offer and gives its cash back. */
export function refundOffer(w: World, offer: BuyOffer): void {
  const player = playerOf(w)!;
  // To whoever had put it there.
  transfer(w, ESCROW, offer.via ?? player.id, offer.shares * offer.pricePerShare, 'refund');
  delete player.state.offers[offer.id];
}

export function cancelOffer(w: World, offer: BuyOffer, reason: CancelReason): void {
  refundOffer(w, offer);
  const amount = offer.shares * offer.pricePerShare;
  report(w, offer.companyId, { what: 'offer', reason, amount });
}

/** Shares of the company that the player has put up for sale, or a holding for which they decide: of those of the one, nothing of the other's. */
export function sharesForSale(w: World, companyId: Id, holderId: Id | null = w.playerId): number {
  return Object.values(w.player?.listings ?? {})
    .filter((l) => l.companyId === companyId && (l.via ?? w.playerId) === holderId)
    .reduce((sum, l) => sum + l.shares, 0);
}

export function cancelListing(w: World, listing: Listing, reason: CancelReason): void {
  delete playerOf(w)!.state.listings[listing.id];
  report(w, listing.companyId, { what: 'listing', reason, shares: listing.shares });
}

/** Withdraws the latest listings, of the player or of a holding for which they decide, of shares that have had to be sold and are no longer there. */
export function trimListings(w: World, { id, shares }: Pick<Company, 'id' | 'shares'>, holderId: Id | null = w.playerId): void {
  for (const listing of Object.values(w.player?.listings ?? {}).reverse()) {
    if (sharesForSale(w, id, holderId) <= (shares[holderId ?? 0] ?? 0)) return;
    if (listing.companyId === id && (listing.via ?? w.playerId) === holderId) cancelListing(w, listing, 'outOfCash');
  }
}

/** Calls off a bid the player has received; nothing was set aside for it. */
export function cancelBid(w: World, bid: Bid, reason: CancelReason): void {
  delete playerOf(w)!.state.bids[bid.id];
  report(w, bid.companyId, { what: 'bid', reason, shares: bid.shares });
}

/** Withdraws the player, or a holding of theirs, from a round; does nothing if they have not subscribed to it. */
export function cancelSubscription(w: World, roundId: Id, reason: CancelReason, holderId: Id = playerOf(w)!.id): void {
  const round = w.rounds[roundId]!;
  const amount = round.commitments[holderId];
  if (round.status !== 'open' || amount === undefined) return;
  withdraw(w, roundId, holderId);
  report(w, round.companyId, { what: 'subscription', reason, amount });
}

/** The money of somebody that waits elsewhere and can be taken back today, one thing at a time: what who is played offers for shares, then what is promised to rounds. What a holding of theirs has offered is its own. */
function promised(w: World, id: Id, reason: CancelReason): { amount: Cents; takeBack: () => void }[] {
  const isPlayer = id === w.playerId;
  const offers = !isPlayer ? [] : Object.values(w.player!.offers).filter(({ via }) => via === undefined)
    .map((offer) => ({ amount: offer.shares * offer.pricePerShare, takeBack: () => cancelOffer(w, offer, reason) }));
  const rounds = w.roundIds.flatMap((roundId) => {
    const { status, commitments } = w.rounds[roundId]!;
    const amount = commitments[id];
    return status !== 'open' || amount === undefined ? [] : [{ amount, takeBack: () => (isPlayer ? cancelSubscription(w, roundId, reason) : withdraw(w, roundId, id)) }];
  });
  return [...offers, ...rounds];
}
/** How much all of it is. */
export const promisedBy = (w: World, id: Id): Cents => promised(w, id, 'tax').reduce((sum, { amount }) => sum + amount, 0);
/** As many of them as it takes to make up `missing`, or all. */
export function toTakeBack(w: World, id: Id, missing: Cents, reason: CancelReason): ReturnType<typeof promised> {
  let left = missing;
  return left <= 0 ? [] : promised(w, id, reason).filter(({ amount }) => {
    if (left <= 0) return false;
    left -= amount;
    return true;
  });
}

/** Closes all that a holding which is about to end has open with others: offers with its cash, its shares for sale, bids for them, money in rounds, and a price named in another holding (R204). */
export function cancelPendingOf(w: World, holdingId: Id): void {
  const { offers = {}, listings = {}, bids = {} } = w.player ?? {};
  for (const offer of Object.values(offers)) if (offer.via === holdingId) cancelOffer(w, offer, 'company');
  for (const bid of Object.values(bids)) if (bid.via === holdingId) cancelBid(w, bid, 'company');
  for (const listing of Object.values(listings)) if (listing.via === holdingId) cancelListing(w, listing, 'company');
  withdrawAll(w, holdingId);
  for (const { holding } of holdingsById(w)) if (holding.buyout?.byId === holdingId || holding.buyout?.toId === holdingId) holding.buyout = null;
}

/**
 * Closes everything the player has pending on a company that ends, changes hands
 * or is listed, or whose shareholders are asked to decide on it. To be called while the company is still there, before its rounds
 * are voided.
 */
export function cancelPendingOn(w: World, companyId: Id): void {
  const player = playerOf(w);
  if (player === null) return;
  const { offers, listings, bids } = player.state;
  for (const offer of Object.values(offers)) {
    if (offer.companyId === companyId) cancelOffer(w, offer, 'company');
  }
  for (const bid of Object.values(bids)) {
    if (bid.companyId === companyId) cancelBid(w, bid, 'company');
  }
  const roundId = w.companies[companyId]?.lastRoundId ?? null;
  if (roundId !== null) {
    cancelSubscription(w, roundId, 'company');
    // The same for what their holdings have put in: they decide by what they know.
    for (const { id } of holdingsById(w)) if (voiceOf(w, id) === player.id) cancelSubscription(w, roundId, 'company', id);
  }
  for (const listing of Object.values(listings)) {
    if (listing.companyId === companyId) cancelListing(w, listing, 'company');
  }
}
