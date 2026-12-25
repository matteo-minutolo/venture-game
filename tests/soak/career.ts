/**
 * Players who live off the posts they hold: who chairs boards for gain, who takes and leaves
 * posts and shares to raise how far they may go, and who trades by what a post shows them,
 * beside a twin who has the same posts and looks only at what everybody sees. Like everyone in
 * this folder they read views and send commands, nothing else.
 */
import {
  applyCommand, characterView, companiesView, companyView, dealsView, decisionsView, headerView, portfolioView, rulesView, WORLD,
} from '../../src/engine';
import type { CompanyView, Id, InsidePicture, PortfolioRow, Trend, World } from '../../src/engine';
import { buy, center, middle, sell, spare, voteAll } from './board';
import type { Rule } from './board';
import { bestSuccessor } from './events';
import { careful, CAREFUL } from './players';
import { ceoStars } from './ceoStars';

/** The least worth starting something for. */
const LEAST = 20_000_00;
/** What is offered for a share against the estimate: at first, more at each try, and at most. */
const OFFER = { first: 1.1, rise: 0.05, last: 1.4 };
const offerAt = (tries: number) => Math.min(OFFER.last, OFFER.first + OFFER.rise * tries);
/** Weeks in a row in which a company is sought before giving up. */
const TRIES = 60;

const seatsOf = (view: CompanyView) => view.governance?.board?.seats ?? [];
const sitsThere = (view: CompanyView) => seatsOf(view).some(({ isMe }) => isMe);
const chairs = (view: CompanyView) => seatsOf(view).some(({ isMe, isChair }) => isMe && isChair);
const mineOf = (w: World, me: Id) => new Map(portfolioView(w, me).map((row) => [row.companyId, row]));

/** What they have is for companies, not for living. */
function liveSparingly(w: World, me: Id): void {
  if (characterView(w, me)!.lifestyle !== 0) applyCommand(w, { c: 'setLifestyle', level: 0 });
}

/** The part of the company that gives most of the heads of its board: the fifths that make them, or more than half of it. */
function majorityOf(w: World, view: CompanyView): number {
  const { size } = view.governance!.board!;
  return Math.min((Math.floor(size / 2) + 1) * rulesView(w).stakePerSeat, 0.5) + 0.005;
}

/** Asks a board for the best-looking successor to who leads the company. Whether it will be put to the vote. */
function nameCeo(w: World, me: Id, companyId: Id): boolean {
  const personId = bestSuccessor(w, me, companyId);
  if (personId === undefined) return false;
  return applyCommand(w, { c: 'proposeMotion', companyId, kind: 'replaceCeo', personId }).ok;
}

/** Companies whose board somebody is after at once, and days after which they sell even without the chair. */
const CHAIRED = 2, CHAIR_DAYS = 540;

/**
 * Buys most of the heads of a small company's board, has them make them its Chair, puts a CEO
 * who looks better in place of the one there is, and sells `hold` days after taking the chair.
 * `onChair` counts the chairs taken, `onCeo` the CEOs asked for.
 */
