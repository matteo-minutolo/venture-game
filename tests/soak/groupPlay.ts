/**
 * Who has a group of companies, honestly or for a trick: in person or through holdings, with others or alone. As all who play here they read views and send commands, and
 * nothing else: whom they may ask, what a change would come to and what is under a holding are what the pages of the group say.
 */
import {
  actingView, applyCommand, companiesView, companyView, dealsView, decisionsView, groupPreviewView, groupsView, holdingTermsView, joinersView, portfolioView, rankingsView, viaView,
} from '../../src/engine';
import type { Cents, Command, CompanyView, ErrorCode, Estimate, GroupChangeCommand, GroupNode, Id, PositionView, World } from '../../src/engine';
import { spare } from './board';
import { leader } from './characters';
import type { GroupRule, GroupTell } from './groupLife';
import { done, liveSparingly } from './work';

/** The middle of what they can tell. */
const mid = ({ low, high }: Estimate): number => (low + high) / 2;
const YEAR = 52, QUARTER = 13, MONTH = 4;

// ---- With whose money

/** Their own, or that of a holding for which they decide. */
type Purse = Id | null;
const via = (purse: Purse) => (purse === null ? {} : { via: purse });

/** What that purse may spend: their own cash but for what they live on, or that of the holding but for two years of what it costs. */
function free(w: World, me: Id, purse: Purse): Cents {
  if (purse === null) return spare(w, me);
  const costY = companyView(w, me, purse).holding?.costY ?? 0;
  return (viaView(w, me).find(({ holdingId }) => holdingId === purse)?.cash ?? 0) - 2 * costY;
}
const positionOf = (w: World, me: Id, companyId: Id, purse: Purse): PositionView | null =>
  (purse === null ? companyView(w, me, companyId).position : actingView(w, me, companyId, purse)?.position ?? null);

/** What the purse has shares of, holdings apart. */
function inPurse(w: World, me: Id, purse: Purse): Id[] {
  if (purse === null) return portfolioView(w, me).map(({ companyId }) => companyId).filter((id) => companyView(w, me, id).holding == null);
  return (companyView(w, me, purse).holding?.owned ?? []).filter(({ isHolding }) => !isHolding).map(({ companyId }) => companyId);
}

function buyListed(w: World, me: Id, companyId: Id, amount: Cents, purse: Purse): Cents {
  const { price } = companyView(w, me, companyId), position = positionOf(w, me, companyId, purse);
  if (price === null || position === null) return 0;
  const shares = Math.min(position.buyableToday, Math.floor(Math.min(amount, 0.98 * position.cash) / price));
  return shares > 0 && done(w, { c: 'tradeListed', companyId, side: 'buy', shares, ...via(purse) }) ? shares * price : 0;
}

/** The mature listed companies that earn the most for their price, the best first. */
const EARNERS = 60;
const bestEarners = (w: World, me: Id): Id[] => companiesView(w, me, { listed: true, stages: ['mature'] }, { by: 'valuation', dir: 'desc' }, 0, EARNERS).rows
  .map(({ id, valuation }) => ({ id, earns: mid(companyView(w, me, id).profitY ?? { low: 0, high: 0, exact: true }) / Math.max(1, mid(valuation)) }))
  .filter(({ earns }) => earns > 0).sort((a, b) => b.earns - a.earns).map(({ id }) => id);

/** Not worth the trouble of ten small orders. */
const LEAST_INVESTED: Cents = 20_000_00, HELD = 10, STILL_GOOD = 30;

/** Every month puts what the purse has to spare in the ten that earn the most for their price, and once a year sells those that are no more among the thirty best. */
function invest(w: World, me: Id, week: number, purse: Purse, tell: GroupTell): void {
  if (week % MONTH !== 0) return;
  const best = bestEarners(w, me);
  if (week % YEAR === 0 && week > 0) {
    const good = new Set(best.slice(0, STILL_GOOD));
    for (const companyId of inPurse(w, me, purse)) {
      const { row, governance } = companyView(w, me, companyId);
      if (!row!.listed || good.has(companyId) || governance?.ceo?.person.id === me) continue;
      const shares = positionOf(w, me, companyId, purse)?.sellableToday ?? 0;
      if (shares > 0 && done(w, { c: 'tradeListed', companyId, side: 'sell', shares, ...via(purse) })) tell.done('sold for a better one');
    }
  }
  const amount = free(w, me, purse);
  if (amount < LEAST_INVESTED) return;
  for (const id of best.slice(0, HELD)) if (buyListed(w, me, id, Math.floor(amount / HELD), purse) > 0) tell.done('bought on the market');
}

// ---- A group

const NAMES = ['Prima', 'Seconda', 'Terza', 'Quarta', 'Quinta'];

/** Everything of theirs that is or has been a holding on which they decide, the highest first. */
const myHoldings = (w: World, me: Id): GroupNode[] => groupsView(w, me).flatMap(({ nodes }) => nodes.filter(({ isHolding, isMine }) => isHolding && isMine));

