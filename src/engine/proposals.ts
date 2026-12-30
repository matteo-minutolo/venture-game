/**
 * The motions a shareholder with enough of a company may put on its agenda, and when
 * they may not. A matter of the shareholders is voted at once; a matter of the board
 * is an item the board discusses at its next meeting.
 */
import { decidedBy, heldBy, isHeadless } from './blocs';
import { nextQuarterStart, ymd } from './calendar';
import { castVote, canPropose, isConflicted, isDecidingExit, isDecidingListing, knowsItem, openMotion, pendingMotions, weightOf } from './governance';
import { founderLock } from './founded';
import { holeOf, payerOf, payOutBlock } from './holdingMoney';
import { hasPrivateFor, isHolding } from './holdings';
import { isMinor } from './kin';
import { dividendOf, dividendPerShare, dividendReserve } from './lifecycle';
import { balance } from './ledger';
import { isRaising, isRoundOpen } from './rounds';
import { hasDirectors, seatOf } from './roles';
import { candidatesFor, mayChangeCourse } from './team';
import { COURSES } from './types';
import { agreedWith, areTalksShut } from './bargain';
import { asksToRise, proposeSought } from './sought';
import type {
  Cents, CommandResult, Company, Course, CourseBlock, Id, Motion, MotionKind, ProposableKind, ProposalBlock, World,
} from './types';
import { isByIdea } from './ideaWorth';
import { annualProfit } from './valuation';

export const PROPOSABLE_KINDS: ProposableKind[] = [
  'replaceCeo', 'dividend', 'seekSale', 'liquidation', 'appointIndependent', 'revokeIndependent',
];
/** Days before a kind of motion that was rejected may be proposed again in its company. */
const REJECTED_COOLDOWN_DAYS = 90;
/**
 * The kinds that rest longer (`team.board.askCooldownDays`): the end of the company and
 * who leads it. A shareholder who wants out would otherwise put the same question to
 * the others at every quarter, for years.
 */
const LONG_REST: readonly MotionKind[] = ['seekSale', 'liquidation', 'replaceCeo'];

/** Days a rejection of that kind keeps the same question from being asked again. */
export function restDays(w: World, kind: MotionKind): number {
  return LONG_REST.includes(kind) ? w.pack.params.team.board.askCooldownDays : REJECTED_COOLDOWN_DAYS;
}
/** Days a new CEO is left alone. */
const NEW_CEO_DAYS = 365;
/**
 * Days between a dividend and the next a shareholder may propose, counted from the
 * opening: governance.ts remembers a motion for at least that long.
 */
const DIVIDEND_COOLDOWN_DAYS = 365;
/** Part of last year's profit a shareholder may ask to be paid out. */
const PROPOSED_PAYOUT = 0.5;

/** Whether the motion was rejected too lately for one of its kind to be proposed again in its company. */
function isFreshRejection(w: World, m: Motion): boolean {
  // Votes from before there was a player have no result: the deadline is the latest it can be.
  return m.status === 'rejected' && w.day - (m.result?.day ?? m.deadlineDay) < restDays(w, m.kind);
}

/**
 * Whether a board has lately refused a course that this holder asked it for: they may
 * not ask it for another so soon, or one shareholder with a tenth of the company would
 * keep the board's one item on the course for ever, a course at a time.
 */
function wasRefusedACourse(w: World, companyId: Id, holderId: Id): boolean {
  const rest = w.pack.params.team.board.askCooldownDays;
  return w.motionIds.some((id) => {
    const m = w.motions[id]!;
    return m.companyId === companyId && m.kind === 'course' && m.proposerId === holderId
      && m.status === 'rejected' && w.day - (m.result?.day ?? m.deadlineDay) < rest;
  });
}

/** `course`: for a change of course, the one asked for (an index): another course was not rejected. */
export function rejectedLately(w: World, companyId: Id, kind: MotionKind, course?: number): boolean {
  return w.motionIds.some((id) => {
    const m = w.motions[id]!;
    return m.companyId === companyId && m.kind === kind && isFreshRejection(w, m)
      && (course === undefined || m.payload.course === course);
  });
}

/** What was rejected too lately to be proposed again, in the whole world: asked once by who asks about every company. */
export interface RecentRejections {
  has(companyId: Id, kind: ProposableKind): boolean;
}

/** Reads every motion once; good until a motion closes or a day passes. */
export function recentRejections(w: World): RecentRejections {
  const found = new Set<string>();
  for (const id of w.motionIds) {
    const m = w.motions[id]!;
    if (isFreshRejection(w, m)) found.add(`${m.companyId}:${m.kind}`);
  }
  return { has: (companyId, kind) => found.has(`${companyId}:${kind}`) };
}

