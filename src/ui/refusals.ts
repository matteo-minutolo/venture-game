/** Why something was not done, as the key of its message in Italian. */
import { SaveError } from '../engine/save';
import type { SaveErrorCode } from '../engine/save';
import type { it } from '../i18n/it';
import { StorageError } from '../storage/saves';
import type { StorageErrorCode } from '../storage/saves';
import { UnfitWorldError } from '../worker/client';
import type { Unfit } from '../worker/protocol';

export type Refusal = keyof typeof it.errors;

const SAVE: Record<SaveErrorCode, Refusal> = {
  corrupt: 'saveCorrupt', tooNew: 'saveTooNew', invalid: 'saveInvalid', damaged: 'saveDamaged',
};
const UNFIT = {
  damaged: 'gameDamaged', tooLarge: 'gameTooLarge', failed: 'gameUnsavable',
} as const satisfies Record<Unfit, Refusal>;
const STORAGE: Record<StorageErrorCode, Refusal> = {
  changed: 'slotChanged',
  tooManyGames: 'tooManyGames', storageFull: 'storageFull', notFound: 'saveNotFound', unavailable: 'storageUnavailable',
};

/** True if it is the running game that cannot go into a save, whatever the place: only a copy of it can be taken out. */
export function isUnfit(refusal: Refusal | null): refusal is (typeof UNFIT)[Unfit] {
  return Object.values<Refusal | null>(UNFIT).includes(refusal);
}

/** The game is in use in another tab, which keeps it. */
export class OpenElsewhereError extends Error {}

/** For what went wrong while saving, or doing something else if `otherwise` says so. */
export function refusalOf(error: unknown, otherwise: Refusal = 'saveFailed'): Refusal {
  if (error instanceof SaveError) {
    // Of use to whoever looks into it, not to the player.
    if (error.details !== undefined) console.warn(error.message);
    return SAVE[error.code];
  }
  if (error instanceof UnfitWorldError) {
    // The same as above.
    console.warn(error.message);
    return UNFIT[error.why];
  }
  if (error instanceof StorageError) return STORAGE[error.code];
  if (error instanceof OpenElsewhereError) return 'openElsewhere';
  // Nothing the player can read: kept where whoever looks into it finds why.
  console.warn(error);
  return otherwise;
}
