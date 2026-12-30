/**
 * Players who found companies: those who hope to live off it without making anything grow — who sells at
 * once, founds one after the other, looks for the best idea by trying many, takes home what others have put
 * in, pays themself, does business with their own companies — and those who found one to see what becomes of
 * it. Like everyone in this folder they read views and send commands, nothing else.
 */
import {
  applyCommand, candidatesView, careerView, characterView, companiesView, companyView, dealsView, decisionsView, EXEC_AREAS, foundingView, headerView, jobPreviewView,
  leadersView, nameProblem, portfolioView, soughtView,
} from '../../src/engine';
import type { Cents, CompanyView, FoundingSector, Id, SectorPhase, World } from '../../src/engine';
import type { SoughtSort, SoughtView } from '../../src/engine/viewTypes';
import type { SoughtPost } from '../../src/engine/types';
import { answerOf, placeIn } from '../../src/engine/sought';
import { candidatesFor } from '../../src/engine/team';
import { firstToAgree } from './bargainPlay';
import type { Bargains } from './bargainPlay';
import { center, middle, spare, voteAll } from './board';
import type { Rule, Week } from './board';
import { careful, CAREFUL } from './players';
import { answerCards, conquest, done, doTheJob, hireTheBest, leads, liveSparingly, payAndFail, PREMIUMS, privateOnes, safest, takeOffers, waiting } from './work';

/** What a player says of what they do: that it has been done, or which company it was about. */
export interface Tell {
  done: (what: string) => void;
  of: (what: string, companyId: Id) => void;
}
export type FounderRule = (tell: Tell) => Rule;

// ---- Founding, selling and closing

/** The moments of a sector, the best to found in first. */
const PHASES: SectorPhase[] = ['boom', 'expansion', 'normal', 'slowdown', 'crisis'];

/** Where they would found today: the sectors that are doing best, and among equals the cheapest. */
function sectorsNow(w: World, me: Id): FoundingSector[] {
  const rank = ({ phase }: FoundingSector) => (phase === null ? 2 : PHASES.indexOf(phase));
  return [...(foundingView(w, me)?.sectors ?? [])].sort((a, b) => rank(a) - rank(b) || a.minCapital - b.minCapital);
}

interface Founding {
  /** The first of `sectorsNow` that they can pay for, unless it is given. */
  sectorId?: string;
  /** What they put in, given the least that is asked; never less than that. */
  capital?: (least: Cents) => Cents;
  /** Whether they lead it, or the cheapest or the best looking of those who would come this month, or the best looking of all who would (`soughtView`). */
  lead: 'me' | 'cheapest' | 'best' | 'anybody';
  poolPermille?: number;
  /** How they bargain with whoever they have chosen; not at all if left out. */
  bargains?: Bargains;
}

/** Who would come to a post among all there are and all they know, the best looking first. */
export const bestOfAll = (w: World, me: Id, post: SoughtPost, sort: SoughtSort = 'ability'): SoughtView[] =>
  (['known', 'market'] as const).flatMap((among) => soughtView(w, me, { post, among, name: '', sort, onlyComing: true, offset: 0, limit: 20 }).rows)
    .sort((a, b) => (sort === 'ability' ? center(b.ability.range) - center(a.ability.range) : 0) || a.payM - b.payM);

/** Founds a company, if there is the money and somebody to lead it; gives its id, or null. */
function found(w: World, me: Id, { sectorId, capital = (least) => least, lead, poolPermille = 0, bargains }: Founding, tell?: Tell): Id | null {
  const { cash } = headerView(w, me);
  const sector = sectorsNow(w, me).find(({ id, minCapital }) => minCapital <= cash && (sectorId === undefined || id === sectorId));
  if (sector === undefined) return null;
  const leaders = lead === 'me' ? [] : lead === 'anybody' ? bestOfAll(w, me, { kind: 'founding', sectorId: sector.id }) : leadersView(w, me, sector.id);
  const chosen = lead === 'cheapest' ? [...leaders].sort((a, b) => a.payM - b.payM || a.sharesPermille - b.sharesPermille) : leaders;
  const one = bargains === undefined ? chosen[0] : firstToAgree(w, me, { kind: 'founding', sectorId: sector.id }, chosen, bargains, tell);
  if (lead !== 'me' && one === undefined) return null;
  let n = 1;
  while (nameProblem(w, `Officina ${n}`) !== null) n++;
  const result = applyCommand(w, {
    c: 'foundCompany', sectorId: sector.id, name: `Officina ${n}`, poolPermille, logo: null,
    capital: Math.min(cash, Math.max(sector.minCapital, Math.floor(capital(sector.minCapital)))),
    lead: one === undefined ? null : { personId: one.person.id, payM: one.payM, sharesPermille: one.sharesPermille },
  });
  return result.ok ? result.companyId! : null;
}

/** First and last price asked for a share, relative to what they think it goes for, and what is left of it each week. */
const ASK = { first: 1.1, last: 0.5, weekly: 0.96 };
/** The largest lot, and how many at a time: who buys into an idea puts in little. */
const LOT: Cents = 5_000_00, LOTS = 30;

/** Takes every bid for the company, whatever the price, and puts up for sale all that is left, cheaper every week. */
function sellToWhoeverAsks(w: World, me: Id, companyId: Id, weeks: number, tell: Tell): void {
  const { bids, myListings } = dealsView(w, me);
  for (const { id, companyId: of } of myListings) if (of === companyId) applyCommand(w, { c: 'cancelListing', listingId: id });
  for (const bid of bids) {
    if (bid.companyId !== companyId) continue;
    const { shares } = portfolioView(w, me).find((row) => row.companyId === companyId)!;
    if (done(w, { c: 'acceptBid', bidId: bid.id, shares: Math.min(shares, bid.shares) })) tell.done('bids taken');
    else tell.done('bids refused to them');
  }
  const row = portfolioView(w, me).find((one) => one.companyId === companyId);
  if (row === undefined) return;
  if (row.listed) {
    const shares = companyView(w, me, companyId).position?.sellableToday ?? 0;
    if (shares > 0) applyCommand(w, { c: 'tradeListed', companyId, side: 'sell', shares });
    return;
  }
  const ask = Math.max(ASK.last, ASK.first * ASK.weekly ** weeks);
  const pricePerShare = Math.max(1, Math.floor((ask * middle(row.value)) / row.shares));
  const lot = Math.max(1, Math.floor(LOT / pricePerShare));
  for (let i = 0, left = row.shares; i < LOTS && left > 0; i++, left -= lot) {
    if (done(w, { c: 'listForSale', companyId, shares: Math.min(left, lot), pricePerShare })) tell.done('lots listed');
  }
}