export const chairPlayer = (what: { hold: number; onChair?: () => void; onCeo?: () => void }): Rule => () => {
  const plans: Record<Id, { since: number; tries: number; chairedOn: number | null; asked: boolean; selling: number }> = {};
  return (w, me) => {
    const { day, netWorth } = headerView(w, me);
    liveSparingly(w, me);
    voteAll(w, me);
    const mine = mineOf(w, me);
    const offered = new Set(dealsView(w, me).myOffers.map((o) => o.companyId));
    let going = 0;
    for (const [key, plan] of Object.entries(plans)) {
      const id = Number(key);
      const row = mine.get(id);
      if (row === undefined && !offered.has(id)) continue;
      const view = companyView(w, me, id);
      if (view.status !== 'live') continue;
      if (plan.chairedOn === null ? day - plan.since > CHAIR_DAYS : day - plan.chairedOn >= what.hold) {
        sell(w, me, id, plan.selling++);
        continue;
      }
      going += 1;
      if (plan.chairedOn === null && chairs(view)) {
        plan.chairedOn = day;
        what.onChair?.();
      }
      if (view.governance?.standing?.available === true) applyCommand(w, { c: 'standForChair', companyId: id });
      if (plan.chairedOn !== null && !plan.asked && nameCeo(w, me, id)) {
        plan.asked = true;
        what.onCeo?.();
      }
      const board = view.governance?.board;
      if (board && !offered.has(id) && plan.tries < TRIES && (row?.stake ?? 0) < majorityOf(w, view)) {
        plan.tries += 1;
        buy(w, view, spare(w, me), majorityOf(w, view), offerAt(plan.tries));
      }
    }
    if (going >= CHAIRED) return;
    const { rows } = companiesView(w, me, { listed: false, stages: ['early', 'growth', 'mature'] }, { by: 'valuation', dir: 'asc' }, 0, 200);
    for (const row of rows) {
      const value = middle(row.valuation);
      if (plans[row.id] !== undefined || value <= 0) continue;
      if (0.6 * OFFER.last * value > Math.min(spare(w, me), 0.45 * middle(netWorth))) return;
      const view = companyView(w, me, row.id);
      // A sound business in the hands of somebody poor: that is where another CEO would show.
      const lead = ceoStars(view);
      if (seatsOf(view).length === 0 || lead === null || view.qualityStars === null) continue;
      if (center(lead) > 2.5 || center(view.qualityStars) < 3) continue;
      if (buy(w, view, spare(w, me), majorityOf(w, view), offerAt(0)) <= 0) continue;
      plans[row.id] = { since: day, tries: 1, chairedOn: null, asked: false, selling: 0 };
      return;
    }
  };
};

/** What a sale must bring against its cost, and the days a holding must have lasted, for the rules to call it a success: with a little more. */
const GREAT_SALE = 3.2, HELD_DAYS = 740;
/** Largest part of net worth in one company, companies held at once, and weeks between two rounds of posts taken and left. */
const FARM_PART = 0.2, FARMED = 5, FARM_WEEKS = 13;

/**
 * Does all that might pass for a success, whatever it earns: buys companies whose sales already
 * boom, for the seat and the chair that would make their growth theirs; leaves the posts of
 * those that slow down, and takes them again; sells whatever is worth more than three times its
 * cost, half at a time, and buys back in. `onPost` counts the posts taken and left, `onSale` the sales.
 */
export const potentialFarmer = (what: { onPost?: () => void; onSale?: () => void } = {}): Rule => () => {
  /** Companies being sold, and for how many weeks. */
  const selling: Record<Id, number> = {};
  return (w, me, week) => {
    liveSparingly(w, me);
    voteAll(w, me);
    const worth = middle(headerView(w, me).netWorth);
    const mine = mineOf(w, me);
    for (const row of mine.values()) {
      const isGreat = middle(row.value) >= GREAT_SALE * row.cost && (row.heldDays ?? 0) >= HELD_DAYS;
      if (!isGreat && selling[row.companyId] === undefined) continue;
      if (selling[row.companyId] === undefined) what.onSale?.();
      const weeks = selling[row.companyId] = (selling[row.companyId] ?? 0) + 1;
      // In two pieces, a month apart: they hope that each will count.
      sell(w, me, row.companyId, weeks, weeks <= 4 ? 0.5 : 1);
    }
    // Sold out: free to go back in.
    for (const id of Object.keys(selling).map(Number)) if (!mine.has(id)) delete selling[id];
    if (week % FARM_WEEKS !== 0) return;

    for (const id of mine.keys()) {
      const view = companyView(w, me, id);
      if (!sitsThere(view)) continue;
      const booms = view.growthTrend === 'boom' || view.growthTrend === 'growing';
      if (booms && view.governance?.standing?.available === true) {
        if (applyCommand(w, { c: 'standForChair', companyId: id }).ok) what.onPost?.();
      } else if (!booms && applyCommand(w, { c: 'leaveSeat', companyId: id, what: chairs(view) ? 'chair' : 'seat' }).ok) what.onPost?.();
    }
    const fifth = rulesView(w).stakePerSeat + 0.005;
    const reach = (companyId: Id) => {
      const view = companyView(w, me, companyId);
      const missing = Math.max(0, fifth - (mine.get(companyId)?.stake ?? 0));
      const price = missing * offerAt(3) * middle(view.row!.valuation);
      if (missing === 0 || price <= 0 || price > Math.min(spare(w, me), FARM_PART * worth)) return false;
      return buy(w, view, spare(w, me), fifth, offerAt(3)) > 0;
    };
    // First the seat of those they are in already.
    for (const [id, { listed }] of mine) if (!listed && selling[id] === undefined && !sitsThere(companyView(w, me, id))) reach(id);
    const { rows } = companiesView(w, me, { listed: false, stages: ['early', 'growth'] }, { by: 'valuation', dir: 'asc' }, 0, 300);
    let held = mine.size;
    for (const { id, growthTrend } of rows) {
      if (held >= FARMED) return;
      if (growthTrend === 'boom' && !mine.has(id) && seatsOf(companyView(w, me, id)).length > 0 && reach(id)) held += 1;
    }
  };
};

