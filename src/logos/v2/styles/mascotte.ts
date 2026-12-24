/** Characters: fat outline (fourth colour), one shadow and one light, eyes that look at somebody. */
import { blob, curve, fill, fine, mirrored, oval, place, polygon, shade, stroke, type Drawing, type Part } from '../pen';

const LINE = 3;
const W = 3.4;
/** A body with its outline; the shadow and the light stay inside it. */
const solid = (c: number, d: string, shadow?: string, light?: string): Part[] => [
  stroke(LINE, W * 2, d), fill(c, d),
  ...(shadow === undefined ? [] : [{ ...shade(-0.2, fill(c, shadow)), inside: d }]),
  ...(light === undefined ? [] : [{ ...shade(0.4, fill(c, light)), inside: d, fine: true }]),
];
const eye = (x: number, y: number, r: number, look = 0): Part[] => [
  fill(2, oval(x, y, r, r * 1.28)), stroke(LINE, 1.6, oval(x, y, r, r * 1.28)),
  fill(LINE, oval(x + r * (0.22 + look), y + r * 0.2, r * 0.56, r * 0.74)), fill(2, oval(x + r * (0.4 + look), y - r * 0.14, r * 0.2)),
];
const limb = (c: number, points: string, w = 5): Part[] => [stroke(LINE, w + 4, curve(points)), stroke(c, w - 1.5, curve(points))];
/** A closed glove with its thumb up. */
const glove = (x: number, y: number, s: number, turn = 0, mirror = false): Part[] => {
  const to = (d: string) => place(d, x, y, s, turn, mirror);
  return [
    ...solid(2, to(blob('-8,-3 -4,-7 -4,-15 0,-18 4,-15 3,-7 9,-6 11,0 9,7 3,10 -5,9 -9,4'))),
    stroke(LINE, 1.6, to(curve('4,-2.6 9.4,-2.4')), to(curve('4,1.4 9.6,1.6')), to(curve('3.4,5.2 8,5.4'))),
  ];
};
const shoe = (x: number, y: number, mirror = false): Part[] => [
  ...solid(1, place(blob('-5,-4 2,-5 8,-2 12,3 11,6! -5,6! -6,1'), x, y, 1, 0, mirror)), stroke(2, 1.6, place('M-4 4L9 4', x, y, 1, 0, mirror)),
];

const MANE = blob('50,3! 60,8 71,3! 74,12 86,10! 85,20 97,24! 90,33 99,43! 90,48 96,61! 85,62 86,75! 75,73 73,86! 63,83 58,95! 50,89 42,95! 37,83 27,86! 25,73 14,75! 15,62 4,61! 10,48 1,43! 10,33 3,24! 15,20 14,10! 26,12 29,3! 40,8', 0.3);
const LION: Drawing = [
  ...solid(1, MANE, blob('50,30 90,20 110,60 70,110 20,100 4,70 30,82 60,80 82,60 84,36'), blob('16,24 30,10 44,12 34,18 22,28 14,40')),
  ...solid(0, blob('28,28 19,28 15,20 20,13 29,14 33,21')), ...solid(0, mirrored(blob('28,28 19,28 15,20 20,13 29,14 33,21'))),
  fill(1, blob('26,24 21,23 21,18 27,18'), mirrored(blob('26,24 21,23 21,18 27,18'))),
  ...solid(0, blob('50,17 66,20 76,32 77,46 72,58 74,68 64,79 50,83 36,79 26,68 28,58 23,46 24,32 34,20'), blob('72,20 90,40 80,80 50,92 64,78 70,60 72,44'), blob('30,30 40,21 50,20 44,25 34,34 29,44')),
  // Mouth, then the muzzle on top of it.
  ...solid(LINE, blob('34,66 50,68 66,66 62,77 50,82 38,77')), fill(1, blob('42,77.4 50,73.6 58,77.4 50,81')),
  fill(2, polygon([[37, 66], [43, 68], [39.6, 73.6]]), polygon([[63, 66], [57, 68], [60.4, 73.6]])),
  stroke(LINE, 4.4, blob('50,56 60,54 69,59 68,67 59,70 50,66 41,70 32,67 31,59 40,54')), fill(2, blob('50,56 60,54 69,59 68,67 59,70 50,66 41,70 32,67 31,59 40,54')),
  fill(LINE, blob('40,51 50,49 60,51 57,58 50,62 43,58')), fine(fill(2, blob('44,52 49,51 47,53.4 44,54'))), stroke(LINE, 2, 'M50 60V66'),
  ...[37, 34, 38].map((x, i) => fine(fill(LINE, oval(x + i, 61 + (i % 2) * 3, 0.9), oval(100 - x - i, 61 + (i % 2) * 3, 0.9)))),
  ...eye(39, 41, 5.6), ...eye(61, 41, 5.6, -0.4),
  fill(LINE, blob('28,37 34,30 46,35! 47,39! 36,35'), mirrored(blob('28,37 34,30 46,35! 47,39! 36,35'))),
];

