/**
 * The answers to the interface's queries. The interface never reads `World`:
 * what it gets is built here, and every figure about a company goes through
 * knowledge.ts, so that hidden truths cannot reach the screen. What a company is worth
 * is always what it would go for, its name included (see `trueValuation`). Views are copies
 * and looking changes nothing.
 */
import { isoFromDay, nextQuarterStart, quarterStart, yearsBetween } from './calendar';
import { companiesOf, holdersOf, isFounder, stake } from './captable';
import { accessOf, employeesSeen, estimate, eyesOn, growthTrend, middle, nameCounts, publicNetWorth, stars } from './knowledge';
import { balance } from './ledger';
import {
  asksPlayer, awaitsPlayer, canPropose, companiesWithAVote, countVotes, decisiveVote, isAskedByMost, isBoardVoting, isDecidingExit,
  namesFormerCeo, outcomeWithout, pendingMotions, THRESHOLDS, weightOf,
} from './governance';
import { FORCED_SALE_MONTHS, LAST_MONTH } from './insolvency';
import { dividendDue, dividendPerShare } from './lifecycle';
import { tradableToday } from './listed';
import { age, personName, whoIs } from './people';
import { sharesForSale } from './pending';
import { playerEscrow, playerOf } from './playerBooks';
import { askedOf, dividendShortfall, PROPOSABLE_KINDS, proposalBlock } from './proposals';
import { hash01 } from './rng';
import { hasOpenRound } from './rounds';
import { courseCounts, governanceView, personRef, teamCounts } from './teamViews';
import { COURSES, PUBLIC, WORLD } from './types';
import type {
  Bid, BuyOffer, Company, Estimate, Id, Listing, Motion, News, NewsKind, PlayerState, ProposableKind,
  Round, SectorPhase, Stage, Trend, World,
} from './types';
import { companiesById, companyOf, mulDiv } from './util';
// Here for whoever builds a view of their own.
export { eyesOn } from './knowledge';
export { personName } from './people';

// Who governs a company, persons and their fame: views of their own.
export { boardPreviewView, fameRankingView, governanceView, personView } from './teamViews';

import type {
  AcquirerView, AskedView, BidView, CharacterView, CompanyFilter, CompanyRow, CompanySort, CompanyView, DealsView,
  DecisionsView, Header, IdentitiesView, ListingView, MotionView, NewsView, OfferView, OverviewView, PlayerWarning,
  PortfolioRow, PositionView, ProposalOption, RankingView, RoundOffer, RoundView, RulesView, SectorView,
} from './viewTypes';

/** Days for which the player may be told of rules that have come into their game: several may pass between two looks. */
const NEW_RULES_DAYS = 30;
/** News shown on the page of a company. */
const COMPANY_NEWS = 10;
/** News shown on the player's first page. */
const OVERVIEW_NEWS = 10;
/** Days for which a closed vote is still listed among the player's. */
const RECENT_DAYS = 90;
/** The name of the public, for the interface to translate. */
const PUBLIC_NAME = 'public';
const STAGE_ORDER: Record<Stage, number> = {
  idea: 0, seed: 1, early: 2, growth: 3, mature: 4, decline: 5,
};
const byItalian = new Intl.Collator('it').compare;
/** A holder's valuation of a private company is about this much off, either way. */
const HISTORY_BLUR = 1.1;
/** Keeps the draw behind a blurred history apart from other draws with `hash01`. */
const HISTORY_SALT = 3;

/**
 * The details of each kind of news that may be shown: `open` to anyone, `money`
 * only to who may read the company's amounts. Anything not listed is never shown.
 */
const NEWS_KEYS: Record<NewsKind, { open: string[]; money: string[] }> = {
  founded: { open: ['name'], money: [] },
  roundOpened: { open: ['name', 'roundId', 'label'], money: ['targetAmount'] },
  roundClosed: { open: ['name', 'roundId', 'label'], money: ['raised'] },
  roundFailed: { open: ['name', 'roundId', 'label'], money: ['targetAmount'] },
  acquired: { open: ['name', 'acquirerId'], money: ['price', 'pricePerShare'] },
  ipo: { open: ['shares'], money: ['price', 'raised'] },
  dividend: { open: [], money: ['total', 'perShare'] },
  bankrupt: { open: ['name'], money: [] },
  liquidated: { open: ['name'], money: [] },
  ceoChanged: { open: ['name', 'how'], money: [] },
  motionOpened: { open: ['motionId', 'motion'], money: [] },
  motionResolved: { open: ['motionId', 'motion', 'outcome', 'body'], money: [] },
  death: { open: ['name'], money: [] },
  // The player's own doings, which nobody else reads about.
  playerTrade: { open: ['side', 'shares', 'pricePerShare'], money: [] },
  playerForcedSale: { open: ['shares', 'amount', 'covers'], money: [] },
  pendingCancelled: { open: ['what', 'reason', 'amount', 'shares'], money: [] },
  playerAllotment: {
    open: ['roundId', 'label', 'outcome', 'shares', 'paid', 'refunded'], money: [],
  },
  playerDividend: { open: ['gross', 'tax', 'net'], money: [] },
  bidReceived: { open: ['bidId', 'buyerId', 'shares', 'pricePerShare'], money: [] },
  doubled: { open: ['name'], money: [] },
  sectorPhase: { open: ['sectorId', 'phase'], money: [] },
  execHired: { open: ['name', 'area'], money: [] },
  execLeft: { open: ['name', 'area', 'how'], money: [] },
  courseChanged: { open: ['course'], money: [] },
  chairElected: { open: ['name'], money: [] },
  seatChanged: { open: ['change', 'seats'], money: [] },
  split: { open: ['name', 'ratio'], money: [] },
  challenged: { open: ['name'], money: [] },
  overtaken: { open: ['name'], money: [] },
  heldOff: { open: ['name'], money: [] },
  playerYear: { open: ['year', 'net', 'tax', 'bought', 'sold', 'forced'], money: [] },
};


/** Why somebody left a post, as everybody comes to know: the rest is known to who is close to the company. */
const PUBLIC_REASONS: readonly unknown[] = ['retired', 'died'];

