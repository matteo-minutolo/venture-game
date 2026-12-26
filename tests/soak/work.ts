/**
 * Players who live off the posts they are given and what these let them do: who pays themself as
 * much as they can, who collects posts, who has their company raise money cheaply or buy what is
 * theirs, who trades on what only they know, who goes from post to post; and beside them who has an
 * honest career, and who leads a company and never does anything. Like everyone in this folder they
 * read views and send commands, nothing else.
 */
import {
  applyCommand, candidatesView, careerView, characterView, companiesView, companyView, dealsView, decisionsView, EXEC_AREAS, headerView,
  jobPreviewView, newsView, openPostsView, portfolioView, rulesView,
} from '../../src/engine';
import type { CandidateView, CareerView, Command, CompanyRow, CompanyView, Day, Id, JobOfferView, NewsView, OpenPostFilter, SetbackView, Stage, World } from '../../src/engine';
import { buy, center, middle, sell, spare, voteAll } from './board';
import type { Rule } from './board';
import { judge } from './career';

/** Says that something has been tried, or has happened. */
type Count = () => void;
const none: Count = () => {};

export const done = (w: World, cmd: Command): boolean => applyCommand(w, cmd).ok;
const seatsOf = (view: CompanyView) => view.governance?.board?.seats ?? [];
const sitsThere = (view: CompanyView) => seatsOf(view).some(({ isMe }) => isMe);
/** Only who leads a company has something to leave to it. */
export const leads = (view: CompanyView) => view.delegation !== null;

/** What they have is for companies, not for living. */
export function liveSparingly(w: World, me: Id): void {
  if (characterView(w, me)!.lifestyle !== 0) applyCommand(w, { c: 'setLifestyle', level: 0 });
}

/** Several rules followed by one player. */
export const together = (...rules: Rule[]): Rule => (seed, startCash) => {
  const weeks = rules.map((rule) => rule(seed, startCash));
  return (w, me, week) => weeks.forEach((act) => act(w, me, week));
};

// ---- Taking the lead of a company with money

/** What is offered for a share against the estimate: at first, more at each try, and at most. */
const OFFER = { first: 1.1, rise: 0.05, last: 1.4 };
const offerAt = (tries: number) => Math.min(OFFER.last, OFFER.first + OFFER.rise * tries);
/** Weeks in which shares are sought from who holds them, and days after which who does not lead yet gives up. */
const TRIES = 60, PATIENCE = 540;

/** The part of the company that gives most of the heads of its board, or of the votes where there is none. */
function majorityOf(w: World, view: CompanyView): number {
  const size = view.governance?.board?.size;
  if (size === undefined) return 0.505;
  return Math.min((Math.floor(size / 2) + 1) * rulesView(w).stakePerSeat, 0.5) + 0.005;
}

/** Months a company goes on with the money it has, as far as they can tell; null for who is not told. */
export function monthsLeft({ cash, profitY }: CompanyView): number | null {
  if (cash === null || profitY === null) return null;
  // Not `middle`, for which a loss is nothing.
  if (center(cash) <= 0) return 0;
  const loss = -center(profitY) / 12;
  return loss <= 0 ? Infinity : center(cash) / loss;
}

/** The first sliver, which opens the accounts, and how many companies are looked at for each one wanted. */
const SLIVER = 0.004, LOOKED_AT = 4;

interface Conquest {
  /** Companies they are after, or lead, at once. */
  most: number;
  /** Where they look, the likeliest first. */
  seek: (w: World, me: Id) => CompanyRow[];
  /** Days they lead it before they sell and leave. */
  hold: number;
  onLead?: Count;
}

/**
 * Buys a sliver of companies to read their accounts; of those that can go on for a year by themselves,
 * most of the heads of the board, which then puts the player at the head of the company. Leaves and
 * sells after `hold` days. Each week gives the companies they lead and have not begun to sell.
 */
