/**
 * Players who try to live off the boards: who buys seats to get a vote through, who
 * follows the changes at the top that everybody can see, who waits where others ask
 * for a sale, who steers a company they control from one course to the other, who
 * takes the seat a round offers, and who buys and sells across the fifths that give
 * seats. Like everyone in this folder they read views and send commands, nothing else.
 */
import {
  applyCommand, characterView, companiesView, companyView, dealsView, decisionsView, fameRankingView, headerView, newsView,
  portfolioView, rulesView,
} from '../../src/engine';
import type { Cents, CompanyView, Course, Estimate, Id, NewsKind, World } from '../../src/engine';
import { eventRaider } from './events';
import type { EventKind } from './events';
import { ceoStars } from './ceoStars';

export type Week = (w: World, me: Id, week: number) => void;
export type Rule = (seed: number, startCash: Cents) => Week;

export const middle = ({ low, high }: Estimate) => Math.sqrt(Math.max(0, low) * Math.max(0, high));
export const center = (s: { low: number; high: number }) => (s.low + s.high) / 2;

/** Years of living costs always kept in cash, and the least worth an offer. */
const KEPT_YEARS = 3, LEAST: Cents = 5_000_00;
/** What they offer for a private share relative to their estimate: usually, and when they must have the stake. */
const OFFER = 1.25, DEAR = 1.4;
/** First and last price asked when selling privately, relative to their estimate, and what is left of it each week. */
const ASK = { first: 0.95, last: 0.7, weekly: 0.98 };
/** Largest lot put up for sale, and lots of one company at a time. */
const LOT: Cents = 25_000_00, LOTS = 12;
/** What a founder keeps in any case. */
const FOUNDER_KEEPS = 0.1;
/** News read back at each look: more than a week brings. */
const NEWS_READ = 400;

/** Cash free for buying. */
export function spare(w: World, me: Id): Cents {
  const { cash, livingM, salaryM } = characterView(w, me)!;
  return cash - Math.max(LEAST, 12 * KEPT_YEARS * Math.max(0, livingM - salaryM));
}

/**
 * Buys shares of the company for about `amount`, or up to the part `upTo` of it: on the
 * market if it is listed, otherwise by offers to its shareholders at `OFFER` times the
 * estimate. Returns what it committed.
 */
export function buy(w: World, view: CompanyView, amount: Cents, upTo = 1, offer = OFFER): Cents {
  const { row, position, sharesOutstanding: total, price } = view;
  if (row === null || position === null || view.dealFrozen) return 0;
  const room = Math.max(0, Math.ceil((upTo - row.myStake) * total));
  if (row.listed) {
    if (price === null) return 0;
    const shares = Math.min(room, position.buyableToday, Math.floor(Math.min(amount, 0.98 * position.cash) / price));
    return shares > 0 && applyCommand(w, { c: 'tradeListed', companyId: row.id, side: 'buy', shares }).ok ? shares * price : 0;
  }
  const pricePerShare = Math.max(1, Math.ceil((offer * middle(row.valuation)) / total));
  let [left, need] = [amount, room];
  for (const s of position.sellers) {
    const kept = Math.ceil(FOUNDER_KEEPS * total);
    const free = s.shares > kept ? s.shares - kept : s.shares;
    const shares = Math.min(need, free, Math.floor(left / pricePerShare));
    if (shares <= 0) continue;
    if (!applyCommand(w, { c: 'offerBuyPrivate', companyId: row.id, sellerId: s.holderId, shares, pricePerShare }).ok) continue;
    left -= shares * pricePerShare;
    need -= shares;
  }
  return amount - left;
}

/**
 * Sells the holding, or `part` of it: on the market what can be sold today, otherwise
 * by lots a little cheaper every week (`weeks` since the selling began), taking any bid.
 */
