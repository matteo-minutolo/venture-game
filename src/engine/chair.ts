/** What a director who wants to chair a board, and its Chair, may do there. */
import type { CommandResult, Id, Motion, World } from './types';
import type { MotionView } from './viewTypes';

const NOT_YET: CommandResult = { ok: false, error: 'notAllowed' };

/** Command `standForChair`. */
// STUB Task 7
export const runForChair: (w: World, personId: Id, companyId: Id) => CommandResult = () => NOT_YET;

/** Command `leaveSeat`. */
// STUB Task 7
export const stepDown: (w: World, personId: Id, companyId: Id, what: 'chair' | 'seat') => CommandResult = () => NOT_YET;

/** Command `deferItem`. */
// STUB Task 7
export const putItemOff: (w: World, personId: Id, motionId: Id) => CommandResult = () => NOT_YET;

/** Command `orderItems`. */
// STUB Task 7
export const putInOrder: (w: World, personId: Id, companyId: Id, motionIds: Id[]) => CommandResult = () => NOT_YET;

/** Whether that person may put the item off now and, if not, why; null unless they chair the board. */
// STUB Task 7
export const deferralOf: (w: World, m: Motion, personId: Id) => MotionView['deferral'] = () => null;
