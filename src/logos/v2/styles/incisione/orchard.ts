/** From the orchard, the wood and the shelf: candle, tower, ring, scent, acorns, pine, swallow, fruit, pot, honey. */
import { blob, box, curve, fill, fine, oval, place, polar, stroke, times, type Drawing, type Part } from '../../pen';
import { flip, pillar } from './honours';
import { ball, clamp, form, ground, hairs, hatch, INK, limb, lock, PAPER, poly, sym, taper, wire } from './kit';
import { leaf } from './table';

const WAX = blob('38,33! 41,30 46,32 51,30 58,31! 62,33 62,76! 38,76!', 0.3);
export const CANDLE = (): Drawing => [
  fine(stroke(PAPER, 1.1, ...times(11, (i) => { const a = -200 + i * 22; const [p, q] = [polar(50, 14, 21, a), polar(50, 14, i % 2 === 0 ? 30 : 26, a)]; return `M${p[0].toFixed(1)} ${p[1].toFixed(1)}L${q[0].toFixed(1)} ${q[1].toFixed(1)}`; }))),
  // The dish with its loop.
  stroke(INK, 6.4, oval(88, 80, 9, 8)), stroke(PAPER, 4, oval(88, 80, 9, 8)), fine(stroke(INK, 0.8, curve('81,84 88,89.6 95,84'))),
  ...form('M8 80C10 92 26 98 50 98C74 98 90 92 92 80Z', (x, y) => clamp(0.1 + (x - 40) / 60 + (y - 86) / 30), { angle: 0, gap: 1.6, bend: 4 }, 1.1), ...form(oval(50, 80, 42, 8.6), undefined, {}, 1.1), fine(hatch(oval(50, 80.6, 37, 6.8), (x) => clamp(0.95 - Math.abs(x - 58) / 34), { angle: 0, gap: 1.4, thick: 1.1 })), stroke(INK, 0.7, oval(50, 80.4, 37, 6.6)),
  ...form('M33 68V80C33 86 67 86 67 80V68Z', pillar(50, 17, 0.2), { angle: 90, gap: 1.5, thick: 1.4, step: 6 }), ...form(oval(50, 68, 18.6, 4.6)),
  ...form(WAX, (x) => clamp((x - 46) / 17), { angle: 0, gap: 1.6, thick: 1.25, bend: 2, step: 3 }, 1.1),
  ...form(blob('38,34! 36,42 36,52 39,56 42,52 42,42 45,38 48,42 48,46 51,46 52,38! 58,36 58,46 60,50 63,46 62.6,33! 50,37', 0.34), (x) => clamp((x - 50) / 16), { angle: 0, gap: 1.5, thick: 1 }),
  stroke(INK, 1.6, curve('50,33 50.4,28 49.4,24')), ...form(blob('50,-4! 57,8 59,17 55,25 50,27 45,25 41,17 45,8', 0.36), undefined, {}, 1.1), ...form(blob('50,10! 53.6,17 52.6,23 50,24.4 47.4,23 46.4,17', 0.36), () => 0.9, { angle: 90, gap: 1.3 }, 0.8),
];

