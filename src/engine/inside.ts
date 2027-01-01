/**
 * What whoever has a post in a company knows of it from inside, and when that keeps them from
 * trading its shares. The reserved picture holds nothing hidden: it puts together what they may
 * read anyway (their own estimates in stars, the accounts, the course, fame, and what
 * everybody knows of the sector), and is worked out by the rules of the game.
 */
import { foundedOf } from './founded';
import { averageAbility } from './abilities';
import { growthPush, productPush, withTeam } from './atWork';
import { nextQuarterStart, quarterStart } from './calendar';
import { holdingsDecidedBy, voiceOf, waysOf } from './blocs';
import { boundUntil, isNoted, postsLeft } from './careers';
import { sectorPush } from './cycles';
import { sectorById } from './datapack';
import { fameOf, fameStars } from './fame';
import { growthPartsFrom } from './financials';
import { monthsOfCash } from './founding';
import { isInvestedIn, isToldOf, knowsItem, pendingMotions } from './governance';
import { isHolding } from './holdings';
import { abilityStars, accessOf, nameCounts, stars, starsAbove } from './knowledge';
import type { StarRange } from './knowledge';
import { DAYS_PER_MONTH, roomPush } from './longRun';
import { EXEC_AREAS } from './pay';
import { focusOf, holdsPost, rolesOf, seatOf } from './roles';
import { proRataOf } from './rounds';
import { hasSettledSince, openCardOf } from './setbacks';
import { isOurs } from './faces';
import { toldBy, toldOn } from './talk';
import type { Told } from './talk';
import { hasBeenPlayed } from './succession';
import { foretelling } from './traits';
import { WORLD } from './types';
import type { Ability, Cents, Company, Day, ExecArea, Id, RoleKind, Round, TradingBlock, World } from './types';
import { companyOf } from './util';
import { annualRevenue, facesPayM, teamPayM } from './valuation';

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

/** How well the company is led, or one of its areas, as the observer can tell: `leadSkill` and `areaSkill` on what is seen, and on what they know of who leads it. */
export function skillSeen(w: World, observerId: Id, c: Company, area: Ability): number {
  if (area === 'lead') return workSeen(w, observerId, c.ceoId, area);
  const exec = c.execs[area];
  const work = exec !== null ? workSeen(w, observerId, exec.personId, area) : w.pack.params.team.vacantEffect * workSeen(w, observerId, c.ceoId, area);
  return foretelling(observerId, () => withTeam(w, c, area, work));
}

