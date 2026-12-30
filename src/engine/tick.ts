/**
 * The passage of time: calls the steps of every module in a fixed order.
 * Changing the order changes the history of every seed.
 */
import { companyAt } from './beside';
import { stepAbilitiesYear } from './abilities';
import { heldBy } from './blocs';
import { followRound, removeIndependent, seatIndependent, setChair, syncBoard } from './board';
import { isMonthStart, isQuarterStart, isYearStart } from './calendar';
import { companiesOf } from './captable';
import { closeTalksOf } from './bargain';
import { namedByFaces, signVoted } from './faces';
import { stepFameYear } from './fame';
import { stepCompanyMonth } from './financials';
import { splitGrown, stepFoundingDay } from './founding';
import { stepArrivalsDay } from './arrivals';
import { awaitAgain, closeMotionsOf, closingHolds, isBoardVoting, keepsHead, namesFormerCeo, refreshAttention, sideOf, stepMotionsDay, voidMotion } from './governance';
import { fillHole } from './holdingMoney';
import { stepFundsYear } from './investors';
import {
  dividendDue, endCompany, maybeProposeDividend, payDividend, stepDistressMonth, stepFoundingMonth,
} from './lifecycle';
import { isMinor } from './kin';
import { executeIpo, maybeProposeIpo, resetDailyTrading, splitDearShares, stepPricesDay } from './listed';
import { stepCycles } from './cycles';
import { stepChallengesMonth } from './challenges';
import { noteSectorShares } from './longRun';
import { stepMacro, stepMarkets } from './macro';
import { noteAsked, noteOver, settlePay } from './mandate';
import { stepBoardsQuarter, voteOfAnyone } from './meetings';
import { letGoOfDead, tidyMemory, rememberThoseWhoDied } from './memory';
import { putOffer, settleOffer, stepAcquisitionsMonth } from './mna';
import { leanBetween, leanOf, MOST_LEANS } from './sways';
import { movedBy, noted, written } from './marks';
import { addNews } from './news';
import { cancelPendingOn } from './pending';
import { settleDeath, stepPeopleYear, stepSpendingYear } from './people';
import { closeFamilyOf, stepFamilyMonth, stepFamilyYear } from './household';
import { stepPlayerDay, stepPlayerMonth } from './player';
import { tidyWork } from './commands';
import { closeBondsOf } from './bonds';
import { stepGroupsMonth } from './groups';
import { stepHoldingsMonth } from './holdingMonth';
import { isHolding } from './holdings';
import { stepHoldingPricesDay, stepHoldingsQuarter, stepPartnersDay } from './partners';
import { closingWaits, settleReshape } from './reshape';
import { stepTies } from './gestures';
import { closeJobsOf, handOver, stepJobsDay, stepJobsMonth, succession } from './jobs';
import { stepDiscovery } from './discovery';
import { noteChange } from './remembered';
import { closeStudyOf, stepStudyDay } from './study';
import { passSeats, sayAgain, saidByDead } from './heirVotes';
import { closeHousesOf, settleHeirsOf, stepGreatHousesMonth, stepGreatHousesYear } from './greatHouses';
import { endHouse } from './houses';
import { closeLegacyOf, stepLegacyMonth } from './legacy';
import { closeLifeOf, stepLifeDay } from './lifeEvents';
import { closePublicOf, stepPublicMonth, stepPublicYear } from './publicLife';
import { stepTalkMonth } from './talk';
import { stepWorldPublicMonth } from './worldPublic';
import { closeAffairs, goOnAsFirst, hasBeenPlayed, isHeadDead, openPassing, tellGone } from './succession';
import { closeSetbacksOf, stepSetbacksDay, stepSetbacksMonth } from './setbacks';
import { stepRedDay } from './red';
import { hasOpenRound, isRoundOpen, maybeProposeRound, openDecidedRound, stepRoundsDay } from './rounds';
import {
  appointCeo, leaveAllPosts, mayChangeCourse, refillTalent, setCourse, stepCoursesQuarter, stepTeamMonth, wouldLead,
} from './team';
import { rolesOf, seatOf, stepExperienceYear } from './roles';
import { stepSuccessYear } from './success';
import { COURSES } from './types';
import type { Company, EstatePart, Id, Motion, News, World } from './types';
import { bringSought, partIsThere, stillComes } from './sought';
import { insertAscending } from './util';

/** Days for which a company stays up for sale after its shareholders decide so. */
const SEEKING_SALE_DAYS = 365;

