/** Ids of holdings. Apart from holdings.ts as kinIds.ts is from kin.ts: the interface asks too, and has no need for the rest. */
import type { Id, World } from './types';

/**
 * Above any id of the world, which so goes on as it would have whoever founds one, and below 2^30, as those of the family of the player and for the same reason (kinIds.ts): the
 * ids of some news, too, are made of a day and of that of a company, which is to be below 2^31 (`YEAR_SPAN` in news.ts).
 */
export const HOLDING_FROM = 900_000_000, HOLDING_TO = 950_000_000;

export const isHoldingId = (id: Id): boolean => id >= HOLDING_FROM && id < HOLDING_TO;

/**
 * Whether the id is of a range of its own, of holdings or of families (kinIds.ts), far above those of the world: one such key in a table and browsers keep all of it as a dictionary, slower to read for everybody.
 * So the cash of these is in a table apart (`World.holdingCash`).
 */
export const isFarId = (id: Id): boolean => id >= HOLDING_FROM;

/** The next id for one. */
export function newHoldingId(w: World): Id {
  return w.nextHoldingId++;
}
