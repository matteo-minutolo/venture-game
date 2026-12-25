/** Solids seen from a corner, without perspective: light from above, the left side in half light, the right one in shadow. */
import { fine, times, type Drawing, type Part, type Point } from '../pen';
import { ISOMETRICO_1 } from './isometrico/subjects';
import { block, cog, face, LEFT, raised, RIGHT, round, see, type Solid } from './isometrico/solids';

const g = see(52);
const h = see(58);
const HOUSE: Drawing = [
  ...block(h, 3, [-34, -34, -8], [68, 68, 6]),
  ...block(h, 0, [-22, -26, -2], [44, 52, 30]),
  // Gable on the left face, roof falling to the right and to the back.
  face(h, 0, LEFT, [-22, 26, 28], [22, 26, 28], [0, 26, 50]),
  face(h, 1, LEFT + 0.1, [-26, -30, 26], [0, -30, 52], [0, 30, 52], [-26, 30, 26]),
  face(h, 1, RIGHT + 0.06, [27, -30, 25], [0, -30, 52], [0, 30, 52], [27, 30, 25]),
  face(h, 1, -0.5, [27, 30, 25], [0, 30, 52], [-26, 30, 26], [-26, 30, 22], [0, 30, 47], [27, 30, 21]),
  face(h, 2, 0, [-6, 26, -2], [7, 26, -2], [7, 26, 18], [-6, 26, 18]),
  fine(face(h, 2, 0, [-17, 26, 10], [-10, 26, 10], [-10, 26, 19], [-17, 26, 19])), fine(face(h, 2, 0, [11, 26, 10], [18, 26, 10], [18, 26, 19], [11, 26, 19])),
  face(h, 2, -0.1, [22, 6, 8], [22, 18, 8], [22, 18, 19], [22, 6, 19]), face(h, 2, -0.1, [22, -16, 8], [22, -4, 8], [22, -4, 19], [22, -16, 19]),
  ...block(h, 0, [8, -20, 34], [7, 7, 20]),
];
const GEAR: Drawing = [
  ...raised(g, 0, cog(0, 0, 52, 12, 11), -18, 16, round(0, 0, 25, 36)),
  ...raised(g, 1, cog(0, 0, 30, 9, 8), 2, 15, round(0, 0, 11, 28)),
  ...raised(g, 2, round(0, 0, 9.4, 28), 2, 34),
];
const peak = (to: (s: Solid) => Point, x: number, y: number, r: number, z: number, high: number, c: number, snow: number): Part[] => {
  const top: Solid = [x, y, z + high];
  const [a, b, d]: [Solid, Solid, Solid] = [[x - r, y + r, z], [x + r, y + r, z], [x + r, y - r, z]];
  const down = (p: Solid, k: number): Solid => [top[0] + (p[0] - top[0]) * k, top[1] + (p[1] - top[1]) * k, top[2] + (p[2] - top[2]) * k];
  const mid = (p: Solid, q: Solid): Solid => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2];
  return [
    face(to, c, 0.05, top, a, mid(a, b)), face(to, c, LEFT, top, mid(a, b), b), face(to, c, RIGHT + 0.04, top, b, mid(b, d)), face(to, c, RIGHT - 0.12, top, mid(b, d), d),
    face(to, snow, 0, top, down(a, 0.34), down(mid(a, b), 0.46)), face(to, snow, -0.06, top, down(mid(a, b), 0.46), down(b, 0.32)),
    face(to, snow, -0.2, top, down(b, 0.32), down(mid(b, d), 0.44)), face(to, snow, -0.26, top, down(mid(b, d), 0.44), down(d, 0.3)),
  ];
};
const m = see(64);
const firs = (to: (s: Solid) => Point, x: number, y: number, z: number, s: number, c: number, trunk: number): Part[] => [
  ...block(to, trunk, [x - 1.6 * s, y - 1.6 * s, z], [3.2 * s, 3.2 * s, 6 * s]),
  ...times(3, (i) => {
    const [r, base, high] = [(10 - i * 2.4) * s, z + (5 + i * 8) * s, 15 * s];
    return [face(to, c, 0.1, [x - r, y + r, base], [x + r, y + r, base], [x, y, base + high]), face(to, c, RIGHT, [x + r, y + r, base], [x + r, y - r, base], [x, y, base + high])];
  }).flat(),
];
const MOUNTAIN: Drawing = [
  ...block(m, 3, [-40, -40, -10], [80, 80, 5]), ...block(m, 0, [-40, -40, -5], [80, 80, 5]),
  ...peak(m, -14, -14, 24, 0, 62, 1, 2), ...peak(m, 16, -16, 17, 0, 34, 1, 2), ...peak(m, -20, 16, 15, 0, 30, 1, 2),
  { ...face(m, 3, 0.3, [8, 40, 0.1], [18, 40, 0.1], [17, 24, 0.1], [40, 6, 0.1], [40, -3, 0.1], [10, 14, 0.1]) },
  ...firs(m, 32, 14, 0, 0.62, 0, 3), ...firs(m, 24, 26, 0, 0.62, 0, 3), ...firs(m, 0, 32, 0, 0.62, 0, 3),
];
const t = see(74);
const TREE: Drawing = [
  ...block(t, 2, [-30, -30, -10], [60, 60, 8]), ...block(t, 0, [-30, -30, -2], [60, 60, 4]),
  ...block(t, 2, [-5, -5, 2], [10, 10, 16]),
  ...([[-22, -22, 16, 44, 44, 16], [-16, -16, 32, 32, 32, 14], [-9, -9, 46, 18, 18, 12]] as const).flatMap(([x, y, z, w, l, q], i) => block(t, i % 2 === 0 ? 0 : 1, [x, y, z], [w, l, q])),
  ...block(t, 3, [20, 6, 24], [6, 6, 6]), ...block(t, 3, [2, 14, 38], [6, 6, 6]).map(fine), ...block(t, 3, [-14, 20, 22], [6, 6, 6]),
];
const L = see(58);
const letterE: Drawing = [
  ...block(L, 0, [-16, -30, -26], [32, 14, 66]), ...times(3, (i) => block(L, i === 1 ? 1 : 0, [-16, -16, -26 + i * 26], [32, i === 1 ? 32 : 42, 14])).flat(),
];

export const ISOMETRICO: Record<string, Drawing | (() => Drawing)> = {
  'house.isometrico': HOUSE, 'gear.isometrico': GEAR, 'mountain.isometrico': MOUNTAIN, 'tree.isometrico': TREE, 'mark.isometrico': letterE,
  ...Object.fromEntries(Object.entries(ISOMETRICO_1).map(([id, s]) => [`${id}.isometrico`, s.drawing])),
};