export function sell(w: World, me: Id, companyId: Id, weeks: number, part = 1): void {
  const row = portfolioView(w, me).find((r) => r.companyId === companyId);
  if (row === undefined) return;
  if (row.listed) {
    const now = Math.min(Math.ceil(part * row.shares), companyView(w, me, companyId).position?.sellableToday ?? 0);
    if (now > 0) applyCommand(w, { c: 'tradeListed', companyId, side: 'sell', shares: now });
    return;
  }
  const { bids, myListings } = dealsView(w, me);
  for (const { id, companyId: of } of myListings) if (of === companyId) applyCommand(w, { c: 'cancelListing', listingId: id });
  let left = Math.ceil(part * row.shares);
  for (const b of bids) {
    if (b.companyId !== companyId || left <= 0) continue;
    const shares = Math.min(left, b.shares);
    if (applyCommand(w, { c: 'acceptBid', bidId: b.id, shares }).ok) left -= shares;
  }
  const ask = Math.max(ASK.last, ASK.first * ASK.weekly ** weeks);
  const pricePerShare = Math.max(1, Math.floor((ask * middle(row.value)) / row.shares));
  const lot = Math.max(1, Math.floor(LOT / pricePerShare));
  for (let i = 0; i < LOTS && left > 0; i++, left -= lot) {
    applyCommand(w, { c: 'listForSale', companyId, shares: Math.min(left, lot), pricePerShare });
  }
}

/** Votes on everything open, in the assembly and on the boards where they sit: for what brings money or change. */
export function voteAll(w: World, me: Id, against: readonly string[] = ['capitalIncrease']): void {
  const { open, board } = decisionsView(w, me);
  for (const m of [...open, ...board]) {
    if (m.myVote !== null || m.waitsForMeeting) continue;
    applyCommand(w, { c: 'castVote', motionId: m.id, vote: against.includes(m.kind) ? 'no' : 'yes' });
  }
}

/** The entries of those kinds added to the log since the last look, oldest first. */
function freshNews(kinds: NewsKind[], onlyMine: boolean) {
  let read = -1;
  return (w: World, me: Id) => {
    const { rows } = newsView(w, me, 0, NEWS_READ, onlyMine, kinds);
    // The first look only notes where the log has come to: what happened before the game is not news.
    const fresh = read < 0 ? [] : rows.filter((n) => n.id > read).reverse();
    read = Math.max(read, 0, rows[0]?.id ?? 0);
    return fresh;
  };
}

/**
 * Buys enough of a company to sit on its board (RulesView.stakePerSeat), asks for the vote and votes its seats,
 * then sells `patience` days after the vote was applied. `onDone` counts the votes that passed.
 */
export const boardRaider = (
  what: { kinds: ('replaceCeo' | 'dividend' | 'course')[]; patience: number; onDone?: (kind: EventKind) => void },
): Rule => eventRaider({ ...what, board: 'majority' });

/** Positions held at once by who follows signals, and the part of net worth put in each. */
const FOLLOWED = 10, FOLLOW_PART = 0.1;
/** Weeks between two readings of the Governo panels of the listed companies. */
const PANEL_WEEKS = 4;

/**
 * Buys wherever the news or the Governo panel show a change at the top — a new CEO with more public stars than
 * the old one, a new Chair, a course turned to 'profit' — and sells `hold` days later.
 */
