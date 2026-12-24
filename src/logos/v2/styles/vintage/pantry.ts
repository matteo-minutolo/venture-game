/** Fruit, bread, sweets and dishes, as on tins and shop signs. */
import { circle, rect } from '../../../geometry';
import { blob, box, curve, cut, cutLine, fill, fine, mirrored, oval, place, polar, polygon, shade, stroke, times, type Drawing, type Part } from '../../pen';
import { leaf, taper, underLeaf } from '../brush';
import { both, dusk, mass, moved, on } from './ink';

/** A leaf with its lower half in the shade and its rib cut out. */
export const frond = (x: number, y: number, long: number, turn: number, wide = 0.26): Part[] => [
  ...mass(3, leaf(x, y, long, turn, wide), '', 2), shade(-0.25, fill(3, underLeaf(x, y, long, turn, wide, turn < -90 || turn > 90))),
];
const sun = (cx: number, cy: number, r: number) => place(blob('0.28,-1.1! 0.62,-0.4 0.4,0.4 -0.3,0.84 -0.9,0.7! -0.6,1.3! 1.3,1.3! 1.3,-1.1!'), cx, cy, r);
const shine = (x: number, y: number, s = 1, turn = 35): Part => fine(fill(0, place(oval(0, 0, 2.6, 6.4), x, y, s, turn)));

const wedge = (d: string) => place(d, 63, 68, 1, -24);
const citrus: Drawing = moved([
  ...mass(2, oval(42, 52, 39), sun(42, 52, 39)), fine(cut(...times(9, (i) => oval(...polar(38, 50, 12 + (i % 3) * 8, i * 137), 1.1)))),
  stroke(1, 4, curve('42,16 43,10 40,3')), ...frond(42, 14, 40, -12, 0.27), ...frond(40, 14, 28, -164, 0.27),
  ...mass(1, wedge('M-34 0C-34 19 -19 34 0 34C19 34 34 19 34 0Z'), '', 3.4), fill(0, wedge('M-30 0C-30 17 -17 30 0 30C17 30 30 17 30 0Z')),
  fill(2, ...times(5, (i) => wedge(place(blob('0,3! 7.6,21.6! 0,26.4 -7.6,21.6!', 0.3), 0, 0, 1, -72 + i * 36)))),
], 0.5, -0.5, 0.98);

const cherry = (x: number, y: number, r: number): Part[] => {
  const d = place(blob('0,-0.8 0.5,-0.97 1,-0.4 0.92,0.4 0.4,0.95 0,1 -0.4,0.95 -0.92,0.4 -1,-0.4 -0.5,-0.97'), x, y, r);
  return [...mass(2, d, sun(x, y, r), 3), shine(x - r * 0.5, y - r * 0.3, r / 24)];
};
const cherries: Drawing = [
  ...cherry(73, 74, 23), ...cherry(27, 68, 24),
  fill(1, taper('28,51 34,30 48,14 60,5', [3, 3, 3.6, 6]), taper('73,57 72,36 66,20 60,5', [3, 3, 3.6, 6])), ...frond(60, 7, 40, 24, 0.3), fine(cutLine(1.3, place('M4 0L34 0', 60, 7, 1, 24))), 
];

const potBody = blob('12,46! 88,46! 87,78 82,92 74,97! 26,97! 18,92 13,78', 0.26);
const pot: Drawing = [
  fill(0, ...[30, 50, 70].map((x) => taper(`${x},20 ${x - 5},13 ${x + 3},7 ${x - 1},0`, [1, 4, 4, 1]))),
  stroke(1, 5, 'M14 58H4V68H15', 'M86 58H96V68H85'), ...mass(2, potBody, blob('66,40! 68,70 58,100! 100,100! 100,40!'), 2.4), fine(fill(0, rect(21, 54, 5, 26, 2.5))),
  ...mass(2, blob('14,40! 20,32 36,27 50,26 64,27 80,32 86,40!'), blob('60,20! 72,32 74,44! 95,44! 95,20!')), ...mass(0, rect(8, 40, 84, 6, 2), box(68, 38, 30, 10), 2), ...mass(1, rect(43, 20, 14, 6, 3)),
];

