/** Flat inks of a printed label: a colour, its shaded side, and the thin gap that parts one shape from the next. */
import { cutLine, fill, mirrored, place, shade, type Part } from '../../pen';

/** A piece seen only on the shape it lies on. */
export const on = (shape: string, part: Part): Part => ({ ...part, inside: shape });
/** Cream is shaded with ochre, the other inks with themselves. */
export const dusk = (c: number, d: string): Part => (c === 0 ? fill(1, d) : shade(-0.28, fill(c, d)));
/** A shape in one ink with its side in the shade; `gap` clears what lies under its edge. */
export const mass = (c: number, d: string, dark = '', gap = 0): Part[] => [
  ...(gap > 0 ? [cutLine(gap, d)] : []), fill(c, d), ...(dark === '' ? [] : [on(d, dusk(c, dark))]),
];
export const both = (d: string) => d + mirrored(d);
/** A whole drawing resized around the origin, turned and moved; for paths without arcs or level lines. */
export const moved = (parts: readonly Part[], x: number, y: number, s = 1, turn = 0, mirror = false): Part[] => {
  const to = (d: string) => place(d, x, y, s, turn, mirror);
  return parts.map((p) => ({ ...p, d: to(p.d), ...(p.line === undefined ? {} : { line: p.line * s }), ...(p.inside === undefined ? {} : { inside: to(p.inside) }) }));
};
