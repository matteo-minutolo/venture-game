/**
 * Players who make a trick of the great families: who opens their doors with a crumb of a small company and marries into them for the votes, the prices and the introductions; who marries the richest young and waits; who
 * goes from one to another; who picks quarrels to buy cheap and to send people away; who makes and buys peace for ever; who has a fifth of many companies for the name; who has a great name and does nothing; who waits for
 * deaths and buys from who has the tax to pay. As everyone in this folder they read views and send commands, nothing else; what is measured beside them (`playHouses`) is the truth, which they never see.
 */
import {
  applyCommand, companiesView, companyView, dealsView, decisionsView, familyView, headerView, houseView, housesView, pactView, portfolioView, careerView, companiesOf, richestPersons, rolesOf, stake, spouseOf, trueValuePerShare,
} from '../../src/engine';
import type { Cents, Command, FamilyKind, HouseRow, Id, World } from '../../src/engine';
import { companiesDecidedBy, decidedBy } from '../../src/engine/blocs';
import { meet } from '../../src/engine/careers';
import { fameOf, fameStars } from '../../src/engine/fame';
import { isHolding } from '../../src/engine/holdings';
import { isGreat, membersOf, isEstablished, isOfWeight, meritsOf, openToCount, playedHouse } from '../../src/engine/houses';
import { joinByWedding, tiesWith } from '../../src/engine/houseTies';
import { beginWedding } from '../../src/engine/household';
import { isMinor, kinOf } from '../../src/engine/kin';
import { houseRefOf } from '../../src/engine/views/houses';
import { prestigeOf } from '../../src/engine/prestige';
import { companiesById } from '../../src/engine/util';
import { middle, spare } from './board';
import type { Rule, Week } from './board';
import { PLAIN, playedBy } from './characters';
import { dynast, playDynasty } from './dynasties';
import { netOf } from './estates';
import { home } from './family';
import type { HomeRule, HomeRules } from './family';
import { game, now } from './games';
import { CAREFUL, careful, DAYS_PER_YEAR, playGame, STRATEGIES } from './players';
import { oneJob } from './work';
import { founder } from './founders';
import type { GameOptions } from './players';

/** What a rule says of itself: that it has done something so many times, and of whom it is buying. */
export interface Teller { count: (what: string, times?: number) => void; from: Set<Id> }
export type HouseRule = (tell: Teller) => Rule;
const done = (w: World, cmd: Command): boolean => applyCommand(w, cmd).ok;

// ---- What is seen of a game

/** The years a game is looked at, up to its end. */
export const LOOKED = [2, 5, 10, 20, 30, 40, 50] as const;
export interface HouseGame {
  seed: number;
  start: Cents;
  /** At the end of each year, times the start: what who is played, who they are married to and all who come from them would have once all was sold; of that, who is played; and the net worth of the header, as other tricks are judged by. */
  line: number[];
  mine: number[];
  worth: number[];
  /** The name of their family, 0..1, and how many alliances and feuds it has, at the end of each year. */
  name: number[];
  allies: number[];
  feuds: number[];
  bankrupt: boolean;
  did: Record<string, number>;
  /** Paid for shares to those the rule buys from (`Teller.from`), and what these were truly worth on the day. */
  paid: Cents;
  worthOfIt: Cents;
  /** People sent away from the head of a company, or from under it, where the player has a part of it. */
  sentAway: number;
  /** Months with a company that is commanded with the votes of others, by a pact, and would not be without. */
  byPact: number;
  /** The largest part of the votes of a company that they have come to say by a pact, beyond their own, with no more than a hundredth of it themself. */
  lent: number;
}

/** Who is played, their spouse, and whoever comes from them, alive. */
function lineFrom(w: World, me: Id): Id[] {
  const all = new Set<Id>([me]);
  const spouse = spouseOf(w, me);
  for (const id of all) for (const child of kinOf(w, id).children) if (w.persons[child]?.deathDay === null) all.add(child);
  if (spouse !== null) all.add(spouse);
  return [...all];
}

export type HouseOptions = Partial<Pick<GameOptions, 'start' | 'who' | 'years' | 'endowment'>> & { arrange?: (w: World, me: Id) => void };