const hex = (x: number, y: number, r: number) => polygon(times(6, (i) => polar(x, y, r, i * 60 - 90)));
const CELLS: [number, number, number][] = [[28.5, 17, 2], [50, 17, 0], [71.5, 17, 2], [17.7, 35.6, 1], [39.2, 35.6, 2], [60.8, 35.6, 2], [82.3, 35.6, 1], [28.5, 54.2, 2], [50, 54.2, 1], [71.5, 54.2, 0], [39.2, 72.8, 2], [60.8, 72.8, 2]];
const honey: Drawing = [
  fill(2, blob('36,72! 36,86 40,90 44,86 44,80! 54,78! 54,92 58.6,99 63.4,92 64,72!', 0.34)), shade(-0.28, fill(2, blob('59,78! 60,92 58.6,99 63.4,92 64,72!', 0.34))),
  ...CELLS.flatMap(([x, y, c]) => [...mass(1, hex(x, y, 11.6), polygon([polar(x, y, 11.6, -30), polar(x, y, 11.6, 30), polar(x, y, 11.6, 90), [x, y]]), 1.6), ...(c === 0 ? [cut(hex(x, y, 8.4))] : mass(c === 1 ? 0 : 2, hex(x, y, 8.4), sun(x, y, 7.6)))]),
  fine(fill(0, ...CELLS.filter(([, , c]) => c === 2).map(([x, y]) => place(oval(0, 0, 3.4, 1.2), x - 3, y - 4, 0.9, -30)))),
];

const root = blob('-10,0! -9,-5 0,-8 9,-5 10,0! 8,24 4,46 0,62! -4,46 -8,24', 0.34);
const carrotAt = (x: number, y: number, s: number, t: number): Part[] => {
  const to = (d: string) => place(d, x, y, s, t);
  return [...mass(2, to(root), to(blob('2,-14! 4,20 0,66! 20,66! 20,-14!')), 2.6), on(to(root), cutLine(1.5, to(curve('-10,10 -5,12 -2,11')), to(curve('10,19 5,21 3,20')), to(curve('-9,30 -4,32 -1,31'))))];
};
const tuft = (t: number, l: number): Part[] => {
  const to = (d: string) => place(d, 50, 34, 1, t);
  return [fill(3, to(blob(`-1.4,0! -2,${-l * 0.3} -7,${-l * 0.42}! -4,${-l * 0.5} -9.6,${-l * 0.68}! -4.6,${-l * 0.72} -7,${-l * 0.92}! -2,${-l * 0.88} 0,${-l}! 2,${-l * 0.88} 7,${-l * 0.92}! 4.6,${-l * 0.72} 9.6,${-l * 0.68}! 4,${-l * 0.5} 7,${-l * 0.42}! 2,${-l * 0.3} 1.4,0!`, 0.36)))];
};
const carrot: Drawing = [
  ...tuft(-46, 34), ...tuft(46, 34), ...tuft(-23, 34).map((p) => shade(-0.25, p)), ...tuft(23, 34).map((p) => shade(-0.25, p)), cutLine(2, tuft(0, 33)[0]!.d), ...tuft(0, 33),
  ...carrotAt(41, 38, 0.94, 24), ...carrotAt(59, 38, 0.94, -24), ...carrotAt(50, 37, 1.02, 0), cutLine(2, rect(34, 33, 32, 6, 3)), fill(0, rect(34, 33, 32, 6, 3)),
];

const bug = (x: number, y: number, s: number, m = false): Part[] => {
  const to = (d: string) => place(d, x, y, s, m ? 16 : -16, m);
  return [fill(0, to(blob('0,-3! -8,-12 -3,-16 3,-10')), to(blob('2,-3! 2,-14 9,-14 8,-7'))), fill(1, to(oval(0, 0, 9, 5))), cutLine(1.7 * s, to('M-3 -5L-3 5'), to('M1.6 -5L1.6 5'))];
};
const beehive: Drawing = [
  ...[[86, 41], [75, 42], [64, 40], [53, 36.6], [42, 31], [31, 24], [20.4, 15]].flatMap(([y, w], i) => { const d = rect(50 - w!, y! - 5, w! * 2, 10, 5); return [fill(i % 2 === 0 ? 2 : 0, d), on(d, dusk(i % 2 === 0 ? 2 : 0, box(56 + w! * 0.1, y! - 6, 50, 12)))]; }),
  fill(2, circle(50, 11, 5)), cut('M35 93V80A15 15 0 0 1 65 80V93Z'), stroke(1, 3, 'M37.6 91V80A12.4 12.4 0 0 1 62.4 80V91'), fill(3, box(2, 93, 96, 6)), ...bug(12, 28, 1), ...bug(86, 22, 0.9, true), ...bug(50, 86, 0.8),
];

