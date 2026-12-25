/** Signs and labels of the fifties: flat inks, a lit side and a shaded one, wedge-shaped highlights. */
import { circle, rect } from '../../geometry';
import { blob, box, curve, cut, cutLine, fill, fine, mirrored, oval, place, polar, polygon, shade, stroke, times, type Drawing, type Part, type Point } from '../pen';
import { VINTAGE_ANIMALS } from './vintage/animals';
import { VINTAGE_FOODS } from './vintage/foods';
import { VINTAGE_MORE } from './vintage/more';
import { VINTAGE_THINGS } from './vintage/things';

/** Colours: light, shade, accent, dark. */
const wrench = blob('-5,40 -4,-14 -11,-20 -12,-31 -5,-39! -5,-28! 0,-25! 5,-28! 5,-39! 12,-31 11,-20 4,-14 5,40 0,45', 0.25);
const handle = polygon([[-3, -22], [3, -22], [4, 44], [-4, 44]]);
const hammerHead = blob('-17,-34! 8,-34! 17,-31 22,-24! 13,-25 8,-21! -17,-21! ', 0.3);

const pine = (x: number, y: number, s: number) => polygon([[0, -30], [6, -18], [3.4, -18], [9, -8], [5, -8], [12, 3], [-12, 3], [-5, -8], [-9, -8], [-3.4, -18], [-6, -18]].map(([a, b]) => [x + a! * s, y + b! * s] as Point)) + box(x - 1.6 * s, y + 2 * s, 3.2 * s, 5 * s);

const grain = blob('0,0 4.6,-6 3.4,-13 0,-18! -3.4,-13 -4.6,-6', 0.34);
const halfGrain = blob('0,0 4.6,-6 3.4,-13 0,-18!', 0.34);
const ear = (x: number, y: number, turn: number, s: number, mirror: boolean): Part[] => {
  const seats = [...times(5, (i) => [[2.2, -i * 9, 34], [-2.2, -i * 9, -34]]).flat(), [0, -46, 0]] as [number, number, number][];
  const to = (d: string) => seats.map(([gx, gy, gt]) => place(place(d, gx, gy, 1, gt), x, y, s, turn, mirror)).join('');
  return [stroke(1, 2.2, place(curve('5,48 1,20 0,-44'), x, y, s, turn, mirror)), fill(0, to(grain)), fine(fill(1, to(halfGrain)))];
};
const BEAN = (x: number, y: number, s: number, turn: number): Part[] => [
  fill(1, place(oval(0, 0, 7, 10), x, y, s, turn)), cutLine(1.7 * s, place(curve('1,-10 -2.5,-3 2.5,3 -1,10'), x, y, s, turn)),
];