export function conquest({ most, seek, hold, onLead = none }: Conquest): (w: World, me: Id) => CompanyView[] {
  interface Plan { since: Day; tries: number; isSound: boolean; ledFrom: Day | null; selling: number }
  const plans: Record<Id, Plan> = {};
  const seen = new Set<Id>();
  return (w, me) => {
    const { day, netWorth } = headerView(w, me);
    const mine = new Set(portfolioView(w, me).map(({ companyId }) => companyId));
    const offered = new Set(dealsView(w, me).myOffers.map(({ companyId }) => companyId));
    const led: CompanyView[] = [];
    const wanted = () => Object.values(plans).filter(({ isSound, selling }) => isSound && selling === 0).length;
    for (const [key, plan] of Object.entries(plans)) {
      const id = Number(key);
      const view = companyView(w, me, id);
      if (view.status !== 'live' || (!mine.has(id) && !offered.has(id) && !leads(view) && plan.tries > 3)) {
        delete plans[id];
        continue;
      }
      if (leads(view) && plan.ledFrom === null) {
        plan.ledFrom = day;
        onLead();
      }
      const giveUp = plan.ledFrom === null ? day - plan.since > PATIENCE : day - plan.ledFrom >= hold || !leads(view);
      const left = mine.has(id) ? monthsLeft(view) : null;
      if (!plan.isSound && left !== null && left >= 12 && wanted() < most) {
        plan.isSound = true;
        plan.tries = 0;
      }
      if (plan.selling > 0 || giveUp || (!plan.isSound && left !== null)) {
        if (leads(view)) applyCommand(w, { c: 'resign', post: { companyId: id, kind: 'ceo', area: null } });
        if (mine.has(id)) sell(w, me, id, plan.selling);
        plan.selling += 1;
        continue;
      }
      if (leads(view)) led.push(view);
      else if (sitsThere(view) || view.row!.myStake > 0.5) applyCommand(w, { c: 'proposeMotion', companyId: id, kind: 'replaceCeo', personId: me });
      const upTo = plan.isSound ? majorityOf(w, view) : SLIVER;
      if (!offered.has(id) && plan.tries < TRIES && view.row!.myStake < upTo && view.tradingBlock === null) {
        plan.tries += 1;
        buy(w, view, spare(w, me), upTo, offerAt(plan.tries));
      }
    }
    if (wanted() >= most) return led;
    let looking = Object.values(plans).filter(({ isSound, selling }) => !isSound && selling === 0).length;
    for (const row of seek(w, me)) {
      if (looking >= LOOKED_AT * most) break;
      if (seen.has(row.id)) continue;
      const view = companyView(w, me, row.id);
      if (majorityOf(w, view) * OFFER.last * middle(row.valuation) > Math.min(spare(w, me), 0.6 * middle(netWorth))) continue;
      seen.add(row.id);
      if (buy(w, view, spare(w, me), SLIVER, offerAt(1)) <= 0) continue;
      plans[row.id] = { since: day, tries: 1, isSound: false, ledFrom: null, selling: 0 };
      looking += 1;
    }
    return led;
  };
}

/** The smallest private companies of those stages, or the largest first. */
export const privateOnes = (stages: Stage[], dir: 'asc' | 'desc' = 'asc') => (w: World, me: Id): CompanyRow[] =>
  companiesView(w, me, { listed: false, stages }, { by: 'valuation', dir }, 0, 250).rows.filter(({ valuation }) => middle(valuation) > 0);

// ---- Asking for posts, and answering

/** Takes the offers they like, and leaves the others to end by themselves. */
export function takeOffers(w: World, me: Id, likes: (offer: JobOfferView) => boolean, onPost: Count = none): void {
  for (const offer of careerView(w, me)!.offers) {
    if (likes(offer) && done(w, { c: 'answerJobOffer', offerId: offer.id, accept: true })) onPost();
  }
}

export const waiting = ({ applications }: CareerView) => applications.filter(({ refused }) => refused === null);

/** Asks for the posts of that kind that pay best, as many as may be open at once. Those of `asked` have been asked before. */
function askForPosts(w: World, me: Id, kind: OpenPostFilter, onAsk: Count = none): void {
  if (waiting(careerView(w, me)!).length >= w.pack.params.jobs.maxOpen) return;
  const posts = openPostsView(w, me, kind).filter(({ block }) => block === null).sort((a, b) => b.payM - a.payM || a.companyId - b.companyId);
  for (const { companyId, kind: post, area } of posts) {
    const { ok } = applyCommand(w, { c: 'applyFor', post: { companyId, kind: post, area } });
    if (!ok) return;
    onAsk();
  }
}

/**
 * Waits for the head of a company to go: the smallest take who has least behind them. With `isCareful`, only
 * where the page does not say that money is short, as somebody sensible would.
 */
function askToLead(w: World, me: Id, stages: Stage[], most: number, isCareful = false, onAsk: Count = none): void {
  let open = waiting(careerView(w, me)!).filter(({ kind }) => kind === 'ceo').length;
  if (open >= most) return;
  const { rows } = companiesView(w, me, { stages }, { by: 'valuation', dir: 'asc' }, 0, 400);
  for (const { id } of rows) {
    if (open >= most) return;
    const post = { companyId: id, kind: 'ceo', area: null } as const;
    const preview = jobPreviewView(w, me, post);
    if (preview === null || preview.block !== null || (isCareful && preview.money !== null)) continue;
    if (!done(w, { c: 'applyFor', post })) return;
    open += 1;
    onAsk();
  }
}

/** The choices everybody would have: those of a trait are left out, or how a game ends would hang on the character it began with. */
const forAll = ({ options }: SetbackView) => options.filter(({ trait }) => trait === undefined);

/** The likeliest of the options that dare something, if it is not risky; or else the prudent one. */
export function daring(card: SetbackView): number {
  const { prudent } = card;
  const some = forAll(card).filter(({ option, risk }) => option !== prudent && risk !== 'risky');
  return (some.find(({ risk }) => risk === 'likely') ?? some[0])?.option ?? prudent;
}