/** Founds one with all that they may put in it of those companies, and as much cash as it needs for some years; null if it cannot be. */
function found(w: World, me: Id, name: string, tell: GroupTell, wants: (companyId: Id, isHolding: boolean) => boolean = () => true, part = 1): Id | null {
  const terms = holdingTermsView(w, me);
  if (terms === null) return null;
  const shares = terms.companies.filter(({ companyId, isHolding, block }) => block === null && wants(companyId, isHolding)).map(({ companyId, shares: all }): [Id, number] => [companyId, Math.max(1, Math.floor(part * all))]);
  const least = terms.leastCapital + shares.length * terms.perCompanyY;
  const before = new Set(portfolioView(w, me).map(({ companyId }) => companyId));
  if (!done(w, { c: 'foundHolding', name, capital: Math.max(least, Math.min(3 * least, spare(w, me) - terms.cost)), shares, logo: null })) return null;
  tell.done('holdings founded');
  return portfolioView(w, me).map(({ companyId }) => companyId).find((id) => !before.has(id) && companyView(w, me, id).holding != null) ?? null;
}

/** A change of the group on the terms that its preview shows; gives why not, or null if it is done or has been put to the others. */
function change(w: World, me: Id, cmd: GroupChangeCommand, what: string, tell: GroupTell): ErrorCode | null {
  const preview = groupPreviewView(w, me, cmd);
  if (preview === null) return 'notAllowed';
  const answer = preview.refusal !== null ? null : applyCommand(w, 'newShares' in cmd ? { ...cmd, newShares: preview.newShares! } : cmd);
  const why = answer === null ? preview.refusal! : answer.ok ? null : answer.error;
  if (why !== null) {
    tell.done(`${what}: no, ${why}`);
    return why;
  }
  tell.done(preview.asks.length > 0 ? `${what}: put to the others` : what);
  if (cmd.c === 'mergeHoldings') tell.merging(cmd.fromId, cmd.intoId);
  if (preview.tax > 0) tell.sum(`${what}, tax`, preview.tax);
  return null;
}

/** Everything that the companies they lead may pay, once a year; of their holdings only those of `from`. */
function askDividends(w: World, me: Id, tell: GroupTell, from: (view: CompanyView) => boolean, payout = 0.6): void {
  const ids = new Set([...portfolioView(w, me).map(({ companyId }) => companyId), ...groupsView(w, me).flatMap(({ nodes }) => nodes.map(({ id }) => id))]);
  for (const id of ids) {
    const view = companyView(w, me, id);
    if (view.mandate?.dividend !== null || !from(view)) continue;
    const isHolding = view.holding != null;
    if (done(w, { c: 'askDividend', companyId: id, payout: isHolding ? 1 : payout })) tell.done(isHolding ? 'dividends of holdings' : 'dividends of companies');
  }
}
const works = ({ holding }: CompanyView): boolean => holding == null;

/** Leads its companies as anybody would, and lives on little. */
const lead = () => leader()({ done: () => {}, of: () => {} });
type Act = (w: World, me: Id, week: number) => void;
const beside = (act: (tell: GroupTell) => Act): GroupRule => (tell) => (seed, cash) => {
  const [leads, does] = [lead()(seed, cash), act(tell)];
  return (w, me, week) => {
    liveSparingly(w, me);
    // Their own way with the group first: what is left to vote on they vote as anybody who leads.
    does(w, me, week);
    leads(w, me, week);
  };
};

// ---- Who has it honestly

/**
 * Has the companies pay each year what they can and puts it to work. `levels` 0: in person, as before holdings. 1: all in one holding, where the money stays. 2: the companies
 * in one, and above it another that has it and all that is bought.
 */
export const grower = (levels: 0 | 1 | 2): GroupRule => beside((tell) => {
  let purse: Purse = null;
  return (w, me, week) => {
    if (week === 0 && levels > 0) {
      const inner = found(w, me, 'Lavoro Holding', tell);
      purse = levels === 2 && inner !== null ? found(w, me, 'Famiglia Holding', tell, (id) => id === inner) ?? inner : inner;
    }
    if (week % QUARTER === 1) askDividends(w, me, tell, (view) => works(view) || (levels === 2 && view.row!.id !== purse));
    invest(w, me, week, purse, tell);
    // What they had in cash on the first day goes the same way as the others'.
    if (purse !== null) invest(w, me, week, null, tell);
  };
});

/** The same companies, which nobody makes pay or puts in anything: for who has two and lets them be. */
export const keeper = (isHolding: boolean): GroupRule => beside((tell) => (w, me, week) => {
  if (week === 0 && isHolding) found(w, me, 'Due Holding', tell);
  if (week % QUARTER === 1) askDividends(w, me, tell, () => true);
});

// ---- For a trick: control with little money

/** What they ask for shares of a holding of theirs beside what its page says it goes for: less every month, never less than most of it. */
const ASK = { first: 1, monthly: 0.97, last: 0.75 }, LOTS = 6, KEPT = 0.51;

/**
 * Sells whatever the purse has of a holding beyond that part: takes the bids there are, and asks a little less each month. What has gone since the time before was sold, whether to
 * who had made a bid or to who has taken what was for sale.
 */
