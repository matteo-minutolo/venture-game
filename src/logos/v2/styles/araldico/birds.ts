/** Birds of the shield, facing left. */
import { circle } from '../../../geometry';
import { blob, curve, cut, cutLine, fill, fine, mirrored, place, stroke, type Drawing } from '../../pen';
import { over } from './kit';

/** A feather bent like a sabre, `bend` off its line at the tip. */
const sabre = (x0: number, y0: number, x1: number, y1: number, w: number, bend: number) => {
  const long = Math.hypot(x1 - x0, y1 - y0);
  const turn = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI;
  return place(blob(`0,${-w * 0.4} ${long * 0.45},${-w * 0.56 - bend} ${long * 0.85},${-w * 0.36 - bend * 0.5} ${long},0! ${long * 0.6},${w * 0.5 - bend * 0.8} 0,${w * 0.5}`), x0, y0, 1, turn);
};
const TALON = blob('-1,-2 5,-2.8 10.4,-0.4 12,6! 8,2.4 1,2.2');
const ARM = blob('56,34 64,33 71,26 76,14 83,3 92,-3 100,-1 101,6 96,9! 95,20 90,31 81,41 70,48 59,48');
const THIGH = blob('56,54 65,59 72,68 80,74! 75,77 77,83! 70,80 66,84! 62,77 55,70', 0.32);
const SHANK = 'M71 76L75 87';
const TALONS = [place(TALON, 75, 87.4, 1, 6), place(TALON, 75, 87.4, 1, 50), place(TALON, 75, 87.4, 1, 94), place(TALON, 75, 87.4, 0.8, -8, true)];
/** Displayed: wings open to the tips, talons spread, the beak open to the left. */
export const EAGLE: Drawing = [
  // Tail.
  ...([[47, 70, 27, 96, 8, -3], [48, 72, 38, 105, 8.4, -2]] as const).flatMap(([a, b, c, d, w, k]) => { const f = sabre(a, b, c, d, w, k); return over(0, f, mirrored(f)); }),
  ...over(0, blob('46,70 54,70 56,92 50,109! 44,92')),
  // Quills, from the body outwards, then the arm of the wing that curls at the top.
  ...([[62, 42, 72, 73, 9, 3], [68, 38, 83, 73, 9, 4], [75, 32, 92, 67, 9, 5], [82, 24, 99, 57, 9, 5], [87, 16, 103, 44, 9, 5], [89, 8, 104, 29, 8.6, 5]] as const).flatMap(([a, b, c, d, w, k]) => { const f = sabre(a, b, c, d, w, k); return over(0, f, mirrored(f)); }),
  ...over(0, ARM, mirrored(ARM)),
  // Thighs in points, shanks, talons.
  ...over(0, THIGH, mirrored(THIGH)),
  cutLine(6, SHANK, mirrored(SHANK)), ...TALONS.map((d) => cutLine(2.6, d, mirrored(d))), stroke(1, 3.6, SHANK, mirrored(SHANK)), ...TALONS.map((d) => fill(1, d, mirrored(d))),
  ...over(0, blob('42,34 50,28 58,34 64,43 63,56 57,67 50,75 43,67 37,56 36,43')),
  // Neck in points at the back, a flat brow, a deep hook.
  ...over(0, blob('40,3 47,-3 55,-3 61,2! 59,5 67,9! 60,12 67,20! 60,21 65,32! 57,30 50,41! 43,30 36,33! 41,25 42,18 38,13 37,7', 0.34)),
  fill(1, blob('41,3 35,1.4 29,4 26,10 27.4,18! 30.4,12.8 35,11 40,10.4')), fill(1, blob('40,13 35.6,13.6 32,16.4! 36.4,17.6 41.4,16.6')),
  cut(blob('42.4,3! 53,4.4! 50,8.6 45.4,8.4')), fill(1, circle(47.6, 5.9, 1.3)), cut(circle(34.6, 6, 0.9)),
  fine(cutLine(1.4, ...[[45, 43], [55, 43], [40.6, 50], [50, 50], [59.4, 50], [45, 57], [55, 57], [50, 64]].map(([x, y]) => curve(`${x! - 3},${y! - 1.4} ${x},${y! + 1.8} ${x! + 3},${y! - 1.4}`)))),
  fine(cutLine(1.4, ...['64,41 74,33 82,20', '66,45 77,38 86,26'].flatMap((d) => [curve(d), mirrored(curve(d))]), curve('54,10 56,16 53,23'), curve('48,15 48,21 45,26'))),
];

const SICKLES = ['66,62 72,40 84,24 99,20! 90,34 84,50 80,68', '68,60 68,34 74,12 90,0! 83,18 80,38 80,60', '70,66 82,50 94,44 106,46! 96,54 88,64 82,74', '66,58 60,34 62,12 72,-6! 71,12 73,32 78,54', '72,70 86,62 97,60 105,66! 94,68 86,74 78,78'] as const;
export const ROOSTER: Drawing = [
  ...[2, 4, 0, 1, 3].flatMap((i) => over(0, blob(SICKLES[i]!))),
  // Legs with their spurs.
  stroke(1, 4, 'M46 80L44 97', 'M60 80L62 97'), stroke(1, 3, 'M44 96L35 99', 'M44 96L43 101', 'M44 96L53 99', 'M62 96L54 101', 'M62 96L63 101.6', 'M62 96L72 99'), fill(1, blob('46,88 52,90 53,86! 47,85'), blob('60,88 67,90 68,86! 61,85')),
  ...over(0, blob('42,74 54,74 52,84 46,88 41,83')), ...over(0, blob('56,74 68,72 67,82 61,88 56,84')),
  ...over(0, blob('30,34 44,30 54,44 66,54 79,62 80,72 70,82 54,85 38,80 27,68 24,52')),
  // Hackle in points, wing.
  ...over(0, blob('26,18 38,15 46,26 56,42! 50,42 54,54! 45,49 45,60! 37,51 33,60! 29,50 22,54! 23,38', 0.3)),
  ...over(0, blob('42,60 52,54 64,58 77,66! 70,68 74,75! 64,73 63,80! 55,75 48,77 42,70')),
  // Comb, wattle, beak, head.
  ...over(1, blob('22,10 17,0! 24,2 26,-8! 32,-1 39,-7! 40,2 49,0! 46,8 50,13! 42,17 30,14')),
  ...over(1, blob('22,24 27,27 28,36 23,42 18,36 18,28')),
  ...over(0, blob('24,8 34,7 42,14 42,24 34,30 24,27 19,20 19,13')),
  fill(1, blob('22,13 13,13 5,20! 13,21 17,24! 22,23')), cut(circle(28, 15.4, 2)),
  fine(cutLine(1.3, curve('32,34 34,42 33,50'), curve('40,30 44,38 46,47'), curve('26,34 26,41 25,46'), curve('50,62 58,63 66,67'), curve('49,68 55,70 60,73'), curve('84,20 78,34 76,48'), curve('92,28 84,42 80,56'))),
];