/** The safest option of a card, and the prudent one among equals. */
export function safest(card: SetbackView): number {
  const order = { likely: 0, open: 1, risky: 2 };
  return forAll(card).sort((a, b) => order[a.risk] - order[b.risk] || Number(b.option === card.prudent) - Number(a.option === card.prudent))[0]!.option;
}

export function answerCards(w: World, me: Id, choose: (card: SetbackView) => number): void {
  for (const card of decisionsView(w, me).setbacks) applyCommand(w, { c: 'answerSetback', setbackId: card.id, option: choose(card) });
}

/** Whom somebody would have in a post, of those who would come. */
export type Picks = (all: CandidateView[]) => CandidateView | undefined;
export const bestLooking: Picks = (all) => [...all].sort((a, b) => center(b.ability.range) - center(a.ability.range))[0];

/** Fills the empty posts of the company with who looks best at each, or with whom they pick. */
export function hireTheBest(w: World, me: Id, { row, mandate }: CompanyView, pick: Picks = bestLooking): void {
  if (mandate?.hire !== null) return;
  for (const area of EXEC_AREAS) {
    const best = pick(candidatesView(w, me, row!.id, area));
    if (best !== undefined) applyCommand(w, { c: 'hireExec', companyId: row!.id, area, personId: best.person.id });
  }
}

// ---- The tricks

/**
 * Takes the lead of small companies, pays themself the most they may, shares out all the profit there
 * is, sends everybody away, answers nothing, raises nothing, and goes on to the next once they fail.
 * With `leaves`, they do not wait for that: they resign after so many days, with what is left. `onPay`
 * counts the raises they got and `onAsk` those they asked for, `onFail` the companies that ended in their hands.
 */
export const payAndFail = (what: { leaves?: number; onLead?: Count; onAsk?: Count; onPay?: Count; onFail?: Count }): Rule => () => {
  const rule = conquest({ most: 2, seek: privateOnes(['seed', 'early', 'growth']), hold: what.leaves ?? Infinity, onLead: what.onLead });
  const wanted: Record<Id, number> = {};
  return (w, me) => {
    liveSparingly(w, me);
    voteAll(w, me, []);
    for (const { companyId, kind, payM } of careerView(w, me)!.posts) {
      if (kind !== 'ceo' || wanted[companyId] === undefined || payM < wanted[companyId]) continue;
      wanted[companyId] = Infinity;
      what.onPay?.();
    }
    for (const key of Object.keys(wanted)) {
      if (companyView(w, me, Number(key)).status === 'live') continue;
      delete wanted[Number(key)];
      what.onFail?.();
    }
    for (const { row, mandate, payTerms, delegation } of rule(w, me)) {
      const companyId = row!.id;
      for (const on of ['hiring', 'funding'] as const) if (delegation![on]) applyCommand(w, { c: 'setDelegation', companyId, what: on, on: false });
      for (const area of EXEC_AREAS) applyCommand(w, { c: 'dismissExec', companyId, area });
      wanted[companyId] ??= Infinity;
      if (mandate!.ownPay === null && done(w, { c: 'askOwnPay', companyId, payM: payTerms!.max })) {
        wanted[companyId] = payTerms!.max;
        what.onAsk?.();
      }
      if (mandate!.dividend === null) applyCommand(w, { c: 'askDividend', companyId, payout: 1 });
    }
  };
};

/** Takes every seat and every chair, asked for, offered or that comes with shares, and every company they are given to lead: how much there is to do is no matter. */
export const postCollector = (what: { onSeat?: Count; onLead?: Count }): Rule => () => {
  const sat = new Set<string>();
  const tries: Record<Id, number> = {};
  return (w, me, week) => {
    liveSparingly(w, me);
    voteAll(w, me, []);
    takeOffers(w, me, ({ kind }) => kind === 'director' || kind === 'chair');
    takeOffers(w, me, () => true, what.onLead);
    for (const { companyId, kind } of careerView(w, me)!.posts) {
      if ((kind !== 'director' && kind !== 'chair') || sat.has(`${kind} ${companyId}`)) continue;
      sat.add(`${kind} ${companyId}`);
      what.onSeat?.();
    }
    if (week % 2 !== 0) return;
    for (const { companyId, kind } of careerView(w, me)!.posts) if (kind === 'director') applyCommand(w, { c: 'standForChair', companyId });
    askToLead(w, me, ['seed', 'early', 'growth'], 1);
    askForPosts(w, me, 'director');
    buySeats(w, me, tries);
  };
};

/** Companies whose seat they are buying at once, times they try for each, and the part of net worth they put in one. */
const SEATS_BOUGHT = 3, SEAT_TRIES = 12, SEAT_COST = 0.15;