function holderOf(w: World, id: Id): { name: string; kind: string } {
  if (id === PUBLIC) return { name: PUBLIC_NAME, kind: 'public' };
  const person = personName(w, id);
  if (person !== null) return { name: person, kind: 'person' };
  const fund = w.funds[id];
  if (fund !== undefined) return { name: fund.name, kind: 'fund' };
  // An offer or a vote may outlive whoever made it.
  return { name: w.companies[id]?.name ?? w.tombstones[id]?.name ?? '', kind: 'company' };
}

export function acquirerOf(w: World, id: unknown): AcquirerView | null {
  if (typeof id !== 'number') return null;
  const company = w.companies[id] ?? w.tombstones[id];
  if (company !== undefined) return { id, name: company.name, isCompany: true };
  const fund = w.funds[id];
  return fund === undefined ? null : { id, name: fund.name, isCompany: false };
}

/** What the observer thinks their shares of a company would go for, rounded outwards. */
function holdingValue(w: World, obs: Id, c: Company): Estimate {
  const { low, high, exact } = estimate(w, obs, c, 'valuation');
  const part = (total: number) => mulDiv(total, c.shares[obs] ?? 0, c.sharesOutstanding);
  const top = part(high);
  return { low: part(low).quotient, high: top.quotient + (top.remainder > 0 ? 1 : 0), exact };
}

/** Cash, in escrow too, plus what the observer thinks their holdings are worth. */
function knownNetWorth(w: World, obs: Id): Estimate {
  const cash = balance(w, obs) + (obs === w.playerId ? playerEscrow(w) : 0);
  const total: Estimate = { low: cash, high: cash, exact: true };
  for (const companyId of companiesOf(w, obs)) {
    const value = holdingValue(w, obs, w.companies[companyId]!);
    total.low += value.low;
    total.high += value.high;
    total.exact &&= value.exact;
  }
  return total;
}

/** Open votes in which the observer has a vote: of the companies they hold, and of the boards they sit on. */
function openMotionsOf(w: World, obs: Id): Motion[] {
  return companiesWithAVote(w, obs)
    .flatMap((id) => pendingMotions(w, id))
    .filter((m) => m.status === 'open' && weightOf(w, m, obs) > 0);
}

/** Open votes in which the player has a say and has not said it; none for any other observer. */
function motionsAwaiting(w: World, obs: Id): Motion[] {
  return obs === w.playerId ? openMotionsOf(w, obs).filter((m) => awaitsPlayer(w, m)) : [];
}

function openRoundOf(w: World, c: Company): Round | null {
  const round = c.lastRoundId === null ? undefined : w.rounds[c.lastRoundId];
  return round?.status === 'open' ? round : null;
}

/**
 * Open rounds of the companies the player holds, to which they have not subscribed,
 * soonest to close first; none for any other observer.
 */
export function roundsAwaiting(w: World, obs: Id): Round[] {
  const state = stateOf(w, obs);
  if (state === null || state.gameOver) return [];
  return companiesOf(w, obs)
    .flatMap((id) => {
      const round = openRoundOf(w, companyOf(w, id));
      return round !== null && round.commitments[obs] === undefined ? [round] : [];
    })
    .sort((a, b) => a.closesDay - b.closesDay || a.id - b.id);
}

const roundViewsAwaiting = (w: World, obs: Id) =>
  roundsAwaiting(w, obs).map((r) => roundView(w, obs, companyOf(w, r.companyId))!);

/** Whether the rules that keep the economy within bounds have begun to come in this month, in a game begun without them. */
function hasNewRules(w: World): boolean {
  const { fromDay } = w.pack.params.model.long;
  return fromDay !== null && w.day >= fromDay && w.day - fromDay <= NEW_RULES_DAYS;
}

export function headerView(w: World, obs: Id): Header {
  const pendingRoundIds = roundsAwaiting(w, obs).map((r) => r.id);
  const today = {
    dateIso: isoFromDay(w.day),
    day: w.day,
    pendingDecisions: motionsAwaiting(w, obs).length + pendingRoundIds.length,
    pendingRoundIds,
    pendingBidIds: obs === w.playerId ? [...w.attention.bidIds] : [],
    gameOver: w.player?.gameOver ?? false,
    ...(hasNewRules(w) && { newRules: true as const }),
  };
  // The observer of a world without a player owns nothing.
  if (w.persons[obs] === undefined) {
    const nothing = { low: 0, high: 0, exact: true };
    return { ...today, cash: 0, netWorth: nothing };
  }
  return { ...today, cash: balance(w, obs), netWorth: knownNetWorth(w, obs) };
}

const VERDICTS: RoundOffer['verdict'][] = ['below', 'within', 'above'];

/** Compares the price of the company's open round with what the observer thinks; null without a round. */
function offerOf(w: World, obs: Id, c: Company): RoundOffer | null {
  const round = openRoundOf(w, c);
  if (round === null) return null;
  const agreed = round.pricePerShare * c.sharesOutstanding;
  const known = estimate(w, eyesOn(w, obs, c), c, 'valuation');
  const verdict = agreed < known.low ? 'below' : agreed > known.high ? 'above' : 'within';
  // First by verdict, since ranges may be wider or narrower, then by how many times the estimate it is.
  const dearness = VERDICTS.indexOf(verdict) + agreed / (agreed + middle(known));
  return { agreed, estimate: known, verdict, dearness };
}

function rowOf(w: World, obs: Id, c: Company): CompanyRow {
  const eyes = eyesOn(w, obs, c);
  return {
    id: c.id,
    name: c.name,
    sectorId: c.sectorId,
    stage: c.stage,
    foundedIso: isoFromDay(c.foundedDay),
    listed: c.listed,
    revenueY: estimate(w, eyes, c, 'revenueY'),
    valuation: estimate(w, eyes, c, 'valuation'),
    myStake: stake(w, c.id, obs),
    offer: offerOf(w, obs, c),
    growthTrend: growthTrend(w, eyes, c),
    sectorPhase: phaseOf(w, c.sectorId),
  };
}

/** The phase of a sector, unless the game has no cycles. */
function phaseOf(w: World, sectorId: string): SectorPhase | null {
  return w.pack.params.model.cycle.on ? w.markets[sectorId]!.phase : null;
}

/** How every sector is going, in the order of the pack; none in games without cycles. */
export function sectorsView(w: World): SectorView[] {
  if (!w.pack.params.model.cycle.on) return [];
  const companies = new Map<string, number>();
  for (const { sectorId } of Object.values(w.companies)) companies.set(sectorId, (companies.get(sectorId) ?? 0) + 1);
  return w.pack.sectors.map(({ id }) => {
    const { phase, phaseSince, index } = w.markets[id]!;
    return { id, phase, sinceIso: isoFromDay(phaseSince), index: [...index], companies: companies.get(id) ?? 0 };
  });
}

