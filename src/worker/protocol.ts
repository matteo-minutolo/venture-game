/** Messages between the interface and the worker that runs the simulation. */
import type { Command, PlayerSetup, World } from '../engine/types';
import type { Header } from '../engine/viewTypes';
import type { NewGameOptions } from '../engine/worldgen';

/** Game days per real second; 'max' is as many as the machine can. */
export type Speed = 0 | 1 | 7 | 30 | 'max';

export type ToWorker =
  | { t: 'new'; options: NewGameOptions; player: PlayerSetup | null }
  | { t: 'load'; world: World }
  | { t: 'speed'; speed: Speed }
  | { t: 'query'; rid: number; q: string; args: unknown[] }
  | { t: 'command'; rid: number; cmd: Command }
  /** Returns the full World, for saving. */
  | { t: 'snapshot'; rid: number };

export type FromWorker =
  | { t: 'ready' }
  | { t: 'tick'; header: Header; autoPaused: boolean }
  | { t: 'reply'; rid: number; ok: true; value: unknown }
  | { t: 'reply'; rid: number; ok: false; error: string };