/** Runs the step for every company of today that works, by ascending id, skipping those that end meanwhile. */
function forEachCompany(w: World, step: (c: Company) => void): void {
  for (const id of [...w.companyIds]) {
    const company = companyAt(w, id);
    if (company !== undefined) step(company);
  }
}

/** Whether there is a player who can still take a post. */
const isInGame = (w: World) => w.player !== null && !w.player.gameOver;

/**
 * Carries out a passed motion; does nothing if the company is gone or it is no
 * longer possible. True if it left the company in other hands or ended it. `later`
 * are the motions resolved today that are still to be carried out.
 */
function applyMotion(w: World, m: Motion, later: Motion[]): boolean {
  // Whoever asked for it is told also of a no.
  if (m.kind === 'acquisition') return settleOffer(w, m);
  const company = w.companies[m.companyId];
  if (company !== undefined && isHolding(company) && keepsHead(w, m)) {
    // Sent away by few, and kept by most: they decide for it from now on, and the boards under it follow.
    company.holding.votedIn = company.ceoId;
    syncBoard(w, company);
  }
  if (m.status !== 'passed' || company === undefined) return false;
  switch (m.kind) {
    case 'capitalIncrease':
      if (!hasOpenRound(w, company.id)) {
        const { targetAmount, pricePerShare, askedBy, wasBelow, ofShares, counted, over, bold } = m.payload;
        const round = openDecidedRound(w, company, targetAmount!, pricePerShare, ofShares, counted, bold === 1);
        // Who had asked for it may have gone: it is of who is played now.
        if (round !== null && askedBy !== undefined) noteAsked(w, company, round, hasBeenPlayed(w, askedBy) ? w.playerId! : askedBy, m.openedDay, wasBelow === 1);
        if (round !== null) noteOver(round, over);
      }
      break;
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
      else {
        // Whoever was named may have died, or found another post, since: then the company chooses as it always does.
        const named = m.payload.successorId ?? null;
        const comes = named !== null && named !== company.ceoId
          && (named === w.playerId ? isInGame(w) && !isMinor(w, named) : wouldLead(w, company, named) || stillComes(w, company, m));
        // Who has asked for a part of the company comes for that part: without it nothing of what was voted is done, and who leads it stays.
        if (comes && named !== w.playerId && !partIsThere(w, company, m)) {
          voidMotion(w, m, 'partGone');
          break;
        }
        // With nobody named, the player may be asked first: until they answer, whoever leads the company stays.
        if (named === null && !isHolding(company) && succession(w, company, 'dismissed')) break;
        if (comes && isHolding(company)) company.holding.votedIn = named;
        // Whoever leads the company and has asked for somebody in their place leaves it by choice: nobody has put them out.
        const appoint = () => {
          if (comes && company.ceoId === w.playerId && m.proposerId === w.playerId) handOver(w, w.playerId, company, named);
          else appointCeo(w, company, comes ? named : null, 'dismissed', comes ? null : named);
        };
        if (comes) bringSought(w, company, m, appoint);
        else appoint();
        if (comes) noteChange(w, m, company, named, 'comes');
      }
      break;
    case 'liquidation': {
      // The shares that a holding has change hands: not on a day on which who asks for it may not trade them.
      const waits = isHolding(company) ? closingWaits(w, m) : null;
      if (waits === 'waits') hold(w, company, m);
      if (waits !== null) break;
      // The till they agreed to share is not to be filled by others in the meantime.
      if (isRoundOpen(w, company.id)) {
        voidMotion(w, m, 'raising');
        break;
      }
      if (!closingHolds(w, m)) {
        voidMotion(w, m, 'cashChanged');
        break;
      }
      // Its debts are not left to nobody: who has asked for it pays them, or it goes on (R211).
      if (isHolding(company) && !fillHole(w, m.proposerId, company)) {
        voidMotion(w, m, 'cashChanged');
        break;
      }
      endCompany(w, company.id, 'liquidated');
      return true;
    }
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
      else {
        settlePay(w, company, m.payload.payM!, m.proposerId);
      }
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
      const isBusy = later.some((other) => other.companyId === targetId && other.status === 'passed');
      if (putOffer(w, company.id, targetId, m.payload.premiumPermille!, isBusy) !== null) cancelPendingOn(w, targetId);
      break;
    }
    case 'appointIndependent':
      if (isBoardVoting(w, company)) hold(w, company, m);
      // The seat may have gone meanwhile, or the person can no longer take it.
      else if (!seatIndependent(w, company, m.payload.personId!)) voidMotion(w, m, 'candidateGone');
      else noteChange(w, m, company, m.payload.personId!, 'comes');
      break;
    case 'face': {
      const why = signVoted(w, m);
      if (why !== null) voidMotion(w, m, why);
      break;
    }
    case 'related':
    case 'reshape':
      if (settleReshape(w, m)) hold(w, company, m);
      // It may have ended with the change.
      return w.companies[m.companyId] === undefined;
    case 'revokeIndependent':
      if (isBoardVoting(w, company)) hold(w, company, m);
      // Whoever has left the board since was removed by nobody.
      else if (!removeIndependent(w, company, m.payload.personId!)) voidMotion(w, m, 'candidateGone');
      else noteChange(w, m, company, m.payload.personId!, 'goes');
      break;
  }
  return false;
}