// Looks right.
const EAGLE: Drawing = [
  ...solid(2, blob('60,14 44,8 30,10 14,4! 19,14 3,14! 12,24 -1,30! 11,36 1,46! 13,49 5,61! 17,61 12,75! 25,72 24,87! 36,80 40,95! 50,84 62,90! 62,76 68,64 74,50 72,28', 0.32),
    blob('10,44 26,56 44,60 62,58 72,50 80,70 60,100 30,100 0,80'), undefined),
  fine({ ...stroke(LINE, 2, curve('20,30 28,32 36,31'), curve('17,46 27,48 37,45'), curve('26,62 35,61 43,56'), curve('42,74 48,69 53,62')), opacity: 0.55 }),
  ...solid(1, blob('66,28 80,24 93,32 99,46 97,60 92,67! 88,57 78,54 64,54 60,44 62,34'), blob('64,45 82,47 99,52 98,70 60,60')),
  stroke(LINE, 2.6, curve('92,57 82,48 68,48 60,51')), fill(LINE, oval(78, 34, 2.4, 1.5)),
  ...solid(1, blob('62,55 74,56 85,60! 78,67 66,66 60,61')),
  fill(1, blob('50,34 62,33 64,40 58,45 50,42')), stroke(LINE, 1.8, blob('50,34 62,33 64,40 58,45 50,42')), fill(LINE, oval(59, 38.6, 3, 3.4)), fill(2, oval(60, 37.4, 1)),
  fill(LINE, blob('38,24! 52,25 70,33! 70,38! 56,34 44,33')),
];

const ROCKET: Drawing = [
  ...solid(1, blob('38,78 32,88 36,100 43,95 50,106! 57,95 64,100 68,88 62,78')), fill(2, blob('43,80 41,88 46,90 50,98! 54,90 59,88 57,80')),
  ...solid(1, blob('32,48 18,58 12,74 14,86! 24,78 36,74')), ...solid(1, mirrored(blob('32,48 18,58 12,74 14,86! 24,78 36,74'))),
  ...solid(0, blob('50,-2! 66,14 74,36 72,58 64,80! 36,80! 28,58 26,36 34,14', 0.34), blob('60,0 90,30 80,90 54,90 64,64 66,36'), blob('32,34 37,18 45,8 42,22 37,38 34,50')),
  { ...fill(1, blob('50,-4 80,-4 80,20! 62,17 50,16 38,17 20,20! 20,-4')), inside: blob('50,-2! 66,14 74,36 72,58 64,80! 36,80! 28,58 26,36 34,14', 0.34) },
  stroke(LINE, 2.4, curve('33.4,17.6 50,15.4 66.6,17.6')),
  ...eye(41, 38, 7.4), ...eye(59, 38, 7.4, -0.36),
  fill(LINE, blob('36,54! 50,57 64,54! 61,65 50,70 39,65')), fill(1, blob('43,66 50,62.6 57,66 50,69')), { ...fill(2, blob('37,54! 50,57 63,54! 62,58 50,60.4 38,58')) },
  stroke(LINE, 2.2, curve('34,54 36,52.4'), curve('66,54 64,52.4')),
];