const arch = (x: number, y: number, w: number, h: number) => `M${x - w} ${y + h}V${y}A${w} ${w} 0 0 1 ${x + w} ${y}V${y + h}Z`;
export const BELLTOWER = (): Drawing => [
  // Ground, then the side in the shade and the front.
  ...form(blob('14,133! 24,127 50,125 76,127 88,133! 50,136'), (x) => clamp((x - 20) / 60), { angle: 0, gap: 1.6 }),
  ...form(poly([62, 26], [74, 28], [74, 129], [62, 133]), () => 0.9, { angle: 0, gap: 1.5, thick: 1.25, step: 5 }, 1.05), ...form(box(30, 26, 32, 107), (x, y) => clamp((x - 48) / 40 + (y - 110) / 60), { angle: 0, gap: 1.8, thick: 1, step: 5 }, 1.05),
  fine(stroke(INK, 0.8, ...([[33, 58, 6], [50, 62, 7], [36, 72, 7], [52, 79, 6], [34, 84, 6], [48, 95, 8], [35, 99, 6], [50, 112, 7], [33, 118, 7], [49, 124, 6], [38, 128, 7]] as const).map(([x, y, w]) => `M${x} ${y}L${x + w} ${y}`))),
  // The bell under its arch.
  fill(INK, arch(46, 35, 9.4, 12)), stroke(INK, 1, 'M34 47V35A12 12 0 0 1 58 35V47'), ...form(sym('50,29.6 53,31 54.6,37 56,42 59,45.4! 50,45.4!', 0.3).replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x: string, y: string) => `${(Number(x) - 4).toFixed(1)} ${y}`), pillar(46, 8, 0.1), { angle: 90, gap: 1.3 }, 0.8), ...form(oval(46, 46.4, 1.8)), fill(INK, 'M65.4 47V37C65.4 31 70.6 32 70.6 38V48Z'),
  ...form(poly([27, 47.4], [62.6, 47.4], [77, 46.4], [77, 50], [62.6, 51.8], [27, 51.8]), (x) => (x > 62.6 ? 0.9 : 0), { angle: 0, gap: 1.3 }), ...form(poly([27, 21], [62.6, 21], [77, 22.6], [77, 26.4], [62.6, 26], [27, 26]), (x) => (x > 62.6 ? 0.9 : 0), { angle: 0, gap: 1.3 }),
  ...form(poly([27, 21], [52, -8], [62.6, 21]), (_, y) => clamp((y - 4) / 40), { angle: 0, gap: 1.7, thick: 1.1, step: 4 }, 1.05), ...form(poly([62.6, 21], [52, -8], [77, 22.4]), () => 0.92, { angle: 64, gap: 1.45, thick: 1.2 }, 1.05), ...wire(1.1, 'M52 -9V-15'), ...form(oval(52, -10, 2)), ...form(poly([52, -17], [60, -14.4], [52, -12])),
  ...form(poly([27, 84], [62.6, 84], [77, 82.6], [77, 86], [62.6, 88], [27, 88]), (x) => (x > 62.6 ? 0.9 : 0), { angle: 0, gap: 1.3 }),
  fill(INK, arch(46, 63, 2.2, 8), arch(46, 101, 2.2, 8)), stroke(INK, 0.8, arch(46, 63, 4, 9), arch(46, 101, 4, 9)), fill(INK, box(67, 62, 2, 9), box(67, 100, 2, 9)),
];

export const JEWEL = (): Drawing => [
  // Inside of the band, then its front.
  ...form('M20 66A30 32 0 1 1 80 66A30 32 0 1 1 20 66ZM26.6 67A23.4 25.6 0 1 0 73.4 67A23.4 25.6 0 1 0 26.6 67Z'),
  { ...fine(hatch('M20 66A30 32 0 1 1 80 66A30 32 0 1 1 20 66Z', (x, y) => clamp((Math.hypot((x - 50) / 23.4, (y - 67) / 25.6) > 0.98 ? 1 : 0) * (0.2 + (x - 44) / 44 + (y - 70) / 60)), { angle: 18, gap: 1.6, thick: 1.4, step: 2 })), evenOdd: true }, stroke(INK, 0.7, 'M23 66.4A27 29 0 1 0 77 66.4'),
  ...form(sym('50,41! 62,41! 66,34! 60,30 50,31', 0.3), pillar(50, 14, 0.2), { angle: 90, gap: 1.4 }),
  // The stone: table, crown, pavilion.
  ...form(poly([18, 11], [32, -2], [68, -2], [82, 11], [50, 42]), undefined, {}, 1.2),
  fine(hatch(poly([18, 11], [36, 11], [50, 42]), (_, y) => clamp(0.3 + (y - 10) / 60), { angle: 48, gap: 1.6, thick: 1 })), fine(hatch(poly([64, 11], [82, 11], [50, 42]), () => 0.95, { angle: 132, gap: 1.45, thick: 1.25 })), fine(hatch(poly([50, 11], [64, 11], [50, 42]), () => 0.55, { angle: 90, gap: 1.6 })), fine(hatch(poly([68, -2], [82, 11], [64, 11]), () => 0.8, { angle: 45, gap: 1.5 })), fine(hatch(poly([50, -2], [58, -2], [64, 11], [50, 11], [43, 6]), () => 0.4, { angle: 70, gap: 1.8 })),
  stroke(INK, 0.95, 'M18 11H82', 'M36 11L50 42L64 11', 'M50 42V11', 'M32 -2L36 11L50 -2L64 11L68 -2'),
  ...[1, -1].flatMap((m) => limb(m === 1 ? '62,37 70,27 74,17 73,9' : '38,37 30,27 26,17 27,9', taper(2, 1.5), { gap: 1.6 })),
  fine(fill(PAPER, ...([[90, -4, 7], [8, 20, 5.4], [96, 22, 4]] as const).map(([x, y, r]) => poly([x, y - r], [x + r * 0.2, y - r * 0.2], [x + r, y], [x + r * 0.2, y + r * 0.2], [x, y + r], [x - r * 0.2, y + r * 0.2], [x - r, y], [x - r * 0.2, y - r * 0.2])))),
];

