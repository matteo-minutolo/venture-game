/**
 * What the world remembers of the companies the player has founded. Apart from founding.ts, which builds on how companies
 * hire and spend: whoever says what somebody is worth asks here, and must not depend on all that.
 */
import type { Cents, Company, FoundedCompany, Id, World } from './types';

/** What is kept of a company for having been founded by the player; null if it was not. */
export const foundedOf = (w: World, companyId: Id): FoundedCompany | null => w.player?.founded?.[companyId] ?? null;

/**
 * What the player's shares of a company they founded count for in all they own: what they have put in, until somebody
 * else has paid for a share (`priced`). Null for the usual estimate. Every total, list and history asks here.
 */
export function foundedWorth(w: World, playerId: Id, c: Company): Cents | null {
  const founded = playerId === w.playerId ? foundedOf(w, c.id) : null;
  return founded === null || founded.priced ? null : (w.player?.costBasis[c.id] ?? 0);
}
