import type { Drawing } from '../../pen';

export interface LetterSubject {
  name: string;
  /** The capitals it can replace and still be read, the best one first; `OO` takes the place of two. */
  letters: string[];
  /** Its width when a capital is 1 high, to know how much room to leave in the word. */
  wide: number;
  /** What each colour paints. */
  parts: string[];
  inks: string[];
  drawing: Drawing;
}