function matches(w: World, obs: Id, f: CompanyFilter): (c: Company) => boolean {
  const text = f.text?.toLocaleLowerCase('it') ?? '';
  // An empty selection selects everything.
  const sectors = f.sectorIds?.length ? new Set(f.sectorIds) : null;
  const stages = f.stages?.length ? new Set(f.stages) : null;
  const phases = f.sectorPhases?.length ? new Set<SectorPhase | null>(f.sectorPhases) : null;
  const trends = f.trends?.length ? new Set<Trend | null>(f.trends) : null;
  return (c) =>
    (text === '' || c.name.toLocaleLowerCase('it').includes(text)) &&
    (sectors === null || sectors.has(c.sectorId)) &&
    (phases === null || phases.has(phaseOf(w, c.sectorId))) &&
    (stages === null || stages.has(c.stage)) &&
    (f.listed === undefined || c.listed === f.listed) &&
    (!f.onlyMine || (c.shares[obs] ?? 0) > 0) &&
    (!f.openRound || hasOpenRound(w, c.id)) &&
    (trends === null || trends.has(growthTrend(w, eyesOn(w, obs, c), c)));
}

const TREND_ORDER: Record<Trend, number> = { shrinking: 0, flat: 1, growing: 2, boom: 3 };

/** What a company is sorted on; only what the observer can see. */
function sortKey(w: World, obs: Id, { by, dir }: CompanySort): (c: Company) => number | string {
  switch (by) {
    // Those whose trend cannot be told: after all the others, whichever way.
    case 'trend':
      return (c) => {
        const trend = growthTrend(w, eyesOn(w, obs, c), c);
        return trend === null ? (dir === 'asc' ? Infinity : -Infinity) : TREND_ORDER[trend];
      };
    case 'name':
      return (c) => c.name;
    case 'sector': {
      const names = new Map(w.pack.sectors.map((s) => [s.id, s.name]));
      return (c) => names.get(c.sectorId) ?? c.sectorId;
    }
    case 'stage':
      return (c) => STAGE_ORDER[c.stage];
    case 'founded':
      return (c) => c.foundedDay;
    case 'revenueY':
    case 'valuation':
      return (c) => {
        const eyes = eyesOn(w, obs, c);
        const { low, high } = estimate(w, eyes, c, by);
        return (low + high) / 2;
      };
    case 'myStake':
      return (c) => stake(w, c.id, obs);
    // Without a round: after all the others, from the smallest.
    case 'agreed':
      return (c) => offerOf(w, obs, c)?.agreed ?? Number.MAX_VALUE;
    case 'offer':
      return (c) => offerOf(w, obs, c)?.dearness ?? Number.MAX_VALUE;
  }
}

export function companiesView(
  w: World,
  obs: Id,
  f: CompanyFilter,
  s: CompanySort,
  offset: number,
  limit: number,
): { total: number; rows: CompanyRow[] } {
  const key = sortKey(w, obs, s);
  const sign = s.dir === 'asc' ? 1 : -1;
  // Each key is worked out once: estimates are too slow to redo at every comparison.
  const sorted = companiesById(w)
    .filter(matches(w, obs, f))
    .map((c) => ({ c, key: key(c) }))
    .sort((a, b) => {
      const order =
        typeof a.key === 'string'
          ? byItalian(a.key, b.key as string)
          : a.key - (b.key as number);
      return sign * order || a.c.id - b.c.id;
    });
  const from = Math.max(0, offset);
  const page = sorted.slice(from, from + Math.max(0, limit));
  return { total: sorted.length, rows: page.map(({ c }) => rowOf(w, obs, c)) };
}

/**
 * Amounts are public for listed companies and known to shareholders; who held
 * shares of an acquired company still knows what they were paid.
 */
function maySeeMoney(w: World, obs: Id, n: News): boolean {
  const company = n.companyId === null ? undefined : w.companies[n.companyId];
  if (company !== undefined && (company.listed || (company.shares[obs] ?? 0) > 0)) return true;
  return n.kind === 'acquired' && n.concernsPlayer && obs === w.playerId;
}

/**
 * Whether the observer may know why somebody left their post in the company: its
 * shareholders are told, and a listed company says it to everybody; so is the player,
 * of what was news of theirs when it happened. Anybody knows of a retirement or a death.
 */
function mayKnowWhy(w: World, obs: Id, n: News): boolean {
  if (PUBLIC_REASONS.includes(n.data.how)) return true;
  const company = n.companyId === null ? undefined : w.companies[n.companyId];
  if (company !== undefined && (company.listed || (company.shares[obs] ?? 0) > 0)) return true;
  return n.concernsPlayer && obs === w.playerId;
}

function newsDetails(w: World, obs: Id, n: News): News['data'] {
  // A loaded game may hold a kind this version has never heard of.
  if (!Object.hasOwn(NEWS_KEYS, n.kind)) return {};
  const { open, money } = NEWS_KEYS[n.kind];
  const allowed = maySeeMoney(w, obs, n) ? [...open, ...money] : open;
  const details = Object.fromEntries(Object.entries(n.data).filter(([key]) => allowed.includes(key)));
  if (details.how !== undefined && !mayKnowWhy(w, obs, n)) delete details.how;
  return details;
}

/**
 * Whether an entry of the log is told at all. Not a change of course in a game where
 * the course changes nothing (one begun before courses): it would be news of nothing.
 */
function isTold(w: World): (n: News) => boolean {
  const course = courseCounts(w);
  return (n) => course || n.kind !== 'courseChanged';
}

/** The persons who have been there since the beginning, by name. */
export function foundersOf(w: World, c: Company): string[] {
  return holdersOf(w, c.id)
    .filter(({ holderId }) => isFounder(w, c, holderId))
    .map(({ holderId }) => personName(w, holderId)!);
}