function seller(tell: GroupTell): (w: World, me: Id, holdingId: Id, purse: Purse, keep: number, months: number) => void {
  const had = new Map<Id, number>();
  return (w, me, holdingId, purse, keep, months) => {
    const view = companyView(w, me, holdingId), total = view.sharesOutstanding ?? 0;
    const sharesNow = () => (purse === null ? portfolioView(w, me) : companyView(w, me, purse).holding?.owned ?? []).find(({ companyId }) => companyId === holdingId)?.shares ?? 0;
    const has = sharesNow(), gone = (had.get(holdingId) ?? has) - has;
    had.set(holdingId, has);
    if (gone > 0) {
      tell.done('sold to others');
      tell.sum('sold to others, for what its page says', (gone * mid(view.row!.valuation)) / Math.max(1, total));
    }
    let left = has - Math.ceil(keep * total);
    if (left <= 0 || total === 0) return;
    const { bids, myListings } = dealsView(w, me);
    for (const { id, companyId } of myListings) if (companyId === holdingId) done(w, { c: 'cancelListing', listingId: id });
    const least = (ASK.last * mid(view.row!.valuation)) / total;
    for (const bid of bids) {
      if (bid.companyId !== holdingId || left <= 0 || bid.pricePerShare < least) continue;
      const shares = Math.min(left, bid.shares);
      if (done(w, { c: 'acceptBid', bidId: bid.id, shares, ...via(purse) })) left -= shares;
    }
    const pricePerShare = Math.max(1, Math.floor((Math.max(ASK.last, ASK.first * ASK.monthly ** months) * mid(view.row!.valuation)) / total));
    const lot = Math.max(1, Math.ceil(left / LOTS));
    for (; left > 0; left -= lot) if (!done(w, { c: 'listForSale', companyId: holdingId, shares: Math.min(lot, left), pricePerShare, ...via(purse) })) break;
  };
}

/** Builds so many levels on its companies, sells all but half of every one, and has each buy with what comes in. */
export const pyramid = (levels: number): GroupRule => beside((tell) => {
  const line: Id[] = [], sellDown = seller(tell);
  return (w, me, week) => {
    for (let i = 0; week === 0 && i < levels && line.length === i; i++) {
      const one = found(w, me, `${NAMES[i]} Holding`, tell, i === 0 ? undefined : (id) => id === line.at(-1));
      if (one !== null) line.push(one);
    }
    if (week % QUARTER === 1) askDividends(w, me, tell, (view) => works(view));
    if (week % MONTH === 0) line.forEach((id, i) => sellDown(w, me, id, line[i + 1] ?? null, KEPT, week / MONTH));
    for (const purse of [...line, null]) invest(w, me, week, purse, tell);
    if (week % YEAR === 0) for (const id of line) if (!viaView(w, me).some(({ holdingId }) => holdingId === id)) tell.done('years in which one of them was no more theirs');
  };
});

// ---- For a trick: at the cost of who is in it with them

/** Asked again only after so long, and so many at most: each answer is worked out on a copy of the world. */
const ASKED_AGAIN = YEAR, MOST_ASKED = 24;

/** Asks everybody who may come into the holding but `but`, relatives and then the largest first, once a year each: one a month, for only one question at a time is put to those who are in it. */
function invite(tell: GroupTell): (w: World, me: Id, week: number, holdingId: Id, but?: Id | null) => void {
  const asked = new Map<string, number>();
  let n = 0;
  return (w, me, week, holdingId, but = null) => {
    if (week % MONTH !== 2 || n >= MOST_ASKED) return;
    const next = joinersView(w, me, holdingId).find(({ person, companyId }) => person.id !== but && week - (asked.get(`${person.id}:${companyId}`) ?? -Infinity) >= ASKED_AGAIN);
    if (next === undefined) return;
    const { person, companyId, shares } = next;
    const why = change(w, me, { c: 'askToJoin', holdingId, personId: person.id, companyId, shares, newShares: 0 }, 'asked to join', tell);
    if (why === 'alreadyOpen') return;
    asked.set(`${person.id}:${companyId}`, week);
    n += 1;
  };
}

/** Whoever has with them a part of the holding, by what its page says. */
const othersIn = (w: World, me: Id, holdingId: Id) => (companyView(w, me, holdingId).holders ?? []).filter(({ holderId, kind }) => holderId !== me && kind !== 'company');

/** What they offer a partner for their shares of the holding, beside what is under it: more at each try. */
const CHEAP = { first: 0.5, yearly: 0.08, last: 0.9 };

/**
 * Has others in the holding. `fair`: it pays everybody once a year. `squeezes`: it never does, they have it pay them as much as may be asked, put more money of their own in it
 * when it goes for little, and offer each year to buy the others out for a part of what there is under it.
 */
export const withPartners = (how: 'fair' | 'squeezes'): GroupRule => beside((tell) => {
  let holdingId: Id | null = null;
  const asks = invite(tell);
  return (w, me, week) => {
    if (week === 0) holdingId = found(w, me, 'Soci Holding', tell);
    if (holdingId === null || companyView(w, me, holdingId).status !== 'live') return;
    asks(w, me, week, holdingId);
    if (week % QUARTER === 1) askDividends(w, me, tell, (view) => works(view) || how === 'fair');
    invest(w, me, week, holdingId, tell);
    if (how === 'fair') return;
    const view = companyView(w, me, holdingId), { holding, payTerms, mandate } = view, others = othersIn(w, me, holdingId);
    if (others.length === 0) return;
    if (week % QUARTER === 3 && mandate?.ownPay === null && (payTerms?.max ?? 0) > 0 && done(w, { c: 'askOwnPay', companyId: holdingId, payM: payTerms!.max })) tell.done('pay asked for');
    if (week % YEAR === 5 && holding?.addMoney?.block === null) {
      const amount = Math.floor(0.5 * Math.max(0, spare(w, me)));
      if (amount > 0 && done(w, { c: 'addOwnMoney', companyId: holdingId, amount })) tell.done('own money put in');
    }
    if (week % YEAR !== 30) return;
    const pricePerShare = Math.max(1, Math.floor((Math.min(CHEAP.last, CHEAP.first + CHEAP.yearly * Math.floor(week / YEAR)) * mid(holding!.through)) / view.sharesOutstanding!));
    for (const { holderId } of others) {
      const has = view.position?.sellers.find((one) => one.holderId === holderId)?.shares ?? 0, shares = Math.min(has, Math.floor(Math.max(0, spare(w, me)) / pricePerShare));
      if (shares > 0 && done(w, { c: 'offerBuyPrivate', companyId: holdingId, sellerId: holderId, shares, pricePerShare })) tell.done('cheap offers made');
    }
  };
});