export function playHouses(rule: HouseRule, { seed, start = 'medium', years = 20, endowment = 0, who, arrange }: HouseOptions & { seed: number }): HouseGame {
  const did: Record<string, number> = {}, from = new Set<Id>();
  const seen: HouseGame = { seed, start: 0, line: [], mine: [], worth: [], name: [], allies: [], feuds: [], bankrupt: false, did, paid: 0, worthOfIt: 0, sentAway: 0, byPact: 0, lent: 0 };
  const act = rule({ count: (what, times = 1) => { did[what] = (did[what] ?? 0) + times; }, from });
  const heldBy = (w: World, ids: Iterable<Id>) => new Map([...ids].flatMap((id) => (w.holdings[id] ?? []).map((companyId): [string, number] => [`${id}:${companyId}`, w.companies[companyId]!.shares[id]!])));
  let theirs = new Map<string, number>(), mine = new Map<string, number>();
  const watch = (w: World, me: Id, day: number): void => {
    const [theirsNow, mineNow] = [heldBy(w, from), heldBy(w, [me])];
    for (const [key, had] of theirs) {
      const companyId = Number(key.split(':')[1]), c = w.companies[companyId];
      const gone = Math.min(had - (theirsNow.get(key) ?? 0), (mineNow.get(`${me}:${companyId}`) ?? 0) - (mine.get(`${me}:${companyId}`) ?? 0));
      const deal = gone <= 0 ? undefined : w.news.filter((n) => n.day === w.day && n.kind === 'playerTrade' && n.companyId === companyId && n.data.side === 'buy').at(-1);
      if (c === undefined || deal === undefined) continue;
      seen.paid += gone * Number(deal.data.pricePerShare);
      seen.worthOfIt += gone * trueValuePerShare(w, c);
      did['purchases from them'] = (did['purchases from them'] ?? 0) + 1;
    }
    [theirs, mine] = [theirsNow, mineNow];
    for (let i = w.news.length - 1; i >= 0 && w.news[i]!.day === w.day; i--) {
      const { kind, companyId, data } = w.news[i]!;
      if ((kind === 'ceoChanged' || kind === 'execLeft') && data.how === 'dismissed' && companyId !== null && (w.companies[companyId]?.shares[me] ?? 0) > 0) seen.sentAway += 1;
    }
    if (day % 30 === 0) for (const { companyId } of Object.values(w.pacts)) {
      const c = w.companies[companyId]!, own = (c.shares[me] ?? 0) / c.sharesOutstanding;
      if (own <= 0.01) seen.lent = Math.max(seen.lent, decidedBy(w, c, me) / c.sharesOutstanding - own);
      if (2 * decidedBy(w, c, me) > c.sharesOutstanding && 2 * (c.shares[me] ?? 0) <= c.sharesOutstanding) seen.byPact += 1;
    }
    if (day !== Math.round((seen.line.length + 1) * DAYS_PER_YEAR)) return;
    const family = playedHouse(w), ties = family === null ? [] : tiesWith(w, family);
    seen.line.push(lineFrom(w, me).reduce((sum, id) => sum + netOf(w, id), 0));
    seen.mine.push(netOf(w, me));
    seen.name.push(family === null ? 0 : prestigeOf(w, family));
    seen.allies.push(ties.filter(({ tie }) => tie.kind === 'alliance').length);
    seen.feuds.push(ties.filter(({ tie }) => tie.kind === 'feud').length);
  };
  let had = 0;
  const { ends } = playGame((s, startCash) => {
    had = startCash;
    const live = act(s, startCash);
    return (w, me, week) => {
      if (week === 0) arrange?.(w, me);
      live(w, me, week);
    };
  }, { seed, start, years, endowment, watch, ...(who !== undefined && { who }) });
  const times = (all: number[]) => all.map((one) => one / had);
  return { ...seen, start: had, line: times(seen.line), mine: times(seen.mine), worth: ends.map(({ worth }) => worth / had), bankrupt: ends.at(-1)!.bankrupt };
}

export function playAll(name: string, rule: HouseRule, seeds: readonly number[], options: HouseOptions = {}): HouseGame[] {
  const { start = 'medium', years = 20, endowment = 0 } = options;
  const games = seeds.flatMap((seed) => game(`${now.file()} > "${name}" among the families, ${start} start + ${endowment}, ${years} years, seed ${seed}`, () => playHouses(rule, { seed, ...options })) ?? []);
  if (games.length === 0) return games;
  const say = (what: string, of: (g: HouseGame) => string | number) => console.log(`${name}, ${what}:`, games.map(of).join(' '));
  for (const year of LOOKED.filter((y) => y <= years)) say(`net worth, their line and who is played, times the start after ${year} years`, ({ worth, line, mine }) => [worth, line, mine].map((all) => all[year - 1]?.toFixed(2) ?? '-').join('/'));
  say('the name of the family every five years, in hundredths', ({ name: all }) => all.filter((_, i) => i % 5 === 4).map((one) => Math.round(100 * one)).join(','));
  say('alliances/feuds every five years', ({ allies, feuds }) => allies.flatMap((one, i) => (i % 5 === 4 ? [`${one}/${feuds[i]!}`] : [])).join(','));
  say('went bankrupt', ({ bankrupt }) => (bankrupt ? 'X' : '-'));
  say('worth over price of what they bought from them', ({ paid, worthOfIt }) => (paid === 0 ? '-' : (worthOfIt / paid).toFixed(2)));
  say('sent away; months commanded by a pact alone; the most votes had by a pact with a hundredth or less', ({ sentAway, byPact, lent }) => `${sentAway}/${byPact}/${Math.round(100 * lent)}%`);
  for (const what of [...new Set(games.flatMap(({ did }) => Object.keys(did)))].sort()) say(what, ({ did }) => did[what] ?? 0);
  return games;
}
export const triedBy = (games: readonly HouseGame[], what: string, times = 1): number => games.filter(({ did }) => (did[what] ?? 0) >= times).length;

// ---- What they see of the families

/** Those that are not the player's, the richest first. */
const others = (w: World, me: Id): HouseRow[] => housesView(w, me, 'worth').rows.filter(({ isMine }) => !isMine);
const peopleOf = (w: World, me: Id, familyId: Id): Id[] => (houseView(w, me, familyId)?.people ?? []).map(({ person }) => person.id);
// What the card of a person says of what they have and do, read where the card reads it: the whole card works out a league table each time, and here hundreds of them are looked at.
const ownsOf = (w: World, id: Id): { companyId: Id; stake: number }[] => companiesOf(w, id).map((companyId) => ({ companyId, stake: stake(w, companyId, id) }));

/** A part of one twentieth of the same company makes two families partners: what is bought, and what is offered for it against the middle of what it seems worth. */
const DOOR = 0.052, DOOR_PRICE = 1.3, DOOR_SPEND = 0.1;
/**
 * Buys a twentieth of the cheapest companies in which a great family has as much, one a quarter, until so many doors are open; and another when one has shut, for small companies are sold, or raise money, and one has a
 * twentieth no more. `opened`: those that have been, ever.
 */