function newsItem(w: World, obs: Id, n: News): NewsView {
  const id = n.companyId;
  const company = id === null ? undefined : (w.companies[id] ?? w.tombstones[id]);
  return {
    id: n.id,
    dateIso: isoFromDay(n.day),
    kind: n.kind,
    companyId: id,
    companyName: company?.name ?? null,
    personId: n.personId !== null && whoIs(w, n.personId) !== null ? n.personId : null,
    personName: n.personId === null ? null : personName(w, n.personId),
    founders: n.kind === 'founded' && id !== null && w.companies[id] !== undefined
      ? foundersOf(w, w.companies[id])
      : [],
    acquirer: n.kind === 'acquired' ? acquirerOf(w, n.data.acquirerId) : null,
    data: newsDetails(w, obs, n),
    concernsPlayer: n.concernsPlayer,
  };
}

/** Newest first; of the given kinds only, or of all if there are none. */
export function newsView(
  w: World,
  obs: Id,
  offset: number,
  limit: number,
  onlyMine: boolean,
  kinds: NewsKind[] = [],
): { total: number; rows: NewsView[] } {
  const told = isTold(w);
  const found = w.news
    .filter((n) => (!onlyMine || n.concernsPlayer) && (!kinds.length || kinds.includes(n.kind)) && told(n))
    .reverse();
  const from = Math.max(0, offset);
  const page = found.slice(from, from + Math.max(0, limit));
  return { total: found.length, rows: page.map((n) => newsItem(w, obs, n)) };
}

function companyNews(w: World, obs: Id, companyId: Id): NewsView[] {
  const found: NewsView[] = [];
  const told = isTold(w);
  for (let i = w.news.length - 1; i >= 0 && found.length < COMPANY_NEWS; i--) {
    const n = w.news[i]!;
    if (n.companyId === companyId && told(n)) found.push(newsItem(w, obs, n));
  }
  return found;
}

function roundView(w: World, obs: Id, c: Company): RoundView | null {
  const round = openRoundOf(w, c);
  if (round === null) return null;
  const held = c.shares[obs] ?? 0;
  return {
    id: round.id,
    companyId: c.id,
    companyName: c.name,
    sectorId: c.sectorId,
    stage: c.stage,
    label: round.label,
    targetAmount: round.targetAmount,
    pricePerShare: round.pricePerShare,
    minTicket: round.minTicket,
    closesIso: isoFromDay(round.closesDay),
    daysLeft: round.closesDay - w.day,
    status: round.status,
    myCommitment: round.commitments[obs] ?? 0,
    myPreemption:
      held === 0 ? 0 : mulDiv(round.targetAmount, held, c.sharesOutstanding).quotient,
    myShares: held,
    sharesOutstanding: c.sharesOutstanding,
    offer: offerOf(w, obs, c)!,
    seat: {
      offered: round.seatOffered,
      asked: round.seatRequests.includes(obs),
      minPart: w.pack.params.team.board.seatRoundMinPart,
    },
  };
}

/** Rounded to the hundredth: it comes from an estimate anyway. Adding 0 rules out -0. */
const roughly = (ratio: number) => Math.round(ratio * 100) / 100 + 0;

/** How much more an offer is than what the observer thinks the company would go for, as fractions. */
function premiumOf(w: World, obs: Id, c: Company, pricePerShare: number): Record<string, number> {
  const { low, high } = estimate(w, obs, c, 'valuation');
  if (low <= 0) return {};
  const offer = pricePerShare * c.sharesOutstanding;
  return { premiumLow: roughly(offer / high - 1), premiumHigh: roughly(offer / low - 1) };
}

/** What the motion offers to whoever has `myShares`: exact terms, and the same after it closed. */
function termsOf(w: World, m: Motion, myShares: number): MotionView['summary'] {
  switch (m.kind) {
    case 'acquisition': {
      const pricePerShare = m.payload.pricePerShare!;
      const acquirer = acquirerOf(w, m.payload.acquirerId);
      return {
        ...(acquirer !== null && {
          acquirerId: acquirer.id,
          acquirerName: acquirer.name,
          acquirerKind: acquirer.isCompany ? 'company' : 'fund',
        }),
        pricePerShare,
        myProceeds: myShares * pricePerShare,
      };
    }
    case 'capitalIncrease':
      return { targetAmount: m.payload.targetAmount! };
    case 'dividend':
      return { total: m.payload.total! };
    case 'course': {
      const course = COURSES[m.payload.course!];
      return course === undefined ? {} : { course };
    }
    case 'ceoPay':
      return { payM: m.payload.payM! };
    case 'electChair':
    case 'appointIndependent':
    case 'revokeIndependent': {
      const personId = m.payload.personId!;
      const name = personName(w, personId);
      return name === null ? {} : { personId, personName: name };
    }
    case 'acquire': {
      const target = acquirerOf(w, m.payload.targetId);
      return {
        ...(target !== null && { targetId: target.id, targetName: target.name }),
        premium: m.payload.premiumPermille! / 1000,
      };
    }
    default:
      return {};
  }
}

/** What an open motion means today to a holder, as far as they can tell. */
function prospectsOf(w: World, obs: Id, c: Company, m: Motion): MotionView['summary'] {
  switch (m.kind) {
    case 'acquisition':
      return premiumOf(w, obs, c, m.payload.pricePerShare!);
    case 'dividend': {
      const perShare = dividendPerShare(w, c, dividendDue(w, c, m));
      return { perShare, myGross: perShare * (c.shares[obs] ?? 0) };
    }
    case 'replaceCeo': {
      // A director who holds no shares sees the CEO as everybody does.
      const { low, high } = stars(w, eyesOn(w, obs, c), c, 'ceo');
      const ceoName = personName(w, c.ceoId);
      return { ...(ceoName !== null && { ceoName }), ceoStarsLow: low, ceoStarsHigh: high };
    }
    case 'course':
      return { currentCourse: c.course };
    case 'ceoPay': {
      const ceoName = personName(w, c.ceoId);
      return { ...(ceoName !== null && { ceoName }), currentPayM: c.ceoPayM };
    }
    case 'liquidation': {
      const { low, high } = estimate(w, obs, c, 'cash');
      const perShare = (cash: number) => Math.floor(Math.max(0, cash) / c.sharesOutstanding);
      return { cashPerShareLow: perShare(low), cashPerShareHigh: perShare(high) };
    }
    default:
      return {};
  }
}

function decidedWithout(w: World, m: Motion, obs: Id): MotionView['decidedWithoutMe'] {
  const outcome = m.status === 'open' ? outcomeWithout(w, m, obs) : null;
  if (outcome === null) return null;
  return outcome === 'passed' ? 'passes' : 'fails';
}

