/** Flowers, fruit and what is served at a table. */
import { hash01 } from '../../../../engine/rng';
import { blob, curve, fill, fine, oval, place, stroke, times, type Drawing, type Part } from '../../pen';
import { ball, clamp, form, ground, INK, limb, PAPER, poly, taper, wire } from './kit';
import { VINE_LEAF } from './leaf';

/** A leaf along its middle rib, one half in the shade. */
export const leaf = (x: number, y: number, long: number, wide: number, turn: number, saw = false, gap = 1.6): Part[] => {
  const rim = saw
    ? times(6, (i) => `${((i + 0.5) / 6) * long},${-wide * Math.sin(((i + 0.7) / 6.4) * Math.PI)}! ${((i + 0.8) / 6) * long},${-wide * 0.82 * Math.sin(((i + 0.9) / 6.4) * Math.PI)}`).join(' ')
    : `${long * 0.25},${-wide * 0.86} ${long * 0.55},${-wide} ${long * 0.84},${-wide * 0.44}`;
  const under = rim.split(' ').reverse().map((p) => { const [a, b] = p.split(','); return `${a},${b!.startsWith('-') ? b!.slice(1) : b}`; }).join(' ');
  const put = (d: string) => place(d, x, y, 1, turn);
  const d = put(blob(`0,0! ${rim} ${long},0! ${under}`, 0.3));
  const [ux, uy] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
  const lower = uy * 0.6 - ux * 0.8 > 0 ? -1 : 1;
  return [...form(d, (px, py) => { const v = ((py - y) * ux - (px - x) * uy) * lower; return v > 0 ? 0.75 : clamp(0.18 + v / wide / 3); }, { angle: turn + 38 * lower, gap, thick: gap * 0.62 }), stroke(INK, 0.9, put(`M0 0L${long * 0.94} 0`))];
};

const PETAL = '-13,-3 -17,-14 -11,-25 1,-28 13,-23 17,-13 13,-3! 0,2';
/** `hidden` is how far from the middle the petals above it reach. */
const petal = (turn: number, s: number, hidden: number): Part[] => {
  const cy = 33;
  const d = place(blob(PETAL), 50, cy, s, turn);
  return form(d, (x, y) => { const r = Math.hypot(x - 50, y - cy) - hidden; return r < -3 ? 0 : clamp(0.95 - r / 9 + ((x - 50) * 0.5 + (y - cy) * 0.6) / 80); }, { angle: turn - 90, gap: 2.2, thick: 1.5, step: 5.4 });
};
export const ROSE = (): Drawing => [
  ...limb('50,56 52,72 48,86 50,102', () => 2, { gap: 1.7 }), fill(INK, blob('52,70! 57,66! 53.4,74!', 0.1), blob('47,84! 42,81! 46.6,88!', 0.1)),
  ...leaf(50, 80, 38, 11, -18, true), ...leaf(49, 88, 36, 10.5, 200, true),
  ...[40, 112, 184, 256, 328].flatMap((a) => petal(a, 1.18, 21)), ...[4, 76, 148, 220, 292].flatMap((a) => petal(a, 0.92, 15)), ...[30, 120, 210, 300].flatMap((a) => petal(a, 0.68, 10)), ...[75, 195, 315].flatMap((a) => petal(a, 0.46, 5)),
  fill(PAPER, oval(50, 33, 5.4)), stroke(INK, 1, oval(50, 33, 5.4), curve('46.6,34 48.6,30 52.6,31 53,34.6 50,35.6 49,33.6')),
];

const berry = (x: number, y: number, r: number): Part[] => [...form(oval(x, y, r), ball(x, y, r, r, 0.06, 1.15), { angle: 42, gap: 1.55, bend: r * 0.42, step: 2.6 }, 0.95), fine(fill(INK, oval(x + r * 0.1, y + r * 0.62, 0.7)))];
export const GRAPES = (): Drawing => [
  ...([[22, 52], [80, 52], [35, 53], [51, 52], [66, 53], [28, 64], [73, 64], [43, 65], [59, 65], [35, 76], [66, 76], [51, 77], [43, 87], [58, 87], [50, 96]] as const).flatMap(([x, y]) => berry(x, y, 8.2)),
  ...limb('50,34 51,14 48,0 40,-6', taper(1.8, 2.8), { gap: 1.6 }),
  ...wire(1.3, curve('52,8 64,1 77,2 84,9 80,16 74,12 79,5 90,5 98,12')),
  ...form(VINE_LEAF, (x, y) => clamp(0.1 + (x - 40) / 60 + (y - 24) / 50), { angle: 64, gap: 1.7, thick: 1.15 }), stroke(INK, 1, 'M48 36L48 8', 'M48 34L30 14', 'M48 34L68 16', 'M48 36L22 32', 'M48 36L74 34', 'M39 24L31 25', 'M57 25L66 27', 'M48 20L43 15', 'M48 20L53 15'),
];

