/** Games begun before anybody played could die, with somebody already old: the years that are certain, and the descendants who may be found, once (`Dynasty.grace`). */
import type { CommandResult, Id, PassageCommand, World } from './types';

/** Whether, for being in such a game, they do not die yet: asked by health.ts, which then lets them heal. */
export const isInGrace = (w: World, id: Id): boolean => {
  const grace = w.dynasty?.grace;
  return grace !== undefined && id === w.playerId && (grace.until === undefined || w.day < grace.until);
};

/** STUB of Task 18: in the first month in which the family counts, says until when, and tells it (`yearsAhead`). */
export function stepArrivalsMonth(w: World): void {
  void w;
}

/** STUB of Task 18: up to three who come from them (`Kin.from`), brothers and sisters of one another, with nothing to their name. */
export function carryOutArrival(w: World, playerId: Id, cmd: Extract<PassageCommand, { c: 'recogniseHeirs' }>): CommandResult {
  void [w, playerId, cmd];
  return { ok: false, error: 'nobodyToFind' };
}
