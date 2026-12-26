/** What the player has going on: offers, bids, shares for sale, and every open round. */
import { isoFromDay } from '../calendar';
import { estimate } from '../knowledge';
import { marksOfBid } from '../marks';
import { sharesForSale } from '../pending';
import type { Bid, Id, PlayerState, World } from '../types';
import { companyOf } from '../util';
import type { BidView, DealsView } from '../viewTypes';
import { heldFor, holderOf, listingView, offerView, roundView, stateOf } from './common';
import { markViews } from './news';

function bidView(w: World, obs: Id, state: PlayerState, b: Bid): BidView {
  const company = companyOf(w, b.companyId);
  const { low, high, exact } = estimate(w, obs, company, 'valuation');
  const part = (total: number) => total / company.sharesOutstanding;
  const perShare = { low: Math.floor(part(low)), high: Math.ceil(part(high)), exact };
  const { pricePerShare: price } = b;
  const held = company.shares[obs] ?? 0;
  const holding = heldFor(w, obs, state, company.id);
  const buyer = holderOf(w, b.buyerId);
  const marks = markViews(w, marksOfBid(w, b.id));
  return {
    id: b.id,
    companyId: b.companyId,
    companyName: company.name,
    buyerId: b.buyerId,
    buyerName: buyer.name,
    buyerKind: buyer.kind,
    shares: b.shares,
    free: Math.max(0, Math.min(b.shares, held - sharesForSale(w, company.id) - (holding.locked?.shares ?? 0))),
    held,
    cost: state.costBasis[company.id] ?? 0,
    lossCarry: state.lossCarry,
    ...holding,
    sharesOutstanding: company.sharesOutstanding,
    pricePerShare: price,
    estimate: perShare,
    verdict: price < perShare.low ? 'below' : price > perShare.high ? 'above' : 'within',
    expiresIso: isoFromDay(b.expiresDay),
    daysLeft: Math.max(0, b.expiresDay - w.day),
    ...(marks.length > 0 && { marks }),
  };
}

/** Every open round, and what the player has going on. */
export function dealsView(w: World, obs: Id): DealsView {
  const state = stateOf(w, obs);
  const openRounds = w.roundIds
    .map((id) => w.rounds[id]!)
    .filter((r) => r.status === 'open')
    .sort((a, b) => a.closesDay - b.closesDay || a.id - b.id)
    .map((r) => roundView(w, obs, companyOf(w, r.companyId))!);
  return {
    openRounds,
    mySubscriptions: openRounds.filter((r) => r.myCommitment > 0),
    myOffers: Object.values(state?.offers ?? {}).map((o) => offerView(w, o)),
    bids: state === null ? [] : Object.values(state.bids)
      .sort((a, b) => a.expiresDay - b.expiresDay || a.id - b.id)
      .map((b) => bidView(w, obs, state, b)),
    myListings: Object.values(state?.listings ?? {}).map((l) => listingView(w, obs, l)),
  };
}
