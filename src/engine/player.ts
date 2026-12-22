/** The player: not implemented yet, these stubs only fix the signatures. */
/* eslint-disable @typescript-eslint/no-unused-vars -- until the player exists */
import type { Command, CommandResult, Id, PlayerSetup, World } from './types';

export function applyCommand(_w: World, _cmd: Command): CommandResult {
  return { ok: false, error: 'notAllowed' };
}

export function addPlayer(_w: World, _s: PlayerSetup): Id {
  throw new Error('not implemented');
}
