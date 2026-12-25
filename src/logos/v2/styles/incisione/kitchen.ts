/** What is eaten, and what it is eaten with. */
import { hash01 } from '../../../../engine/rng';
import { blob, box, curve, fill, fine, oval, place, polar, stroke, times, type Drawing, type Part } from '../../pen';
import { bay, flip, pillar } from './honours';
import { ball, both, clamp, form, hatch, INK, limb, lines, lock, PAPER, poly, sym, taper, turned, wire } from './kit';


const berry = (x: number, y: number, s: number, t: number): Part[] => {
  const to = (d: string) => place(d, x, y, s, t);
  const d = to(blob('0,-30 14,-34 29,-27 33,-10 25,12 11,30 0,38 -11,30 -25,12 -33,-10 -29,-27 -14,-34'));
  const seeds = [-20, -9, 2, 13, 24].flatMap((sy, r) => { const half = [27, 27, 22, 16, 8][r]!; const n = [5, 6, 5, 4, 2][r]!; return times(n, (i) => [(n === 1 ? 0 : ((i / (n - 1)) * 2 - 1)) * half, sy + Math.abs((i / Math.max(1, n - 1)) * 2 - 1) * -2] as const); });
  return [
    ...form(d, (px, py) => clamp(0.22 + ((px - x) + (py - y) * 0.8) / (52 * s)), { angle: 42 + t, gap: 1.8, bend: 10, thick: 1.5, step: 5 }, 1.15),
    fill(PAPER, ...seeds.map(([a, b]) => to(oval(a, b, 2.9, 3.7)))), fill(INK, ...seeds.map(([a, b]) => to(blob(`${a},${b - 2.4}! ${a + 1.5},${b + 0.6} ${a},${b + 2.2} ${a - 1.5},${b + 0.6}`)))),
    ...[-62, -20, 24, 66, 104, -104].flatMap((a) => bay(...(to('M0 -31L0 0').match(/M(\S+) (\S+)L/)!.slice(1, 3).map(Number) as [number, number]), 20 * s, 5.6 * s, a + 90 + t + (a > 0 ? -4 : 4), 5)),
  ];
};
export const STRAWBERRY = (): Drawing => [...limb('62,22 60,10 50,2', taper(1.6, 2.4)), ...berry(66, 46, 0.86, -22), ...limb('33,34 36,18 46,2', taper(1.8, 2.4)), ...berry(36, 62, 1.04, 12)];

const FRUIT = sym('50,36 64,38 74,50 77,68 72,86 60,97 50,99');
export const PINEAPPLE = (): Drawing => [
  ...([[0, 46, 7], [-17, 42, 6.6], [17, 42, 6.6], [-34, 37, 6.2], [34, 37, 6.2], [-52, 32, 5.6], [52, 32, 5.6], [-70, 25, 5], [70, 25, 5]] as const).slice().reverse().flatMap(([a, l, w]) => lock(50 + a * 0.12, 39, l, w, a - 90, a * 0.14, 3)), ...[-26, 0, 26].flatMap((a) => lock(50 + a * 0.2, 42, 22, 5.4, a - 90, a * 0.1, 2)),
  ...form(FRUIT, undefined, {}, 1.2), fine(hatch(FRUIT, (x, y) => clamp((x - 48) / 34 + (y - 68) / 70), { angle: 0, gap: 1.7, thick: 1.2, bend: 5, step: 5 })),
  { ...stroke(INK, 1.15, ...times(9, (i) => curve(`${8 + i * 11},32 ${22 + i * 10.4},62 ${40 + i * 9},104`)), ...times(9, (i) => curve(`${92 - i * 11},32 ${78 - i * 10.4},62 ${60 - i * 9},104`))), inside: FRUIT },
  { ...fill(INK, ...times(7, (r) => times(7, (c) => { const y = 43 + r * 8.6; const x = 50 + (c - 3 + (r % 2) * 0.5) * 10.6; return blob(`${x - 2.4},${y + 0.4} ${x},${y - 1.6} ${x + 2.4},${y + 0.4} ${x},${y + 1.6}`); }).join(''))), inside: FRUIT, fine: true },
];

