/**
 * A player who lives off what they can make happen: buys enough of a private
 * company to put a motion on its agenda, votes for it, and sells once it has
 * passed. Uses the views and the commands alone, as everyone in this folder.
 */
import {
  applyCommand, candidatesView, characterView, companiesView, companyView, dealsView, decisionsView, headerView, newsView, portfolioView,
  rulesView,
} from '../../src/engine';
import type { Cents, CompanyRow, CompanyView, Estimate, Id, World } from '../../src/engine';
import { ceoStars } from './ceoStars';

/** What they get the shareholders, or the board, to vote on. */
export type EventKind = 'replaceCeo' | 'dividend' | 'seekSale' | 'liquidation' | 'course';

export interface Raid {
  kinds: EventKind[];
  /** Days between the event and the first attempt to sell. */
  patience: number;
  /** Told each time a vote is asked for. */
  onAsked?: (kind: EventKind) => void;
  /** Told each time what they wanted has been voted. */
  onDone?: (kind: EventKind) => void;
  /**
   * Where a board decides the matter (a change of CEO, a dividend, the course), how they go about
   * it: `seat` buys the fifth that gives one head there, `majority` what gives most of the heads:
   * enough fifths of a small board, or just more than half of the shares. Without it they buy what lets them ask, as in the
   * assembly, and leave the board to decide.
   */
  board?: 'seat' | 'majority';
}

/** Years of living costs always kept in cash, so that nothing is ever sold in a hurry, and the least worth starting something new. */
const KEPT_YEARS = 5, LEAST: Cents = 20_000_00;
/** Companies being bought, or waiting for the vote, at any time. */
const AT_ONCE = 6;
/** The same for who first buys a hundredth of each, to see its CEO from within. */
const SCOUTED = 12;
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
const GOAL: Record<EventKind, number> = { replaceCeo: 0.15, dividend: 0.11, seekSale: 0.7, liquidation: 0.7, course: 0.11 };
/** The matters a board decides where somebody sits on it. */
const OF_THE_BOARD: readonly EventKind[] = ['replaceCeo', 'dividend', 'course'];
/** The matters that need two thirds of the shares, which the others seldom give, and the part that decides them alone. */
const ALONE: readonly EventKind[] = ['seekSale', 'liquidation'], ENOUGH = 0.667;
/** Days they go on buying for that before they ask all the same. */
const BUYING_DAYS = 120;
/** Stars, at most, of a CEO that others too would remove, and the part of a company they buy first, to see them from within. */
const POOR = 2, SCOUT = 0.01;
/** News read back at each look: more than a week brings. */
const NEWS_READ = 300;
/** Largest part of net worth, at the highest price, put in one company: more where it must be bought nearly whole. */
const PART: Record<EventKind, number> = { replaceCeo: 0.3, dividend: 0.9, seekSale: 0.6, liquidation: 0.8, course: 0.7 };

const middle = ({ low, high }: Estimate) => Math.sqrt(Math.max(0, low) * Math.max(0, high));
const center = (s: { low: number; high: number }) => (s.low + s.high) / 2;

/** Whether whoever leads the company cannot be removed: they own most of it, or sit there with most of its board. */
function holdsOn({ ceo, holders, governance }: CompanyView): boolean {
  if (ceo === null) return true;
  const { board } = governance!;
  if (board === null) return (holders.find(({ holderId }) => holderId === ceo.id)?.stake ?? 0) >= 0.4;
  const theirs = board.seats.filter(({ person, principal }) => person.id === ceo.id || principal?.id === ceo.id).length;
  return theirs >= board.seats.length / 2;
}

/** Whoever looks best to lead the company, among those who would come; undefined for who has no say there, or if nobody would. */
export function bestSuccessor(w: World, me: Id, companyId: Id): Id | undefined {
  return candidatesView(w, me, companyId, 'ceo')
    .sort((a, b) => center(b.ability.range) - center(a.ability.range) || a.person.id - b.person.id)[0]?.person.id;
}