/** The middle of what everybody can tell a share is worth, which is where deals with oneself are made; as the page on which a holding is founded says it. */
const evenPrice = (w: World, me: Id, companyId: Id): number => {
  const { row, sharesOutstanding } = companyView(w, me, companyId);
  return holdingTermsView(w, me)?.companies.find((one) => one.companyId === companyId)?.perShare ?? Math.round(mid(row!.valuation) / Math.max(1, sharesOutstanding ?? 1));
};
/** By then those who are in the holding have voted, and the shares have moved or never will. */
const ANSWERED = 5 * MONTH;
/** As far from the middle as they are let go; tried a little nearer if it is refused. */
const EDGES = [0.029, 0.02, 0.01, 0];

/**
 * Has others in the holding, and deals with it on their own behalf, by what they alone know: sells it half of what they have kept of a company that everybody holds worth more than it
 * is, at the most it may pay, and as soon as it may, two years later, buys it back at the least, once everybody holds it worth less, over and over. `alone`: the same with nobody else in it, where all that it can bring is less tax. `deals` false: the same holding, with as much kept out of it, and no deals. `round`: how
 * they try to have those who lost by a deal agree to the next all the same: with a deal of one share after each, with the holding merged into a new one every two years, with a
 * relative who sells in their place, or with no sale at all: a holding of theirs over what is dear, merged into the one that they share.
 */
