/** Characters: whale and octopus. */
import { blob, curve, fill, fine, oval, shade, stroke, type Drawing, type Part } from '../../pen';
import { ACCENT, eyes, FUR, laugh, LINE, put, solid, sym, WHITE } from './kit';

const WHALE_BODY = blob('30,30 48,26 66,32 76,46 84,58 94,60 97,68 90,80 76,90 54,95 30,93 12,84 3,68 5,50 14,38', 0.36);
const FLUKES = blob('84,70 82,54 78,42 68,36 62,25! 73,22 82,27 87,36! 92,27 101,23 110,26! 107,37 99,45 96,55 95,68');
const lightOf = (d: string): Part[] => [fine(shade(0.4, fill(FUR, d)))];
export const WHALE: Drawing = put([
  // The spout.
  ...solid(ACCENT, blob('32,28! 31,18 26,12 17,13 14,20! 12,10 19,3 28,5 34,11! 40,3 50,2 57,10 55,20! 51,12 43,11 38,18 37,28!')),
  // Tail and body in one outline.
  stroke(LINE, 6.8, WHALE_BODY), ...solid(FUR, FLUKES, blob('84,34 112,22 108,40 98,48 98,70 89,64 91,48')), fill(FUR, WHALE_BODY), ...lightOf( blob('14,48 22,38 34,34 27,40 20,48 15,56')),
  { ...fill(WHITE, blob('0,68 20,74 44,74 62,68 76,74 94,70 90,100 0,100')), inside: WHALE_BODY },
  { ...stroke(LINE, 1.8, curve('18,81 22,88 28,95'), curve('30,82 33,90 38,96'), curve('43,82 45,90 48,97'), curve('56,81 58,88 62,95')), inside: WHALE_BODY },
  { ...stroke(LINE, 2.4, curve('2,67 20,74 44,74 60,67 63,60')), inside: WHALE_BODY },
  ...solid(FUR, blob('62,72 72,70 80,76 84,86 80,96! 70,92 62,84'), blob('74,68 92,84 78,100 66,90 74,84')),
  ...eyes(39, 54, 6, 14.4), stroke(LINE, 2.6, curve('18,45 24,41 30,43'), curve('47,42 53,40 60,44')),
  fine(fill(ACCENT, oval(14, 64, 4, 2.6), oval(66, 63, 2.4, 1.8))),
], -1, 4, 0.92);

const ARM = (d: string, w = 13): Drawing => [stroke(LINE, w + 6.8, curve(d)), stroke(FUR, w, curve(d))];
const SUCKERS = [[14, 73.6], [20, 80], [86, 73.6], [80, 80], [39, 87], [61, 87], [34, 92.6], [66, 92.6]] as const;
export const OCTOPUS: Drawing = [
  ...ARM('34,60 18,62 7,54 6,42 14,38', 10), ...ARM('66,60 82,62 93,54 94,42 86,38', 10),
  ...ARM('36,66 26,78 12,80 3,72', 11), ...ARM('64,66 74,78 88,80 97,72', 11),
  ...ARM('46,70 42,86 32,95 20,93', 11.4), ...ARM('54,70 58,86 68,95 80,93', 11.4),
  ...solid(FUR, sym('50,0 64,2 76,10 82,24 80,38 73,50 70,62 64,72 58,78 50,74'), blob('66,-2 100,20 90,60 66,80 50,78 62,64 68,48 74,34 72,16'), blob('26,24 32,13 43,7 37,15 30,24 28,34')),
  fine(fill(ACCENT, oval(40, 8, 3.4, 2.2), oval(66, 13, 4, 3), oval(57, 6.4, 2, 1.6), oval(71, 22, 2, 2.4))),
  fine(fill(ACCENT, ...SUCKERS.map(([x, y]) => oval(x, y, 1.9)))),
  ...eyes(50, 34, 7.6, 12), stroke(LINE, 2.6, curve('29,21 36,17.4 43,20'), curve('57,20 64,17.4 71,21')),
  ...laugh(50, 50, 9.6), fine(fill(ACCENT, oval(30, 47, 3.6, 2.2), oval(70, 47, 3.6, 2.2))),
];