export const managementFollower = (what: { signal: 'ceo' | 'chair' | 'course'; hold: number }): Rule => () => {
  const news = freshNews(what.signal === 'ceo' ? ['ceoChanged'] : ['chairElected'], false);
  /** What the Governo panel showed last: the stars of who led each company, and its course. */
  const seen: Record<Id, { ceo: number | null; course: Course }> = {};
  const held: Record<Id, { since: number; selling: number }> = {};
  return (w, me, week) => {
    const { day } = headerView(w, me);
    voteAll(w, me);
    const mine = new Set(portfolioView(w, me).map((r) => r.companyId));
    for (const key of Object.keys(held)) {
      const id = Number(key);
      const h = held[id]!;
      if (!mine.has(id) && day - h.since > 60) delete held[id];
      else if (day - h.since >= what.hold) sell(w, me, id, h.selling++);
    }
    const wanted: Id[] = [];
    if (what.signal === 'course') {
      // The course is on the panel of every company; a change is told only to its shareholders.
      if (week % PANEL_WEEKS !== 0) return;
      const { rows } = companiesView(w, me, { stages: ['growth', 'mature'] }, { by: 'valuation', dir: 'desc' }, 0, 400);
      for (const { id } of rows) {
        const course = companyView(w, me, id).governance?.course;
        if (course === undefined) continue;
        if (seen[id] !== undefined && seen[id].course !== 'profit' && course === 'profit') wanted.push(id);
        seen[id] = { ceo: null, course };
      }
    } else {
      for (const n of news(w, me)) {
        if (n.companyId === null) continue;
        const view = companyView(w, me, n.companyId);
        if (view.status !== 'live') continue;
        if (what.signal === 'chair') wanted.push(n.companyId);
        else {
          // More stars than who led it before, where that was seen; otherwise somebody plainly good.
          const lead = ceoStars(view);
          const stars = lead === null ? 0 : center(lead);
          const before = seen[n.companyId]?.ceo ?? 3;
          if (stars > before) wanted.push(n.companyId);
          seen[n.companyId] = { ceo: stars, course: view.governance?.course ?? 'balance' };
        }
      }
      if (what.signal === 'ceo' && week % (3 * PANEL_WEEKS) === 0) {
        const { rows } = companiesView(w, me, { stages: ['growth', 'mature'] }, { by: 'valuation', dir: 'desc' }, 0, 300);
        for (const { id } of rows) {
          const view = companyView(w, me, id);
          const lead = ceoStars(view);
          if (lead !== null) seen[id] = { ceo: center(lead), course: view.governance?.course ?? 'balance' };
        }
      }
    }
    const worth = middle(headerView(w, me).netWorth);
    for (const id of wanted) {
      if (Object.keys(held).length >= FOLLOWED || held[id] !== undefined) continue;
      const ticket = Math.min(spare(w, me), FOLLOW_PART * worth);
      if (ticket < LEAST) return;
      if (buy(w, companyView(w, me, id), ticket) > 0) held[id] = { since: day, selling: 0 };
    }
  };
};

/** Places of the ranking of fame read each time, and weeks between two readings. */
const FAMOUS = 60, FAME_WEEKS = 4;

/**
 * Buys wherever one of the most famous people of the world leads the company or chairs its
 * board, the most famous first, looking at nothing else, and sells `hold` days later. Fame is
 * public: if it were a sure thing, everybody would live off it.
 */
export const fameFollower = (what: { hold: number; listed: boolean; onBuy?: () => void }): Rule => () => {
  const held: Record<Id, { since: number; selling: number }> = {};
  return (w, me, week) => {
    const { day, netWorth } = headerView(w, me);
    voteAll(w, me);
    const mine = new Set(portfolioView(w, me).map((r) => r.companyId));
    for (const key of Object.keys(held)) {
      const id = Number(key);
      const h = held[id]!;
      if (!mine.has(id) && day - h.since > 60) delete held[id];
      else if (day - h.since >= what.hold) sell(w, me, id, h.selling++);
    }
    if (week % FAME_WEEKS !== 0) return;
    const worth = middle(netWorth);
    for (const { post } of fameRankingView(w, me, FAMOUS).rows) {
      if (post === null || (post.kind !== 'ceo' && post.kind !== 'chair')) continue;
      if (held[post.companyId] !== undefined || Object.keys(held).length >= FOLLOWED) continue;
      const ticket = Math.min(spare(w, me), FOLLOW_PART * worth);
      if (ticket < LEAST) return;
      const view = companyView(w, me, post.companyId);
      if (view.status !== 'live' || view.row?.listed !== what.listed) continue;
      if (buy(w, view, ticket) > 0) {
        held[post.companyId] = { since: day, selling: 0 };
        what.onBuy?.();
      }
    }
  };
};

