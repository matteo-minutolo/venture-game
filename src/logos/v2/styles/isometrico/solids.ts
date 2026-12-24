/** Solids seen from a corner, without perspective, and the light on them. */
import { fill, polygon, shade, times, type Part, type Point } from '../../pen';

export type Solid = readonly [number, number, number];
/** x goes down to the right, y down to the left, z up; one unit is one hundredth of the box. */
export const see = (cy: number) => ([x, y, z]: Solid): Point => [50 + (x - y) * 0.866, cy + (x + y) * 0.5 - z];
export const RIGHT = -0.34;
export const LEFT = -0.14;

export const face = (to: (s: Solid) => Point, c: number, by: number, ...corners: Solid[]): Part => ({ ...shade(by, fill(c, polygon(corners.map(to)))), swell: 0.22 });
/** A block from its lowest corner at the back. */
export function block(to: (s: Solid) => Point, c: number, [x, y, z]: Solid, [w, l, h]: Solid, top = c): Part[] {
  const [X, Y, Z] = [x + w, y + l, z + h];
  return [
    face(to, c, LEFT, [x, Y, z], [X, Y, z], [X, Y, Z], [x, Y, Z]),
    face(to, c, RIGHT, [X, y, z], [X, Y, z], [X, Y, Z], [X, y, Z]),
    face(to, top, 0.08, [x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z]),
  ];
}

/** A flat outline raised from the ground. */
export function raised(to: (s: Solid) => Point, c: number, outline: Point[], z: number, h: number, hole: Point[] = []): Part[] {
  const walls = (points: Point[], inner: boolean): Part[] => points.map(([x0, y0], i) => ({ a: [x0, y0] as Point, b: points[(i + 1) % points.length]! }))
    .filter(({ a, b }) => { const out = (b[1] - a[1]) - (b[0] - a[0]); return inner ? out < 0 : out > 0; })
    .sort((p, q) => (p.a[0] + p.a[1] + p.b[0] + p.b[1]) - (q.a[0] + q.a[1] + q.b[0] + q.b[1]))
    .map(({ a, b }) => {
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const toRight = Math.abs(b[1] - a[1]) / long;
      return face(to, c, LEFT + (RIGHT - LEFT) * toRight, [...a, z], [...b, z], [...b, z + h], [...a, z + h]);
    });
  const top = polygon(outline.map(([x, y]) => to([x, y, z + h]))) + (hole.length > 0 ? polygon(hole.slice().reverse().map(([x, y]) => to([x, y, z + h]))) : '');
  return [...walls(outline, false), ...(hole.length > 0 ? walls(hole, true) : []), shade(0.08, fill(c, top))];
}
export const round = (cx: number, cy: number, r: number, count: number): Point[] => times(count, (i) => { const a = (i / count) * 2 * Math.PI; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
export const cog = (cx: number, cy: number, r: number, teeth: number, deep: number): Point[] => times(teeth, (i): Point[] => {
  const step = (2 * Math.PI) / teeth;
  return ([[-0.32, r - deep], [-0.2, r], [0.2, r], [0.32, r - deep]] as const).map(([k, q]) => { const a = (i + k) * step; return [cx + q * Math.cos(a), cy + q * Math.sin(a)]; });
}).flat();

type Eye = (s: Solid) => Point;
/** Any flat face, lit by the way it looks: up, to the left or to the right. Corners in either order. */
export function facet(to: Eye, c: number, a: Solid, b: Solid, d: Solid, ...more: Solid[]): Part {
  const [u, v] = [[b[0] - a[0], b[1] - a[1], b[2] - a[2]], [d[0] - a[0], d[1] - a[1], d[2] - a[2]]] as const;
  const q = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
  const long = Math.hypot(...q) * (q[0]! + q[1]! + q[2]! < 0 ? -1 : 1);
  return face(to, c, (q[2]! * 0.1 + q[1]! * -0.13 + q[0]! * -0.34) / long, a, b, d, ...more);
}
/** A round body whose width changes from one height to the next; only the half that is seen. */
export const turned = (to: Eye, c: number, cx: number, cy: number, z: number, high: number, r0: number, r1: number, count = 14): Part[] => times(count, (i) => {
  const at = (k: number, r: number, h: number): Solid => { const a = ((-52 + (194 * k) / count) * Math.PI) / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a), h]; };
  const mid = ((-52 + (194 * (i + 0.5)) / count) * Math.PI) / 180;
  return face(to, c, -0.2 - 0.16 * Math.cos(mid) + 0.09 * Math.sin(mid), at(i, r0, z), at(i + 1, r0, z), at(i + 1, r1, z + high), at(i, r1, z + high));
});
export const lid = (to: Eye, c: number, cx: number, cy: number, r: number, z: number, by = 0.08): Part => face(to, c, by, ...round(cx, cy, r, 28).map(([x, y]): Solid => [x, y, z]));
/** A disc on a wall that looks to the left, at depth `y`. */
export const disc = (to: Eye, c: number, by: number, cx: number, y: number, cz: number, r: number): Part => face(to, c, by, ...round(cx, cz, r, 24).map(([x, z]): Solid => [x, y, z]));
/** Panes on a wall that looks to the left (`y` fixed) or to the right (`x` fixed). */
export const onLeft = (to: Eye, c: number, by: number, x: number, y: number, z: number, w: number, h: number): Part => face(to, c, by, [x, y, z], [x + w, y, z], [x + w, y, z + h], [x, y, z + h]);
export const onRight = (to: Eye, c: number, by: number, x: number, y: number, z: number, w: number, h: number): Part => face(to, c, by, [x, y, z], [x, y + w, z], [x, y + w, z + h], [x, y, z + h]);