const pomo = (x: number, y: number, r: number): Part[] => {
  const d = blob(`${x},${y - r * 0.74} ${x + r * 0.5},${y - r * 0.86} ${x + r * 0.96},${y - r * 0.42} ${x + r},${y + r * 0.16} ${x + r * 0.7},${y + r * 0.7} ${x},${y + r * 0.86} ${x - r * 0.7},${y + r * 0.7} ${x - r},${y + r * 0.16} ${x - r * 0.96},${y - r * 0.42} ${x - r * 0.5},${y - r * 0.86}`);
  const top = y - r * 0.62;
  return [
    ...form(d, (px, py) => clamp(0.3 + (px - x + (py - y) * 1.1) / r / 1.5), { angle: 38, gap: 1.8, bend: r * 0.4, thick: 1.6, step: 5 }, 1.2),
    fine(stroke(INK, 0.9, curve(`${x - 2},${top + 2} ${x - r * 0.62},${y - r * 0.3} ${x - r * 0.62},${y + r * 0.42}`), curve(`${x + 2},${top + 2} ${x + r * 0.62},${y - r * 0.3} ${x + r * 0.6},${y + r * 0.4}`), curve(`${x},${top + 6} ${x + 1},${y} ${x},${y + r * 0.5}`))),
    fine(fill(PAPER, place(blob('-3,0 0,-7 3,0 0,7'), x - r * 0.76, y - r * 0.12, r / 36, 14))),
    ...[10, 62, 118, 170, 226, 314].flatMap((a) => lock(x, top, r * (a > 200 ? 0.46 : 0.68), r * 0.1, a, a < 90 || a > 270 ? 5 : -5, 1)), ...limb(`${x},${top + 1} ${x - 1},${top - r * 0.3} ${x + r * 0.2},${top - r * 0.52}`, taper(r * 0.07, r * 0.09)),
  ];
};
export const TOMATO = (): Drawing => [...pomo(74, 42, 27), ...pomo(38, 62, 38)];

const bean = (x: number, y: number, s: number, t: number): Part[] => {
  const to = (d: string) => place(d, x, y, s, t);
  const c = Math.cos((t * Math.PI) / 180), n = Math.sin((t * Math.PI) / 180);
  const at = (px: number, py: number): [number, number] => [((px - x) * c + (py - y) * n) / s, (-(px - x) * n + (py - y) * c) / s];
  return [
    ...form(to(oval(0, 0, 20, 28)), (px, py) => { const [u, v] = at(px, py); return clamp(0.28 + Math.abs(u) / 34 + ((px - x) + (py - y)) / (70 * s) + (v * v) / 4000); }, { angle: t + 90, gap: 1.75, bend: 5, thick: 1.55, step: 5 }, 1.2),
    fill(PAPER, to(blob('1,-28! 6,-14 -1,-3 4,10 1,28! -5,14 -7,2 -1,-12'))), fill(INK, to(blob('1,-28! 3.4,-14 -3.2,-1 1.6,12 1,28! -3.4,14 -7,1 -1,-13'))),
  ];
};
export const COFFEEBEAN = (): Drawing => [...bay(52, 40, 50, 12, -62, 11, -1), ...bay(48, 40, 48, 11, -128, 11), ...bean(68, 44, 0.98, 34), ...bean(28, 54, 0.98, -30), ...bean(54, 76, 1.04, 74)];

const fold = (a: number, w: number, l: number): Part[] => {
  const [x, y] = polar(50, 82, 46 - Math.abs(a) * 0.05, a - 90);
  const d = place(blob(`${-l},${-w * 0.8} ${-l * 0.2},${-w * 1.04} ${l},${-w * 0.86} ${l * 1.1},0 ${l * 0.86},${w * 0.8} 0,${w} ${-l * 0.86},${w * 0.8} ${-l * 1.1},0`), x, y, 1, a * 1.12);
  return [...form(d, (px, py) => clamp(0.08 + ((px - x) * Math.sin((a * Math.PI) / 180) * -1 + (py - y) * Math.cos((a * Math.PI) / 180)) / (w * 1.3) + Math.abs(a) / 400 + (px - 40) / 200), { angle: a * 1.12 + 84, gap: 1.75, thick: 1.4, bend: a < 0 ? 2.4 : -2.4, step: 4 }, 1.1), fine(stroke(INK, 0.7, place(curve(`${-l * 0.5},${-w * 0.7} ${-l * 0.62},${-w * 0.1} ${-l * 0.4},${w * 0.5}`), x, y, 1, a * 1.12), place(curve(`${l * 0.4},${-w * 0.76} ${l * 0.56},${-w * 0.3} ${l * 0.5},${w * 0.1}`), x, y, 1, a * 1.12)))];
};
export const CROISSANT = (): Drawing => [
  ...([[96, 8, 9], [-96, 8, 9], [78, 12.6, 11], [-78, 12.6, 11], [56, 17.6, 13], [-56, 17.6, 13], [30, 22, 15], [-30, 22, 15], [0, 25.6, 16]] as const).flatMap(([a, w, l]) => fold(a, w, l)),
];

