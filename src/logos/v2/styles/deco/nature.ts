import { circle } from '../../../geometry';
import { blob, box, curve, cut, cutLine, fill, fine, oval, place, polar, polygon, stroke, times, type Drawing, type Part } from '../../pen';
import { half, line, wedge } from './ruler';

/** A broad quill cut off slantwise, so that the ends of a wing go down in steps. */
const plank = (cx: number, cy: number, r0: number, r1: number, a: number, w0: number, w1: number) => polygon([polar(cx, cy, r0, a - w0), polar(cx, cy, r1, a - w1), polar(cx, cy, r1 - 5, a + w1), polar(cx, cy, r0, a + w0)]);
const eagle: Drawing = [
  ...times(5, (i): Part => fill(i % 2, half(plank(44, 64, 28, [40, 47, 53, 58, 62][i]!, 184 + i * 13.4, 5.4, 5.7)))),
  fill(0, half(plank(44, 64, 11, 25.6, 190, 15, 9.4) + plank(44, 64, 11, 25.6, 211, 9, 9.4) + plank(44, 64, 11, 25.6, 232, 9, 9.4))),
  ...times(5, (i): Part => fill((i + 1) % 2, wedge(50, 62, 14, [29, 34, 39, 34, 29][i]!, 58 + i * 16, 13))),
  cut(blob('40,30! 60,30! 67,44 64,64 50,86! 36,64 33,44')), fill(0, polygon([[39, 37], [44.5, 42], [50, 37], [55.5, 42], [61, 37], [64, 48], [60, 65], [50, 81], [40, 65], [36, 48]])),
  cutLine(2.2, ...times(3, (i) => `M${41 + i * 2} ${49 + i * 8}L50 ${56 + i * 8}L${59 - i * 2} ${49 + i * 8}`)),
  // Flat crown, a brow that juts out over the eye, a short deep beak.
  cut(polygon([[28, 8], [64, 2], [68, 38], [36, 38], [27, 31]])), fill(0, polygon([[41, 10], [55, 7], [62, 13], [65, 32], [60, 33], [55.5, 38], [50, 33], [44.5, 38], [42, 31], [45, 25], [43, 23]])),
  fill(1, polygon([[39.4, 11.6], [32, 15], [29, 21], [30, 30], [34.6, 24.6], [41, 23.4]])), cut(polygon([[41, 13.4], [54, 17], [51, 20.4], [45, 19.6]])),
];

const cat: Drawing = [
  stroke(0, 5, curve('68,92 86,90 91,76 84,64 88,54')),
  fill(0, blob('43,42! 57,42! 65,54 70,72 73,94! 27,94! 30,72 35,54', 0.3)), cut(half(blob('50,47! 44,52 43,64 46,80 50,87!', 0.3))), fill(1, half(blob('49,51! 46,54 45.4,64 47,76 49,82!', 0.3))),
  cutLine(1.7, half('M40 62V94'), 'M50 88V94', half('M34.6 68V94')),
  cut(box(36, 38.6, 28, 6)), fill(1, 'M40 40.2H60L59 43.6H41Z', polygon([[50, 43], [53.4, 48], [50, 53], [46.6, 48]])),
  fill(0, blob('30,3! 41,12! 50,13.6 59,12! 70,3! 71,22 64,34 50,40 36,34 29,22', 0.3)), cut(half(polygon([[32.6, 9], [39.4, 14.6], [33, 20]]))),
  cut(half(blob('34,24! 40,20 46,26! 40,28.6'))), fill(1, half(blob('36.4,24.2! 40.4,21.8 44,25.6! 40,27'))), cut(half(box(39.6, 21.8, 1.5, 5.4))), cut(polygon([[46.8, 30.4], [53.2, 30.4], [50, 34]])), fine(cutLine(1.1, half('M50 14V20'), half('M45.4 14.6L46.6 20'))),
  fill(0, box(16, 96.4, 68, 2.4)),
];