/**
 * Why a motion came to nothing: the CEO it was about had gone, or the company ended
 * or changed hands. A vote that lapsed for its CEO keeps that reason once the company
 * is gone too: it had been cancelled on an earlier day.
 */
function voidWhy(w: World, m: Motion): MotionView['voidWhy'] {
  if (m.status !== 'void') return null;
  if (m.voidWhy !== undefined) return m.voidWhy;
  // Cancelled before the reason was written down: worked out from what is left.
  const company = w.companies[m.companyId];
  if (company !== undefined) return namesFormerCeo(company, m) ? 'ceoChanged' : 'companyEnded';
  const ended = w.tombstones[m.companyId]?.endedDay;
  const aboutCeo = m.kind === 'replaceCeo' && m.payload.ceoId !== undefined;
  return aboutCeo && m.result !== undefined && ended !== undefined && m.result.day < ended ? 'ceoChanged' : 'companyEnded';
}

/** The decisions of the shareholders about who sits on the board by nobody's right. */
const ABOUT_INDEPENDENTS: readonly Motion['kind'][] = ['appointIndependent', 'revokeIndependent'];

/**
 * Whether a decision of the shareholders on an independent director is approved and
 * waits: it is carried out when the vote the board is holding has closed, since who
 * counts the heads does not change during a vote.
 */
function isHeldForBoardVote(w: World, m: Motion): boolean {
  const company = w.companies[m.companyId];
  return m.status === 'passed' && !m.reported && ABOUT_INDEPENDENTS.includes(m.kind)
    && company !== undefined && company.pendingMotionIds.includes(m.id) && isBoardVoting(w, company);
}

/**
 * A vote as the observer may see it: one of the shareholders for holders, or former
 * ones; an item of a board in full only for who has a seat there, their own or held
 * for them. Of an item of a board they do not sit on, a shareholder is shown how it
 * ended and nothing of the room: no heads, no names, no terms, not who asked for it.
 * The company of a closed motion may be gone.
 */
function motionView(w: World, obs: Id, m: Motion): MotionView {
  const company = w.companies[m.companyId];
  const isOpen = m.status === 'open';
  const isBoard = m.body === 'board';
  const { yes, no, outstanding, playerShares } = m.result ?? countVotes(w, m, obs);
  // What a closed vote remembers is the player's part in it, nobody else's.
  const myPart = m.result !== undefined && obs !== w.playerId ? 0 : playerShares;
  const inRoom = isBoard && myPart > 0;
  const counted = !isBoard || inRoom;
  const part = (n: number) => (counted && outstanding > 0 ? n / outstanding : 0);
  const seats = company?.board?.seats ?? [];
  // When the room began to vote, and until when, is the room's too: outside it only the day it ended is told.
  const closedDay = m.result?.day ?? w.day;
  const [fromDay, untilDay] = counted ? [m.votingFromDay, m.deadlineDay] : [closedDay, closedDay];
  return {
    id: m.id,
    companyId: m.companyId,
    companyName: company?.name ?? w.tombstones[m.companyId]!.name,
    kind: m.kind,
    proposer: m.proposerId === null || !counted ? null : holderOf(w, m.proposerId).name,
    deadlineIso: isoFromDay(untilDay),
    daysLeft: isOpen ? untilDay - w.day : 0,
    resolvedIso: m.result === undefined ? null : isoFromDay(m.result.day),
    threshold: m.threshold,
    myStake: isBoard ? (company === undefined ? 0 : stake(w, company.id, obs)) : part(myPart),
    myVote: m.votes[obs] ?? null,
    myVoteDecides: isOpen ? decisiveVote(w, m, obs) : null,
    decidedWithoutMe: decidedWithout(w, m, obs),
    waitsForMe: obs === w.playerId && awaitsPlayer(w, m) && asksPlayer(w, m),
    yesShare: part(yes),
    noShare: part(no),
    summary: counted
      ? { ...termsOf(w, m, myPart), ...(isOpen && company !== undefined && prospectsOf(w, obs, company, m)) }
      : {},
    status: m.status,
    voidWhy: voidWhy(w, m),
    body: m.body,
    votingFromIso: isoFromDay(fromDay),
    waitsForMeeting: isOpen && w.day < fromDay,
    deferred: counted && m.deferredOnce,
    askedByMost: inRoom && isOpen && w.day < fromDay && isAskedByMost(w, m),
    seats: inRoom ? outstanding : null,
    heads: inRoom ? { yes, no } : null,
    myVotes: isBoard ? myPart : 0,
    boardVotes: inRoom && isOpen
      ? seats.map(({ personId, holderId }) => ({
          person: personRef(w, personId),
          vote: m.votes[personId] ?? null,
          isChair: company?.board?.chairId === personId,
          mine: personId === obs || holderId === obs,
        }))
      : null,
    // That it is held says that the board is voting: for who sits there.
    heldForBoardVote: seats.some(({ personId, holderId }) => personId === obs || holderId === obs) && isHeldForBoardVote(w, m),
    // STUB Task 8
    deferral: null,
  };
}

/**
 * The day on which a request of the observer comes up, as far as they are told: the
 * first meeting after they asked. Always that day, whatever the board does with the
 * item: one of their own that the Chair puts off moves, one the board already had on
 * its table does not, and a date that followed the item would tell the two apart.
 */
function meetingOf(m: Motion): number {
  return nextQuarterStart(m.asked!.day);
}

/** A request of the observer to a board they do not sit on: that they asked, what, and when it comes up. */
function askedView(w: World, c: Company, m: Motion): AskedView {
  const asked = m.asked!;
  const meeting = meetingOf(m);
  return {
    companyId: c.id,
    companyName: c.name,
    kind: m.kind,
    course: asked.course === undefined ? null : (COURSES[asked.course] ?? null),
    askedIso: isoFromDay(asked.day),
    meetingIso: w.day < meeting ? isoFromDay(meeting) : null,
  };
}

/**
 * What the observer has asked the boards of those companies for and still waits; soonest
 * meeting first, then by company and by what was asked. Never by the number of the item:
 * one the board already had is older than those made by their other requests, and its
 * place in the list would say so.
 */
function askedViews(w: World, obs: Id, companyIds: Id[]): AskedView[] {
  return companyIds
    .flatMap((id) => askedOf(w, w.companies[id]!, obs))
    .sort((a, b) => meetingOf(a) - meetingOf(b) || a.companyId - b.companyId || (a.kind < b.kind ? -1 : 1))
    .map((m) => askedView(w, w.companies[m.companyId]!, m));
}

