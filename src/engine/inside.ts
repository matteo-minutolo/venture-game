/**
 * What whoever has a post in a company knows of it from inside, and when that keeps them from
 * trading its shares. The reserved picture holds nothing hidden: it puts together what they may
 * read anyway (their own estimates in stars, the accounts, the course, fame, and what
 * everybody knows of the sector), and is worked out by the rules of the game.
 */
import { averageAbility } from './abilities';
import { nextQuarterStart, quarterStart } from './calendar';
import { boundUntil, isNoted } from './careers';
import { sectorPush } from './cycles';
import { sectorById } from './datapack';
import { fameOf, fameStars } from './fame';
import { growthPartsFrom, runwayMonths } from './financials';
import { pendingMotions } from './governance';
import { abilityStars, accessOf, nameCounts, stars, starsAbove } from './knowledge';
import type { StarRange } from './knowledge';
import { DAYS_PER_MONTH, roomPush } from './longRun';
import { EXEC_AREAS } from './pay';
import { focusOf, holdsPost, rolesOf, seatOf } from './roles';
import { proRataOf } from './rounds';
import { hasSettledSince, openCardOf } from './setbacks';
import { WORLD } from './types';
import type { Ability, Cents, Company, Day, ExecArea, Id, RoleKind, Round, TradingBlock, World } from './types';
import { companyOf } from './util';
import { annualRevenue, teamPayM } from './valuation';

/** How sales are expected to go in the next twelve months. */
export type Outlook = 'strong' | 'up' | 'flat' | 'down';
/** What holds the company back most. */
export type Brake = 'idea' | Ability | 'fame' | 'cash';

/** Worked out only from what the observer may already know: it holds nothing that is hidden from them. */
export interface InsidePicture {
  quality: StarRange;
  outlook: Outlook;
  brake: Brake | null;
  /**
   * Whether the public thinks less, as much or more of the business than who sees it from
   * inside; null once the name no longer counts.
   */
  opinion: 'below' | 'fair' | 'above' | null;
}

/** Growth of sales in a year from which each outlook begins; below the last it is `down`. */
const OUTLOOKS: readonly [Outlook, number][] = [['strong', 0.3], ['up', 0.05], ['flat', -0.05]];
/** With fewer months of cash than this, nothing holds a company back more. */
const SHORT_OF_CASH_MONTHS = 6;
/** What takes less than this part of a year's sales away is within the grain of the stars. */
const LEAST_BRAKE = 0.01;
/** How many times more, or less, one opinion is to be than the other to differ from it. */
const SAME_OPINION = 1.15;

const middle = ({ low, high }: StarRange) => (low + high) / 2;
/** What a number of stars stands for, 0..1. */
const worth = (inStars: number) => (inStars - 1) / 4;

/** What the observer makes of the company and of who runs it: every figure comes from stars. */
interface Seen {
  quality: number;
  lead: number;
  fame: number;
  areas: Record<ExecArea, number>;
}

/** What somebody can do in their post, 0..1, as the observer can tell: from stars, and from the attention they have left, which is on their page for everybody. */
export function workSeen(w: World, observerId: Id, personId: Id, ability: Ability): number {
  return worth(middle(abilityStars(w, observerId, personId, ability))) * focusOf(w, personId);
}

/** How well the company is led, or one of its areas, as the observer can tell: `leadSkill` and `areaSkill` on what is seen. */
export function skillSeen(w: World, observerId: Id, c: Company, area: Ability): number {
  if (area === 'lead') return workSeen(w, observerId, c.ceoId, area);
  const exec = c.execs[area];
  if (exec !== null) return workSeen(w, observerId, exec.personId, area);
  return w.pack.params.team.vacantEffect * workSeen(w, observerId, c.ceoId, area);
}

function seenBy(w: World, obs: Id, c: Company): Seen {
  const { chairFameWeight } = w.pack.params.team.effects;
  const areas = Object.fromEntries(EXEC_AREAS.map((area) => [area, skillSeen(w, obs, c, area)])) as Record<ExecArea, number>;
  // Fame is public by half stars, not to the last decimal.
  const known = (personId: Id) => worth(fameStars(fameOf(w, personId)));
  const chair = c.board?.chairId ?? c.ceoId;
  return {
    quality: worth(middle(stars(w, obs, c, 'quality'))),
    lead: skillSeen(w, obs, c, 'lead'),
    fame: (1 - chairFameWeight) * known(c.ceoId) + chairFameWeight * known(chair),
    areas,
  };
}