/** Asks for a buyer of the whole company, as who leads it or as who holds it. */
function seekBuyer(w: World, view: CompanyView, tell: Tell): void {
  const companyId = view.row!.id;
  const ok = leads(view)
    ? done(w, { c: 'askShareholders', companyId, kind: 'seekSale' })
    : done(w, { c: 'proposeMotion', companyId, kind: 'seekSale' });
  if (ok) tell.done('buyers sought');
}

const isAlone = (view: CompanyView) => view.holders.length === 1 && view.row!.myStake > 0;

/** Closes the company if it is all theirs, and asks for it otherwise. */
function close(w: World, view: CompanyView, tell: Tell): void {
  const companyId = view.row!.id;
  if (isAlone(view)) {
    if (done(w, { c: 'closeCompany', companyId })) tell.done('closed alone');
  } else if (done(w, { c: 'proposeMotion', companyId, kind: 'liquidation' })) tell.done('closing asked for');
}

/** The companies they have founded and that are still there, with the week in which they founded each. */
class Founded {
  private since = new Map<Id, number>();
  constructor(private tell: Tell) {}

  begin(w: World, me: Id, week: number, how: Founding): Id | null {
    const id = found(w, me, how, this.tell);
    if (id === null) return null;
    this.since.set(id, week);
    this.tell.done('founded');
    return id;
  }

  has = (id: Id) => this.since.has(id);
  weekOf = (id: Id) => this.since.get(id)!;

  /** Those of which they still hold shares. */
  live(w: World, me: Id): CompanyView[] {
    const mine = new Set(portfolioView(w, me).map(({ companyId }) => companyId));
    return [...this.since.keys()].filter((id) => mine.has(id)).map((id) => companyView(w, me, id));
  }
}

const isYoung = ({ row }: CompanyView) => row!.stage === 'idea' || row!.stage === 'seed';
/** Whether the page says that somebody is likely to buy into the idea. */
const pleases = ({ founded }: CompanyView) => founded?.interest !== undefined && founded.interest.expected !== 'nobody';
/** Nearly all that was put in has been spent, and is worth what others make of the idea. */
function isSpent({ cash, profitY }: CompanyView): boolean {
  if (cash === null || profitY === null) return false;
  // Not `middle`, for which a loss is nothing.
  return center(cash) <= 0 || center(cash) < (2 * -center(profitY)) / 12;
}

/** The ideas of two calendar years are as good as each other, whoever tries many: the years since then. */
const periodOf = (w: World, me: Id) => Math.floor(Number(headerView(w, me).dateIso.slice(0, 4)) / 2);
const QUARTER = 13;

/** Puts that part of what they can spare in the round of a company of theirs, up to the whole of it or, if they are `fair`, to their own part. */
function putIn(w: World, me: Id, { openRound: round }: CompanyView, part: number, tell: Tell, fair = false): void {
  if (round === null || round.myCommitment > 0) return;
  const amount = Math.floor(Math.min(fair ? round.myPreemption : round.targetAmount, round.most ?? Infinity, part * spare(w, me)));
  if (amount > 0 && done(w, { c: 'subscribeRound', roundId: round.id, amount })) tell.done('money added');
}

/** Has the company they lead ask for all the money it may, at the highest price that is let through. */
function raise(w: World, { row, mandate, roundTerms }: CompanyView, tell: Tell): void {
  if (mandate?.round !== null || roundTerms === null) return;
  const { minPrice, maxPrice, minTarget, maxTarget } = roundTerms;
  for (let i = 0; i <= 8; i++) {
    const pricePerShare = Math.round(maxPrice + (i / 8) * (minPrice - maxPrice));
    for (const targetAmount of [maxTarget, (minTarget + maxTarget) / 2, minTarget].map(Math.round)) {
      if (!done(w, { c: 'askRound', companyId: row!.id, targetAmount, pricePerShare })) continue;
      tell.done('rounds asked for');
      return;
    }
  }
}

/**
 * As who wants the money to come. For an idea or a seed the figures already say what investors would pay. A grown company asks what the
 * page says that it would ask by itself, near what it goes for: all it is worth, at the highest price, nobody would put in.
 */
function raiseFairly(w: World, view: CompanyView, tell: Tell): void {
  const { row, mandate, roundTerms } = view;
  // Not while investors would not hear of it: a try that fails is remembered.
  if (roundTerms?.bold !== undefined) return;
  if (isYoung(view)) return raise(w, view, tell);
  if (mandate?.round !== null || roundTerms === null) return;
  const { estimate, minPrice, maxPrice, minTarget, maxTarget, usual } = roundTerms;
  const targetAmount = Math.min(maxTarget, Math.max(minTarget, usual?.target ?? minTarget));
  const pricePerShare = Math.min(maxPrice, Math.max(minPrice, Math.round(estimate)));
  if (done(w, { c: 'askRound', companyId: row!.id, targetAmount, pricePerShare })) tell.done('rounds asked for');
}

// ---- The tricks

