/**
 * A player who waits by the gates between the stages of a company: past some
 * revenue and age the market gives a young company a higher least value, all at
 * once. They buy one share of whatever may be close, to see its exact accounts,
 * then as much as they can of those about to pass, and sell once they have. They
 * know the gates and the least values by heart, as whoever has played long would.
 */
import {
  applyCommand, companiesView, companyView, dealsView, headerView, isoFromDay, portfolioView,
} from '../../src/engine';
import type { Cents, CompanyView, Estimate, Id, Stage, World } from '../../src/engine';

/** The next stage, the revenue and age it takes, and the least value of the business before and after. */
const GATES: Partial<Record<Stage, { revenue: Cents; months: number; before: Cents; after: Cents }>> = {
  seed: { revenue: 300_000_00, months: 18, before: 1_000_000_00, after: 1_200_000_00 },
  early: { revenue: 2_000_000_00, months: 36, before: 1_200_000_00, after: 2_000_000_00 },
};
/** Cash always kept, and the least worth an offer. */
const KEPT: Cents = 20_000_00, LEAST: Cents = 5_000_00;
/** Most of net worth put in one company. */
const PART = 0.15;
/** Rises in value too small for the price of buying and selling are left alone. */
const LEAST_RISE = 1.15;
/** First and highest offer for a share, relative to their estimate, and the rise at each try. */
const OFFER = { first: 1.05, rise: 0.06, last: 1.35 };
/** First and lowest price asked, relative to their estimate, and what is left of it each week. */
const ASK = { first: 0.95, last: 0.7, weekly: 0.98 };
/** Months after which they sell even if the company has not passed. */
const PATIENCE = 18;

const middle = ({ low, high }: Estimate) => Math.sqrt(Math.max(0, low) * Math.max(0, high));
const monthsSince = (iso: string, today: string) =>
  12 * (Number(today.slice(0, 4)) - Number(iso.slice(0, 4))) + Number(today.slice(5, 7)) - Number(iso.slice(5, 7));

/** How much more the business would be worth past the gate, or 1 if it is not about to pass. */
function riseAhead(view: CompanyView, today: string, near: number): number {
  const row = view.row!;
  const gate = GATES[row.stage];
  if (gate === undefined || view.cash === null) return 1;
  if (middle(row.revenueY) < near * gate.revenue || monthsSince(row.foundedIso, today) < gate.months - 4) return 1;
  const business = Math.max(1, middle(row.valuation) - middle(view.cash));
  return Math.min(gate.after, business * (gate.after / gate.before)) > business
    ? Math.min(gate.after / business, gate.after / gate.before)
    : 1;
}

export const gateWaiter = (onPassed: () => void = () => {}) => (): (w: World, me: Id, week: number) => void => {
  const tries: Record<Id, number> = {};
  /** The stage in which a company was bought into, and since when. */
  const since: Record<Id, { stage: Stage; week: number }> = {};
  const selling: Record<Id, number> = {};
  return (w, me, week) => {
    const today = isoFromDay(w.day);
    const deals = dealsView(w, me);
    for (const { id } of deals.myListings) applyCommand(w, { c: 'cancelListing', listingId: id });
    const holdings = portfolioView(w, me);
    for (const { companyId, stage, listed, shares, value } of holdings) {
      const start = (since[companyId] ??= { stage, week });
      if (selling[companyId] === undefined && (stage !== start.stage || week - start.week > 4 * PATIENCE)) {
        selling[companyId] = week;
        if (stage !== start.stage && shares > 1) onPassed();
      }
      if (selling[companyId] === undefined) continue;
      if (listed) {
        const today = companyView(w, me, companyId).position?.sellableToday ?? 0;
        if (today > 0) applyCommand(w, { c: 'tradeListed', companyId, side: 'sell', shares: today });
        continue;
      }
      const bid = deals.bids.find((b) => b.companyId === companyId);
      if (bid && applyCommand(w, { c: 'acceptBid', bidId: bid.id, shares: Math.min(bid.shares, shares) }).ok) continue;
      const ask = Math.max(ASK.last, ASK.first * ASK.weekly ** (week - selling[companyId]));
      const pricePerShare = Math.max(1, Math.floor((ask * middle(value)) / shares));
      applyCommand(w, { c: 'listForSale', companyId, shares, pricePerShare });
    }

    const held = new Set(holdings.map((h) => h.companyId));
    const busy = new Set(deals.myOffers.map((o) => o.companyId));
    const offer = (view: CompanyView, id: Id, budget: Cents, most: number) => {
      const { position, sharesOutstanding, row } = view;
      const sellers = position?.sellers ?? [];
      if (sellers.length === 0 || busy.has(id)) return;
      const n = (tries[id] = (tries[id] ?? -1) + 1);
      const seller = sellers[n % sellers.length]!;
      const part = Math.min(OFFER.last, OFFER.first + OFFER.rise * Math.floor(n / sellers.length));
      const pricePerShare = Math.max(1, Math.ceil((part * middle(row!.valuation)) / sharesOutstanding));
      const shares = Math.min(most, seller.shares, Math.floor(budget / pricePerShare));
      if (shares > 0) applyCommand(w, { c: 'offerBuyPrivate', companyId: id, sellerId: seller.holderId, shares, pricePerShare });
    };
    const { rows } = companiesView(
      w, me, { listed: false, stages: ['seed', 'early'] }, { by: 'revenueY', dir: 'desc' }, 0, Infinity,
    );
    for (const { id } of rows) {
      const { cash, netWorth } = headerView(w, me);
      const budget = Math.min(cash - KEPT, PART * middle(netWorth));
      if (budget < LEAST) return;
      if (selling[id] !== undefined || tries[id]! > 40) continue;
      const view = companyView(w, me, id);
      if (!held.has(id)) {
        // From outside the revenue may be off by nearly a third.
        if (riseAhead(view, today, 0.7) >= LEAST_RISE) offer(view, id, budget, 1);
        continue;
      }
      if (riseAhead(view, today, 0.85) < LEAST_RISE) continue;
      const mine = holdings.find((h) => h.companyId === id)!;
      const left = budget - middle(mine.value);
      if (left < LEAST) continue;
      const round = deals.openRounds.find((r) => r.companyId === id);
      if (round !== undefined && round.myCommitment === 0 && round.pricePerShare * view.sharesOutstanding < 1.05 * middle(view.row!.valuation)) {
        applyCommand(w, { c: 'subscribeRound', roundId: round.id, amount: Math.min(round.targetAmount, Math.floor(left)) });
      } else offer(view, id, left, Infinity);
    }
  };
};
