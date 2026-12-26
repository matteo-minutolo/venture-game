/** Ids of holdings. Apart from holdings.ts as kinIds.ts is from kin.ts: the interface asks too, and has no need for the rest. */
import type { Id, World } from './types';

/**
 * Above any id of the world, which so goes on as it would have whoever founds one, and below 2^31, for the ids of some news are made of a day and of that of a company
 * (`YEAR_SPAN` in news.ts).
 */
export const HOLDING_FROM = 2_000_000_000, HOLDING_TO = 2_100_000_000;

export const isHoldingId = (id: Id): boolean => id >= HOLDING_FROM && id < HOLDING_TO;

/** The next id for one. */
export function newHoldingId(w: World): Id {
  return w.nextHoldingId++;
}
