/** The story of who has been played: worked out each time from what is kept for other reasons (heads, the dead, wealth of each year, what marks a life), and nothing new is kept for it. */
import type { Cents, Head, Id, World } from './types';

export interface Chapter {
  personId: Id;
  why: Head['why'];
  fromDay: number;
  toDay: number | null;
  /** What they were worth, as far as they could tell, when they began and when they ended; null where nothing was written yet. */
  worth: { first: Cents | null; last: Cents | null };
  /** The companies they founded, ever led, and lost, by id. */
  founded: Id[];
  led: Id[];
  lost: Id[];
}

/** One for each head, the first first. STUB of Task 18 for what is not written in `heads`. */
export function dynastyStory(w: World): Chapter[] {
  return (w.dynasty?.heads ?? []).map(({ personId, why, from, to }) => ({ personId, why, fromDay: from, toDay: to, worth: { first: null, last: null }, founded: [], led: [], lost: [] }));
}

/** There is nobody to go on as: the game is over, what is open is closed, and the world goes on. The last of them stays among `persons`, dead, for the pages of the player to have somebody. STUB of Task 18. */
export function endDynasty(w: World): void {
  void w;
}