/** Whether everybody knows that its customers are still leaving: since it was told, for as long as it lasts at the least. */
function isLosingCustomers(w: World, { challenge }: Company): boolean {
  if (challenge === undefined || !challenge.fallen) return false;
  // Told on the first of a month, up to one after the fall began.
  const least = w.pack.params.model.long.overtaken.months[0] - 1;
  return w.day < challenge.fallsOn + least * DAYS_PER_MONTH;
}

/** The growth of sales to expect in a year if all stays as it is: the rule of `financials.ts`, on what is seen and without luck. */
function outlookOf(w: World, c: Company, seen: Seen): Outlook {
  if (isLosingCustomers(w, c)) return 'down';
  const { model } = w.pack.params;
  const sector = sectorById(w.pack, c.sectorId);
  const market = w.markets[c.sectorId]!;
  // The phase is what everybody knows; how far its effects have come is not.
  const heat = model.cycle.phases[market.phase].heat;
  const parts = growthPartsFrom(w, c, { ...seen, commercial: seen.areas.commercial });
  let traits = parts.quality + parts.ceo + parts.commercial + parts.fame;
  if (traits > 0 && model.edgeHalvedAtRevenueY !== null) traits /= 1 + annualRevenue(c) / model.edgeHalvedAtRevenueY;
  if (traits > 0) traits *= 1 + model.cycle.edgeInBoom * Math.max(0, heat);
  let monthly = model.baseGrowth[c.stage] + market.growth / 12 + sectorPush(w, sector, c.stage, heat)
    + model.traitWeight[c.stage] * traits + parts.course;
  if (monthly > 0) monthly *= (1 - c.marketShare) ** model.shareDamping;
  monthly += roomPush(w, c);
  const yearly = (1 + monthly) ** 12 - 1;
  return OUTLOOKS.find(([, from]) => yearly >= from)?.[0] ?? 'down';
}

/**
 * What takes most away from the company against an average one, in parts of a year's sales
 * after a year of it: sales that do not come, or costs that a better hand would spare.
 */
function brakeOf(w: World, c: Company, seen: Seen): Brake | null {
  if (runwayMonths(w, c) < SHORT_OF_CASH_MONTHS) return 'cash';
  const { model, team: { effects } } = w.pack.params;
  const sector = sectorById(w.pack, c.sectorId);
  const average = averageAbility(w);
  const parts = growthPartsFrom(w, c, { ...seen, commercial: seen.areas.commercial });
  const inAYear = 12 * model.traitWeight[c.stage];
  // The work on the product builds up month after month, and fades: what a year of it comes to.
  let built = 0;
  for (let month = 0; month < 12; month++) built = built * (1 - effects.productFadeM) + effects.productDriftM;
  const perSale = (costs: number) => (c.revenueM > 0 ? costs / c.revenueM : 0);
  const overhead = model.overheadM[c.stage] * (1 + model.capitalOverhead * sector.capitalIntensity);
  const effect: [Brake, number][] = [
    ['idea', inAYear * parts.quality],
    ['lead', inAYear * parts.ceo],
    ['finance', effects.financeOverhead * (seen.areas.finance - average) * perSale(overhead)],
    ['operations', effects.operationsCosts * (seen.areas.operations - average) * perSale(Math.max(0, c.costsM - teamPayM(w, c)))],
    ['commercial', inAYear * parts.commercial],
    ['product', inAYear * model.qualityGrowth * built * (seen.areas.product - average)],
    ['fame', inAYear * parts.fame],
  ];
  const [brake, worst] = effect.reduce((a, b) => (b[1] < a[1] ? b : a));
  return worst < -LEAST_BRAKE ? brake : null;
}