const isLateDividend = (w: World, m: Motion): boolean => m.kind === 'dividend' && m.status === 'passed' && w.day - m.openedDay < DIVIDEND_COOLDOWN_DAYS;

/** Whether a dividend was approved in the last year, by the board or the shareholders, whoever proposed it. */
export const hadDividendLately = (w: World, companyId: Id): boolean => w.motionIds.some((id) => w.motions[id]!.companyId === companyId && isLateDividend(w, w.motions[id]!));

/** Whether one was approved since 1 January: what holds for the player, who may ask for one in each calendar year. The companies of the world go by the last twelve months, as above. */
export const hadDividendThisYear = (w: World, companyId: Id): boolean => w.motionIds.some((id) => {
  const m = w.motions[id]!;
  return m.companyId === companyId && m.kind === 'dividend' && m.status === 'passed' && ymd(m.result?.day ?? m.openedDay).y === ymd(w.day).y;
});

/** The companies of which one was approved in the last year: every motion is read once, for who asks about many. */
export const lateDividends = (w: World): Set<Id> => new Set(w.motionIds.flatMap((id) => (isLateDividend(w, w.motions[id]!) ? [w.motions[id]!.companyId] : [])));

function hasNewCeo(w: World, c: Company): boolean {
  // Whoever has led it since its foundation replaced nobody.
  return c.ceoSinceDay !== c.foundedDay && w.day - c.ceoSinceDay < NEW_CEO_DAYS;
}

/** The part of last year's profit that a shareholder's dividend asks for, whatever the cash. */
function profitToShare(c: Company): Cents {
  return Math.max(0, Math.floor(PROPOSED_PAYOUT * annualProfit(c)));
}

/**
 * The cash a company with a profit to share lacks before a shareholder may ask for
 * a dividend: what brings it to its reserve and a cent a share beyond; 0 if it lacks none.
 */
export function dividendShortfall(w: World, c: Company): Cents {
  return Math.max(0, dividendReserve(w, c) + c.sharesOutstanding - balance(w, c.id));
}

/** What a shareholder's dividend would pay out in all; 0 if not even a cent a share. */
function proposedDividend(w: World, c: Company): Cents {
  const total = dividendOf(w, c, PROPOSED_PAYOUT);
  return dividendPerShare(w, c, total) === 0 ? 0 : total;
}

/** Whether the motion is an item of the board that the holder is not to know of (`knowsItem`). Who sits in their right tells them nothing. */
function isHiddenFrom(w: World, m: Motion, holderId: Id): boolean {
  return m.body === 'board' && !knowsItem(w, holderId, m);
}

/** Whether the player may be told that an increase was withdrawn: not if a board was still discussing it, which they are not in on, and they had not asked for it. What a board decides its shareholders are told (`motionResolved`). */
export function mayBeTold(w: World, m: Motion): boolean {
  const player = w.playerId;
  return player === null || m.proposerId === player || m.payload.askedBy === player || !isHiddenFrom(w, m, player);
}

/**
 * Whether the company raises capital, or decides on it, as far as that holder may know. An increase that a board is still discussing may
 * not be theirs to know: they are answered as if it were not on the table, and what they ask for goes to the next meeting.
 */
export function isSeenRaising(w: World, companyId: Id, holderId: Id): boolean {
  const isUnseen = (m: Motion) => m.kind === 'capitalIncrease' && m.status === 'open' && isHiddenFrom(w, m, holderId);
  return isRaising(w, companyId) && !pendingMotions(w, companyId).some(isUnseen);
}

/** Whether the motion is one the holder has asked a board for: only the player's requests are noted. */
function hasAsked(w: World, m: Motion, holderId: Id): boolean {
  return m.asked !== undefined && holderId === w.playerId;
}

/**
 * The items of the board of the company that the holder has asked for as a shareholder,
 * that still await their outcome and that they cannot see in the room: they do not sit
 * there. By ascending id.
 */
export function askedOf(w: World, c: Company, holderId: Id): Motion[] {
  if (heldBy(w, c, holderId) === 0 || seatOf(c, holderId) !== null) return [];
  return pendingMotions(w, c.id).filter((m) => m.status === 'open' && m.body === 'board' && hasAsked(w, m, holderId));
}

/**
 * Why the holder may not propose that motion now, or null if they may. `rejections`
 * saves reading every motion of the world again, for who asks about many companies.
 */
