/** What a director who wants to chair a board, and its Chair, may do there. */
import { resignChair, resignSeat } from './board';
import { bumpFame } from './fame';
import { addBacker, castVote, deferItem, deferralBlock, isCandidacy, openMotion, pendingMotions } from './governance';
import type { DeferralBlock } from './governance';
import { aiBoardVote, wouldBack } from './meetings';
import { reportPostLost } from './playerBooks';
import { seatOf } from './roles';
import { attach } from './marks';
import { foretelling } from './traits';
import type { CommandResult, Company, Day, ErrorCode, Id, Motion, StandingBlock, World } from './types';
import type { MotionView } from './viewTypes';

const OK: CommandResult = { ok: true };
const refuse = (error: ErrorCode): CommandResult => ({ ok: false, error });

/** Whether that board refused the person as its Chair less than `askCooldownDays` ago. */
function wasRefusedLately(w: World, c: Company, personId: Id): boolean {
  const rest = w.pack.params.team.board.askCooldownDays;
  return w.motionIds.some((id) => {
    const m = w.motions[id]!;
    return m.companyId === c.id && isCandidacy(m) && m.proposerId === personId
      && m.status === 'rejected' && w.day - (m.result?.day ?? m.deadlineDay) < rest;
  });
}

/**
 * Whether that person may stand for Chair of the company now and, if not, why: what the command
 * and the screens both ask. Undefined for whoever has no seat there in person, or chairs it already.
 */
export function standingBlock(w: World, c: Company, personId: Id): StandingBlock | null | undefined {
  if (seatOf(c, personId) === null || c.board?.chairId === personId) return undefined;
  // One that has passed and is not carried out yet counts too.
  if (pendingMotions(w, c.id).some((m) => m.kind === 'electChair' && m.status !== 'rejected')) return 'alreadyOpen';
  return wasRefusedLately(w, c, personId) ? 'cooldown' : null;
}

/** Command `standForChair`: an item for the next meeting. Standing is not voting for oneself. */
export function runForChair(w: World, personId: Id, companyId: Id): CommandResult {
  const c = w.companies[companyId];
  if (c === undefined) return refuse('notFound');
  const block = standingBlock(w, c, personId);
  if (block !== null) return refuse(block === 'alreadyOpen' ? 'alreadyOpen' : 'notAllowed');
  openMotion(w, companyId, 'electChair', personId, { personId }, { atNextMeeting: true });
  return OK;
}

/** Command `leaveSeat`: the chair alone, keeping the seat, or the seat and the chair with it. */
export function stepDown(w: World, personId: Id, companyId: Id, what: 'chair' | 'seat'): CommandResult {
  const c = w.companies[companyId];
  if (c === undefined) return refuse('notFound');
  if (what === 'chair') return resignChair(w, c, personId) ? OK : refuse('notAllowed');
  const seat = seatOf(c, personId);
  if (what !== 'seat' || !resignSeat(w, c, personId)) return refuse('notAllowed');
  // Who sits by nobody's right was chosen by the shareholders, and lets them down by leaving so soon.
  if (seat!.holderId === null) {
    if (personId === w.playerId) reportPostLost(w, c, { kind: 'director', area: null }, 'resigned');
    leftSoon(w, personId, c.id, seat!.sinceDay);
  }
  voteInTheirPlace(w, c, personId);
  return OK;
}

/** What it costs in fame to have left by choice a post of that company taken on that day, if it is not long ago; once the player has been told that they have left. */
export function leftSoon(w: World, personId: Id, companyId: Id, sinceDay: Day): void {
  const { fame, jobs } = w.pack.params;
  if (w.day - sinceDay >= jobs.earlyLeaveDays) return;
  const marks = bumpFame(w, personId, fame.events.leftEarly);
  if (personId === w.playerId) attach(w, 'postLost', companyId, marks);
}

/**
 * Whoever sits in the right of somebody who has left the room waits for them no more: where
 * the votes of the board have been collected already, they say what they think now.
 */
function voteInTheirPlace(w: World, c: Company, holderId: Id): void {
  for (const m of pendingMotions(w, c.id)) {
    if (m.body !== 'board' || w.day <= m.votingFromDay) continue;
    for (const seat of c.board?.seats ?? []) {
      if (m.status !== 'open' || seat.holderId !== holderId || m.votes[seat.personId] !== undefined) continue;
      const vote = aiBoardVote(w, m, seat.personId);
      if (vote !== null) castVote(w, m.id, seat.personId, vote);
    }
  }
}

/** Who would ask for the item if that person tried to put it off, as far as they can tell: they are told at once, and must not learn by it what somebody is like. */
const askingFor = (w: World, m: Motion, personId: Id): Id[] => foretelling(personId, () => wouldBack(w, m));

/** Why the person may not put the item off, counting those who would ask for it if they tried; null if they may. */
function blockFor(w: World, m: Motion, personId: Id): DeferralBlock | null {
  return deferralBlock(w, m, personId, [...m.backers, ...askingFor(w, m, personId)]);
}

const errorOf = (block: DeferralBlock): ErrorCode => (block === 'notChair' ? 'notAllowed' : block);

/**
 * Command `deferItem`. The directors run by the game who are for the item ask, then and
 * there, that it be voted, as they do with a Chair of the game; nothing is noted if that
 * is enough to refuse.
 */
export function putItemOff(w: World, personId: Id, motionId: Id): CommandResult {
  const m = w.motions[motionId];
  if (m?.status !== 'open') return refuse('notFound');
  if (m.body !== 'board') return refuse('notAllowed');
  const block = blockFor(w, m, personId);
  if (block !== null) return refuse(errorOf(block));
  for (const id of askingFor(w, m, personId)) addBacker(w, m.id, id);
  deferItem(w, m.id, personId);
  return OK;
}

/**
 * Command `orderItems`: every open item of the board, once each, in the order in which the
 * Chair wants them. It changes only what is carried out first among those decided on the same day.
 */
export function putInOrder(w: World, personId: Id, companyId: Id, motionIds: Id[]): CommandResult {
  const c = w.companies[companyId];
  if (c === undefined) return refuse('notFound');
  if (c.board === null || c.board.chairId !== personId || !Array.isArray(motionIds)) return refuse('notAllowed');
  const items = pendingMotions(w, companyId).filter((m) => m.body === 'board' && m.status === 'open');
  if (motionIds.length !== items.length || items.some((m) => !motionIds.includes(m.id))) return refuse('notAllowed');
  for (const m of items) m.order = motionIds.indexOf(m.id);
  return OK;
}

/** Whether that person may put the item off now and, if not, why; null unless they chair the board. */
export function deferralOf(w: World, m: Motion, personId: Id): MotionView['deferral'] {
  if (m.body !== 'board' || m.status !== 'open' || w.companies[m.companyId]?.board?.chairId !== personId) return null;
  const block = blockFor(w, m, personId);
  return { available: block === null, reason: block === null ? null : errorOf(block) };
}
