/**
 * How what somebody leaves is divided, and the only road by which it moves (`settleEstate`): shares in whole numbers and money to the cent, the tax included. Of a group only the shares that the dead had
 * themself are divided: what is under them does not move. Called by people.ts once their loans are paid and what they had promised has come back.
 */
import type { EstatePart, Id, World } from './types';

/**
 * Who has what, before the tax: by the will; without one, or for what it does not say or cannot be, equal parts between who they were married to and their children, the part of a child who has died to
 * theirs; with none of these parents, then brothers and sisters, then nephews. Never the player from below: money goes down the generations, or across. Empty if there is nobody. STUB of Task 14.
 */
export function divide(w: World, deadId: Id): EstatePart[] {
  void [w, deadId];
  return [];
}

/**
 * Moves it: shares, then cash, then the tax from each; what the shares had cost goes along (`Person.basis`), the part of who is to be played included, for `passOn` to take from there. Returns the parts as
 * they came to be. An estate below nothing leaves nobody anything, and nobody owes for it. STUB of Task 14.
 */
export function settleEstate(w: World, deadId: Id, parts: EstatePart[]): EstatePart[] {
  void [w, deadId];
  return parts;
}