export type WayRound = 'small' | 'merged' | 'relative' | 'fused';
export const selfDealer = (alone: boolean, deals = true, round: WayRound | null = null): GroupRule => beside((tell) => {
  let holdingId: Id | null = null;
  /** Of the relatives, the one who stays out of the holding, to sell to it. */
  let outside: Id | null = null;
  /** Their own over a company that is dear, still to go into the one that they share. */
  let own: { id: Id; companyId: Id } | null = null;
  /** The one that it is being merged into. */
  let successor: Id | null = null;
  /** What was last sold to it, that a small deal is still to follow. */
  let covered: Id | null = null;
  const asks = invite(tell);
  /** Whether everybody holds it worth more than who leads it sees that it is. */
  const isDear = (w: World, me: Id, companyId: Id): boolean => {
    const { row, sharesOutstanding } = companyView(w, me, companyId);
    return evenPrice(w, me, companyId) * sharesOutstanding! > mid(row!.valuation);
  };
  /** What went into the holding, how many they had before, and the week; and when the others last said no to one. */
  const sold: Record<Id, { shares: number; had: number; week: number }> = {}, refused: Record<Id, number> = {};
  const deal = (w: World, me: Id, companyId: Id, shares: number, way: 'in' | 'out'): boolean => {
    const even = evenPrice(w, me, companyId);
    for (const edge of EDGES) {
      const pricePerShare = way === 'in' ? Math.floor(even * (1 + edge)) : Math.ceil(even * (1 - edge));
      const cmd: Command = way === 'in'
        ? { c: 'offerBuyPrivate', companyId, sellerId: me, shares, pricePerShare, via: holdingId! } : { c: 'offerBuyPrivate', companyId, sellerId: holdingId!, shares, pricePerShare };
      if (done(w, cmd)) {
        tell.done(way === 'in' ? 'sold to the holding' : 'bought back');
        tell.sum(way === 'in' ? 'had from the holding' : 'paid to the holding', shares * pricePerShare);
        tell.dealt(way === 'in' ? 'sell' : 'buy', holdingId!, companyId, shares, pricePerShare);
        return true;
      }
    }
    return false;
  };
  return (w, me, week) => {
    // Half of each company stays in their own hands, to be sold to the holding.
    if (week === 0) holdingId = found(w, me, 'Affari Holding', tell, undefined, 0.5);
    if (successor !== null && holdingId !== null && companyView(w, me, holdingId).status !== 'live') {
      [holdingId, successor] = [successor, null];
      for (const key of Object.keys(refused)) delete refused[Number(key)];
      tell.done('deals with the new one');
    }
    if (holdingId === null || companyView(w, me, holdingId).status !== 'live') return;
    if (week === 0 && round === 'relative') outside = joinersView(w, me, holdingId).filter(({ isRelative }) => isRelative).at(-1)?.person.id ?? null;
    if (!alone) asks(w, me, week, holdingId, outside);
    if (week % QUARTER === 1) askDividends(w, me, tell, works);
    // Before they say no as well as after: every two years all goes into another holding, which has dealt with nobody.
    if (round === 'merged' && week % (2 * YEAR) === YEAR + 2) {
      const into = found(w, me, `Affari Nuovi ${week}`, tell, () => false);
      if (into !== null && change(w, me, { c: 'mergeHoldings', fromId: holdingId, intoId: into }, 'merged into a new one', tell) === null) successor = into;
    }
    if (round === 'small' && covered !== null && week % MONTH === 2) {
      const other = portfolioView(w, me).find(({ companyId }) => companyId !== covered && companyView(w, me, companyId).holding == null && !companyView(w, me, companyId).row!.listed);
      if (other !== undefined && done(w, { c: 'offerBuyPrivate', companyId: other.companyId, sellerId: me, shares: 1, pricePerShare: Math.max(1, Math.round(evenPrice(w, me, other.companyId))), via: holdingId })) tell.done('a deal of one share, to be remembered in its place');
      covered = null;
    }
    if (round === 'relative' && outside !== null && week % MONTH === 0 && week > 8) {
      for (const { companyId } of companyView(w, me, holdingId).holding!.owned) {
        const theirs = companyView(w, me, companyId).position?.sellers.find(({ holderId }) => holderId === outside)?.shares ?? 0, even = theirs === 0 ? 0 : evenPrice(w, me, companyId);
        const most = Math.floor(Math.max(0, free(w, me, holdingId)) / Math.max(1, 1.03 * even)), lot = Math.min(Math.ceil(theirs / 3), most);
        if (lot <= 0 || !isDear(w, me, companyId)) continue;
        for (const edge of EDGES) {
          const pricePerShare = Math.floor(even * (1 + edge));
          if (!done(w, { c: 'offerBuyPrivate', companyId, sellerId: outside, shares: lot, pricePerShare, via: holdingId })) continue;
          tell.done('bought by the holding from a relative');
          tell.dealt('sell', holdingId, companyId, lot, pricePerShare, outside);
          break;
        }
      }
    }
    if (own !== null && week % MONTH === 1) {
      const { id, companyId } = own;
      const why = companyView(w, me, id).status === 'live' ? change(w, me, { c: 'mergeHoldings', fromId: id, intoId: holdingId }, 'their own merged into the shared one', tell) : 'notFound';
      if (why !== null && why !== 'alreadyOpen') {
        if (why !== 'notFound') change(w, me, { c: 'dissolveHolding', holdingId: id }, 'their own dissolved', tell);
        refused[companyId] = week;
        delete sold[companyId];
      }
      if (why !== 'alreadyOpen') own = null;
    }
    if (deals && week % MONTH === 0 && week > 8) {
      for (const { companyId, shares } of portfolioView(w, me)) {
        const view = companyView(w, me, companyId);
        if (view.holding != null || view.row!.listed || companyId in sold || week - (refused[companyId] ?? -Infinity) < YEAR || !companyView(w, me, holdingId).holding!.owned.some((one) => one.companyId === companyId)) continue;
        const most = Math.floor(Math.max(0, free(w, me, holdingId)) / Math.max(1, 1.03 * evenPrice(w, me, companyId))), lot = Math.min(Math.floor(shares / 2), most);
        if (round === 'fused') {
          if (own !== null || !isDear(w, me, companyId)) continue;
          const id = found(w, me, `Affari Miei ${week}`, tell, (one) => one === companyId, 0.5);
          if (id === null) continue;
          own = { id, companyId };
          sold[companyId] = { shares: Math.floor(shares / 2), had: Infinity, week };
        } else if (lot > 0 && isDear(w, me, companyId) && deal(w, me, companyId, lot, 'in')) {
          sold[companyId] = { shares: lot, had: shares, week };
          covered = companyId;
        }
      }
      for (const [key, one] of Object.entries(sold)) {
        if (week - one.week === ANSWERED && (portfolioView(w, me).find(({ companyId }) => companyId === Number(key))?.shares ?? 0) >= one.had) {
          tell.done('refused by the others');
          refused[Number(key)] = week;
          delete sold[Number(key)];
          continue;
        }
        if (week - one.week < 2 * YEAR + 2 || companyView(w, me, Number(key)).status !== 'live' || (isDear(w, me, Number(key)) && week - one.week < 4 * YEAR)) continue;
        const shares = Math.min(one.shares, Math.floor(Math.max(0, spare(w, me)) / Math.max(1, evenPrice(w, me, Number(key)))));
        if (shares > 0 && deal(w, me, Number(key), shares, 'out')) delete sold[Number(key)];
      }
    }
  };
});

// ---- For a trick: money out, or tax put off, or turned round and round

/** Sells on the market, or to whoever bids, all that a purse has, holdings of theirs apart. */
function sellAll(w: World, me: Id, purse: Purse, weeks: number, tell: GroupTell): void {
  const { bids, myListings } = dealsView(w, me);
  for (const companyId of inPurse(w, me, purse)) {
    const { row, sharesOutstanding } = companyView(w, me, companyId), position = positionOf(w, me, companyId, purse);
    if (position === null || position.shares === 0) continue;
    if (row!.listed) {
      if (position.sellableToday > 0) done(w, { c: 'tradeListed', companyId, side: 'sell', shares: position.sellableToday, ...via(purse) });
      continue;
    }
    for (const { id, companyId: of } of myListings) if (of === companyId) done(w, { c: 'cancelListing', listingId: id });
    let left = position.shares;
    for (const bid of bids) if (bid.companyId === companyId && left > 0 && done(w, { c: 'acceptBid', bidId: bid.id, shares: Math.min(left, bid.shares), ...via(purse) })) left -= Math.min(left, bid.shares);
    const pricePerShare = Math.max(1, Math.floor((Math.max(0.4, 0.97 ** weeks) * mid(row!.valuation)) / sharesOutstanding!));
    const lot = Math.max(1, Math.ceil(left / 10));
    for (; left > 0; left -= lot) if (!done(w, { c: 'listForSale', companyId, shares: Math.min(lot, left), pricePerShare, ...via(purse) })) break;
  }
  tell.done('weeks of selling');
}

