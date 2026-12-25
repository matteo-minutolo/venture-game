/**
 * What the world remembers of the companies the player has founded. Apart from founding.ts, which builds on how companies
 * hire and spend: whoever says what somebody is worth asks here, and must not depend on all that.
 */
import type { FoundedCompany, Id, World } from './types';

/** What is kept of a company for having been founded by the player; null if it was not. */
export const foundedOf = (w: World, companyId: Id): FoundedCompany | null => w.player?.founded?.[companyId] ?? null;
