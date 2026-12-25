/** Lines, rays and halves that every drawing of this style is ruled with. */
import { at, mirrored, place, polar, polygon, stroke, times, type Part, type Point } from '../../pen';

export const line = (width: number, ...d: string[]): Part => ({ ...stroke(0, width, ...d), square: true });
export const ray = (cx: number, cy: number, r0: number, r1: number, a: number) => `M${at(...polar(cx, cy, r0, a))}L${at(...polar(cx, cy, r1, a))}`;
export const wedge = (cx: number, cy: number, r0: number, r1: number, a: number, w: number) => polygon([polar(cx, cy, r0, a - w / 2), polar(cx, cy, r1, a - w / 2), polar(cx, cy, r1, a + w / 2), polar(cx, cy, r0, a + w / 2)] as Point[]);

export const half = (d: string) => d + mirrored(d);

const steps = (a0: number, a1: number) => Math.max(2, Math.ceil(Math.abs(a1 - a0) / 6));
/** The points of an arc. */
export const bow = (cx: number, cy: number, r: number, a0: number, a1: number): Point[] => { const n = steps(a0, a1); return times(n + 1, (i) => polar(cx, cy, r, a0 + ((a1 - a0) * i) / n)); };
/** A piece of a ring, or of a disc when the first radius is 0. */
export const band = (cx: number, cy: number, r0: number, r1: number, a0: number, a1: number) => polygon([...(r0 === 0 ? [[cx, cy] as Point] : bow(cx, cy, r0, a0, a1)), ...bow(cx, cy, r1, a1, a0)]);
/** A pointed leaf from one point to another, `w` wide. */
export function leaf(x0: number, y0: number, x1: number, y1: number, w: number): string {
  const long = Math.hypot(x1 - x0, y1 - y0);
  const [nx, ny, mx, my] = [(-(y1 - y0) / long) * w, ((x1 - x0) / long) * w, (x0 + x1) / 2, (y0 + y1) / 2];
  return `M${at(x0, y0)}Q${at(mx + nx, my + ny)} ${at(x1, y1)}Q${at(mx - nx, my - ny)} ${at(x0, y0)}Z`;
}
/** The same outline made smaller around a point. */
export const within = (d: string, x: number, y: number, by: number) => place(d, x - x * by, y - y * by, by);
export const clip = (inside: string, part: Part): Part => ({ ...part, inside });
/** The two lines everything stands on. */
export const ground = (y: number, w: number): Part[] => [{ ...fillBox(50 - w / 2, y, w, 2.5), c: 0 }, { ...fillBox(50 - w * 0.36, y + 5, w * 0.72, 1.7), c: 1, fine: true }];
const fillBox = (x: number, y: number, w: number, h: number): Part => ({ d: polygon([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]), c: 0 });
/** Thin rays that fade out of the small sizes. */
export const glory = (cx: number, cy: number, r0: number, r1: number, ...angles: number[]): Part[] => angles.map((a, i) => ({ ...line(1.5, ray(cx, cy, r0, Math.min(i, angles.length - 1 - i) % 2 === 0 ? r1 : r1 - (r1 - r0) * 0.35, a)), fine: true }));
