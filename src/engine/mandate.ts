// STUB Task 14
/* eslint-disable @typescript-eslint/no-unused-vars -- a stub answers without looking */
/**
 * What the player may do in a company for the post they have there, and what the company goes on
 * doing by itself. Every power is asked of `powerBlock`, by the commands and by the screens alike.
 */
import type { CommandResult, Company, ExecArea, Id, MandateCommand, Power, PowerBlock, World } from './types';

/** Null if they may, or why not. `area`: the post of an executive that the power is about, for those that are about one. */
export function powerBlock(_w: World, _personId: Id, _companyId: Id, _power: Power, _area?: ExecArea): PowerBlock | null {
  return 'noPost';
}

/** Whether the company hires, dismisses and lets executives go by itself: always, unless the player leads it and has it otherwise. */
export function hiresAlone(_w: World, _c: Company): boolean {
  return true;
}

/** Whether the company asks for new capital by itself when it runs short: the same. */
export function raisesAlone(_w: World, _c: Company): boolean {
  return true;
}

export function carryOutMandate(_w: World, _playerId: Id, _cmd: MandateCommand): CommandResult {
  return { ok: false, error: 'noPost' };
}

/** After each command and each day: forgets what was left to a company the player no longer leads. */
export function tidyMandates(_w: World): void {}
