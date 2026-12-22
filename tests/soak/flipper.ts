/**
 * A player who tries to live off resale: buys one share of every company that is
 * raising to see its accounts, joins the rounds that look cheap for its stars in
 * their last two days, lists what they got well above their own estimate, a little
 * cheaper every week, and sells to every investor who comes with a bid, or only to
 * those who bid more than the shares look worth. They know only what the views tell.
 */
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import {
  addPlayer, advanceDay, applyCommand, checkInvariants, companyView, createWorld, dealsView,
  headerView, loadDataPack, portfolioView,
} from '../../src/engine';
import type { Cents, Estimate, Id, PortfolioRow, World } from '../../src/engine';

export interface Tactics {
  /** Whether to list shares at all; if not, this is the same investor without resale. */
  resell: boolean;
  /** Joins a round priced below this part of their own estimate. */
  cheap: number;
  /** Most of the cash put in one round. */
  part: number;
  /** First price asked, relative to their own estimate, and what is left of it each week. */
  ask: number;
  weekly: number;
  /** Largest lot put up for sale, at the price asked. */
  lot: Cents;
  /** Which bids to take: all of them, those above their own estimate of the price, or none. */
  bids: 'all' | 'dear' | 'none';
}

export const TACTICS: Tactics = {
  resell: true, cheap: 0.92, part: 0.25, ask: 1.26, weekly: 0.97, lot: Infinity, bids: 'all',
};

const middle = ({ low, high }: Estimate) => Math.sqrt(Math.max(0, low) * Math.max(0, high));

/**
 * What a share goes for in their eyes: their own estimate, dearer or cheaper by the
 * public stars, as whoever compares many rounds with their stars learns to expect.
 */
function perShare(w: World, me: Id, row: PortfolioRow): number {
  const { qualityStars, ceo } = companyView(w, me, row.companyId);
  const above = (stars: { low: number; high: number } | undefined | null) =>
    stars == null ? 0 : (stars.low + stars.high) / 2 - 3;
  const reputation = 1 + 0.6 * above(qualityStars) + 0.5 * above(ceo?.stars);
  return (middle(row.value) / row.shares) * Math.min(3.5, Math.max(0.35, reputation));
}

/**
 * Net worth after `years`, starting with the medium means, and how many lots were
 * sold. The medium salary covers the living costs, so any change is due to trading.
 */
export function playFlipper(
  seed: number,
  years: number,
  tactics: Tactics,
  adjust: (w: World) => void = () => {},
): { worth: Cents; sold: number; rounds: number; bids: number } {
  const w = createWorld(loadDataPack(rawFittizioIt), { seed, scale: 0.3 });
  adjust(w);
  const me = addPlayer(w, {
    firstName: 'Furio', lastName: 'Lesto', sex: 'm', age: 30, start: 'medium',
  });
  /** Sellers already asked for a share, by round. */
  const asked: Record<Id, number> = {};
  /** Weeks each company has been up for sale. */
  const weeks: Record<Id, number> = {};
  let rounds = 0;
  let bids = 0;

  for (let day = 0; day < years * 365; day++) {
    advanceDay(w);
    const deals = dealsView(w, me);
    const { openRounds, myOffers } = deals;
    let { myListings } = deals;
    const mine = new Map(portfolioView(w, me).map((row) => [row.companyId, row]));

    for (const bid of tactics.resell && tactics.bids !== 'none' ? deals.bids : []) {
      const row = mine.get(bid.companyId)!;
      if (tactics.bids === 'dear' && bid.pricePerShare <= perShare(w, me, row)) continue;
      // What is up for sale cannot go to the bidder: the listings of the company are withdrawn first.
      const listed = myListings.filter((l) => l.companyId === bid.companyId);
      for (const { id } of listed) applyCommand(w, { c: 'cancelListing', listingId: id });
      myListings = myListings.filter((l) => !listed.includes(l));
      // One share stays, as below.
      const shares = Math.min(bid.shares, row.shares - 1);
      if (shares > 0 && applyCommand(w, { c: 'acceptBid', bidId: bid.id, shares }).ok) {
        bids += 1;
        const left = (row.shares - shares) / row.shares;
        const value = { ...row.value, low: row.value.low * left, high: row.value.high * left };
        mine.set(bid.companyId, { ...row, shares: row.shares - shares, value });
      }
    }

    for (const r of openRounds) {
      const row = mine.get(r.companyId);
      if (row === undefined) {
        if (myOffers.some((o) => o.companyId === r.companyId)) continue;
        const sellers = companyView(w, me, r.companyId).holders
          .filter(({ kind }) => kind === 'person' || kind === 'fund');
        const n = (asked[r.id] = (asked[r.id] ?? -1) + 1);
        const sellerId = sellers[n % Math.max(1, sellers.length)]?.holderId;
        if (sellerId === undefined) continue;
        const pricePerShare = Math.ceil(r.pricePerShare * 1.5);
        applyCommand(w, {
          c: 'offerBuyPrivate', companyId: r.companyId, sellerId, shares: 1, pricePerShare,
        });
      } else if (r.daysLeft <= 2 && r.myCommitment === 0 && r.pricePerShare < tactics.cheap * perShare(w, me, row)) {
        const { cash } = headerView(w, me);
        const amount = Math.min(r.targetAmount, Math.floor(cash * tactics.part));
        if (applyCommand(w, { c: 'subscribeRound', roundId: r.id, amount }).ok) rounds += 1;
      }
    }

    if (!tactics.resell || day % 7 !== 0) continue;
    for (const { id } of myListings) applyCommand(w, { c: 'cancelListing', listingId: id });
    for (const row of mine.values()) {
      // One share stays, to go on seeing the company from within.
      let left = row.listed ? 0 : row.shares - 1;
      if (left <= 0) {
        delete weeks[row.companyId];
        continue;
      }
      const n = (weeks[row.companyId] = (weeks[row.companyId] ?? -1) + 1);
      const ask = tactics.ask * tactics.weekly ** n;
      const pricePerShare = Math.max(1, Math.floor(perShare(w, me, row) * ask));
      while (left > 0) {
        const shares = Math.min(left, Math.max(1, Math.floor(tactics.lot / pricePerShare)));
        applyCommand(w, { c: 'listForSale', companyId: row.companyId, shares, pricePerShare });
        left -= shares;
      }
    }
  }
  const problems = checkInvariants(w);
  if (problems.length > 0) throw new Error(problems.join('\n'));
  const worth = portfolioView(w, me).reduce(
    (sum, row) => sum + middle(row.value), headerView(w, me).cash,
  );
  const sold = w.news.filter((n) => n.kind === 'playerTrade' && n.data.side === 'sell').length;
  return { worth: Math.round(worth), sold, rounds, bids };
}
