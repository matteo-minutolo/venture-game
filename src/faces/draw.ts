/** From the numbers of a face to its picture. The same numbers always make the same picture. */
import { FACE_GENERATOR, GENES, isLook, SEED_LENGTH } from '../engine/looks';
import type { Look } from '../engine/looks';
import { anatomyOf } from './anatomy';
import type { Expression, Sex } from './anatomy';
import { painted } from './painted';
import { small } from './small';
import type { Outfit, Size } from './sizes';
import { markup } from './svg';

/** For numbers that are not a face: one in the middle of every scale, never an error. */
const PLAIN: Look = FACE_GENERATOR + '0'.repeat(SEED_LENGTH) + GENES.map(({ steps }) => Math.floor(steps / 2).toString(36)).join('');

/** Pictures already made: a list that scrolls or is sorted again draws none twice. */
const made = new Map<string, string>();
/** How many characters are kept: about two thousand faces of a list, or a hundred large ones. */
const MOST_KEPT = 12_000_000;
let kept = 0;

/**
 * What is not in the numbers of the face: the clothes for a role and a purse, and a mood that is not the usual one.
 * Only the large portrait of a person's own card is told of role and purse; lists, relatives and events draw everybody
 * in their everyday clothes, so that a small picture of someone is the same wherever it is.
 */
export interface Manner extends Expression, Partial<Outfit> {}

function asked(look: Look, sex: Sex, age: number, size: Size, { dress = 'smart', means = 'comfortable', warm = 0, keen = 0 }: Manner) {
  const sound = isLook(look) ? look : PLAIN;
  const anatomy = anatomyOf(sound, sex === 'm' ? 'm' : 'f', age, { warm, keen });
  // Whatever a child is born to, they are drawn as in a picture of their school.
  const outfit: Outfit = anatomy.child === undefined ? { dress, means } : { dress: 'relaxed', means: 'comfortable' };
  return { anatomy, outfit, key: [sound, anatomy.sex, anatomy.age, size, outfit.dress, outfit.means, warm, keen].join() };
}

/** Asked for again: it goes to the end of the line, and the ones nobody asks for are dropped first. */
function recall(key: string): string | undefined {
  const picture = made.get(key);
  if (picture !== undefined) {
    made.delete(key);
    made.set(key, picture);
  }
  return picture;
}

/** The picture of a face if it is already made: asking costs nothing. */
export const knownFace = (look: Look, sex: Sex, age: number, size: Size, manner: Manner = {}): string | null => recall(asked(look, sex, age, size, manner).key) ?? null;

/** What goes inside the <svg> of a face. */
export function drawFace(look: Look, sex: Sex, age: number, size: Size, manner: Manner = {}): string {
  const { anatomy, outfit, key } = asked(look, sex, age, size, manner);
  const known = recall(key);
  if (known !== undefined) return known;
  return keep(key, markup(size === 'row' ? small(anatomy, outfit) : painted(anatomy, size, outfit)));
}

/** Keeps one that was drawn elsewhere with the same numbers. */
export const keepFace = ([look, sex, age, size, manner = {}]: Parameters<typeof drawFace>, picture: string): string => keep(asked(look, sex, age, size, manner).key, picture);

function keep(key: string, picture: string): string {
  if (made.has(key)) return picture;
  made.set(key, picture);
  kept += picture.length;
  for (const [oldest, { length }] of made) {
    if (kept <= MOST_KEPT) break;
    made.delete(oldest);
    kept -= length;
  }
  return picture;
}