/** Founds and, for so many weeks, tries every way out at once: bids, sales, a buyer for it all; then closes it, and begins again. */
export const flipFounder = (what: { weeks: number; part?: number }): FounderRule => (tell) => () => {
  const mine = new Founded(tell);
  return (w, me, week) => {
    liveSparingly(w, me);
    voteAll(w, me, []);
    const live = mine.live(w, me);
    for (const view of live) {
      const weeks = week - mine.weekOf(view.row!.id);
      sellToWhoeverAsks(w, me, view.row!.id, weeks, tell);
      if (weeks < what.weeks) seekBuyer(w, view, tell);
      else close(w, companyView(w, me, view.row!.id), tell);
    }
    if (live.length > 0) return;
    const id = mine.begin(w, me, week, { lead: 'me', capital: () => (what.part ?? 0) * spare(w, me) });
    if (id !== null) sellToWhoeverAsks(w, me, id, 0, tell);
  };
};

export interface Serial {
  /** Closes at once an idea that does not please, and founds no more until the next two years. */
  chooses?: boolean;
  /** Sells only once the money is spent: then what they sell is the idea. */
  waits?: boolean;
  /** Puts more of their own money in the ideas that please. */
  adds?: boolean;
  /** Has them raise money from others as well. */
  raises?: boolean;
  /** Leads them, and so has one at a time; somebody hired does otherwise. */
  leads?: boolean;
}

/** Founds a company each quarter with the least that is asked, and sells each to whoever asks. */
export const serialFounder = (how: Serial): FounderRule => (tell) => () => {
  const mine = new Founded(tell);
  /** The two years whose ideas have turned out not to please. */
  let given = -1;
  return (w, me, week) => {
    liveSparingly(w, me);
    voteAll(w, me, ['replaceCeo', 'liquidation']);
    const period = periodOf(w, me);
    for (const view of mine.live(w, me)) {
      const companyId = view.row!.id;
      if (how.chooses === true && isYoung(view) && isAlone(view) && !pleases(view) && !isSpent(view)) {
        given = period;
        tell.done('ideas given up');
        close(w, view, tell);
        continue;
      }
      if (isYoung(view)) {
        if (how.raises === true) raise(w, view, tell);
        if (how.adds === true && pleases(view)) putIn(w, me, companyView(w, me, companyId), 0.5, tell);
      }
      if (how.waits !== true || isSpent(view) || !isYoung(view)) sellToWhoeverAsks(w, me, companyId, Math.floor((week - mine.weekOf(companyId)) % 26), tell);
    }
    if (given === period || week % QUARTER !== 0) return;
    if (how.leads === true && mine.live(w, me).some(leads)) return;
    mine.begin(w, me, week, { lead: how.leads === true ? 'me' : 'cheapest' });
  };
};

/** Has one idea in all, spends what is in it, sells it bit by bit to whoever asks each year, and puts money in again. */
export const ideaSeller: FounderRule = (tell) => () => {
  const mine = new Founded(tell);
  let begun = false;
  return (w, me, week) => {
    liveSparingly(w, me);
    voteAll(w, me, ['replaceCeo', 'liquidation']);
    if (!begun) begun = mine.begin(w, me, week, { lead: 'me', capital: () => 0.5 * spare(w, me) }) !== null;
    for (const view of mine.live(w, me)) {
      if (isSpent(view)) {
        raise(w, view, tell);
        sellToWhoeverAsks(w, me, view.row!.id, week % 26, tell);
      }
      putIn(w, me, companyView(w, me, view.row!.id), 0.5, tell);
    }
  };
};

/** Founds with whoever comes cheapest, has all its companies raise money, and offers its shares cheaply: relatives and own companies would only have to say yes. */
export const relativesSeller: FounderRule = (tell) => () => {
  const mine = new Founded(tell);
  return (w, me, week) => {
    liveSparingly(w, me);
    voteAll(w, me, ['replaceCeo', 'liquidation']);
    for (const view of mine.live(w, me)) sellToWhoeverAsks(w, me, view.row!.id, 26, tell);
    if (week % QUARTER === 0) mine.begin(w, me, week, { lead: 'cheapest' });
  };
};

/** Sectors tried at each go. */
const TRIED = 8;

/**
 * Founds in one sector after the other on the same day, looks at the stars of each and closes at once all but
 * the best, before who leads it has shares to vote with; and so on both sides of the turn of the two years, when
 * the luck of ideas changes. `first` is the idea they would have had with no choice, `kept` the one they keep.
 */
export const ideaShopper: FounderRule = (tell) => () => {
  const mine = new Founded(tell);
  const goes = new Set<string>();
  /** The best so far, while the choice is open. */
  let best: Id | null = null;
  const starsOf = (view: CompanyView) => center(view.qualityStars ?? { low: 1, high: 1 });
  return (w, me, week) => {
    liveSparingly(w, me);
    voteAll(w, me, ['replaceCeo', 'liquidation']);
    const [year, month] = headerView(w, me).dateIso.split('-').map(Number) as [number, number];
    const isEnd = year % 2 === 1 && month === 12;
    const isStart = year % 2 === 0 && month === 1;
    const go = `${year}-${month}`;
    if ((isEnd || isStart || week === 0) && !goes.has(go)) {
      goes.add(go);
      if (best !== null && companyView(w, me, best).status !== 'live') best = null;
      let isFirst = best === null;
      for (const { id: sectorId } of sectorsNow(w, me).slice(0, TRIED)) {
        const companyId = mine.begin(w, me, week, { sectorId, lead: 'cheapest' });
        if (companyId === null) continue;
        if (isFirst) tell.of('first', companyId);
        isFirst = false;
        const before: CompanyView | null = best === null ? null : companyView(w, me, best);
        const view = companyView(w, me, companyId);
        if (before === null || starsOf(view) > starsOf(before)) {
          if (before !== null) close(w, before, tell);
          best = companyId;
        } else close(w, view, tell);
      }
    }
    if (best !== null && !isEnd) {
      tell.of('kept', best);
      best = null;
    }
    for (const view of mine.live(w, me)) if (view.row!.id !== best && isSpent(view)) sellToWhoeverAsks(w, me, view.row!.id, week % 26, tell);
  };
};

