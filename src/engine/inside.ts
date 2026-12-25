/**
 * What whoever has a post in a company knows of it from inside, and when that keeps them from
 * trading its shares. The reserved picture holds nothing hidden: it puts together what they may
 * read anyway (their own estimates in stars, the accounts, the course, fame, and what
 * everybody knows of the sector), and is worked out by the rules of the game.
 */
import { averageAbility } from './abilities';
import { isMonthStart, nextQuarterStart, quarterStart } from './calendar';
import { sectorPush } from './cycles';
import { sectorById } from './datapack';
import { fameOf, fameStars } from './fame';
import { growthPartsFrom, runwayMonths } from './financials';
import { pendingMotions } from './governance';
import { abilityStars, accessOf, AVERAGE_STARS, nameCounts, stars } from './knowledge';
import type { StarRange } from './knowledge';
import { DAYS_PER_MONTH, roomPush } from './longRun';
import { EXEC_AREAS } from './pay';
import { focusOf, holdsPost, seatOf } from './roles';
import { WORLD } from './types';
import type { Ability, Company, Day, ExecArea, Id, RoleKind, TradeBlock, World } from './types';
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

function seenBy(w: World, obs: Id, c: Company): Seen {
  const { vacantEffect, effects: { chairFameWeight } } = w.pack.params.team;
  // How much attention somebody has left is on their page for everybody.
  const atWork = (personId: Id, ability: Ability) =>
    worth(middle(abilityStars(w, obs, personId, ability))) * focusOf(w, personId);
  const areas = Object.fromEntries(EXEC_AREAS.map((area) => {
    const exec = c.execs[area];
    return [area, exec === null ? vacantEffect * atWork(c.ceoId, area) : atWork(exec.personId, area)];
  })) as Record<ExecArea, number>;
  // Fame is public by half stars, not to the last decimal.
  const known = (personId: Id) => worth(fameStars(fameOf(w, personId)));
  const chair = c.board?.chairId ?? c.ceoId;
  return {
    quality: worth(middle(stars(w, obs, c, 'quality'))),
    lead: atWork(c.ceoId, 'lead'),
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
    ['operations', effects.operationsCosts * (seen.areas.operations - average) * perSale(Math.max(0, c.costsM - teamPayM(c)))],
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
  const nameFor = (eyes: Id) => {
    const above = (what: 'quality' | 'ceo') => middle(stars(w, eyes, c, what)) - AVERAGE_STARS;
    return Math.min(max, Math.max(min, 1 + perQualityStar * above('quality') + perCeoStar * above('ceo')));
  };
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
/** The first day from `day` on on which such trades are free. */
const nextWindow = (day: Day): Day => (isInWindow(day) ? day : nextQuarterStart(day));

/** Whether it may be overtaken, as everybody can see, and has neither fallen nor held off yet. */
const isAtRisk = ({ challenge }: Company) => challenge !== undefined && !challenge.fallen;

/** The day from which the items on the table of that board will all have been decided, if none is put off; null if there are none. */
function itemsDecidedBy(w: World, c: Company): Day | null {
  const days = pendingMotions(w, c.id)
    .filter((m) => m.body === 'board')
    // One the vote has closed is known in the room today, and to everybody tomorrow.
    .map((m) => (m.status === 'open' ? m.deadlineDay : w.day + 1));
  return days.length === 0 ? null : Math.max(...days);
}

/**
 * Whether the board had something on its table when somebody left it. Only what stood there
 * then: what has been opened, or become of it, since is not theirs to know. On the same day
 * the order of ids tells which came first, their seat lost or the item: the player is told of
 * the first in an entry of the log. Where that entry does not say (they had more than one
 * seat, or as many as before), the first of a month, when boards open items, always counts.
 */
function hadItems(w: World, c: Company, left: Day): boolean {
  const told = w.news.filter((n) => n.kind === 'seatChanged' && n.companyId === c.id && n.day === left).at(-1);
  const lostOn = told !== undefined && told.data.from === 1 && told.data.seats === 0 ? told.id : null;
  if (lostOn === null && isMonthStart(left)) return true;
  return w.motionIds.some((id) => {
    const m = w.motions[id]!;
    if (m.companyId !== c.id || m.body !== 'board' || m.openedDay > left) return false;
    if (m.openedDay === left && lostOn !== null && m.id > lostOn) return false;
    // One that was called off, or closed before anybody played, keeps no day of its end.
    return (m.result?.day ?? m.deadlineDay) >= left;
  });
}

/** The last day on which a post of those kinds that the person had in the company ended; null if none is remembered. */
function lastLeft(w: World, personId: Id, c: Company, kinds?: readonly RoleKind[]): Day | null {
  const days = (w.careers[personId] ?? [])
    .filter((post) => post.companyId === c.id && (kinds === undefined || kinds.includes(post.kind)))
    .map((post) => post.to);
  return days.length === 0 ? null : Math.max(...days);
}

/**
 * Whether the person may trade its shares today; if not, why, and from which day they may, or
 * null if nobody can say. Who has a post in a listed company may only in the first days of a
 * quarter, and not while the board they sit on has something to decide; in any company, not
 * from the signs that it may be overtaken to the day it falls or holds off.
 *
 * Whoever leaves knows today what they knew yesterday: the same rules bind them until the
 * votes of the next meeting are over, and until then they may not trade at all if they left
 * the board with something on its table. Selling down past the last seat within a window
 * leaves them the rest of its days.
 */
export function mayTrade(w: World, personId: Id, c: Company): { ok: true } | { ok: false; why: TradeBlock; until: Day | null } {
  const isBound = holdsPost(w, personId, c.id);
  const boundUntil = (left: Day | null): Day => (left === null ? 0 : nextQuarterStart(left) + w.pack.params.motionDays);
  const freeFrom = boundUntil(lastLeft(w, personId, c));
  if (!isBound && w.day >= freeFrom) return { ok: true };
  if (isAtRisk(c)) return { ok: false, why: 'atRisk', until: isBound ? null : freeFrom };
  if (!c.listed) return { ok: true };

  let decided: Day | null = null;
  if (seatOf(c, personId) !== null) decided = itemsDecidedBy(w, c);
  else {
    // Who works there without a seat is never told that the board has anything to decide.
    const left = lastLeft(w, personId, c, ['director', 'chair']);
    if (left !== null && w.day < boundUntil(left) && hadItems(w, c, left)) decided = boundUntil(left);
  }
  if (isInWindow(w.day) && decided === null) return { ok: true };
  const from = Math.max(w.day, decided ?? w.day);
  return { ok: false, why: isInWindow(w.day) ? 'item' : 'quarter', until: isBound || from < freeFrom ? nextWindow(from) : from };
}
