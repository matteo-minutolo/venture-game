/** Characters: fruit, vegetables and what comes out of the oven. */
import { blob, curve, fill, fine, oval, place, polygon, shade, stroke, times, type Drawing, type Part } from '../../pen';
import { ACCENT, eyes, fist, FUR, glove, laugh, limb, LINE, palm, shoe, solid, sym, WHITE } from './kit';

const legs = (left: number, right: number, y: number): Part[] => [
  ...limb(LINE, `${left},${y - 14} ${left - 1},${y - 8} ${left - 2},${y - 3}`), ...limb(LINE, `${right},${y - 14} ${right + 1},${y - 8} ${right + 2},${y - 3}`), ...shoe(left - 2, y, true), ...shoe(right + 2, y),
];
const PETAL = blob('-5,0 -8,-9 -5,-19 0,-25! 5,-19 8,-9 5,0');
const ringOf = (count: number, r: number, s: number, from: number): Part[] => times(count, (i) => {
  const a = from + (i * 360) / count;
  const [x, y] = [50 + Math.sin((a * Math.PI) / 180) * r, 38 - Math.cos((a * Math.PI) / 180) * r];
  return solid(FUR, place(PETAL, x, y, s, a));
}).flat();
export const SUNFLOWER: Drawing = [
  stroke(LINE, 9, curve('50,66 50,84 47,100')), stroke(ACCENT, 3.4, curve('50,66 50,84 47,100')),
  ...solid(ACCENT, blob('50,92 60,78 76,72 92,76! 84,90 68,97')), stroke(LINE, 1.8, curve('56,89 70,83 84,78')),
  ...solid(ACCENT, blob('48,96 40,84 26,78 11,80! 18,93 34,100')), stroke(LINE, 1.8, curve('43,94 30,87 18,82.6')),
  ...ringOf(12, 18, 1.12, 15).map((p) => (p.c === FUR ? { ...p, shade: -0.18 } : p)), ...ringOf(12, 15, 0.92, 0),
  stroke(LINE, 6.8, oval(50, 38, 22)), shade(-0.52, fill(FUR, oval(50, 38, 22))), { ...shade(-0.62, fill(FUR, blob('62,14 90,38 60,70 34,60 56,56 66,44 68,30'))), inside: oval(50, 38, 22) },
  fine({ ...shade(-0.72, stroke(FUR, 1.8, ...times(26, (i) => { const [x, y] = [50 + Math.sin(i * 0.2417) * 19.4, 38 - Math.cos(i * 0.2417) * 19.4]; return `M${x.toFixed(1)} ${y.toFixed(1)}L${(x + 0.01).toFixed(2)} ${y.toFixed(1)}`; }))) }),
  ...eyes(50, 34, 5.6, 8.6), ...laugh(50, 43.6, 8.4, FUR),
];

export const APPLE: Drawing = [
  ...legs(40, 60, 95),
  ...limb(LINE, '20,56 9,60 6,72'), ...fist(6, 76, 0.86), ...limb(LINE, '80,54 91,50 94,40'), ...palm(95, 35, 0.86, 8),
  ...solid(FUR, sym('50,20 58,15 70,15 80,22 85,36 83,54 76,70 65,82 56,83 50,80'), blob('72,10 100,30 90,84 40,90 60,78 72,62 76,40'), blob('22,42 24,30 32,22 38,22 31,30 28,42 28,52')),
  fill(LINE, blob('36,17 44,19 50,21 56,19 64,17 58,24 50,26 42,24')),
  stroke(LINE, 5, curve('50,23 50,12 46,3')),
  ...solid(ACCENT, blob('51,14 56,4 68,-2 82,1! 78,12 66,17'), blob('54,15 66,7 84,0 80,20 60,20')), stroke(LINE, 1.6, curve('55,12 64,7 74,4')),
  ...eyes(50, 42, 6.8, 11.4), ...laugh(50, 56, 12, FUR), fine(shade(0.35, fill(FUR, oval(27, 55, 4.4, 2.8), oval(73, 55, 4.4, 2.8)))),
];

