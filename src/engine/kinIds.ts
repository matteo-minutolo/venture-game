/**
 * Ids and draws of who comes into the world for the family of the player: whoever is born, adopted, or met and married. None of it may move the rest of the
 * world: as for work (see workIds.ts), hence ids of a range of their own and `hash01` for whatever is drawn; never `newId`, `rand` or `createPerson`.
 */
import type { Id, World } from './types';

/** Far above any id of the world, and below 2^32 - 1, up to which the keys of a record come in ascending order. */
export const KIN_FROM = 3_000_000_000, KIN_TO = 3_500_000_000;
/**
 * Of the great families of the world: below 2^30, up to which a browser keeps a whole number as one, and after those of relatives as they are to be (R233: from 950 million to a billion). They lead companies from
 * the first day, and a number beyond that in a field of a company (`ceoId`) changes how all of them are kept.
 */
export const GREAT_FROM = 1_000_000_000, GREAT_TO = 1_050_000_000;

/** Whether they came into the world that way: no draw of the world is ever taken for them. */
export const isKinId = (id: Id): boolean => id >= KIN_FROM && id < KIN_TO;

/**
 * Who comes into the world for one of the great families of the world, and the families of who marries into them: a range of its own (`World.nextHouseKinId`), so that the children of the player are the same
 * whatever is born to the others.
 */
export const isHouseKinId = (id: Id): boolean => id >= GREAT_FROM && id < GREAT_TO;

/** Of either range: nobody whose life is drawn by `hash01` ever takes a draw of the world, nor is anything of the world done in the order of such ids. */
export const isFamilyKinId = (id: Id): boolean => isKinId(id) || isHouseKinId(id);

export const newHouseKinId = (w: World): Id => w.nextHouseKinId++;

/** For a person, and for the family of who has none in the world. */
export function newKinId(w: World): Id {
  if (w.dynasty === null) throw new Error('nobody plays, and there is no family to be born in');
  return w.dynasty.nextKinId++;
}

/** Keep the draws of families apart from the others that start from an id: people met, births, what a child is born with, health, great families, names, groups of the world. */
export const MEETING_DRAW = 40, BIRTH_DRAW = 41, GIFT_DRAW = 42, HEALTH_DRAW = 43, HOUSE_DRAW = 44, NAME_DRAW = 45, GROUP_DRAW = 46;
