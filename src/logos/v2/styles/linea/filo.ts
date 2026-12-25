/** The line of this style drawn from few points: it runs through each one along the fairest curve, as a hand would. */
import { at, fine, stroke, type Drawing, type Point } from '../../pen';
import { WIDTH } from './tratto';

/** A point, and the ways the line comes and goes there, clockwise from the right, where they are told. */
interface Knot { p: Point; corner: boolean; come?: number; go?: number }

const RAD = Math.PI / 180;
const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Reads "x,y", "x,y!" for a corner, "x,y>90" for a point gone through in that direction, "x,y>90/0" for a corner between two. */
function read(points: string): Knot[] {
  return points.trim().split(/\s+/).map((word) => {
    const [place, way] = word.split('>') as [string, string | undefined];
    const [x, y] = place.replace('!', '').split(',').map(Number);
    if (way === undefined) return { p: [x!, y!] as const, corner: place.endsWith('!') };
    const [come, go] = way.split('/').map((a) => (a === '' ? undefined : Number(a) * RAD));
    return { p: [x!, y!] as const, corner: way.includes('/'), come, go: way.includes('/') ? go : come };
  });
}

/** How far the handles of a curve reach, given how much it turns at its two ends (J. D. Hobby, 1986). */
function reach(a: number, b: number): number {
  const top = 2 + Math.SQRT2 * (Math.sin(a) - Math.sin(b) / 16) * (Math.sin(b) - Math.sin(a) / 16) * (Math.cos(a) - Math.cos(b));
  return Math.min(1.4, top / (3 * (1 + 0.5 * (Math.sqrt(5) - 1) * Math.cos(a) + 0.5 * (3 - Math.sqrt(5)) * Math.cos(b))));
}

/** The pieces between two knots where the line is broken or told where to go; its bend is even everywhere else. */
function smooth(knots: Knot[]): string[] {
  const last = knots.length - 1;
  const chords = knots.slice(1).map(({ p }, i) => [p[0] - knots[i]!.p[0], p[1] - knots[i]!.p[1]] as const);
  const long = chords.map(([x, y]) => Math.max(1e-6, Math.hypot(x, y)));
  const angle = chords.map(([x, y]) => Math.atan2(y, x));
  const bend = knots.map((_, i) => (i === 0 || i === last ? 0 : turn(angle[i]! - angle[i - 1]!)));
  const ends = [knots[0]!.go, knots[last]!.come] as const;
  if (last === 1 && ends[0] === undefined && ends[1] === undefined) return [`C${at(...knots[0]!.p)} ${at(...knots[1]!.p)} ${at(...knots[1]!.p)}`];
  // One equation a knot, each about its neighbours only: solved going up and then down.
  const [up, right]: [number[], number[]] = [[], []];
  for (let i = 0; i <= last; i++) {
    let [before, here, after, sum] = [0, 1, 0, 0];
    if (i === 0) { if (ends[0] === undefined) [after, sum] = [1, -bend[1]!]; else sum = turn(ends[0] - angle[0]!); }
    else if (i === last) { if (ends[1] === undefined) before = 1; else sum = turn(ends[1] - angle[last - 1]!); }
    else {
      const [a, b] = [1 / long[i - 1]!, 1 / long[i]!];
      [before, here, after, sum] = [a, 2 * (a + b), b, -2 * a * bend[i]! - b * bend[i + 1]!];
    }
    const under = here - before * (up[i - 1] ?? 0);
    up.push(after / under);
    right.push((sum - before * (right[i - 1] ?? 0)) / under);
  }
  const out: number[] = [];
  for (let i = last; i >= 0; i--) out[i] = right[i]! - up[i]! * (out[i + 1] ?? 0);
  return chords.map((_, i) => {
    const [a, b] = [out[i]!, -bend[i + 1]! - out[i + 1]!];
    const [[x0, y0], [x1, y1]] = [knots[i]!.p, knots[i + 1]!.p];
    const [s, t] = [reach(a, b) * long[i]!, reach(b, a) * long[i]!];
    const [go, come] = [angle[i]! + a, angle[i]! - b];
    return `C${at(x0 + s * Math.cos(go), y0 + s * Math.sin(go))} ${at(x1 - t * Math.cos(come), y1 - t * Math.sin(come))} ${at(x1, y1)}`;
  });
}

/**
 * One line through all the points, as `tratto`: each run has a colour of its own and starts where the one before ends.
 * `2:` gives a run the third colour, `2-` too and leaves it out where the logo is small.
 */
export function filo(...runs: string[]): Drawing {
  const said = runs.map((run, i) => {
    const mark = /^(\d)([:-])/.exec(run);
    return { colour: mark === null ? i : Number(mark[1]), small: mark?.[2] !== '-', knots: read(mark === null ? run : run.slice(2)) };
  });
  const all = said.flatMap((r) => r.knots);
  const pieces: string[] = [];
  let from = 0;
  for (let i = 1; i < all.length; i++) {
    if (i < all.length - 1 && !all[i]!.corner && all[i]!.come === undefined) continue;
    pieces.push(...smooth(all.slice(from, i + 1)));
    from = i;
  }
  let next = 0;
  return said.map(({ colour, small, knots }, i) => {
    const count = knots.length - (i === 0 ? 1 : 0);
    const part = stroke(colour, WIDTH, `M${at(...all[next]!.p)}${pieces.slice(next, next + count).join('')}`);
    next += count;
    return small ? part : fine(part);
  });
}