/** The name the company would have for who sees it so, against the one it has for everybody. */
function opinionOf(w: World, obs: Id, c: Company): InsidePicture['opinion'] {
  if (!nameCounts(w, obs, c)) return null;
  const { perQualityStar, perCeoStar, band: [min, max] } = w.pack.params.model.reputation;
  const nameFor = (eyes: Id) =>
    Math.min(max, Math.max(min, 1 + perQualityStar * starsAbove(w, eyes, c, 'quality') + perCeoStar * starsAbove(w, eyes, c, 'ceo')));
  const ratio = nameFor(WORLD) / nameFor(obs);
  if (ratio < 1 / SAME_OPINION) return 'below';
  return ratio > SAME_OPINION ? 'above' : 'fair';
}

/** Null without a post there. */
export function insidePicture(w: World, observerId: Id, c: Company): InsidePicture | null {
  if (accessOf(w, observerId, c) !== 'insider') return null;
  const seen = seenBy(w, observerId, c);
  return {
    quality: stars(w, observerId, c, 'quality'),
    outlook: outlookOf(w, c, seen),
    brake: brakeOf(w, c, seen),
    opinion: opinionOf(w, observerId, c),
  };
}

/** Days from the start of a quarter, when everybody has just read the accounts, in which whoever has a post in a listed company may trade. */
const WINDOW_DAYS = 30;

const isInWindow = (day: Day) => day - quarterStart(day) < WINDOW_DAYS;

/** Whether it may be overtaken, as everybody can see, and has neither fallen nor held off yet. */
const isAtRisk = ({ challenge }: Company) => challenge !== undefined && !challenge.fallen;

/** The last day on which a post of those kinds that the person had in the company ended; null if none is remembered. */
function lastLeft(w: World, personId: Id, c: Company, kinds?: readonly RoleKind[]): Day | null {
  const days = (w.careers[personId] ?? [])
    .filter((post) => post.companyId === c.id && (kinds === undefined || kinds.includes(post.kind)))
    .map((post) => post.to);
  return days.length === 0 ? null : Math.max(...days);
}

/**
 * Until when a setback that waited for the choice of the person on the day they left a post in the
 * company would have kept them from trading had they stayed; null if none does any more. One that they
 * have answered all the same, from another post, is no longer noted there (see setbacks.ts).
 */
function cardLeft(w: World, personId: Id, c: Company): Day | null {
  const days = (w.careers[personId] ?? []).flatMap(({ companyId, card }) =>
    companyId === c.id && card !== undefined && card.until > w.day ? [card.until] : []);
  return days.length === 0 ? null : Math.max(...days);
}

/**
 * Whether the person knew before the others of a setback of a listed company that everybody has yet to
 * see in the accounts: they were to choose about it, or had to when they left. Those of the first day
 * of the next quarter show it.
 */
function knowsOfSettled(w: World, personId: Id, c: Company): boolean {
  if (!c.listed || personId !== w.playerId) return false;
  const since = quarterStart(w.day);
  return hasSettledSince(w, personId, c, since)
    || (w.careers[personId] ?? []).some(({ companyId, to, card }) => companyId === c.id && card !== undefined && to >= since);
}

/**
 * The first day on which no offer of theirs to lead the listed company, or to work there, will be open;
 * null if none is. Until then they know what the others do not. The day it closes the post is taken, or
 * whoever was to leave it goes, and everybody is told.
 */
function offeredUntil(w: World, personId: Id, c: Company): Day | null {
  if (!c.listed || personId !== w.playerId || w.player === null) return null;
  const days = Object.values(w.player.jobOffers).flatMap(({ companyId, kind, expiresDay }) =>
    companyId === c.id && (kind === 'ceo' || kind === 'cLevel') ? [expiresDay] : []);
  return days.length === 0 ? null : Math.max(...days);
}

const ON_THE_BOARD: readonly RoleKind[] = ['director', 'chair'];

const hasItems = (w: World, c: Company) => pendingMotions(w, c.id).some((m) => m.body === 'board');

/**
 * Whether the board has on its table something that the person knows of: anything, for who sits
 * there; for who has left lately, only what stood there when they did (`Motion.playerSaw`).
 * Who works there and never sat is not told that the board has anything to decide, but for what
 * they have asked for themselves.
 */