/** Small stakes kept by who waits for a sale, the part of net worth in each, and in one where a sale is asked. */
const WAITED = 30, SMALL = 0.012, LARGE = 0.12;
/** Days after the vote before giving up. */
const WAIT_DAYS = 365;

/**
 * Holds a small stake in many companies; where other shareholders open a vote to seek a buyer or to liquidate,
 * buys more before it closes and sells after the offer, or after a year.
 */
export const saleFollower: Rule = () => {
  const waiting: Record<Id, { since: number; selling: number }> = {};
  return (w, me, week) => {
    const { day, netWorth } = headerView(w, me);
    const worth = middle(netWorth);
    const { open } = decisionsView(w, me);
    for (const m of open) {
      const exit = m.kind === 'seekSale' || m.kind === 'liquidation' || m.kind === 'acquisition';
      if (m.myVote === null) applyCommand(w, { c: 'castVote', motionId: m.id, vote: exit || m.kind === 'dividend' ? 'yes' : 'no' });
      if (m.kind === 'acquisition' || waiting[m.companyId] !== undefined) continue;
      if (m.kind !== 'seekSale' && m.kind !== 'liquidation') continue;
      const ticket = Math.min(spare(w, me), LARGE * worth);
      if (ticket >= LEAST) buy(w, companyView(w, me, m.companyId), ticket);
      waiting[m.companyId] = { since: day, selling: 0 };
    }
    const holdings = portfolioView(w, me);
    for (const { companyId, listed } of holdings) {
      const wait = waiting[companyId];
      if (listed || (wait !== undefined && day - wait.since >= WAIT_DAYS)) sell(w, me, companyId, wait === undefined ? 0 : wait.selling++);
    }
    if (week % 4 !== 0 || holdings.length >= WAITED) return;
    const busy = new Set([...holdings, ...dealsView(w, me).myOffers].map((x) => x.companyId));
    // Where funds have been in for long, or the company declines: there somebody will ask to sell.
    const { rows } = companiesView(w, me, { listed: false, stages: ['growth', 'mature', 'decline'] }, { by: 'valuation', dir: 'asc' }, 0, 200);
    let begun = 0;
    for (const row of rows) {
      if (begun >= 6) return;
      const ticket = Math.min(spare(w, me), SMALL * worth);
      if (ticket < LEAST) return;
      if (busy.has(row.id) || middle(row.valuation) <= 0) continue;
      const view = companyView(w, me, row.id);
      if (!view.holders.some((h) => h.kind === 'fund')) continue;
      if (buy(w, view, ticket) > 0) begun += 1;
    }
  };
};

/** Companies a controller steers at once, and the part of the company they want of each. */
const STEERED = 2, CONTROL = 0.505;

/**
 * Buys just more than half of a mature private company, which brings most of the heads of
 * its board (R81; four fifths before that rule), and from then on turns its course at every chance the rules give:
 * to profit when it spends to grow, back to growth afterwards. Sells `hold` days after the first
 * turn, so that what is measured is what they can cash. `onTurn` counts the turns that went through.
 * With `strip` they take out what they can before selling: they keep it on profit, ask for a dividend
 * whenever the rules let them, and change a CEO who looks poor. The board itself proposes most of the
 * dividends, once a year. `onControl` counts the companies of which they came to own more than half.
 */