const FLASK = sym('50,36! 57,36! 58,43 70,48 80,60 80,78 70,92 60,97! 50,97!', 0.34).replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x: string, y: string) => `${(Number(x) - 12).toFixed(1)} ${y}`);
export const PERFUME = (): Drawing => [
  // The bulb hangs from its hose, in a net with a tassel.
  ...limb('44,21 60,16 76,22 82,36', () => 2.2, { gap: 1.7 }), ...limb('83,64 84,72 82,78', () => 1.4), ...form(blob('80,76! 86,76! 90,98! 76,98!', 0.2), () => 0.85, { angle: 88, gap: 1.8 }), ...form(oval(83, 75, 4, 3.4), ball(83, 75, 4), { angle: 0, gap: 1.2, step: 1.4 }),
  ...form(blob('80,34! 86,34! 94,42 96,54 90,64 83,67 76,64 71,54 73,42', 0.36), undefined, {}, 1.05), fine(hatch(blob('80,34! 86,34! 94,42 96,54 90,64 83,67 76,64 71,54 73,42'), (x, y) => clamp(0.45 + (x - 84) / 26 + (y - 50) / 40), { angle: 50, gap: 2.4, thick: 1.2, bend: 4 })), fine(hatch(blob('80,34! 86,34! 94,42 96,54 90,64 83,67 76,64 71,54 73,42'), (x, y) => clamp(0.45 + (x - 84) / 26 + (y - 50) / 40), { angle: 130, gap: 2.4, thick: 1.2, bend: 4 })),
  ...form(FLASK, (x, y) => clamp(0.02 + (x - 42) / 34 + (y - 80) / 50), { angle: 0, gap: 1.7, thick: 1.4, bend: 6 }, 1.2), fine(hatch(FLASK, (x) => clamp((22 - x) / 14), { angle: 90, gap: 1.6, bend: 4 })),
  ...times(4, (i) => stroke(INK, 0.8, curve(`38,44 ${[12, 25, 51, 64][i]},64 ${[20, 30, 46, 56][i]},95`))),
  ...form(sym('50,58! 60,58 66,68 60,80 50,82', 0.34).replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x: string, y: string) => `${(Number(x) - 12).toFixed(1)} ${y}`)), stroke(INK, 0.7, oval(38, 69.4, 11.6, 8.6)), ...leaf(38, 78, 14, 3.4, -90), ...leaf(38, 76, 10, 2.8, -40), ...leaf(38, 76, 10, 2.8, -140),
  ...form(box(31, 26, 14, 10.6), pillar(38, 7, 0.2), { angle: 90, gap: 1.3, thick: 1.2, step: 4 }), ...form(oval(38, 26, 8.6, 2.6)), ...form(blob('32,24! 33,17 38,14 43,17 44,24! 38,26', 0.34), ball(38, 20, 6), { angle: 0, gap: 1.3 }), ...form(poly([33, 17.6], [33, 22], [24, 21.6], [24, 18]), () => 0.4, { angle: 0, gap: 1.3 }),
  fine(fill(PAPER, ...([[18, 19], [14, 14], [13, 24], [8, 19], [7, 10], [6, 28], [1, 15], [1, 24]] as const).map(([x, y]) => oval(x, y, 1)))),
];