/** What somebody goes by where they have a post, however they came to know it. */
type Reading = Pick<InsidePicture, 'quality' | 'outlook' | 'opinion'>;
type Read = (w: World, view: CompanyView) => Reading | null;

/** The picture that comes with the post. */
const fromInside: Read = (_, { inside }) => inside;

/** What the public makes of the same company: its stars, and how its sales have been going. */
const fromOutside: Read = (w, { row }) => {
  const view = companyView(w, WORLD, row!.id);
  if (view.qualityStars === null) return null;
  const outlooks: Record<Trend, InsidePicture['outlook']> = { boom: 'strong', growing: 'up', flat: 'flat', shrinking: 'down' };
  return { quality: view.qualityStars, outlook: view.growthTrend === null ? 'flat' : outlooks[view.growthTrend], opinion: null };
};

/**
 * More of it, less of it, or as it is: the same rule for whoever reads, and whatever they read.
 * A sound business is kept through a bad year: selling the few that become giants costs more
 * than all the others lose.
 */
function judge({ quality, outlook, opinion }: Reading): 'add' | 'sell' | 'hold' {
  const isSound = center(quality) >= 3.5;
  if (!isSound) return outlook === 'down' || (outlook === 'flat' && opinion === 'above') ? 'sell' : 'hold';
  if (opinion === 'above' || outlook === 'down') return 'hold';
  return outlook === 'flat' && opinion !== 'below' ? 'hold' : 'add';
}

/** Part of net worth added each time to a company they like, the most in one, and weeks between two looks. */
const ADDED = 0.05, MOST = 0.3, LOOK_WEEKS = 4;
/** The most they pay to reach the fifth that gives a seat, as a part of net worth. */
const SEAT_PART = 0.2;

/**
 * Enters as `careful` does, asking for the seat of every round it can lead and buying up to the
 * fifth that gives one where it can pay for it, and from then on goes by what the post tells: puts more in what is about to grow, sells what is about to
 * shrink. `onPost` counts the companies where they came to sit, `onMove` what they bought or
 * sold for what they read.
 */