/**
 * Keeps for another day what the shareholders have decided about an independent
 * director while the board is voting on an item: who counts the heads does not change
 * during a vote, whoever asks (as for seats that follow shares). The motion goes back
 * among those awaiting an outcome, passed and not yet carried out, and comes up again
 * each day until the board has stopped voting. The same for a deal of a holding that waits
 * for the day on which its shares may be traded (`Motion.waitsSince`).
 */
function hold(w: World, company: Company, m: Motion): void {
  awaitAgain(w, m);
  insertAscending(company.pendingMotionIds, m.id);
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

/** Who it is whose vote it is: on a board, whoever has the seat, sat in by themself or by who they send. */
const voterOf = (w: World, { body, companyId }: Motion, voterId: Id): Id => (body === 'board' ? seatOf(w.companies[companyId]!, voterId)?.holderId ?? voterId : voterId);

/** Whether the player is told how that vote ends, and who voted how: they have shares, or for a board a seat. */
function hearsOf(w: World, { body, companyId }: Motion): boolean {
  const c = w.companies[companyId], { playerId } = w;
  if (c === undefined || playerId === null) return false;
  return (body !== 'board' && heldBy(w, c, playerId) > 0) || (c.board?.seats ?? []).some((seat) => seat.personId === playerId || seat.holderId === playerId);
}

/**
 * How whoever is run by the game votes; on what the player asks for, or on them, it is noted if some trait of theirs has made them vote so, or what the voter
 * thinks of them. On what somebody else asks for, where the player hears of it, only if what there is between the two families has.
 */
function voteAndSway(w: World, m: Motion, voterId: Id): 'yes' | 'no' | null {
  const vote = voteOfAnyone(w, m, voterId);
  const c = w.companies[m.companyId];
  const side = vote === null || c === undefined ? 0 : sideOf(w, c, m);
  const saysYes = () => (voteOfAnyone(w, m, voterId) === 'yes' ? 1 : 0);
  if (side === 0) {
    const lean = vote === null || m.proposerId === null || !hearsOf(w, m) ? null : leanBetween(w, voterOf(w, m, voterId), m.proposerId, saysYes);
    if (lean !== null && m.leans?.some(({ who }) => who === lean.who) !== true) (m.leans ??= []).push(lean);
    return vote;
  }
  if (m.proposerId === w.playerId) for (const { trait, by } of movedBy(w, saysYes)) (m.swayed ??= {})[trait] = (m.swayed[trait] ?? 0) + by;
  const who = voterOf(w, m, voterId);
  if (m.leans?.some((lean) => lean.who === who)) return vote;
  const lean = leanOf(w, who, () => side * saysYes(), { byAwe: m.kind !== 'replaceCeo' });
  if (lean !== null) (m.leans ??= []).push(lean);
  return vote;
}

/** Of a deal of a holding, the company whose shares it is about, and whether they are new ones. */
function dealTold(w: World, { kind, payload }: Motion): Record<string, number | string> {
  const c = kind === 'related' ? w.companies[payload.companyId!] : undefined;
  return c === undefined ? {} : { dealId: c.id, dealName: c.name, ...(payload.fromId === c.id && { isNew: 1 }) };
}

/**
 * Tells the player how a vote ended in a company on whose shares they decide, by themself or through a holding, or on whose board
 * they sit or are sat for; returns the entry of the log, if there is one.
 */
function reportMotion(w: World, m: Motion): News | null {
  const player = w.playerId;
  const company = w.companies[m.companyId];
  if (player === null || company === undefined) return null;
  const holds = heldBy(w, company, player) > 0;
  const sits = (company.board?.seats ?? []).some((seat) => seat.personId === player || seat.holderId === player);
  if (!holds && !sits) return null;
  // How each director has voted is for who sits with them.
  const leans = m.body === 'board' && !sits ? [] : (m.leans ?? []).slice(-MOST_LEANS).map((lean) => ({ what: 'vote' as const, ...lean }));
  const marks = noted(w, 'vote', Object.entries(m.swayed ?? {}).map(([trait, by]) => ({ trait, by })));
  const data = { motionId: m.id, motion: m.kind, outcome: m.status, body: m.body, ...dealTold(w, m), ...written([...marks, ...leans]) };
  addNews(w, { kind: 'motionResolved', companyId: m.companyId, personId: null, data }, true);
  return w.news[w.news.length - 1]!;
}

/**
 * What was told of the votes before they were carried out is made true once they have
 * been: a vote that passed and then came to nothing (the person it named had gone, the
 * company was sold the same day) is told as it ended, not as it was counted; and a
 * decision that waits for the board to stop voting is not told yet, but the day it is
 * carried out. Of a deal that waits for the day on which its shares may be traded it is told
 * once that it does; and then only if it comes to nothing, for what is done is told as such.
 */
function amendReports(w: World, told: [Motion, News][]): void {
  for (const [m, entry] of told) {
    if (m.waitsSince === w.day && !m.reported) entry.data.outcome = 'waits';
    else if (m.reported && (m.waitsSince === undefined || m.status === 'void')) entry.data.outcome = m.status;
    else {
      w.news.splice(w.news.lastIndexOf(entry), 1);
      w.playerNewsCount -= 1;
    }
  }
}

function stepDay(w: World, boards: Set<Id>): void {
  resetDailyTrading(w);
  // Before anything can take the shares away: they were promised.
  stepFoundingDay(w);
  stepPricesDay(w);
  stepHoldingPricesDay(w);
  // Before anybody leaves a post today, and after the prices: what people learn moves none.
  if (isYearStart(w.day)) stepExperienceYear(w);
  const resolved = stepMotionsDay(w, (m, voterId) => voteAndSway(w, m, voterId), boards);
  // Before any outcome, which may leave the player without shares.
  const told: [Motion, News][] = [];
  for (const motion of resolved) {
    const entry = reportMotion(w, motion);
    if (entry !== null) told.push([motion, entry]);
  }
  applyMotions(w, resolved);
  amendReports(w, told);
  stepRoundsDay(w, (company, round, seat) => followRound(w, company, round, seat));
  stepPlayerDay(w);
  stepPartnersDay(w);
  stepJobsDay(w);
  stepSetbacksDay(w);
}

function stepMonth(w: World): void {
  stepMacro(w);
  stepCycles(w);
  stepMarkets(w);
  noteSectorShares(w);
  refillTalent(w);
  forEachCompany(w, (c) => {
    stepCompanyMonth(w, c);
    stepDistressMonth(w, c);
    if (w.companies[c.id] === undefined) return;
    splitGrown(w, c);
    maybeProposeRound(w, c);
    stepTeamMonth(w, c);
    // Last: the stage, the shareholders and the people at the top are those of this month.
    syncBoard(w, c);
  });
  stepHoldingsMonth(w);
  stepFoundingMonth(w);
  stepAcquisitionsMonth(w);
  // What the player had pending on them was agreed before the news.
  for (const { id } of stepChallengesMonth(w)) cancelPendingOn(w, id);
  stepGroupsMonth(w);
  stepPlayerMonth(w);
  stepJobsMonth(w);
  stepSetbacksMonth(w);
  const died = stepFamilyMonth(w);
  stepLegacyMonth(w);
  // Of who is played the day goes on to its end first (see `passHead`).
  buryToday(w, died.filter((id) => id !== w.playerId));
  stepGreatHousesMonth(w);
  stepPublicMonth(w);
  stepTalkMonth(w);
  stepWorldPublicMonth(w);
}

/**
 * What somebody who has just died leaves: money and shares to the heir, every post to
 * somebody else. The boards of the companies they held shares of or sat in follow at
 * once: the seats that were theirs by right are the heir's, and what they had said in a vote still open goes on being said. Returns what each has had, if it was divided.
 * `lending`: who lends their face to a company, for who buries many to ask it once (`buryAll`).
 */
export function buryDead(w: World, personId: Id, lending: ReadonlySet<Id> = new Set(namedByFaces(w))): EstatePart[] {
  const concerned = new Set(companiesOf(w, personId));
  for (const role of rolesOf(w, personId)) concerned.add(role.companyId);
  const said = saidByDead(w, personId);
  for (const { companyId } of said) concerned.add(companyId);
  const parts = settleDeath(w, personId);
  // Before any board follows the shares: a right that nobody has any more is gone for good.
  passSeats(w, personId, 'died', said, parts);
  leaveAllPosts(w, personId, 'died');
  closeJobsOf(w, { personId });
  closeSetbacksOf(w, { personId });
  closeLifeOf(w, { personId });
  if (lending.has(personId)) closePublicOf(w, { personId });
  closeTalksOf(w, { personId });
  closeBondsOf(w, personId);
  closeStudyOf(w, personId);
  closeFamilyOf(w, personId);
  closeHousesOf(w, personId, parts);
  closeLegacyOf(w, personId);
  for (const id of [...concerned].sort((a, b) => a - b)) {
    const company = w.companies[id];
    if (company !== undefined) syncBoard(w, company);
  }
  sayAgain(w, personId, said, parts);
  settleHeirsOf(w, personId, parts);
  return parts;
}

/**
 * Who is played has died today. All that the day brings has happened: only now is what they had divided, and it is asked as whom to go on. They are let go when that is said (`passOn`, succession.ts); until then
 * they are still there, for the pages of the player to have somebody.
 */
export function passHead(w: World): void {
  const deadId = w.playerId!;
  rememberThoseWhoDied(w, [deadId]);
  tellGone(w, deadId, 'headDied');
  closeAffairs(w, deadId);
  closeMotionsOf(w, deadId);
  openPassing(w, deadId, buryDead(w, deadId));
  // With nobody to go on as, theirs is a great family no more.
  if (w.dynasty?.ended !== undefined) endHouse(w, w.dynasty.familyId, 'died');
}

/** One after the other. Who lends their face to a company is asked of all the companies once, and not at each death: nobody comes to lend it while the dead are buried. */
function buryAll(w: World, died: readonly Id[]): void {
  const lending = new Set(namedByFaces(w));
  for (const personId of died) buryDead(w, personId, lending);
}

/** Whoever has died on a day that is not that of the others: remembered, buried and let go at once, as on each 1 January. */
function buryToday(w: World, died: readonly Id[]): void {
  if (died.length === 0) return;
  rememberThoseWhoDied(w, died);
  buryAll(w, died);
  letGoOfDead(w, died);
}

function stepYear(w: World): void {
  const died = stepPeopleYear(w);
  // Before any estate is settled: what each of them held and led is still theirs.
  rememberThoseWhoDied(w, died);
  buryAll(w, died);
  stepFamilyYear(w);
  tidyMemory(w);
  stepSpendingYear(w);
  stepSuccessYear(w);
  stepAbilitiesYear(w);
  stepGreatHousesYear(w);
  stepFameYear(w);
  stepPublicYear(w);
  stepFundsYear(w);
  forEachCompany(w, (c) => maybeProposeDividend(w, c));
}

/**
 * A board that was voting had kept its seats as they were. Once it no longer votes,
 * however its items ended (decided, cancelled with their CEO or their candidate), it
 * follows the shares again, the same day. `before` are the boards that were voting
 * when the day began; those that began and ended a vote within the day are found
 * among the motions opened today, the last of the list.
 */
function thawBoards(w: World, before: Set<Id>): void {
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
  if (w.passing !== null) goOnAsFirst(w);
  w.day += 1;
  // The boards with an item being voted, or decided and not carried out, when the day began.
  const voting = new Set<Id>();
  stepDay(w, voting);
  // Before anything new is put to the vote today: a vote of the shareholders makes it wait.
  if (isYearStart(w.day)) splitDearShares(w);
  if (isMonthStart(w.day)) stepMonth(w);
  if (isQuarterStart(w.day)) {
    stepBoardsQuarter(w);
    forEachCompany(w, (c) => {
      stepCoursesQuarter(w, c);
      maybeProposeIpo(w, c);
    });
    stepHoldingsQuarter(w);
  }
  if (isYearStart(w.day)) stepYear(w);
  // After the month: a course weighs on as many as it lasts.
  stepStudyDay(w);
  stepDiscovery(w);
  if (isMonthStart(w.day)) stepTies(w);
  stepLifeDay(w);
  stepArrivalsDay(w);
  // The last thing that happens: what follows puts in order what a death has left, as every day.
  if (isHeadDead(w)) passHead(w);
  thawBoards(w, voting);
  tidyWork(w);
  stepRedDay(w);
  refreshAttention(w);
}

export function advanceDays(w: World, n: number): void {
  for (let i = 0; i < n; i++) advanceDay(w);
}
