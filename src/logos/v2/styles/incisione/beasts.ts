/** Beasts under the burin: heads from the front or the side, whole bodies where the shape is what tells. */
import { hash01 } from '../../../../engine/rng';
import { blob, curve, fill, fine, mirrored, oval, stroke, times, type Drawing, type Part } from '../../pen';
import { ball, both, clamp, form, ground, hairs, hatch, INK, limb, lines, lock, PAPER, sym, taper } from './kit';

const flip = (parts: readonly Part[]): Part[] => parts.map((p) => ({ ...p, d: mirrored(p.d), ...(p.inside === undefined ? {} : { inside: mirrored(p.inside) }) }));

const HORSE_BODY = blob('16,100! 22,80 24,60 29,42 38,26 48,15 57,14 64,19 73,33 81,47 89,58 94,67 92,75 86,79 79,78 74,74 66,73 58,69 53,68 52,76 56,88 63,100!');
export const HORSE = (): Drawing => [
  ...form(blob('58,16 57,6 62,-2! 66,8 64,18')),
  ...form(HORSE_BODY, (x, y) => clamp(0.1 + (y > 62 && x < 62 ? (x - 26) / 34 : 0) + (x > 52 && y < 70 ? (y - 34 - (x - 52) * 0.55) / 34 : 0)), { angle: 62, gap: 1.8, thick: 1.3, bend: -5 }),
  // Jaw, cheek, the bone of the face.
  fine(hatch(blob('48,34 58,36 66,48 68,60 62,70 54,68 48,58 45,44'), ball(55, 52, 13, 19, 0.02, 1.15), { angle: 118, gap: 1.7, thick: 1.2, bend: 5 })),
  stroke(INK, 1, curve('47,40 45,50 48,61 55,68'), curve('66,47 69,55 67,64')), fine(stroke(INK, 0.8, curve('70,36 76,48 82,57'), curve('72,52 77,60 80,66'))),
  // Eye, nostril, lips.
  fill(PAPER, blob('56,32 62,28 68,32 65,37 58,37')), fill(INK, blob('57,33.4! 62,29.6 67.4,33.4! 63,36.4')), fill(PAPER, oval(61.4, 32, 0.9)), stroke(INK, 1.1, curve('54,31 60,26.4 67,28.6')),
  fill(INK, blob('85,62 89,62.6 90,67 87,68 84.4,65.6')), stroke(INK, 0.9, curve('83,61 87,59.6 91,63')), stroke(INK, 1.1, curve('92,74 86,74 80,71')),
  ...form(blob('47,17 44,7 48,-3! 54,5 55,16 51,19'), ball(48, 10, 6, 10, 0.1), { angle: 80, gap: 1.4 }),
  // The mane falls behind, lock after lock.
  ...times(10, (i) => { const t = 1 - i / 9; const h = hash01(7, i); return lock(49 - 25 * t ** 0.9, 15 + 60 * t, 27 + h * 9, 5.8, 128 - 14 * t + (h - 0.5) * 12, 10 - 4 * h, 3); }).flat(),
  ...lock(54, 12, 21, 3.8, 48, 5, 3), ...lock(51, 12, 18, 3.4, 74, 4, 2),
];

