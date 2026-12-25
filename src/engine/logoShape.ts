/**
 * Whether something from outside has the shape of a saved logo. The engine never looks at the drawing:
 * the catalogue stays out of the worker, and what the interface cannot read shows as the automatic logo.
 */
import type { SavedShape } from './types';

/** The most characters of a logo written as JSON: more than the editor can fill, and too few to weigh on a save. */
export const LOGO_LENGTH_MOST = 1_400;
/** The most elements, as `ELEMENTS_MAX` of the logos. */
export const LOGO_ELEMENTS_MOST = 8;

const isPart = (x: unknown): boolean => typeof x === 'string' || Number.isFinite(x);

/** Whether every place of the list is taken by such a thing: one left empty is not. */
const isListOf = (x: unknown, isRight: (part: unknown) => boolean): x is unknown[] =>
  Array.isArray(x) && Array.from<unknown>(x).every(isRight);

const isElement = (x: unknown): boolean =>
  isListOf(x, (part) => isPart(part) || isListOf(part, isPart)) && x.filter(Array.isArray).length <= 1;

/**
 * Five entries as in `SavedShape`, no more elements and characters than above; an element is a list of finite
 * numbers and texts, one of which may be a list of the same (its outline) and nothing deeper.
 */
export function isLogoShape(x: unknown): x is SavedShape {
  if (!Array.isArray(x) || x.length !== 5) return false;
  const [version, style, width, colours, elements] = x as unknown[];
  return Number.isFinite(version) && typeof style === 'string' && Number.isFinite(width) && typeof colours === 'string'
    && Array.isArray(elements) && elements.length <= LOGO_ELEMENTS_MOST && isListOf(elements, isElement)
    // Only now: what is not made of lists, numbers and texts may not even be written down.
    && JSON.stringify(x).length <= LOGO_LENGTH_MOST;
}