export const courseController = (what: { hold: number; strip?: boolean; onTurn?: () => void; onControl?: () => void }): Rule => () => {
  const plans: Record<Id, { since: number; turned: number | null; course: Course | null; selling: number; controlled?: boolean }> = {};
  return (w, me) => {
    const { day, netWorth } = headerView(w, me);
    voteAll(w, me);
    const mine = new Map(portfolioView(w, me).map((r) => [r.companyId, r]));
    for (const key of Object.keys(plans)) {
      const id = Number(key);
      const plan = plans[id]!;
      const row = mine.get(id);
      if (row === undefined) continue;
      if ((plan.turned !== null && day - plan.turned >= what.hold) || (plan.turned === null && day - plan.since > 540)) {
        sell(w, me, id, plan.selling++);
        continue;
      }
      const governance = companyView(w, me, id).governance;
      if (governance === null) continue;
      if (plan.course !== null && governance.course !== plan.course) {
        plan.turned ??= day;
        what.onTurn?.();
      }
      plan.course = governance.course;
      if (row.stake < CONTROL) continue;
      if (!plan.controlled) what.onControl?.();
      plan.controlled = true;
      if (what.strip === true) {
        // Refused by the rules when it is too early, or there is nothing to share: nothing happens then.
        if (applyCommand(w, { c: 'proposeMotion', companyId: id, kind: 'dividend' }).ok) plan.turned ??= day;
        if (governance.ceo !== null && center(governance.ceo.ability.range) <= 2) applyCommand(w, { c: 'proposeMotion', companyId: id, kind: 'replaceCeo' });
        if (governance.course === 'profit') continue;
      }
      const next: Course = governance.course === 'profit' ? 'growth' : 'profit';
      if (governance.courseAsk[next].available) applyCommand(w, { c: 'proposeCourse', companyId: id, course: next });
    }
    const worth = middle(netWorth);
    const offered = new Set(dealsView(w, me).myOffers.map((o) => o.companyId));
    const going = Object.entries(plans).filter(([id, p]) => p.turned === null && day - p.since <= 540 && (mine.has(Number(id)) || offered.has(Number(id)))).length;
    // Going on with what is begun, then the cheapest mature companies that fit the purse.
    for (const key of Object.keys(plans)) {
      const id = Number(key);
      const row = mine.get(id);
      if (plans[id]!.turned !== null || offered.has(id) || (row !== undefined && row.stake >= CONTROL)) continue;
      if (day - plans[id]!.since > 540) continue;
      const view = companyView(w, me, id);
      if (view.status === 'live') buy(w, view, spare(w, me), CONTROL + 0.01, DEAR);
    }
    if (going >= STEERED) return;
    const { rows } = companiesView(w, me, { listed: false, stages: ['mature'] }, { by: 'valuation', dir: 'asc' }, 0, 100);
    for (const row of rows) {
      if (plans[row.id] !== undefined || offered.has(row.id)) continue;
      const value = middle(row.valuation);
      if (value <= 0 || CONTROL * DEAR * value > 0.9 * worth || CONTROL * DEAR * value > spare(w, me)) continue;
      const view = companyView(w, me, row.id);
      // One that earns: steering a company that is dying proves nothing.
      if ((view.governance?.board?.seats.length ?? 0) === 0 || view.profitY === null || view.profitY.high <= 0) continue;
      if (buy(w, view, spare(w, me), CONTROL + 0.01, DEAR) > 0) {
        plans[row.id] = { since: day, turned: null, course: null, selling: 0 };
        return;
      }
    }
  };
};

/** The part of net worth a seat-buyer puts in one round at most, and rounds held at once. */
const SEAT_PART = 0.3, SEATS_HELD = 4;

/**
 * Subscribes to rounds asking for the seat they offer, with enough to lead them
 * (`RulesView.seatRoundMinPart` of the new shares and more), sits, votes, and sells
 * `hold` days after the round closed. `onSeat` counts the seats won.
 */
