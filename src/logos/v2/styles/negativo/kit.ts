/** Shared by the second group of subjects. */
import { circle, rect } from '../../../geometry';
import { mirrored, polar, polygon, times, type Part, type Point } from '../../pen';

export const both = (d: string) => [d, mirrored(d)] as const;
export const star = (cx: number, cy: number, out: number, inside: number, points = 5, first = -90) =>
  polygon(times(points * 2, (i) => polar(cx, cy, i % 2 === 0 ? out : inside, first + (i * 180) / points)));
/** A line of ink, or several. */
export const line = (c: number, w: number, ...d: string[]): Part => ({ d: d.join(''), c, line: w });
export const gon = (...at: number[]) => polygon(times(at.length / 2, (i): Point => [at[i * 2]!, at[i * 2 + 1]!]));
export { circle, rect };