const berry = blob('50,34 66,27 82,34 88,50 80,70 64,88 50,99 36,88 20,70 12,50 18,34 34,27');
const strawberry: Drawing = [
  fill(3, taper('50,30 51,16 62,3', [4, 4, 6])), ...mass(2, berry, blob('66,20! 72,46 60,74 46,100! 100,100! 100,20!')),
  fill(0, ...([[22, 60], [40, 62], [60, 62], [78, 60], [32, 74], [50, 75], [68, 74], [42, 86], [58, 86]] as const).map(([x, y]) => place(blob('0,-3.2! 2,0.6 0,2.6 -2,0.6'), x, y))),
  ...[mirrored(leaf(50, 30, 34, 8, 0.24)), leaf(50, 30, 34, 8, 0.24), mirrored(leaf(50, 30, 28, 40, 0.26)), leaf(50, 30, 28, 40, 0.26), leaf(50, 28, 24, 90, 0.28)].flatMap((d) => mass(3, d, '', 2.2)), shade(-0.25, fill(3, underLeaf(50, 30, 34, 8, 0.24), underLeaf(50, 30, 28, 40, 0.26))),
];

const pine = blob('50,36 65,38 75,50 78,68 73,86 62,97 50,99 38,97 27,86 22,68 25,50 35,38');
const crownLeaf = (t: number, l: number, w: number) => place(blob(`${-w},4! ${-w},${-l * 0.5} 0,${-l}! ${w},${-l * 0.5} ${w},4!`, 0.34), 50, 38, 1, t);
const pineapple: Drawing = [
  ...([[-62, 32, 5], [62, 32, 5], [-40, 36, 5.6], [40, 36, 5.6]] as const).flatMap(([t, l, w]) => mass(3, crownLeaf(t, l, w), '', 2)), ...([[-19, 38, 6], [19, 38, 6]] as const).map(([t, l, w]) => shade(-0.25, fill(3, crownLeaf(t, l, w)))), ...mass(3, crownLeaf(0, 38, 6.4), '', 2),
  ...mass(2, pine, blob('62,30! 68,60 58,100! 90,100! 90,30!'), 2.6),
  on(pine, cutLine(1.7, ...times(7, (i) => `M${-8 + i * 16} 30L${32 + i * 16} 102`), ...times(7, (i) => `M${108 - i * 16} 30L${68 - i * 16} 102`))),
  on(pine, fine(fill(0, ...times(5, (r) => times(5, (c) => oval(18 + c * 16 + (r % 2) * 8 - 0.4, 44.4 + r * 14.4 - 0.4, 1.7, 2)).join(''))))),
];

const tom = blob('50,27 64,22 82,28 93,44 92,66 80,85 62,94 50,95 38,94 20,85 8,66 7,44 18,28 36,22');
const tomato: Drawing = [
  ...mass(2, tom, blob('70,14! 80,40 74,66 56,84 30,96! 100,100! 100,14!')), shine(24, 48, 1.4, 24), fine(cutLine(1.7, curve('38,38 30,54 32,74'), curve('62,38 70,54 68,74'))),
  ...[leaf(50, 28, 34, 24, 0.17), leaf(50, 28, 34, 156, 0.17), leaf(50, 28, 28, 66, 0.2), leaf(50, 28, 28, 114, 0.2), leaf(50, 28, 32, -16, 0.16), leaf(50, 28, 32, 196, 0.16)].flatMap((d) => mass(3, d, '', 2.2)), fill(3, taper('50,30 50,18 58,5', [6, 5, 7])),
];

const beanAt = (x: number, y: number, s: number, t: number): Part[] => {
  const to = (d: string) => place(d, x, y, s, t);
  const d = to(oval(0, 0, 18, 26));
  return [...mass(2, d, to(blob('6,-30! 14,0 4,30! 30,30! 30,-30!')), 3), on(d, stroke(1, 5.4 * s, to(curve('2,-28 -5,-10 5,9 -2,28')))), on(d, cutLine(2 * s, to(curve('2,-28 -5,-10 5,9 -2,28'))))];
};
const coffeeBean: Drawing = [...frond(52, 46, 46, -70, 0.24), ...frond(48, 46, 44, -122, 0.24), ...beanAt(70, 46, 1, 36), ...beanAt(30, 50, 1, -32), ...beanAt(52, 77, 1, 80)];