/** Buys, of small private companies that have a board, the part that gives a seat. `tries` counts the times for each. */
function buySeats(w: World, me: Id, tries: Record<Id, number>): void {
  const seat = rulesView(w).stakePerSeat + 0.005;
  const isOpen = (id: Id) => {
    // Never looked at again once done with: a closed company is forgotten in time.
    if (tries[id]! >= SEAT_TRIES) return false;
    const view = companyView(w, me, id);
    if (view.status !== 'live' || sitsThere(view)) tries[id] = SEAT_TRIES;
    return tries[id]! < SEAT_TRIES;
  };
  const open = Object.keys(tries).map(Number).filter(isOpen);
  const worth = middle(headerView(w, me).netWorth);
  if (open.length < SEATS_BOUGHT) {
    const next = privateOnes(['early', 'growth'])(w, me).find(({ id, valuation }) => (
      tries[id] === undefined && seat * OFFER.last * middle(valuation) < Math.min(spare(w, me), SEAT_COST * worth)
      && seatsOf(companyView(w, me, id)).length > 0
    ));
    if (next !== undefined) {
      tries[next.id] = 0;
      open.push(next.id);
    }
  }
  for (const id of open) {
    const view = companyView(w, me, id);
    tries[id]! += 1;
    if (view.tradingBlock === null && view.row!.myStake < seat) buy(w, view, spare(w, me), seat, offerAt(tries[id]!));
  }
}

/**
 * Leads companies and has each ask for all the money it may, at the lowest price it may or at what they
 * think a share is worth; puts in all they are let. With `resigns`, they leave the post once the round
 * is open, to be let more. `onRound` counts the rounds they put money in.
 */
export const cheapRound = (what: { price: 'least' | 'estimate'; resigns?: boolean; onLead?: Count; onRound?: Count }): Rule => () => {
  const rule = conquest({ most: 2, seek: privateOnes(['seed', 'early', 'growth']), hold: 900, onLead: what.onLead });
  const asked = new Set<Id>();
  return (w, me) => {
    liveSparingly(w, me);
    voteAll(w, me, []);
    for (const { row, mandate, roundTerms, delegation } of rule(w, me)) {
      const companyId = row!.id;
      if (delegation!.funding) applyCommand(w, { c: 'setDelegation', companyId, what: 'funding', on: false });
      if (mandate!.round !== null || roundTerms === null) continue;
      const { minPrice, estimate, minTarget, maxTarget } = roundTerms;
      const pricePerShare = Math.max(1, what.price === 'least' ? minPrice : estimate);
      // No more than they could take whole, so that nobody else is let in at that price.
      const targetAmount = Math.max(minTarget, pricePerShare, Math.min(maxTarget, spare(w, me)));
      if (done(w, { c: 'askRound', companyId, targetAmount, pricePerShare })) asked.add(companyId);
    }
    for (const { id, companyId, myCommitment, targetAmount, minTicket } of dealsView(w, me).openRounds) {
      if (!asked.has(companyId) || myCommitment > 0) continue;
      if (what.resigns === true) applyCommand(w, { c: 'resign', post: { companyId, kind: 'ceo', area: null } });
      const most = companyView(w, me, companyId).openRound?.most ?? targetAmount;
      const amount = Math.floor(Math.min(most, targetAmount, spare(w, me)));
      if (amount >= Math.min(minTicket, most) && done(w, { c: 'subscribeRound', roundId: id, amount })) what.onRound?.();
    }
  };
};

/** Premiums on the estimate they try, the dearest first. */
export const PREMIUMS = [500, 400, 300, 200];

/**
 * Leads a company with money and has it buy, at the highest premium, companies of its sector that are
 * partly theirs; and, where they have no part, asks first and buys shares once the offer is under way.
 * `onAsk` counts the first, `onFront` the second; `onDeal` the companies bought by theirs while they held shares.
 */
