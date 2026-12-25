/** How surfaces fade in this style. */
import { circle } from '../../../geometry';
import { fill, place, type Part, type Point } from '../../pen';

export const fade = (c: number, to: number, from: Point, at: Point, d: string, more: Partial<Part> = {}): Part => ({ ...fill(c, d), fade: { to, from, at }, ...more });
export const DISC = circle(50, 50, 49);
/** One surface that only gets darker, so that two far colours do not mix into a grey. */
export const dim = (c: number, from: Point, at: Point, d: string, by = -0.3, more: Partial<Part> = {}): Part => ({ ...fill(c, d), fade: { to: c, from, at, shade: by }, ...more });
/** One surface turned around the middle, its light turning with it. */
export function turned(part: Part, degrees: number, cx = 50, cy = 50): Part {
  const a = (degrees * Math.PI) / 180;
  const to = ([x, y]: Point): Point => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)];
  return { ...part, d: place(place(part.d, -cx, -cy), cx, cy, 1, degrees), ...(part.fade === undefined ? {} : { fade: { ...part.fade, from: to(part.fade.from), at: to(part.fade.at) } }) };
}