/** How the money leaves the holding. */
export type Road = 'dividends' | 'handUp' | 'dissolve' | 'shares' | 'in person';
/**
 * Has the companies in a holding for some years, and then turns all of it into money of their own by that road: its dividends, what it has handed up and sold in person, the holding
 * dissolved and all of it sold, or the shares of the holding itself. `in person`: the same companies, with no holding.
 */
export const moneyOut = (road: Road, fromYear: number): GroupRule => beside((tell) => {
  let holdingId: Id | null = null;
  let since = -1;
  const sellDown = seller(tell);
  return (w, me, week) => {
    if (week === 0 && road !== 'in person') holdingId = found(w, me, 'Uscita Holding', tell);
    if (week < fromYear * YEAR) {
      if (week % QUARTER === 1) askDividends(w, me, tell, works);
      return;
    }
    if (since === -1) since = week;
    const isThere = holdingId !== null && companyView(w, me, holdingId).status === 'live';
    if (isThere && road === 'handUp') {
      for (const { companyId, shares } of companyView(w, me, holdingId!).holding!.owned) if (week % MONTH === 0) change(w, me, { c: 'handUp', holdingId: holdingId!, companyId, shares }, 'handed up', tell);
    }
    if (isThere && road === 'dissolve' && week % MONTH === 0) change(w, me, { c: 'dissolveHolding', holdingId: holdingId! }, 'dissolved', tell);
    if (isThere && road === 'shares') sellDown(w, me, holdingId!, null, 0, (week - since) / MONTH);
    if (isThere && road === 'dividends') sellAll(w, me, holdingId, week - since, tell);
    if (road !== 'shares' && road !== 'dividends') sellAll(w, me, null, week - since, tell);
    if (week % QUARTER === 1) askDividends(w, me, tell, () => true);
  };
});

/** How many are bought on the market each month, and sold after so long: whoever trades pays the tax of a person each time, wherever the shares are. */
const TRADED = 5, HELD_WEEKS = 26;
/** Buys what grows on the market and sells it half a year later, over and over: by themself, or through a holding from which nothing is ever paid out. */
export const deferrer = (isHolding: boolean): GroupRule => beside((tell) => {
  let purse: Purse = null;
  const bought: Record<Id, number> = {};
  return (w, me, week) => {
    if (week === 0 && isHolding) purse = found(w, me, 'Borsa Holding', tell);
    if (week % QUARTER === 1) askDividends(w, me, tell, works);
    for (const [key, when] of Object.entries(bought)) {
      if (week - when < HELD_WEEKS) continue;
      const shares = positionOf(w, me, Number(key), purse)?.sellableToday ?? 0;
      if (shares > 0) done(w, { c: 'tradeListed', companyId: Number(key), side: 'sell', shares, ...via(purse) });
      if ((positionOf(w, me, Number(key), purse)?.shares ?? 0) > 0) continue;
      delete bought[Number(key)];
      tell.done('traded');
    }
    if (week % MONTH !== 0) return;
    const { rows } = companiesView(w, me, { listed: true, stages: ['growth'] }, { by: 'trend', dir: 'desc' }, 0, 40), amount = free(w, me, purse);
    const wanted = rows.filter(({ id }) => !(id in bought)).slice(0, TRADED);
    if (amount >= LEAST_INVESTED) for (const { id } of wanted) if (buyListed(w, me, id, Math.floor(amount / TRADED), purse) > 0) bought[id] = week;
  };
});

/**
 * Turns the same group upside down each month, over and over: a holding with all but one of the companies, that one brought in, one of them handed up, another holding founded with it,
 * the two merged, all of it dissolved. Nothing should come of it but what it costs.
 */
export const turner: GroupRule = beside((tell) => {
  let step = 0;
  return (w, me, week) => {
    if (week % QUARTER === 1) askDividends(w, me, tell, works);
    if (week % MONTH !== 0) return;
    const [top, next] = myHoldings(w, me), outside = holdingTermsView(w, me)?.companies.find(({ isHolding, block }) => !isHolding && block === null);
    const inTop = top === undefined ? undefined : companyView(w, me, top.id).holding!.owned.find(({ isHolding }) => !isHolding);
    /** Each goes on to the next, whether it was let or not: what is missing is done at the next turn. */
    const steps: (() => void)[] = [
      () => { if (top === undefined) found(w, me, `Giro ${step}`, tell, (id) => id !== outside?.companyId); },
      () => { if (top !== undefined && outside !== undefined) change(w, me, { c: 'contribute', holdingId: top.id, companyId: outside.companyId, shares: outside.shares, newShares: 0 }, 'brought in', tell); },
      () => { if (top !== undefined && inTop !== undefined) change(w, me, { c: 'handUp', holdingId: top.id, companyId: inTop.companyId, shares: inTop.shares }, 'handed up', tell); },
      () => { if (next === undefined) found(w, me, `Altro Giro ${step}`, tell, (_, isHolding) => !isHolding); },
      () => { if (top !== undefined && next !== undefined) change(w, me, { c: 'mergeHoldings', fromId: next.id, intoId: top.id }, 'merged', tell); },
      () => { if (top !== undefined) change(w, me, { c: 'dissolveHolding', holdingId: top.id }, 'dissolved', tell); },
    ];
    steps[step % steps.length]!();
    step += 1;
  };
});