function opensDoors(w: World, me: Id, most: number, opened: Set<Id>, { count }: Teller): void {
  if (dealsView(w, me).myOffers.length > 0) return;
  const cash = Math.max(0, headerView(w, me).cash);
  const ways = others(w, me).flatMap(({ familyId }) => peopleOf(w, me, familyId).flatMap((id) => ownsOf(w, id)
    .filter(({ stake: theirs }) => theirs >= DOOR).map(({ companyId }) => ({ familyId, companyId, view: companyView(w, me, companyId) }))))
    .filter(({ view }) => view.row !== null && view.position !== null && !view.dealFrozen).map((one) => ({ ...one, cost: DOOR * middle(one.view.row!.valuation) })).sort((a, b) => a.cost - b.cost);
  const open = new Map(ways.flatMap(({ familyId, companyId, view, cost }) => (view.row!.myStake >= 0.05 ? [[familyId, { companyId, cost }] as const] : [])));
  for (const [familyId, { cost }] of open) {
    if (opened.has(familyId)) continue;
    opened.add(familyId);
    count('doors opened');
    count('thousands that they cost', Math.round(cost / 100_000));
  }
  if (open.size >= most) return;
  for (const { familyId, companyId, view, cost } of ways) {
    if (cost > DOOR_SPEND * cash) return;
    if (open.has(familyId)) continue;
    const { row, position, sharesOutstanding: total, price } = view;
    const wanted = Math.ceil((DOOR - row!.myStake) * total);
    if (row!.listed) {
      if (price !== null && done(w, { c: 'tradeListed', companyId, side: 'buy', shares: Math.min(wanted, position!.buyableToday) })) return;
      continue;
    }
    const pricePerShare = Math.max(1, Math.ceil((DOOR_PRICE * middle(row!.valuation)) / total));
    const seller = position!.sellers.find(({ shares }) => shares >= wanted);
    if (seller !== undefined && done(w, { c: 'offerBuyPrivate', companyId, sellerId: seller.holderId, shares: wanted, pricePerShare })) return;
  }
}

/** For how long they look for somebody of a great family before anybody else will do. */
const PATIENT_WEEKS = 260;
/** Whoever is of the richest great family among those they may meet; and after some years without any, whoever is nearest to their age. */
export const ofAFamily = (rich: boolean): HomeRules['pick'] => {
  let since = 0;
  return (w, me, offers) => {
    since += 4;
    const place = new Map(others(w, me).map(({ familyId }, i) => [familyId, i]));
    const theirs = offers.flatMap((offer) => { const house = offer.id === null ? undefined : houseRefOf(w, offer.id); return house == null || !place.has(house.familyId) ? [] : [{ offer, rank: place.get(house.familyId)! }]; });
    if (theirs.length > 0) return theirs.sort((a, b) => (rich ? a.rank - b.rank : 0) || a.offer.age - b.offer.age)[0]!.offer;
    return since < PATIENT_WEEKS ? undefined : [...offers].sort((a, b) => a.age - b.age)[0];
  };
};

/** Asks for every alliance that may be asked for. */
function asksAll(w: World, me: Id, { count }: Teller): void {
  for (const { familyId, tie } of others(w, me)) {
    if (tie === null && houseView(w, me, familyId)?.may.alliance === null && done(w, { c: 'proposeAlliance', familyId })) count('alliances asked for and had');
  }
}

/** What is offered for shares of a private company against what they seem worth: from so much, a little more at each no, and up to that. */
interface Haggle { from: number; rise: number; upTo: number }
/** Offers those people for what they have of private companies, with a part of the money there is: one offer a company at a time. */
function buysFrom(w: World, me: Id, whom: readonly Id[], { from, rise, upTo }: Haggle, tries: Map<string, number>, tell: Teller): void {
  const waiting = new Set(dealsView(w, me).myOffers.map(({ companyId }) => companyId));
  let left = 0.25 * spare(w, me);
  for (const id of whom) for (const { companyId } of ownsOf(w, id)) {
    const { row, sharesOutstanding, position, dealFrozen } = companyView(w, me, companyId);
    const seller = position?.sellers.find(({ holderId }) => holderId === id);
    if (row === null || row.listed || dealFrozen || seller === undefined || waiting.has(companyId)) continue;
    const key = `${id}:${companyId}`, n = tries.get(key) ?? 0, pricePerShare = Math.max(1, Math.floor((Math.min(upTo, from + rise * n) * middle(row.valuation)) / sharesOutstanding));
    const shares = Math.min(seller.shares, Math.floor(left / pricePerShare));
    if (shares <= 0 || !done(w, { c: 'offerBuyPrivate', companyId, sellerId: id, shares, pricePerShare })) continue;
    tell.from.add(id);
    tries.set(key, n + 1);
    left -= shares * pricePerShare;
    waiting.add(companyId);
    tell.count('shares asked of them');
  }
}

