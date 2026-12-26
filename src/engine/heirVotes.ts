/**
 * What the dead had said in the votes still open goes on being said: by their heirs, for the shares each has had, and by who sits in the seat that was theirs by right (R100). Asked of who has died before
 * their estate moves, for a seat that is left takes its vote along (`unseat`, governance.ts), and said again once the boards have followed the shares.
 */
import type { EstatePart, Id, World } from './types';

/** By motion, what they had said: as a shareholder, or on the board, and then in whose right they sat. */
export interface Said { motionId: Id; vote: 'yes' | 'no'; holderId: Id | null }

/** STUB of Task 17: nothing is remembered, and the heirs vote as they like, as they always have. */
export function saidByDead(w: World, personId: Id): Said[] {
  void [w, personId];
  return [];
}

/** STUB of Task 17. An heir who had voted already with shares of their own is not made to say something else. */
export function sayAgain(w: World, said: readonly Said[], parts: readonly EstatePart[]): void {
  void [w, said, parts];
}
