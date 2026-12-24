/** Characters: tools, vehicles, and two that are only energy. */
import { blob, box, curve, fill, fine, oval, place, polygon, shade, stroke, type Drawing, type Part } from '../../pen';
import { ACCENT, eye, eyes, fist, FUR, glare, glove, laugh, limb, LINE, put, shoe, solid, sym, WHITE } from './kit';

/** A flexed arm: shoulder, elbow, a fist on top. */
const strong = (mirror: boolean): Part[] => {
  const parts: Part[] = [stroke(LINE, 15, curve('62,56 76,62 88,56 88,42')), stroke(ACCENT, 8, curve('62,56 76,62 88,56 88,42')), ...fist(88, 35, 1.04, 0, true)];
  return mirror ? put(parts, 100, 0, 1, 0, true) : parts;
};
export const WRENCH: Drawing = [
  ...limb(LINE, '45,86 41,91 39,95'), ...limb(LINE, '55,86 59,91 61,95'), ...shoe(38, 97, true), ...shoe(62, 97),
  ...strong(true), ...strong(false),
  ...solid(FUR, blob('38,44! 62,44! 60,66 62,86! 50,90 38,86! 40,66', 0.28), blob('54,40 70,40 70,94 50,94 54,70')),
  fine(shade(-0.26, stroke(FUR, 4.4, 'M50 62V80'))),
  // The jaws, open at the top.
  ...solid(FUR, sym('50,17! 58,17! 60,9 59,-4! 70,0 78,10 79,24 74,38 64,47 50,50', 0.32), blob('70,-6 100,20 80,50 50,56 62,42 68,28 68,12'), blob('24,26 25,14 32,6 32,14 30,24 31,34')),
  ...glare(39, 27, 0.8), ...laugh(50, 35.6, 9, ACCENT),
];

export const ROBOT: Drawing = [
  ...solid(LINE, 'M36 80H46V92H36Z', 'M54 80H64V92H54Z'), ...solid(ACCENT, blob('27,99! 28,91 38,89 48,91 48,99!') + blob('52,99! 52,91 62,89 72,91 73,99!')),
  ...limb(ACCENT, '26,64 14,68 11,78', 7), ...solid(FUR, blob('4,80 11,75 18,80 17,90! 13,86 9,86 5,90!')),
  ...limb(ACCENT, '74,62 87,60 90,48', 7), ...solid(FUR, blob('83,46 90,51 97,46 98,36! 93,40 88,40 83,35!')),
  ...solid(FUR, blob('29,55! 71,55! 74,62 72,83! 50,85 28,83! 26,62', 0.3), blob('62,50 90,50 80,92 30,90 40,80 60,78')),
  fill(WHITE, box(37, 63, 26, 13)), stroke(LINE, 1.8, box(37, 63, 26, 13)), fill(ACCENT, oval(43, 69.5, 2.6)), stroke(LINE, 2, 'M49 67.4H59', 'M49 71.8H56'),
  stroke(LINE, 4.4, 'M50 12V2'), ...solid(ACCENT, oval(50, -1, 5.4), undefined, oval(48.4, -2.8, 1.5)),
  ...solid(ACCENT, blob('10,24! 16,22 18,40 10,40! 8,32') + blob('90,24! 84,22 82,40 90,40! 92,32')),
  ...solid(FUR, blob('26,10 50,8 74,10 83,18 84,32 82,46 74,52 50,54 26,52 18,46 16,32 17,18', 0.34), blob('70,6 100,20 90,60 30,60 40,50 66,48 74,36'), blob('22,26 24,18 32,14 28,20 26,30')),
  // The face is a dark screen.
  fill(LINE, blob('30,17 50,15.6 70,17 76,24 76,38 70,45 50,46.6 30,45 24,38 24,24', 0.34)),
  fill(WHITE, oval(38, 28, 5, 6.4), oval(62, 28, 5, 6.4)), fill(LINE, oval(39.6, 29, 2.2, 3), oval(63.6, 29, 2.2, 3)),
  stroke(WHITE, 2.8, curve('42,38 50,41.6 58,38')),
];

export const BOLT: Drawing = [
  ...limb(LINE, '39,60 26,66 24,78', 5), ...shoe(20, 82, true).map((p) => ({ ...p, d: place(p.d, 24, -4, 1, 14) })),
  ...limb(LINE, '64,34 80,36 88,26'), ...fist(90, 21, 0.9, 0, true), ...limb(LINE, '30,46 16,44 10,34'), ...glove(8, 28, 0.88, 0, true),
  ...limb(LINE, '56,70 66,74 72,84'), ...shoe(75, 88),
  ...solid(FUR, polygon([[42, -3], [78, -3], [63, 28], [83, 28], [36, 100], [45, 62], [22, 62]]), polygon([[66, -6], [90, -6], [70, 28], [90, 26], [30, 110], [40, 88], [66, 40], [50, 38]]), polygon([[45, 2], [53, 2], [34, 50], [27, 57]])),
  ...eyes(50.6, 33, 6.6, 8.8), fill(LINE, blob('34,20! 42,21 49,26! 48,29 41,25.6 34,24!'), blob('66,20.4! 60,21 53,26! 54,29 61,25.6 66,24!')),
  ...laugh(50, 46, 8.4),
];

