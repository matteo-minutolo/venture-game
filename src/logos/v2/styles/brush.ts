/** Strokes and leaves that several styles draw with, each in its own way. */
import { blob, curve, flatten, place, type Point } from '../pen';

const word = (p: Point, corner = false) => `${p[0].toFixed(2)},${p[1].toFixed(2)}${corner ? '!' : ''}`;

/** A line that changes width as it runs: `widths` are spread evenly from its start to its end. */
export function taper(points: string, widths: readonly number[], ease = 0.36): string {
  const run = flatten(curve(points, ease), 3)[0]!;
  const last = run.length - 1;
  const left: string[] = [];
  const right: string[] = [];
  run.forEach((p, i) => {
    const [a, b] = [run[Math.max(0, i - 1)]!, run[Math.min(last, i + 1)]!];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [nx, ny] = [-(b[1] - a[1]) / long, (b[0] - a[0]) / long];
    const seat = (i / last) * (widths.length - 1);
    const k = Math.min(widths.length - 2, Math.floor(seat));
    const half = (widths[k]! + (widths[k + 1]! - widths[k]!) * (seat - k)) / 2;
    const end = i === 0 || i === last;
    left.push(word([p[0] + nx * half, p[1] + ny * half], end));
    right.push(word([p[0] - nx * half, p[1] - ny * half], end));
  });
  return blob([...left, ...right.reverse()].join(' '), 0.34);
}

/** A leaf that grows from a point, and its lower half. */
export const leaf = (x: number, y: number, long: number, turn: number, wide = 0.26) =>
  place(blob(`0,0! ${long * 0.42},${-long * wide} ${long},0! ${long * 0.42},${long * wide}`), x, y, 1, turn);
export const underLeaf = (x: number, y: number, long: number, turn: number, wide = 0.26, mirror = false) =>
  place(blob(`0,0! ${long},0! ${long * 0.42},${(mirror ? -1 : 1) * long * wide}`), x, y, 1, turn);