function knowsOfItems(w: World, personId: Id, c: Company): boolean {
  if (seatOf(c, personId) !== null) return hasItems(w, c);
  const lastDay = holdsPost(w, personId, c.id) ? w.day : lastLeft(w, personId, c);
  if (lastDay !== null && pendingMotions(w, c.id).some((m) => m.proposerId === personId && m.openedDay <= lastDay)) return true;
  const left = lastLeft(w, personId, c, ON_THE_BOARD);
  return left !== null && w.day < boundUntil(w, left) && personId === w.playerId
    && pendingMotions(w, c.id).some((m) => m.playerSaw === true);
}

/**
 * What ties somebody to the company: a post, or one left on day `left`; whether they know of items on
 * the table of the board; whether something has happened there that waits for their choice; and,
 * if something did when they left a post, until when it would have. `settled`: see `knowsOfSettled`;
 * `offerUntil`: see `offeredUntil`.
 */
interface Ties {
  hasPost: boolean;
  left: Day | null;
  items: boolean;
  card: boolean;
  cardUntil: Day | null;
  settled: boolean;
  offerUntil: Day | null;
}

/** The same rule, but for what an offer tells. */
function blockOfPost(w: World, c: Company, { hasPost, left, items, card, cardUntil, settled }: Ties): TradingBlock | null {
  if (hasPost) {
    if (isAtRisk(c)) return { why: 'atRisk', left: false, day: null, dayIs: null };
    if (card) return { why: 'setback', left: false, day: null, dayIs: null };
    if (!c.listed) {
      // They have left the post that had to choose, and keep another.
      return cardUntil === null ? null : { why: 'setback', left: true, day: cardUntil, dayIs: 'exact' };
    }
    if (settled) return { why: 'setbackSettled', left: false, day: nextQuarterStart(w.day), dayIs: 'earliest' };
    // A quarter opens the window, and with it the meetings: nobody can promise more than "not before".
    if (!isInWindow(w.day)) return { why: 'quarter', left: false, day: nextQuarterStart(w.day), dayIs: 'earliest' };
    return items ? { why: 'item', left: false, day: null, dayIs: null } : null;
  }
  const untilAccounts = { why: 'setbackSettled', left: true, day: nextQuarterStart(w.day), dayIs: 'exact' } as const;
  // Of a post in a small company nothing may be remembered.
  if (left === null || w.day >= boundUntil(w, left)) return settled ? untilAccounts : null;
  const atLatest = { left: true, day: boundUntil(w, left), dayIs: 'latest' } as const;
  // What everybody has come to know since they left they do not know from inside.
  if (isAtRisk(c) && c.challenge!.sinceDay <= left) return { why: 'atRisk', ...atLatest };
  if (!c.listed) return cardUntil === null ? null : { why: 'setback', left: true, day: cardUntil, dayIs: 'exact' };
  if (settled) return items ? { why: 'setbackSettled', ...atLatest } : untilAccounts;
  if (items) return { why: 'item', ...atLatest };
  return isInWindow(w.day) ? null : { why: 'quarter', left: true, day: nextQuarterStart(w.day), dayIs: 'exact' };
}

/** The rule on the trades of who has or has just had a post, or is offered one, for those ties; null if they are free today. */
function blockFor(w: World, c: Company, ties: Ties): TradingBlock | null {
  const block = blockOfPost(w, c, ties);
  const { hasPost, left, offerUntil } = ties;
  if (offerUntil === null) return block;
  // What binds them for their post says when it ends, or that nobody can.
  if (hasPost) return block ?? { why: 'jobOffer', left: false, day: null, dayIs: null };
  if (block !== null && block.day !== null && block.day >= offerUntil) return block;
  const isBound = left !== null && w.day < boundUntil(w, left);
  return { why: 'jobOffer', left: isBound, day: isBound ? Math.max(offerUntil, boundUntil(w, left)) : offerUntil, dayIs: 'latest' };
}

/**
 * Whether the person may trade its shares today; if not, why, and what can be said for sure of
 * the day on which they may. Who has a post in a listed company may only in the first days of a
 * quarter, and not while the board they sit on has something to decide; in any company, not
 * from the signs that it may be overtaken to the day it falls or holds off, nor while something
 * that has happened there waits for their choice.
 *
 * Whoever leaves knows today what they knew yesterday: the same rules bind them, for what they
 * knew then and not for what has come since, until the votes of the next meeting are over. So
 * they are never bound for longer than if they had stayed.
 */
