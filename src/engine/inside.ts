/** What whoever has a post in a company knows of it from inside, and when that keeps them from trading its shares. */
import type { StarRange } from './knowledge';
import type { Ability, Company, Day, Id, TradeBlock, World } from './types';

/** How sales are expected to go in the next twelve months. */
export type Outlook = 'strong' | 'up' | 'flat' | 'down';
/** What holds the company back most. */
export type Brake = 'idea' | Ability | 'fame' | 'cash';

/** Worked out only from what the observer may already know: it holds nothing that is hidden from them. */
export interface InsidePicture {
  quality: StarRange;
  outlook: Outlook;
  brake: Brake | null;
  /**
   * Whether the public thinks less, as much or more of the business than who sees it from
   * inside; null once the name no longer counts.
   */
  opinion: 'below' | 'fair' | 'above' | null;
}

/** Null without a post there. */
// STUB Task 6
export const insidePicture: (w: World, observerId: Id, c: Company) => InsidePicture | null = () => null;

/** Whether the person may trade its shares today; if not, why, and from which day they may, or null if nobody can say. */
// STUB Task 6
export const mayTrade: (w: World, personId: Id, c: Company) => { ok: true } | { ok: false; why: TradeBlock; until: Day | null } =
  () => ({ ok: true });