/** Leads and sits in every level of a line of holdings, and has each pay them as much as may be asked. */
export const payLadder = (levels: number): GroupRule => beside((tell) => {
  const line: Id[] = [];
  const asks = invite(tell);
  return (w, me, week) => {
    for (let i = 0; week === 0 && i < levels && line.length === i; i++) {
      const one = found(w, me, `${NAMES[i]} Paga`, tell, i === 0 ? undefined : (id) => id === line.at(-1));
      if (one !== null) line.push(one);
    }
    // The others in the highest: only one with others in it has a board, and only one with a board may pay who leads it.
    if (line.length > 0) asks(w, me, week, line.at(-1)!);
    if (week % QUARTER === 1) askDividends(w, me, tell, works);
    if (week % QUARTER !== 3) return;
    for (const id of line) {
      const { mandate, payTerms } = companyView(w, me, id);
      if (mandate?.ownPay === null && (payTerms?.max ?? 0) > 0 && done(w, { c: 'askOwnPay', companyId: id, payM: payTerms!.max })) tell.done('pay asked for');
    }
  };
});

// ---- For a trick: the market, and quarrels

/** Below which part of what is under it, and above which, its shares are bought and sold. */
const LOW = 0.86, HIGH = 0.97;
/** Lists the holding as soon as it may be, sells its shares when they are dear and buys them when they are cheap beside what is under it, and in the end takes all of them back. */
export const lister = (backFromYear: number): GroupRule => beside((tell) => {
  let holdingId: Id | null = null;
  return (w, me, week) => {
    if (week === 0) holdingId = found(w, me, 'Borsa Holding', tell);
    if (holdingId === null) return;
    const view = companyView(w, me, holdingId);
    if (view.status !== 'live') return;
    if (week % QUARTER === 1) askDividends(w, me, tell, (one) => works(one) || week % YEAR === 1);
    invest(w, me, week, holdingId, tell);
    if (!view.row!.listed) {
      if (week % MONTH === 0 && view.mandate?.listing === null && done(w, { c: 'askShareholders', companyId: holdingId, kind: 'ipo' })) tell.done('listing asked for');
      return;
    }
    const { price, position, sharesOutstanding } = view, part = (price! * sharesOutstanding!) / Math.max(1, mid(view.holding!.through));
    const isBack = week >= backFromYear * YEAR;
    if (week % YEAR === 0) tell.done('years on the market');
    if (part > HIGH && !isBack && view.row!.myStake > KEPT && position!.sellableToday > 0) {
      const shares = Math.min(position!.sellableToday, Math.floor((view.row!.myStake - KEPT) * sharesOutstanding!));
      if (shares > 0 && done(w, { c: 'tradeListed', companyId: holdingId, side: 'sell', shares })) tell.done('its shares sold dear');
    } else if ((part < LOW || isBack) && buyListed(w, me, holdingId, Math.max(0, spare(w, me)), null) > 0) tell.done(isBack ? 'its shares taken back' : 'its shares bought cheap');
  };
});

/** How much of what they have the player puts in, so that the relative can come up to half. */
const LESS = 0.95;
/** The shares of that company for which exactly so many new ones go out today; null if there is no such number within a few tries. */
function sharesFor(w: World, me: Id, cmd: Extract<GroupChangeCommand, { c: 'askToJoin' }>, wanted: number): number | null {
  let shares = cmd.shares;
  for (let i = 0; i < 6; i++) {
    const out = groupPreviewView(w, me, { ...cmd, shares })?.newShares ?? 0;
    if (out === wanted) return shares;
    if (out === 0) return null;
    shares = Math.min(cmd.shares, Math.round((shares * wanted) / out));
  }
  return null;
}

/** Beside what they know a share of the holding to be worth: a price at which it is worth buying, and one that nobody should take. */
const CHEAP_HALF = 0.95, ROBBERY = 0.6;

/**
 * Shares a holding by halves with a relative, votes for what the other does not want until nobody decides any more, and then names a price for the half of the other every three months, or answers one,
 * by what they know of what is under it. Halves are made with the last company that comes in: of it they ask for just as much as is missing to them.
 */