export function proposalBlock(
  w: World,
  companyId: Id,
  holderId: Id,
  kind: ProposableKind,
  rejections?: RecentRejections,
): ProposalBlock | null {
  const company = w.companies[companyId];
  if (company === undefined) return 'ended';
  if (!canPropose(w, companyId, holderId)) return 'belowThreshold';
  return blockOfKind(w, company, holderId, kind, rejections);
}

/**
 * Why somebody may not name now, for the board, who should lead the company, or null if
 * they may. Whoever sits there in person may, however little of the company they hold; and of a holding also who has enough of it to put something to the vote.
 */
export function successorBlock(w: World, companyId: Id, personId: Id): ProposalBlock | null {
  const company = w.companies[companyId];
  if (company === undefined) return 'ended';
  const mayName = seatOf(company, personId) !== null || (isHolding(company) && canPropose(w, companyId, personId));
  return !mayName ? 'belowThreshold' : blockOfKind(w, company, personId, 'replaceCeo');
}

/** Why nobody in that place may propose that kind of motion now, whatever they hold; null if they may. */
function blockOfKind(
  w: World, company: Company, holderId: Id, kind: ProposableKind, rejections?: RecentRejections,
): ProposalBlock | null {
  const companyId = company.id;
  // One that has passed but is not carried out yet counts too, or it could be passed twice. Not an
  // item of a board that the holder is not to know of: their request then joins the item that is there (`openProposal`).
  const pending = pendingMotions(w, companyId).find((m) => m.kind === kind && m.status !== 'rejected');
  if (pending !== undefined && !isHiddenFrom(w, pending, holderId)) return 'alreadyOpen';
  // What they asked for themself they know of: they are not to ask twice.
  if (pending !== undefined && hasAsked(w, pending, holderId)) return 'alreadyAsked';
  // One for whom nobody decides cannot wait for somebody who does.
  const isUrgent = kind === 'replaceCeo' && isHeadless(w, company);
  if (!isUrgent && (rejections?.has(companyId, kind) ?? rejectedLately(w, companyId, kind))) return 'cooldown';
  if (kind === 'replaceCeo' && !isUrgent && hasNewCeo(w, company)) return 'cooldown';
  // By the rules nobody buys one whole.
  if (kind === 'seekSale' && holderId === w.playerId && isByIdea(w, company)) return 'idea';
  // Whoever may not sell their shares yet may not look for who buys them all either.
  if (kind === 'seekSale' && holderId === w.playerId && founderLock(w, company) !== null) return 'cooldown';
  if (kind === 'liquidation' && isHolding(company) && hasPrivateFor(w, company)) return 'hasPrivate';
  if (kind === 'liquidation' && isHolding(company) && holeOf(w, company) > 0 && payerOf(w, holderId, company) === null) return 'belowZero';
  const hadOne = kind === 'dividend' && (holderId === w.playerId ? hadDividendThisYear : hadDividendLately)(w, companyId);
  if (kind === 'dividend' && isHolding(company)) {
    const block = payOutBlock(w, company, hadOne);
    if (block !== null) return block === 'paidLately' ? 'cooldown' : 'cashBelowReserve';
  } else if (kind === 'dividend') {
    if (hadOne) return 'cooldown';
    if (profitToShare(company) < company.sharesOutstanding) return 'noProfit';
    if (proposedDividend(w, company) === 0) return 'cashBelowReserve';
  }
  // New money would change what is to be shared out, and so would the public's; a dividend also what a buyer has offered for.
  if (kind === 'dividend' && (isDecidingExit(w, companyId) || isSeenRaising(w, companyId, holderId))) return 'dealPending';
  if (kind === 'liquidation' && (isDecidingListing(w, companyId) || isRoundOpen(w, companyId))) return 'dealPending';
  return null;
}

/**
 * Opens the motion a shareholder asks for, having checked that they may
 * (`proposalBlock`): the shareholders vote on their own matters at once, the board
 * discusses its own at its next meeting.
 */
export function openProposal(
  w: World, companyId: Id, holderId: Id, kind: ProposableKind, payload: Record<string, number> = {},
): Motion {
  // The board may already have such an item, which a shareholder without a seat cannot know of:
  // their request is that item, and they are told nothing more than that it was put to the board.
  const there = pendingMotions(w, companyId).find((m) => m.kind === kind && m.status !== 'rejected');
  const motion = there ?? openMotion(w, companyId, kind, holderId, payload, { atNextMeeting: true });
  noteAsked(w, motion, holderId);
  return motion;
}

/**
 * Notes on an item of a board that the player has asked for it as a shareholder, so
 * that they are shown their request while it waits and are not let ask again: whether
 * the item is theirs or one the board already had, which they are not told.
 */