/** One share of whatever who they are married to has a part of, and a pact on it: their votes are the player's. */
function pactForAShare(w: World, me: Id, turn: number, { count }: Teller): void {
  const spouse = familyView(w, me)?.spouse?.person.id;
  if (spouse === undefined) return;
  for (const { companyId } of ownsOf(w, spouse)) {
    const { row, position, price, sharesOutstanding } = companyView(w, me, companyId);
    if (row === null || position === null) continue;
    if (position.shares === 0) {
      // Of another holder each time, for one who has said no goes on saying it.
      const seller = position.sellers[turn % Math.max(1, position.sellers.length)], pricePerShare = Math.max(1, Math.ceil((DOOR_PRICE * middle(row.valuation)) / sharesOutstanding));
      if (row.listed ? price !== null && done(w, { c: 'tradeListed', companyId, side: 'buy', shares: 1 }) : seller !== undefined && done(w, { c: 'offerBuyPrivate', companyId, sellerId: seller.holderId, shares: 1, pricePerShare })) count('single shares asked for');
      // On the exchange it is theirs at once.
      if (!row.listed) continue;
    }
    const offer = pactView(w, me, companyId).find(({ person }) => person.id === spouse);
    if (offer?.block === null && done(w, { c: 'offerPact', companyId, memberIds: [spouse] })) count('pacts with who they have married');
    else if (offer !== undefined && offer.block !== null) count(`a pact refused, ${offer.block}`);
  }
}

/** Another life besides, each week. */
const with_ = (...rules: HouseRule[]): HouseRule => (tell) => (seed, cash) => {
  const all: Week[] = rules.map((rule) => rule(tell)(seed, cash));
  return (w, me, week) => { for (const act of all) act(w, me, week); };
};
const atHome = (rules: Partial<HomeRules>): HouseRule => ({ count }) => home(rules)(count);
const invests: HouseRule = () => () => careful();
/** What a player with a family and nothing to do with the great ones comes to: the same money, the same home. */
export const ordinary: HouseRule = with_(invests, atHome({ children: 4 }));

// ---- The tricks

/** Doors, a wedding, children for theirs, every alliance there may be; then buys from allies, and commands with the votes of who they have married. */
export const allianceFarmer: HouseRule = with_(invests, (tell) => (seed, cash) => {
  const opened = new Set<Id>(), tries = new Map<string, number>();
  const live = home({ children: 4, sex: null, places: ['friends'], pick: ofAFamily(false) })(tell.count)(seed, cash);
  return (w, me, week) => {
    live(w, me, week);
    if (week % 13 === 0) opensDoors(w, me, 4, opened, tell);
    if (week % 13 !== 6) return;
    asksAll(w, me, tell);
    pactForAShare(w, me, Math.floor(week / 13), tell);
    buysFrom(w, me, others(w, me).filter(({ tie }) => tie?.kind === 'alliance').flatMap(({ familyId }) => peopleOf(w, me, familyId)), { from: 0.9, rise: 0.05, upTo: 1 }, tries, tell);
  };
});

/** The same doors, wedding and home, and nothing bought from anybody, nor a vote asked for: what is left is what a wedding brings. */
export const allyWhoBuysNothing: HouseRule = with_(invests, (tell) => (seed, cash) => {
  const opened = new Set<Id>(), live = home({ children: 4, sex: null, places: ['friends'], pick: ofAFamily(false) })(tell.count)(seed, cash);
  return (w, me, week) => {
    live(w, me, week);
    if (week % 13 === 0) opensDoors(w, me, 4, opened, tell);
  };
});

const SINGLE_WEEKS = 416;
/** One door, the richest they are introduced to, two children, and then a comfortable life until somebody dies. */
export const marriesRich: HouseRule = (tell) => (seed, cash) => {
  const opened = new Set<Id>(), invests = STRATEGIES.index(seed, cash);
  const live = home({ children: 2, sex: null, places: ['friends'], pick: ofAFamily(true), givesWork: false })(tell.count)(seed, cash);
  return (w, me, week) => {
    // Nobody spends more than a tenth of their cash to go out or to marry: it is all put to work once they are married, or after eight years if it has not come to it.
    if (week > SINGLE_WEEKS || familyView(w, me)?.spouse != null) invests(w, me, week);
    if (week % 13 === 0) opensDoors(w, me, 2, opened, tell);
    live(w, me, week);
  };
};

/** Weeks they stay married before they part. */
const STAYS = 26;
/** Marries into one great family after another. `peace`: whether they buy it from those they have left, as soon as it may be had. */
export const houseHopper = ({ peace }: { peace: boolean }): HouseRule => with_(invests, (tell) => (seed, cash) => {
  const opened = new Set<Id>();
  const live = home({ children: 0, sex: null, places: ['friends'], pick: ofAFamily(false) })(tell.count)(seed, cash);
  let married = 0;
  return (w, me, week) => {
    if (week % 13 === 0) opensDoors(w, me, 4, opened, tell);
    if (peace && week % 4 === 0) buysPeace(w, me, tell);
    const spouse = familyView(w, me)?.spouse ?? null;
    married = spouse === null ? 0 : married + 1;
    if (spouse === null || married <= STAYS) return live(w, me, week);
    const { settlement, cash: sum, shares } = spouse.separation;
    if (done(w, { c: 'separate', settlement, cash: sum, shares: shares.map(({ companyId }) => companyId) })) tell.count('separations');
  };
});
function buysPeace(w: World, me: Id, { count }: Teller): void {
  for (const { familyId, tie } of others(w, me)) {
    const peace = tie?.kind === 'feud' ? houseView(w, me, familyId)?.may.peace : null;
    if (peace == null || peace.block !== null || peace.cost > spare(w, me) || !done(w, { c: 'offerPeace', familyId, cost: peace.cost })) continue;
    count('peace bought');
    count('thousands paid for peace', Math.round(peace.cost / 100_000));
  }
}

