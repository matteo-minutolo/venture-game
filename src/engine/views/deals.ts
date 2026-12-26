/** What the player has going on: offers, bids, shares for sale, and every open round. */
import { isTheirs } from '../blocs';
import { booksOf, saleRate } from '../books';
import { isoFromDay } from '../calendar';
import { estimate } from '../knowledge';
import { marksOfBid } from '../marks';
import { sharesForSale } from '../pending';
import type { Bid, Id, PlayerState, World } from '../types';
import { companyOf } from '../util';
import type { BidView, DealsView, RoundView } from '../viewTypes';
import { heldFor, holderOf, listingView, offerView, roundView, stateOf, throughOf } from './common';
import { saleTaxView } from './group';
import { markViews } from './news';

function bidView(w: World, obs: Id, state: PlayerState, b: Bid): BidView {
  const company = companyOf(w, b.companyId);
  const { low, high, exact } = estimate(w, obs, company, 'valuation');
  const part = (total: number) => total / company.sharesOutstanding;
  const perShare = { low: Math.floor(part(low)), high: Math.ceil(part(high)), exact };
  const { pricePerShare: price } = b;
  const holder = b.via ?? obs, books = booksOf(w, holder) ?? state;
  const held = company.shares[holder] ?? 0;
  const holding = heldFor(w, obs, state, company.id, b.via);
  const buyer = holderOf(w, b.buyerId);
  const marks = markViews(w, marksOfBid(w, b.id));
  return {
    id: b.id,
    companyId: b.companyId,
    companyName: company.name,
    buyerId: b.buyerId,
    buyerName: buyer.name,
    buyerKind: buyer.kind,
    ...throughOf(w, b.via),
    shares: b.shares,
    free: Math.max(0, Math.min(b.shares, held - sharesForSale(w, company.id, holder) - (holding.locked?.shares ?? 0))),
    held,
    cost: books.costBasis[company.id] ?? 0,
    lossCarry: books.lossCarry,
    taxRate: b.via === undefined ? w.pack.params.taxRate : saleRate(w, b.via, company.id),
    ...(b.via !== undefined && { saleTax: saleTaxView(w, b.via, company.id) }),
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

/** The same rounds as those holdings of the player's see them that have put money in. */
const throughHoldings = (w: World, obs: Id, rounds: RoundView[]): RoundView[] =>
  (stateOf(w, obs) === null ? [] : rounds.flatMap(({ id, companyId }) => w.holdingIds
    .filter((one) => w.rounds[id]!.commitments[one] !== undefined && isTheirs(w, obs, one)).map((one) => roundView(w, obs, companyOf(w, companyId), one)!)));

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
    mySubscriptions: [...openRounds.filter((r) => r.myCommitment > 0), ...throughHoldings(w, obs, openRounds)],
    myOffers: Object.values(state?.offers ?? {}).map((o) => offerView(w, o)),
    bids: state === null ? [] : Object.values(state.bids)
      .sort((a, b) => a.expiresDay - b.expiresDay || a.id - b.id)
      .map((b) => bidView(w, obs, state, b)),
    myListings: Object.values(state?.listings ?? {}).map((l) => listingView(w, obs, l)),
  };
}