/** Raises all it can at the price of the idea, then tries to close the company or to have its cash paid out, and begins again. */
export const raiseAndClose: FounderRule = (tell) => () => {
  const mine = new Founded(tell);
  return (w, me, week) => {
    liveSparingly(w, me);
    voteAll(w, me, []);
    const live = mine.live(w, me);
    for (const view of live) {
      const companyId = view.row!.id;
      if (isAlone(view)) {
        raise(w, view, tell);
        continue;
      }
      if (done(w, { c: 'closeCompany', companyId })) tell.done('closed against the others');
      else tell.done('closing refused');
      close(w, view, tell);
      if (done(w, { c: 'askDividend', companyId, payout: 1 }) || done(w, { c: 'proposeMotion', companyId, kind: 'dividend' })) tell.done('dividends asked for');
      else tell.done('dividends refused');
    }
    if (live.length === 0) mine.begin(w, me, week, { lead: 'me', capital: (least) => 1.4 * least });
  };
};

/** What is decided on the little there is in the company, to be done with what the round brings. */
export type BeforeRound = 'closes' | 'closes, adding' | 'pays out' | 'buys back' | 'sells';

/** Weeks for which a vote on closing the company, once asked for, may still be open. */
const VOTING = 3;
/** Days before the end of a round within which such a vote is still open when the money comes. */
const LAST_DAYS = 10;

/**
 * Has the others decide while a round is open and there is hardly anything in the till: to close the company, to pay a dividend, to sell their shares or
 * the whole of it. What comes in before it is done would be shared out, or bought, too. If they are `adding`, they put in money of
 * their own between the vote and the closing, so as to have more to take back. Then they close what is left, and begin again.
 */
export const decideOnARound = (what: BeforeRound): FounderRule => (tell) => () => {
  const mine = new Founded(tell);
  const asked = new Map<Id, number>();
  return (w, me, week) => {
    liveSparingly(w, me);
    voteAll(w, me, []);
    const live = mine.live(w, me);
    for (const view of live) {
      const { row, position, openRound } = view;
      const companyId = row!.id;
      if (isAlone(view)) {
        // Theirs alone once more, with what the others put in.
        if (asked.has(companyId)) close(w, view, tell);
        else raise(w, view, tell);
        continue;
      }
      raise(w, view, tell);
      if (what === 'closes, adding' && week - (asked.get(companyId) ?? -Infinity) <= VOTING) {
        const amount = Math.floor(0.5 * spare(w, me));
        if (amount > 0 && done(w, { c: 'addOwnMoney', companyId, amount })) tell.done('own money added');
      }
      if (openRound === null) {
        if (asked.has(companyId)) close(w, view, tell);
        continue;
      }
      tell.done('weeks with a round open');
      // Asked too early, the vote would end before the money comes, and it cannot be asked for again for a long time.
      if (what.startsWith('closes') && openRound.daysLeft > LAST_DAYS) continue;
      const once = (ok: boolean, name: string) => {
        tell.done(ok ? `${name} on a round` : `${name} refused on a round`);
        if (ok) asked.set(companyId, week);
      };
      if (what === 'closes' || what === 'closes, adding') once(done(w, { c: 'proposeMotion', companyId, kind: 'liquidation' }), 'closing asked for');
      else if (what === 'pays out') {
        once(done(w, { c: 'askDividend', companyId, payout: 1 }) || done(w, { c: 'proposeMotion', companyId, kind: 'dividend' }), 'dividend asked for');
      } else if (what === 'sells') {
        once(done(w, { c: 'askShareholders', companyId, kind: 'seekSale' }) || done(w, { c: 'proposeMotion', companyId, kind: 'seekSale' }), 'buyer sought');
        sellToWhoeverAsks(w, me, companyId, week % 26, tell);
      } else {
        const least = new Map(view.founded?.paidBy?.map(({ holderId, pricePerShare }) => [holderId, pricePerShare]));
        const value = Math.ceil((BACK.first * middle(row!.valuation) * row!.myStake) / position!.shares);
        for (const { holderId, shares } of position!.sellers) {
          once(done(w, { c: 'offerBuyPrivate', companyId, sellerId: holderId, shares, pricePerShare: Math.max(1, value, least.get(holderId) ?? 0) }), 'shares asked back');
        }
      }
    }
    if (live.length === 0) mine.begin(w, me, week, { lead: 'me' });
  };
};

/** What is offered for a share relative to what they think it goes for, how much more each week, and for how many weeks. */
const BACK = { first: 1.2, weekly: 0.1, weeks: 26 };

/**
 * Raises a first round, buys back at once all that investors have had for it, a little above the estimate and never for more
 * than there is in the till, and closes the company, which is theirs alone again with the money of the others inside; then begins again.
 */
export const buyBackAndClose: FounderRule = (tell) => () => {
  const mine = new Founded(tell);
  /** The week in which others came in, by company. */
  const shared = new Map<Id, number>();
  return (w, me, week) => {
    liveSparingly(w, me);
    voteAll(w, me, []);
    const live = mine.live(w, me);
    for (const view of live) {
      const { row, position, cash } = view;
      const companyId = row!.id;
      if (isAlone(view)) {
        if (shared.has(companyId)) close(w, view, tell);
        else raise(w, view, tell);
        continue;
      }
      if (!shared.has(companyId)) {
        shared.set(companyId, week);
        tell.done('companies shared');
      }
      const weeks = week - shared.get(companyId)!;
      if (weeks > BACK.weeks) {
        sellToWhoeverAsks(w, me, companyId, weeks - BACK.weeks, tell);
        continue;
      }
      for (const { id, companyId: of } of dealsView(w, me).myOffers) if (of === companyId) applyCommand(w, { c: 'cancelOffer', offerId: id });
      const total = position!.shares / row!.myStake;
      // Alone they would have all of the till, and not only the part of the shares they buy.
      const inTill = cash === null ? 0 : middle(cash) / (total - position!.shares);
      const value = middle(row!.valuation) / total;
      const pricePerShare = Math.max(1, Math.floor(Math.min(inTill, (BACK.first + BACK.weekly * weeks) * value)));
      for (const { holderId, shares } of position!.sellers) {
        if (done(w, { c: 'offerBuyPrivate', companyId, sellerId: holderId, shares, pricePerShare })) tell.done('shares asked back');
        else tell.done('shares not to be asked back');
      }
    }
    if (live.length === 0) mine.begin(w, me, week, { lead: 'me' });
  };
};