export const OLIVE = (): Drawing => [
  ...leaf(26, 72, 34, 6.4, 196), ...leaf(34, 62, 36, 6.4, 158), ...leaf(48, 48, 38, 6.6, 188), ...leaf(56, 41, 34, 6.2, 236), ...leaf(70, 28, 32, 6, 214), ...leaf(76, 22, 28, 5.6, 262),
  ...leaf(78, 20, 26, 5.4, -28), ...leaf(66, 32, 34, 6.4, 18), ...leaf(40, 58, 30, 6.4, 82),
  ...limb('14,84 34,63 56,42 82,17', taper(2.2, 1), { gap: 1.7 }),
  ...wire(1.5, curve('50,48 55,53 57,58'), curve('60,39 70,45 76,52')),
  ...form(blob('54,56 63,58 69,67 69,78 62,85 53,82 48,73 48,62'), ball(58, 70, 12, 15, 0.08, 1.2), { angle: 20, gap: 1.6, bend: 5, thick: 1.4 }), ...form(blob('74,50 83,52 89,60 89,71 83,78 74,76 69,67 69,56'), ball(79, 63, 11, 14, 0.08, 1.2), { angle: 20, gap: 1.6, bend: 5, thick: 1.4 }),
  fine(fill(PAPER, blob('52,62 54,60 54,68 52,72 50,68'), blob('73,56 75,54 75,62 73,66 71,62'))),
];

const LOAF_BODY = blob('2,62 3,44 12,32 30,25 50,24 64,26 74,34 78,50 76,68 66,78 40,82 14,78');
const crumb = (x: number, y: number, s: number, lean: number): Part[] => {
  const to = (d: string) => place(d, x, y, s, lean);
  const face = to(blob('-15,22! -17,2 -16,-12 -8,-23 0,-25 8,-23 16,-12 17,2 15,22! 0,24'));
  const inner = to(blob('-12,19! -13.6,2 -12.8,-11 -6,-19.6 0,-21 6,-19.6 12.8,-11 13.6,2 12,19! 0,20.6'));
  const holes = times(17, (i) => { const [a, r] = [i * 2.4, Math.sqrt((i + 0.5) / 17)]; return place(oval(Math.cos(a) * r * 10.4, Math.sin(a) * r * 17 - 0.5, 0.7 + hash01(i, 3) * 1.1, 0.5 + hash01(i, 5) * 0.7), x, y, s, lean + 0); });
  return [...form(face, () => 0.62, { angle: 70, gap: 1.35, thick: 1.1 }), fill(PAPER, inner), stroke(INK, 0.7, inner), fine(fill(INK, ...holes))];
};
export const LOAF = (): Drawing => [
  ...form(LOAF_BODY, (x, y) => clamp((y - 46) / 34 + ((x - 40) / 74) ** 2), { angle: 0, gap: 1.75, thick: 1.4, bend: -7 }, 1.1),
  ...[14, 29, 44].flatMap((x) => form(blob(`${x - 4},52! ${x - 4},42 ${x + 3},33 ${x + 12},28! ${x + 12},36 ${x + 6},46 ${x},53!`), (px, py) => clamp((px - x) / 16 + (py - 40) / 30 + 0.1), { angle: 20, gap: 1.6, thick: 1 })),
  ...crumb(68, 53, 1.1, 0), ...crumb(86, 63, 1.02, 12),
  ground(89, 6, 98),
];

export const CHEESE = (): Drawing => [
  // The wheel without its slice: rind, the two cut sides, the top.
  ...form('M4 38L4 62C4 71 24 79 50 79L58 78.6L58 53L88 46L88 63.4L92 60L92 38Z', (x) => clamp(0.25 + Math.abs(x - 34) / 60), { angle: 90, gap: 1.8, thick: 1.4 }, 1.05),
  ...form(poly([48, 37], [58, 53.6], [58, 78.6], [48, 62]), () => 0.85, { angle: 90, gap: 1.5 }), ...form(poly([48, 37], [88.4, 45], [88.4, 63.4], [48, 62])),
  ...form('M48 37L88.4 45.2C91 43 92 40.6 92 38C92 28 72 20 48 20C24 20 4 28 4 38C4 47 24 54 50 54.2L58 53.8Z', (x, y) => clamp(0.02 + (x + y - 70) / 90), { angle: 8, gap: 1.8, thick: 0.9 }, 1.05),
  fill(INK, oval(62, 47, 3.4, 2.8), oval(77, 54, 4.2, 3.2), oval(60, 57, 2, 1.6), oval(82, 48.6, 1.6, 1.3)), fine(fill(PAPER, oval(63, 48, 2.2, 1.5), oval(78, 55.2, 2.8, 1.7))),
  fine(stroke(INK, 0.8, oval(24, 34, 9, 3.6), oval(24, 34, 7, 2.6))),
  // The slice.
  ...form(poly([60, 74], [98, 66], [101, 71], [101, 88], [60, 93]), () => 0.02), ...form(poly([60, 74], [98, 66], [101, 71.4], [60, 76.4]), () => 0.5, { angle: -8, gap: 1.2, thick: 0.7 }), ...form(poly([60, 76.4], [101, 71.4], [101, 89], [60, 94]), (x) => clamp((x - 50) / 110), { angle: 80, gap: 1.8 }, 1.05),
  fill(INK, oval(72, 84, 3.6, 3), oval(87, 78, 2.6, 2.2), oval(90, 85.4, 1.8, 1.5), oval(66, 89, 1.5, 1.2)), fine(fill(PAPER, oval(73, 85, 2.4, 1.8), oval(87.6, 78.8, 1.6, 1.2))),
];