function noteAsked(w: World, m: Motion, holderId: Id, course?: number): void {
  if (holderId !== w.playerId || m.body !== 'board' || m.status !== 'open' || m.asked !== undefined) return;
  m.asked = course === undefined ? { day: w.day } : { day: w.day, course };
}

/**
 * Who a proposal about an independent director names, or null if it may not be made:
 * the player may put themself forward for a vacant seat, if they do not sit already,
 * and ask for the removal of an independent who sits.
 */
function namedDirector(c: Company, player: Id, kind: ProposableKind, personId: Id | undefined): Id | null {
  const { board } = c;
  if (board === null) return null;
  if (kind === 'appointIndependent') {
    const free = board.seats.length < board.size && seatOf(c, player) === null;
    return free && (personId === undefined || personId === player) ? player : null;
  }
  return personId !== undefined && seatOf(c, personId)?.kind === 'independent' ? personId : null;
}

/** What the player is answered when a proposal is blocked. */
function refusalOf(block: ProposalBlock): CommandResult {
  if (block === 'ended') return { ok: false, error: 'notFound' };
  return { ok: false, error: block === 'alreadyOpen' || block === 'alreadyAsked' ? 'alreadyOpen' : 'notAllowed' };
}

/** A director asks the board to change the CEO for somebody they name: one of those who would come this month, or themself. */
function proposeSuccessor(w: World, player: Id, companyId: Id, successorId: Id): CommandResult {
  const block = successorBlock(w, companyId, player);
  if (block !== null) return refusalOf(block);
  const company = w.companies[companyId]!;
  const comes = (successorId === player && !isMinor(w, player)) || candidatesFor(w, company, 'ceo', player).includes(successorId);
  if (successorId === company.ceoId || !comes) return { ok: false, error: 'notAllowed' };
  // Of a small company of the player's an executive leads for a part of it, and on terms that the player has seen (`proposeSought`).
  if (asksToRise(w, company, successorId)) return { ok: false, error: 'termsChanged' };
  // On what they have been bargained down to, if they have, it is what is agreed that is voted.
  const post = { kind: 'ceo', companyId } as const, agreed = successorId === player ? null : agreedWith(w, post, successorId);
  if (areTalksShut(w, post, successorId)) return { ok: false, error: 'notAllowed' };
  if (agreed !== null) return proposeSought(w, player, companyId, successorId, agreed.payM, agreed.sharesPermille);
  openProposal(w, companyId, player, 'replaceCeo', { successorId });
  return { ok: true };
}

/**
 * The Chair names who should have a vacant seat that is nobody's by right, among those who
 * would come this month. It is the company that puts them forward, as at each meeting when
 * the Chair names nobody: the shareholders vote on it as they do then.
 */
function nameIndependent(w: World, c: Company, chair: Id, personId: Id): CommandResult {
  const { board } = c;
  if (board === null || board.seats.length >= board.size) return { ok: false, error: 'notAllowed' };
  if (pendingMotions(w, c.id).some((m) => m.kind === 'appointIndependent' && m.status !== 'rejected')) {
    return { ok: false, error: 'alreadyOpen' };
  }
  if (!candidatesFor(w, c, 'director', chair).includes(personId)) return { ok: false, error: 'notAllowed' };
  openMotion(w, c.id, 'appointIndependent', null, { personId });
  return { ok: true };
}

/**
 * Puts the player's motion on the agenda; proposing it is not voting for it.
 * `personId`: for the two kinds about an independent director, that director; for a
 * change of CEO, who should come instead, if the player sits on the board.
 */
export function proposeMotion(
  w: World,
  player: Id,
  companyId: Id,
  kind: ProposableKind,
  personId?: Id,
): CommandResult {
  if (!PROPOSABLE_KINDS.includes(kind)) return { ok: false, error: 'notAllowed' };
  if (kind === 'replaceCeo' && personId !== undefined) return proposeSuccessor(w, player, companyId, personId);
  const chaired = w.companies[companyId];
  if (kind === 'appointIndependent' && personId !== undefined && chaired?.board?.chairId === player) {
    return nameIndependent(w, chaired, player, personId);
  }
  const block = proposalBlock(w, companyId, player, kind);
  if (block !== null) return refusalOf(block);
  const company = w.companies[companyId]!;
  let payload: Record<string, number> = {};
  if (kind === 'dividend') payload = { total: proposedDividend(w, company) };
  if (kind === 'appointIndependent' || kind === 'revokeIndependent') {
    const named = namedDirector(company, player, kind, personId);
    if (named === null) return { ok: false, error: 'notAllowed' };
    payload = { personId: named };
  }
  openProposal(w, companyId, player, kind, payload);
  return { ok: true };
}