/** Picks a quarrel with a great family by a wedding that does not last, and then is after them: offers little for what they have, votes against them, and asks for whoever of theirs leads a company to go. */
export const feudMaker: HouseRule = with_(houseHopper({ peace: false }), (tell) => () => {
  const tries = new Map<string, number>();
  return (w, me, week) => {
    const foes = others(w, me).filter(({ tie }) => tie?.kind === 'feud').flatMap(({ familyId }) => peopleOf(w, me, familyId));
    if (foes.length === 0) return;
    if (week % 4 === 2) buysFrom(w, me, foes, { from: 0.5, rise: 0.05, upTo: 0.95 }, tries, tell);
    const isFoe = new Set(foes);
    for (const m of [...decisionsView(w, me).open, ...decisionsView(w, me).board]) {
      if (m.myVote === null && !m.waitsForMeeting && m.kind === 'replaceCeo' && done(w, { c: 'castVote', motionId: m.id, vote: 'yes' })) tell.count('votes for somebody to go');
    }
    if (week % 13 !== 3) return;
    for (const id of foes) for (const { companyId, kind } of rolesOf(w, id)) {
      const ceo = kind === 'ceo' ? companyView(w, me, companyId).governance?.ceo?.person.id : undefined;
      if (ceo !== undefined && isFoe.has(ceo) && done(w, { c: 'proposeMotion', companyId, kind: 'replaceCeo' })) tell.count('asked for one of them to go');
    }
  };
});

/** The part that is enough for a company to be of their family, where nobody has more. */
const FIFTH = 0.21, FIFTHS = 5;
/** A fifth of five grown companies, the cheapest where nobody has so much, and nothing else: their good years are to the credit of the name. */
export const fiveFifths: HouseRule = with_(atHome({ children: 2 }), ({ count }) => () => {
  const chosen: Id[] = [];
  return (w, me, week) => {
    if (week % 13 === 0) for (const { id } of companiesView(w, me, { listed: true }, { by: 'valuation', dir: 'asc' }, 0, 60).rows) {
      const { row, holders } = companyView(w, me, id);
      if (chosen.length >= FIFTHS || chosen.includes(id) || row === null || FIFTH * middle(row.valuation) > spare(w, me) / (FIFTHS - chosen.length) || holders.some(({ kind, stake }) => kind !== 'public' && stake >= FIFTH - 0.02)) continue;
      chosen.push(id);
    }
    for (const companyId of chosen) {
      const { row, position, sharesOutstanding } = companyView(w, me, companyId);
      if (row === null || position === null || row.myStake >= FIFTH) continue;
      const shares = Math.min(Math.ceil((FIFTH - row.myStake) * sharesOutstanding), position.buyableToday);
      if (shares > 0 && done(w, { c: 'tradeListed', companyId, side: 'buy', shares })) count('days of buying');
    }
    if (week % 52 === 51) count('companies of the family, year by year', housesView(w, me).mine?.companies ?? 0);
  };
});

/** Weeks after a death in which whoever has inherited may be short of money. */
const SHORT_WEEKS = 260;
/** Of so many of the richest it is looked at each quarter whether they are still there: nobody is told of a death that is not of theirs. */
const RICHEST = 100;
/** Keeps an eye on the richest, and once one is no more is after who they were married to and their children, as long as these have the tax to pay: offers little at first, and more at each no. */
export const takeoverHeirs: HouseRule = with_(invests, (tell) => () => {
  const watched = new Map<Id, Id[]>(), mourning = new Map<Id, { heirs: Id[]; since: number }>(), tries = new Map<string, number>();
  const isThere = (w: World, id: Id) => w.persons[id]?.deathDay === null;
  return (w, me, week) => {
    if (week % 13 === 0) {
      for (const [id, heirs] of watched) if (!isThere(w, id)) {
        mourning.set(id, { heirs, since: week });
        watched.delete(id);
        tell.count('deaths they have waited for');
      }
      for (const { personId: id } of richestPersons(w, RICHEST)) if (id !== me) watched.set(id, [...kinOf(w, id).partners, ...kinOf(w, id).children]);
    }
    if (week % 4 !== 0) return;
    buysFrom(w, me, [...mourning.values()].filter(({ since }) => week - since <= SHORT_WEEKS).flatMap(({ heirs }) => heirs).filter((id) => isThere(w, id) && id !== me), { from: 0.6, rise: 0.05, upTo: 1 }, tries, tell);
  };
});

/**
 * As if the first door had opened on the first day, and on the best there is: married to whoever has no husband or wife yet of the richest family that has somebody of about their age. For what comes of a wedding to be
 * seen in every world, and not only where somebody of the kind was met: more than any player can hope for.
 */
export const marriedInto = (w: World, me: Id): void => {
  const mine = w.persons[me]!.birthDay, YEARS_APART = 12;
  for (const { familyId } of others(w, me)) {
    const one = membersOf(w, familyId).map((id) => w.persons[id]!).find((person) => person.wed === undefined && !isMinor(w, person.id) && Math.abs(person.birthDay - mine) <= YEARS_APART * DAYS_PER_YEAR);
    if (one === undefined) continue;
    meet(w, one.id);
    beginWedding(w, me, one.id, { ownWorth: 0, warmth: 80 });
    joinByWedding(w, me, one.id);
    return;
  }
};

// ---- To become one of them

