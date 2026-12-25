/** Richer solids for this style: plates standing any way, rods, balls and bent tubes, each lit by the way it looks. */
import { fill, oval, place, polygon, shade, stroke, times, type Drawing, type Part, type Point } from '../../pen';
import { face, see, type Solid } from './solids';

export type Eye = (s: Solid) => Point;
export interface Subject { name: string; parts: string[]; inks: string[]; drawing: () => Drawing }

const lit = ([x, y, z]: Solid): number => { const long = Math.hypot(x, y, z) || 1; return (z * 0.1 - y * 0.13 - x * 0.34) / long; };
const seen = ([x, y, z]: Solid) => x + y + z > 1e-6;
const deep = (a: Solid, b: Solid) => a[0] + a[1] + a[2] + b[0] + b[1] + b[2];
const AXES = { x: (u: number, v: number, w: number): Solid => [w, u, v], y: (u: number, v: number, w: number): Solid => [u, w, v], z: (u: number, v: number, w: number): Solid => [u, v, w] };
export type Axis = keyof typeof AXES;

const area = (p: readonly Point[]) => p.reduce((sum, [x, y], i) => { const [q, r] = p[(i + 1) % p.length]!; return sum + x * r - q * y; }, 0);
/** An outline made solid along an axis: lying for `z`, standing and looking left for `y` (points are x, z), right for `x` (points are y, z). */
export function plate(to: Eye, c: number, axis: Axis, outline: readonly Point[], from: number, thick: number, holes: readonly (readonly Point[])[] = [], front = c, by?: number): Part[] {
  const put = AXES[axis];
  const walls = (points: readonly Point[], inner: boolean): Part[] => {
    const turn = (area(points) > 0 ? 1 : -1) * (inner ? -1 : 1);
    return points.map((a, i) => ({ a, b: points[(i + 1) % points.length]! }))
      .filter(({ a, b }) => Math.hypot(b[0] - a[0], b[1] - a[1]) > 1e-6)
      .map(({ a, b }) => ({ a, b, n: put((b[1] - a[1]) * turn, (a[0] - b[0]) * turn, 0) })).filter(({ n }) => seen(n))
      .sort((p, q) => deep(put(...p.a, 0), put(...p.b, 0)) - deep(put(...q.a, 0), put(...q.b, 0)))
      .map(({ a, b, n }) => face(to, c, lit(n), put(...a, from), put(...b, from), put(...b, from + thick), put(...a, from + thick)));
  };
  const cap = [outline, ...holes].map((run) => polygon(run.map(([u, v]) => to(put(u, v, from + thick))))).join('');
  return [...holes.flatMap((h) => walls(h, true)), ...walls(outline, false), { ...fill(front, cap), evenOdd: true, swell: 0.22, shade: by ?? lit(put(0, 0, 1)) }];
}

const minus = (a: Solid, b: Solid): Solid => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Solid, b: Solid): Solid => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Solid): Solid => { const long = Math.hypot(...a) || 1; return [a[0] / long, a[1] / long, a[2] / long]; };
const along = (p: Solid, ...steps: (readonly [Solid, number])[]): Solid => steps.reduce<Solid>((q, [d, k]) => [q[0] + d[0] * k, q[1] + d[1] * k, q[2] + d[2] * k], p);

