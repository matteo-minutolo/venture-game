/** Messages between the interface and the worker that runs the simulation. */
import type { SaveErrorCode } from '../engine/save';
import type { Command, PlayerSetup, World } from '../engine/types';
import type { Header } from '../engine/viewTypes';
import type { NewGameOptions } from '../engine/worldgen';

/** Game days per real second; 'max' is as many as the machine can. */
export type Speed = 0 | 1 | 7 | 30 | 'max';

export type ToWorker =
  | { t: 'new'; options: NewGameOptions; player: PlayerSetup | null }
  /** A saved world, or its JSON; checked like any save. Answered by `ready` or `loadError`. */
  | { t: 'load'; world: World | string }
  | { t: 'speed'; speed: Speed }
  | { t: 'query'; rid: number; q: string; args: unknown[] }
  | { t: 'command'; rid: number; cmd: Command }
  /** Returns the full World, for saving. */
  | { t: 'snapshot'; rid: number };

export type FromWorker =
  | { t: 'ready' }
  /** The save was refused; the game under way, if any, is as it was. */
  | { t: 'loadError'; code: SaveErrorCode; details?: string[] }
  | { t: 'tick'; header: Header; autoPaused: boolean }
  | { t: 'reply'; rid: number; ok: true; value: unknown }
  | { t: 'reply'; rid: number; ok: false; error: string };