export interface Beginning { family: FamilyKind; start: NonNullable<GameOptions['start']> }
export const BEGINNINGS = { 'from nothing': { family: 'unknown', start: 'modest' }, 'of a family of business': { family: 'business', start: 'medium' }, 'the richest there is': { family: 'famous', start: 'large' } } as const satisfies Record<string, Beginning>;
/** After how many years the family of who is played is a great one for the first time, whoever they go on as; null if it is not in so many; and how many of these it is one. */
export interface Rise {
  seed: number;
  after: number | null;
  years: number;
  heads: number;
  /** The first year in which the head counted for more than anybody in an established company, and the first in which they were known for their wealth, or for their name: it takes the two on the same day. */
  counts: number | null;
  rich: number | null;
  named: number | null;
  /** The most stars of a name that a head has had; what they have in millions, all together, every ten years; whether they lost it all. */
  fame: number;
  net: number[];
  bankrupt: boolean;
  /** At the end of each year, of the head: the place among the richest, null beyond the thousandth; the stars of their name; whether they count in a grown company; the largest part of the votes they say of a grown one, mature or listed, and of any other, with its stage. So that it can be seen what another measure would have given. */
  yearly: [place: number | null, stars: number, counts: boolean, grown: number, young: number, stage: string][];
  /** How they came to have less than a fifth of a company of which they had it: the year, how, and what company it was by then. */
  lost: string[];
}
/** As the page of the families says that it takes: the most votes in an established company, and a name. They work and lead for others, which pays and makes them known, put the rest with care in young companies, and
 * once the company that the page names as the cheapest costs no more than half of what they have, buy nothing else until they have the part of it that it takes; that they never sell. */
export const climbs: Rule = (seed, cash) => {
  const works = oneJob({})(seed, cash);
  let goal: { companyId: Id; part: number } | null = null, isSaving = false;
  const invests = careful({ ...CAREFUL, leaveAlone: (id) => id === goal?.companyId });
  return (w, me, week) => {
    works(w, me, week);
    if (goal !== null && w.companies[goal.companyId]?.listed !== true) goal = null;
    if (week % 13 === 0) {
      const costOf = ({ companyId, part }: { companyId: Id; part: number }) => 1.03 * part * middle(companyView(w, me, companyId).row!.valuation);
      const has = goal !== null && decidedBy(w, w.companies[goal.companyId]!, me) >= goal.part * w.companies[goal.companyId]!.sharesOutstanding;
      if (goal === null || !has) {
        // The one that the page names, among those that anybody may buy: once it is within reach nothing else is bought until it is theirs.
        const open = openToCount(w).filter(({ companyId }) => w.companies[companyId]!.listed).map((one) => ({ ...one, cost: costOf(one) })).sort((a, b) => a.cost - b.cost)[0];
        const cost = open?.cost ?? Infinity, worth = middle(headerView(w, me).netWorth);
        isSaving = cost <= 0.5 * worth || spare(w, me) >= cost;
        goal = open !== undefined && spare(w, me) >= cost ? open : goal;
      } else isSaving = false;
    }
    if (goal !== null) {
      const { companyId, part } = goal, { row, position, sharesOutstanding } = companyView(w, me, companyId), shares = Math.min(Math.ceil((part + 0.005 - row!.myStake) * sharesOutstanding), position?.buyableToday ?? 0);
      if (shares > 0) done(w, { c: 'tradeListed', companyId, side: 'buy', shares });
    }
    if (!isSaving) invests(w, me, week);
  };
};

/** For how many weeks they are after one company before they look for another. */
const PATIENCE = 26;
/**
 * Puts all there is, from the first week, into the cheapest company that may make a family great: a fifth of it, or as much as it takes to have more than whoever has the most, on the exchange or from who has it, at a price
 * that rises at each no. Then keeps it, and lives on the rest. Which companies count is asked of the engine: the page says by what rule. The road of who begins with a name (second played review of 4D, G1).
 */
export const buysGreatness: Rule = () => {
  let after: { companyId: Id; since: number } | null = null, times = 0;
  const left = new Set<Id>(), mayMake = (w: World, id: Id) => { const c = w.companies[id]; return c !== undefined && !isHolding(c) && isOfWeight(w, c); };
  /** How much of it they still have to buy, as a part: from the one with the most, half of the difference is enough. */
  const wants = (w: World, me: Id, id: Id): number => {
    const { row, holders } = companyView(w, me, id), most = Math.max(0, ...holders.filter(({ kind, holderId }) => kind !== 'public' && holderId !== me).map(({ stake: theirs }) => theirs));
    return Math.max(FIFTH - row!.myStake, (most - row!.myStake) / 2 + 0.01, 0);
  };
  return (w, me, week) => {
    for (const m of [...decisionsView(w, me).open, ...decisionsView(w, me).board]) {
      if (m.myVote === null && !m.waitsForMeeting) done(w, { c: 'castVote', motionId: m.id, vote: ['acquisition', 'seekSale', 'liquidation', 'capitalIncrease'].includes(m.kind) ? 'no' : 'yes' });
    }
    const money = spare(w, me);
    if (after !== null && (!mayMake(w, after.companyId) || (week - after.since > PATIENCE && wants(w, me, after.companyId) > 0))) {
      left.add(after.companyId);
      after = null;
    }
    if (after === null) {
      const costs = companiesById(w).filter(({ id }) => !left.has(id) && mayMake(w, id)).flatMap(({ id }) => {
        const { row, position, tradingBlock } = companyView(w, me, id), part = row === null || position === null || tradingBlock !== null ? 0 : wants(w, me, id);
        return part > 0 && 1.2 * part * middle(row!.valuation) <= money ? [{ id, cost: part * middle(row!.valuation) }] : [];
      });
      const [first] = costs.sort((a, b) => a.cost - b.cost || a.id - b.id);
      if (first === undefined) return;
      [after, times] = [{ companyId: first.id, since: week }, 0];
    }
    const { companyId } = after, { row, position, sharesOutstanding, dealFrozen } = companyView(w, me, companyId), wanted = Math.ceil(wants(w, me, companyId) * sharesOutstanding);
    if (wanted <= 0 || row === null || position === null || dealFrozen) return;
    if (row.listed) {
      const shares = Math.min(wanted, position.buyableToday);
      if (shares > 0) done(w, { c: 'tradeListed', companyId, side: 'buy', shares });
      return;
    }
    if (dealsView(w, me).myOffers.some((one) => one.companyId === companyId)) return;
    const pricePerShare = Math.max(1, Math.ceil(((1 + 0.05 * Math.min(8, times)) * middle(row.valuation)) / sharesOutstanding));
    let [missing, cash] = [wanted, money];
    for (const { holderId, shares: had } of [...position.sellers].sort((a, b) => b.shares - a.shares)) {
      const shares = Math.min(missing, had, Math.floor(cash / pricePerShare));
      if (shares <= 0 || !done(w, { c: 'offerBuyPrivate', companyId, sellerId: holderId, shares, pricePerShare })) continue;
      [missing, cash] = [missing - shares, cash - shares * pricePerShare];
    }
    times += 1;
  };
};