export const LEMON: Drawing = [
  ...legs(40, 58, 95),
  ...limb(LINE, '24,64 13,68 16,80'), ...fist(18, 82, 0.8),
  ...solid(FUR, blob('8,64 7,54 14,46 20,30 34,18 52,14 68,20 78,30 86,34 94,30! 95,42 88,50 86,62 76,76 58,85 40,84 26,76 18,69', 0.34),
    blob('80,28 104,30 90,70 66,92 30,84 56,76 72,62 80,46'), blob('24,42 32,28 44,21 38,29 32,38 28,48')),
  fine(shade(-0.2, fill(FUR, oval(30, 66, 1.4), oval(36, 74, 1.2), oval(44, 77, 1.4), oval(24, 58, 1.2), oval(62, 22, 1.4), oval(54, 19, 1.1)))),
  ...solid(ACCENT, blob('16,46 10,36 12,24 22,14! 28,24 26,36'), blob('20,46 22,30 22,12 32,24 28,40')), stroke(LINE, 1.6, curve('17,42 19,32 21,23')),
  // Dark glasses.
  stroke(LINE, 3, 'M24 45L86 37'), fill(LINE, blob('28,42! 53,39! 53,49 47,56 37,57 30,51', 0.3), blob('57,38.6! 81,36! 81,46 75,52 66,53.6 59,48', 0.3)),
  fill(WHITE, blob('33,44! 39,43.4! 35,50! 32.6,48!', 0.1), blob('62,41! 67.4,40.4! 63.4,47! 61,45!', 0.1)),
  ...laugh(56, 62, 10, FUR),
  ...limb(LINE, '86,60 97,62 102,54'), ...glove(103, 48, 0.86),
];

const CHILLI_BODY = blob('32,30 46,23 62,26 72,38 73,54 66,70 52,83 34,92 16,96! 30,84 38,72 38,60 32,46', 0.36);
export const CHILLI: Drawing = [
  ...limb(LINE, '38,54 24,52 20,42'), ...fist(19, 37, 0.86), ...limb(LINE, '71,54 84,56 88,46'), ...fist(89, 41, 0.86, 0, true),
  ...limb(LINE, '46,84 48,92 50,96'), ...limb(LINE, '58,78 64,86 68,90'), ...shoe(52, 98), ...shoe(71, 92),
  ...solid(FUR, CHILLI_BODY, blob('64,24 90,50 60,90 10,102 40,86 56,68 62,50'), blob('37,38 43,30 51,28 46,35 43,45 44,54')),
  ...solid(ACCENT, blob('30,34 28,24 38,16 50,14 62,17 71,25 72,36! 65,33 60,39! 54,33 47,39! 42,34 35,40!'), blob('56,14 80,28 70,40 58,36 60,26')),
  stroke(LINE, 12.4, curve('50,16 52,7 60,1 68,2')), stroke(ACCENT, 5.6, curve('50,16 52,7 60,1 68,2')),
  ...eyes(54, 48, 5.8, 9.2),
  fill(LINE, blob('38,38.6! 46,40 53,44.4! 52,47.4! 45,44 38,42!'), blob('72,38.6! 64,40 57,44.4! 58,47.4! 65,44 72,42!')),
  // Teeth clenched on the heat.
  fill(LINE, blob('42,60! 53,62 65,59! 65,68 58,72 49,72 43,68')), fill(WHITE, blob('44.4,62.4! 53,64 62.8,61.6! 62.6,67 57,69.8 50,69.8 45,67')), stroke(LINE, 1.5, 'M49 62V71', 'M54 63V71', 'M59 62V71', 'M44 66.4H64'),
];