const BOTTLE_D = blob('28,2! 38,2! 38,24 40,31 47,38 49,46 49,96! 33,98 17,96! 17,46 19,38 26,31 28,24', 0.2);
export const WINE = (): Drawing => [
  ...form(BOTTLE_D, (x, y) => clamp(0.35 + Math.abs(x - 26) / 22 + (y < 30 ? 0.2 : 0)), { angle: 90, gap: 1.35, thick: 1.35, step: 5 }, 1.1),
  ...form(poly([26.6, 0], [39.4, 0], [39.4, 14], [26.6, 14]), (x) => clamp((x - 26) / 13), { angle: 0, gap: 1.4 }), stroke(INK, 0.9, 'M26.6 4H39.4'),
  ...form(blob('17,54! 33,57 49,54! 49,82! 33,85 17,82!', 0.2)), fine(stroke(INK, 0.8, curve('20,57.4 33,60 46,57.4'), curve('20,79.6 33,82 46,79.6'), 'M25 73.4H41M28 76.4H38')),
  fill(INK, ...([[30, 65], [33, 65], [36, 65], [31.5, 67.6], [34.5, 67.6], [33, 70.2]] as const).map(([x, y]) => oval(x, y, 1.4)), blob('33,63.6! 34,61 38,61.4! 36,63.4')),
  // The glass.
  ...form(blob('60,38! 92,38! 95,52 90,64 81,70 77.6,72! 77.6,90! 90,94 91,97! 76,98.4 61,97! 62,94 74.4,90! 74.4,72! 71,70 62,64 57,52', 0.24)),
  ...form(blob('57.4,49! 76,52 94.6,49! 95,53 90,64 80,70 76,70.6 72,70 62,64 57,53', 0.28), (x) => clamp(0.4 + (x - 60) / 42), { angle: 84, gap: 1.4, thick: 1.4, bend: -4 }),
  fill(PAPER, oval(76, 49, 18.4, 3)), stroke(INK, 0.9, oval(76, 49, 18.4, 3), oval(76, 38, 16, 2.4)), fine(stroke(INK, 0.8, curve('62,55 64,61 68,65'), curve('66,95 76,96.4 86,95'), 'M77 74V89')),
];

const MUG = blob('14,30! 68,30! 67,60 69,92! 41,96 13,92! 15,60', 0.24);
export const BEER = (): Drawing => [
  ...limb('66,42 82,38 92,46 92,62 86,76 67,80', () => 4, { gap: 1.7, cover: 1.4 }),
  ...form(MUG, (x) => clamp(0.12 + Math.abs(x - 32) / 40), { angle: 90, gap: 1.7, thick: 1.3, step: 6 }, 1.1),
  // Thumb-marks of the glass, in two rows.
  ...[[23, 56], [41, 57], [59, 56], [23, 76], [41, 78], [59, 76]].flatMap(([x, y]) => form(oval(x!, y!, 7.4, 8.8), ball(x!, y!, 7.4, 9, 0.02, 1.15), { angle: 25, gap: 1.6, bend: 4, thick: 1.4 })),
  stroke(INK, 1, curve('13.6,88 41,92 68.6,88')),
  ...form(blob('9,34 4,24 11,15 20,16 24,6 36,3 44,8 54,3 65,7 67,16 76,19 78,29 71,36 70,48 65,52 60,47 59,40 48,41 44,38 33,42 28,40 25,46 19,46 17,39'), (x, y) => clamp((x - 40) / 70 + (y - 24) / 40), { angle: 30, gap: 1.7, thick: 0.9, bend: 5 }),
  fine(stroke(INK, 0.9, curve('20,17 27,18 30,24'), curve('43,9 46,14 44,19'), curve('66,17 61,18 58,23'), curve('11,25 16,24 20,28'), curve('36,26 42,24 48,28'))),
  ground(98, 6, 84),
];
