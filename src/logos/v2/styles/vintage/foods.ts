import { circle, rect } from '../../../geometry';
import { blob, box, curve, cut, cutLine, fill, fine, oval, place, polar, polygon, shade, stroke, times, type Drawing, type Part, type Point } from '../../pen';
import { leaf, taper, underLeaf } from '../brush';

const on = (shape: string, part: Part): Part => ({ ...part, inside: shape });
const RIGHT = box(50, -10, 70, 120);

const petal = (r: number, long: number, turn: number, wide: number) => place(blob(`0,${-r}! ${-wide},${-r - long * 0.45} 0,${-r - long}! ${wide},${-r - long * 0.45}`), 50, 44, 1, turn);
const sunflower: Drawing = [
  fill(3, taper('50,60 51,80 49,99', [4.4, 4.4, 5.4]), leaf(50, 95, 40, -28, 0.3), leaf(50, 98, 40, -156, 0.3)), shade(-0.25, fill(3, underLeaf(50, 95, 40, -28, 0.3), underLeaf(50, 98, 40, -156, 0.3, true))),
  cut(circle(50, 44, 41)),
  fill(1, ...times(14, (i) => petal(18, 25, i * (360 / 14) + 180 / 14, 5.4))),
  cutLine(1.8, ...times(14, (i) => petal(16, 25, i * (360 / 14), 5.4))), fill(0, ...times(14, (i) => petal(16, 25, i * (360 / 14), 5.4))),
  cut(circle(50, 44, 19.6)), fill(2, circle(50, 44, 17.4)), on(circle(50, 44, 17.4), shade(-0.28, fill(2, box(50, 20, 30, 50)))),
  fine(fill(0, ...[[4.2, 6], [8.6, 11], [13, 16]].flatMap(([r, count]) => times(count!, (i) => circle(...polar(50, 44, r!, (i * 360) / count! + r! * 7), 1.05))))),
];

const berries: Point[] = [4, 5, 4, 3, 2, 1].flatMap((count, row) => times(count, (i): Point => [50 + (i - (count - 1) / 2) * 15.6, 35 + row * 12.4]));
const grapes: Drawing = [
  stroke(1, 4, curve('50,28 49,14 55,3')), stroke(1, 2.4, curve('52,14 66,16 78,10 82,18 75,20 74,13 86,6')),
  fill(2, ...berries.map(([x, y]) => circle(x, y, 7))),
  shade(-0.28, fill(2, ...berries.map(([x, y]) => place(blob('3,-6.3! 7,-1 4,5.6 -2,6.7! 3,2', 0.36), x, y)))),
  fine(fill(0, ...berries.map(([x, y]) => place(oval(0, 0, 1.3, 2.2), x - 3, y - 2.8, 1, 38)))),
  cutLine(3, blob('50,12! 41,14 38,4! 30,11 18,9! 22,18 13,26! 24,27 24,37! 34,31 41,36! 43,27 51,25!')),
  fill(3, blob('50,12! 41,14 38,4! 30,11 18,9! 22,18 13,26! 24,27 24,37! 34,31 41,36! 43,27 51,25!')),
  fine(cutLine(1.5, curve('48,18 36,19 21,23'), curve('38,19 35,13 35,9'), curve('36,19.4 34,25 30,30'))),
];

const sprig = [[20, 78, -128, 24], [29, 67, 8, 27], [35, 57, -142, 27], [45, 47, -2, 29], [51, 39, -148, 27], [62, 30, 4, 28], [66, 27, -138, 23], [78, 18, -34, 22]] as const;
const olive = (x: number, y: number, turn: number): Part[] => {
  const d = place(oval(0, 0, 8.6, 11), x, y, 1, turn);
  return [cutLine(2.4, d), fill(0, d), on(d, fill(1, place(blob('4,-14! 5,-2 0,7 -10,9! -8,16! 14,16! 14,-14!'), x, y, 1, turn)))];
};
const olives: Drawing = [
  stroke(1, 2.6, curve('40,56 44,66 45,72'), curve('56,40 63,50 65,55'), curve('29,69 27,80 26,84')),
  fill(1, taper('8,94 26,71 52,40 82,16', [5, 4, 3, 1.6])),
  fill(3, ...sprig.map(([x, y, turn, long]) => leaf(x, y, long, turn, 0.19))),
  shade(0.22, fill(3, ...sprig.map(([x, y, turn, long]) => underLeaf(x, y, long, turn, 0.19, turn < -90)))),
  ...olive(47, 78, 6), ...olive(68, 63, -6), ...olive(27, 88, 4),
];

