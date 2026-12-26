/** Groups: who has whom, from the person at the top down to the companies that work, and what the player may do with their holdings. */
import type { Command, Company, Id, World } from '../types';
import type { GroupPreview, GroupView, HoldingTermsView, HoldingView, OwnerPath, ViaOption } from '../viewTypes';

/** The group that company is of; null if it is of none, or no more. STUB of Task H8: null. */
export function groupView(_w: World, _obs: Id, _companyId: Id): GroupView | null {
  return null;
}

/** What the page of a holding has besides; null for a company that works. STUB of Task H8: null, and the page is that of any company. */
export function holdingView(_w: World, _obs: Id, _c: Company): HoldingView | null {
  return null;
}

/** Who has the company through holdings, up to who is at the top. STUB of Task H8: nobody. */
export function ownersOf(_w: World, _obs: Id, _c: Company): OwnerPath[] {
  return [];
}

/** The holdings through which the player may act. STUB of Task H8: none. */
export function viaView(_w: World, _obs: Id): ViaOption[] {
  return [];
}

/** What it takes to found one; null for whoever does not play. STUB of Task H8: null. */
export function holdingTermsView(_w: World, _obs: Id): HoldingTermsView | null {
  return null;
}

/** What that command would make of the group; null for whoever does not play, or if it changes none. STUB of Task H8: null. */
export function groupPreviewView(_w: World, _obs: Id, _cmd: Command): GroupPreview | null {
  return null;
}
