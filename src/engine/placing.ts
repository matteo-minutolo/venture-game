/** A grown relative at work where the player decides: which posts, on what terms, and what it does to them and to the company to be there too early. STUBS of Task 5b. */
import type { CommandResult, Id, PlacingCommand, World } from './types';
import type { PlaceOffer } from './viewTypes';

/** The posts the player may name that relative for, and on what terms. STUB of Task 5b: none. */
export function placesFor(w: World, personId: Id): PlaceOffer[] {
  void [w, personId];
  return [];
}

/** STUB of Task 5b: nothing may be asked yet. */
export function carryOutPlacing(w: World, playerId: Id, cmd: PlacingCommand): CommandResult {
  void [w, playerId, cmd];
  return { ok: false, error: 'notAllowed' };
}

/** How many times as fast somebody learns from the post they have: more, for a while, for who was put too high too early (`Person.placed`). Read by `learn` (abilities.ts). */
export const placedLesson = (w: World, personId: Id): number => {
  const placed = w.persons[personId]?.placed;
  const isThere = placed !== undefined && w.day < placed.until && (w.roles[personId] ?? []).some(({ companyId }) => companyId === placed.companyId);
  return isThere ? w.pack.params.placing.lesson : 1;
};