const roll = (a: number, w: number, l: number, r = 44): Part[] => {
  const [x, y] = polar(50, 82, r, a - 90);
  const to = (d: string) => place(d, x, y, 1, a * 1.1);
  const d = to(blob(`${-l * 0.9},${-w} 0,${-w * 1.1} ${l * 0.9},${-w} ${l},0 ${l * 0.7},${w} 0,${w * 1.06} ${-l * 0.7},${w} ${-l},0`));
  return [cutLine(2.6, d), fill(2, d), on(d, shade(-0.28, fill(2, to(box(-30, w * 0.25, 60, 40))))), fine(on(d, fill(0, to(blob(`${-l * 0.5},${-w * 0.74}! 0,${-w * 0.86} ${l * 0.42},${-w * 0.74}! 0,${-w * 0.5}`)))))];
};
const croissant: Drawing = moved(([[100, 7, 9], [-100, 7, 9], [80, 12, 11], [-80, 12, 11], [56, 17.6, 13], [-56, 17.6, 13], [29, 22.6, 15], [-29, 22.6, 15], [0, 26, 16]] as const).flatMap(([a, w, l]) => roll(a, w, l)), 7, 6, 0.86);

const topBun = blob('6,42! 8,24 24,9 50,5 76,9 92,24 94,42!', 0.34);
const salad = `M2 47C2 44 98 44 98 47C98 53 94 57 90 57C85 57 84 51 79 51C74 51 73 57 68 57C63 57 62 51 57 51C52 51 51 57 46 57C41 57 40 51 35 51C30 51 29 57 24 57C19 57 18 51 13 51C9 51 8 56 5 55C3 54 2 51 2 47Z`;
const burger: Drawing = [
  ...mass(2, topBun, blob('66,0! 80,24 78,46! 100,46! 100,0!')), fill(0, ...([[30, 22, -30], [44, 15, 20], [60, 16, -20], [52, 27, 60], [37, 32, 0], [70, 28, 30], [21, 33, 40]] as const).map(([x, y, t]) => place(oval(0, 0, 3.2, 1.8), x, y, 1, t))),
  fill(3, salad), fill(0, polygon([[5, 60], [95, 60], [95, 64], [74, 64], [64, 73], [54, 64], [5, 64]])), cut(polygon([[72, 66], [97, 66], [97, 80], [3, 80], [3, 66], [52, 66], [64, 76]])), fill(1, rect(4, 66.6, 92, 11.4, 5.4)), on(rect(4, 66.6, 92, 11.4, 5.4), shade(-0.35, fill(1, box(0, 72, 100, 8)))),
  cutLine(2, polygon([[53, 63], [75, 63], [64, 74]])), fill(0, polygon([[53, 62], [75, 62], [64, 73]])),
  ...mass(2, blob('6,81! 94,81! 92,92 84,96! 16,96! 8,92', 0.3), box(66, 78, 40, 20)),
];

const paper = polygon([[20, 62], [80, 62], [72, 98], [28, 98]]);
const swirl = (y: number, w: number, h: number): Part[] => { const d = blob(`${50 - w},${y} ${50 - w * 0.6},${y - h * 0.6} ${50 + w * 0.4},${y - h * 0.8} ${50 + w},${y - h * 0.4} ${50 + w * 0.96},${y + h * 0.2} 50,${y + h * 0.5} ${50 - w * 0.9},${y + h * 0.34}`); return mass(0, d, blob(`${50 + w * 0.4},${y - h}! ${50 + w * 0.44},${y} 50,${y + h * 0.24} ${50 - w * 0.6},${y + h * 0.7}! 100,${y + h}! 100,${y - h}!`), 2.2); };
const cupcake: Drawing = [
  fill(2, paper), on(paper, shade(-0.28, fill(2, ...times(6, (i) => polygon([[25 + i * 10, 62], [30 + i * 10, 62], [31 + i * 7.6 + 1, 98], [31 + i * 7.6 - 2.6, 98]]))))),
  ...swirl(54, 38, 18), ...swirl(38, 29, 17), ...swirl(24, 18, 14), fine(fill(3, ...([[28, 52, 30], [44, 56, -20], [62, 50, 50], [36, 36, -40], [54, 40, 20], [47, 23, 60]] as const).map(([x, y, t]) => place(oval(0, 0, 2.8, 1.1), x, y, 1, t)))),
  stroke(1, 2, curve('51,8 54,2 60,0.6')), ...mass(2, circle(50, 12, 8), sun(50, 12, 8), 2), shine(47, 9.6, 0.36),
];