const BULL_NECK = sym('50,40 70,44 82,54 91,70 96,92! 86,98 70,102 50,103', 0.32);
const curl = (x: number, y: number, s: number, m = 1) => curve(`${x + 3 * s * m},${y + 3 * s} ${x - 3 * s * m},${y + 2.6 * s} ${x - 3 * s * m},${y - 2 * s} ${x + 1.6 * s * m},${y - 2.6 * s} ${x + 2 * s * m},${y + 0.6 * s} ${x - 0.6 * s * m},${y + 0.8 * s}`);
export const BULL = (): Drawing => [
  ...form(BULL_NECK, (x, y) => clamp(0.95 - Math.abs(x - 46) / 70 - (y - 60) / 120), { angle: 0, gap: 1.9, bend: -14, step: 6 }),
  ...[1, 0].flatMap((m) => { const horn = limb('64,27 82,30 95,20 97,2', taper(9, 0.5, 0.85), { gap: 1.7 }); return m === 1 ? horn : flip(horn); }),
  ...form(blob('69,33 80,30 92,33 100,42! 90,48 78,46 70,42'), ball(84, 38, 15, 8, 0.2), { angle: 100, gap: 1.6 }), ...form(mirrored(blob('69,33 80,30 92,33 100,42! 90,48 78,46 70,42')), ball(16, 38, 15, 8, 0.2), { angle: 80, gap: 1.6 }),
  fill(INK, both('76,37 84,35.6 92,41 84,43 77,41')),
  ...form(sym('50,14 62,15 71,22 74,33 73,45 69,57 66,68 67,80 61,91 50,95'), (x, y) => clamp((Math.abs(x - 50) - 9) / 17 + (x - 50) / 90 + (y - 60) / 160), { angle: 0, gap: 1.75, thick: 1.35, bend: 7 }, 1.1),
  // The bridge of the nose stays light.
  stroke(INK, 0.9, lines('58,40 59,52 57,64')), fine(stroke(INK, 0.7, lines('54,66 53,60 54,54'), 'M46 50Q50 52 54 50', 'M45.6 54Q50 56.4 54.4 54')),
  // Eyes under heavy lids.
  fill(INK, both('59,43! 65,39 71,41! 68,46 62,47')), fill(PAPER, oval(65.6, 42.6, 1.2), oval(33.4, 42.6, 1.2)), stroke(INK, 1.3, lines('57,41 64,35.6 72,37.4')), stroke(INK, 0.8, lines('60,49.6 66,49 70,46')),
  // Muzzle.
  ...form(sym('50,68 60,67 68,72 70,81 65,91 57,96 50,97'), (x, y) => clamp((y - 80) / 22 + (Math.abs(x - 50) - 10) / 26), { angle: 0, gap: 1.7, bend: 5 }),
  fill(INK, both('56,75 62,72 66.6,76 64,81 58,80')), stroke(INK, 1.2, lines('50,87 57,88.6 64,85')), stroke(INK, 0.9, 'M50 78V87'),
  // Curls of the forehead.
  fill(PAPER, sym('50,8 57,7 63,11 68,16 67,24 63,30 57,34 50,40', 0.34)), stroke(INK, 0.9, sym('50,8 57,7 63,11 68,16 67,24 63,30 57,34 50,40', 0.34)),
  stroke(INK, 0.95, ...([[43, 14, 1.2, 1], [57, 14, 1.2, -1], [36.6, 20, 1.05, 1], [63.4, 20, 1.05, -1], [45, 23, 1.2, 1], [55.6, 23.4, 1.2, -1], [39, 28, 0.85, 1], [61, 28, 0.85, -1], [50, 31, 1, 1]] as const).map(([x, y, size, way]) => curl(x, y, size, way))),
];

const antler = (): Part[] => [
  ...limb('72,24 80,24 86,18 88,8', taper(1.9, 0.3), { gap: 1.5 }), ...limb('76,13 72,7 69,-1 70,-9', taper(1.8, 0.3), { gap: 1.5 }),
  ...limb('56,38 61,33 70,28 76,18 76,6 80,-3 88,-9', taper(3, 0.4, 1.3), { gap: 1.5, cover: 1.1 }),
];
const NECK = sym('50,66 62,62 68,72 72,84 80,94! 71,92 70,102! 62,95 57,106! 50,97', 0.3);
export const DEER = (): Drawing => [
  ...antler(), ...flip(antler()),
  ...form(blob('62,42 72,34 86,32 95,37! 90,47 78,52 65,50'), ball(80, 42, 17, 9, 0.14), { angle: 110, gap: 1.6 }), ...form(mirrored(blob('62,42 72,34 86,32 95,37! 90,47 78,52 65,50')), ball(20, 42, 17, 9, 0.14), { angle: 70, gap: 1.6 }),
  fill(INK, both('70,43 78,38 89,37.6 82,44 72,47')), 
  fill(PAPER, NECK), hairs(NECK, (x) => clamp(0.35 + Math.abs(x - 50) / 30 + (x - 50) / 80), (x) => 90 - (x - 50) * 1.1, { long: 7, gap: 3.2, thick: 1.1 }), stroke(INK, 0.95, NECK),
  ...form(sym('50,34 59,35 65,41 66,50 62,60 58,70 56,79 50,84'), (x, y) => clamp((Math.abs(x - 50) - 6) / 13 + (x - 50) / 60 - (y - 60) / 120), { angle: 0, gap: 1.6, thick: 1.25, bend: 6 }, 1),
  fill(INK, both('57.4,50.6! 60,47 64.4,48.6! 63.6,52 60,53')), fill(PAPER, oval(61.2, 49.4, 0.9), oval(38, 49.4, 0.9)), stroke(INK, 1.1, lines('56,48.6 59.6,44.4 65,45.4')),
  fine(stroke(INK, 0.8, lines('55,54 56,64 54.4,72'), 'M50 36V44', 'M47.6 37L48.4 43', 'M52.4 37L51.6 43')),
  fill(INK, sym('50,72 55,72.4 57,75 54,79 50,80.4')), fine(fill(PAPER, blob('46,74 49,73.4 50,74.4 47,75.4'))), stroke(INK, 0.9, 'M50 80V82.6'),
];

