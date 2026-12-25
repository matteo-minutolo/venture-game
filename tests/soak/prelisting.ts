/**
 * A player who looks for private companies on their way to a listing and
 * despised by everybody, to resell their shares on the market. They would profit
 * if a poor name made shares cheap until the very day of the listing.
 */
import {
  applyCommand, companiesView, companyView, dealsView, headerView, portfolioView,
} from '../../src/engine';
import type { Cents, Estimate, Id, World } from '../../src/engine';
import { ceoStars } from './ceoStars';

/** Yearly revenue from which a company may be on its way to a listing, which takes 30 million. */
const LEAST_REVENUE: Cents = 3_000_000_00;
/** Cash always kept, and the least worth an offer. */
const KEPT: Cents = 20_000_00, LEAST: Cents = 5_000_00;
/** Most of net worth put in one company. */
const PART = 0.08;
/** What they offer for a share, relative to their estimate: more after every refusal. */
const FIRST_OFFER = 0.5, RAISE = 1.25, LAST_OFFER = 1.4;

const middle = ({ low, high }: Estimate) => Math.sqrt(Math.max(0, low) * Math.max(0, high));

/**
 * Every four weeks, among the private companies past the first growth, largest
 * first, offers a shareholder something for those with enough revenue and public stars at least 0.4 below average between the two; sells all it can as
 * soon as they are listed.
 */
export function prelisting(): (w: World, me: Id, week: number) => void {
  const asked: Record<Id, number> = {};
  return (w, me, week) => {
    const holdings = portfolioView(w, me);
    for (const { companyId, listed } of holdings) {
      const shares = listed ? companyView(w, me, companyId).position?.sellableToday ?? 0 : 0;
      if (shares > 0) applyCommand(w, { c: 'tradeListed', companyId, side: 'sell', shares });
    }
    if (week % 4 !== 0) return;
    const busy = new Set([...holdings, ...dealsView(w, me).myOffers].map((x) => x.companyId));
    const { netWorth } = headerView(w, me);
    const { rows } = companiesView(
      w, me, { listed: false, stages: ['growth', 'mature'] }, { by: 'revenueY', dir: 'desc' }, 0, Infinity,
    );
    for (const { id, revenueY, valuation } of rows) {
      const ticket = Math.min(headerView(w, me).cash - KEPT, PART * middle(netWorth));
      if (ticket < LEAST) return;
      if (busy.has(id) || middle(revenueY) < LEAST_REVENUE) continue;
      const view = companyView(w, me, id);
      const { qualityStars, position, sharesOutstanding } = view;
      const above = [qualityStars, ceoStars(view)]
        .reduce((sum, stars) => sum + (stars == null ? 0 : (stars.low + stars.high) / 2 - 3), 0);
      const sellers = position?.sellers ?? [];
      if (above > -0.8 || sellers.length === 0) continue;
      const n = (asked[id] = (asked[id] ?? -1) + 1);
      const seller = sellers[n % sellers.length]!;
      const offer = Math.min(LAST_OFFER, FIRST_OFFER * RAISE ** n);
      const pricePerShare = Math.max(1, Math.ceil((offer * middle(valuation)) / sharesOutstanding));
      const shares = Math.min(seller.shares, Math.floor(ticket / pricePerShare));
      if (shares <= 0) continue;
      applyCommand(w, {
        c: 'offerBuyPrivate', companyId: id, sellerId: seller.holderId, shares, pricePerShare,
      });
    }
  };
}