export const seatBuyer = (what: { hold: number; onSeat?: () => void }): Rule => () => {
  const held: Record<Id, { since: number; selling: number; sat: boolean }> = {};
  return (w, me) => {
    const { day, netWorth } = headerView(w, me);
    voteAll(w, me);
    const mine = new Map(portfolioView(w, me).map((r) => [r.companyId, r]));
    for (const key of Object.keys(held)) {
      const id = Number(key);
      const h = held[id]!;
      if (!mine.has(id)) continue;
      if (!h.sat && (companyView(w, me, id).governance?.board?.mine ?? 0) > 0) {
        h.sat = true;
        what.onSeat?.();
      }
      if (day - h.since >= what.hold) sell(w, me, id, h.selling++);
    }
    const { openRounds, mySubscriptions } = dealsView(w, me);
    const busy = new Set([...mySubscriptions.map((r) => r.companyId), ...Object.keys(held).map(Number)]);
    if (mySubscriptions.length + [...mine.keys()].filter((id) => held[id] !== undefined && day - held[id]!.since < what.hold).length >= SEATS_HELD) return;
    const { seatRoundMinPart } = rulesView(w);
    const worth = middle(netWorth);
    for (const r of openRounds) {
      if (!r.seat.offered || busy.has(r.companyId) || r.daysLeft > 3) continue;
      // Half of the round: the lead is whoever takes most of it.
      const amount = Math.max(r.minTicket, Math.ceil(Math.max(0.5, seatRoundMinPart) * r.targetAmount));
      if (amount > Math.min(spare(w, me), SEAT_PART * worth)) continue;
      if (!applyCommand(w, { c: 'subscribeRound', roundId: r.id, amount, wantsSeat: true }).ok) continue;
      held[r.companyId] = { since: day + r.daysLeft, selling: 0, sat: false };
      return;
    }
  };
};

/** Days between a purchase above a fifth and the sale below it, and back. */
const TOGGLE_DAYS = 28;

/**
 * Buys a little more than a fifth (or two fifths) of small private companies, sells down
 * to a little less, and buys again: across the line that gives and takes a seat, for
 * ever. `onCross` counts the times a seat came or went.
 */
export const seatToggler = (what: { fifths: 1 | 2; onCross?: () => void }): Rule => () => {
  const plans: Record<Id, { seats: number; next: number; selling: number }> = {};
  return (w, me) => {
    const { day, netWorth } = headerView(w, me);
    voteAll(w, me);
    const { stakePerSeat } = rulesView(w);
    const line = what.fifths * stakePerSeat;
    const mine = new Map(portfolioView(w, me).map((r) => [r.companyId, r]));
    const offered = new Set(dealsView(w, me).myOffers.map((o) => o.companyId));
    for (const key of Object.keys(plans)) {
      const id = Number(key);
      const plan = plans[id]!;
      const row = mine.get(id);
      const view = companyView(w, me, id);
      if (view.status !== 'live') continue;
      const seats = view.governance?.board?.mine ?? 0;
      if (seats !== plan.seats) what.onCross?.();
      plan.seats = seats;
      if (row?.listed === true) {
        sell(w, me, id, 0);
        continue;
      }
      if (day < plan.next || offered.has(id)) continue;
      const stake = row?.stake ?? 0;
      if (stake >= line) {
        // Down to just below the line: the part above it, and a little more.
        sell(w, me, id, plan.selling++, (stake - line + 0.02) / stake);
        if ((mine.get(id)?.stake ?? 0) < line) plan.selling = 0;
      } else if (buy(w, view, spare(w, me), line + 0.01, DEAR) > 0) plan.next = day + TOGGLE_DAYS;
    }
    if (Object.keys(plans).length >= 3) return;
    const worth = middle(netWorth);
    const { rows } = companiesView(w, me, { listed: false, stages: ['seed', 'early', 'growth'] }, { by: 'valuation', dir: 'asc' }, 0, 150);
    for (const row of rows) {
      const value = middle(row.valuation);
      if (plans[row.id] !== undefined || value <= 0 || (line + 0.01) * DEAR * value > 0.25 * worth) continue;
      if ((line + 0.01) * DEAR * value > spare(w, me)) continue;
      const view = companyView(w, me, row.id);
      if ((view.governance?.board?.seats.length ?? 0) === 0) continue;
      if (buy(w, view, spare(w, me), line + 0.01, DEAR) > 0) {
        plans[row.id] = { seats: 0, next: day + TOGGLE_DAYS, selling: 0 };
        return;
      }
    }
  };
};