/**
 * The player asks the board of a company to take another course: an item for its next
 * meeting, like the other matters of a board that a shareholder with enough of the
 * company may put on its agenda. Asking is not voting: the directors decide, the
 * player among them with the heads their shares give. Refused where no board decides
 * the course (the CEO sets it alone), for the course the company has, and when the
 * company could not change course yet on the day of that meeting: it may do so at
 * most once every `team.courseCooldownQuarters` quarters, whoever asks.
 */
export function proposeCourse(w: World, player: Id, companyId: Id, course: Course): CommandResult {
  const company = w.companies[companyId];
  if (company === undefined) return { ok: false, error: 'notFound' };
  if (!COURSES.includes(course)) return { ok: false, error: 'notAllowed' };
  const block = courseBlock(w, companyId, player, course);
  if (block === 'alreadyOpen' || block === 'alreadyAsked') return { ok: false, error: 'alreadyOpen' };
  if (block !== null) return { ok: false, error: 'notAllowed' };
  askCourse(w, player, companyId, course);
  return { ok: true };
}

/** Puts to the next meeting of the board another course, having checked that they may ask for it. */
export function askCourse(w: World, player: Id, companyId: Id, course: Course): void {
  const index = COURSES.indexOf(course);
  // An item the board has opened itself they may not be told of: then theirs joins it, unseen.
  const there = pendingMotions(w, companyId).find((m) => m.kind === 'course' && m.status !== 'rejected');
  const motion = there ?? openMotion(w, companyId, 'course', player, { course: index }, { atNextMeeting: true });
  noteAsked(w, motion, player, index);
}

/**
 * Why the holder may not ask the board of the company for that course now, or null if
 * they may. An item the board is discussing blocks only who can see it; a request of
 * their own blocks them too. Whoever cannot see the item is answered as if it were not
 * there, whatever else stands in the way. A course the board has just rejected may not
 * be asked for again so soon: another course may, but not by who asked for the one
 * that was rejected.
 */
export function courseBlock(w: World, companyId: Id, holderId: Id, course: Course): CourseBlock | null {
  const company = w.companies[companyId];
  if (company === undefined || !canPropose(w, companyId, holderId)) return 'belowThreshold';
  if (!hasDirectors(company)) return 'noBoard';
  return courseRefusal(w, company, holderId, course);
}

/** The same for who may ask for it whatever they hold, where a board decides. */
export function courseRefusal(w: World, company: Company, holderId: Id, course: Course): Exclude<CourseBlock, 'belowThreshold' | 'noBoard'> | null {
  const companyId = company.id;
  if (course === company.course) return 'current';
  const pending = pendingMotions(w, companyId).find((m) => m.kind === 'course' && m.status !== 'rejected');
  if (pending !== undefined && !isHiddenFrom(w, pending, holderId)) return 'alreadyOpen';
  if (pending !== undefined && hasAsked(w, pending, holderId)) return 'alreadyAsked';
  if (rejectedLately(w, companyId, 'course', COURSES.indexOf(course))) return 'cooldown';
  if (wasRefusedACourse(w, companyId, holderId)) return 'cooldown';
  return mayChangeCourse(w, company, nextQuarterStart(w.day)) ? null : 'cooldown';
}

/** Whether they have shares of the company, and do not vote with them because the deal is with them or somebody of theirs. */
const isTheirOwnDeal = (w: World, m: Motion, player: Id): boolean =>
  (m.kind === 'related' || m.kind === 'face') && weightOf(w, m, player) === 0 && decidedBy(w, w.companies[m.companyId]!, player) > 0;

/**
 * The player's vote, in place of any earlier one: it weighs their shares in the
 * assembly, one head on a board where they sit; refused where they have no vote, and
 * before the meeting an item waits for.
 */
export function voteOnMotion(
  w: World,
  player: Id,
  motionId: Id,
  vote: 'yes' | 'no',
): CommandResult {
  const motion = w.motions[motionId];
  if (motion?.status !== 'open') return { ok: false, error: 'notFound' };
  if (isConflicted(w, motion, player) || isTheirOwnDeal(w, motion, player)) return { ok: false, error: 'conflict' };
  const hasVote = weightOf(w, motion, player) > 0 && w.day >= motion.votingFromDay;
  if (!hasVote || (vote !== 'yes' && vote !== 'no')) return { ok: false, error: 'notAllowed' };
  castVote(w, motionId, player, vote);
  return { ok: true };
}
