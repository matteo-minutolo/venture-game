/** Messages between the interface and the worker that runs the simulation. */
import type { SaveErrorCode } from '../engine/save';
import type { Command, Id, PlayerSetup, World } from '../engine/types';
import type { Header } from '../engine/viewTypes';
import type { NewGameOptions } from '../engine/worldgen';

/** Game days per real second; 'max' is as many as the machine can. */
export type Speed = 0 | 1 | 7 | 30 | 'max';

export type ToWorker =
  | { t: 'new'; options: NewGameOptions; player: PlayerSetup | null }
  /** A saved world, its JSON, or a file of it; checked like any save. Answered by `ready` or `loadError`. */
  | { t: 'load'; world: World | string | Blob }
  | { t: 'speed'; speed: Speed }
  | { t: 'query'; rid: number; q: string; args: unknown[] }
  | { t: 'command'; rid: number; cmd: Command }
  /** Returns the full World. */
  /** Returns a `PackedWorld`, for saving: made here, so that the page never stops for it. */
  | { t: 'pack'; rid: number }
  /** Returns a `RescueCopy`, whatever is wrong with the world: to be examined, never saved nor played. */
  | { t: 'rescue'; rid: number };

/** A funding round in a company of the player, for a notice. */
export interface RoundAlert {
  roundId: Id;
  companyId: Id;
  companyName: string;
  closesIso: string;
}

/** A bid for shares of the player, for a notice. */
export interface BidAlert {
  bidId: Id;
  companyId: Id;
  companyName: string;
}

/** A seat on a board that the player has won or lost today, for a notice. */
export interface SeatAlert {
  companyId: Id;
  companyName: string;
  change: 'gained' | 'lost';
  /** The seats the player has there now: one won may not be the first, one lost may not be the last. */
  seats: number;
}

/**
 * What a day has brought that the player is told at once: a decision to take,
 * rounds to which they may subscribe, just opened or about to close, bids for
 * their shares, just received, or seats on a board won or lost.
 */
export type TickNotice =
  | { kind: 'decision' }
  | { kind: 'round'; stage: 'opened' | 'closing'; rounds: RoundAlert[] }
  | { kind: 'bid'; bids: BidAlert[] }
  | { kind: 'seat'; changes: SeatAlert[] };

/**
 * Why a world is not fit for a save: it would not open as the same world, its save would be too
 * long to be opened, or the save could not be made though nothing is wrong with the world.
 */
export type Unfit = 'damaged' | 'tooLarge' | 'failed';

export type FromWorker =
  | { t: 'ready' }
  /** The save was refused, or `failed` for a reason of the browser's; the game under way, if any, is as it was. */
  | { t: 'loadError'; code: SaveErrorCode | 'failed'; details?: string[] }
  /** `autoPaused` if time has stopped by itself; `notices`, if there are any, say why or what else is new. */
  | { t: 'tick'; header: Header; autoPaused: boolean; notices?: TickNotice[] }
  | { t: 'reply'; rid: number; ok: true; value: unknown }
  | { t: 'reply'; rid: number; ok: false; error: string }
  /** To `pack` only; `problems` are for a report. */
  | { t: 'reply'; rid: number; ok: false; error: string; unfit: Unfit; problems: string[] };
