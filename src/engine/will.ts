/** The will: who has what of who is played, written while they live and changed as often as they like; carried out by estate.ts, which mends by the rule without a will whatever is no more. */
import type { CommandResult, Id, WillCommand, World } from './types';

/** STUB of Task 15. To check: relatives alone (`mayInherit`), each once and at most `MOST_HEIRS`; parts that come to `WHOLE`; companies they have shares of. */
export function carryOutWill(w: World, playerId: Id, cmd: WillCommand): CommandResult {
  void [w, playerId, cmd];
  return { ok: false, error: 'notAllowed' };
}

/** The most that one line of a will may name: nothing in a save is without an end. */
export const MOST_HEIRS = 20;