export function mayTrade(w: World, personId: Id, c: Company): { ok: true } | ({ ok: false } & TradingBlock) {
  const block = blockFor(w, c, {
    hasPost: holdsPost(w, personId, c.id), left: lastLeft(w, personId, c), items: knowsOfItems(w, personId, c),
    card: openCardOf(w, personId, c) !== null, cardUntil: cardLeft(w, personId, c), settled: knowsOfSettled(w, personId, c),
    offerUntil: offeredUntil(w, personId, c),
  });
  return block === null ? { ok: true } : { ok: false, ...block };
}

/** The trades of who leaves a post: the block they would find, or, if none, until which day they could go on and from which they could again. */
export interface TradesOnceLeft {
  block: TradingBlock | null;
  /** Null if nothing would stop them. */
  open: { until: Day; again: Day } | null;
}

function onceLeft(w: World, c: Company, ties: Ties): TradesOnceLeft {
  const block = blockFor(w, c, ties);
  const closes = block === null && c.listed;
  return { block, open: closes ? { until: quarterStart(w.day) + WINDOW_DAYS - 1, again: nextQuarterStart(w.day) } : null };
}

/** What would become of their trades if they left today the post in which they work there, and kept the seat they may have. Null for who does not work there. */
export function ifWorkLeft(w: World, personId: Id, c: Company): TradesOnceLeft | null {
  const roles = rolesOf(w, personId).filter((role) => role.companyId === c.id);
  if (roles.every(({ kind }) => ON_THE_BOARD.includes(kind))) return null;
  // What waited for their choice is for who comes after them, but they know of it (see `noteCareer`).
  const card = openCardOf(w, personId, c);
  const isBound = isNoted(w, c);
  const until = [cardLeft(w, personId, c), isBound && card !== null ? card.deadlineDay : null].filter((day) => day !== null);
  return onceLeft(w, c, {
    hasPost: seatOf(c, personId) !== null, left: isBound ? w.day : null, items: knowsOfItems(w, personId, c), card: false,
    cardUntil: until.length === 0 ? null : Math.max(...until), settled: knowsOfSettled(w, personId, c) || (c.listed && card !== null),
    offerUntil: offeredUntil(w, personId, c),
  });
}

/** The same if they left the seat where they sit. Null for who does not sit there. */
export function ifSeatLeft(w: World, personId: Id, c: Company): TradesOnceLeft | null {
  if (seatOf(c, personId) === null) return null;
  const hasPost = rolesOf(w, personId).some((role) => role.companyId === c.id && !ON_THE_BOARD.includes(role.kind));
  return onceLeft(w, c, {
    hasPost, left: isNoted(w, c) ? w.day : null, items: hasItems(w, c), card: hasPost && openCardOf(w, personId, c) !== null, cardUntil: cardLeft(w, personId, c), settled: knowsOfSettled(w, personId, c),
    offerUntil: offeredUntil(w, personId, c),
  });
}

/** What a post there would keep somebody from today: trading but in the first days of a quarter, trading at all, or nothing. */
export function limitsOfPost(c: Company): 'window' | 'atRisk' | null {
  if (isAtRisk(c)) return 'atRisk';
  return c.listed ? 'window' : null;
}

/**
 * The most the person may put in the round for a post they have or have just left there: while it
 * keeps them from trading, the part that keeps their stake as it is, at the price everybody pays. The
 * same for whoever, leading the company, asked for a price below what they think a share is worth, and
 * for a company in which they hold shares. Null if nothing limits them. `personId`: or that company.
 */
export function mostToSubscribe(w: World, round: Round, personId: Id): Cents | null {
  const { askedBelow } = round;
  const isTheirPrice = askedBelow !== undefined && (askedBelow === personId || (w.companies[personId]?.shares[askedBelow] ?? 0) > 0);
  const isFree = !isTheirPrice && mayTrade(w, personId, companyOf(w, round.companyId)).ok;
  return isFree ? null : proRataOf(w, round, personId);
}