const BUN = sym('50,4 72,7 90,20 95,38! 50,40!', 0.34);
const LETTUCE = blob(`2,44! 5,39! 95,39! 98,44 ${times(9, (i) => `${94 - i * 11},${i % 2 === 0 ? 61 : 51} ${89 - i * 11},${i % 2 === 0 ? 59 : 53}`).join(' ')} 3,52`, 0.36);
export const BURGER = (): Drawing => [
  ...form(blob('8,78! 92,78! 92,86 84,93 50,95 16,93 8,86', 0.3), (x, y) => clamp((x - 40) / 60 + (y - 84) / 14), { angle: 0, gap: 1.6, thick: 1.3 }, 1.15),
  ...form(blob('6,64! 94,64! 97,71 93,79! 7,79! 3,71', 0.34), (x, y) => clamp(0.72 + (x - 50) / 160 + (y - 70) / 40), { angle: 78, gap: 1.5, thick: 1.5, step: 5 }, 1.1), fine(fill(PAPER, ...times(14, (i) => oval(9 + i * 6.3, 68 + hash01(i, 4) * 7, 0.9, 0.6)))),
  ...form(poly([4, 58], [96, 58], [94, 64], [78, 66], [70, 76], [60, 66], [34, 66], [28, 71], [20, 65], [6, 64])), fine(hatch(poly([4, 58], [96, 58], [94, 64], [78, 66], [70, 76], [60, 66], [34, 66], [28, 71], [20, 65], [6, 64]), (x) => clamp((x - 66) / 34), { angle: 0, gap: 1.6 })),
  ...form(blob('7,51! 93,51! 96,56 93,60! 7,60! 4,56'), () => 1, { angle: 0, gap: 0.9, thick: 1.4 }), ...form(LETTUCE, (x, y) => clamp((y - 44) / 14 + (x - 50) / 200), { angle: 86, gap: 2, thick: 1.1, step: 3 }, 1.1),
  ...form(BUN, (x, y) => clamp((x - 44) / 56 + (y - 24) / 34), { angle: 0, gap: 1.75, bend: -7, thick: 1.45, step: 5 }, 1.2),
  ...([[30, 19, -30], [44, 12, 10], [59, 14, 40], [50, 23, -14], [37, 28, 24], [70, 22, 10], [64, 30, -30], [22, 30, 30], [80, 31, 40]] as const).flatMap(([x, y, t]) => form(place(blob('0,-3 1.9,0.6 0,2.4 -1.9,0.6'), x, y, 1.05, t + 60), undefined, {}, 0.8)),
];