/** Whether the event would be worth causing in that company, by what an outsider sees. */
function suits(kind: EventKind, row: CompanyRow, view: CompanyView, lenient: boolean, alone: boolean): boolean {
  const { qualityStars, cash, profitY } = view;
  const lead = ceoStars(view);
  const value = middle(row.valuation);
  switch (kind) {
    case 'replaceCeo':
      if (lead === null || qualityStars === null || center(lead) > POOR) return false;
      // With most of the board: a poor name that is mostly the fault of whoever leads it. Otherwise where the others
      // may vote for it: a board looks at a poor CEO only if sales shrink too (R71), and whoever has more than half
      // of the shares has the board (R81).
      return alone ? center(qualityStars) >= 2.5 : row.growthTrend === 'shrinking' && !holdsOn(view);
    // Money that could come out, large for the price.
    case 'dividend':
      // Since the pay of those at the top is in the accounts, small companies with a profit and cash to spare
      // are rarer: where none has turned up for half a year, less of both will do.
      return profitY !== null && cash !== null
        && profitY.low > (lenient ? 0.01 : 0.03) * value && cash.low > (lenient ? 0.03 : 0.05) * value;
    case 'liquidation':
      // As for a dividend: where none has turned up for half a year, a little less will do.
      return cash !== null && middle(cash) > (lenient ? 0.6 : 0.9) * value;
    // A company that others would pay more for.
    case 'seekSale':
      return qualityStars !== null && center(qualityStars) >= 3.5;
    // A company that spends to grow and could show a profit instead, or the other way round: the price follows the accounts.
    case 'course':
      return view.governance?.board != null && view.governance.board.seats.length > 0
        && view.governance.course !== 'balance' && profitY !== null;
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
export const eventRaider = ({ kinds, patience, onAsked = () => {}, onDone = () => {}, board }: Raid) => () => {
  const plans: Record<Id, Plan> = {};
  /** The last entry of the log already read. */
  let read = 0;
  /** Weeks in a row without anything bought or begun. */
  let idle = 0;
  /** After this many, a company that suits less well will do. */
  const IDLE_WEEKS = 26;
  /** The part of the company to buy: where a board decides, the fifths that give the heads wanted there. */
  const goalOf = (w: World, kind: EventKind, view: CompanyView): number => {
    const seats = view.governance?.board?.seats.length ?? 0;
    if (board === undefined || !OF_THE_BOARD.includes(kind) || seats === 0) return GOAL[kind];
    const { stakePerSeat } = rulesView(w);
    const size = view.governance!.board!.size;
    // Most of the heads come with the fifths that make them or with more than half of the shares, whichever is less.
    const wanted = board === 'majority' ? Math.min((Math.floor(size / 2) + 1) * stakePerSeat, 0.5) : stakePerSeat;
    return Math.max(GOAL[kind], wanted + 0.002);
  };
  /** They hope that the others will vote a CEO out: they look at many from within before they buy enough to ask. */
  const scouts = board === undefined && kinds.includes('replaceCeo');
  return (w: World, me: Id): void => {
    const { livingM, salaryM, lifestyle } = characterView(w, me)!;
    if (lifestyle !== 0) applyCommand(w, { c: 'setLifestyle', level: 0 });
    const { day } = headerView(w, me);
    const { open, board: items } = decisionsView(w, me);
    // At a meeting of a board where they sit, as in the assembly: for whatever brings money or change.
    for (const m of [...open, ...items]) {
      if (m.myVote !== null || m.waitsForMeeting) continue;
      applyCommand(w, { c: 'castVote', motionId: m.id, vote: m.kind === 'capitalIncrease' ? 'no' : 'yes' });
    }
    // How a vote ended is in the news of their companies, whoever decided it: a shareholder without
    // a seat sees nothing else of what a board does.
    const { rows: news } = newsView(w, me, 0, NEWS_READ, true, ['motionResolved']);
    for (const n of news) {
      if (n.id <= read) break;
      const plan = n.companyId === null ? undefined : plans[n.companyId];
      if (plan === undefined || plan.doneDay !== null || n.data.motion !== plan.kind || n.data.outcome !== 'passed') continue;
      plan.doneDay = day;
      onDone(plan.kind);
    }
    read = Math.max(read, news[0]?.id ?? 0);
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
    idle = mine.size > 0 || dealsView(w, me).myOffers.length > 0 ? 0 : idle + 1;
    for (const { companyId, listed, shares, value } of mine.values()) {
      const plan = plans[companyId];
      if (listed) {
        const now = companyView(w, me, companyId).position?.sellableToday ?? 0;
        if (now > 0) applyCommand(w, { c: 'tradeListed', companyId, side: 'sell', shares: now });
      } else if (!isSelling(companyId)) {
        // Refused below a tenth of the company, or while something forbids it.
        if (plan?.doneDay !== null) continue;
        // Asked too early, with less than what decides alone, it would be rejected and rest for a year: first they buy.
        const { sharesOutstanding } = companyView(w, me, companyId);
        if (ALONE.includes(plan.kind) && shares < ENOUGH * sharesOutstanding && plan.tries < TRIES && day - plan.since <= BUYING_DAYS) continue;
        if (plan.kind !== 'course') {
          // Who sits on the board also says whom they want in their place.
          const personId = plan.kind === 'replaceCeo' ? bestSuccessor(w, me, companyId) : undefined;
          if (applyCommand(w, { c: 'proposeMotion', companyId, kind: plan.kind, ...(personId !== undefined && { personId }) }).ok) onAsked(plan.kind);
        } else {
          // Away from the course it holds: towards profit if it spends to grow, towards growth otherwise.
          const now = companyView(w, me, companyId).governance?.course;
          applyCommand(w, { c: 'proposeCourse', companyId, course: now === 'growth' ? 'profit' : 'growth' });
        }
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
      w, me, { listed: false, stages: ['idea', 'seed', 'early', 'growth', ...(kinds.includes('dividend') || kinds.includes('course') ? ['mature' as const] : [])] }, { by: 'valuation', dir: 'asc' }, 0, Infinity,
    );
    const offered = new Set(dealsView(w, me).myOffers.map((o) => o.companyId));
    let begun = Object.entries(plans).filter(([id, p]) =>
      p.doneDay === null && day - p.since <= VOTE_DAYS && (mine.has(Number(id)) || offered.has(Number(id)))).length;
    for (const row of rows) {
      if (spare < LEAST) return;
      const known = plans[row.id];
      const worth = middle(row.valuation);
      if (worth <= 0 || offered.has(row.id)) continue;
      if (known === undefined ? begun >= (scouts ? SCOUTED : AT_ONCE) : known.tries >= TRIES || known.doneDay !== null) continue;
      const affordable = (kind: EventKind) => GOAL[kind] * OFFER.last * worth <= PART[kind] * middle(netWorth);
      if (known === undefined && !kinds.some(affordable)) continue;
      const view = companyView(w, me, row.id);
      // From within they see closer: a CEO who is not that poor would not be voted out, and they leave.
      const scouting = scouts && row.myStake < SCOUT;
      const lead = ceoStars(view);
      if (scouts && known?.kind === 'replaceCeo' && !scouting && (lead === null || center(lead) > POOR)) {
        Object.assign(known, { tries: TRIES, since: -Infinity });
        continue;
      }
      const kind = known?.kind ?? kinds.find((k) => affordable(k) && suits(k, row, view, idle > IDLE_WEEKS, board !== undefined));
      if (kind === undefined || view.dealFrozen) continue;
      const total = view.sharesOutstanding;
      let need = Math.ceil(((kind === 'replaceCeo' && scouting ? SCOUT : goalOf(w, kind, view)) - row.myStake) * total);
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