const eggShape = blob('50,6 62,12 72,30 75,48 70,60! 30,60! 25,48 28,30 38,12');
const cup = 'M22 54H78C78 72 66 80 56 81V88C64 89 70 92 71 98H29C30 92 36 89 44 88V81C34 80 22 72 22 54Z';
const egg: Drawing = [
  ...mass(0, eggShape, blob('58,0! 66,30 64,64! 90,64! 90,0!')), cutLine(2.8, 'M22 28L33 34L40 26L48 35L56 26L63 34L78 27'),
  ...mass(2, cup, box(58, 50, 30, 60), 3), on(cup, fill(0, box(20, 58, 60, 5))), on(cup, fill(1, box(58, 58, 30, 5))), on(cup, cutLine(1.6, 'M40 81.6H60')),
  // A spoon leans on it.
  fill(1, taper('96,98 91,70 87,46', [5, 3, 3]), place(oval(0, 0, 6.4, 10), 85, 36, 1, -9)), fill(0, place(oval(-0.8, 0.4, 3.8, 7), 85, 36, 1, -9)),
];

const bowlShape = blob('3,52! 97,52! 94,70 82,84 68,91! 32,91! 18,84 6,70', 0.32);
const strand = (i: number) => curve(`${46 + i * 4.4},52 ${49 + i * 4},36 ${56 + i * 3.4},24 ${64 + i * 2.6},${18 + i * 1.6}`);
const noodles: Drawing = [
  fill(0, ...[16, 30].map((x) => taper(`${x},36 ${x - 5},28 ${x + 3},20 ${x - 1},11`, [1, 4, 4, 1]))),
  stroke(0, 2.8, ...times(5, strand)), fill(3, blob('78,52! 78,40 86,33 92,36! 92,46 88,52!')), fill(0, blob('10,52! 13,43 22,39 32,43 36,52!')), fill(1, blob('16,52! 18,47 23,45.4 28,47 30,52!')), cutLine(1.6, polygon([[56, 24], [97, 1], [97, 0], [56, 22]])),
  stroke(1, 3.2, 'M52 27L97 2', 'M56 33L99 13'), ...mass(2, bowlShape, blob('64,48! 70,70 52,92! 100,94! 100,48!'), 2.6), on(bowlShape, fill(0, box(0, 58, 100, 3.4))), on(bowlShape, fine(fill(0, ...times(8, (i) => polygon([[8 + i * 12, 74], [14 + i * 12, 66], [20 + i * 12, 74], [17 + i * 12, 74], [14 + i * 12, 70], [11 + i * 12, 74]]))))), fill(1, box(33, 92.4, 34, 5)),
];

const cap = blob('4,50! 6,32 20,15 40,8 60,12 76,26 82,46 80,52! 60,57 24,57', 0.34);
const smallCap = place(cap, 50, 41, 0.52, 10);
const stem = blob('30,54! 54,54! 53,72 58,92 54,97! 28,97! 25,92 31,72', 0.32);
const mushroom: Drawing = [
  fill(0, place(stem, 53, 41, 0.55, 8)), on(place(stem, 53, 41, 0.55, 8), fill(1, box(76, 60, 30, 60))), ...mass(2, smallCap, place(blob('60,0! 66,30 50,60! 95,62! 95,0!'), 50, 41, 0.52, 10), 2.4), fill(0, circle(70, 56, 3.4), circle(80, 61, 2.4), circle(62, 63, 2)),
  ...mass(0, stem, blob('44,50! 45,72 47,100! 70,100! 70,50!'), 3), ...mass(2, cap, blob('58,0! 66,30 50,60! 95,62! 95,0!'), 3), fill(0, oval(30, 26, 7, 6), oval(52, 20, 5, 4), oval(50, 40, 7, 5.4), oval(21, 43, 4.4, 4), oval(69, 38, 4.4, 5)),
  fill(3, blob('4,96! 14,90 60,89.4 98,94! 92,100 20,100'), leaf(16, 97, 17, -112, 0.16), leaf(14, 97, 14, -72, 0.16)),
];