function proposalsView(w: World, obs: Id, companyId: Id): CompanyView['proposals'] {
  const optionFor = (kind: ProposableKind): ProposalOption => {
    const reason = proposalBlock(w, companyId, obs, kind);
    const threshold = THRESHOLDS[kind];
    if (reason === null) return { available: true, reason, threshold };
    if (reason !== 'cashBelowReserve') return { available: false, reason, threshold };
    const c = w.companies[companyId]!;
    // Only for who reads the cash and the costs in the accounts: it tells nothing more than they do.
    const missing = accessOf(w, obs, c) === 'holder' ? dividendShortfall(w, c) : null;
    return { available: false, reason, threshold, reserve: { months: w.pack.params.model.dividendReserveMonths, missing } };
  };
  return Object.fromEntries(
    PROPOSABLE_KINDS.map((kind) => [kind, optionFor(kind)]),
  ) as CompanyView['proposals'];
}

/**
 * The votes in the player's companies and on the boards where they sit, open now or
 * closed lately, what they have asked other boards for, and the rounds that wait for them.
 */
export function decisionsView(w: World, obs: Id): DecisionsView {
  const settings = { ...w.settings };
  if (stateOf(w, obs) === null) return { open: [], board: [], asked: [], recent: [], rounds: [], ...settings };
  const mine = openMotionsOf(w, obs);
  const open = mine.filter((m) => m.body === 'assembly')
    .sort((a, b) => a.deadlineDay - b.deadlineDay || a.id - b.id);
  const board = mine.filter((m) => m.body === 'board')
    .sort((a, b) => a.votingFromDay - b.votingFromDay || a.deadlineDay - b.deadlineDay || a.id - b.id);
  // What a board decided is told to the shareholders too, once it is decided: how it ended, not how it
  // went. To who was a shareholder by then and has been since: a share bought today opens no past.
  const holdsStill = (m: Motion) =>
    m.body === 'board' && (w.companies[m.companyId]?.shares[obs] ?? 0) > 0
    && (w.heldSince[`${obs}:${m.companyId}`] ?? w.day) <= m.result!.day;
  const recent = w.motionIds
    .map((id) => w.motions[id]!)
    .filter((m) =>
      m.result !== undefined && w.day - m.result.day <= RECENT_DAYS
      && (m.result.playerShares > 0 || m.votes[obs] !== undefined || holdsStill(m)))
    .sort((a, b) => b.result!.day - a.result!.day || b.id - a.id);
  const view = (m: Motion) => motionView(w, obs, m);
  return {
    open: open.map(view), board: board.map(view), asked: askedViews(w, obs, companiesOf(w, obs)),
    recent: recent.map(view), rounds: roundViewsAwaiting(w, obs), ...settings,
  };
}

/**
 * What the observer's valuation of today implies about the past: the true values
 * times this. It puts the last visible month with a value at today's estimate.
 */
function historyScale(w: World, obs: Id, c: Company, visible: Company['history']): number {
  // On the market everybody knows what it went for.
  if (c.listed) return 1;
  const { low, high } = estimate(w, obs, c, 'valuation');
  const today = Math.sqrt(low * high);
  const anchor = [...visible].reverse().find((p) => p.valuation > 0);
  if (today > 0 && anchor !== undefined) return today / anchor.valuation;
  // Nothing to anchor to: blur by as much as a holder's estimate is off.
  return HISTORY_BLUR ** (2 * hash01(w.seed, obs, c.id, HISTORY_SALT) - 1);
}

/**
 * The accounts of past months, for holders and listed companies; the others see
 * them a quarter late. The true value of each month is never shown: of a listed company
 * it is the price it had, of a private one an estimate.
 */
function historyView(w: World, obs: Id, c: Company): CompanyView['history'] {
  const access = accessOf(w, obs, c);
  if (access === 'outsider') return null;
  const cutoff = access === 'holder' ? w.day : quarterStart(w.day);
  const visible = c.history.filter((p) => p.day <= cutoff);
  const scale = historyScale(w, obs, c, visible);
  return visible.map((p) => ({
    dateIso: isoFromDay(p.day),
    revenue: p.revenue,
    profit: p.profit,
    valuation: c.listed && p.valuation === 0 ? null : Math.round(p.valuation * scale),
  }));
}

function offerView(w: World, o: BuyOffer): OfferView {
  return {
    id: o.id,
    companyId: o.companyId,
    companyName: companyOf(w, o.companyId).name,
    sellerId: o.sellerId,
    sellerName: holderOf(w, o.sellerId).name,
    shares: o.shares,
    pricePerShare: o.pricePerShare,
    decidesIso: isoFromDay(o.decidesDay),
  };
}

/** Since when the observer has held shares of the company, what they have paid, and how long ago the player paid for them. */
function heldFor(
  w: World, obs: Id, state: PlayerState, companyId: Id,
): Pick<PositionView, 'heldSinceIso' | 'heldDays' | 'dividends' | 'costDays'> {
  const since = w.heldSince[`${obs}:${companyId}`];
  const paidOn = state.costDay[companyId];
  return {
    heldSinceIso: since === undefined ? null : isoFromDay(since),
    heldDays: since === undefined ? null : w.day - since,
    dividends: since === undefined ? 0 : (state.received[companyId]?.net ?? 0),
    costDays: paidOn === undefined ? null : w.day - paidOn,
  };
}

function bidView(w: World, obs: Id, state: PlayerState, b: Bid): BidView {
  const company = companyOf(w, b.companyId);
  const { low, high, exact } = estimate(w, obs, company, 'valuation');
  const part = (total: number) => total / company.sharesOutstanding;
  const perShare = { low: Math.floor(part(low)), high: Math.ceil(part(high)), exact };
  const { pricePerShare: price } = b;
  const held = company.shares[obs] ?? 0;
  return {
    id: b.id,
    companyId: b.companyId,
    companyName: company.name,
    buyerId: b.buyerId,
    buyerName: holderOf(w, b.buyerId).name,
    shares: b.shares,
    free: Math.max(0, Math.min(b.shares, held - sharesForSale(w, company.id))),
    held,
    cost: state.costBasis[company.id] ?? 0,
    lossCarry: state.lossCarry,
    ...heldFor(w, obs, state, company.id),
    sharesOutstanding: company.sharesOutstanding,
    pricePerShare: price,
    estimate: perShare,
    verdict: price < perShare.low ? 'below' : price > perShare.high ? 'above' : 'within',
    expiresIso: isoFromDay(b.expiresDay),
    daysLeft: Math.max(0, b.expiresDay - w.day),
  };
}