export const ELEPHANT = (): Drawing => [
  // Far legs, all in shadow.
  ...form(blob('36,58 46,60 46,78 45,94 35,94 35,78'), () => 0.85, { angle: 0, gap: 1.6 }), ...form(blob('70,56 81,60 79,78 78,94 68,94 68,76'), () => 0.85, { angle: 0, gap: 1.6 }),
  stroke(INK, 1.5, curve('94,36 98,46 97,58')), fill(INK, blob('97,56 99,62 97,67! 95,62')),
  ...form(blob('28,24 42,16 58,13 74,15 87,23 94,36 94,52 89,64 76,69 58,71 42,69 30,60 26,42'), ball(58, 38, 38, 30, 0.02, 1.1), { angle: 78, gap: 1.9, thick: 1.35, bend: -9 }, 1.1),
  ...form(blob('76,50 88,48 94,58 92,72 91,86 92,97 78,97 79,84 74,70'), ball(84, 70, 9, 34, 0.24, 1.1), { angle: 4, gap: 1.8, bend: 3 }), ...form(blob('42,52 54,52 58,66 56,82 57,97 43,97 43,82 39,66'), ball(48, 72, 9, 36, 0.24, 1.1), { angle: 4, gap: 1.8, bend: 3 }),
  stroke(INK, 0.9, curve('79,94 82,92 85,94 88,92 91,94'), curve('44,94 47,92 50,94 53,92 56,94')),
  // Trunk, head, tusk, ear.
  ...limb('15,34 9,48 8,64 10,78 7,88 0,90', taper(8.4, 2.3, 0.8), { gap: 1.9, cover: 1.3 }),
  ...form(blob('36,12 26,8 15,13 8,24 6,38 12,50 22,56 32,54 40,44 42,26'), ball(22, 30, 20, 26, 0.02, 1.05), { angle: 70, gap: 1.8, bend: -5 }),
  ...limb('18,52 13,60 6,65 -2,64', taper(2.6, 0.3), { gap: 1.4 }),
  fill(INK, blob('14,31! 18,28.6 22,31! 18,33.6')), stroke(INK, 0.8, curve('12,28.6 17,25.6 23,28'), curve('14,36 18,37 22,35')),
  ...form(blob('33,13 46,13 55,22 57,38 52,52 43,60 37,52 33,42 28,30'), ball(42, 34, 18, 28, 0.08, 1.05), { angle: 52, gap: 1.8, bend: 7 }), stroke(INK, 0.8, curve('50,22 52,36 47,48'), curve('45,20 47,34 43,44')),
  ground(98.4, 24, 100),
];