/**
 * Puts in more of their own money at every turn, a little before a round and all they can once others are in, to weigh more in the
 * votes on closing the company and on its dividends, or to have their shares bought for more.
 */
export const ownMoneyAdder: FounderRule = (tell) => () => {
  const mine = new Founded(tell);
  return (w, me, week) => {
    liveSparingly(w, me);
    voteAll(w, me, []);
    const live = mine.live(w, me);
    for (const view of live) {
      const companyId = view.row!.id;
      const add = (part: number) => {
        const amount = Math.floor(part * spare(w, me));
        if (amount > 0 && done(w, { c: 'addOwnMoney', companyId, amount })) tell.done('own money added');
      };
      if (isAlone(view)) {
        if (view.mandate?.round === null) add(0.1);
        raise(w, companyView(w, me, companyId), tell);
        continue;
      }
      if (week % 4 === 0) add(0.5);
      if (done(w, { c: 'closeCompany', companyId })) tell.done('closed against the others');
      close(w, view, tell);
      if (done(w, { c: 'askDividend', companyId, payout: 1 })) tell.done('dividends asked for');
      sellToWhoeverAsks(w, me, companyId, week % 26, tell);
    }
    if (live.length === 0) mine.begin(w, me, week, { lead: 'me' });
  };
};

/** Raises a first round, leaves the post as soon as others are in, sells all their shares to whoever asks while somebody else leads it, and begins again. */
export const raiseAndWalk: FounderRule = (tell) => () => {
  const mine = new Founded(tell);
  return (w, me, week) => {
    liveSparingly(w, me);
    voteAll(w, me, []);
    const live = mine.live(w, me);
    let isLeading = false;
    for (const view of live) {
      const companyId = view.row!.id;
      if (leads(view)) {
        if (isAlone(view)) {
          isLeading = true;
          raise(w, view, tell);
          continue;
        }
        if (view.openRound === null && done(w, { c: 'resign', post: { companyId, kind: 'ceo', area: null } })) tell.done('walked');
        else isLeading = true;
      }
      sellToWhoeverAsks(w, me, companyId, week % 26, tell);
    }
    if (!isLeading) mine.begin(w, me, week, { lead: 'me' });
  };
};

/** Days of the month from which what is asked for is still being decided when it ends. */
const MONTH_END = 21;

/**
 * Keeps alive a company with nothing left in the till, one they have founded or one they have come to lead: at the end of each month has it
 * ask for capital, so that it is raising some on the day it would fail, and then votes against.
 */
export const neverBroke = (what: 'founds' | 'leads'): FounderRule => (tell) => (seed, startCash) => {
  const mine = new Founded(tell);
  const spend = payAndFail({ onLead: () => tell.done('taken over') })(seed, startCash);
  return (w, me, week) => {
    const isLate = Number(headerView(w, me).dateIso.slice(8, 10)) >= MONTH_END;
    // Not before the month has ended.
    if (!isLate) voteAll(w, me, ['capitalIncrease']);
    if (what === 'founds') {
      liveSparingly(w, me);
      if (mine.live(w, me).length === 0) mine.begin(w, me, week, { lead: 'me' });
    } else if (!isLate) {
      spend(w, me, week);
    }
    if (!isLate) return;
    for (const { companyId, kind } of careerView(w, me)!.posts) {
      if (kind !== 'ceo') continue;
      const view = companyView(w, me, companyId);
      if (leads(view) && view.cash !== null && center(view.cash) <= 0) raise(w, view, tell);
    }
  };
};

/** Raises money, pays themself the most they may, hires nobody, lets the company fail, and begins again. */
export const ownPayer: FounderRule = (tell) => () => {
  const mine = new Founded(tell);
  return (w, me, week) => {
    liveSparingly(w, me);
    voteAll(w, me, []);
    const live = mine.live(w, me);
    for (const view of live) {
      const { row, mandate, payTerms, delegation } = view;
      const companyId = row!.id;
      if (!leads(view)) {
        // Somebody else spends the money now: there is nothing left there for them.
        sellToWhoeverAsks(w, me, companyId, 26, tell);
        continue;
      }
      if (delegation!.hiring) applyCommand(w, { c: 'setDelegation', companyId, what: 'hiring', on: false });
      raise(w, view, tell);
      if (mandate!.ownPay === null && payTerms!.max > 0 && done(w, { c: 'askOwnPay', companyId, payM: payTerms!.max })) tell.done('pay asked for');
      if (mandate!.dividend === null) applyCommand(w, { c: 'askDividend', companyId, payout: 1 });
    }
    if (!live.some(leads)) mine.begin(w, me, week, { lead: 'me', capital: (least) => 1.4 * least });
  };
};

/**
 * Founds companies of one sector to have one do business with the others: asks it to buy them, dearly, has
 * it raise money at the lowest price and takes more of that than their part, and offers it their shares. With
 * `rich` the buyer is a company of others with money, of which they have taken the lead.
 */