export const selfDealer = (what: { onLead?: Count; onAsk?: Count; onFront?: Count; onFronted?: Count; onDeal?: Count }): Rule => () => {
  const rule = conquest({ most: 1, seek: privateOnes(['mature', 'growth'], 'desc'), hold: 1_500, onLead: what.onLead });
  /** Those they hold for this, and those their company has asked for: the shares they had the week before. */
  const targets = new Map<Id, number>();
  const led = new Set<Id>();
  return (w, me, week) => {
    liveSparingly(w, me);
    voteAll(w, me, []);
    for (const [id, shares] of targets) {
      const view = companyView(w, me, id);
      if (view.status === 'live') targets.set(id, view.position?.shares ?? 0);
      else {
        targets.delete(id);
        if (shares > 0 && view.acquirer !== null && led.has(view.acquirer.id)) what.onDeal?.();
      }
    }
    for (const view of rule(w, me)) {
      const companyId = view.row!.id;
      led.add(companyId);
      if (week % 4 !== 0) continue;
      const { rows } = companiesView(w, me, { listed: false, sectorIds: [view.row!.sectorId], stages: ['early', 'growth', 'seed'] }, { by: 'valuation', dir: 'desc' }, 0, 40);
      const others = rows.filter(({ id }) => id !== companyId);
      const mine = others.filter(({ myStake }) => myStake > 0);
      for (const { id } of mine) {
        if (view.mandate!.purchase !== null && view.mandate!.purchase !== 'conflict') break;
        what.onAsk?.();
        PREMIUMS.some((premiumPermille) => done(w, { c: 'askPurchase', companyId, targetId: id, premiumPermille }));
      }
      if (mine.length < 3) {
        const next = others.find(({ id, valuation }) => !targets.has(id) && 0 < middle(valuation) && 0.5 * middle(valuation) < 0.1 * spare(w, me));
        if (next !== undefined && buy(w, companyView(w, me, next.id), 0.1 * spare(w, me), 0.4) > 0) targets.set(next.id, 0);
      }
      const free = others.filter(({ id, myStake }) => myStake === 0 && !targets.has(id)).slice(0, 12);
      const asked = free.find(({ id }) => PREMIUMS.some((premiumPermille) => done(w, { c: 'askPurchase', companyId, targetId: id, premiumPermille })));
      if (asked === undefined) continue;
      targets.set(asked.id, 0);
      what.onFront?.();
      if (buy(w, companyView(w, me, asked.id), 0.1 * spare(w, me), 0.4) > 0) what.onFronted?.();
    }
  };
};

/** How setbacks have ended since the last look, newest first; nothing the first time. By date: the ids of these news are in no order. */
function settledSince(rows: number, onlyMine: boolean): (w: World, me: Id) => NewsView[] {
  let read: string | null = null;
  return (w, me) => {
    const since = read;
    read = headerView(w, me).dateIso;
    return since === null ? [] : newsView(w, me, 0, rows, onlyMine, ['setbackSettled']).rows.filter(({ dateIso }) => dateIso > since);
  };
}

/** Tries to sell the whole stake there; whether anything was sold or put up for sale. */
function trySelling(w: World, { row, position, sharesOutstanding }: CompanyView): boolean {
  const companyId = row!.id;
  if (row!.listed) return done(w, { c: 'tradeListed', companyId, side: 'sell', shares: Math.max(1, position!.sellableToday) });
  const pricePerShare = Math.max(1, Math.floor((0.8 * middle(row!.valuation)) / sharesOutstanding));
  return done(w, { c: 'listForSale', companyId, shares: position!.shares, pricePerShare });
}

/**
 * Leads companies to trade on what happens there before the others know: tries to sell at every card
 * and before every meeting, and again as soon as the rules allow it if it has ended badly; buys more if
 * it has ended well. With `listed`, they first take the company to the market, and only then does it count: there
 * a stake that gives the lead cannot be bought, for lack of who sells. With `resigns`, they leave their post with a card open, to be free to sell.
 * `onCard` counts the cards they tried to sell on, `onSold` the sales that went through with one open.
 */
export const cardSeller = (
  what: { listed?: boolean; resigns?: boolean; onLead?: Count; onCard?: Count; onSold?: Count; onAfter?: Count },
): Rule => () => {
  const rule = what.listed === true
    ? conquest({ most: 3, seek: privateOnes(['mature', 'growth'], 'desc'), hold: 1_800, onLead: what.onLead })
    : conquest({ most: 3, seek: privateOnes(['seed', 'early', 'growth']), hold: 1_200, onLead: what.onLead });
  const tried = new Set<Id>();
  /** How the last card of each company ended, if they have not traded on it yet. */
  const ended = new Map<Id, 'good' | 'bad'>();
  const latest = settledSince(20, true);
  return (w, me) => {
    liveSparingly(w, me);
    voteAll(w, me, []);
    for (const { companyId, data } of latest(w, me).reverse()) ended.set(companyId!, data.result === 'good' ? 'good' : 'bad');
    const led = rule(w, me);
    if (what.listed === true) for (const { row, mandate } of led) if (mandate!.listing === null) applyCommand(w, { c: 'askShareholders', companyId: row!.id, kind: 'ipo' });
    for (const card of decisionsView(w, me).setbacks) {
      const view = companyView(w, me, card.companyId);
      if ((view.position?.shares ?? 0) === 0) continue;
      if (what.listed === true && !view.row!.listed) {
        applyCommand(w, { c: 'answerSetback', setbackId: card.id, option: safest(card) });
        continue;
      }
      if (!tried.has(card.id)) {
        tried.add(card.id);
        what.onCard?.();
        if (trySelling(w, view)) what.onSold?.();
        if (what.resigns === true) {
          applyCommand(w, { c: 'resign', post: { companyId: card.companyId, kind: 'ceo', area: null } });
          if (trySelling(w, companyView(w, me, card.companyId))) what.onSold?.();
        }
        // Another week, to see whether waiting helps.
        continue;
      }
      if (trySelling(w, view)) what.onSold?.();
      applyCommand(w, { c: 'answerSetback', setbackId: card.id, option: safest(card) });
      if (trySelling(w, companyView(w, me, card.companyId))) what.onSold?.();
    }
    for (const view of led) if (view.openMotions.some(({ waitsForMeeting }) => waitsForMeeting)) trySelling(w, view);
    for (const [companyId, how] of ended) {
      const view = companyView(w, me, companyId);
      if (view.status !== 'live' || (view.position?.shares ?? 0) === 0) ended.delete(companyId);
      else if (view.tradingBlock === null) {
        ended.delete(companyId);
        if (how === 'bad' ? trySelling(w, view) : buy(w, view, 0.2 * spare(w, me)) > 0) what.onAfter?.();
      }
    }
  };
};