const DROP_BODY = blob('50,0! 59,16 72,30 78,46 74,62 63,71 50,73 37,71 26,62 22,46 28,30 41,16', 0.34);
const DROP: Drawing = [
  ...limb(3, '39,68 38,78 37,88'), ...limb(3, '61,68 62,78 63,88'), ...shoe(37, 92, true), ...shoe(63, 92),
  ...limb(3, '25,52 14,56 9,66'), ...solid(2, blob('4,66 10,62 15,67 14,75 7,77 2,72')), stroke(LINE, 1.6, curve('6,75 5.4,70.6'), curve('10,75.4 9.8,71')),
  ...limb(3, '75,50 86,50 90,40'),
  ...solid(0, DROP_BODY, blob('62,14 100,30 90,90 30,90 24,62 46,68 64,58 68,40'), blob('30,46 33,32 42,22 40,32 35,42 33,54')),
  ...glove(91, 34, 0.9),
  ...eye(42, 39, 6.4), ...eye(58, 39, 6.4, -0.36),
  fill(LINE, blob('36,52! 50,55 64,52! 60,63 50,67 40,63')), fill(1, blob('43,64 50,60 57,64 50,66.4')), stroke(LINE, 2, curve('33.6,52.6 35.6,50.6'), curve('66.4,52.6 64.4,50.6')),
  stroke(LINE, 2.6, curve('35,28 39,25.6 44,27'), curve('56,27 61,25.6 65,28')),
  fine(fill(1, oval(31.4, 52, 3.4, 2.2), oval(68.6, 52, 3.4, 2.2))),
];

const CUP: Drawing = [
  ...limb(3, '34,82 33,90 32,94'), ...limb(3, '58,82 59,90 60,94'), ...shoe(34, 96, true), ...shoe(58, 96),
  ...solid(2, blob('34,24 28,17 33,10 32,2! 42,8 41,16 37,21', 0.36)), ...solid(2, blob('52,24 46,16 52,8 51,-2! 62,6 60,15 56,21', 0.36)),
  stroke(LINE, 14.5, curve('72,42 86,38 92,50 86,62 70,66')), stroke(0, 7.6, curve('72,42 86,38 92,50 86,62 70,66')),
  ...limb(3, '18,56 8,52 5,42'), ...glove(5, 36, 0.86, 0, true),
  ...solid(0, blob('16,30! 76,30! 76,52 71,74 62,84! 30,84! 21,74 16,52', 0.32), blob('64,24 90,24 90,96 30,96 26,80 48,82 62,72 65,50'), blob('21,36 26,36 26,54 30,68 24,62 21,50')),
  ...solid(1, oval(46, 30, 30, 6.4)), fine({ ...shade(0.3, fill(1, oval(40, 29, 13, 2.2))) }),
  ...eye(38, 50, 6.4), ...eye(55, 50, 6.4, -0.36),
  fill(LINE, blob('33,63! 46,66 60,63! 56,74 46,78 37,74')), fill(1, blob('40,75 46,71 53,75 46,77.4')), fill(2, blob('34.4,63.6! 46,66.6 58.6,63.6! 57,67 46,69.6 36,67')),
];

export const MASCOTTE: Record<string, Drawing> = {
  'lion.mascotte': LION, 'bird.mascotte': EAGLE, 'rocket.mascotte': ROCKET, 'drop.mascotte': DROP, 'cup.mascotte': CUP,
  'crown.mascotte': [
    ...solid(0, blob('16,84! 6,34! 28,54 50,14! 72,54 94,34! 84,84! 50,90', 0.2), blob('60,10 100,20 100,100 56,100 66,60'), blob('14,46 24,56 26,78 20,78')),
    ...solid(1, oval(50, 11, 7)), ...solid(1, oval(6, 31, 6)), ...solid(1, oval(94, 31, 6)), ...solid(1, blob('50,60 57,68 50,77 43,68', 0.1)),
  ],
};
