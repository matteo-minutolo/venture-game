/**
 * Ids and draws of who comes into the world for the family of the player: whoever is born, adopted, or met and married. None of it may move the rest of the
 * world: as for work (see workIds.ts), hence ids of a range of their own and `hash01` for whatever is drawn; never `newId`, `rand` or `createPerson`.
 */
import type { Id, World } from './types';

/** Far above any id of the world, and below 2^32 - 1, up to which the keys of a record come in ascending order. From `KIN_TO` on they are of the great families. */
export const KIN_FROM = 3_000_000_000, KIN_TO = 3_500_000_000;

/** Whether they came into the world that way: no draw of the world is ever taken for them. */
export const isKinId = (id: Id): boolean => id >= KIN_FROM && id < KIN_TO;

/** For a person, and for the family of who has none in the world. */
export function newKinId(w: World): Id {
  if (w.dynasty === null) throw new Error('nobody plays, and there is no family to be born in');
  return w.dynasty.nextKinId++;
}

/** Keep the draws of families apart from the others that start from an id: people met, births, what a child is born with, health, great families, names, groups of the world. */
export const MEETING_DRAW = 40, BIRTH_DRAW = 41, GIFT_DRAW = 42, HEALTH_DRAW = 43, HOUSE_DRAW = 44, NAME_DRAW = 45, GROUP_DRAW = 46;