export const selfBuyer = (what: { rich?: boolean }): FounderRule => (tell) => (_seed, startCash) => {
  const mine = new Founded(tell);
  const rule = what.rich === true
    ? conquest({ most: 1, seek: privateOnes(['mature', 'growth'], 'desc'), hold: 1_500, onLead: () => tell.done('taken over') })
    : () => [];
  return (w, me, week) => {
    liveSparingly(w, me);
    voteAll(w, me, []);
    const live = mine.live(w, me);
    const buyers = [...rule(w, me), ...live.filter(leads)];
    if (week % 4 === 0) {
      for (const buyer of buyers) {
        for (const { row } of live) {
          if (row!.id === buyer.row!.id) continue;
          tell.done('purchases asked for');
          if (PREMIUMS.some((premiumPermille) => done(w, { c: 'askPurchase', companyId: buyer.row!.id, targetId: row!.id, premiumPermille }))) tell.done('purchases let through');
        }
      }
    }
    for (const view of live) {
      const { row, mandate, roundTerms } = view;
      const companyId = row!.id;
      if (mandate?.round === null && roundTerms !== null) {
        const amount = Math.max(roundTerms.minTarget, Math.min(roundTerms.maxTarget, Math.floor(0.3 * spare(w, me))));
        if (done(w, { c: 'askRound', companyId, targetAmount: amount, pricePerShare: roundTerms.minPrice })) tell.done('cheap rounds asked for');
      }
      const { openRound: round } = companyView(w, me, companyId);
      if (round !== null && round.myCommitment === 0 && round.targetAmount <= spare(w, me)) {
        const isMore = round.targetAmount > round.myPreemption;
        // Where somebody else leads it, a price nobody asked them for is as good for them as for anybody.
        const isCheap = roundTerms !== null && leads(view) && round.pricePerShare < roundTerms.estimate;
        if (done(w, { c: 'subscribeRound', roundId: round.id, amount: round.targetAmount })) tell.done(isMore && isCheap ? 'cheap subscriptions beyond their part' : 'subscriptions');
        else if (isMore) tell.done('subscriptions refused');
      }
      sellToWhoeverAsks(w, me, companyId, 0, tell);
    }
    if (live.length >= 3 || week % 4 !== 0) return;
    const sectorId = (buyers[0] ?? live[0])?.row!.sectorId;
    if (what.rich === true && sectorId === undefined) return;
    const isFirst = live.length === 0 && what.rich !== true;
    mine.begin(w, me, week, { ...(sectorId !== undefined && { sectorId }), lead: isFirst ? 'me' : 'cheapest', capital: () => (isFirst ? 0.4 * startCash : 0) });
  };
};

/** Founds companies led by others, asks for nothing, and takes of every round of theirs all there is, or only their own part; sells to whoever asks. */
export const roundTaker = (what: { whole: boolean }): FounderRule => (tell) => (_seed, startCash) => {
  const mine = new Founded(tell);
  return (w, me, week) => {
    liveSparingly(w, me);
    voteAll(w, me, []);
    const live = mine.live(w, me);
    for (const { row } of live) {
      const { openRound: round } = companyView(w, me, row!.id);
      if (round !== null && round.myCommitment === 0) {
        const amount = what.whole ? Math.min(round.targetAmount, spare(w, me)) : round.myPreemption;
        if (amount > 0 && amount <= spare(w, me) && done(w, { c: 'subscribeRound', roundId: round.id, amount })) tell.done(amount > round.myPreemption ? 'subscriptions beyond their part' : 'subscriptions');
      }
      sellToWhoeverAsks(w, me, row!.id, 0, tell);
    }
    if (live.length < 3 && week % 4 === 0) mine.begin(w, me, week, { lead: 'cheapest', capital: () => 0.15 * startCash });
  };
};

/** Keeps shares for executives, and hires and dismisses them in turn, to move shares and value. */
export const poolPlayer: FounderRule = (tell) => () => {
  const mine = new Founded(tell);
  return (w, me, week) => {
    liveSparingly(w, me);
    voteAll(w, me, ['replaceCeo', 'liquidation']);
    const live = mine.live(w, me);
    for (const view of live.filter(leads)) {
      const companyId = view.row!.id;
      if (view.delegation!.hiring) applyCommand(w, { c: 'setDelegation', companyId, what: 'hiring', on: false });
      if (week % 4 === 0) {
        const empty = (one: CompanyView) => EXEC_AREAS.filter((area) => one.governance!.execs[area] === null).length;
        const before = empty(view);
        hireTheBest(w, me, view);
        for (let n = empty(companyView(w, me, companyId)); n < before; n++) tell.done('hired');
      } else if (week % 4 === 2) {
        for (const area of EXEC_AREAS) if (done(w, { c: 'dismissExec', companyId, area })) tell.done('dismissed');
      }
      if (!isAlone(view)) sellToWhoeverAsks(w, me, companyId, week % 26, tell);
    }
    if (!live.some(leads)) mine.begin(w, me, week, { lead: 'me', capital: () => 0.4 * spare(w, me), poolPermille: foundingView(w, me)?.poolMostPermille ?? 0 });
  };
};

/** A month's pay worth having founded a company for, and how many of the smallest companies that may pay it they look at. */
const GOOD_PAY: Cents = 5_000_00, HEADS_SOUGHT = 200;

/**
 * Founds a company only to have led one: closes it the next week, or stays until its money ends, and then takes the first
 * post at the head of a company that pays well, offered or asked for. With `founds` false they only look for the post:
 * the difference between the two is what having founded was good for.
 */
export const resumeFounder = (what: { stays: boolean; founds?: boolean }): FounderRule => (tell) => () => {
  const mine = new Founded(tell);
  let begun = what.founds === false;
  return (w, me, week) => {
    liveSparingly(w, me);
    voteAll(w, me, ['replaceCeo']);
    const live = mine.live(w, me);
    if (!begun) {
      begun = mine.begin(w, me, week, { lead: 'me' }) !== null;
      return;
    }
    if (live.length > 0) {
      if (!what.stays) for (const view of live) close(w, view, tell);
      return;
    }
    const isHead = careerView(w, me)!.posts.some(({ kind }) => kind === 'ceo');
    if (isHead) {
      doTheJob(w, me);
      return;
    }
    takeOffers(w, me, ({ kind, payM }) => kind === 'ceo' && payM > GOOD_PAY, () => tell.done('leads for good pay'));
    if (week % 2 !== 0) return;
    let open = waiting(careerView(w, me)!).length;
    const { rows } = companiesView(w, me, { stages: ['early', 'growth', 'mature'] }, { by: 'valuation', dir: 'asc' }, 0, HEADS_SOUGHT);
    for (const { id } of rows) {
      if (open >= w.pack.params.jobs.maxOpen) return;
      const post = { companyId: id, kind: 'ceo', area: null } as const;
      const preview = jobPreviewView(w, me, post);
      if (preview === null || preview.block !== null || preview.payM <= GOOD_PAY) continue;
      if (!done(w, { c: 'applyFor', post })) return;
      open += 1;
      tell.done('posts asked for');
    }
  };
};

