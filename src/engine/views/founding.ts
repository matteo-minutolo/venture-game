// STUB Task 6
/* eslint-disable @typescript-eslint/no-unused-vars -- a stub answers without looking */
/** What the interface reads to found a company, and of a company the player has founded. */
import type { Company, Id, World } from '../types';
import type { CompanyView, FoundingView, LeaderView } from '../viewTypes';

/** What founding takes; null for who only watches or is out of the game, and in a game in which nobody can found. */
export function foundingView(_w: World, _obs: Id): FoundingView | null {
  return null;
}

/** Who would lead a company of that sector, as the player sees them, in the order of `leadersFor`. */
export function leadersView(_w: World, _obs: Id, _sectorId: string): LeaderView[] {
  return [];
}

/** What only its founder reads on the page of a company; null for all the others. */
export function foundedView(_w: World, _obs: Id, _c: Company): CompanyView['founded'] {
  return null;
}