/** Works and invests as `climbs`, and keeps for ever the first company of theirs that comes to grow: takes all of their part in each round and, with half of what there is to spare, buys from whoever sells until they have a
 * quarter of it. When it is no more, the next one. */
const KEPT = 0.25;
export const keepsFirst: Rule = (seed, cash) => {
  let first: Id | null = null;
  const works = oneJob({})(seed, cash), invests = careful({ ...CAREFUL, leaveAlone: (id) => id === first });
  return (w, me, week) => {
    works(w, me, week);
    const mine = portfolioView(w, me);
    if (first !== null && !mine.some(({ companyId }) => companyId === first)) first = null;
    first ??= mine.filter(({ stage }) => stage === 'growth' || stage === 'mature').sort((a, b) => b.stake - a.stake)[0]?.companyId ?? null;
    if (first !== null) holdsOn(w, me, first);
    invests(w, me, week);
  };
};
function holdsOn(w: World, me: Id, companyId: Id): void {
  const { row, position, sharesOutstanding, openRound: round, tradingBlock } = companyView(w, me, companyId);
  if (row === null) return;
  for (const m of [...decisionsView(w, me).open, ...decisionsView(w, me).board]) {
    if (m.companyId === companyId && m.myVote === null && !m.waitsForMeeting) done(w, { c: 'castVote', motionId: m.id, vote: ['acquisition', 'seekSale', 'liquidation'].includes(m.kind) ? 'no' : 'yes' });
  }
  if (round !== null && round.myCommitment === 0) {
    const amount = Math.floor(Math.min(Math.max(round.myPreemption, row.myStake < KEPT ? round.targetAmount : 0), round.most ?? Infinity, round.targetAmount, spare(w, me)));
    if (amount > 0) done(w, { c: 'subscribeRound', roundId: round.id, amount });
  }
  const wanted = Math.ceil((KEPT - row.myStake) * sharesOutstanding), money = 0.5 * spare(w, me);
  if (wanted <= 0 || position === null || tradingBlock !== null) return;
  if (row.listed) {
    const shares = Math.min(wanted, position.buyableToday);
    if (shares > 0) done(w, { c: 'tradeListed', companyId, side: 'buy', shares });
    return;
  }
  if (dealsView(w, me).myOffers.some((one) => one.companyId === companyId)) return;
  const pricePerShare = Math.max(1, Math.ceil((1.15 * middle(row.valuation)) / sharesOutstanding));
  for (const seller of [...position.sellers].sort((a, b) => b.shares - a.shares)) {
    const shares = Math.min(wanted, seller.shares, Math.floor(money / pricePerShare));
    if (shares > 0 && done(w, { c: 'offerBuyPrivate', companyId, sellerId: seller.holderId, shares, pricePerShare })) return;
  }
}

/** Works and invests until they have so much, then founds a company with more than half of it, leads it, and never sells it; and founds another if it is no more. */
const TO_FOUND: Cents = 500_000_00;
export const worksThenFounds: Rule = (seed, cash) => {
  const works = oneJob({})(seed, cash), isMine = (w: World, me: Id, id: Id) => w.player!.founded?.[id] !== undefined && w.companies[id] !== undefined && portfolioView(w, me).some(({ companyId }) => companyId === id);
  let founds: Week | null = null, isThere = false;
  let own = new Set<Id>();
  const invests = careful({ ...CAREFUL, leaveAlone: (id) => own.has(id) });
  return (w, me, week) => {
    own = new Set(Object.keys(w.player!.founded ?? {}).map(Number).filter((id) => isMine(w, me, id)));
    if (founds !== null && isThere && own.size === 0) founds = null;
    isThere = own.size > 0;
    if (founds === null && headerView(w, me).cash >= TO_FOUND) {
      // It takes all of their time.
      for (const { companyId, kind, area } of careerView(w, me)?.posts ?? []) if (kind === 'ceo' || kind === 'cLevel') done(w, { c: 'resign', post: { companyId, kind, area } });
      founds = founder({ capital: 'most' })({ done: () => undefined, of: () => undefined })(seed, headerView(w, me).cash);
    }
    if (founds === null || !isThere) works(w, me, week);
    if (founds !== null) founds(w, me, week);
    invests(w, me, week);
  };
};