const acorn = (x: number, y: number, s: number, t: number): Part[] => {
  const to = (d: string) => place(d, x, y, s, t);
  const nut = to(blob('-15,2! 15,2! 16,14 11,27 3,33 0,38! -3,33 -11,27 -16,14'));
  const cap = to(blob('-19,4! -18,-7 -9,-14 0,-16 9,-14 18,-7 19,4! 10,7.6 0,8.6 -10,7.6'));
  const c = Math.cos((t * Math.PI) / 180), sn = Math.sin((t * Math.PI) / 180);
  const across = (px: number, py: number) => ((px - x) * c + (py - y) * sn) / s;
  return [
    ...form(nut, (px, py) => clamp(0.18 + (across(px, py) + 1) / 15), { angle: t + 90, gap: 1.6, thick: 1.4, step: 3 }, 1.1),
    ...limb([[0, -15], [1, -22], [4, -28]].map(([a, b]) => { const [p, q] = [x + s * (a! * c - b! * sn), y + s * (a! * sn + b! * c)]; return `${p.toFixed(1)},${q.toFixed(1)}`; }).join(' '), () => 2.2 * s),
    ...form(cap, undefined, {}, 1.1), fine(hatch(cap, (px, py) => clamp(0.5 + across(px, py) / 26), { angle: t + 42, gap: 2.3, thick: 1.3, bend: 3 })), fine(hatch(cap, (px, py) => clamp(0.5 + across(px, py) / 26), { angle: t - 42, gap: 2.3, thick: 1.3, bend: 3 })),
  ];
};
const OAK = '0,0! 6,-5 8,-13 15,-14 18,-7 24,-9 27,-19 35,-19 38,-10 44,-11 48,-18 55,-15 56,-7 65,-5 68,0 65,5 56,7 55,15 48,18 44,11 38,10 35,19 27,19 24,9 18,7 15,14 8,13 6,5';
const oak = (x: number, y: number, s: number, t: number): Part[] => {
  const to = (d: string) => place(d, x, y, s, t);
  return [...form(to(blob(OAK, 0.4)), (px, py) => { const v = -(px - x) * Math.sin((t * Math.PI) / 180) + (py - y) * Math.cos((t * Math.PI) / 180); return v > 0 ? 0.85 : clamp(0.2 + v / 60); }, { angle: t + 40, gap: 1.8, thick: 1.2 }, 1.05), stroke(INK, 1.1, to('M-6 0L64 0')), stroke(INK, 0.8, to('M10 0L14 -9M10 0L14 9M24 0L31 -14M24 0L31 14M40 0L50 -12M40 0L50 12'))];
};
export const ACORN = (): Drawing => [...oak(50, 38, 0.86, -28), ...oak(48, 40, 0.86, 208), ...oak(50, 36, 0.62, -92), ...acorn(66, 56, 0.98, -16), ...acorn(34, 60, 1.06, 14)];

const tier = (y: number, half: number, high: number, seed: number): Part[] => {
  const n = Math.round(half / 4.4);
  const edge = times(n * 2 + 1, (i) => { const k = i / (n * 2); const x = 50 - half + 2 * half * k; const dip = Math.sin(k * Math.PI) * 5; return `${x.toFixed(1)},${(y + dip + (i % 2 === 0 ? 3 + (i * seed) % 2 : -3.4)).toFixed(1)}!`; });
  const d = blob([`${50 + half * 0.62},${y - high * 0.42}`, `50,${y - high}!`, `${50 - half * 0.62},${y - high * 0.42}`, ...edge].join(' '), 0.3);
  return [fill(PAPER, d), hairs(d, (x, py) => clamp(0.36 + (x - 46) / (half * 1.5) + (y - high * 0.45 - py) / (high * 1.6)), (x) => 90 - (x - 50) * 1.5, { long: 6.4, thick: 1.9, gap: 2.9, seed }), stroke(INK, 1, d)];
};
export const PINE = (): Drawing => [
  ...form(blob('45,82! 55,82! 55,94 60,100! 40,100! 45,94', 0.3), (x) => clamp(0.3 + (x - 46) / 10), { angle: 88, gap: 1.4, thick: 1.2 }), ground(100.6, 24, 78),
  ...tier(84, 34, 31, 1), ...tier(66, 28.6, 29, 2), ...tier(48, 22.6, 26, 3), ...tier(31, 16.6, 23, 4), ...tier(14, 10.6, 19, 5),
];

