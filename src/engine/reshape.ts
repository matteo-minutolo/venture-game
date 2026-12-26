/** Founding a holding, and changing a group: a company moved down or up a level, holdings joined or dissolved, a branch that leaves, and the price one half names to the other. */
import type { CommandResult, HoldingCommand, Id, Motion, World } from './types';

/** STUB of Task H5: refused. */
export function carryOutReshape(w: World, playerId: Id, cmd: HoldingCommand): CommandResult {
  void [w, playerId, cmd];
  return { ok: false, error: 'notAllowed' };
}

/** Carries out a change of the group (`Reshape`) or a deal with who decides for the holding (`RelatedDeal`) that has passed, if it still can be: every condition is asked again. STUB of Task H5: nothing. */
export function settleReshape(w: World, m: Motion): void {
  void [w, m];
}

/** Each day: a price that has waited for its answer long enough is no more. STUB of Task H5: nothing. */
export function stepReshapeDay(w: World): void {
  void w;
}
