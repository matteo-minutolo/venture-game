/**
 * A logo as an ordered list of elements, the first one furthest back. Everything the player can move, turn or
 * recolour is a value here; the drawings themselves stay in the program and are only named.
 */

export const LOGO_VERSION = 2;
export const ELEMENTS_MAX = 8;
/** Colours one element can have, one for each part of its drawing. */
export const COLOURS_MAX = 4;
/** A colour that removes what lies under it, down to whatever the logo is put on. */
export const HOLE = 'hole';

interface Placed {
  /** Centre of the element, in a field 100 high. */
  x: number;
  y: number;
  /** Side of the box of a drawing, or height of a capital for a text. */
  size: number;
  /** Degrees, clockwise. */
  turn?: number;
  mirror?: boolean;
  /** Kept in the list and not drawn. */
  hidden?: boolean;
  /** `#rrggbb`, or `HOLE`. */
  colours: string[];
  /** A line drawn all around, `width` in the measures of the field. With `HOLE` it keeps two elements apart. */
  outline?: { width: number; colour: string };
}

export interface DrawingElement extends Placed {
  kind: 'symbol' | 'shape' | 'ornament';
  /** `subject.style` for a symbol, the name of the drawing for the others. */
  id: string;
  /** Height over width, where the drawing is stretched. */
  stretch?: number;
}

export interface TextElement extends Placed {
  kind: 'text';
  text: string;
  face: string;
  /** Added between letters, in hundredths of their height. */
  spacing?: number;
  /** Radius of the circle the text lies on; negative to hang from it. Absent when straight. */
  arc?: number;
  /** How much lower every other letter is, in hundredths of their height; for monograms. Not on an arc. */
  drop?: number;
  /** Letters go over and under one another. */
  laced?: boolean;
}

export type Element = DrawingElement | TextElement;

export interface LayeredLogo {
  /** Which family it was composed in; the editor offers its drawings first. */
  style: string;
  /** Width of the field, whose height is 100: 100 for a square logo, up to 260 for a name in one line. */
  width: number;
  elements: Element[];
}