const upper = blob('48,46! 40,22 24,6 3,4! 3,24 12,42 30,52 48,52!');
const lower = blob('48,55! 32,54 19,62 18,76 27,92! 40,86 47,70');
const shrunk = (d: string, x: number, y: number, s: number) => place(d, x - x * s, y - y * s, s);
const butterfly: Drawing = [
  ...([[upper, 32, 36], [lower, 34, 68]] as const).flatMap(([d, x, y]): Part[] => [fill(0, half(d)), cut(half(shrunk(d, x, y, 0.86))), fill(1, half(shrunk(d, x, y, 0.78))), cut(half(shrunk(d, x + 5, y + 2, 0.46))), fill(0, half(shrunk(d, x + 5, y + 2, 0.36)))]),
  cutLine(1.7, ...[202, 214, 226, 238].map((a) => { const [x, y] = polar(50, 53, 70, a); return half(`M50 53L${x.toFixed(1)} ${y.toFixed(1)}`); }), ...[128, 143, 158].map((a) => { const [x, y] = polar(50, 53, 56, a); return half(`M50 53L${x.toFixed(1)} ${y.toFixed(1)}`); })),
  cut(polygon([[50, 26], [55.6, 36], [55.6, 70], [50, 92], [44.4, 70], [44.4, 36]])), fill(0, polygon([[50, 30], [53, 38], [53, 69], [50, 84], [47, 69], [47, 38]])), cut(...[44, 51, 58, 65].map((y) => box(46, y, 8, 1.5))),
  stroke(0, 1.8, half(curve('49,31 45,18 37,13 34,18 38,20'))),
];

const owlBody = blob('22,3! 37,13 50,16 63,13 78,3! 80,30 78,60 67,82 50,95! 33,82 22,60 20,30', 0.3);
const bib = blob('50,44! 63,50 67,60 61,76 50,86! 39,76 33,60 37,50');
const owl: Drawing = [
  fill(0, owlBody), cutLine(1.6, half('M27 50V69'), half('M31.4 62V76'), half('M22.8 44V60')),
  cut(half(oval(36.6, 31, 14.4)), blob('50,16! 57,24 50,34! 43,24', 0.2)), line(2.2, half(oval(36.6, 31, 11.4))), fill(1, half(oval(36.6, 31, 8.2))), cut(half(oval(36.6, 31, 3.6))), fill(0, half(oval(36.6, 31, 1.4))),
  cut(bib), ...[[50, 47], [42.2, 55], [57.8, 55], [34.4, 63], [50, 63], [65.6, 63], [42.2, 71], [57.8, 71], [50, 79]].flatMap(([x, y]) => [7, 4.6, 2.2].map((r, i): Part => ({ ...fill(i % 2, `M${x! - r} ${y}A${r} ${r} 0 0 0 ${x! + r} ${y}Z`), inside: bib }))),
  cut(polygon([[50, 36], [56, 43], [50, 54], [44, 43]])), fill(0, polygon([[50, 38.6], [53.6, 43], [50, 50.4], [46.4, 43]])), fill(0, 'M14 97H86L82 99.6H18Z'),
];

const roseLeaf = blob('51.6,88! 58,70 74,62 92,62! 88,76 74,86', 0.34);
const rose: Drawing = [
  fill(0, circle(50, 30, 29)), cut(circle(53, 28, 23.6)), fill(1, circle(53, 28, 21.8)), cut(circle(48.6, 29.6, 17.2)), fill(0, circle(48.6, 29.6, 15.4)), cut(circle(51.6, 27.6, 10.6)), fill(1, circle(51.6, 27.6, 8.8)), cut(circle(50, 29, 4.4)), fill(0, circle(50, 29, 2.8)),
  cutLine(1.7, curve('22,36 34,49 52,53 64,60'), curve('78,38 71,51 56,58 46,60'), curve('30,8 27,20 32,31'), curve('62,3 73,13 74,26')),
  fill(0, box(48.8, 60, 2.4, 39)), fill(0, half(roseLeaf)), cut(half(shrunk(roseLeaf, 72, 74, 0.72))), fill(1, half(shrunk(roseLeaf, 72, 74, 0.56))), cutLine(1.3, half('M52 87L88 65')),
  fill(0, half(polygon([[53, 97], [74, 97], [71, 99.4], [53, 99.4]]))),
];

const oliveLeaf = (y: number, turn: number, long: number, side: number) => place(blob(`0,0! ${long * 0.45},${-long * 0.17} ${long},0! ${long * 0.45},${long * 0.17}`), 50 + side * 1.4, y, 1, side > 0 ? turn : 180 - turn);
const OLIVE_LEAVES = [[42, -52, 35], [68, -34, 46], [95, -22, 46]] as const;
const olive: Drawing = [
  line(2.2, 'M50 24V99'), fill(0, blob('50,-1! 55.4,13 50,29! 44.6,13', 0.36)),
  fill(0, ...OLIVE_LEAVES.flatMap(([y, a, l]) => [oliveLeaf(y, a, l, 1), oliveLeaf(y, a, l, -1)])),
  cutLine(1.4, ...OLIVE_LEAVES.flatMap(([y, a, l]) => [1, -1].map((s) => place(`M4 0L${l * 0.8} 0`, 50 + s * 1.4, y, 1, s > 0 ? a : 180 - a)))),
  line(1.5, half(curve('50,56 58,50 66,44')), half(curve('50,80 58,77 65,73'))),
  fill(1, half(oval(68.6, 38.6, 6, 7.4)), half(oval(67, 72, 6, 7))), cutLine(1.4, half(curve('66.4,35 65.4,38.6 66.4,42')), half(curve('64.8,68.6 63.8,72 64.8,75.4'))),
];

