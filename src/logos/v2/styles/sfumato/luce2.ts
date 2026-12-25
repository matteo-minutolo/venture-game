/** More surfaces for this style: plates with round corners, and the gleam on something round. */
import { at, fill, oval, place, type Part } from '../../pen';

export { DISC, dim, fade, turned } from './luce';

/** A plate with round corners. */
export function tondino(x: number, y: number, w: number, h: number, r: number): string {
  const k = r * 0.4477;
  const [x1, y1] = [x + w, y + h];
  return `M${at(x + r, y)}L${at(x1 - r, y)}C${at(x1 - k, y)} ${at(x1, y + k)} ${at(x1, y + r)}L${at(x1, y1 - r)}C${at(x1, y1 - k)} ${at(x1 - k, y1)} ${at(x1 - r, y1)}`
    + `L${at(x + r, y1)}C${at(x + k, y1)} ${at(x, y1 - k)} ${at(x, y1 - r)}L${at(x, y + r)}C${at(x, y + k)} ${at(x + k, y)} ${at(x + r, y)}Z`;
}
/** A gleam, leaning as the light that comes from the upper left. */
export const velo = (x: number, y: number, r: number, long = r * 1.7, opacity = 0.55): Part => ({ ...fill(3, place(oval(0, 0, r, long), x, y, 1, 32)), opacity });
