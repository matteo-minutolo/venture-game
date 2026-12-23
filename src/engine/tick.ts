/**
 * The passage of time: calls the steps of every module in a fixed order.
 * Changing the order changes the history of every seed.
 */
import { followRound, removeIndependent, seatIndependent, setChair, syncBoard } from './board';
import { isMonthStart, isQuarterStart, isYearStart } from './calendar';
import { companiesOf } from './captable';
import { stepFameYear } from './fame';
import { stepCompanyMonth } from './financials';
import { isBoardVoting, namesFormerCeo, refreshAttention, stepMotionsDay, voidMotion } from './governance';
import { stepFundsYear } from './investors';
import {
  dividendDue, endCompany, maybeProposeDividend, payDividend, stepDistressMonth, stepFoundingMonth,
} from './lifecycle';
import { executeIpo, maybeProposeIpo, resetDailyTrading, stepPricesDay } from './listed';
import { stepCycles } from './cycles';
import { stepMacro, stepMarkets } from './macro';
import { stepBoardsQuarter, voteOfAnyone } from './meetings';
import { executeAcquisition, openAcquisitionVote, stepAcquisitionsMonth } from './mna';
import { addNews } from './news';
import { cancelPendingOn } from './pending';
import { settleDeath, stepPeopleYear } from './people';
import { stepPlayerDay, stepPlayerMonth } from './player';
import { hasOpenRound, maybeProposeRound, openRound, stepRoundsDay } from './rounds';
import {
  appointCeo, leaveAllPosts, mayChangeCourse, refillTalent, setCourse, stepCoursesQuarter, stepTeamMonth,
} from './team';
import { rolesOf } from './roles';
import { COURSES } from './types';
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
 * longer possible. True if it left the company in other hands or ended it. `later`
 * are the motions resolved today that are still to be carried out.
 */
function applyMotion(w: World, m: Motion, later: Motion[]): boolean {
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
      if (namesFormerCeo(company, m)) voidMotion(w, m, 'ceoChanged');
      else appointCeo(w, company, null, 'dismissed');
      break;
    case 'liquidation':
      endCompany(w, company.id, 'liquidated');
      return true;
    case 'seekSale':
      company.seekingSaleUntil = w.day + SEEKING_SALE_DAYS;
      break;
    case 'course': {
      const course = COURSES[m.payload.course!];
      // Not if it has changed by another door since the item was opened.
      if (course !== undefined && mayChangeCourse(w, company)) setCourse(w, company, course);
      break;
    }
    case 'ceoPay':
      // Voted for somebody who has gone since: the successor's pay is another item.
      if (namesFormerCeo(company, m)) voidMotion(w, m, 'ceoChanged');
      else company.ceoPayM = m.payload.payM!;
      break;
    case 'electChair': {
      const person = w.persons[m.payload.personId!];
      // Whoever has left the board, or no longer has the attention for it, was elected to nothing.
      if (person === undefined || !setChair(w, company, person.id)) {
        voidMotion(w, m, 'candidateGone');
        break;
      }
      const name = `${person.firstName} ${person.lastName}`;
      addNews(w, { kind: 'chairElected', companyId: company.id, personId: person.id, data: { name } });
      break;
    }
    case 'acquire': {
      // The offer goes to the shareholders of the target, at the price of today, if it can still be made.
      const targetId = m.payload.targetId!;
      // Not while something its shareholders decided today is still to be done: a listing, new shares, its end.
      if (later.some((other) => other.companyId === targetId && other.status === 'passed')) break;
      if (openAcquisitionVote(w, company.id, targetId, m.payload.premiumPermille!) !== null) cancelPendingOn(w, targetId);
      break;
    }
    case 'appointIndependent':
      // The seat may have gone meanwhile, or the person can no longer take it.
      if (!seatIndependent(w, company, m.payload.personId!)) voidMotion(w, m, 'candidateGone');
      break;
    case 'revokeIndependent':
      removeIndependent(w, company, m.payload.personId!);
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
    const later = ordered.slice(i + 1);
    if (!applyMotion(w, motion, later)) return;
    for (const other of later) {
      if (other.companyId === motion.companyId) voidMotion(w, other, 'companyEnded');
    }
  });
}

/** Tells the player how a vote ended in a company they hold shares of, or on whose board they sit or are sat for. */
function reportMotion(w: World, m: Motion): void {
  const player = w.playerId;
  const company = w.companies[m.companyId];
  if (player === null || company === undefined) return;
  const holds = (company.shares[player] ?? 0) > 0;
  const sits = (company.board?.seats ?? []).some((seat) => seat.personId === player || seat.holderId === player);
  if (!holds && !sits) return;
  const data = { motionId: m.id, motion: m.kind, outcome: m.status, body: m.body };
  addNews(w, { kind: 'motionResolved', companyId: m.companyId, personId: null, data }, true);
}

function stepDay(w: World): void {
  resetDailyTrading(w);
  stepPricesDay(w);
  const resolved = stepMotionsDay(w, (m, voterId) => voteOfAnyone(w, m, voterId));
  // Before any outcome, which may leave the player without shares.
  for (const motion of resolved) reportMotion(w, motion);
  applyMotions(w, resolved);
  stepRoundsDay(w, (company, round, seat) => followRound(w, company, round, seat));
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

/**
 * The companies whose board is voting on an item now, or has just decided one that
 * is not carried out yet; by ascending id.
 */
function boardsVoting(w: World): Id[] {
  const voting: Id[] = [];
  for (const id of w.companyIds) {
    // Nearly every company has nothing pending on any given day.
    for (const motionId of w.companies[id]!.pendingMotionIds) {
      const m = w.motions[motionId]!;
      if (m.body !== 'board' || w.day < m.votingFromDay) continue;
      voting.push(id);
      break;
    }
  }
  return voting;
}

/**
 * A board that was voting had kept its seats as they were. Once it no longer votes,
 * however its items ended (decided, cancelled with their CEO or their candidate), it
 * follows the shares again, the same day. `before` are the boards that were voting
 * when the day began; those that began and ended a vote within the day are found
 * among the motions opened today, the last of the list.
 */
function thawBoards(w: World, before: Id[]): void {
  const boards = new Set(before);
  for (let i = w.motionIds.length - 1; i >= 0; i--) {
    const m = w.motions[w.motionIds[i]!]!;
    if (m.openedDay !== w.day) break;
    if (m.body === 'board') boards.add(m.companyId);
  }
  for (const id of [...boards].sort((a, b) => a - b)) {
    const company = w.companies[id];
    if (company !== undefined && !isBoardVoting(w, company)) syncBoard(w, company);
  }
}

/** Moves the world to the next day. */
export function advanceDay(w: World): void {
  w.day += 1;
  const voting = boardsVoting(w);
  stepDay(w);
  if (isMonthStart(w.day)) stepMonth(w);
  if (isQuarterStart(w.day)) {
    stepBoardsQuarter(w);
    forEachCompany(w, (c) => {
      stepCoursesQuarter(w, c);
      maybeProposeIpo(w, c);
    });
  }
  if (isYearStart(w.day)) stepYear(w);
  thawBoards(w, voting);
  refreshAttention(w);
}

export function advanceDays(w: World, n: number): void {
  for (let i = 0; i < n; i++) advanceDay(w);
}