const knot = (x: number, y: number, way: number) => `${x.toFixed(1)},${y.toFixed(1)}>${way.toFixed(1)}`;

/** Around a circle: from one angle, for so many degrees, clockwise above zero. */
export function tondo(cx: number, cy: number, r: number, from: number, degrees: number): string {
  const steps = Math.ceil(Math.abs(degrees) / 90);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = from + (degrees * i) / steps;
    return knot(cx + r * Math.cos(a * RAD), cy + r * Math.sin(a * RAD), a + 90 * Math.sign(degrees));
  }).join(' ');
}

/** Around an ellipse tilted by `tilt` degrees. */
export function ovale(cx: number, cy: number, rx: number, ry: number, tilt: number, from: number, degrees: number): string {
  const steps = Math.max(1, Math.ceil(Math.abs(degrees) / 45));
  const [c, s] = [Math.cos(tilt * RAD), Math.sin(tilt * RAD)];
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = (from + (degrees * i) / steps) * RAD;
    const [x, y] = [rx * Math.cos(a), ry * Math.sin(a)];
    const [vx, vy] = [-rx * Math.sin(a) * Math.sign(degrees), ry * Math.cos(a) * Math.sign(degrees)];
    return knot(cx + x * c - y * s, cy + x * s + y * c, Math.atan2(vx * s + vy * c, vx * c - vy * s) / RAD);
  }).join(' ');
}

/**
 * A thread pulled tight around pins: each pin is centre, radius (below zero to pass it anticlockwise) and how many
 * whole turns more it is wound. The first and last pin only say, with radius 0, where the thread starts and ends.
 */
export function spago(...pins: [x: number, y: number, r: number, turns?: number][]): string {
  const ways = pins.slice(1).map(([x, y, r], i) => {
    const [px, py, pr] = pins[i]!;
    return Math.atan2(y - py, x - px) + Math.asin(Math.max(-1, Math.min(1, (pr - r) / Math.hypot(x - px, y - py))));
  });
  return pins.map(([x, y, r, turns = 0], i) => {
    if (r === 0) return knot(x, y, (ways[i] ?? ways[i - 1]!) / RAD);
    const side = Math.sign(r);
    const start = (ways[i - 1] ?? ways[i]!) / RAD - 90 * side;
    const end = (ways[i] ?? ways[i - 1]!) / RAD - 90 * side;
    const around = ((((end - start) * side) % 360) + 360) % 360;
    return tondo(x, y, Math.abs(r), start, side * (around + turns * 360));
  }).join(' ');
}

/** A spiral, from one radius to another. */
export function chiocciola(cx: number, cy: number, from: number, to: number, start: number, degrees: number): string {
  const steps = Math.max(1, Math.ceil(Math.abs(degrees) / 60));
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = (start + (degrees * i) / steps) * RAD;
    const r = from + ((to - from) * i) / steps;
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
}

/** One run of points shared out: a new run begins after each of these many points. */
export function taglia(points: string, ...after: number[]): string[] {
  const words = points.trim().split(/\s+/);
  return [0, ...after].map((from, i) => words.slice(from, after[i]).join(' '));
}

/** The same run turned around a point. */
export function gira(points: string, degrees: number, cx = 50, cy = 50): string {
  const [c, s] = [Math.cos(degrees * RAD), Math.sin(degrees * RAD)];
  return points.trim().split(/\s+/).map((word) => {
    const [place, way] = word.split('>') as [string, string | undefined];
    const [x, y] = place.replace('!', '').split(',').map(Number) as [number, number];
    const ways = way === undefined ? '' : `>${way.split('/').map((a) => (a === '' ? '' : String(Number(a) + degrees))).join('/')}`;
    return `${(cx + (x - cx) * c - (y - cy) * s).toFixed(1)},${(cy + (x - cx) * s + (y - cy) * c).toFixed(1)}${place.endsWith('!') ? '!' : ''}${ways}`;
  }).join(' ');
}

/** The same run walked back on the other side of the middle, so that the two halves match. */
export function ritorno(points: string): string {
  return points.trim().split(/\s+/).reverse().map((word) => {
    const [place, way] = word.split('>') as [string, string | undefined];
    const [x, y] = place.replace('!', '').split(',').map(Number) as [number, number];
    const ways = way === undefined ? '' : `>${way.split('/').reverse().map((a) => (a === '' ? '' : String(-Number(a)))).join('/')}`;
    return `${(100 - x).toFixed(1)},${y}${place.endsWith('!') ? '!' : ''}${ways}`;
  }).join(' ');
}