/** Long feathers from the edge of a wing, the outermost first in the list and last to be drawn. */
const quills = (list: readonly (readonly [number, number, number, number])[], wide: number, bend: number): Part[] => list.map(([x, y, tx, ty]) => lock(x, y, Math.hypot(tx - x, ty - y), wide, (Math.atan2(ty - y, tx - x) * 180) / Math.PI, bend, 1)).reverse().flat();
const NAPE = blob('94,32! 89,25 82,23 74,26 62,36 50,47 38,58! 50,56 62,50 72,42 78,36 85,34', 0.36);
export const SWALLOW = (): Drawing => [
  // The far wing, the fork of the tail, the near wing over the back.
  ...quills([[82, 4, 68, -26], [81, 8, 63, -13], [80, 12, 60, -2], [79, 16, 58, 7], [78, 20, 57, 15], [76, 25, 57, 23], [74, 30, 58, 30]], 2.8, -2), ...form(blob('80,32 87,17 85,4 77,-9! 78,6 74,18 68,33!', 0.34), () => 0.95, { angle: 100, gap: 1.5, thick: 1.35 }),
  ...lock(46, 54, 46, 2.7, 152, -7, 1), ...lock(48, 58, 48, 2.7, 128, 6, 1), ...lock(47, 56, 24, 3, 144, 0, 1), ...lock(48, 57, 24, 3, 136, 0, 1),
  ...form(blob('94,32! 88,25 80,24 70,30 58,40 44,54! 47,62 58,61 70,56 80,47 86,39', 0.36), (x, y) => clamp((y - 0.2 * x - 34) / 14), { angle: -36, gap: 1.6, thick: 1.1, bend: 4 }, 1.1),
  ...form(NAPE, () => 0.97, { angle: -40, gap: 1.35, thick: 1.3, bend: -3 }, 1), fill(INK, blob('92,33! 86,36 83,40 87,40')), fill(PAPER, oval(85.6, 29.4, 1.6)), fill(INK, oval(85.8, 29.5, 0.8)),
  ...quills([[46, 8, 2, -8], [47, 11, 8, 5], [49, 15, 15, 15], [51, 19, 22, 24], [53, 24, 29, 33], [55, 29, 35, 41], [58, 34, 41, 47], [61, 38, 47, 52]], 3.2, -3), ...form(blob('74,37 67,20 55,8 36,1! 44,10 50,20 56,34 64,46!', 0.34), () => 0.96, { angle: 50, gap: 1.5, thick: 1.35, bend: 4 }, 1.05),
];

const globe = (x: number, y: number, r: number): Part[] => [...form(oval(x, y, r, r * 0.97), ball(x, y, r, r, -0.02, 1.15), { angle: 40, gap: 1.75, bend: r * 0.36, thick: 1.4 }, 1.15), fine(fill(INK, ...times(22, (i) => { const [px, py] = polar(x - r * 0.12, y - r * 0.12, r * 0.78 * Math.sqrt((i + 0.6) / 22), i * 137.5); return oval(px, py, 0.6); })))];
export const CITRUS = (): Drawing => [
  ...leaf(40, 16, 46, 12, -16, false, 2), ...leaf(36, 16, 32, 9, -150, false, 2), ...globe(37, 50, 35), ...limb('38,22 39,15 36,8', () => 2), ...form(blob('38,18! 41,22 47,23 42,26 41,31! 38,27 33,30! 34,25 29,23! 35,22'), () => 0.6, { gap: 1.3 }, 0.8),
  // The cut half in front.
  ...form(oval(72, 68, 29), () => 0.75, { angle: 45, gap: 1.6, thick: 1.1 }, 1.15), ...form(oval(72, 68, 26)), 
  ...times(9, (i) => form(place(blob('0,-3.4! 6.8,-19 4,-23.4 -4,-23.4 -6.8,-19', 0.26), 72, 68, 1, i * 40 + 8), (x, y) => clamp(0.35 + (x + y - 140) / 90), { angle: i * 40 + 98, gap: 1.9, thick: 1 }, 0.85)).flat(), fill(PAPER, oval(72, 68, 2)),
];

export const CHERRIES = (): Drawing => [
  ...leaf(56, 4, 48, 13, 22, true, 1.9),
  ...([[28, 71, 24], [73, 77, 23]] as const).flatMap(([x, y, r]) => { const d = blob(`${x},${y - r * 0.78} ${x + r * 0.5},${y - r * 0.96} ${x + r},${y - r * 0.3} ${x + r * 0.84},${y + r * 0.56} ${x},${y + r} ${x - r * 0.84},${y + r * 0.56} ${x - r},${y - r * 0.3} ${x - r * 0.5},${y - r * 0.96}`); return [...form(d, (px, py) => clamp(0.42 + ((px - x) + (py - y)) / r / 1.5), { angle: 44, gap: 1.7, bend: 9, thick: 1.6 }, 1.15), stroke(INK, 0.9, curve(`${x - 7},${y - r * 0.74} ${x + 1},${y - r * 0.56} ${x + 8},${y - r * 0.76}`)), fine(fill(PAPER, blob(`${x - r * 0.62},${y - r * 0.16} ${x - r * 0.42},${y - r * 0.5} ${x - r * 0.24},${y - r * 0.4} ${x - r * 0.42},${y - r * 0.1} ${x - r * 0.5},${y + r * 0.2}`)))]; }),
  ...limb('55,3 44,22 32,38 28,58', taper(2, 1.5), { gap: 1.8 }), ...limb('56,4 62,24 68,42 72,64', taper(2, 1.5), { gap: 1.8 }), ...form(blob('49,-1! 59,-3! 62,5 57,8 50,6', 0.3), () => 0.7, { angle: 20, gap: 1.3 }),
];