function seenBy(w: World, obs: Id, c: Company): Seen {
  const { chairFameWeight } = w.pack.params.team.effects;
  const areas = Object.fromEntries(EXEC_AREAS.map((area) => [area, skillSeen(w, obs, c, area)])) as Record<ExecArea, number>;
  areas.product += foretelling(obs, () => productPush(w, c));
  // Fame is public by half stars, not to the last decimal.
  const known = (personId: Id) => worth(fameStars(fameOf(w, personId)));
  const chair = c.board?.chairId ?? c.ceoId;
  return {
    quality: worth(middle(stars(w, obs, c, 'quality'))),
    lead: skillSeen(w, obs, c, 'lead') + foretelling(obs, () => growthPush(w, c)),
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
  if (monthsOfCash(w, c) < SHORT_OF_CASH_MONTHS) return 'cash';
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
    ['operations', effects.operationsCosts * (seen.areas.operations - average) * perSale(Math.max(0, c.costsM - teamPayM(w, c) - facesPayM(c)))],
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
  // Of a holding there is no work to be seen from within: what it has is on the page of the group.
  if (accessOf(w, observerId, c) !== 'insider' || isHolding(c)) return null;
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

/** The last day on which a post that the person had in the company ended; null if none is remembered. */
function lastLeft(w: World, personId: Id, c: Company): Day | null {
  const days = postsLeft(w, personId)
    .filter((post) => post.companyId === c.id)
    .map((post) => post.to);
  return days.length === 0 ? null : Math.max(...days);
}

/**
 * Whether the person knew before the others of a setback, in a listed company or not, that has yet to
 * show in the accounts: they were to choose about it, or had to when they left. Those of the first day
 * of the next quarter show it.
 */
function knowsOfSettled(w: World, personId: Id, c: Company): boolean {
  if (personId !== w.playerId) return false;
  const since = quarterStart(w.day);
  return hasSettledSince(w, personId, c, since)
    || postsLeft(w, personId).some(({ companyId, to, card }) => companyId === c.id && card !== undefined && to >= since);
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
 * Whether the board has on its table something that the person knows of: today (`knowsItem`), because
 * they have asked for it themselves, or because it stood there when they left lately the seat
 * (`Motion.playerSaw`) or the post for which they were told. The rest nobody tells them.
 */
function knowsOfItems(w: World, personId: Id, c: Company): boolean {
  const pending = pendingMotions(w, c.id);
  if (pending.some((m) => m.body === 'board' && knowsItem(w, personId, m))) return true;
  const lastDay = holdsPost(w, personId, c.id) ? w.day : lastLeft(w, personId, c);
  if (lastDay !== null && pending.some((m) => (m.proposerId === personId || (personId === w.playerId && m.proposerId !== null && hasBeenPlayed(w, m.proposerId))) && m.openedDay <= lastDay)) return true;
  if (personId !== w.playerId) return false;
  const left = postsLeft(w, personId).filter(({ companyId, to }) => companyId === c.id && w.day < boundUntil(w, to));
  return pending.some((m) => m.body === 'board' && left.some(({ kind, area, to }) =>
    (ON_THE_BOARD.includes(kind) ? m.playerSaw === true : m.openedDay <= to && isToldOf(kind, area, m.kind))));
}

/**
 * What ties somebody to the company: a post, or one left on day `left`; whether they know of items on
 * the table of the board; whether something has happened there that waits for their choice.
 * `settled`: see `knowsOfSettled`; `offerUntil`: see `offeredUntil`.
 */
interface Ties {
  hasPost: boolean;
  left: Day | null;
  items: boolean;
  card: boolean;
  settled: boolean;
  offerUntil: Day | null;
}

/** The same rule, but for what an offer tells. */
function blockOfPost(w: World, c: Company, { hasPost, left, items, card, settled }: Ties): TradingBlock | null {
  if (hasPost) {
    if (isAtRisk(c)) return { why: 'atRisk', left: false, day: null, dayIs: null };
    if (card) return { why: 'setback', left: false, day: null, dayIs: null };
    if (settled) return { why: 'setbackSettled', left: false, day: nextQuarterStart(w.day), dayIs: c.listed ? 'earliest' : 'exact' };
    if (!c.listed) return null;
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
  if (settled) return c.listed && items ? { why: 'setbackSettled', ...atLatest } : untilAccounts;
  if (!c.listed) return null;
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

/** What they know of what is said and of what it does to the company, until its accounts say so; the same for who is there and for who has left, who will find nothing else in the way on that day. */
const blockOfTalk = (w: World, said: Told | null, isThere: boolean): TradingBlock | null =>
  (said === null ? null : { why: 'talk', left: !isThere, day: nextQuarterStart(w.day), dayIs: isThere ? 'earliest' : 'exact', ...(said !== 'mine' && { said }) });

/** Whose knowledge a trade of that holder is made with: for a holding who decides for it, or who leads it if its holders disagree. */
const whoTrades = (w: World, holderId: Id): Id => voiceOf(w, holderId) ?? w.companies[holderId]!.ceoId;

/**
 * Whether the person may trade its shares today; if not, why, and what can be said for sure of
 * the day on which they may. Who has a post in a listed company may only in the first days of a
 * quarter, and not while its board has something to decide that they know of; in any company, not
 * from the signs that it may be overtaken to the day it falls or holds off, nor from the day something
 * that has happened there waits for their choice to the next quarterly accounts after it is settled.
 *
 * Whoever leaves knows today what they knew yesterday: the same rules bind them, for what they
 * knew then and not for what has come since, until the votes of the next meeting are over. So
 * they are never bound for longer than if they had stayed.
 *
 * A holding is bound as who decides for it (`voiceOf`), by however many levels: what somebody may not do themself they may not do through one.
 */
export function mayTrade(w: World, traderId: Id, c: Company): { ok: true } | ({ ok: false } & TradingBlock) {
  const personId = whoTrades(w, traderId);
  const block = blockFor(w, c, {
    hasPost: holdsPost(w, personId, c.id), left: lastLeft(w, personId, c), items: knowsOfItems(w, personId, c),
    card: openCardOf(w, personId, c) !== null, settled: knowsOfSettled(w, personId, c),
    offerUntil: offeredUntil(w, personId, c),
  });
  if (block !== null) return { ok: false, ...block };
  // Of what is said of them they know first how it ends, whether they have a post there or only lend it their face, or did.
  const said = toldBy(w, personId, c, quarterStart(w.day));
  // Asked of few: it looks through all who lend their face to a company.
  const talk = said === null ? null : blockOfTalk(w, said, holdsPost(w, personId, c.id) || isOurs(w, c) || toldOn(w, personId).includes(c));
  return talk === null ? { ok: true } : { ok: false, ...talk };
}

/** The trades of who leaves a post: the block they would find, or, if none, until which day they could go on and from which they could again. */
export interface TradesOnceLeft {
  block: TradingBlock | null;
  /** Null if nothing would stop them. */
  open: { until: Day; again: Day } | null;
}

function onceLeft(w: World, c: Company, ties: Ties, said: Told | null): TradesOnceLeft {
  const block = blockFor(w, c, ties) ?? blockOfTalk(w, said, ties.hasPost);
  const closes = block === null && c.listed;
  return { block, open: closes ? { until: quarterStart(w.day) + WINDOW_DAYS - 1, again: nextQuarterStart(w.day) } : null };
}

/** What would become of their trades if they left today the post in which they work there, and kept the seat they may have. Null for who does not work there. */
export function ifWorkLeft(w: World, personId: Id, c: Company): TradesOnceLeft | null {
  const roles = rolesOf(w, personId).filter((role) => role.companyId === c.id);
  if (roles.every(({ kind }) => ON_THE_BOARD.includes(kind))) return null;
  // What waited for their choice is for who comes after them, but they know of it (see `noteCareer`).
  const card = openCardOf(w, personId, c);
  return onceLeft(w, c, {
    hasPost: seatOf(c, personId) !== null, left: card !== null || isNoted(w, c) ? w.day : null, items: knowsOfItems(w, personId, c), card: false,
    settled: card !== null || knowsOfSettled(w, personId, c), offerUntil: offeredUntil(w, personId, c),
  }, toldBy(w, personId, c, quarterStart(w.day), 'work'));
}

/** The same if they left the seat where they sit. Null for who does not sit there. */
export function ifSeatLeft(w: World, personId: Id, c: Company): TradesOnceLeft | null {
  if (seatOf(c, personId) === null) return null;
  const hasPost = rolesOf(w, personId).some((role) => role.companyId === c.id && !ON_THE_BOARD.includes(role.kind));
  return onceLeft(w, c, {
    hasPost, left: isNoted(w, c) ? w.day : null, items: hasItems(w, c), card: hasPost && openCardOf(w, personId, c) !== null, settled: knowsOfSettled(w, personId, c),
    offerUntil: offeredUntil(w, personId, c),
  }, toldBy(w, personId, c, quarterStart(w.day)));
}

/** The same if they lent it their face no more: only where there is something that they know for that, and would go on binding them; null for whoever has a post there, or is bound by something else, for whom nothing changes. */
export function ifFaceLeft(w: World, personId: Id, c: Company): TradesOnceLeft | null {
  const today = mayTrade(w, personId, c);
  if (holdsPost(w, personId, c.id) || (!today.ok && today.why !== 'talk')) return null;
  const block = blockOfTalk(w, toldBy(w, personId, c, quarterStart(w.day), 'face'), false);
  return block === null ? null : { block, open: null };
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
 * for a company in which they hold shares, directly or through others. Null if nothing limits them. `holderId`: or that company.
 *
 * That part is one for somebody and all the holdings they decide for: what one of them has put in already the others may not.
 */
export function mostToSubscribe(w: World, round: Round, holderId: Id): Cents | null {
  const { askedBelow } = round;
  const personId = whoTrades(w, holderId);
  // Not in a company the player founded: a round of before may still say who asked.
  const isTheirPrice = askedBelow !== undefined && !(askedBelow === w.playerId && foundedOf(w, round.companyId) !== null) && (askedBelow === personId || isInvestedIn(w, askedBelow, holderId));
  const c = companyOf(w, round.companyId);
  if (!isTheirPrice && mayTrade(w, personId, c).ok) return null;
  const ways = waysOf(w, c, personId).map((way) => way.holderId);
  const elsewhere = [personId, ...holdingsDecidedBy(w, personId)].reduce((sum, id) => (id === holderId ? sum : sum + (round.commitments[id] ?? 0)), 0);
  return Math.max(0, ways.reduce((sum, id) => sum + proRataOf(w, round, id), 0) - elsewhere);
}
