// STUB Task 4a
/* eslint-disable @typescript-eslint/no-unused-vars -- a stub answers without looking */
/**
 * Whether something from outside has the shape of a saved logo. The engine never looks at the drawing:
 * the catalogue stays out of the worker, and what the interface cannot read shows as the automatic logo.
 */
import type { SavedShape } from './types';

/** The most characters of a logo written as JSON: more than the editor can fill, and too few to weigh on a save. */
export const LOGO_LENGTH_MOST = 1_400;
/** The most elements, as `ELEMENTS_MAX` of the logos. */
export const LOGO_ELEMENTS_MOST = 8;

/**
 * Five entries as in `SavedShape`, no more elements and characters than above; an element is a list of finite
 * numbers and texts, one of which may be a list of the same (its outline) and nothing deeper.
 */
export function isLogoShape(_x: unknown): _x is SavedShape {
  return false;
}