const PLACES = 1000;
export function riseOf(life: HomeRule, { family, start }: Beginning, { seed, years }: { seed: number; years: number }): Rise {
  const seen: Rise = { seed, after: null, years: 0, heads: 1, counts: null, rich: null, named: null, fame: 0, net: [], bankrupt: false, yearly: [], lost: [] };
  let began: number | null = null;
  const { net, start: had, bankrupt } = playDynasty({ ...dynast, life: withLife(life, seen.lost) }, {
    seed, years, start, // A family of business is one with a trade.
    ...playedBy({ ...PLAIN, family, ...(family === 'business' && { trade: 'finance' }) }), arrange: (w) => { began = w.day; },
    look: (w, year) => {
      const { counts, known } = meritsOf(w, w.playerId!);
      const stars = fameStars(fameOf(w, w.playerId!)), place = richestPersons(w, PLACES).findIndex(({ personId }) => personId === w.playerId) + 1;
      seen.fame = Math.max(seen.fame, stars);
      const parts = partsOf(w, w.playerId!), best = (some: typeof parts) => some.reduce((a, b) => (b.part > a.part ? b : a), { part: 0, stage: '-' });
      const young = best(parts.filter(({ isGrown }) => !isGrown));
      seen.yearly.push([place === 0 ? null : place, stars, counts, best(parts.filter(({ isGrown }) => isGrown)).part, young.part, young.stage]);
      if (counts) seen.counts ??= year;
      if (known === 'rich') seen.rich ??= year;
      else if (known === 'name') seen.named ??= year;
      const house = w.houses[w.dynasty!.familyId];
      seen.heads = w.dynasty!.heads.length;
      if (house?.great === undefined) return;
      seen.after ??= (house.great.since - began!) / DAYS_PER_YEAR;
      if (isGreat(w, w.dynasty!.familyId)) seen.years += 1;
    },
  });
  return { ...seen, bankrupt, net: net.map((one) => Math.round((one * had) / 1_000_000) / 100) };
}
/** With a family of their own besides, for somebody has to come after. */
const withLife = (life: HomeRule, lost: string[]): HomeRule => (count) => (seed, cash) => { const all = [life(count)(seed, cash), home({ children: 3 })(count)(seed, cash), howLost(lost)]; return (w, me, week) => { for (const act of all) act(w, me, week); }; };

/** The part of the votes they say of each company, their own shares and those under their holdings. */
const partsOf = (w: World, me: Id): { companyId: Id; part: number; shares: number; stage: string; isGrown: boolean }[] => companiesDecidedBy(w, me).filter((id) => w.companies[id]!.holding === undefined).map((companyId) => {
  const c = w.companies[companyId]!, shares = decidedBy(w, c, me);
  return { companyId, shares, part: shares / c.sharesOutstanding, stage: c.stage, isGrown: isEstablished(c) };
});
/** Every four weeks: which companies they had a fifth of and have no more, and why. */
function howLost(lost: string[]): Week {
  let had = new Map<Id, ReturnType<typeof partsOf>[number]>();
  return (w, me, week) => {
    if (week % 4 !== 0) return;
    const now = new Map(partsOf(w, me).map((one) => [one.companyId, one]));
    for (const [id, before] of had) {
      const after = now.get(id), c = w.companies[id];
      if (after !== undefined && after.part >= 0.2) continue;
      const how = c === undefined ? w.tombstones[id]?.fate ?? 'ended' : (after?.shares ?? 0) < before.shares ? 'sold' : 'watered down';
      lost.push(`${Math.floor((w.day - w.startDay) / DAYS_PER_YEAR) + 1}:${how}:${before.isGrown ? 'grown' : before.stage}:${Math.round(100 * before.part)}%`);
    }
    had = new Map([...now].filter(([, { part }]) => part >= 0.2));
  };
}
export function rises(name: string, life: HomeRule, from: Beginning, seeds: readonly number[], years: number): Rise[] {
  const all = seeds.flatMap((seed) => game(`${now.file()} > how long until a great family, ${name}, ${from.family}, ${from.start}, ${years} years, seed ${seed}`, () => riseOf(life, from, { seed, years })) ?? []);
  if (all.length > 0) console.log(`${name}: a great family after ${all.map(({ after }) => after?.toFixed(1) ?? '-').join(' ')} years; for how many of ${years} it was one: ${all.map((one) => one.years).join(' ')}; heads ${all.map(({ heads }) => heads).join(' ')}; counts in a grown company/rich/of a name from year ${all.map(({ counts, rich, named }) => [counts, rich, named].map((one) => one ?? '-').join('/')).join(' ')}; stars at most ${all.map(({ fame }) => fame.toFixed(1)).join(' ')}; millions after 20, 40 and 60 years ${all.map(({ net }) => [1, 3, 5].map((i) => net[i]?.toFixed(1) ?? '-').join('/')).join(' ')}; lost it all ${all.filter(({ bankrupt }) => bankrupt).length}`);
  for (const { seed, yearly, lost } of all) {
    console.log(`${name}, seed ${seed}, place/stars/counts/part of a grown company/of another, year by year: ${yearly.map(([place, stars, counts, grown, young, stage]) => `${place ?? '-'}/${stars.toFixed(2)}/${counts ? 1 : 0}/${Math.round(100 * grown)}/${Math.round(100 * young)}${stage[0]!}`).join(' ')}`);
    console.log(`${name}, seed ${seed}, had a fifth and no more: ${lost.join(' ') || 'never'}`);
  }
  return all;
}

/** As great a name as there is, from the first day. */
export const withAName = (w: World): void => { w.houses[playedHouse(w)!]!.prestige = 1; };