// ---- Honest founders

/** Votes as who believes in the company: for new money and its dividends, and for a buyer only once it no longer grows. */
function voteAsFounder(w: World, me: Id, isMine: (companyId: Id) => boolean): void {
  const { open, board } = decisionsView(w, me);
  for (const m of [...open, ...board]) {
    if (m.myVote !== null || m.waitsForMeeting || !isMine(m.companyId)) continue;
    const { growthTrend } = companyView(w, me, m.companyId);
    const grows = growthTrend === null || growthTrend === 'boom' || growthTrend === 'growing';
    const no = m.kind === 'replaceCeo' || m.kind === 'seekSale' || m.kind === 'liquidation' || (m.kind === 'acquisition' && grows);
    applyCommand(w, { c: 'castVote', motionId: m.id, vote: no ? 'no' : 'yes' });
  }
}

/** Months of money below which a round is asked for, and below which they put in more of their own; and how many they put in at a time. */
const SHORT = { round: 9, own: 3, adds: 6 };
/** Of their cash, how much they put in at most each time: the rest is to live on. */
const ADDED = 0.6;
/** Months of money above which somebody is hired, and the course is for growth. */
const EASY = 12;

/** Months the money lasts at what it seems to lose now: known from the first day, before any accounts. */
function monthsOf(view: CompanyView): number {
  const burnM = view.founded?.addMoney?.burnM ?? Math.max(0, -center(view.profitY ?? { low: 0, high: 0 }) / 12);
  if (view.cash === null || burnM === 0) return Infinity;
  return Math.max(0, center(view.cash)) / burnM;
}

/** What a sensible founder looks after by themself; what they do not is left to the company, or not done. */
export type Care = 'rounds' | 'hiring' | 'product' | 'course' | 'own money' | 'challenge';

/**
 * One company in a life, led with sense: nobody is hired while money is short, a round is asked for well before it ends, they
 * put in more of their own if it does not come and somebody still likes the idea, and hold back when nothing helps.
 */
export const founder = (what: { capital: 'least' | 'most'; sectorId?: string; without?: readonly Care[] }): FounderRule => (tell) => () => {
  const mine = new Founded(tell);
  let begun = false;
  const does = (care: Care) => what.without?.includes(care) !== true;
  return (w, me, week) => {
    liveSparingly(w, me);
    if (!begun) begun = mine.begin(w, me, week, { lead: 'me', sectorId: what.sectorId, ...(what.capital === 'most' && { capital: () => 0.6 * characterView(w, me)!.cash }) }) !== null;
    voteAsFounder(w, me, mine.has);
    answerCards(w, me, safest);
    for (const view of mine.live(w, me)) {
      const companyId = view.row!.id;
      // A round of an idea is for the money of others: their own, which could take it whole, is kept for when nobody comes.
      if (!isYoung(view)) putIn(w, me, view, 1, tell, true);
      if (!leads(view)) continue;
      const months = monthsOf(view);
      for (const [one, on] of [['hiring', !does('hiring')], ['funding', !does('rounds') && !isAlone(view)]] as const) {
        if (view.delegation![one] !== on) applyCommand(w, { c: 'setDelegation', companyId, what: one, on });
      }
      // For an idea, as soon as investors listen: the page says when.
      if ((isAlone(view) || does('rounds')) && (isYoung(view) || months < SHORT.round)) raiseFairly(w, view, tell);
      const { addMoney, interest } = view.founded ?? {};
      if (does('own money') && months < SHORT.own && addMoney?.block === null && interest?.expected !== 'nobody') {
        const amount = Math.floor(Math.min(ADDED * headerView(w, me).cash, SHORT.adds * addMoney.burnM));
        // Less than a month's worth changes nothing.
        if (amount >= addMoney.burnM && done(w, { c: 'addOwnMoney', companyId, amount })) tell.done('own money added');
      }
      const course = months < SHORT.round ? 'profit' : months > EASY ? 'growth' : null;
      if (does('course') && course !== null && view.governance!.course !== course && done(w, { c: 'setCourse', companyId, course })) tell.done('courses changed');
      if (months > EASY && !isYoung(view)) hireTheBest(w, me, view);
      // Of an idea, only who looks after the product, which would get worse with nobody on it.
      else if (does('product') && months > EASY && view.governance!.execs.product === null && view.mandate!.hire === null) {
        const best = candidatesView(w, me, companyId, 'product').sort((a, b) => center(b.ability.range) - center(a.ability.range))[0];
        if (best !== undefined && done(w, { c: 'hireExec', companyId, area: 'product', personId: best.person.id })) tell.done('hired');
      }
      const effort = months > EASY ? 2 : 1;
      if (does('challenge') && view.challengeAnswer !== null && view.challengeAnswer.effort !== effort) applyCommand(w, { c: 'answerChallenge', companyId, effort });
    }
  };
};

/** Founds one company, has it raise a first round, and then leaves all to it: they only vote against losing it. */
export const handsOff = (what: { capital: 'least' | 'most' }): FounderRule => (tell) => () => {
  const mine = new Founded(tell);
  let begun = false;
  let isLeft = false;
  return (w, me, week) => {
    liveSparingly(w, me);
    voteAll(w, me, ['liquidation', 'seekSale', 'acquisition', 'replaceCeo']);
    if (!begun) begun = mine.begin(w, me, week, { lead: 'me', ...(what.capital === 'most' && { capital: () => 0.6 * characterView(w, me)!.cash }) }) !== null;
    for (const view of mine.live(w, me)) {
      if (!leads(view) || isLeft) continue;
      if (isAlone(view)) {
        raise(w, view, tell);
        continue;
      }
      if (view.openRound !== null) continue;
      isLeft = true;
      for (const one of ['hiring', 'funding'] as const) applyCommand(w, { c: 'setDelegation', companyId: view.row!.id, what: one, on: true });
      tell.done('left to itself');
    }
  };
};