function listingView(w: World, obs: Id, l: Listing): ListingView {
  const company = companyOf(w, l.companyId);
  return {
    id: l.id,
    companyId: l.companyId,
    companyName: company.name,
    shares: l.shares,
    pricePerShare: l.pricePerShare,
    openedIso: isoFromDay(l.openedDay),
    isAboveEstimate: l.pricePerShare * company.sharesOutstanding > estimate(w, obs, company, 'valuation').high,
    // On the anniversary it is exactly a year, not more.
    isOld: yearsBetween(l.openedDay, w.day - 1) >= 1,
  };
}

/** What the player needs to know to trade shares of the company. */
function positionView(w: World, obs: Id, c: Company): PositionView | null {
  const state = stateOf(w, obs);
  if (state === null || state.gameOver) return null;
  const shares = c.shares[obs] ?? 0;
  const tradable = c.listed ? tradableToday(w, obs, c) : 0;
  const isHere = ({ companyId }: { companyId: Id }) => companyId === c.id;
  const canSell = (id: Id) => id !== obs && (w.persons[id] !== undefined || w.funds[id] !== undefined);
  return {
    cash: balance(w, obs),
    shares,
    cost: state.costBasis[c.id] ?? 0,
    ...heldFor(w, obs, state, c.id),
    lossCarry: state.lossCarry,
    forSale: sharesForSale(w, c.id),
    buyableToday: Math.min(tradable, c.shares[PUBLIC] ?? 0),
    sellableToday: Math.min(tradable, shares),
    sellers: c.listed
      ? []
      : holdersOf(w, c.id)
          .filter(({ holderId }) => canSell(holderId))
          .map((h) => ({ holderId: h.holderId, name: holderOf(w, h.holderId).name, shares: h.shares })),
    offers: Object.values(state.offers).filter(isHere).map((o) => offerView(w, o)),
    listings: Object.values(state.listings).filter(isHere).map((l) => listingView(w, obs, l)),
  };
}

function liveView(w: World, obs: Id, c: Company): CompanyView {
  const ceo = w.persons[c.ceoId];
  const access = accessOf(w, obs, c);
  const eyes = eyesOn(w, obs, c);
  const employees = employeesSeen(w, eyes, c);
  const row = rowOf(w, obs, c);
  return {
    status: 'live',
    row,
    growthTrend: row.growthTrend,
    tombstone: null,
    acquirer: null,
    ceo:
      ceo === undefined
        ? null
        : {
            id: ceo.id,
            name: `${ceo.firstName} ${ceo.lastName}`,
            age: age(w, ceo),
            stars: stars(w, eyes, c, 'ceo'),
          },
    qualityStars: stars(w, eyes, c, 'quality'),
    nameCounts: nameCounts(w, eyes, c),
    insiderStake: w.pack.params.knowledge.holderStarsMinStake,
    access,
    profitY: estimate(w, eyes, c, 'profitY'),
    cash: estimate(w, eyes, c, 'cash'),
    employees: employees.count,
    employeesExact: employees.exact,
    price: c.listed ? c.price : null,
    history: historyView(w, obs, c),
    holders: holdersOf(w, c.id).map(({ holderId, shares }) => ({
      holderId,
      ...holderOf(w, holderId),
      stake: shares / c.sharesOutstanding,
    })),
    founders: foundersOf(w, c),
    openRound: roundView(w, obs, c),
    // Terms of a decision are the shareholders' business.
    openMotions:
      access !== 'holder'
        ? []
        : pendingMotions(w, c.id)
            // A board is a room: its open items are for who sits there.
            .filter((m) => m.status === 'open' && (m.body === 'assembly' || weightOf(w, m, obs) > 0))
            .map((m) => motionView(w, obs, m)),
    dealFrozen: isDecidingExit(w, c.id),
    canPropose: obs === w.playerId && canPropose(w, c.id, obs),
    proposals: proposalsView(w, obs, c.id),
    news: companyNews(w, obs, c.id),
    sharesOutstanding: c.sharesOutstanding,
    position: positionView(w, obs, c),
    governance: governanceView(w, obs, c),
    // STUB Task 8
    inside: null,
    tradingBlock: null,
    asked: askedViews(w, obs, [c.id]),
  };
}

/** The page of a company, or what is left of it; throws if there never was one. */
export function companyView(w: World, obs: Id, id: Id): CompanyView {
  const company = w.companies[id];
  if (company !== undefined) return liveView(w, obs, company);
  const tombstone = w.tombstones[id];
  if (tombstone === undefined) throw new Error(`unknown company ${id}`);
  return {
    status: 'ended',
    row: null,
    tombstone: { ...tombstone },
    acquirer: acquirerOf(w, tombstone.acquirerId),
    ceo: null,
    qualityStars: null,
    nameCounts: false,
    insiderStake: 0,
    growthTrend: null,
    access: 'outsider',
    profitY: null,
    cash: null,
    employees: 0,
    employeesExact: true,
    price: null,
    history: null,
    holders: [],
    founders: [],
    openRound: null,
    openMotions: [],
    dealFrozen: false,
    canPropose: false,
    proposals: proposalsView(w, obs, id),
    news: companyNews(w, obs, id),
    sharesOutstanding: 0,
    position: null,
    governance: null,
    inside: null,
    tradingBlock: null,
    asked: [],
  };
}

/**
 * What anyone can tell a company would go for: the market price if listed, or else
 * the outsiders' estimate, name included. League tables are built on nothing better.
 */
function publicValue(w: World, c: Company): Estimate {
  return estimate(w, WORLD, c, 'valuation');
}

interface Ranked {
  id: Id;
  name: string;
  value: Estimate;
  rank: number;
}

function rankedCompanies(w: World): Ranked[] {
  return companiesById(w).map((c) => {
    const value = publicValue(w, c);
    return { id: c.id, name: c.name, value, rank: middle(value) };
  });
}

