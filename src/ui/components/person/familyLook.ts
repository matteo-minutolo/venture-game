/** The initials and the colour that stand for a name. */
import type { Id } from '../../../engine/types';

/** The initials of the first two words: «De Santis» is DS. */
export const initialsOf = (name: string): string =>
  name.split(/[^\p{L}\p{N}]+/u).filter(Boolean).slice(0, 2).map((word) => word.charAt(0).toLocaleUpperCase('it')).join('');

/** Far apart for families born one after the other, and always the same for each. */
export const hueOf = (id: Id) => (id * 137) % 360;