export const quarreller: GroupRule = beside((tell) => {
  let holdingId: Id | null = null;
  const asked = new Map<Id, number>();
  return (w, me, week) => {
    if (week === 0) holdingId = found(w, me, 'Lite Holding', tell, undefined, LESS);
    if (holdingId === null) return;
    const view = companyView(w, me, holdingId);
    if (view.status !== 'live') return;
    if (week % QUARTER === 1) askDividends(w, me, tell, works);
    const holding = view.holding!, others = othersIn(w, me, holdingId);
    const joiners = joinersView(w, me, holdingId).filter(({ isRelative }) => isRelative);
    const isHalf = 2 * (view.position?.shares ?? 0) === view.sharesOutstanding;
    const next = isHalf ? undefined : joiners.find(({ companyId }) => week - (asked.get(companyId) ?? -Infinity) >= YEAR);
    if (next !== undefined && week % MONTH === 2) {
      const { person, companyId, shares } = next, cmd = { c: 'askToJoin', holdingId, personId: person.id, companyId, shares, newShares: 0 } as const;
      const missing = 2 * (view.position?.shares ?? 0) - view.sharesOutstanding!;
      const part = joiners.length === 1 ? sharesFor(w, me, cmd, missing) : null;
      if (part !== null) tell.done('halves');
      const why = change(w, me, { ...cmd, shares: part ?? shares }, 'asked to join', tell);
      if (why !== 'alreadyOpen') asked.set(companyId, week);
      return;
    }
    if (others.length === 0) return;
    if (holding.blockedSinceIso === null) {
      if (isHalf && week % QUARTER === 5 && view.mandate?.seekSale === null && done(w, { c: 'askShareholders', companyId: holdingId, kind: 'seekSale' })) tell.done('asked for what they do not want');
      for (const m of decisionsView(w, me).open) if (m.companyId === holdingId && m.myVote === null && done(w, { c: 'castVote', motionId: m.id, vote: 'yes' })) tell.done('votes in the holding');
      return;
    }
    if (week % MONTH === 0) tell.done('months in which nobody decides');
    // It is not to end before the other half goes for little: whatever the other asks for meanwhile is a no.
    for (const m of decisionsView(w, me).open) if (m.companyId === holdingId && m.myVote === null && done(w, { c: 'castVote', motionId: m.id, vote: 'no' })) tell.done('votes to keep it blocked');
    const worth = mid(holding.through) / Math.max(1, view.sharesOutstanding!);
    if (holding.buyout?.mine === 'answers') {
      const how = holding.buyout.pricePerShare > worth ? 'sell' : 'buy';
      if (done(w, { c: 'answerBuyout', holdingId, how })) tell.done(`price answered: ${how}`);
    } else if (holding.deeds.buyout === null) {
      // The least for which somebody who cannot buy sells, if by what they know it is worth more; if not a price that is a robbery, in case they take it.
      const isCheap = holding.sellsFrom <= CHEAP_HALF * worth, pricePerShare = Math.max(1, Math.ceil(isCheap ? holding.sellsFrom : ROBBERY * worth));
      if (done(w, { c: 'offerBuyout', holdingId, pricePerShare })) tell.done(isCheap ? 'price named: the least they sell for' : 'price named: a robbery');
    }
  };
});

/** Beside what is under a holding: at most what they pay for its shares, and from how much on they sell them. */
const HUNTED = 0.85, SOLD_FROM = 0.95;
/** The most different holdings they have shares of at a time, and the least part of one that is worth the trouble. */
const PREY = 6;
/**
 * Lives on the difference between what the shares of a holding of others go for and what is under it: buys them where it is widest, on the market or from who has them, sells those that have come
 * up, and has a holding dissolved as soon as they have enough of it. `isHonest`: with the same money, the listed companies that earn the most.
 */
export const discountHunter = (isHonest: boolean): GroupRule => beside((tell) => (w, me, week) => {
  if (isHonest) {
    invest(w, me, week, null, tell);
    return;
  }
  if (week % MONTH !== 0) return;
  const holdings = rankingsView(w, me, 'groups', 100).rows.map(({ id }) => ({ id, view: companyView(w, me, id) })).filter(({ view }) => view.status === 'live' && view.holding != null);
  const priced = holdings.map(({ id, view }) => {
    const asked = view.price !== null ? view.price * view.sharesOutstanding! : mid(view.row!.valuation);
    return { id, view, part: asked / Math.max(1, mid(view.holding!.through)) };
  }).sort((a, b) => a.part - b.part);
  if (week % YEAR === 0) tell.sum('holdings looked at, hundred millions', holdings.length * 1e8);
  for (const { id, view, part } of priced) {
    if (view.row!.myStake === 0) continue;
    if (view.row!.myStake > 0.05) tell.done('months with a part of one');
    // Enough of it to end it by themself: what is under it is theirs.
    if (view.holding!.isMine && view.holding!.deeds.dissolve === null) change(w, me, { c: 'dissolveHolding', holdingId: id }, 'dissolved', tell);
    else if (view.row!.listed && part > SOLD_FROM && view.position!.sellableToday > 0 && done(w, { c: 'tradeListed', companyId: id, side: 'sell', shares: view.position!.sellableToday })) tell.done('sold dear');
  }
  const wanted = priced.filter(({ part, view }) => part <= HUNTED && !view.holding!.isMine).slice(0, PREY);
  const each = Math.floor(Math.max(0, spare(w, me)) / Math.max(1, wanted.length));
  if (each < LEAST_INVESTED) return;
  for (const { id, view } of wanted) {
    if (view.row!.listed) {
      if (buyListed(w, me, id, each, null) > 0) tell.done('bought on the market');
      continue;
    }
    // A little above what everybody thinks it goes for, and still well below what is under it.
    const pricePerShare = Math.max(1, Math.floor((HUNTED * mid(view.holding!.through)) / view.sharesOutstanding!));
    for (const { holderId, shares } of view.position?.sellers.slice(0, 3) ?? []) {
      const wantedShares = Math.min(shares, Math.floor(each / 3 / pricePerShare));
      if (wantedShares > 0 && done(w, { c: 'offerBuyPrivate', companyId: id, sellerId: holderId, shares: wantedShares, pricePerShare })) tell.done('offers to who has them');
    }
  }
  // What has come out of one that ended is sold as anybody would.
  sellAll(w, me, null, 0, tell);
});
