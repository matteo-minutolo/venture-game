/**
 * The passage of time: calls the steps of every module in a fixed order.
 * Changing the order changes the history of every seed.
 */
import { seatOf, syncBoard } from './board';
import { isMonthStart, isQuarterStart, isYearStart } from './calendar';
import { companiesOf } from './captable';
import { stepFameYear } from './fame';
import { stepCompanyMonth } from './financials';
import { aiVote, namesFormerCeo, refreshAttention, stepMotionsDay } from './governance';
import { stepFundsYear } from './investors';
import {
  dividendDue, endCompany, maybeProposeDividend, payDividend, stepDistressMonth, stepFoundingMonth,
} from './lifecycle';
import { executeIpo, maybeProposeIpo, resetDailyTrading, stepPricesDay } from './listed';
import { stepCycles } from './cycles';
import { stepMacro, stepMarkets } from './macro';
import { executeAcquisition, stepAcquisitionsMonth } from './mna';
import { addNews } from './news';
import { settleDeath, stepPeopleYear } from './people';
import { stepPlayerDay, stepPlayerMonth } from './player';
import { hasOpenRound, maybeProposeRound, openRound, stepRoundsDay } from './rounds';
import { appointCeo, leaveAllPosts, refillTalent, stepCoursesQuarter, stepTeamMonth } from './team';
import { rolesOf } from './roles';
import type { Company, Id, Motion, World } from './types';

/** Days for which a company stays up for sale after its shareholders decide so. */
const SEEKING_SALE_DAYS = 365;

/** Runs the step for every company of today, by ascending id, skipping those that end meanwhile. */
function forEachCompany(w: World, step: (c: Company) => void): void {
  for (const id of [...w.companyIds]) {
    const company = w.companies[id];
    if (company !== undefined) step(company);
  }
}

/**
 * Carries out a passed motion; does nothing if the company is gone or it is no
 * longer possible. True if it left the company in other hands or ended it.
 */
function applyMotion(w: World, m: Motion): boolean {
  const company = w.companies[m.companyId];
  if (m.status !== 'passed' || company === undefined) return false;
  switch (m.kind) {
    case 'capitalIncrease':
      if (!hasOpenRound(w, company.id)) openRound(w, company.id, m.payload.targetAmount!);
      break;
    case 'acquisition':
      return executeAcquisition(w, company.id, m.payload.acquirerId!, m.payload.pricePerShare!);
    case 'ipo':
      if (!company.listed) executeIpo(w, company.id);
      break;
    case 'dividend': {
      const perShare = payDividend(w, company.id, dividendDue(w, company, m));
      // The player could otherwise take the cash and sell before the price has noticed.
      if (w.playerId !== null && company.price !== null) {
        company.price = Math.max(1, company.price - perShare);
      }
      break;
    }
    case 'replaceCeo':
      // Voted against somebody who has gone since: it is not the successor's to answer for.
      if (namesFormerCeo(company, m)) m.status = 'void';
      else appointCeo(w, company, null, 'dismissed');
      break;
    case 'liquidation':
      endCompany(w, company.id, 'liquidated');
      return true;
    case 'seekSale':
      company.seekingSaleUntil = w.day + SEEKING_SALE_DAYS;
      break;
    // Nobody opens these yet.
    case 'course':
    case 'ceoPay':
    case 'electChair':
    case 'acquire':
    case 'appointIndependent':
    case 'revokeIndependent':
      break;
  }
  return false;
}

/**
 * The motions resolved today in the order they are carried out: by ascending id, but
 * the items of one board take, among the places they have, the order of its day
 * (`Motion.order`, then id): a new CEO before a dividend, whichever was asked first.
 */
function inOrderOfTheDay(resolved: Motion[]): Motion[] {
  const places = new Map<Id, number[]>();
  resolved.forEach((m, i) => {
    if (m.body !== 'board') return;
    const at = places.get(m.companyId);
    if (at === undefined) places.set(m.companyId, [i]);
    else at.push(i);
  });
  const ordered = [...resolved];
  for (const at of places.values()) {
    if (at.length < 2) continue;
    const items = at.map((i) => resolved[i]!).sort((a, b) => a.order - b.order || a.id - b.id);
    at.forEach((i, n) => (ordered[i] = items[n]!));
  }
  return ordered;
}