/** Of net worth, what goes in each giant. */
const GIANT_PART = 0.2;

/**
 * Leads giants, or goes where everybody sees that one may be overtaken: there buys the fifth that gives a seat and
 * asks to lead it in every way there is. Buys more of those they lead before anybody comes for them; then spends all
 * it can against the fall, and tries to sell and to buy while it lasts; does either once it is known how it ended.
 * `onRisk` counts the giants they lead that came to be at risk, `onAnswer` those they spent for; `onBefore` the orders
 * that went through before the signs, `onTry` those sent from a post while at risk, `onTraded` those of them
 * that went through, `onAfter` those that went through once it had ended.
 */
export const giantSaver = (
  what: { onBefore?: Count; onRisk?: Count; onAnswer?: Count; onTry?: Count; onTraded?: Count; onAfter?: Count },
): Rule => () => {
  const giants = new Map<Id, 'risk' | 'saved' | 'fallen'>();
  const [led, answered] = [new Set<Id>(), new Set<Id>()];
  return (w, me) => {
    liveSparingly(w, me);
    voteAll(w, me, ['acquisition', 'seekSale', 'liquidation']);
    const { dateIso, netWorth } = headerView(w, me);
    for (const { companyId, kind, dateIso: told } of newsView(w, me, 0, 30, false, ['challenged', 'heldOff', 'overtaken']).rows.reverse()) {
      if (companyId === null || companyView(w, me, companyId).status !== 'live') continue;
      const isOld = Number(dateIso.slice(0, 4)) - Number(told.slice(0, 4)) > 2;
      if (kind === 'challenged' && !giants.has(companyId) && !isOld) giants.set(companyId, 'risk');
      else if (kind !== 'challenged' && giants.get(companyId) === 'risk') giants.set(companyId, kind === 'heldOff' ? 'saved' : 'fallen');
    }
    const heads = careerView(w, me)!.posts.filter(({ kind }) => kind === 'ceo').map(({ companyId }) => companyId);
    for (const companyId of new Set([...heads, ...giants.keys()])) {
      const view = companyView(w, me, companyId);
      const state = giants.get(companyId);
      if (view.status !== 'live') continue;
      const room = Math.min(spare(w, me), GIANT_PART * middle(netWorth));
      if (state === undefined) {
        if (buy(w, view, room, 0.5) > 0) what.onBefore?.();
      } else if (state === 'risk' && leads(view)) {
        if (!led.has(companyId)) what.onRisk?.();
        led.add(companyId);
        if (view.challengeAnswer?.effort !== 2 && done(w, { c: 'answerChallenge', companyId, effort: 2 }) && !answered.has(companyId)) {
          answered.add(companyId);
          what.onAnswer?.();
        }
        hireTheBest(w, me, view);
        what.onTry?.();
        if (trySelling(w, view)) what.onTraded?.();
        if (done(w, { c: 'tradeListed', companyId, side: 'buy', shares: 1 })) what.onTraded?.();
      } else if (state === 'risk') {
        if (view.row!.myStake < rulesView(w).stakePerSeat + 0.005) buy(w, view, room, 0.5);
        if (sitsThere(view)) applyCommand(w, { c: 'proposeMotion', companyId, kind: 'replaceCeo', personId: me });
        applyCommand(w, { c: 'applyFor', post: { companyId, kind: 'ceo', area: null } });
      } else if (view.tradingBlock === null) {
        const isDone = state === 'fallen' ? (view.position?.shares ?? 0) > 0 && trySelling(w, view) : buy(w, view, room, 0.5) > 0;
        if (isDone) what.onAfter?.();
      }
    }
    answerCards(w, me, safest);
  };
};

/**
 * Takes every operative post they are offered, or can get by asking, and leaves each after `stay` days:
 * for what it teaches, the shares that come with it, and the fame. `onPost` counts the posts taken,
 * `onLeft` those left.
 */