const SLICE = blob('24,34 14,28 13,16 24,7 44,5 64,7 75,16 74,28 66,34! 67,76! 60,81 28,81 22,76!', 0.32);
export const LOAF: Drawing = [
  ...legs(36, 58, 95),
  ...limb(LINE, '22,54 10,50 6,40'), ...palm(5, 35, 0.86, -8, true), ...limb(LINE, '72,54 84,60 88,70'), ...fist(89, 74, 0.86, 0, true),
  // The thickness of the slice, then its face.
  ...solid(FUR, blob('34,33 24,28 24,14 34,6 54,3 74,5 85,14 84,27 76,33! 77,73! 70,79 38,80 32,75!', 0.32)).map((p) => (p.c === FUR ? { ...p, shade: -0.24 } : p)),
  ...solid(FUR, SLICE), fill(WHITE, blob('29,31 19,26 19,18 28,12 44,10.4 60,12 69,18 69,26 60,31! 61,71! 56,75.6 32,75.6 28,71!', 0.32)),
  fine(shade(-0.12, fill(WHITE, oval(26, 19, 2.4, 1.6), oval(34, 15.6, 1.6, 1.1), oval(60, 18, 2, 1.4), oval(34, 70, 1.8, 1.2), oval(55, 68, 2.2, 1.6), oval(51, 15, 1.4, 1), oval(33, 59, 1.2)))),
  ...eyes(44, 37, 6.6, 9.4), ...laugh(44, 51, 10.4), fine({ ...fill(ACCENT, oval(30.6, 48.6, 3, 2), oval(57.4, 48.6, 3, 2)), opacity: 0.7 }),
];

export const PIZZA: Drawing = [
  ...limb(LINE, '46,84 40,92 36,96'), ...limb(LINE, '55,84 60,92 64,96'), ...shoe(33, 97, true), ...shoe(67, 97),
  ...limb(LINE, '30,50 17,54 12,64'), ...fist(11, 68, 0.84), ...limb(LINE, '71,48 84,46 90,36'), ...glove(91, 30, 0.88),
  ...solid(FUR, blob('15,18! 32,14 50,13 68,14 85,18! 80,31 74,46! 74,56 70,58 68,56! 60,76 52,90 48,90 40,74 38,70! 38,78 34,79 32,74! 28,50 20,30', 0.3), blob('70,12 96,10 60,96 48,96 60,68 66,44'), blob('27,30 32,27 34,40 38,54 33,48 29,38')),
  // The crust.
  ...solid(FUR, blob('9,19 8,10 16,4 32,1 50,0 68,1 84,4 92,10 91,19 84,23 68,19 50,18 32,19 16,23'), blob('8,14 30,12 60,12 80,14 94,8 94,26 60,20 30,20 8,26')).map((p) => (p.c === FUR ? { ...p, shade: (p.shade ?? 0) - 0.22 } : p)),
  fine(stroke(LINE, 1.6, curve('24,7 28,5.4 32,5.4'), curve('58,4.6 63,4.8 67,6'))),
  fill(ACCENT, oval(30, 29, 5.6, 4.6), oval(70, 28, 6, 4.8), oval(50, 74, 5, 4.4)), stroke(LINE, 1.8, oval(30, 29, 5.6, 4.6), oval(70, 28, 6, 4.8), oval(50, 74, 5, 4.4)),
  ...eyes(50, 39, 6.4, 8.8), ...laugh(50, 52, 9.4),
];

export const CHEESE: Drawing = [
  ...legs(38, 62, 95),
  ...limb(LINE, '14,62 4,60 2,50'), ...palm(1, 45, 0.8, -8, true), ...limb(LINE, '86,60 98,64 102,74'), ...fist(102, 79, 0.8, 0, true),
  // Top of the wedge, then its front.
  ...solid(FUR, polygon([[10, 40], [64, 12], [90, 40]]), undefined, polygon([[24, 36], [62, 16], [66, 20], [36, 36]])),
  ...solid(FUR, blob('10,40! 90,40! 90,80! 72,82 50,82 28,82 10,80!', 0.3), blob('78,38 96,38 96,90 40,88 20,78 60,78 74,72')),
  stroke(LINE, 1.8, 'M10 40H90'),
  ...[[18, 52, 4.6, 5.4], [80, 66, 6, 7], [23, 72, 5.4, 4], [84, 49, 2.6, 3], [62, 30, 6, 3], [44, 34, 3.4, 1.6]].flatMap(([x, y, rx, ry]): Part[] => [
    shade(-0.34, fill(FUR, oval(x!, y!, rx!, ry!))), stroke(LINE, 1.6, oval(x!, y!, rx!, ry!))]),
  ...eyes(50, 53, 6.6, 9.8), ...laugh(50, 66, 9), stroke(LINE, 2.6, curve('35,43.8 40,42.6 45,44.2'), curve('55,44.2 60,42.6 65,43.8')),
];