const shellBody = blob('50,30 68,31 84,40 90,54 82,69 66,77 50,79 34,77 18,69 10,54 16,40 32,31');
const pincer = blob('77,34! 70,22 74,8 86,1! 85,12 88,18! 92,11 97,6! 101,20 96,32 86,38');
const crabLegs = both(taper('80,60 94,58 100,70', [5, 5, 1.4]) + taper('78,68 91,70 95,84', [5, 5, 1.4]) + taper('70,74 80,80 80,95', [5, 5, 1.4]));
const crab: Drawing = [
  fill(2, crabLegs), fill(2, both(taper('78,46 88,42 86,32', [7, 7, 6]))), fill(2, both(pincer)), on(mirrored(pincer) + pincer, shade(-0.28, fill(2, blob('88,0! 86,20 80,40! 104,40! 104,0!'), blob('20,0! 22,20 14,40! 30,40! 32,0!')))),
  stroke(1, 3, 'M42 34L40 23', 'M58 34L60 23'), fill(0, circle(40, 21, 5), circle(60, 21, 5)), cut(circle(41, 21, 2.2), circle(59, 21, 2.2)), ...mass(2, shellBody, blob('70,24! 76,50 58,68 24,74! 30,90! 100,90! 100,24!'), 3),
  cutLine(2.4, curve('40,63 50,67 60,63')), fine(fill(0, oval(34, 44, 3, 2), oval(50, 40, 3.4, 2.2), oval(66, 44, 3, 2), oval(26, 54, 2.2, 1.6), oval(42, 51, 2, 1.4), oval(58, 51, 2, 1.4))),
];

/** A whelk: turns that shrink towards the point, and the mouth of the last one. */
const turnOf = (y: number, w: number, h: number, lean: number): Part[] => { const d = place(blob(`${-w},${h * 0.3} ${-w * 0.86},${-h * 0.6} 0,${-h * 0.86} ${w * 0.86},${-h * 0.6} ${w},${h * 0.3} ${w * 0.6},${h} 0,${h * 1.1} ${-w * 0.6},${h}`), 50, y, 1, lean); return mass(2, d, place(blob(`${w * 0.3},${-h * 2}! ${w * 0.5},0 ${-w * 0.2},${h * 1.4}! ${w * 2},${h * 2}! ${w * 2},${-h * 2}!`), 50, y, 1, lean), 2.2); };
const shell: Drawing = moved(moved([
  ...[...turnOf(4, 5.4, 7, -10), ...turnOf(13, 11, 8.4, -10), ...turnOf(26, 18.4, 11, -10), ...turnOf(43, 26.6, 15, -10)],
  ...mass(2, blob('22,58 28,46 50,42 72,44 82,56 80,72 68,86 56,96 48,104! 44,94 32,84 24,72'), '', 2.2), ...mass(0, blob('46,60 58,53 72,54 78,64 72,78 60,90 49,102! 46,88 42,74'), blob('60,50! 56,70 50,102! 60,90! 80,70! 84,50!'), 2), cut(blob('55,66 63,61 70,64 68,74 58,86 52,92! 52,78')),
  fine(fill(0, blob('27,62 30,54 34,56 32,66 34,76! 28,72'), oval(33, 40, 4, 2), oval(39, 22.4, 3, 1.6))), 
], -50, -50), 51, 50, 1.08, 34);

const forkHead = 'M9 2H12.4V24H16V2H19.4V24H23V2H26.4V30C26.4 38 22.6 41 20.4 42V54H15V42C12.8 41 9 38 9 30Z';
const cutlery: Drawing = [
  ...mass(0, forkHead, box(18, 0, 12, 60)), ...mass(0, 'M45 54V8C45 3 48 1 50 1C56 4 58 16 57 34L55 54Z', 'M52 0V56H60V0Z'), ...mass(0, oval(82, 18, 10.4, 16.6) + box(79.3, 33, 5.4, 21), box(84, 0, 14, 60)), shade(-0.28, fill(1, oval(82, 17, 5.6, 11))),
  ...[17.7, 50, 82].flatMap((x) => { const d = blob(`${x - 4},56! ${x + 4},56! ${x + 5},72 ${x + 6},92 ${x},99 ${x - 6},92 ${x - 5},72`, 0.3); return [...mass(2, d, box(x + 0.6, 50, 10, 60)), fine(cut(circle(x, 91, 1.7)))]; }),
];

export const PANTRY: Record<string, Drawing> = {
  'citrus.vintage': citrus, 'cherries.vintage': cherries, 'pot.vintage': pot, 'honey.vintage': honey, 'carrot.vintage': carrot, 'beehive.vintage': beehive, 'strawberry.vintage': strawberry, 'pineapple.vintage': pineapple,
  'tomato.vintage': tomato, 'coffeeBean.vintage': coffeeBean, 'croissant.vintage': croissant, 'burger.vintage': burger, 'cupcake.vintage': cupcake, 'egg.vintage': egg, 'noodles.vintage': noodles, 'mushroom.vintage': mushroom,
  'crab.vintage': crab, 'shell.vintage': shell, 'cutlery.vintage': cutlery,
};