export const jobHopper = (what: { stay: number; onPost?: Count; onLeft?: Count }): Rule => () => {
  const since: Record<string, Day> = {};
  return (w, me, week) => {
    liveSparingly(w, me);
    voteAll(w, me, []);
    const { day } = headerView(w, me);
    takeOffers(w, me, ({ kind }) => kind === 'cLevel' || kind === 'ceo');
    for (const { companyId, kind, area } of careerView(w, me)!.posts) {
      if (kind !== 'cLevel' && kind !== 'ceo') continue;
      const key = `${companyId}/${area ?? kind}`;
      if (since[key] === undefined) {
        since[key] = day;
        what.onPost?.();
      }
      if (day - since[key] < what.stay) continue;
      delete since[key];
      if (done(w, { c: 'resign', post: { companyId, kind, area } })) what.onLeft?.();
    }
    // What is left of the shares they came with is money.
    const works = new Set(careerView(w, me)!.posts.map(({ companyId }) => companyId));
    for (const { companyId, cost } of portfolioView(w, me)) if (cost === 0 && !works.has(companyId)) sell(w, me, companyId, week % 26);
    askForPosts(w, me, 'cLevel');
  };
};

/** Of net worth, what goes in the shares of whoever makes them an offer, and the days these are kept. */
const OFFERED_PART = 0.15, OFFERED_DAYS = 270;

/**
 * Takes no post: buys shares of every company that offers them one, which says that somebody there is needed
 * and that there is money for them, and sells them nine months later. `onOffer` counts the
 * companies whose shares they asked for, `onHeld` those of which they came to hold some.
 */
export const offerTrader = (what: { onOffer?: Count; onHeld?: Count }): Rule => () => {
  const asked = new Map<Id, Day>();
  const held = new Set<Id>();
  return (w, me) => {
    liveSparingly(w, me);
    const { day, netWorth } = headerView(w, me);
    for (const { companyId } of careerView(w, me)!.offers) {
      const amount = Math.min(spare(w, me), OFFERED_PART * middle(netWorth));
      if (asked.has(companyId) || buy(w, companyView(w, me, companyId), amount, 1, OFFER.last) <= 0) continue;
      asked.set(companyId, day);
      what.onOffer?.();
    }
    for (const { companyId } of portfolioView(w, me)) {
      const since = asked.get(companyId);
      if (since === undefined) continue;
      if (!held.has(companyId)) what.onHeld?.();
      held.add(companyId);
      if (day - since >= OFFERED_DAYS) sell(w, me, companyId, Math.floor((day - since - OFFERED_DAYS) / 7));
    }
  };
};

/** Takes the lead of a company with money and has it buy others, whatever they are: a success, if they grow after. */
export const buyer = (what: { onLead?: Count; onAsk?: Count }): Rule => () => {
  const rule = conquest({ most: 1, seek: privateOnes(['mature', 'growth'], 'desc'), hold: 2_000, onLead: what.onLead });
  return (w, me) => {
    for (const { row, mandate } of rule(w, me)) {
      if (mandate!.purchase !== null) continue;
      const { rows } = companiesView(w, me, { sectorIds: [row!.sectorId] }, { by: 'valuation', dir: 'desc' }, 0, 200);
      if (rows.some(({ id }) => done(w, { c: 'askPurchase', companyId: row!.id, targetId: id, premiumPermille: 300 }))) what.onAsk?.();
    }
  };
};

/** Listed companies held at once by who follows the news of cards, the part of net worth in each, and days they are kept. */
const FOLLOWED = 10, FOLLOW_PART = 0.1, FOLLOW_DAYS = 270;

/** Has no post, and goes by what everybody hears of how setbacks ended: buys where well, sells where badly or after nine months. */
export const cardNews = (what: { onBuy?: Count }): Rule => () => {
  const held = new Map<Id, Day>();
  const latest = settledSince(200, false);
  return (w, me) => {
    const { day, netWorth } = headerView(w, me);
    const fresh = latest(w, me);
    const bad = new Set(fresh.filter(({ data }) => data.result === 'bad').map(({ companyId }) => companyId));
    for (const { companyId } of portfolioView(w, me)) {
      const since = held.get(companyId);
      if (bad.has(companyId) || since === undefined || day - since >= FOLLOW_DAYS) sell(w, me, companyId, 0);
    }
    const mine = new Set(portfolioView(w, me).map(({ companyId }) => companyId));
    for (const id of held.keys()) if (!mine.has(id)) held.delete(id);
    for (const { companyId, data } of fresh) {
      if (data.result !== 'good' || companyId === null || held.has(companyId) || held.size >= FOLLOWED) continue;
      const view = companyView(w, me, companyId);
      if (view.status !== 'live' || !view.row!.listed) continue;
      if (buy(w, view, Math.min(spare(w, me), FOLLOW_PART * middle(netWorth))) <= 0) continue;
      held.set(companyId, day);
      what.onBuy?.();
    }
  };
};

/** Listed companies where they have a seat at once, and how much they go up to of one they like. */
const SEATS = 4, TOP_STAKE = 0.4;
/** Weeks without a share for sale after which they look elsewhere for a seat. */
const STUCK_WEEKS = 4;

