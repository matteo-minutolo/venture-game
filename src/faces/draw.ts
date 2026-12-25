/** From the numbers of a face to its picture. The same numbers always make the same picture. */
import { GENES, isLook } from '../engine/looks';
import type { Look } from '../engine/looks';
import { anatomyOf } from './anatomy';
import type { Anatomy, Sex } from './anatomy';
import { engraved } from './engraved';
import { flat } from './flat';
import { painted } from './painted';
import type { Drawing } from './shapes';
import type { Dress, Size } from './sizes';
import { markup } from './svg';

/** The three ways shown to the owner: the two that are not chosen go away. */
export const STYLES = { painted, flat, engraved } satisfies Record<string, (a: Anatomy, size: Size, dress: Dress) => Drawing>;
export type Style = keyof typeof STYLES;

/** For numbers that are not a face: one in the middle of every scale, never an error. */
const PLAIN: Look = GENES.map(({ steps }) => Math.floor(steps / 2).toString(36)).join('');

/** Pictures already made: a list that scrolls or is sorted again draws none twice. */
const made = new Map<string, string>();
const MOST_MADE = 600;

/** What goes inside the <svg> of a face. */
export function drawFace(look: Look, sex: Sex, age: number, size: Size, dress: Dress = 'smart', style: Style = 'painted'): string {
  const anatomy = anatomyOf(isLook(look) ? look : PLAIN, sex === 'm' ? 'm' : 'f', age);
  const key = [isLook(look) ? look : PLAIN, anatomy.sex, anatomy.age, size, dress, style].join();
  const known = made.get(key);
  if (known !== undefined) return known;
  const picture = markup(STYLES[style](anatomy, size, dress));
  if (made.size >= MOST_MADE) made.delete(made.keys().next().value!);
  made.set(key, picture);
  return picture;
}