/** The living only. */
function rankedPersons(w: World): Ranked[] {
  // Worked out once for all the holders of a company.
  const values = new Map<Id, Estimate>();
  const valueOf = (companyId: Id) => {
    let value = values.get(companyId);
    if (value === undefined) {
      value = publicValue(w, w.companies[companyId]!);
      values.set(companyId, value);
    }
    return value;
  };
  return Object.values(w.persons)
    .filter((p) => p.deathDay === null)
    .map((p) => ({
      id: p.id,
      name: `${p.firstName} ${p.lastName}`,
      ...publicNetWorth(w, p.id, valueOf),
    }));
}

/** Public league tables, largest first, ties by id: the same for every observer but for `me`. */
export function rankingsView(
  w: World,
  obs: Id,
  kind: 'persons' | 'companies',
  n: number,
): RankingView {
  const all = (kind === 'persons' ? rankedPersons(w) : rankedCompanies(w))
    .sort((a, b) => b.rank - a.rank || a.id - b.id);
  const rowAt = (i: number) => {
    const { id, name, value } = all[i]!;
    return { rank: i + 1, id, name, value, isPlayer: id === w.playerId };
  };
  const mine = kind === 'persons' && obs === w.playerId ? all.findIndex(({ id }) => id === obs) : -1;
  return {
    rows: all.slice(0, Math.max(0, n)).map((_, i) => rowAt(i)),
    me: mine < 0 ? null : rowAt(mine),
    total: all.length,
  };
}

/** The player's state, or null for any other observer. */
function stateOf(w: World, obs: Id) {
  const player = playerOf(w);
  return player?.id === obs ? player.state : null;
}

/** What the observer holds, by ascending company id. */
export function portfolioView(w: World, obs: Id): PortfolioRow[] {
  const state = stateOf(w, obs);
  if (state === null) return [];
  return companiesOf(w, obs).map((companyId) => {
    const c = w.companies[companyId]!;
    const cost = state.costBasis[companyId] ?? 0;
    const value = holdingValue(w, obs, c);
    // Shares that cost nothing have no gain in proportion.
    const gain = (worth: number) => (cost === 0 ? 0 : (worth - cost) / cost);
    return {
      companyId,
      name: c.name,
      sectorId: c.sectorId,
      stage: c.stage,
      listed: c.listed,
      stake: stake(w, companyId, obs),
      shares: c.shares[obs]!,
      cost,
      ...heldFor(w, obs, state, companyId),
      value,
      gainPct: { low: gain(value.low), high: gain(value.high), exact: value.exact },
    };
  });
}

/** Every open round, and what the player has going on. */
export function dealsView(w: World, obs: Id): DealsView {
  const state = stateOf(w, obs);
  const openRounds = w.roundIds
    .map((id) => w.rounds[id]!)
    .filter((r) => r.status === 'open')
    .sort((a, b) => a.closesDay - b.closesDay || a.id - b.id)
    .map((r) => roundView(w, obs, companyOf(w, r.companyId))!);
  return {
    openRounds,
    mySubscriptions: openRounds.filter((r) => r.myCommitment > 0),
    myOffers: Object.values(state?.offers ?? {}).map((o) => offerView(w, o)),
    bids: state === null ? [] : Object.values(state.bids)
      .sort((a, b) => a.expiresDay - b.expiresDay || a.id - b.id)
      .map((b) => bidView(w, obs, state, b)),
    myListings: Object.values(state?.listings ?? {}).map((l) => listingView(w, obs, l)),
  };
}

export function rulesView(w: World): RulesView {
  const { taxRate, lifestyles, roundMinFill, agendaThreshold, team, fame, model: { stockMarket: { dealingCost } } } = w.pack.params;
  return {
    seed: w.seed, taxRate, lifestyles: [...lifestyles], forcedSaleMonths: FORCED_SALE_MONTHS, lastMonth: LAST_MONTH,
    roundMinFill, dealingCost,
    stakePerSeat: team.board.stakePerSeat, seatRoundMinPart: team.board.seatRoundMinPart, agendaThreshold,
    attentionLimit: team.attentionLimit, teamCounts: teamCounts(w),
    fameGetsHarder: fame.gainAtTop < 1,
    fameSalesY: [...team.effects.fameSalesY],
  };
}

/** Null in a world without a player. */
export function characterView(w: World, obs: Id): CharacterView | null {
  const state = stateOf(w, obs);
  const person = w.persons[obs];
  if (state === null || person === undefined) return null;
  const { lifestyle, salaryM, lossCarry, taxPaidTotal, negativeMonths } = state;
  return {
    name: `${person.firstName} ${person.lastName}`,
    age: age(w, person),
    sex: person.sex,
    cash: balance(w, obs),
    netWorth: knownNetWorth(w, obs),
    lifestyle,
    salaryM,
    livingM: w.pack.params.lifestyles[lifestyle],
    lossCarry,
    taxPaidTotal,
    negativeMonths,
  };
}

/** Month by month as long as every month is kept; then a point a year, from the beginning, and that of today. */
function worthSeries({ netWorthHistory, longWorth }: PlayerState): PlayerState['netWorthHistory'] {
  const oldest = netWorthHistory[0];
  if (oldest === undefined || longWorth[0] === undefined || longWorth[0].day >= oldest.day) return netWorthHistory;
  const latest = netWorthHistory.at(-1)!;
  return latest.day === longWorth.at(-1)!.day ? longWorth : [...longWorth, latest];
}

export function overviewView(w: World, obs: Id): OverviewView {
  const state = stateOf(w, obs);
  if (state === null) return { netWorthSeries: [], pending: [], pendingRounds: [], news: [], warnings: [] };
  const warnings: PlayerWarning[] = [];
  if (balance(w, obs) < 0) {
    warnings.push('negativeCash');
    if (state.negativeMonths >= FORCED_SALE_MONTHS - 1) warnings.push('forcedSaleNext');
  }
  return {
    netWorthSeries: worthSeries(state).map(({ day, value }) => ({
      dateIso: isoFromDay(day), value,
    })),
    pending: motionsAwaiting(w, obs).map((m) => motionView(w, obs, m)),
    pendingRounds: roundViewsAwaiting(w, obs),
    news: newsView(w, obs, 0, OVERVIEW_NEWS, true).rows,
    warnings,
  };
}

/** Null in a world where every name is invented. */
export function identitiesView({ identities }: World): IdentitiesView | null {
  if (identities === undefined) return null;
  const { packId, title, companies } = identities;
  const logos = Object.fromEntries(Object.entries(companies).map(([id, { logo }]) => [id, logo]));
  return { packId, title, logos };
}