export const POT = (): Drawing => [
  ...[0, 1, 2].flatMap((i) => wire(1.7, curve(`${34 + i * 15},22 ${29 + i * 15},14 ${37 + i * 15},7 ${32 + i * 15},-3`))),
  ...[1, 0].flatMap((m) => { const h = limb('80,56 96,54 98,66 82,70', () => 3, { gap: 1.7 }); return m === 1 ? h : flip(h); }),
  ...form(sym('50,46! 86,46! 86,80 82,92 72,97! 50,98!', 0.24), pillar(50, 36, 0), { angle: 90, gap: 1.8, thick: 1.6, step: 8 }, 1.2), fine(hatch(sym('50,46! 86,46! 86,80 82,92 72,97! 50,98!', 0.24), (_, y) => clamp((y - 80) / 18), { angle: 0, gap: 1.7, thick: 1.3 })), fine(fill(PAPER, blob('23,54! 27,54! 27,72 30,86! 24,80', 0.3))),
  ...form(sym('50,28 66,30 82,37 88,44! 50,46!', 0.34), (x, y) => clamp((x - 48) / 46 + (y - 40) / 30), { angle: 0, gap: 1.6, bend: -5 }, 1.1), ...form(blob('10,43! 90,43! 91,46 90,49! 10,49! 9,46'), (x) => clamp((x - 40) / 60), { angle: 90, gap: 1.6 }, 1.1),
  ...form(blob('46,30! 47,25 44,22 46,18 54,18 56,22 53,25 54,30!', 0.34), ball(50, 23, 7), { angle: 0, gap: 1.3 }),
];

const hex = (x: number, y: number, r: number) => poly(...times(6, (i) => polar(x, y, r, i * 60 - 90)));
const CELLS = [[33, 16, 0], [54, 16, 1], [75, 16, 0], [22.5, 34, 1], [43.5, 34, 1], [64.5, 34, 0], [85.5, 34, 1], [33, 52, 0], [54, 52, 1], [75, 52, 1], [43.5, 70, 1], [64.5, 70, 0]] as const;
export const HONEY = (): Drawing => [
  // Honey runs from the lowest cells.
  ...form(blob('34,72! 42,80 41,92 45,96 49,91 49,82 55,79 58,84 59,99 63,103 67,98 66,84 74,72! 54,62', 0.34), (x) => clamp((x - 44) / 30), { angle: 88, gap: 1.6 }, 1.1), fine(fill(PAPER, blob('44,84 45.4,84 45.4,91 44,91'), blob('61,86 62.6,86 62.6,97 61,97'))),
  ...CELLS.flatMap(([x, y]) => form(hex(x, y, 13), undefined, {}, 1.2)),
  ...CELLS.flatMap(([x, y, full]) => (full === 1 ? [...form(hex(x, y, 9.4), (px, py) => clamp(0.2 + (px - x + py - y) / 14), { angle: 45, gap: 1.5, thick: 1.3, bend: 2 }, 0.9), fine(stroke(INK, 0.8, curve(`${x - 5},${y + 0.6} ${x - 4},${y - 4} ${x + 1},${y - 5.4}`)))] : [...form(hex(x, y, 9.4), (px, py) => clamp(1.1 + (y - 3 - py) / 12 - (px - x) / 26), { angle: 0, gap: 1.35, thick: 1.3 }, 0.9)])),
];