export const VINTAGE: Record<string, Drawing> = {
  'tools.vintage': [
    fill(1, place(handle, 50, 52, 1, 45)), fill(0, place(box(-3.4, -22, 3.4, 66), 50, 52, 1, 45)),
    cutLine(3, place(wrench, 50, 52, 1, -45)), fill(0, place(wrench, 50, 52, 1, -45)), { ...fill(1, place(box(0, -45, 20, 100), 50, 52, 1, -45)), inside: place(wrench, 50, 52, 1, -45) },
    cutLine(3, place(hammerHead, 50, 52, 1, 45)), fill(2, place(hammerHead, 50, 52, 1, 45)), { ...shade(-0.28, fill(2, place(box(-30, -27, 60, 20), 50, 52, 1, 45))), inside: place(hammerHead, 50, 52, 1, 45) },
  ],
  'mountain.vintage': [
    ...times(9, (i) => { const a = -168 + i * 19.5; return fill(2, polygon([polar(50, 50, 24, a - 3.4), polar(50, 50, i % 2 === 0 ? 50 : 42, a - 1.6), polar(50, 50, i % 2 === 0 ? 50 : 42, a + 1.6), polar(50, 50, 24, a + 3.4)])); }),
    fill(2, 'M29 50A21 21 0 0 1 71 50Z'),
    cutLine(3.4, polygon([[50, 22], [88, 76], [12, 76]]), polygon([[25, 42], [48, 76], [2, 76]]), polygon([[75, 42], [98, 76], [52, 76]])),
    fill(0, polygon([[25, 42], [48, 76], [2, 76]]), polygon([[75, 42], [98, 76], [52, 76]])),
    fill(1, polygon([[25, 42], [48, 76], [28, 76], [31, 64], [24, 56]]), polygon([[75, 42], [98, 76], [78, 76], [81, 64], [74, 56]])),
    cutLine(3, polygon([[50, 22], [88, 76], [12, 76]])),
    fill(0, polygon([[50, 22], [88, 76], [12, 76]])), fill(1, polygon([[50, 22], [88, 76], [56, 76], [61, 64], [52, 56], [57, 44], [50, 38]])),
    fill(3, polygon([[50, 22], [61, 37.6], [56, 42], [51, 37], [46, 44], [38, 39]])),
    cutLine(2.6, pine(22, 82, 0.8), pine(36, 86, 0.95), pine(66, 86, 0.95), pine(80, 82, 0.8)), fill(3, pine(22, 82, 0.8), pine(36, 86, 0.95), pine(66, 86, 0.95), pine(80, 82, 0.8)),
  ],
  'cup.vintage': [
    ...BEAN(24, 87, 0.62, 60), ...BEAN(76, 87, 0.62, -60),
    fill(0, blob('41,34 36,27 42,20 44,12 41,5! 49,13 47,21 42,27', 0.34), blob('55,34 50,27 56,20 58,12 55,3! 63,13 61,21 56,27', 0.34)),
    stroke(0, 5, curve('75,50 86,48 90,57 84,66 70,68')),
    fill(0, blob('22,42! 78,42! 77,58 70,71 58,78! 42,78! 30,71 23,58', 0.34)),
    { ...fill(1, blob('62,42! 78,42! 77,58 70,71 58,78! 50,78! 62,66 64,54', 0.34)) },
    fine(fill(1, blob('28,47! 32,47! 33,56 37,64! 30,58', 0.3))),
    fill(2, 'M36 60C36 52 47 52 50 59C53 52 64 52 64 60C64 67 55 71 50 75C45 71 36 67 36 60Z'),
    cutLine(2.6, rect(20, 82, 60, 6, 3)), fill(0, rect(20, 82, 60, 6, 3)),
  ],
  'anchor.vintage': [
    fill(0, box(46, 26, 8, 62), blob('24,31! 76,31! 78,35 76,39! 24,39! 22,35')), fill(1, box(50, 26, 4, 62), box(50, 35, 27, 4)),
    fill(0, circle(50, 16, 11)), cut(circle(50, 16, 5.2)),
    fill(0, blob('50,98 27,91 12,72 10,61! 2,65! 11,44! 26,57! 20,60 31,79 50,86!')), fill(1, mirrored(blob('50,98 27,91 12,72 10,61! 2,65! 11,44! 26,57! 20,60 31,79 50,86!'))),
  ],
  'wheat.vintage': [
    ...ear(30, 52, -34, 0.92, false), ...ear(70, 52, 34, 0.92, true),
    // Between the ears, the sails of the mill.
    fill(2, ...times(4, (i) => place(box(-1.1, -17, 2, 15) + box(1.8, -17, 5, 11.5), 50, 26, 1.05, i * 90 + 24)), circle(50, 26, 3.4)),
  ],
  'waves.vintage': [
    fill(0, blob('0,60! 10,46 24,42 34,50! 28,49 24,54 28,60 40,60 50,48 64,42 74,50! 68,49 64,54 68,60 82,60 92,50 100,46! 100,70! 0,70!', 0.36)),
    fill(1, box(0, 73, 100, 5), box(10, 81, 80, 4), box(24, 88, 52, 3)),
  ],
  ...VINTAGE_ANIMALS, ...VINTAGE_FOODS, ...VINTAGE_THINGS, ...VINTAGE_MORE,
};
