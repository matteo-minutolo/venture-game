/** Groups: who has whom, from the person at the top down to the companies that work, and what the player may do with their holdings. */
import type { Command, Company, Id, World } from '../types';
import type { GroupPreview, GroupView, HoldingTermsView, HoldingView, OwnerPath, ViaOption } from '../viewTypes';

/** The group that company is of; null if it is of none, or no more. STUB of Task H8: null. */
export function groupView(w: World, obs: Id, companyId: Id): GroupView | null {
  void [w, obs, companyId];
  return null;
}

/** Every group the player has a part of, or decides for: these first, and then by what is theirs. STUB of Task H8: none. */
export function groupsView(w: World, obs: Id): GroupView[] {
  void [w, obs];
  return [];
}

/** What the page of a holding has besides; null for a company that works. STUB of Task H8: null, and the page is that of any company. */
export function holdingView(w: World, obs: Id, c: Company): HoldingView | null {
  void [w, obs, c];
  return null;
}

/** Who has the company through holdings, up to who is at the top. STUB of Task H8: nobody. */
export function ownersOf(w: World, obs: Id, c: Company): OwnerPath[] {
  void [w, obs, c];
  return [];
}

/** The holdings through which the player may act. STUB of Task H8: none. */
export function viaView(w: World, obs: Id): ViaOption[] {
  void [w, obs];
  return [];
}

/** What it takes to found one; null for whoever does not play. STUB of Task H8: null. */
export function holdingTermsView(w: World, obs: Id): HoldingTermsView | null {
  void [w, obs];
  return null;
}

/** What that command would make of the group; null for whoever does not play, or if it changes none. STUB of Task H8: null. */
export function groupPreviewView(w: World, obs: Id, cmd: Command): GroupPreview | null {
  void [w, obs, cmd];
  return null;
}