const lemonBody = blob('6,56! 14,51 20,38 36,28 54,29 70,40 76,51! 84,56! 77,62 70,74 54,83 36,83 20,73 13,61', 0.34);
const lemon: Drawing = [
  stroke(1, 3.6, curve('45,30 46,22 42,15')), fill(3, leaf(46, 24, 42, -24, 0.28), leaf(44, 22, 28, -164, 0.28)), shade(-0.25, fill(3, underLeaf(46, 24, 42, -24, 0.28), underLeaf(44, 22, 28, -164, 0.28, true))),
  cutLine(2.4, lemonBody), fill(0, lemonBody), on(lemonBody, fill(1, blob('78,34! 66,56 46,70 22,68 8,58! 8,100! 90,100! 90,34!'))),
  fine(cut(...([[28, 45], [36, 39], [37, 50], [46, 44], [28, 57], [48, 56], [57, 48]] as const).map(([x, y]) => oval(x, y, 1.2, 0.9)))),
  cutLine(3, circle(74, 74, 21)), fill(1, circle(74, 74, 21)), fill(0, circle(74, 74, 17.6)),
  fill(1, ...times(8, (i) => place(blob('0,-3! -4.8,-13.4! 0,-15.6 4.8,-13.4!', 0.3), 74, 74, 1, i * 45))),
];

const pod = taper('30,26 52,26 74,44 76,68 58,86 30,92', [17, 23, 23, 19, 12, 1]);
const chilli: Drawing = [
  fill(2, pod), on(pod, shade(-0.28, fill(2, taper('34,40 52,38 66,52 66,68 50,82 28,92', [9, 10, 11, 10, 8, 2])))),
  fine(fill(0, taper('50,21 68,28 79,46 80,56', [0.8, 3.4, 3.4, 0.8]))),
  cutLine(2.6, blob('40,14! 46,22 43,26 47,32 40,33 38,41! 30,41 20,36 17,26 22,16 31,13')), fill(3, blob('40,14! 46,22 43,26 47,32 40,33 38,41! 30,41 20,36 17,26 22,16 31,13')),
  fill(3, taper('24,25 13,19 8,5', [7, 5, 5.4])),
];

const crust = blob('5,70 7,55 21,38 44,25 69,18 89,23 97,38 91,56 74,72 48,84 21,85', 0.34);
const scores = [[20, 60], [36, 50], [52, 41.5], [68, 35], [83, 31]].map(([x, y]) => place(blob('-3,17! -7,4 -2,-10 7,-17! 6,-4 4,8', 0.36), x!, y!)).join('');
const loaf: Drawing = [
  fill(1, crust), on(crust, shade(-0.28, fill(1, blob('4,72! 24,75 50,69 76,56 99,36! 104,92! 4,94!')))),
  on(crust, cutLine(1.4, scores)), on(crust, fill(0, scores)),
  fine(cut(...([[34, 72], [44, 74], [52, 66], [60, 68], [68, 58], [28, 78], [80, 55], [18, 76]] as const).map(([x, y]) => oval(x, y, 1.3, 0.9)))),
];

