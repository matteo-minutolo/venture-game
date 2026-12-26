/** Founding a holding, and changing a group: a company moved down or up a level, holdings joined or dissolved, a branch that leaves, and the price one half names to the other. */
import type { CommandResult, HoldingCommand, Id, Motion, World } from './types';

/** STUB of Task H5: refused. */
export function carryOutReshape(_w: World, _playerId: Id, _cmd: HoldingCommand): CommandResult {
  return { ok: false, error: 'notAllowed' };
}

/** Carries out a change of the group (`Reshape`) or a deal with who decides for the holding (`RelatedDeal`) that has passed, if it still can be: every condition is asked again. STUB of Task H5: nothing. */
export function settleReshape(_w: World, _m: Motion): void {}

/** Each day: a price that has waited for its answer long enough is no more. STUB of Task H5: nothing. */
export function stepReshapeDay(_w: World): void {}
