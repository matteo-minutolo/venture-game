/**
 * A player who follows the news: whenever a company is said to have doubled its
 * revenue, buys into it, trusting the public stars alone for the rest.
 */
import {
  applyCommand, companyView, dealsView, headerView, newsView, portfolioView,
} from '../../src/engine';
import type { Cents, CompanyView, Estimate, Id, World } from '../../src/engine';
import { ceoStars } from './ceoStars';

/** Cash always kept, and the least worth an offer. */
const KEPT: Cents = 20_000_00, LEAST: Cents = 5_000_00;
/** Most of net worth put in one company at a time. */
const PART = 0.06;
/** What they offer a shareholder, relative to their estimate, first and after each refusal. */
const OFFERS = [1.15, 1.3, 1.45];
/** Middle stars, of the company and of its CEO on average, below which the news does not tempt them. */
const LEAST_STARS = 3;
/** News read each week: more than there can be. */
const READ = 50;

const middle = ({ low, high }: Estimate) => (low + high) / 2;
const starsOf = (view: CompanyView) =>
  [view.qualityStars, ceoStars(view)].reduce((sum, s) => sum + (s == null ? 3 : (s.low + s.high) / 2), 0) / 2;

/**
 * Every week reads the news. A private company that has doubled, with fair stars,
 * is bought into at once: through its open round if the price is not above their
 * estimate, or else with offers to its shareholders, up to three. Holds until
 * somebody buys the company; once it is listed, sells when it is mature or in decline.
 */
export function doublings(): (w: World, me: Id) => void {
  const wanted = new Set<Id>();
  const read = new Set<Id>();
  const asked: Record<Id, number> = {};
  return (w, me) => {
    for (const { id, companyId } of newsView(w, me, 0, READ, false, ['doubled']).rows) {
      if (companyId !== null && !read.has(id)) wanted.add(companyId);
      read.add(id);
    }
    const holdings = portfolioView(w, me);
    for (const { companyId, listed, stage } of holdings) {
      wanted.delete(companyId);
      if (!listed || (stage !== 'mature' && stage !== 'decline')) continue;
      const shares = companyView(w, me, companyId).position?.sellableToday ?? 0;
      if (shares > 0) applyCommand(w, { c: 'tradeListed', companyId, side: 'sell', shares });
    }
    const offered = new Set(dealsView(w, me).myOffers.map((o) => o.companyId));
    for (const id of wanted) {
      // Wanted for years for want of money, it may have ended and been forgotten by the world.
      if (w.companies[id] === undefined) {
        wanted.delete(id);
        continue;
      }
      const ticket = Math.min(headerView(w, me).cash - KEPT, PART * middle(headerView(w, me).netWorth));
      if (ticket < LEAST) return;
      if (offered.has(id)) continue;
      const view = companyView(w, me, id);
      const { row, openRound, position, sharesOutstanding } = view;
      if (row === null || row.listed || starsOf(view) < LEAST_STARS) {
        wanted.delete(id);
        continue;
      }
      const value = middle(row.valuation);
      if (openRound !== null && openRound.pricePerShare * sharesOutstanding <= value) {
        const amount = Math.floor(Math.min(openRound.targetAmount, Math.max(openRound.minTicket, ticket)));
        if (openRound.myCommitment === 0) applyCommand(w, { c: 'subscribeRound', roundId: openRound.id, amount });
        continue;
      }
      const n = asked[id] ?? 0;
      const seller = position?.sellers[n % Math.max(1, position.sellers.length)];
      if (seller === undefined || n >= OFFERS.length) {
        wanted.delete(id);
        continue;
      }
      asked[id] = n + 1;
      const pricePerShare = Math.max(1, Math.ceil((OFFERS[n]! * value) / sharesOutstanding));
      const shares = Math.min(seller.shares, Math.floor(ticket / pricePerShare));
      if (shares > 0) {
        applyCommand(w, { c: 'offerBuyPrivate', companyId: id, sellerId: seller.holderId, shares, pricePerShare });
      }
    }
  };
}
