import { fill, fine, place, polygon, shade, times, type Drawing, type Part, type Point } from '../../pen';
import { SIGNS } from './signs';
import { DEVICES } from './devices';
import { TOOLS } from './tools';
import { WORKS } from './works';
import { TRAVEL } from './travel';
import { PLAY } from './play';
import { block, disc, face, facet, LEFT, lid, onLeft, onRight, raised, RIGHT, round, see, turned, type Solid } from './solids';

/** Brought to the middle of the box and made to fill it, whatever the size it was thought in. */
function snug(drawing: Drawing): Drawing {
  const all = drawing.flatMap((q) => [...q.d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((v) => [Number(v[1]), Number(v[2])] as const));
  const [xs, ys] = [all.map((v) => v[0]), all.map((v) => v[1])];
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const by = Math.min(100 / (x1 - x0), 104 / (y1 - y0));
  return drawing.map((q) => ({ ...q, d: place(q.d, 50 - ((x0 + x1) / 2) * by, 50 - ((y0 + y1) / 2) * by, by) }));
}

/** The drawing is worked out when it is asked for: all of them at once would hold the page. */
export interface Subject { name: string; parts: string[]; inks: string[]; drawing: () => Drawing }

const arc = (r: number, from: number, to: number, count: number): Point[] => times(count + 1, (i) => { const a = ((from + ((to - from) * i) / count) * Math.PI) / 180; return [r * Math.cos(a), r * Math.sin(a)]; });
const moved = (points: Point[], x: number, y: number): Point[] => points.map(([a, b]) => [a + x, b + y]);

// Pizza: the slice in front is lifted out.
const p = see(50);
const topping = (c: number, x: number, y: number, z: number, r: number): Part[] => [...turned(p, c, x, y, z, 2.4, r, r, 8), lid(p, c, x, y, r, z + 2.4)];
const pie = (outer: Point[], inner: Point[], z: number): Part[] => [...raised(p, 1, outer, z, 8), shade(0.1, fill(0, polygon(inner.map(([x, y]) => p([x, y, z + 8])))))];
const PIZZA: Drawing = [
  ...pie([[0, 0], ...arc(40, 72, 378, 48)], [[0, 0], ...arc(33.5, 72, 378, 48)], -8),
  ...([[-20, -16], [4, -23], [-24, 6], [-9, 23], [23, -9], [-6, -4]] as const).flatMap(([x, y]) => topping(2, x, y, 0, 5.4)),
  ...([[-8, -28], [-15, 13], [12, -10]] as const).map(([x, y]) => fine(face(p, 3, 0, [x - 4, y, 0.4], [x, y - 2.4, 0.4], [x + 4, y, 0.4], [x, y + 2.4, 0.4]))),
  ...pie(moved([[0, 0], ...arc(40, 22, 68, 10)], 12, 12), moved([[0, 0], ...arc(33.5, 22, 68, 10)], 12, 12), -8),
  ...topping(2, 33, 29, 0, 5.2), ...topping(2, 27, 38, 0, 4.4).map(fine),
];

const c = see(58);
/** Holes in a cut side that goes from one corner to the other. */
const holes = (a: Point, b: Point, list: readonly (readonly [number, number, number])[]): Part[] => list.map(([k, z, r]) => {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return face(c, 1, -0.22, ...round(k * long, z, r, 22).map(([s, h]): Solid => [a[0] + ((b[0] - a[0]) * s) / long, a[1] + ((b[1] - a[1]) * s) / long, h]));
});
const RIND: Point[] = [[-40, 14], [-39, -4], [-31, -21], [-21, -31], [-4, -39], [14, -40]];
const CHEESE: Drawing = [
  ...block(c, 3, [-42, -42, -16], [84, 84, 6]),
  ...raised(c, 0, [[36, 36], ...RIND], -10, 34),
  face(c, 2, 0.05, ...RIND.map(([x, y]): Solid => [x, y, 24]), ...RIND.slice().reverse().map(([x, y]): Solid => [x * 0.84, y * 0.84, 24])),
  ...holes([-40, 14], [36, 36], [[0.2, 10, 7], [0.5, -1, 4.4], [0.6, 14, 5], [0.84, 4, 6]]), ...holes([36, 36], [14, -40], [[0.25, 13, 5], [0.46, 0, 6.4], [0.76, 11, 7]]),
  ...([[6, 4, 6], [-12, 8, 3.6], [16, 20, 3.4], [2, -16, 3.8]] as const).map(([x, y, r]) => lid(c, 1, x, y, r, 24, -0.12)),
];

const m = see(46);
const HAMMER: Drawing = [
  ...block(m, 1, [-6, -6, -44], [12, 12, 62]), ...block(m, 2, [-7.6, -7.6, -46], [15.2, 15.2, 26]),
  // The claw thins out towards the back.
  facet(m, 0, [-10, 9, 18], [-10, 9, 38], [-42, 9, 26], [-42, 9, 22]), facet(m, 0, [-10, -9, 38], [-10, 9, 38], [-42, 9, 26], [-42, -9, 26]),
  face(m, 0, -0.45, [-42, -2.4, 26], [-42, 2.4, 26], [-16, 1, 35.7], [-16, -1, 35.7]),
  ...block(m, 0, [-10, -9, 18], [26, 18, 20]), ...block(m, 0, [16, -6, 21], [8, 12, 14]), ...block(m, 3, [24, -10, 17], [12, 20, 22]),
];

const w = see(52);
const JAW: Point[] = [[-47, -10], [-27, -10], [-20, 0], [-27, 10], [-47, 10], ...moved(arc(21, 152, 22, 14), -30, 0), [14, 6.6], ...moved(arc(15, 155, -155, 20), 28, 0), [14, -6.6], ...moved(arc(21, -22, -152, 14), -30, 0)];
const WRENCH: Drawing = [
  ...raised(w, 0, JAW.slice().reverse(), -6, 11, round(28, 0, 7.4, 24)),
  ...raised(w, 1, times(6, (i) => { const a = (i * Math.PI) / 3; return [-34 + 10.4 * Math.cos(a), 10.4 * Math.sin(a)] as Point; }), 5, 8, round(-34, 0, 5, 20)),
  face(w, 2, 0, [-6, -3, 5.2], [12, -3, 5.2], [12, 3, 5.2], [-6, 3, 5.2]),
];

const f = see(62);
const stack = (x: number, y: number, high: number): Part[] => [...turned(f, 1, x, y, -4, high * 0.72, 6.4, 5.4), ...turned(f, 2, x, y, -4 + high * 0.72, high * 0.14, 5.4, 5.1), ...turned(f, 1, x, y, -4 + high * 0.86, high * 0.14, 5.1, 4.9), lid(f, 1, x, y, 4.9, high - 4, 0.1), lid(f, 1, x, y, 3.2, high - 4, -0.55)];
const FACTORY: Drawing = [
  ...block(f, 3, [-42, -38, -12], [84, 76, 8]),
  ...stack(-30, -28, 68), ...stack(-10, -28, 58),
  ...block(f, 0, [-36, -18, -4], [72, 46, 22]),
  ...times(3, (i) => { const [x, y, z] = [-36 + i * 24, -18, 18]; return [
    face(f, 1, 0.12, [x, y, z], [x, y + 46, z], [x + 24, y + 46, z + 16], [x + 24, y, z + 16]),
    onRight(f, 2, -0.06, x + 24, y, z, 46, 16), face(f, 0, LEFT, [x, y + 46, z], [x + 24, y + 46, z], [x + 24, y + 46, z + 16]),
  ]; }).flat(),
  ...times(3, (i) => onLeft(f, i === 1 ? 1 : 2, i === 1 ? -0.3 : 0, -30 + i * 24, 28, i === 1 ? -4 : 3, 13, i === 1 ? 17 : 9)),
  ...times(3, (i) => onRight(f, 2, -0.2, 36, -13 + i * 13, 4, 8, 8)),
];

const r = see(56);
/** The same eye on a piece that leans sideways around a joint. */
const leaning = (degrees: number, jx: number, jz: number) => ([x, y, z]: Solid): Point => { const t = (degrees * Math.PI) / 180; const [u, v] = [x - jx, z - jz]; return r([jx + u * Math.cos(t) + v * Math.sin(t), y, jz - u * Math.sin(t) + v * Math.cos(t)]); };
const [nod, wave] = [leaning(-9, 0, 8), leaning(-50, -22, -8)];
/** It strides, greets with one arm and brings a parcel with the other. */
const ROBOT: Drawing = [
  ...block(r, 1, [4, -16, -40], [11, 11, 16]), ...block(r, 1, [3, -18, -44], [13, 20, 7]),
  ...block(r, 1, [-15, 0, -40], [11, 11, 16]), ...block(r, 1, [-16, 0, -44], [13, 20, 7]),
  ...block(wave, 1, [-27, 0, -12], [9, 9, 38]), ...block(wave, 0, [-30, -2, 26], [15, 13, 5]), ...block(wave, 0, [-30, -1, 31], [4.6, 11, 9]), ...block(wave, 0, [-19.6, -1, 31], [4.6, 11, 9]),
  ...block(r, 0, [-18, -12, -26], [36, 24, 30]), disc(r, 2, 0, 0, 12, -10, 8.4), disc(r, 3, 0, 0, 12, -10, 5),
  ...block(r, 1, [-7, -6, 4], [14, 12, 5]),
  ...block(nod, 1, [-31, -7, 17], [5, 14, 13]),
  ...block(nod, 0, [-26, -18, 9], [52, 36, 31]), onLeft(nod, 2, 0.05, -21, 18, 14, 42, 21),
  ...[-10, 10].flatMap((x) => [disc(nod, 3, 0.1, x, 18, 26.5, 6.4), disc(nod, 2, 0, x - 1.4, 18, 26.5, 3)]),
  fine(face(nod, 3, 0, ...times(9, (i): Solid => { const t = (i * Math.PI) / 8; return [7 * Math.cos(t), 18, 20 - 4.4 * Math.sin(t)]; }))),
  ...block(nod, 1, [26, -7, 17], [5, 14, 13]), ...block(nod, 1, [-1.5, -1.5, 40], [3, 3, 9]), ...block(nod, 3, [-4.5, -4.5, 49], [9, 9, 9]),
  ...block(r, 1, [18, -6, -14], [9, 28, 9]), ...block(r, 3, [13, 20, -19], [19, 17, 17]), face(r, 0, 0.1, [20, 20, -1.9], [25, 20, -1.9], [25, 37, -1.9], [20, 37, -1.9]), onLeft(r, 0, LEFT, 20, 37, -9, 5, 7),
];

const l = see(64);
/** The leaning screen: `u` along it, `v` up it. */
const pane = (u: number, v: number, out = 0): Solid => [u, -25 - v * 0.28 + out, v * 0.96];
const glass = (k: number, by: number, u: number, v: number, wide: number, high: number) => face(l, k, by, pane(u, v), pane(u + wide, v), pane(u + wide, v + high), pane(u, v + high));
const LAPTOP: Drawing = [
  ...block(l, 0, [-37, -25, -6], [74, 54, 6]),
  ...times(3, (j) => times(8, (i) => face(l, 1, 0, ...([[0, 0], [6.4, 0], [6.4, 6.4], [0, 6.4]] as const).map(([x, y]): Solid => [-31.4 + i * 8 + x, -17 + j * 8 + y, 0.2])))).flat(),
  face(l, 1, 0.12, [-11, 10, 0.2], [11, 10, 0.2], [11, 24, 0.2], [-11, 24, 0.2]),
  face(l, 0, RIGHT, pane(37, 0), pane(37, 0, -4), pane(37, 52, -4), pane(37, 52)), face(l, 0, 0.1, pane(-37, 52), pane(37, 52), pane(37, 52, -4), pane(-37, 52, -4)),
  glass(0, LEFT, -37, 0, 74, 52), glass(1, -0.02, -32, 6, 64, 41),
  ...times(4, (i) => glass(i === 3 ? 3 : 2, 0, -25 + i * 13, 11, 8.5, 9 + i * 7)),
];

const s = see(74);
const tower = (k: number, x: number, y: number, wide: number, deep: number, high: number, floors: number): Part[] => {
  const step = high / (floors + 0.6);
  return [...block(s, k, [x, y, 0], [wide, deep, high]), ...times(floors, (i) => [
    onLeft(s, 2, -0.04, x + 3, y + deep, step * (i + 0.45), wide - 6, step * 0.5), onRight(s, 2, -0.22, x + wide, y + 3, step * (i + 0.45), deep - 6, step * 0.5)]).flat()];
};
const TOWERS: Drawing = [
  ...block(s, 3, [-36, -36, -7], [72, 72, 7]),
  ...tower(0, -28, -28, 30, 30, 76, 8), ...block(s, 0, [-21, -21, 76], [16, 16, 8]), ...block(s, 1, [-14.4, -14.4, 84], [2.8, 2.8, 14]),
  ...tower(1, 8, -26, 20, 26, 50, 5), ...tower(1, -26, 8, 26, 20, 34, 3), ...tower(0, 8, 8, 20, 20, 18, 2),
];

const k = see(70);
const merlons = (x: number, y: number, z: number, wide: number, q: number): Part[] => ([[0, 0], [1, 0], [0, 1], [1, 1]] as const).flatMap(([i, j]) => block(k, 0, [x + i * (wide - q), y + j * (wide - q), z], [q, q, 5]));
const keep = (x: number, y: number, wide: number, high: number): Part[] => [...block(k, 0, [x, y, 0], [wide, wide, high]), ...block(k, 0, [x - 1.5, y - 1.5, high], [wide + 3, wide + 3, 4]), ...merlons(x - 1.5, y - 1.5, high + 4, wide + 3, 5.4),
  fine(onLeft(k, 2, -0.1, x + wide / 2 - 1.5, y + wide, high - 14, 3, 8)), fine(onRight(k, 2, -0.2, x + wide, y + wide / 2 - 1.5, high - 14, 3, 8))];
const wall = (x: number, y: number, along: 'x' | 'y'): Part[] => [...block(k, 0, [x, y, 0], along === 'x' ? [38, 7, 20] : [7, 38, 20]), ...times(4, (i) => block(k, 0, along === 'x' ? [x + 2 + i * 9.6, y + 2, 20] : [x + 2, y + 2 + i * 9.6, 20], [5, 5, 5])).flat()];
const CASTLE: Drawing = [
  ...block(k, 3, [-40, -40, -8], [80, 80, 8]),
  ...keep(-34, -34, 15, 36), ...wall(-19, -30, 'x'), ...wall(-30, -19, 'y'),
  ...block(k, 0, [-11, -11, 0], [22, 22, 48]),
  ...[[[-14, 14], [14, 14]], [[14, 14], [14, -14]]].map(([a, b]) => facet(k, 1, [a![0]!, a![1]!, 48], [b![0]!, b![1]!, 48], [0, 0, 74])),
  onLeft(k, 2, -0.1, -2.5, 11, 32, 5, 9), onRight(k, 2, -0.2, 11, -2.5, 32, 5, 9),
  ...keep(19, -34, 15, 36), ...keep(-34, 19, 15, 36), ...wall(23, -19, 'y'), ...wall(-19, 23, 'x'),
  face(k, 2, -0.1, ...([[-7, 0], [7, 0], [7, 9], [4.6, 13.6], [0, 15.6], [-4.6, 13.6], [-7, 9]] as const).map(([x, z]): Solid => [x, 30, z])),
  ...keep(19, 19, 15, 36),
];

const h = see(78);
const LIGHTHOUSE: Drawing = [
  ...raised(h, 3, round(0, 0, 35, 9), -12, 9), ...raised(h, 3, round(-2, -2, 24, 8), -3, 6),
  ...times(5, (i) => turned(h, i % 2, 0, 0, 3 + i * 11, 11, 15 - i * 1.35, 13.65 - i * 1.35)).flat(),
  face(h, 2, 0, ...([[-3, 3], [3, 3], [3, 12], [0, 14.5], [-3, 12]] as const).map(([x, z]): Solid => [x, 14.6, z])),
  ...turned(h, 0, 0, 0, 58, 3.4, 12.6, 12.6), lid(h, 0, 0, 0, 12.6, 61.4),
  ...turned(h, 2, 0, 0, 61.4, 12, 6.6, 6.6).map((q) => ({ ...q, shade: (q.shade ?? 0) * 0.5 + 0.12 })), ...turned(h, 1, 0, 0, 73.4, 10, 9.6, 1), ...turned(h, 1, 0, 0, 83, 5, 1.2, 1.2),
];

const a = see(52);
const wheel = (x: number, y: number, z: number, q: number, tyre: number, hub: number): Part[] => [disc(a, tyre, -0.35, x, y - 3, z, q), disc(a, tyre, 0, x, y, z, q), disc(a, hub, 0, x, y, z, q * 0.48)];
/** A cabin that narrows towards the roof. */
const cabin = (from: Solid, to: Solid, top: number, glassed: number): Part[] => {
  const [[x0, y0, z0], [x1, y1, z1]] = [from, to];
  const q = (x: 0 | 1, y: 0 | 1, t: number, inset = 0): Solid => { const [bx, by] = [x === 0 ? x0 + inset : x1 - inset, y === 0 ? y0 : y1]; const lean = x === 0 ? 9 : -14; return [bx + lean * t, by + (y === 0 ? 2 : -2) * t, z0 + (z1 - z0) * t]; };
  const mid = (t: number, off: number): Solid => [(x0 + x1) / 2 - 2 + off, y1 - 2 * t, z0 + (z1 - z0) * t];
  return [
    face(a, 0, LEFT, q(0, 1, 0), q(1, 1, 0), q(1, 1, 1), q(0, 1, 1)), face(a, 0, RIGHT, q(1, 0, 0), q(1, 1, 0), q(1, 1, 1), q(1, 0, 1)), face(a, top, 0.08, q(0, 0, 1), q(1, 0, 1), q(1, 1, 1), q(0, 1, 1)),
    face(a, glassed, 0, q(0, 1, 0.08, 3), mid(0.08, -1.6), mid(0.86, -1.6), q(0, 1, 0.86, 3)), face(a, glassed, 0, mid(0.08, 1.6), q(1, 1, 0.08, 3), q(1, 1, 0.86, 3), mid(0.86, 1.6)),
    face(a, glassed, -0.16, [q(1, 0, 0.08)[0], y0 + 3, z0 + 1], [q(1, 1, 0.08)[0], y1 - 3, z0 + 1], [q(1, 1, 0.86)[0], y1 - 4, q(1, 1, 0.86)[2]], [q(1, 0, 0.86)[0], y0 + 4, q(1, 1, 0.86)[2]]),
  ];
};
const CAR: Drawing = [
  ...block(a, 3, [-40, -17, -14], [80, 32, 5]),
  ...block(a, 0, [-43, -19, -10], [86, 37, 16]), ...cabin([-30, -17, 6], [24, 16, 23], 0, 2),
  ...wheel(-25, 18.2, -11, 9.4, 3, 1), ...wheel(25, 18.2, -11, 9.4, 3, 1),
  onRight(a, 1, 0.1, 43, -16, -2, 8, 5), onRight(a, 1, 0.1, 43, 7, -2, 8, 5), onRight(a, 3, -0.1, 43, -5, -4, 9, 5), fine(onLeft(a, 3, 0, -1, 18, 1.4, 6, 1.6)),
];
const TRUCK: Drawing = [
  ...block(a, 3, [-46, -14, -20], [90, 28, 5]),
  ...block(a, 0, [-48, -18, -14], [60, 36, 42]), onLeft(a, 2, -0.08, -48, 18, -2, 60, 9), onRight(a, 2, -0.3, 12, -18, -2, 36, 9),
  ...block(a, 1, [15, -17, -16], [27, 34, 18]),
  // Windscreen leaning back.
  face(a, 1, LEFT, [15, 17, 2], [42, 17, 2], [35, 17, 19], [15, 17, 19]), face(a, 1, RIGHT, [42, -17, 2], [42, 17, 2], [35, 17, 19], [35, -17, 19]), face(a, 1, 0.08, [15, -17, 19], [35, -17, 19], [35, 17, 19], [15, 17, 19]),
  face(a, 2, 0, [21, 17, 3], [38, 17, 3], [32.6, 17, 16], [21, 17, 16]), face(a, 2, -0.12, [41.6, -14, 3], [41.6, 14, 3], [36.2, 13, 16], [36.2, -13, 16]),
  ...wheel(-32, 18.2, -19, 9, 3, 2), ...wheel(-11, 18.2, -19, 9, 3, 2), ...wheel(28, 18.2, -19, 9, 3, 2),
  onRight(a, 2, 0, 42, -14, -10, 7, 5), onRight(a, 2, 0, 42, 7, -10, 7, 5),
];

const d = see(42);
const ringOf = (q: number, z: number, off: number): Solid[] => times(8, (i) => { const t = ((i + off) * Math.PI) / 4; return [q * Math.cos(t), q * Math.sin(t), z]; });
const GEM: Drawing = (() => {
  const [table, girdle, foot]: [Solid[], Solid[], Solid] = [ringOf(24, 22, 0.5), ringOf(41, 4, 0), [0, 0, -46]];
  const sides = [7, 0, 1, 2, 3];
  return [
    ...sides.map((i) => facet(d, i % 2 === 0 ? 1 : 0, girdle[i]!, girdle[(i + 1) % 8]!, foot)),
    ...times(8, (i) => [facet(d, 0, girdle[i]!, table[i]!, table[(i + 7) % 8]!), facet(d, 1, girdle[i]!, girdle[(i + 1) % 8]!, table[i]!)]).flat(),
    face(d, 2, 0.1, ...table),
  ];
})();

const b = see(56);
const volume = (cover: number, x: number, y: number, z: number, wide: number, long: number, high: number): Part[] => [
  ...block(b, cover, [x, y, z], [wide, long, 3]), ...block(b, cover, [x, y, z + 3], [4, long, high - 6]),
  ...block(b, 1, [x + 3, y + 3, z + 3], [wide - 6, long - 6, high - 6]),
  ...times(2, (i) => fine(face(b, 1, RIGHT - 0.16, ...([[0, 0], [1, 0], [1, 1], [0, 1]] as const).map(([u, v]): Solid => [x + wide - 3, y + 3 + u * (long - 6), z + 5.6 + i * 3.4 + v * 0.9])))),
  face(b, cover, LEFT, [x, y + long, z], [x + 4, y + long, z], [x + 4, y + long, z + high], [x, y + long, z + high]),
  ...block(b, cover, [x, y, z + high - 3], [wide, long, 3]),
];
const BOOK: Drawing = [
  ...volume(0, -34, -38, -22, 62, 76, 16), ...volume(2, -26, -32, -6, 54, 62, 16),
  face(b, 1, 0.02, [-14, -18, 10.1], [16, -18, 10.1], [16, 4, 10.1], [-14, 4, 10.1]), fine(face(b, 2, -0.1, [-8, -12, 10.2], [10, -12, 10.2], [10, -8.6, 10.2], [-8, -8.6, 10.2])), fine(face(b, 2, -0.1, [-8, -5, 10.2], [4, -5, 10.2], [4, -2, 10.2], [-8, -2, 10.2])),
  face(b, 3, 0.05, [10, 14, 10.1], [18, 14, 10.1], [18, 30, 10.1], [10, 30, 10.1]), face(b, 3, LEFT, [10, 30, 10.1], [18, 30, 10.1], [18, 30, -10], [14, 30, -6], [10, 30, -10]),
];

export const ISOMETRICO_1: Record<string, Subject> = {
  pizza: { name: 'Pizza', parts: ['Formaggio', 'Crosta', 'Salame', 'Basilico'], inks: ['#ffcf5c', '#d98a45', '#e0453a', '#3fae68'], drawing: () => snug(PIZZA) },
  cheese: { name: 'Formaggio', parts: ['Pasta', 'Buchi', 'Crosta', 'Tagliere'], inks: ['#ffd44d', '#f0a52a', '#e8733a', '#a8683a'], drawing: () => snug(CHEESE) },
  hammer: { name: 'Martello', parts: ['Testa', 'Manico', 'Impugnatura', 'Bocca'], inks: ['#b9c6d8', '#e0a05a', '#e4553c', '#8da0bb'], drawing: () => snug(HAMMER) },
  wrench: { name: 'Chiave inglese', parts: ['Chiave', 'Dado', 'Targhetta'], inks: ['#5b8cff', '#ffc53d', '#dfe8ff'], drawing: () => snug(WRENCH) },
  factory: { name: 'Fabbrica', parts: ['Muri', 'Tetti e ciminiere', 'Vetri', 'Terreno'], inks: ['#f3e6d3', '#e2603f', '#7fd0f0', '#5dbb85'], drawing: () => snug(FACTORY) },
  robot: { name: 'Robot', parts: ['Corpo e testa', 'Braccia e gambe', 'Viso e pannello', 'Occhi, spie e pacco'], inks: ['#5fc9d8', '#6d7fd8', '#16324f', '#ffcf4a'], drawing: () => snug(ROBOT) },
  laptop: { name: 'Computer', parts: ['Scocca', 'Schermo e tasti', 'Barre', 'Barra più alta'], inks: ['#c9d3e6', '#2f3f73', '#4fd1c5', '#ffb03d'], drawing: () => snug(LAPTOP) },
  towers: { name: 'Grattacielo', parts: ['Torre alta', 'Torri basse', 'Finestre', 'Terreno'], inks: ['#6b8cff', '#ff8a5c', '#fff0b8', '#54b98a'], drawing: () => snug(TOWERS) },
  castle: { name: 'Castello', parts: ['Pietra', 'Tetto', 'Porta e feritoie', 'Prato'], inks: ['#d8d2e4', '#e2553f', '#4a3f6b', '#63b56e'], drawing: () => snug(CASTLE) },
  lighthouse: { name: 'Faro', parts: ['Torre', 'Fasce e cupola', 'Luce e porta', 'Scoglio'], inks: ['#fdf5e6', '#e64b3f', '#ffd23f', '#7d8fb0'], drawing: () => snug(LIGHTHOUSE) },
  car: { name: 'Automobile', parts: ['Carrozzeria', 'Fari e mozzi', 'Vetri', 'Gomme'], inks: ['#ff6a4d', '#fff0c4', '#a9e3f5', '#3a4a6b'], drawing: () => snug(CAR) },
  truck: { name: 'Camion', parts: ['Cassone', 'Cabina', 'Vetri, fascia e mozzi', 'Gomme e telaio'], inks: ['#f4f1ea', '#2fa89a', '#ffc247', '#41506e'], drawing: () => snug(TRUCK) },
  gem: { name: 'Diamante', parts: ['Facce chiare', 'Facce scure', 'Tavola'], inks: ['#6fdcf7', '#3a9fe8', '#dffaff'], drawing: () => snug(GEM) },
  book: { name: 'Libro', parts: ['Libro sotto', 'Pagine ed etichetta', 'Libro sopra', 'Segnalibro'], inks: ['#3f6fd8', '#fff3dc', '#e8653f', '#ffc83d'], drawing: () => snug(BOOK) },
  ...SIGNS, ...DEVICES, ...TOOLS, ...WORKS, ...TRAVEL, ...PLAY,
};
