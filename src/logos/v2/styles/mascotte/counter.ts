/** Characters: ice cream, beer and the hat of the cook. */
import { blob, curve, fill, fine, oval, polygon, shade, stroke, type Drawing } from '../../pen';
import { ACCENT, eyes, fist, FUR, glove, laugh, limb, LINE, palm, shoe, solid, sym, WHITE } from './kit';

const CONE = polygon([[25, 48], [75, 48], [50, 101]]);
export const ICE_CREAM: Drawing = [
  ...limb(LINE, '34,62 20,66 13,58'), ...palm(11, 53, 0.84, -14, true), ...limb(LINE, '66,62 80,64 86,54'), ...glove(88, 48, 0.86),
  ...solid(ACCENT, CONE, polygon([[62, 44], [90, 44], [50, 110], [46, 96]])),
  { ...stroke(LINE, 1.8, 'M30 40L62 88M42 40L68 78M56 40L74 66M70 40L38 88M58 40L32 78M44 40L26 66'), inside: CONE, opacity: 0.6, fine: true },
  // Two scoops with drips, the cherry on top.
  ...solid(WHITE, sym('50,-2 62,0 70,8 72,18 66,27 50,30'), blob('62,-6 90,10 74,36 54,32 64,20')),
  stroke(LINE, 2.2, curve('50,-10 54,-16 61,-18')), ...solid(FUR, oval(50, -5, 6.6), oval(50, -5, 6.8), oval(48, -7.4, 1.8)),
  ...solid(FUR, blob('50,14 64,16 75,24 80,36 80,46 76,54 70,51 66,58 60,60 56,53 50,52 44,54 41,66 35,67 32,55 26,51 21,51 19,40 23,26 34,17'), blob('68,14 96,40 76,66 56,60 66,50 71,36'), blob('26,38 29,27 38,21 34,28 31,40')),
  fine(shade(0.45, stroke(ACCENT, 2.6, 'M40 8L43 11M58 5L55 8M61 14L64 12M37 17L40 16'))),
  ...eyes(50, 34, 6, 9.6), ...laugh(50, 43, 7.4),
];

const GLASS = blob('17,28! 71,28! 70,56 68,82! 60,86 28,86 20,82! 18,56', 0.3);
export const BEER: Drawing = [
  ...limb(LINE, '34,84 33,90 32,94'), ...limb(LINE, '55,84 56,90 57,94'), ...shoe(31, 96, true), ...shoe(58, 96),
  stroke(LINE, 15, curve('70,38 84,36 90,46 89,64 83,74 69,74')), stroke(WHITE, 8, curve('70,38 84,36 90,46 89,64 83,74 69,74')),
  ...limb(LINE, '18,60 7,58 3,48'), ...glove(2, 41, 0.86, 0, true),
  ...solid(FUR, GLASS, blob('58,20 90,20 90,96 30,96 24,80 48,80 59,68'), blob('22,40 27,40 27,56 29,74 24,68 22,54')),
  fine(shade(0.45, fill(FUR, oval(33, 78, 1.8), oval(40, 81, 1.3), oval(54, 77, 1.7), oval(62, 70, 1.3), oval(60, 80, 1.1), oval(30, 45, 1.3), oval(62, 42, 1.6)))),
  // The head of foam runs over.
  ...solid(WHITE, blob('12,24 8,14 16,6 24,8 30,-1 42,-3 50,3 58,-2 69,1 72,9 80,13 80,24 73,30 71,42 65,43 62,33 54,31 46,36 38,31 28,32 26,38 20,39 18,31'), blob('66,-4 90,14 70,48 60,34 40,38 20,42 24,30 44,28 62,26 70,16')),
  fine(shade(-0.14, stroke(WHITE, 1.8, curve('27,12 32,8 38,10'), curve('50,12 55,8 61,10'), curve('20,20 24,17 28,18.6')))),
  ...eyes(44, 48, 6.6, 9.6), ...laugh(44, 61.6, 10.4, ACCENT),
];

export const CHEF_HAT: Drawing = [
  // A wooden spoon in one hand, the other on the side.
  ...limb(LINE, '78,66 90,66 94,56'), stroke(LINE, 9.4, 'M96 62L98 28'), stroke(ACCENT, 3.4, 'M96 62L98 28'), ...solid(ACCENT, oval(98.4, 18, 6.6, 9.6), undefined, oval(97, 16, 3, 5)), ...fist(95, 50, 0.86, 0, true),
  ...limb(LINE, '22,66 9,68 6,78'), ...fist(6, 82, 0.86),
  ...solid(FUR, blob('24,56 8,50 2,36 8,22 24,18 32,6 50,1 68,6 76,18 92,22 98,36 92,50 76,56! 50,60 24,56!'), blob('74,14 104,30 96,60 50,66 30,58 62,52 78,40'), blob('12,36 15,28 23,26 20,32 17,42')),
  fine(shade(-0.22, stroke(FUR, 2.4, curve('36,24 38,36 37,48'), curve('64,24 62,36 63,48'), curve('50,18 50,32 50,46')))),
  ...solid(FUR, blob('23,51! 36,54.6 50,56 64,54.6 77,51! 78,72 75,94! 50,98 25,94! 22,72', 0.32), blob('66,50 90,50 86,104 30,102 26,92 54,90 66,80')),
  ...eyes(50, 67, 6.2, 11),
  // Moustache above, a little mouth under it.
  fill(LINE, blob('43,86! 50,87.6 57,86! 55,91.6 50,93 45,91.6')), fill(ACCENT, sym('50,75.6 55,75 62,77 70,75.6 76,71! 75,80 67,85.6 57,85 50,81.6', 0.34)), stroke(LINE, 1.8, sym('50,75.6 55,75 62,77 70,75.6 76,71! 75,80 67,85.6 57,85 50,81.6', 0.34)),
  stroke(LINE, 2.6, curve('33,59.6 38,57 44,58.6'), curve('56,58.6 62,57 67,59.6')),
];
