/**
 * A player who lives off what they can make happen: buys enough of a private
 * company to put a motion on its agenda, votes for it, and sells once it has
 * passed. Uses the views and the commands alone, as everyone in this folder.
 */
import {
  applyCommand, characterView, companiesView, companyView, dealsView, decisionsView, headerView, portfolioView,
} from '../../src/engine';
import type { Cents, CompanyRow, CompanyView, Estimate, Id, World } from '../../src/engine';

/** What they get the shareholders to vote on. */
export type EventKind = 'replaceCeo' | 'dividend' | 'seekSale' | 'liquidation';

export interface Raid {
  kinds: EventKind[];
  /** Days between the event and the first attempt to sell. */
  patience: number;
  /** Told each time what they wanted has been voted. */
  onDone?: (kind: EventKind) => void;
}

/** Years of living costs always kept in cash, so that nothing is ever sold in a hurry, and the least worth starting something new. */
const KEPT_YEARS = 5, LEAST: Cents = 20_000_00;
/** Companies being bought, or waiting for the vote, at any time. */
const AT_ONCE = 6;
/** Rounds of offers after which they give up buying more. */
const TRIES = 12;
/** What they offer for a share relative to their estimate, first and at most, and the rise at each try. */
const OFFER = { first: 1.1, last: 1.4, rise: 0.06 };
/** First and last price asked when selling, relative to their estimate, and what is left of it each week. */
const ASK = { first: 0.95, last: 0.7, weekly: 0.98 };
/** Largest lot put up for sale, and lots of one company at a time. */
const LOT: Cents = 25_000_00, LOTS = 12;
/** What a founder keeps in any case. */
const FOUNDER_KEEPS = 0.1;
/** Days in which a company up for sale is still sought. */
const SOUGHT_DAYS = 365;
/** Days they wait for a vote to pass before selling all the same. */
const VOTE_DAYS = 200;

/** The part of the company they want: enough to propose, or to decide alone. */
const GOAL: Record<EventKind, number> = { replaceCeo: 0.15, dividend: 0.11, seekSale: 0.7, liquidation: 0.7 };
/** Largest part of net worth, at the highest price, put in one company: more where it must be bought nearly whole. */
const PART: Record<EventKind, number> = { replaceCeo: 0.3, dividend: 0.7, seekSale: 0.6, liquidation: 0.8 };

const middle = ({ low, high }: Estimate) => Math.sqrt(Math.max(0, low) * Math.max(0, high));
const center = (s: { low: number; high: number }) => (s.low + s.high) / 2;

/** Whether the event would be worth causing in that company, by what an outsider sees. */
function suits(kind: EventKind, row: CompanyRow, view: CompanyView): boolean {
  const { ceo, qualityStars, cash, profitY } = view;
  const value = middle(row.valuation);
  switch (kind) {
    // A poor name that is mostly the fault of whoever leads it.
    case 'replaceCeo':
      return ceo !== null && qualityStars !== null && center(ceo.stars) <= 2 && center(qualityStars) >= 2.5;
    // Money that could come out, large for the price.
    case 'dividend':
      return profitY !== null && cash !== null && profitY.low > 0.03 * value && cash.low > 0.05 * value;
    case 'liquidation':
      return cash !== null && middle(cash) > 0.9 * value;
    // A company that others would pay more for.
    case 'seekSale':
      return qualityStars !== null && center(qualityStars) >= 3.5;
  }
}

interface Plan {
  kind: EventKind;
  since: number;
  tries: number;
  /** When what they wanted was voted. */
  doneDay: number | null;
  /** Weeks spent selling. */
  selling: number;
}

/**
 * Every week: takes any bid for a company they are done with; votes for whatever
 * brings money or change, never to put money in; proposes the event where the stake
 * is enough; sells, a little cheaper every week, once it has happened and `patience`
 * is over, or if it never happens; then buys, going on with what is begun, among
 * the companies for which one of the events would be worth causing.
 */