const slice = blob('50,98 45,90 20,34! 30,27 50,24 70,27 80,34! 55,90', 0.24);
const rind = blob('10,30 11,20 24,12 50,7 76,12 89,20 90,30 82,35 70,30 50,27 30,30 18,35', 0.36);
const topping = (x: number, y: number, r: number): Part[] => [on(slice, cutLine(1.6, circle(x, y, r))), on(slice, fill(2, circle(x, y, r))), on(slice, shade(-0.28, fill(2, place(blob('0.4,-0.92! 1,-0.1 0.56,0.82 -0.3,0.95! 0.4,0.3', 0.36), x, y, r))))];
const pizza: Drawing = [
  fill(0, slice, blob('30,54! 38,54! 37,68 34.6,72 32,68'), blob('62,60! 70,48! 70,66 67,71 64,67')), on(slice, fill(1, polygon([[80, 30], [50, 100], [90, 100], [90, 30]]))), on(slice, fill(0, polygon([[74, 30], [50, 90], [40, 60], [50, 20]]))),
  ...topping(36, 43, 8.4), ...topping(62, 47, 8.4), ...topping(49, 68, 7.6),
  cutLine(2, rind), fill(1, rind), on(rind, shade(-0.28, fill(1, blob('8,26! 24,23 50,18 76,23 92,26! 92,40! 8,40!')))),
  cutLine(1.4, leaf(43, 58, 17, -14, 0.34)), fill(3, leaf(43, 58, 17, -14, 0.34)), fine(cutLine(1.1, 'M45 57.6L56 55')),
];

const cheese: Drawing = [
  fill(2, 'M5 34V60C5 72 25 81 50 81C75 81 95 72 95 60V34Z'), shade(-0.28, fill(2, 'M78 48V76C88 72 95 66 95 60V34Z')), cutLine(2, oval(50, 34, 45, 21)), fill(0, oval(50, 34, 45, 21)),
  // The piece that was cut out, and the paste seen inside.
  cut(polygon([[50, 34], [32, 53.6], [32, 100], [110, 100], [110, 36], [94, 39]])),
  fill(0, polygon([[50, 35], [34, 53], [34, 79.6], [50, 61]])), fill(1, polygon([[50, 35], [93.4, 40], [93.4, 66], [50, 61]])), cutLine(1.6, 'M50 34V62', polygon([[50, 34.4], [33, 53.4]]), polygon([[50, 34.4], [95, 39.6]])),
  cut(oval(42, 57, 2.6, 4), oval(38.4, 68, 1.6, 2.6), oval(63, 46, 4.4, 3.4), oval(79, 55, 5, 4), oval(61, 57, 2.4, 2), oval(83, 45.6, 2.2, 1.6), oval(23, 30, 5, 2.4), oval(39, 22, 4, 1.8), oval(33, 40, 3.4, 1.7), oval(61, 23, 5.4, 2.4), oval(78, 31, 3.4, 1.6)),
  cutLine(3, polygon([[49, 78], [92, 68], [98, 74], [98, 97], [49, 97]])),
  fill(0, polygon([[49, 80], [92, 69], [98, 77]])), fill(1, polygon([[49, 80], [90, 77.8], [90, 97], [49, 97]])), fill(2, polygon([[90, 77.8], [98, 77], [98, 94], [90, 97]])),
  cutLine(1.6, 'M49 80L98 77', 'M90 78V97'), cut(oval(63, 89, 3.6, 3), oval(79, 85, 4, 3), oval(76, 93, 2, 1.6)),
];

const cone = polygon([[28, 53], [72, 53], [50, 99]]);
const lower = blob('24,54 20,44 27,33 40,28 60,28 73,33 80,44 76,54 70,57 65,54 59,61 53,55 46,60 41,54 34,58');
const upper = blob('30,33 28,21 37,10 50,6 63,10 72,21 70,33 63,36 57,33 50,39 43,33 37,37');
const iceCream: Drawing = [
  fill(1, cone), on(cone, shade(-0.28, fill(1, RIGHT))), { ...cutLine(1.7, ...times(6, (i) => `M${16 + i * 13} 50L${42 + i * 13} 100`), ...times(6, (i) => `M${84 - i * 13} 50L${58 - i * 13} 100`)), inside: cone },
  cutLine(2.6, lower), fill(2, lower), on(lower, shade(-0.28, fill(2, blob('62,24! 70,40 62,48 58,66! 90,66! 90,24!')))),
  cutLine(2.6, upper), fill(0, upper), on(upper, fill(1, blob('58,2! 64,18 58,28 56,42! 90,42! 90,2!'))),
  cutLine(2, circle(50, 5.6, 5.4)), fill(2, circle(50, 5.6, 5.4)),
];

