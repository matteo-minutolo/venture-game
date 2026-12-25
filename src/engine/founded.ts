/**
 * What the world remembers of the companies the player has founded. Apart from founding.ts, which builds on how companies
 * hire and spend: whoever says what somebody is worth asks here, and must not depend on all that.
 */
import type { Cents, Company, FoundedCompany, Id, World } from './types';

/** What is kept of a company for having been founded by the player; null if it was not. */
export const foundedOf = (w: World, companyId: Id): FoundedCompany | null => w.player?.founded?.[companyId] ?? null;

/** What the player promised a month to whom they chose to lead the company, as long as that person does; 0 otherwise. It is paid also where the post pays less. */
export function promisedPayM(w: World, c: Company): Cents {
  const lead = foundedOf(w, c.id)?.lead;
  return lead !== undefined && lead.personId === c.ceoId ? lead.payM : 0;
}

/** Of the shares the player still has of a company they founded, no more can be kept for its executives than what is not promised to who leads it. */
export function trimPool(w: World, companyId: Id, held: number): void {
  const founded = foundedOf(w, companyId);
  if (founded?.pool === undefined) return;
  founded.pool = Math.min(founded.pool, held - (founded.lead?.sharesDue ?? 0));
  if (founded.pool <= 0) delete founded.pool;
}

/** The company is no more: nothing of it is left to give. */
export function keepNothing(w: World, companyId: Id): void {
  const founded = foundedOf(w, companyId);
  if (founded === null) return;
  delete founded.pool;
  if (founded.lead !== undefined) delete founded.lead.sharesDue;
}