/** The circle around `p` across the way `d`, as points. */
export function hoop(p: Solid, d: Solid, r: number, count = 24, from = 0, sweep = 360): Solid[] {
  const w = unit(d);
  const u = unit(cross(w, Math.abs(w[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1]));
  const v = cross(w, u);
  return times(sweep === 360 ? count : count + 1, (i) => { const a = ((from + (sweep * i) / count) * Math.PI) / 180; return along(p, [u, r * Math.cos(a)], [v, r * Math.sin(a)]); });
}
/** A round bar, or a cone, between two points; the end that is seen can have a colour of its own. */
export function rod(to: Eye, c: number, a: Solid, b: Solid, r0: number, r1 = r0, end = c, count = 24): Part[] {
  const d = minus(b, a);
  const long = Math.hypot(...d);
  const [p, q, axis, flat] = [hoop(a, d, r0, count), hoop(b, d, r1, count), unit(d), hoop([0, 0, 0], d, 1, count * 2)];
  const sides = times(count, (i) => {
    const out = flat[i * 2 + 1]!;
    const n = along([0, 0, 0], [out, long], [axis, r0 - r1]);
    return seen(n) ? [face(to, c, lit(n), p[i]!, p[(i + 1) % count]!, q[(i + 1) % count]!, q[i]!)] : [];
  }).flat();
  const front = axis[0] + axis[1] + axis[2] > 0;
  const [ends, r, way] = front ? [q, r1, axis] : [p, r0, minus([0, 0, 0], axis)];
  return r > 0.05 ? [...sides, face(to, end, lit(way as Solid), ...(ends as Solid[]))] : sides;
}
/** Bodies turned on a lathe standing at x, y: rings of [height, radius, colour?] from the bottom up. */
export const lathe = (to: Eye, c: number, x: number, y: number, rings: readonly (readonly [number, number, number?])[], count = 24): Part[] =>
  rings.slice(1).flatMap(([z, r, k], i) => rod(to, k ?? c, [x, y, rings[i]![0]], [x, y, z], rings[i]![1], r, k ?? c, count));

/** A flat circle on the picture, not on the ground. */
export const dot = (c: number, by: number, [x, y]: Point, r: number, ry = r): Part => ({ ...shade(by, fill(c, oval(x, y, r, ry))) });
export const ROUND = 1.2247;
/** Lit from above on the left, in three flat tones. */
export function ball(to: Eye, c: number, p: Solid, r: number): Part[] {
  const [[x, y], R] = [to(p), r * ROUND];
  return [dot(c, -0.26, [x, y], R), dot(c, -0.06, [x - R * 0.1, y - R * 0.12], R * 0.84), dot(c, 0.16, [x - R * 0.24, y - R * 0.32], R * 0.5)];
}
/** A point on a ball, by degrees; null when it is on the far side. */
export const onBall = (p: Solid, r: number, east: number, north: number): Solid | null => {
  const [e, n] = [(east * Math.PI) / 180, (north * Math.PI) / 180];
  const d: Solid = [Math.cos(n) * Math.cos(e), Math.cos(n) * Math.sin(e), Math.sin(n)];
  return seen(d) ? along(p, [d, r]) : null;
};
/** A bent tube through points, with a light along its upper side. */
export function tube(to: Eye, c: number, points: readonly Solid[], r: number, closed = false): Part[] {
  const list = points.map(to);
  const w = r * 2 * ROUND;
  const d = (dx: number, dy: number) => list.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${(x + dx).toFixed(1)} ${(y + dy).toFixed(1)}`).join('') + (closed ? 'Z' : '');
  return [shade(-0.24, stroke(c, w, d(0, 0))), shade(0.04, stroke(c, w * 0.5, d(-w * 0.1, -w * 0.16)))];
}
/** A line drawn on a surface or a thin wire. */
export const wire = (to: Eye, c: number, by: number, w: number, ...points: Solid[]): Part => shade(by, stroke(c, w, points.map(to).map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join('')));
/** Smooth points through a few, for tubes and outlines. */
export function bend(points: readonly Solid[], closed = false, steps = 7): Solid[] {
  const count = points.length;
  const get = (i: number) => (closed ? points[(i + count) % count]! : points[Math.max(0, Math.min(count - 1, i))]!);
  const out = times(closed ? count : count - 1, (i) => times(steps, (k): Solid => {
    const [a, b, c, d, t] = [get(i - 1), get(i), get(i + 1), get(i + 2), k / steps];
    return [0, 1, 2].map((j) => 0.5 * (2 * b[j]! + (c[j]! - a[j]!) * t + (2 * a[j]! - 5 * b[j]! + 4 * c[j]! - d[j]!) * t * t + (3 * b[j]! - a[j]! - 3 * c[j]! + d[j]!) * t * t * t)) as unknown as Solid;
  })).flat();
  return closed ? out : [...out, points[count - 1]!];
}
export const smooth = (points: readonly Point[], steps = 5): Point[] => bend(points.map(([x, y]): Solid => [x, y, 0]), true, steps).map(([x, y]) => [x, y]);
export const sweep = (cx: number, cy: number, r: number, from: number, to: number, count = 16, ry = r): Point[] => times(count + 1, (i) => { const a = ((from + ((to - from) * i) / count) * Math.PI) / 180; return [cx + r * Math.cos(a), cy + ry * Math.sin(a)]; });
export const rect = (x: number, y: number, w: number, h: number, r = 0): Point[] => (r === 0 ? [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]
  : [...sweep(x + w - r, y + r, r, -90, 0, 5), ...sweep(x + w - r, y + h - r, r, 0, 90, 5), ...sweep(x + r, y + h - r, r, 90, 180, 5), ...sweep(x + r, y + r, r, 180, 270, 5)]);
export const shift = (points: readonly Point[], x: number, y: number, by = 1): Point[] => points.map(([a, b]) => [a * by + x, b * by + y]);
/** Flat figures on a wall that looks left (x, z) or right (y, z), or on the ground (x, y). */
export const paint = (to: Eye, c: number, axis: Axis, at: number, by: number, ...runs: (readonly Point[])[]): Part => ({ ...shade(by, fill(c, ...runs.map((run) => polygon(run.map(([u, v]) => to(AXES[axis](u, v, at)))))) ), evenOdd: true });

const Z = see(50);
/** The eye all the drawings of this folder start from. */
export const eye: Eye = Z;
/** Another eye, for a piece that leans by some degrees around a point: `z` turns on the ground, `y` in the wall that looks left, `x` in the one that looks right. */
export const tilted = (axis: Axis, degrees: number, at: Solid = [0, 0, 0], to: Eye = Z): Eye => {
  const t = (degrees * Math.PI) / 180;
  const [i, j] = ({ x: [1, 2], y: [0, 2], z: [0, 1] } as const)[axis];
  return (s) => { const p = [...s] as [number, number, number]; const [u, v] = [s[i] - at[i], s[j] - at[j]]; p[i] = at[i] + u * Math.cos(t) - v * Math.sin(t); p[j] = at[j] + u * Math.sin(t) + v * Math.cos(t); return to(p); };
};

/** Brought to the middle of the box and made to fill it, thickness of the lines included. */
export function snugly(drawing: Drawing): Drawing {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const q of drawing) for (const v of (q.inside ?? q.d).matchAll(/(-?[\d.]+) (-?[\d.]+)/g)) {
    const [x, y, w] = [Number(v[1]), Number(v[2]), (q.line ?? 0) / 2];
    [x0, y0, x1, y1] = [Math.min(x0, x - w), Math.min(y0, y - w), Math.max(x1, x + w), Math.max(y1, y + w)];
  }
  const by = Math.min(100 / (x1 - x0), 104 / (y1 - y0));
  const put = (d: string) => place(d, 50 - ((x0 + x1) / 2) * by, 50 - ((y0 + y1) / 2) * by, by);
  return drawing.map((q) => ({ ...q, d: put(q.d), ...(q.line === undefined ? {} : { line: q.line * by }), ...(q.inside === undefined ? {} : { inside: put(q.inside) }) }));
}
export const made = (name: string, parts: string, inks: string, drawing: () => Drawing): Subject => ({ name, parts: parts.split('|'), inks: inks.split(' ').map((c) => `#${c}`), drawing: () => snugly(drawing()) });
/** Figures rolled around an upright cylinder: points are degrees to the right of what looks at you, and heights. */
export const rolled = (to: Eye, c: number, by: number, x: number, y: number, r: number, ...runs: (readonly Point[])[]): Part => ({ ...shade(by, fill(c, ...runs.map((run) => polygon(run.map(([u, z]) => { const a = ((45 - u) * Math.PI) / 180; return to([x + r * Math.cos(a), y + r * Math.sin(a), z]); }))))), evenOdd: true });
export const turnedBy = (points: readonly Point[], degrees: number, x = 0, y = 0): Point[] => { const t = (degrees * Math.PI) / 180; return points.map(([u, v]) => [x + u * Math.cos(t) - v * Math.sin(t), y + u * Math.sin(t) + v * Math.cos(t)]); };