const swirl = (y: number, w: number, h: number): Part[] => form(blob(`${50 - w},${y} ${50 - w * 0.7},${y - h * 0.72} ${50 + w * 0.3},${y - h * 0.86} ${50 + w * 0.94},${y - h * 0.56} ${50 + w * 1.02},${y - h * 0.06} ${50 + w * 0.6},${y + h * 0.36} 50,${y + h * 0.46} ${50 - w * 0.72},${y + h * 0.4}`), (x, py) => clamp((x - 48) / w / 1.5 + (py - y + h * 0.2) / h), { angle: 16, gap: 1.7, bend: -5, thick: 1.4, step: 4 }, 1.15);
export const CUPCAKE = (): Drawing => [
  ...form(poly([18, 62], [82, 62], [73, 99], [27, 99]), undefined, {}, 1.15), ...times(9, (i) => { const [a, b] = [18 + (i * 64) / 9, 27 + (i * 46) / 9]; return fine(fill(INK, poly([a + 4.2, 62], [a + 7.1, 62], [b + 5.1, 99], [b + 3.2 - i * 0.12, 99]))); }), fine(hatch(poly([18, 62], [82, 62], [73, 99], [27, 99]), (x) => clamp((x - 56) / 26), { angle: 0, gap: 1.7, thick: 1.1 })),
  ...form(blob(`14,60 ${times(9, (i) => `${17 + i * 8.2},${i % 2 === 0 ? 67 : 64}`).join(' ')} 86,60 70,52 30,52`)), ...swirl(54, 36, 17), ...swirl(40, 28, 16), ...swirl(27, 19, 14),
  ...wire(1.3, curve('51,6 54,-3 62,-8')), ...form(oval(50, 13, 8.4, 8), ball(50, 13, 8.4, 8, 0.3, 1.1), { angle: 42, gap: 1.4, bend: 3, step: 2 }, 1.1), fine(fill(PAPER, oval(46.6, 9.8, 1.6, 2))),
  fine(stroke(INK, 1.5, ...([[30, 48, 40], [44, 52, -30], [66, 50, 20], [36, 34, -40], [56, 38, 30], [46, 24, 10], [60, 26, -36]] as const).map(([x, y, t]) => place('M-1.6 0L1.6 0', x, y, 1, t)))),
];

export const NOODLES = (): Drawing => [
  // Sticks behind, lifting a lock of noodles.
  ...turned(form(poly([48.6, -34], [51.4, -34], [51, 40], [49, 40]), (x) => clamp((x - 49) / 2), { angle: 88, gap: 1.1, thick: 0.9 }, 1), 40, 50, 40), ...turned(form(poly([48.6, -34], [51.4, -34], [51, 40], [49, 40]), (x) => clamp((x - 49) / 2), { angle: 88, gap: 1.1, thick: 0.9 }, 1), 50, 50, 40),
  ...[0, 1].flatMap((i) => wire(1.6, curve(`${16 + i * 13},30 ${11 + i * 13},21 ${19 + i * 13},13 ${14 + i * 13},3`))),
  ...form(oval(50, 50, 48, 12), () => 0.5, { angle: 0, gap: 1.6, thick: 1, step: 8 }, 1.15), ...form(oval(50, 50.6, 43.6, 9.4), () => 0.9, { angle: 0, gap: 1.4, thick: 1, step: 8 }),
  ...times(7, (i) => wire(2, curve(`${10 + i * 7},50 ${17 + i * 7},${43 - (i % 2) * 2} ${27 + i * 7},45 ${32 + i * 7},52 ${40 + i * 6},${56 - (i % 3)}`))).flat(), ...times(5, (i) => wire(2, curve(`${46 + i * 4},53 ${50 + i * 3},40 ${58 + i * 2.6},${26 + i * 1.6} ${62 + i * 3},${21 + i * 2.4}`))).flat(),
  // Half an egg, a slice of spiral cake, two leaves.
  ...form(oval(27, 47, 10.6, 7.6), (x, y) => clamp((x - 26) / 18 + (y - 46) / 14), { angle: 30, gap: 1.5, thick: 0.9 }, 1.1), ...form(oval(27, 46.6, 4.8, 3.8), () => 0.7, { angle: 40, gap: 1.3 }), ...bay(82, 52, 22, 5, -52, 6), ...bay(84, 53, 18, 4.6, -20, 6),
  ...form('M2 51C4 78 22 92 34 95L66 95C78 92 96 78 98 51C90 66 10 66 2 51Z', (x, y) => clamp((x - 38) / 60 + (y - 76) / 34), { angle: 0, gap: 1.75, thick: 1.45, bend: 7, step: 6 }, 1.2),
  ...form('M5 64C20 76 80 76 95 64L92 71.6C78 82 22 82 8 71.6Z'), fine(stroke(INK, 1, ...times(8, (i) => { const x = 14 + i * 9.6; const y = 71.6 + 4.4 * Math.sin(((x - 6) / 88) * Math.PI); return curve(`${x - 1.4},${y + 2} ${x},${y - 2.6} ${x + 4},${y - 1.8} ${x + 3.4},${y + 1.4} ${x + 1.4},${y}`); }))),
  ...form(box(33, 94, 34, 5), (x) => clamp((x - 40) / 30), { angle: 90, gap: 1.6 }, 1.1),
];