const bottle = blob('23,5! 35,5! 35,28 45,40 46,50 46,94! 43,98! 15,98! 12,94! 12,50 13,40 23,28', 0.3);
const bowl = 'M57 43H93C95 60 88 72 75 72C62 72 55 60 57 43Z';
const wine: Drawing = [
  fill(3, bottle), on(bottle, shade(-0.28, fill(3, box(35, 0, 20, 100)))), fill(2, box(22.4, 5, 13.2, 14)), shade(-0.28, fill(2, box(30.6, 5, 5, 14))), cut(box(21, 19, 16, 1.8)),
  fill(0, box(12, 54, 34, 27)), fill(1, box(36, 54, 10, 27)), fine(fill(2, ...([[24, 63], [29, 63], [34, 63], [26.5, 67.6], [31.5, 67.6], [29, 72.2]] as const).map(([x, y]) => circle(x, y, 2.3)))),
  fill(0, bowl, box(73.4, 70, 3.4, 22), blob('60,95.6! 66,92.4 75,91 84,92.4 90,95.6! 88,98! 62,98!')), cut('M59.6 46H90.4L90.6 53H59.4Z'), fill(2, 'M59.8 53H90.2C90 62 84 69 75 69C66 69 60 62 59.8 53Z'), { ...shade(-0.28, fill(2, blob('78,50! 82,58 78,65 70,72! 95,72! 95,50!'))), inside: 'M59.8 53H90.2C90 62 84 69 75 69C66 69 60 62 59.8 53Z' },
];

const glass = blob('18,30! 72,30! 75,60 74,92! 70,97! 20,97! 16,92! 15,60', 0.3);
const foam = blob('14,38 9,28 14,19 23,18 27,8 40,5 50,11 62,8 71,17 80,21 82,31 76,39 70,37 66,42 60,37 48,37! 47,51 42,56 37,51 36,38! 26,41 20,37');
const beer: Drawing = [
  stroke(0, 7.6, curve('72,46 86,44 92,53 91,72 84,80 72,80')), cutLine(2.4, glass), fill(1, glass), on(glass, shade(-0.28, fill(1, box(58, 20, 30, 90)))),
  fine(fill(0, rect(23, 58, 6, 30, 3))), cut(rect(35, 60, 6, 28, 3), rect(48, 48, 6, 40, 3)), cut(rect(61, 48, 6, 40, 3)), { ...fill(0, box(10, 92, 80, 8)), inside: glass },
  cutLine(2.6, foam), fill(0, foam), on(foam, fill(1, blob('90,14! 74,28 62,33 44,31 26,33 8,32! 8,44! 34,44! 34,60! 42,60! 43,44! 90,46!'))),
  fine(cut(circle(33, 19, 2.6), circle(44, 21.6, 1.7), circle(58, 18, 2.1), circle(24, 26, 1.5))),
];

const puff = blob('26,60! 14,56 6,44 10,30 23,25 30,12 44,8 50,10 60,6 72,12 77,25 90,30 94,44 86,56 74,60!');
const chefHat: Drawing = [
  fill(0, puff), on(puff, fill(1, blob('70,0! 72,24 80,34 76,48 70,64! 100,64! 100,0!'))), cutLine(2, curve('34,58 33,46 28,38'), curve('50,58 50,42 50,36'), curve('66,58 67,46 72,38')),
  fill(2, 'M26 63C40 60 60 60 74 63L72.6 77C60 74 40 74 27.4 77Z'), { ...shade(-0.28, fill(2, box(62, 55, 20, 30))), inside: 'M26 63C40 60 60 60 74 63L72.6 77C60 74 40 74 27.4 77Z' },
  fill(3, blob('50,84! 57,80 66,83 74,88 83,82! 82,93 71,98 58,96 50,91! 42,96 29,98 18,93 17,82! 26,88 34,83 43,80')),
];

export const VINTAGE_FOODS: Record<string, Drawing> = {
  'sunflower.vintage': sunflower, 'grapes.vintage': grapes, 'olive.vintage': olives, 'lemon.vintage': lemon, 'chilli.vintage': chilli, 'loaf.vintage': loaf,
  'pizza.vintage': pizza, 'cheese.vintage': cheese, 'iceCream.vintage': iceCream, 'bottle.vintage': wine, 'beer.vintage': beer, 'chefHat.vintage': chefHat,
};