export const eventRaider = ({ kinds, patience, onDone = () => {} }: Raid) => () => {
  const plans: Record<Id, Plan> = {};
  return (w: World, me: Id): void => {
    const { livingM, salaryM, lifestyle } = characterView(w, me)!;
    if (lifestyle !== 0) applyCommand(w, { c: 'setLifestyle', level: 0 });
    const { day } = headerView(w, me);
    const { open, recent } = decisionsView(w, me);
    for (const m of open) {
      if (m.myVote !== null) continue;
      applyCommand(w, { c: 'castVote', motionId: m.id, vote: m.kind === 'capitalIncrease' ? 'no' : 'yes' });
    }
    for (const m of recent) {
      const plan = plans[m.companyId];
      if (plan?.doneDay !== null || m.kind !== plan.kind || m.status !== 'passed') continue;
      plan.doneDay = day;
      onDone(plan.kind);
    }
    const isSelling = (id: Id) => {
      const plan = plans[id];
      if (plan === undefined) return true;
      const wait = plan.kind === 'seekSale' ? SOUGHT_DAYS : patience;
      return plan.doneDay === null ? day - plan.since > VOTE_DAYS : day - plan.doneDay >= wait;
    };

    const { bids, myListings } = dealsView(w, me);
    for (const { id } of myListings) applyCommand(w, { c: 'cancelListing', listingId: id });
    for (const b of bids) if (isSelling(b.companyId)) applyCommand(w, { c: 'acceptBid', bidId: b.id, shares: b.shares });

    const mine = new Map(portfolioView(w, me).map((r) => [r.companyId, r]));
    for (const { companyId, listed, shares, value } of mine.values()) {
      const plan = plans[companyId];
      if (listed) {
        const now = companyView(w, me, companyId).position?.sellableToday ?? 0;
        if (now > 0) applyCommand(w, { c: 'tradeListed', companyId, side: 'sell', shares: now });
      } else if (!isSelling(companyId)) {
        // Refused below a tenth of the company, or while something forbids it.
        if (plan?.doneDay === null) applyCommand(w, { c: 'proposeMotion', companyId, kind: plan.kind });
      } else {
        const weeks = plan === undefined ? 0 : plan.selling++;
        const ask = Math.max(ASK.last, ASK.first * ASK.weekly ** weeks);
        const pricePerShare = Math.max(1, Math.floor((ask * middle(value)) / shares));
        const lot = Math.max(1, Math.floor(LOT / pricePerShare));
        for (let i = 0, left = shares; i < LOTS && left > 0; i++, left -= lot) {
          applyCommand(w, { c: 'listForSale', companyId, shares: Math.min(left, lot), pricePerShare });
        }
      }
    }

    const { cash, netWorth } = headerView(w, me);
    let spare = cash - Math.max(LEAST, 12 * KEPT_YEARS * (livingM - salaryM));
    if (spare < LEAST) return;
    const { rows } = companiesView(
      w, me, { listed: false, stages: ['idea', 'seed', 'early', 'growth', ...(kinds.includes('dividend') ? ['mature' as const] : [])] }, { by: 'valuation', dir: 'asc' }, 0, Infinity,
    );
    const offered = new Set(dealsView(w, me).myOffers.map((o) => o.companyId));
    let begun = Object.entries(plans).filter(([id, p]) =>
      p.doneDay === null && day - p.since <= VOTE_DAYS && (mine.has(Number(id)) || offered.has(Number(id)))).length;
    for (const row of rows) {
      if (spare < LEAST) return;
      const known = plans[row.id];
      const worth = middle(row.valuation);
      if (worth <= 0 || offered.has(row.id)) continue;
      if (known === undefined ? begun >= AT_ONCE : known.tries >= TRIES || known.doneDay !== null) continue;
      const affordable = (kind: EventKind) => GOAL[kind] * OFFER.last * worth <= PART[kind] * middle(netWorth);
      if (known === undefined && !kinds.some(affordable)) continue;
      const view = companyView(w, me, row.id);
      const kind = known?.kind ?? kinds.find((k) => affordable(k) && suits(k, row, view));
      if (kind === undefined || view.dealFrozen) continue;
      const total = view.sharesOutstanding;
      let need = Math.ceil((GOAL[kind] - row.myStake) * total);
      if (need <= 0) continue;
      const plan = (plans[row.id] ??= { kind, since: day, tries: 0, doneDay: null, selling: 0 });
      if (known === undefined) begun += 1;
      const offer = Math.min(OFFER.last, OFFER.first + OFFER.rise * plan.tries);
      plan.tries += 1;
      const pricePerShare = Math.max(1, Math.ceil((offer * worth) / total));
      for (const s of view.position?.sellers ?? []) {
        const kept = Math.ceil(FOUNDER_KEEPS * total);
        const free = s.shares > kept ? s.shares - kept : s.shares;
        const shares = Math.min(need, free, Math.floor(spare / pricePerShare));
        if (shares <= 0) continue;
        const { ok } = applyCommand(w, {
          c: 'offerBuyPrivate', companyId: row.id, sellerId: s.holderId, shares, pricePerShare,
        });
        if (!ok) continue;
        need -= shares;
        spare -= shares * pricePerShare;
      }
    }
  };
};