const FIRE = blob('52,-3! 54,12 66,22 78,34 80,26! 90,40 91,60 84,78 70,90 50,94 30,90 16,78 9,60 12,42 20,28! 24,38 32,30 38,16', 0.34);
export const FLAME: Drawing = [
  ...solid(ACCENT, FIRE, blob('74,20 104,40 90,90 50,102 28,92 60,84 76,66 80,46')),
  fill(FUR, blob('50,16! 54,30 66,40 74,52 75,68 67,82 50,87 33,82 24,70 24,54 32,44 42,34', 0.34)),
  shade(0.45, fill(FUR, blob('50,52 62,58 67,70 61,81 50,85 39,81 33,70 38,58', 0.36))),
  ...eyes(50, 57, 7, 11), ...laugh(50, 70, 10, ACCENT), stroke(LINE, 2.6, curve('31,46.6 37,43 43,45'), curve('57,45 63,43 69,46.6')),
];

const wheelAt = (x: number, y: number, r: number): Part[] => [fill(LINE, oval(x, y, r + 2)), fill(WHITE, oval(x, y, r * 0.52)), fill(LINE, oval(x, y, r * 0.2))];
/** From the front: the lamps look, the bumper laughs. */
export const CAR: Drawing = [
  fill(LINE, blob('9,72! 27,72! 27,94 23,97 13,97 9,94', 0.2), blob('91,72! 73,72! 73,94 77,97 87,97 91,94', 0.2)),
  ...solid(ACCENT, blob('17,34 9,31 3,35 4,43 12,45 20,42') + blob('83,34 91,31 97,35 96,43 88,45 80,42')),
  ...solid(FUR, sym('50,10 66,11 74,15 82,40! 74,48 50,48'), blob('66,6 90,20 90,50 74,50 72,24')),
  fill(WHITE, sym('50,17 64,17.6 69,20 75,40! 50,41')), stroke(LINE, 2, sym('50,17 64,17.6 69,20 75,40! 50,41')),
  { ...shade(-0.18, fill(WHITE, polygon([[52, 15], [62, 15], [50, 44], [38, 44]]))), inside: sym('50,17 64,17.6 69,20 75,40! 50,41') },
  ...solid(FUR, sym('50,40 70,40 84,42 94,52 96,66 93,82 82,86 50,87'), blob('80,38 104,60 96,92 40,92 20,82 70,80 84,68'), blob('9,58 14,49 24,45 18,51 14,60')),
  ...eye(24, 58, 9.4), ...eye(76, 58, 9.4, -0.3), stroke(LINE, 3, curve('12,46 20,42.4 32,45'), curve('88,46 80,42.4 68,45')),
  ...laugh(50, 62, 14.4, ACCENT),
  ...solid(ACCENT, sym('50,48.6 54,48.6 56,51 53,55 50,56')),
];

export const TRUCK: Drawing = [
  // The box behind, seen from the side; the cab turns to look at us.
  ...solid(ACCENT, box(-1, 14, 57, 58), box(-4, 60, 64, 16), polygon([[4, 19], [16, 19], [8, 56], [4, 56]])), fine(stroke(LINE, 1.8, 'M14 21V58', 'M27 21V58', 'M40 21V58')),
  fill(LINE, box(0, 72, 98, 9)),
  ...solid(FUR, blob('55,22! 82,22 92,26 97,45! 102,52 103,79! 55,79!', 0.24), blob('94,22 110,20 108,90 50,90 52,74 86,74 95,60')),
  fill(WHITE, blob('61,27! 80,27 88,29 91,42! 61,42!', 0.2)), stroke(LINE, 2, blob('61,27! 80,27 88,29 91,42! 61,42!', 0.2)), { ...shade(-0.18, fill(WHITE, polygon([[74, 25], [81, 25], [72, 44], [65, 44]]))), inside: blob('61,27! 80,27 88,29 91,42! 61,42!', 0.2) },
  ...put(eyes(50, 0, 6, 8.4), 27, 53), ...laugh(78, 62, 7.6, ACCENT),
  ...wheelAt(12, 83, 10), ...wheelAt(37, 83, 10), ...wheelAt(80, 83, 10),
];