/**
 * Applies the motions resolved today, by ascending id and, within a board, in the
 * order of its day. Once one of them has sold or ended a company, what its former
 * shareholders and its board also decided no longer counts.
 */
function applyMotions(w: World, resolved: Motion[]): void {
  const ordered = inOrderOfTheDay(resolved);
  ordered.forEach((motion, i) => {
    if (!applyMotion(w, motion)) return;
    for (const later of ordered.slice(i + 1)) {
      if (later.companyId === motion.companyId) later.status = 'void';
    }
  });
}

/**
 * How whoever is run by the game votes. A shareholder, out of their own interest. A
 * director, for now, as the holder in whose right they sit would vote as a shareholder,
 * or by their own judgement if they sit by nobody's right; and a delegate of the
 * player says nothing: the board waits for the player.
 */
function voteOf(w: World, m: Motion, voterId: Id): 'yes' | 'no' | null {
  if (m.body !== 'board') return aiVote(w, m, voterId);
  const holderId = seatOf(w.companies[m.companyId]!, voterId)?.holderId ?? voterId;
  return aiVote(w, m, holderId);
}

/** Tells the player how a vote in one of their companies ended. */
function reportMotion(w: World, m: Motion): void {
  const player = w.playerId;
  if (player === null || (w.companies[m.companyId]?.shares[player] ?? 0) === 0) return;
  const data = { motionId: m.id, motion: m.kind, outcome: m.status };
  addNews(w, { kind: 'motionResolved', companyId: m.companyId, personId: null, data });
}

function stepDay(w: World): void {
  resetDailyTrading(w);
  stepPricesDay(w);
  const resolved = stepMotionsDay(w, (m, voterId) => voteOf(w, m, voterId));
  // Before any outcome, which may leave the player without shares.
  for (const motion of resolved) reportMotion(w, motion);
  applyMotions(w, resolved);
  // A board that was voting had kept its seats as they were: it follows the shares again.
  for (const { body, companyId } of resolved) {
    const company = w.companies[companyId];
    if (body === 'board' && company !== undefined) syncBoard(w, company);
  }
  stepRoundsDay(w, (company) => syncBoard(w, company));
  stepPlayerDay(w);
}

function stepMonth(w: World): void {
  stepMacro(w);
  stepCycles(w);
  stepMarkets(w);
  refillTalent(w);
  forEachCompany(w, (c) => {
    stepCompanyMonth(w, c);
    stepDistressMonth(w, c);
    if (w.companies[c.id] === undefined) return;
    maybeProposeRound(w, c);
    stepTeamMonth(w, c);
    // Last: the stage, the shareholders and the people at the top are those of this month.
    syncBoard(w, c);
  });
  stepFoundingMonth(w);
  stepAcquisitionsMonth(w);
  stepPlayerMonth(w);
}

/**
 * What somebody who has just died leaves: money and shares to the heir, every post to
 * somebody else. The boards of the companies they held shares of or sat in follow at
 * once: the seats that were theirs by right are the heir's.
 */
export function buryDead(w: World, personId: Id): void {
  const concerned = new Set(companiesOf(w, personId));
  for (const role of rolesOf(w, personId)) concerned.add(role.companyId);
  settleDeath(w, personId);
  leaveAllPosts(w, personId, 'died');
  for (const id of [...concerned].sort((a, b) => a - b)) {
    const company = w.companies[id];
    if (company !== undefined) syncBoard(w, company);
  }
}

function stepYear(w: World): void {
  for (const personId of stepPeopleYear(w)) buryDead(w, personId);
  stepFameYear(w);
  stepFundsYear(w);
  forEachCompany(w, (c) => maybeProposeDividend(w, c));
}

/** Moves the world to the next day. */
export function advanceDay(w: World): void {
  w.day += 1;
  stepDay(w);
  if (isMonthStart(w.day)) stepMonth(w);
  if (isQuarterStart(w.day)) {
    forEachCompany(w, (c) => {
      stepCoursesQuarter(w, c);
      maybeProposeIpo(w, c);
    });
  }
  if (isYearStart(w.day)) stepYear(w);
  refreshAttention(w);
}

export function advanceDays(w: World, n: number): void {
  for (let i = 0; i < n; i++) advanceDay(w);
}