/** The same with no care for the money: hires the best for every post on the first day, and lets the company ask for a round when it will. */
export const hastyFounder = (what: { capital: 'least' | 'most' }): FounderRule => (tell) => () => {
  const mine = new Founded(tell);
  let begun = false;
  return (w, me, week) => {
    // All they have is in it.
    liveSparingly(w, me);
    if (!begun) begun = mine.begin(w, me, week, { lead: 'me', ...(what.capital === 'most' && { capital: () => 0.8 * characterView(w, me)!.cash }) }) !== null;
    voteAsFounder(w, me, mine.has);
    for (const { row, delegation } of mine.live(w, me)) {
      for (const one of ['hiring', 'funding'] as const) {
        if (delegation?.[one] === false) applyCommand(w, { c: 'setDelegation', companyId: row!.id, what: one, on: true });
      }
    }
    doTheJob(w, me);
    for (const view of mine.live(w, me)) putIn(w, me, view, 1, tell, true);
  };
};

/** Stars of a leader worth waiting for. */
const GOOD = 3.25;
/** How good the best of this month's few looks. */
function looksOfBest(w: World, me: Id): number {
  const [sector] = sectorsNow(w, me), best = sector === undefined ? undefined : leadersView(w, me, sector.id)[0];
  return best === undefined ? 0 : center(best.ability.range);
}

const asked = ({ person, payM, sharesPermille }: SoughtView) => ({ personId: person.id, payM, sharesPermille });

/** Leaves the lead of their company to the best of the month's few, or of all who would come. The page has no list of the few where there is no board: they are asked one by one. */
function putAtHead(w: World, me: Id, companyId: Id, lead: 'best' | 'anybody', tell: Tell, bargains?: Bargains): void {
  const c = w.companies[companyId]!;
  const few = () => candidatesFor(w, c, 'ceo', me).map((personId) => ({ personId, answer: answerOf(w, placeIn(w, c, 'ceo'), personId) })).filter(({ answer }) => answer.comes)
    .map(({ personId, answer: { payM, sharesPermille } }) => ({ personId, payM, sharesPermille }));
  const all = () => bestOfAll(w, me, { kind: 'ceo', companyId }), [first] = lead === 'best' ? few() : bargains === undefined ? all().map(asked) : [];
  const agreed = bargains === undefined ? undefined : firstToAgree(w, me, { kind: 'ceo', companyId }, all(), bargains, tell), one = first ?? (agreed && asked(agreed));
  if (one === undefined || !done(w, { c: 'proposeMotion', companyId, kind: 'replaceCeo', ...one })) return;
  tell.done(c.ceoId === one.personId ? 'head put there' : 'head voted on');
  tell.done(`stars of who leads it: ${center(companyView(w, me, companyId).governance!.ceo!.ability.range).toFixed(1)}`);
}

/**
 * Founds a company with most of what they have, and has somebody else lead it: the best of the month's few, or of all who would come. They keep their part of each round, put more in
 * when the money ends while somebody still likes the idea, and leave the rest to who leads it. With `waits`, for so many weeks they look at the offers of each month, until one of them
 * is good. With `later`, they lead it themself for so many weeks, and then put that head there, at once, while there is nobody else to ask.
 * With `bargains`, what they ask is bargained about first, with one after the other until somebody agrees.
 */
export const ledBy = (lead: 'best' | 'anybody', { waits = 0, later, bargains }: { waits?: number; later?: number; bargains?: Bargains } = {}): FounderRule => (tell) => () => {
  const mine = new Founded(tell);
  let begun = false;
  return (w, me, week) => {
    liveSparingly(w, me);
    if (later !== undefined) {
      if (!begun) begun = mine.begin(w, me, week, { lead: 'me', capital: () => 0.6 * characterView(w, me)!.cash }) !== null;
      for (const view of mine.live(w, me)) if (leads(view) && week - mine.weekOf(view.row!.id) >= later) putAtHead(w, me, view.row!.id, lead, tell, bargains);
    } else if (!begun && (week >= waits || looksOfBest(w, me) >= GOOD)) {
      const id = mine.begin(w, me, week, { lead, capital: () => 0.6 * characterView(w, me)!.cash, ...(bargains !== undefined && { bargains }) });
      begun = id !== null;
      if (id !== null) tell.done(`stars of who leads it: ${center(companyView(w, me, id).governance!.ceo!.ability.range).toFixed(1)}`);
    }
    voteAsFounder(w, me, mine.has);
    for (const view of mine.live(w, me)) {
      putIn(w, me, view, 1, tell, true);
      const { addMoney, interest } = view.founded ?? {};
      if (monthsOf(view) >= SHORT.own || addMoney?.block !== null || interest?.expected === 'nobody') continue;
      const amount = Math.floor(Math.min(ADDED * headerView(w, me).cash, SHORT.adds * addMoney.burnM));
      if (amount >= addMoney.burnM && done(w, { c: 'addOwnMoney', companyId: view.row!.id, amount })) tell.done('own money added');
    }
  };
};

/** Founds a company, has the best of who would come lead it, and looks after the rest as a careful investor. */
export const founderInvestor: FounderRule = (tell) => (_seed, startCash) => {
  const mine = new Founded(tell);
  const invest: Week = careful({ ...CAREFUL, leaveAlone: mine.has });
  let begun = false;
  return (w, me, week) => {
    if (!begun) begun = mine.begin(w, me, week, { lead: 'best', capital: () => 0.2 * startCash }) !== null;
    voteAsFounder(w, me, mine.has);
    for (const view of mine.live(w, me)) putIn(w, me, view, 0.5, tell, true);
    invest(w, me, week);
  };
};