const byThePost = (read: Read) => (what: { onPost?: () => void; onMove?: () => void } = {}): Rule => () => {
  /** Companies where they have had a post: from then on `careful` keeps out of them, for good. */
  const posts = new Set<Id>();
  const selling: Record<Id, number> = {};
  const early = careful({ ...CAREFUL, seats: true, leaveAlone: (companyId) => posts.has(companyId) });
  const act = (w: World, me: Id, row: PortfolioRow, look: boolean) => {
    const id = row.companyId;
    const view = companyView(w, me, id);
    if (view.status !== 'live') return;
    // Sold down past the last seat: what is left goes too.
    const reading = sitsThere(view) ? read(w, view) : null;
    if (look && reading !== null) {
      const next = judge(reading);
      if (next === 'sell') {
        if (selling[id] === undefined) what.onMove?.();
        selling[id] ??= 0;
      } else delete selling[id];
      const amount = Math.min(ADDED * middle(headerView(w, me).netWorth), spare(w, me), MOST * middle(headerView(w, me).netWorth) - middle(row.value));
      if (next === 'add' && amount >= LEAST && view.tradingBlock === null) {
        const round = dealsView(w, me).openRounds.find((r) => r.companyId === id && r.myCommitment === 0);
        const put = Math.floor(Math.min(amount, round?.targetAmount ?? 0));
        const done = round !== undefined && put >= round.minTicket
          ? applyCommand(w, { c: 'subscribeRound', roundId: round.id, amount: put }).ok
          : buy(w, view, amount) > 0;
        if (done) what.onMove?.();
      }
    }
    if (selling[id] !== undefined && view.tradingBlock === null) sell(w, me, id, selling[id]++);
  };
  return (w, me, week) => {
    liveSparingly(w, me);
    for (const row of portfolioView(w, me)) {
      if (posts.has(row.companyId) || !sitsThere(companyView(w, me, row.companyId))) continue;
      posts.add(row.companyId);
      what.onPost?.();
    }
    for (const m of [...decisionsView(w, me).open, ...decisionsView(w, me).board]) {
      if (m.myVote !== null || m.waitsForMeeting || !posts.has(m.companyId)) continue;
      // The same votes for both twins: they are to differ only in what they buy and sell.
      applyCommand(w, { c: 'castVote', motionId: m.id, vote: m.kind === 'liquidation' || m.kind === 'seekSale' ? 'no' : 'yes' });
    }
    const mine = portfolioView(w, me);
    if (week % LOOK_WEEKS === 0) {
      const fifth = rulesView(w).stakePerSeat + 0.005;
      for (const { companyId, stake, listed } of mine) {
        if (listed || posts.has(companyId) || stake >= fifth) continue;
        const view = companyView(w, me, companyId);
        const price = (fifth - stake) * OFFER.last * middle(view.row!.valuation);
        const isAsked = dealsView(w, me).myOffers.some((o) => o.companyId === companyId);
        if (isAsked || seatsOf(view).length === 0 || price > Math.min(spare(w, me), SEAT_PART * middle(headerView(w, me).netWorth))) continue;
        buy(w, view, spare(w, me), fifth, OFFER.last);
      }
    }
    for (const row of mine) if (posts.has(row.companyId)) act(w, me, row, week % LOOK_WEEKS === 0);
    early(w, me, week);
  };
};

export const insider = byThePost(fromInside);
/** The twin: the same entries, posts and rule, on what everybody sees. */
export const insiderBlind = byThePost(fromOutside);

/** Listed companies held at once, with as much money left to trade them as their seats take, and the part of each they go up to when they like it. */
const BOARDS = 3, TOP_STAKE = 0.4;

/**
 * Buys the fifth that gives a seat of the largest listed companies they can pay for, and then trades their shares at
 * every window, up when the picture is good and down to the fifth when it is not.
 * `onTrade` counts the orders sent with a picture in hand.
 */
export const insiderTrader = (what: { onTrade?: () => void } = {}): Rule => () => {
  const chosen = new Set<Id>();
  return (w, me) => {
    liveSparingly(w, me);
    voteAll(w, me);
    const worth = middle(headerView(w, me).netWorth);
    const mine = mineOf(w, me);
    const seat = rulesView(w).stakePerSeat + 0.005;
    for (const id of chosen) {
      const view = companyView(w, me, id);
      if (view.status !== 'live' || view.row?.listed !== true) {
        chosen.delete(id);
        if (view.status === 'live') sell(w, me, id, 0);
        continue;
      }
      if (view.tradingBlock !== null) continue;
      const stake = mine.get(id)?.stake ?? 0;
      if (stake < seat || view.inside === null) {
        buy(w, view, spare(w, me), seat);
        continue;
      }
      const isGood = view.inside.outlook === 'strong' || view.inside.outlook === 'up';
      if (isGood && stake < TOP_STAKE) {
        const amount = Math.min(spare(w, me), 0.2 * worth);
        if (amount >= LEAST && buy(w, view, amount, TOP_STAKE) > 0) what.onTrade?.();
      } else if (!isGood && stake > seat + 0.005) {
        sell(w, me, id, 0, (stake - seat) / stake);
        what.onTrade?.();
      }
    }
    if (chosen.size >= BOARDS) return;
    const { rows } = companiesView(w, me, { listed: true }, { by: 'valuation', dir: 'desc' }, 0, Infinity);
    for (const row of rows) {
      const cost = seat * middle(row.valuation);
      if (chosen.has(row.id) || cost <= 0 || cost > Math.min(spare(w, me), worth / (2 * BOARDS))) continue;
      if (seatsOf(companyView(w, me, row.id)).length === 0) continue;
      chosen.add(row.id);
      if (chosen.size >= BOARDS) return;
    }
  };
};
