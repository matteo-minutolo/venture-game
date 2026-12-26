/**
 * Who decides on the shares that a company has: whoever has more than half of it, by themself or through others, and so on up to a person, a fund or nobody. Every limit
 * that is somebody's holds for all that speaks with their voice, and a majority may be made of what they have themself and through several holdings.
 */
import { controllerOf } from './board';
import { isHolding } from './holdings';
import type { Company, Id, World } from './types';

/**
 * Who decides how the shares of that holder are voted: themself for whoever is no holding; for one, who controls it, all the way up; or else who leads it. Null if nobody does.
 * STUB of Task H4: only who has more than half of it by themself, or through one line.
 */
export function voiceOf(w: World, holderId: Id, seen = new Set<Id>()): Id | null {
  const c = w.companies[holderId];
  if (c === undefined || !isHolding(c)) return holderId;
  if (seen.has(holderId)) return null;
  seen.add(holderId);
  const controller = controllerOf(c.shares, c.sharesOutstanding);
  return controller === null ? null : voiceOf(w, controller, seen);
}

/** The shares of the company by who decides on them; its very `shares` where no holding has any. STUB of Task H4: always those. */
export function blocOf(w: World, c: Company): Record<Id, number> {
  void w;
  return c.shares;
}

/** Whether the player decides for that holding, and may act for it and through it. */
export const isTheirs = (w: World, playerId: Id, holdingId: Id): boolean => {
  const c = w.companies[holdingId];
  return c !== undefined && isHolding(c) && c.holding.blockedSince === null && voiceOf(w, holdingId) === playerId;
};
