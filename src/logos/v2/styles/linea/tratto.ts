/** The one stroke of this style, and how it is shared between the colours of a drawing. */
import { curve, polar, stroke, times, type Drawing } from '../../pen';

export const WIDTH = 3;

/**
 * One line through all the points. Each run is a part with a colour of its own and starts where the one before ends,
 * so with a single colour nothing shows where they meet. A run that begins with `2:` takes the third colour; the others
 * take one each, in their order.
 */
export function tratto(...runs: string[]): Drawing {
  const read = runs.map((run, i) => (/^\d:/.test(run) ? { colour: Number(run[0]), points: run.slice(2) } : { colour: i, points: run }));
  const pieces = curve(read.map((r) => r.points).join(' ')).slice(1).split('C');
  let from = pieces[0]!;
  let next = 1;
  return read.map(({ colour, points }, i) => {
    const count = points.trim().split(/\s+/).length - (i === 0 ? 1 : 0);
    const mine = pieces.slice(next, next + count);
    const d = `M${from}${mine.map((p) => `C${p}`).join('')}`;
    from = mine.at(-1)!.trim().split(/\s+/).slice(-2).join(' ');
    next += count;
    return stroke(colour, WIDTH, d);
  });
}

/** Points along a circle, for wheels and the like: from one angle, for so many degrees. */
export function giro(cx: number, cy: number, r: number, from: number, degrees: number): string {
  const steps = Math.ceil(Math.abs(degrees) / 30);
  return times(steps + 1, (i) => polar(cx, cy, r, from + (degrees * i) / steps).map((v) => v.toFixed(1)).join(',')).join(' ');
}

/** Points along an ellipse tilted by `tilt` degrees. */
export function anello(cx: number, cy: number, rx: number, ry: number, tilt: number, from: number, degrees: number): string {
  const steps = Math.ceil(Math.abs(degrees) / 22);
  const [c, s] = [Math.cos((tilt * Math.PI) / 180), Math.sin((tilt * Math.PI) / 180)];
  return times(steps + 1, (i) => {
    const a = ((from + (degrees * i) / steps) * Math.PI) / 180;
    const [x, y] = [rx * Math.cos(a), ry * Math.sin(a)];
    return `${(cx + x * c - y * s).toFixed(1)},${(cy + x * s + y * c).toFixed(1)}`;
  }).join(' ');
}