const COW_BODY = blob('20,36 32,31 50,33 70,30 86,30 94,37 95,50 91,60 80,66 60,69 42,69 28,64 20,52');
export const COW = (): Drawing => [
  ...form(blob('32,58 40,60 39,76 38,95! 31,95! 32,78'), () => 0.8, { gap: 1.6 }), ...form(blob('74,58 82,62 79,78 80,95! 73,95! 73,78'), () => 0.8, { gap: 1.6 }),
  ...limb('93,35 99,44 98,58 99,70', taper(1.5, 1), { gap: 1.6 }), ...lock(99, 68, 14, 2.6, 92, 1, 2),
  ...form(blob('64,64 76,63 80,70 75,76 66,75 61,70'), ball(70, 68, 9, 8, 0.2), { angle: 20, gap: 1.5 }), stroke(INK, 0.9, 'M66 75V78.6', 'M70 76V79.6', 'M74 75.6V79'),
  ...form(COW_BODY, ball(56, 44, 38, 23, 0, 1), { angle: 80, gap: 1.9, thick: 1.2, bend: -6 }, 1.1),
  // Patches: the same lines, almost touching.
  ...[blob('41,33.4 54,33.4 60,41 54,52 44,54 37,45'), blob('74,30.6 86,30.6 93.4,37.6 94,48 85,47 79,40 71,37'), blob('62,60 72,54 80,60 74,68 62,70')].map((d) => ({ ...hatch(d, () => 0.95, { angle: 80, gap: 1.5, thick: 1.5, bend: -3 }), inside: d })),
  ...form(blob('82,46 92,48 96,58 92,70 91,82 93,97! 84,97! 85,82 80,68'), ball(88, 66, 7, 30, 0.12), { angle: 4, gap: 1.8, bend: 2 }), ...form(blob('22,48 32,48 36,60 32,74 31,97! 22,97! 24,80 20,64'), ball(27, 68, 7, 32, 0.12), { angle: 4, gap: 1.8, bend: 2 }),
  fill(INK, 'M84 93.4H93L93.4 97.4H83.4Z', 'M22 93.4H31L31.4 97.4H21.4Z', 'M31.4 92H38L38.4 95.4H30.6Z', 'M73 92H80L80.4 95.4H72.6Z'),
  // Neck and head.
  ...form(blob('16,30 26,26 36,32 36,46 30,60 24,62 20,54 16,44'), ball(28, 42, 12, 20, 0.06), { angle: 100, gap: 1.7, bend: 4 }),
  ...limb('19,23 19,17 23,12 28,12', taper(2.4, 0.5), { gap: 1.4 }), ...form(blob('20,24 28,19 36,21! 33,28 24,30'), ball(28, 24, 8, 5, 0.3), { angle: 110, gap: 1.4 }),
  ...form(blob('12,20 20,21 25,28 24,37 18,45 12,53 6,55 1,52 0,46 3,38 6,28'), ball(12, 36, 13, 18, 0, 1.05), { angle: 30, gap: 1.6, bend: 3 }),
  fill(INK, blob('9.4,31 12,28.6 14.6,31 12,33.4'), oval(3.4, 47, 1.2, 1.6)), stroke(INK, 0.9, curve('8.4,28.6 12,26 16,28.6'), curve('3,52 8,50 12,47')), fine(stroke(INK, 0.7, curve('8,36 6,41 7,46'))),
  ...limb('13,21 9,18 8,13 11,9', taper(2.4, 0.5), { gap: 1.4 }),
  ground(98.4, 12, 100),
];

/** Three layers of feathers under a smooth head. */
const HEAD = blob('30,34 32,20 43,10 57,8 69,12 75,19 74,30 67,38 58,46 46,50 34,48');
export const EAGLE = (): Drawing => [
  fill(PAPER, blob('32,40 66,40 72,70 66,88 44,92 24,88 18,74')),
  ...times(7, (r) => {
    const count = 6 - (r % 2);
    return times(count, (i) => {
      const [t, k] = [r / 6, (i + (r % 2) * 0.5) / 5];
      const [left, right] = [15 + 15 * t, 71 - 8 * t];
      return lock(left + (right - left) * k, 78 - 42 * t + Math.sin(k * Math.PI) * 6, 20 - 3 * t, 6.4 - 1.2 * t, 128 - 58 * k, 3 - 6 * k, 2);
    }).flat();
  }).flat(),
  ...form(HEAD), hairs(HEAD, (x, y) => clamp(0.95 - (x - 30) / 48 + (y - 26) / 60), (x, y) => 150 - (x - 34) * 0.9 + (y < 20 ? 14 : -20), { long: 6.4, gap: 2.9, thick: 1.1 }),
  ...form(blob('66,32 78,33 89,37! 82,41 72,41 64,38'), () => 0.75, { angle: 10, gap: 1.5 }),
  ...form(blob('67,13 79,13 90,17 99,28 100,44! 94,36 84,32 73,33 65,30 64,20'), ball(82, 22, 18, 14, 0, 1.15), { angle: 52, gap: 1.6, bend: -5, thick: 1.4 }, 1.1),
  // The cere, the nostril, the eye under its brow.
  stroke(INK, 0.9, curve('74,13 77,21 73,32')), fill(INK, blob('77,19.4 80.4,18.4 81,20.6 78,21.6')), stroke(INK, 0.9, curve('62,32.6 72,33 82,32')),
  fill(INK, blob('48,14! 58,15 70,20.6! 70,25 64,28 57,26 54,21')), fill(PAPER, oval(62.6, 22.4, 3)), fill(INK, oval(63.2, 22.4, 1.9)), fill(PAPER, oval(62.4, 21.4, 0.7)),
  fine(stroke(INK, 0.8, curve('54,28 60,32 66,30'))),
];