const CARAPACE = sym('50,40 62,38 76,42 86,52 84,64 74,75 60,82 50,83', 0.36);
const claw = (): Part[] => [
  ...limb('78,54 92,48 93,36', taper(4.4, 4), { gap: 1.7 }),
  ...form(blob('88,38! 82,28 82,14 90,3 101,-4! 98,8 97,14! 103,10 107,2! 111,14 108,28 100,37 96,40!', 0.36), (x, y) => clamp((x - 88) / 24 + (y - 16) / 40), { angle: 60, gap: 1.6, thick: 1.4, bend: 4, step: 3 }, 1.15), fine(stroke(INK, 1.1, 'M97 14L95.6 20')), fine(fill(INK, oval(90, 14, 1), oval(89, 22, 1), oval(94, 27, 1))),
];
const crabLeg = (d: string): Part[] => limb(d, taper(3.1, 0.5, 1.2), { gap: 1.8 });
export const CRAB = (): Drawing => [
  ...[crabLeg('80,60 96,56 108,68'), crabLeg('80,66 95,68 104,82'), crabLeg('74,72 88,78 93,93'), crabLeg('68,78 78,88 78,101'), claw()].flatMap((l) => [...l, ...flip(l)]),
  ...[1, -1].flatMap((m) => [...limb(`${50 + m * 9},42 ${50 + m * 10},35 ${50 + m * 11},30`, () => 1.5), ...form(oval(50 + m * 11.4, 28, 3.6)), fill(INK, oval(50 + m * 11, 27.6, 1.9)), fill(PAPER, oval(50 + m * 11 - 0.7, 26.8, 0.6))]),
  ...form(CARAPACE, (x, y) => clamp(0.04 + (x - 46) / 60 + (y - 60) / 30), { angle: 0, gap: 1.75, bend: -8, thick: 1.45, step: 4 }, 1.2), stroke(INK, 1, lines('54,52 60,55 60,62'), lines('66,50 72,54 76,60'), curve('42,74 50,77 58,74')), fine(fill(INK, both('70,46 71.6,47 70,48 68.6,47'), oval(50, 47, 1), oval(45, 45.6, 0.8), oval(55, 45.6, 0.8), oval(50, 66, 1), oval(44, 67, 0.8), oval(56, 67, 0.8))),
];

const GRIP = '55,50 54,64 56,84 59.6,98 56,107 50,109 44,107 40.4,98 44,84 46,64 45,50';
const scroll = (): Part[] => [fine(stroke(INK, 0.8, sym('50,76 52.6,84 55.4,97 53,103 50,104'))), ...bay(50, 101, 13, 3, -90, 5), stroke(INK, 0.8, 'M46.4 60L53.6 60', 'M46.4 62.6L53.6 62.6')];
const FORK = blob(`38,-6! 41.4,-6! 42.4,16 43.6,20 45,16 45.4,-7! 49,-7! 49.2,17 50,20 50.8,17 51,-7! 54.6,-7! 55,16 56.4,20 57.6,16 58.6,-6! 62,-6! 63,20 60,33 54,41 ${GRIP} 46,41 40,33 37,20`, 0.3);
const KNIFE = blob(`46,48! 45,10 47,-8! 55,-4 60,10 60,32 56,46! ${GRIP}`, 0.3);
export const CUTLERY = (): Drawing => [
  ...turned([...form(KNIFE, (x, y) => clamp(0.08 + (x - 46) / 16 + (y > 48 ? 0.12 : 0)), { angle: 86, gap: 1.5, thick: 1.3, step: 6 }, 1.15), stroke(INK, 0.9, curve('54.6,-2 56,14 55,44')), ...form(blob('43.6,46! 57.4,46! 58,49 57,52! 44,52! 43,49'), pillar(50, 7, 0.2), { angle: 90, gap: 1.3 }), ...scroll()], 36, 50, 54),
  ...turned([...form(FORK, (x, y) => clamp(0.05 + (x - 47) / 18 + (y > 20 && y < 40 ? (y - 24) / 40 : 0)), { angle: 88, gap: 1.5, thick: 1.3, step: 5 }, 1.15), ...scroll()], -36, 50, 54),
];