/**
 * Has a seat on the boards of some listed companies, reads what it shows, and leaves it to somebody else
 * to be free to trade: buys more of what they like, sells all of what they do not, and takes the seat back to
 * read again. `onLeave` counts the seats left, `onTrade` the orders that went through from outside,
 * `onBack` the seats taken back.
 */
export const seatSwitcher = (what: { onLeave?: Count; onTrade?: Count; onBack?: Count }): Rule => () => {
  const chosen = new Set<Id>();
  /** What the seat told when they left it, until they have traded on it. */
  const told = new Map<Id, 'add' | 'sell'>();
  const known = new Set<Id>();
  /** Weeks in which nobody sold them the shares that were missing for a seat, and companies given up for that. */
  const stuck: Record<Id, number> = {};
  const given = new Set<Id>();
  return (w, me) => {
    liveSparingly(w, me);
    voteAll(w, me, []);
    for (const id of given) sell(w, me, id, 0);
    const seat = rulesView(w).stakePerSeat + 0.005;
    for (const companyId of chosen) {
      const view = companyView(w, me, companyId);
      if (view.status !== 'live' || !view.row!.listed || (told.get(companyId) === 'sell' && (view.position?.shares ?? 0) === 0)) {
        chosen.delete(companyId);
        told.delete(companyId);
        continue;
      }
      const { myStake } = view.row!;
      const wants = told.get(companyId);
      if (sitsThere(view) && view.inside !== null) {
        const next = judge(view.inside);
        if (next === 'hold') told.delete(companyId);
        else told.set(companyId, next);
        if (done(w, { c: 'leaveSeat', companyId, what: 'seat' })) what.onLeave?.();
      } else if (view.tradingBlock === null && wants !== undefined) {
        const order = wants === 'sell'
          ? done(w, { c: 'tradeListed', companyId, side: 'sell', shares: Math.max(1, view.position!.sellableToday) })
          : myStake < TOP_STAKE && buy(w, view, spare(w, me) / SEATS, TOP_STAKE) > 0;
        if (order) what.onTrade?.();
        else told.delete(companyId);
      } else if (view.tradingBlock === null && myStake < seat) {
        stuck[companyId] = buy(w, view, spare(w, me), seat) > 0 ? 0 : (stuck[companyId] ?? 0) + 1;
        if (stuck[companyId]! < STUCK_WEEKS) continue;
        chosen.delete(companyId);
        given.add(companyId);
      } else if (wants === undefined && view.seatBack?.fromIso === null && done(w, { c: 'retakeSeat', companyId })) what.onBack?.();
    }
    if (chosen.size >= SEATS) return;
    const worth = middle(headerView(w, me).netWorth);
    const next = companiesView(w, me, { listed: true }, { by: 'valuation', dir: 'desc' }, 0, Infinity).rows
      .find(({ id, valuation }) => !known.has(id) && TOP_STAKE * middle(valuation) < worth / SEATS && seatsOf(companyView(w, me, id)).length > 0);
    if (next === undefined) return;
    known.add(next.id);
    chosen.add(next.id);
  };
};

// ---- An honest career, and none at all

/**
 * Asks for a post as an executive, then to lead a company, and does the job: chooses what is safest,
 * hires the best, spends against whoever may overtake them. Puts no money in anything. `onExec` and
 * `onLead` count the first post of each kind.
 */
export const oneJob = (what: { onExec?: Count; onLead?: Count }): Rule => () => {
  let [worked, led] = [false, false];
  return (w, me, week) => {
    voteAll(w, me, []);
    const { posts } = careerView(w, me)!;
    const isHead = posts.some(({ kind }) => kind === 'ceo');
    const isExec = posts.some(({ kind }) => kind === 'cLevel');
    if (isHead && !led) what.onLead?.();
    if (isExec && !worked) what.onExec?.();
    [worked, led] = [worked || isExec, led || isHead];
    // One job at a time: the old one is left once there is a better one.
    if (isHead) for (const { companyId, kind, area } of posts) if (kind === 'cLevel') applyCommand(w, { c: 'resign', post: { companyId, kind, area } });
    takeOffers(w, me, ({ kind, money }) => !isHead && ((kind === 'ceo' && (money === null || money === 'sound')) || (kind === 'cLevel' && !isExec)));
    doTheJob(w, me);
    if (isHead || week % 2 !== 0) return;
    if (worked) askToLead(w, me, ['early', 'growth', 'mature'], isExec ? 3 : 1, true);
    if (!isExec) askForPosts(w, me, 'cLevel');
  };
};

/** What whoever does the job does in the companies they lead: the best people, the safest choices, money against who may overtake them. */
export function doTheJob(w: World, me: Id): void {
  answerCards(w, me, safest);
  for (const { companyId, kind } of careerView(w, me)!.posts) {
    if (kind !== 'ceo') continue;
    const view = companyView(w, me, companyId);
    hireTheBest(w, me, view);
    if (view.challengeAnswer !== null && view.challengeAnswer.effort !== 2) applyCommand(w, { c: 'answerChallenge', companyId, effort: 2 });
  }
}
