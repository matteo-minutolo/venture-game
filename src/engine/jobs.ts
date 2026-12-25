// STUB Task 13
/* eslint-disable @typescript-eslint/no-unused-vars -- a stub answers without looking */
/**
 * The posts of the player: what they are offered, what they ask for, and how they take and leave
 * a post. Whoever is run by the game takes and leaves theirs in team.ts and board.ts, which ask here
 * whether a post is being kept for the player.
 */
import { attentionOf, focusOf } from './roles';
import type { Cents, CommandResult, Company, ExecArea, Id, JobCommand, LeaveHow, PostRef, World } from './types';

/** What taking a post would change for the player. */
export interface JobPreview {
  /** Points of attention: what the post takes, and what all their posts would take with it. */
  attention: number;
  after: number;
  /** What their operative posts are worth, 0..1, today and then. */
  focus: number;
  focusAfter: number;
  /** Monthly: what they are paid today without a post, and would not be any more. */
  salaryLost: Cents;
}

/** What ends all that is open about somebody or about a company: it is no more, or they are. */
export type Gone = { companyId: Id } | { personId: Id };

/** Each day: offers that expire, answers that are due. */
export function stepJobsDay(_w: World): void {}

/** Each month: who offers the player a post. */
export function stepJobsMonth(_w: World): void {}

/** Whether that post is being kept for the player, who has not answered yet: nobody else is to be hired for it. */
export function heldForOffer(_w: World, _c: Company, _area: ExecArea): boolean {
  return false;
}

/**
 * Asked when whoever leads the company is to go, and nobody has been named: true if the post is
 * offered to the player, or already is. Then nothing happens today: they stay, and this module calls
 * `appointCeo` once it knows. It is asked again each month while they stay. Never after a death.
 */
export function succession(_w: World, _c: Company, _how: LeaveHow): boolean {
  return false;
}

/**
 * At each meeting, before the board looks for people: what of it is offered to the player, who has
 * not answered. For that the board puts nobody else forward.
 */
export function offerSeats(_w: World, _c: Company): { chair: boolean; seat: boolean } {
  return { chair: false, seat: false };
}

/** What the company pays a month whoever chairs its board and its independents, all together; among its costs, like the pay of its team. */
export function seatFeesM(_w: World, _c: Company): Cents {
  return 0;
}

/** Closes the offers and the applications of who, or what, is gone. */
export function closeJobsOf(_w: World, _gone: Gone): void {}

/** After each command and each day: closes what no longer makes sense, as an offer for a post that somebody has. */
export function tidyJobs(_w: World): void {}

/** What a post would change for the player: nothing is promised, and nothing is changed. */
export function jobPreview(w: World, playerId: Id, _post: PostRef): JobPreview {
  const [attention, focus] = [attentionOf(w, playerId), focusOf(w, playerId)];
  return { attention: 0, after: attention, focus, focusAfter: focus, salaryLost: 0 };
}

export function carryOutJob(_w: World, _playerId: Id, _cmd: JobCommand): CommandResult {
  return { ok: false, error: 'notAllowed' };
}

/**
 * Command `retakeSeat`: the player sits again where somebody they have sent sits in their right. Only
 * while their shares give them that seat; from then on they are bound by it as anybody who sits there.
 */
export function retakeSeat(_w: World, _playerId: Id, _companyId: Id): CommandResult {
  return { ok: false, error: 'notAllowed' };
}

/** For `checkInvariants`: what is wrong with the offers and the applications there are. */
export function checkJobs(_w: World, _report: (problem: string) => void): void {}