const sun: Drawing = [
  fill(0, ...times(9, (i) => wedge(50, 66, 25, i % 2 === 0 ? 62 : 55, -172 + i * 20.5, 5.4))), fill(1, ...times(8, (i) => wedge(50, 66, 25, 48, -161.75 + i * 20.5, 5.4))), fine(fill(0, ...times(8, (i) => wedge(50, 66, 51, 58, -161.75 + i * 20.5, 1.6)))),
  fill(0, 'M29 66A21 21 0 0 1 71 66Z'), cut('M33.4 66A16.6 16.6 0 0 1 66.6 66H64.4A14.4 14.4 0 0 0 35.6 66Z', 'M40 66A10 10 0 0 1 60 66H57.8A7.8 7.8 0 0 0 42.2 66Z'),
  fill(0, box(0, 70, 100, 2.8), box(20, 84, 60, 2.6)), fill(1, box(10, 77, 80, 2.7), box(32, 91, 36, 2.6)),
];

const starPoint = (cx: number, cy: number, r: number, inner: number, a: number, side: number) => polygon([[cx, cy], polar(cx, cy, r, a), polar(cx, cy, inner, a + side * 45)]);
const moon: Drawing = [
  fill(0, circle(45, 48, 44)), cut(circle(60, 42, 38)), cutLine(1.6, 'M43 6A42 42 0 0 0 12 74', 'M9 34A41 41 0 0 0 62 86'),
  fill(0, ...times(4, (i) => starPoint(63, 38, i % 2 === 1 ? 25 : 17, 6, i * 90, 1))), fill(1, ...times(4, (i) => starPoint(63, 38, i % 2 === 1 ? 25 : 17, 6, i * 90, -1))),
  cut(box(43, 73.6, 57, 7.4), box(51, 80.6, 50, 7.4), box(37, 87.6, 40, 7.4)), fill(0, box(46, 76, 52, 2.6), box(40, 90, 34, 2.6)), fill(1, box(54, 83, 46, 2.6), box(52, 97, 18, 2.4)),
  fine(fill(0, ...[[88, 14], [92, 58], [40, 26]].map(([x, y]) => polygon([[x!, y! - 4], [x! + 1.5, y!], [x!, y! + 4], [x! - 1.5, y!]])))),
];

const star: Drawing = [
  ...times(8, (i): Part => fine(fill(0, wedge(50, 50, 27, 40, i * 45 + 22.5, 2.2)))), line(1.6, circle(50, 50, 24)),
  cut(...times(4, (i) => polygon([polar(50, 50, 40, i * 90 + 45), polar(50, 50, 15, i * 90), polar(50, 50, 15, i * 90 + 90)]))), 
  fill(0, ...times(4, (i) => polygon([[50, 50], polar(50, 50, 35, i * 90 + 45), polar(50, 50, 14, i * 90 + 67.5)]))), fill(1, ...times(4, (i) => polygon([[50, 50], polar(50, 50, 35, i * 90 + 45), polar(50, 50, 14, i * 90 + 22.5)]))),
  cut(...times(4, (i) => polygon([[50, 50], polar(50, 50, 16.6, i * 90 - 45), polar(50, 50, 56, i * 90), polar(50, 50, 16.6, i * 90 + 45)]))),
  fill(0, ...times(4, (i) => starPoint(50, 50, 51, 13, i * 90, 1))), fill(1, ...times(4, (i) => starPoint(50, 50, 51, 13, i * 90, -1))),
];

export const DECO_NATURE: Record<string, Drawing> = {
  'eagle.deco': eagle, 'cat.deco': cat, 'butterfly.deco': butterfly, 'owl.deco': owl, 'rose.deco': rose, 'olive.deco': olive, 'sun.deco': sun, 'moon.deco': moon, 'star.deco': star,
};
