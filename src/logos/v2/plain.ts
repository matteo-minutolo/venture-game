/** The pictograms and shapes of the first catalogue, as drawings of the layered model: for the subjects no style has yet. */
import { SHAPES as OLD_SHAPES } from '../shapes';
import { SYMBOLS as OLD_SYMBOLS } from '../symbols';
import type { Drawing, Part } from './pen';

export const PLAIN_STYLE = 'semplice';

const entries = <T,>(from: Record<string, T>, make: (value: T) => Drawing | null): Record<string, Drawing> => Object.fromEntries(
  Object.entries(from).flatMap(([id, value]) => { const made = make(value); return made === null ? [] : [[`${id}.${PLAIN_STYLE}`, made]]; }),
);

/** Colours: first tone, second tone. */
export const PLAIN_SYMBOLS = entries(OLD_SYMBOLS, (layers) => layers.map((layer): Part => ({
  d: layer.d, c: layer.soft === true ? 1 : 0,
  ...(layer.line === undefined ? { evenOdd: true } : { line: layer.line }), ...(layer.square === true ? { square: true } : {}),
})));

/** Colours: ground, second tone or trim. */
export const PLAIN_SHAPES = entries(OLD_SHAPES, (shape) => (shape.d === null ? null : [
  { d: shape.d, c: 0, evenOdd: true },
  ...(shape.tone === undefined ? [] : [{ d: shape.tone, c: 1 }]),
  ...(shape.trim === undefined ? [] : [{ d: shape.trim, c: 1, line: 2, fine: true }]),
]));
