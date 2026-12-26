/** Founding a holding, and changing a group: a company moved down or up a level, holdings joined or dissolved, and a branch that leaves. */
import type { CommandResult, Id, Motion, ReshapeCommand, World } from './types';

/** STUB of Task H5: refused. */
export function carryOutReshape(w: World, playerId: Id, cmd: ReshapeCommand): CommandResult {
  void [w, playerId, cmd];
  return { ok: false, error: 'notAllowed' };
}

/** Carries out a change of the group (`Reshape`) or a deal with who decides for the holding (`RelatedDeal`) that has passed, if it still can be: every condition is asked again. STUB of Task H5: nothing. */
export function settleReshape(w: World, m: Motion): void {
  void [w, m];
}
