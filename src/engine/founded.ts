/**
 * What the world remembers of the companies the player has founded. Apart from founding.ts, which builds on how companies
 * hire and spend: whoever says what somebody is worth asks here, and must not depend on all that.
 */
import { addMonths } from './calendar';
import type { Cents, Company, Day, FoundedCompany, Id, World } from './types';

/** What is kept of a company for having been founded by the player; null if it was not. */
export const foundedOf = (w: World, companyId: Id): FoundedCompany | null => w.player?.founded?.[companyId] ?? null;

/** What the player promised a month to whom they chose to lead the company, as long as that person does; 0 otherwise. It is paid also where the post pays less. */
export function promisedPayM(w: World, c: Company): Cents {
  const lead = foundedOf(w, c.id)?.lead;
  return lead !== undefined && lead.personId === c.ceoId ? lead.payM : 0;
}

/**
 * Of the shares the player still has of a company they founded, no more can be promised to who leads it, nor kept for its executives
 * besides. To be told whenever the player's are fewer: `captable.ts` does.
 */
export function trimPool(w: World, companyId: Id, held: number): void {
  const founded = foundedOf(w, companyId);
  if (founded === null) return;
  const { lead } = founded;
  if (lead?.sharesDue !== undefined && lead.sharesDue > held) {
    if (held > 0) lead.sharesDue = held;
    else delete lead.sharesDue;
  }
  if (founded.pool === undefined) return;
  founded.pool = Math.min(founded.pool, held - (lead?.sharesDue ?? 0));
  if (founded.pool <= 0) delete founded.pool;
}

/** The company is no more: nothing of it is left to give. */
export function keepNothing(w: World, companyId: Id): void {
  const founded = foundedOf(w, companyId);
  if (founded === null) return;
  delete founded.pool;
  if (founded.lead !== undefined) delete founded.lead.sharesDue;
}

/**
 * Until when at the latest the player may not sell the shares of a company they founded: the first day on which they may,
 * sooner if the company leaves the stages of `founder.lock`. Null if they may already. `lockedShares` (playerBooks.ts)
 * asks it: from there it reaches sales, bids and every view.
 */
export function founderLock(w: World, c: Company): { until: Day } | null {
  const founded = foundedOf(w, c.id);
  const { lock } = w.pack.params.founder;
  if (founded === null || c.listed || !lock.stages.includes(c.stage)) return null;
  const until = addMonths(founded.day, lock.monthsMost);
  return w.day < until ? { until } : null;
}

/** Whether that holder has shares the founder gave them, to lead the company or as an executive, which are not to be sold sooner than the founder's own. */
export const holdsLockedGift = (w: World, c: Company, holderId: Id): boolean =>
  founderLock(w, c) !== null && (foundedOf(w, c.id)!.lead?.personId === holderId || c.grants.some(({ to }) => to === holderId));
