// STUB Task 15
/* eslint-disable @typescript-eslint/no-unused-vars -- a stub answers without looking */
/**
 * What happens to companies and asks for a choice: who decides, how it ends, and what it leaves
 * behind for some months. The cards themselves are in the data pack (`SetbackDef`).
 */
import type { SetbackDef } from './datapack';
import type { Gone } from './jobs';
import type { CommandResult, Company, Id, Setback, SetbackCommand, World } from './types';

/** How a choice is likely to end, as whoever decides can tell. */
export type RiskWord = 'likely' | 'open' | 'risky';

/** Each day: cards that nobody has answered in time. */
export function stepSetbacksDay(_w: World): void {}

/** Each month, once the companies have had theirs: what happens to whom. */
export function stepSetbacksMonth(_w: World): void {}

const NOTHING = { growthM: 0, costs: 1 };

/**
 * What acts on the company this month besides its people and its market: added to the growth of its
 * sales, and multiplying all its costs. What setbacks have left behind (`Company.effects`), and what
 * it spends against whoever is overtaking it (`Challenge.effort`).
 */
export function lasting(_w: World, _c: Company): { growthM: number; costs: number } {
  return NOTHING;
}

/** The month of a company that everybody can see may be overtaken, before it is: what it does about it goes into `Challenge.answer`. */
export function answerMonth(_w: World, _c: Company): void {}

/** The card of that company that waits for the choice of that person, if any. */
export function openCardOf(_w: World, _personId: Id, _c: Company): Setback | null {
  return null;
}

/** The chance that the option ends well with that person deciding. Hidden. */
export function chanceOf(_w: World, _c: Company, def: SetbackDef, option: number, _deciderId: Id): number {
  return def.options[option]!.base;
}

/** The same in a word, from what the observer can tell of who decides: never from what is hidden. */
export function riskWord(_w: World, _observerId: Id, _c: Company, _def: SetbackDef, _option: number): RiskWord {
  return 'open';
}

/** Closes the cards of who, or what, is gone. */
export function closeSetbacksOf(_w: World, _gone: Gone): void {}

/** After each command and each day: closes the cards that are no longer for the player to answer. */
export function tidySetbacks(_w: World): void {}

export function carryOutSetback(_w: World, _playerId: Id, _cmd: SetbackCommand): CommandResult {
  return { ok: false, error: 'notAllowed' };
}

/** For `checkInvariants`: what is wrong with the open cards and with what they have left behind. */
export function checkSetbacks(_w: World, _report: (problem: string) => void): void {}