/** A feathery leaf: narrow stalk, then lobes that shorten towards the tip. */
const frond = (x: number, y: number, long: number, turn: number): Part[] => {
  const side = times(6, (i) => { const [t, w] = [0.24 + i * 0.13, 17 * (1 - i * 0.13) * (i === 0 ? 0.72 : 1)]; return `${long * t - 1},1.6! ${long * t + 3},${w * 0.62} ${long * t + 11},${w}! ${long * t + 9.4},${w * 0.42} ${long * t + 7},1.8!`; });
  const back = side.map((g) => g.split(' ').reverse().map((q) => { const bang = q.endsWith('!'); const [a, b] = q.replace('!', '').split(','); return `${a},${-Number(b)}${bang ? '!' : ''}`; }).join(' ')).reverse();
  const d = place(blob(`0,1! ${side.join(' ')} ${long * 1.16},0! ${back.join(' ')} 0,-1!`, 0.34), x, y, 1, turn);
  return [...form(d), stroke(INK, 0.9, place(`M0 0L${long * 1.08} 0${times(6, (i) => `M${long * (0.24 + i * 0.13)} 0L${long * (0.24 + i * 0.13) + 8} ${11 - i * 1.4}M${long * (0.24 + i * 0.13)} 0L${long * (0.24 + i * 0.13) + 8} ${-11 + i * 1.4}`).join('')}`, x, y, 1, turn))];
};
const ROOT = blob('68,33 76,40 75,50 62,62 44,78 26,92 6,103! 16,84 30,66 43,48 56,35', 0.36);
export const CARROT = (): Drawing => [
  ...frond(70, 38, 46, -112), ...frond(72, 40, 46, -2), ...frond(70, 38, 54, -56),
  ...form(ROOT, (x, y) => clamp(0.2 + (x + y * 0.86 - 104) / 26), { angle: 48, gap: 1.8, thick: 1.4, bend: 3 }, 1.15),
  stroke(INK, 1.1, curve('50,42 55,46 57,52'), curve('63,60 60,57 58,57'), curve('38,55 43,58 45,64'), curve('48,73 45,69 43,69'), curve('25,73 29,75 31,80'), curve('33,86 31,83 29,83'), curve('62,36 65,39 66,43'), curve('17,85 20,87 21,90')), ...form(blob('60,34 66,30 75,33 78,41 73,46 68,40', 0.36), () => 0.7, { angle: 48, gap: 1.4 }),
];

const small = (x: number, y: number, s: number, m: boolean): Part[] => { const to = (d: string) => place(d, x, y, s, m ? 20 : -20, m); return [...form(to(blob('0,-3! -7,-12 -2,-15 3,-9')), undefined, {}, 0.7), ...form(to(blob('2,-3! 1,-13 8,-14 8,-7')), undefined, {}, 0.7), ...form(to(blob('-10,1 -4,-4 4,-4 9,0 4,4 -4,4.4')), undefined, {}, 0.8), stroke(INK, 1.7 * s, to('M-4.4 -3.6L-4.4 3.6'), to('M-0.6 -4L-0.6 4'), to('M3.2 -3.6L3.2 3.6'))]; };
export const BEEHIVE = (): Drawing => [
  ...form(box(4, 91, 92, 6), (_, y) => clamp((y - 91) / 6), { angle: 0, gap: 1.4 }, 1.1), ...form(box(16, 97, 10, 6) + box(74, 97, 10, 6), () => 0.8, { angle: 0, gap: 1.4 }),
  // Rings of plaited straw, the widest at the foot.
  ...([[85, 42], [74, 42.6], [63, 41], [52, 38], [41, 33], [30, 26], [20, 17]] as const).flatMap(([y, w]) => {
    const d = blob(`${50 - w},${y - 5} ${50},${y - 6.4} ${50 + w},${y - 5} ${50 + w + 2.6},${y} ${50 + w},${y + 5.6} 50,${y + 6.4} ${50 - w},${y + 5.6} ${50 - w - 2.6},${y}`, 0.24);
    return form(d, (x, py) => clamp(0.32 + (x - 46) / (w * 2) + (py - y) / 16), { angle: 118, gap: 2.1, thick: 1.4, bend: 1.4, step: 3 }, 1.05);
  }),
  ...form(sym('50,6 56,8 59,13 58,16! 50,17!', 0.36), ball(50, 12, 9), { angle: 0, gap: 1.4 }),
  fill(INK, 'M38 91V80A12 12.6 0 0 1 62 80V91Z'), stroke(PAPER, 1.6, 'M36.4 91V80A13.6 14 0 0 1 63.6 80V91'), stroke(INK, 0.8, 'M35 91V80A15 15.4 0 0 1 65 80V91'),
  ...small(12, 30, 1, false), ...small(88, 22, 0.9, true), ...small(50, 86, 0.7, false),
];
