/** What is kept, won and measured. */
import { blob, box, curve, cut, cutLine, fill, fine, oval, polar, polygon, stroke, times, type Drawing, type Part } from '../../pen';
import { band, bow, clip, glory, half, leaf, line, wedge, within } from './ruler';

const pile = (x: number, w: number, foot: number, count: number, c: number): Part[] => times(count, (i) => fill((c + i) % 2, polygon([[x + 1.4, foot - i * 6.6], [x, foot - i * 6.6 - 1.4], [x, foot - i * 6.6 - 3.8], [x + 1.4, foot - i * 6.6 - 5.2], [x + w - 1.4, foot - i * 6.6 - 5.2], [x + w, foot - i * 6.6 - 3.8], [x + w, foot - i * 6.6 - 1.4], [x + w - 1.4, foot - i * 6.6]])));
const coins: Drawing = [
  fill(0, oval(50, 27, 27)), cut(oval(50, 27, 23.6)), fill(0, oval(50, 27, 21.6)), cut(...times(12, (i) => wedge(50, 27, 9, 20, i * 30, 7))), fill(1, ...times(12, (i) => wedge(50, 27, 9.6, 19.4, i * 30, 5))), cut(oval(50, 27, 8.4)), fill(0, polygon([[50, 20], [54.6, 27], [50, 34], [45.4, 27]])),
  ...pile(34, 32, 92, 5, 0), ...pile(1, 30, 92, 3, 1), ...pile(69, 30, 92, 3, 1), fill(0, box(0, 94.4, 100, 2.6)),
];

const vault: Drawing = [
  fill(0, 'M10 4H90V10H96V90H90V94H10V90H4V10H10Z'), cut('M14 8.6H86V14H91.4V86H86V89.4H14V86H8.6V14H14Z'), fill(1, ...[[8.6, 14, 0], [91.4, 14, 90], [91.4, 86, 180], [8.6, 86, 270]].map(([x, y, a]) => [15, 9].map((r) => band(x! + (x! < 50 ? 2.4 : -2.4), y! + (y! < 50 ? -2.2 : 1.4), r - 3, r, a!, a! + 90)).join(''))),
  cut(oval(50, 49, 38)), fill(0, oval(50, 49, 36)), cut(oval(50, 49, 31.6)), fill(1, ...times(12, (i) => wedge(50, 49, 25.4, 30, i * 30, 20))), fill(0, ...times(6, (i) => wedge(50, 49, 5, 20, i * 60 - 90, 12)), ...times(6, (i) => oval(...polar(50, 49, 21, i * 60 - 90), 3.4))),
  line(2.2, oval(50, 49, 14)), cut(oval(50, 49, 7.6)), fill(0, oval(50, 49, 5.6)), fill(1, oval(50, 49, 2.4)), fill(0, half(polygon([[16, 94], [28, 94], [26, 99], [18, 99]]))),
];

const columns: Drawing = [
  fill(0, polygon([[50, 5], [96, 30], [4, 30]])), cut(polygon([[50, 10.4], [84, 28.4], [16, 28.4]])), ...times(9, (i): Part => clip(polygon([[50, 12.6], [79, 27.4], [21, 27.4]]), fill(i % 2, wedge(50, 29, 5, 34, -170 + i * 20, 13)))), fill(0, band(50, 28.4, 0, 4, 180, 360)),
  fill(0, box(4, 32.4, 92, 4.4)), fill(1, ...times(12, (i) => box(8.4 + i * 7.2, 38.6, 4, 2.6))),
  ...[10, 32.6, 55.4, 78].flatMap((x): Part[] => [fill(0, polygon([[x - 2, 43], [x + 14, 43], [x + 14, 46], [x + 12, 48], [x, 48], [x - 2, 46]]), box(x + 0.6, 49.6, 10.8, 32), box(x - 1.4, 83, 14.8, 3)), cut(...times(3, (i) => box(x + 2.6 + i * 3, 51.6, 1.3, 28)))]),
  fill(0, box(3, 88, 94, 3.2), box(-1, 93, 102, 3.6)), fine(fill(0, polygon([[50, -3], [52.4, 1], [50, 5], [47.6, 1]]))),
];

const sprig = times(7, (i) => 112 + i * 20);
const laurel: Drawing = [
  stroke(0, 1.8, half(curve(bow(50, 48, 38, 96, 250).map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')))),
  ...sprig.flatMap((a, i): Part[] => { const [x, y] = polar(50, 48, 38, a); const [p, q] = [polar(50, 48, 53, a + 19), polar(50, 48, 26.4, a + 24)]; return [fill(i % 2, half(leaf(x, y, ...p, 9.6))), fill((i + 1) % 2, half(leaf(x, y, ...q, 8.4)))]; }),
  cut(polygon([[50, 78], [57, 86], [50, 94], [43, 86]])), fill(0, polygon([[50, 80.6], [54.8, 86], [50, 91.4], [45.2, 86]])), fill(1, half(polygon([[52, 91], [57, 86.6], [66, 98], [60.6, 98], [59, 95.6], [56.4, 98]]))),
  fill(0, ...times(5, (i) => polygon([[50, 48], polar(50, 48, 6.6, i * 72 - 126), polar(50, 48, 17, i * 72 - 90)]))), fill(1, ...times(5, (i) => polygon([[50, 48], polar(50, 48, 6.6, i * 72 - 54), polar(50, 48, 17, i * 72 - 90)]))),
];

const SHIELD = blob('50,0! 60,7 74,9 92,8! 92,40 84,68 68,86 50,99! 32,86 16,68 8,40 8,8! 26,9 40,7', 0.32);
const shieldCheck: Drawing = [
  fill(0, SHIELD), cut(within(SHIELD, 50, 47, 0.9)), ...times(15, (i): Part => clip(within(SHIELD, 50, 47, 0.84), fill(i % 2, wedge(50, 84, 0, 110, -180 + i * 12.86, 9.4)))),
  cut(polygon([[17, 45], [30, 32], [44, 46], [70, 18], [84, 31], [44, 75]])), fill(0, polygon([[22, 45], [30, 37], [44, 51.4], [70, 23.4], [78.6, 31.4], [44, 69.4]])),
];

const padlock: Drawing = [
  ...[[27, 0, 6.4], [17.6, 1, 4.6]].map(([r, c, w]): Part => fill(c!, `${band(50, 32, r! - w!, r!, 180, 360)}${half(box(50 - r!, 32, w!, 14.6))}`)),
  fill(0, 'M16 46H84V52H90V90H84V96H16V90H10V52H16Z'), cut('M19 49.6H81V55.6H86.4V86.4H81V92.4H19V86.4H13.6V55.6H19Z'), ...times(16, (i): Part => clip('M21 51.6H79V57.6H84.4V84.4H79V90.4H21V84.4H15.6V57.6H21Z', fill(i % 2, wedge(50, 68, 13, 60, i * 22.5, 15)))),
  cut(oval(50, 68, 13.4)), line(2, oval(50, 69, 11)), fill(0, `${band(50, 66, 0, 4.6, 40, -220)}`, polygon([[50, 64], [54, 75.6], [46, 75.6]])),
];

const gradCap: Drawing = [
  ...glory(50, 40, 34, 48, -146, -132, -118, -104, -90, -76, -62, -48, -34),
  cut(polygon([[50, 9], [104, 33], [50, 57], [-4, 33]])), fill(0, polygon([[50, 13], [98, 33.6], [50, 54], [2, 33.6]])), cutLine(1.7, polygon([[50, 18.6], [85, 33.6], [50, 48.4], [15, 33.6]])), fill(1, polygon([[50, 23.4], [73.6, 33.6], [50, 43.6], [26.4, 33.6]])), fill(0, oval(50, 33.6, 2.8)),
  fill(0, 'M22 46L48.8 57.6V80C36 80 26 76 22 70Z', 'M78 46L51.2 57.6V80C64 80 74 76 78 70Z'), cutLine(1.5, half('M28 52V71'), half('M35 55V74'), half('M42 58V75')),
  line(1.8, 'M50 33.6L90 41V62'), cut(box(85, 59, 10, 24)), fill(1, polygon([[88, 61], [92, 61], [93, 65], [87, 65]])), fill(0, ...times(3, (i) => polygon([[87 + i * 2.2, 66.4], [88.6 + i * 2.2, 66.4], [88.4 + i * 3 - 1, 82], [86.2 + i * 3 - 1, 82]]))),
  fill(0, box(14, 86, 72, 2.6)), fill(1, box(24, 91, 52, 2)),
];

const medal: Drawing = [
  ...[[14, 0], [22, 1], [30, 0]].map(([x, c]): Part => fill(c!, half(polygon([[x!, 0], [x! + 6.4, 0], [x! + 27, 40], [x! + 20.6, 40]])))), cut(oval(50, 66, 35)), fill(0, box(12, -1, 76, 3.4)),
  fill(0, ...times(24, (i) => wedge(50, 66, 24, i % 2 === 0 ? 33.4 : 29.6, i * 15 - 90, 9))), line(2, oval(50, 66, 24.4)), fill(1, oval(50, 66, 20.4)), cut(...times(5, (i) => polygon([polar(50, 66, 9.8, i * 72 - 126), polar(50, 66, 21, i * 72 - 90), polar(50, 66, 9.8, i * 72 - 54), [50, 66]]))),
  fill(0, ...times(5, (i) => polygon([polar(50, 66, 7.6, i * 72 - 126), polar(50, 66, 17.6, i * 72 - 90), polar(50, 66, 7.6, i * 72 - 54), [50, 66]]))), cut(oval(50, 66, 3)),
];

const CUP = blob('27,20! 73,20! 72,38 64,52 54,60! 46,60! 36,52 28,38', 0.3);
const trophy: Drawing = [
  ...glory(50, 26, 18, 31, -130, -110, -90, -70, -50), cut(box(20, 12, 60, 10)),
  stroke(0, 3.2, half(curve('27,24 14,22 9,31 15,42 32,49'))), stroke(1, 2, half(curve('27,29 19,28 16,33 20,39 29,43'))),
  fill(0, box(24, 13.6, 52, 4), CUP), cut(...[34, 42, 50, 58, 66].map((x) => { const f = (x - 50) * 0.42; return polygon([[x - 1.9, 24], [x + 1.9, 24], [50 + f + 1.2, 54 - Math.abs(f) * 0.9], [50 + f - 1.2, 54 - Math.abs(f) * 0.9]]); })), 
  fill(1, polygon([[50, 26], [56.6, 35], [50, 44], [43.4, 35]])), cutLine(1.6, polygon([[50, 26], [56.6, 35], [50, 44], [43.4, 35]])),
  fill(0, polygon([[44, 62], [56, 62], [54, 66], [52.6, 74], [47.4, 74], [46, 66]]), box(38, 75.6, 24, 4.4)), fill(1, box(32, 81.6, 36, 7)), cutLine(1.4, 'M37 85.1H63'), fill(0, box(26, 90.2, 48, 5.4)),
];

const hourglass: Drawing = [
  fill(0, 'M14 0H86V5H80V10H20V5H14Z', 'M14 98H86V93H80V88H20V93H14Z'), fill(0, half(box(20, 12, 4.4, 74))), fill(1, half(polygon([[22.2, 43], [26.4, 49], [22.2, 55], [18, 49]]))),
  line(2.6, `${half(curve('32,12! 32,28 38,38 47,45.4! 47,52.6! 38,60 32,70 32,86!', 0.3))}`),
  fill(1, blob('37,27! 63,27! 60,35 50,45.6! 40,35', 0.28), 'M49.2 46H50.8V72H49.2Z'), fill(1, band(50, 85.6, 0, 14.4, 180, 360)), cut(...[10.6, 6.6].map((r) => band(50, 85.6, r - 1.5, r, 180, 360))),
  cutLine(1.3, 'M41 30.6H59'), fine(line(1.3, half('M7 30V68'), half('M1 38V60'))),
];

const compass: Drawing = [
  line(3, oval(50, 5, 5)), fill(0, box(45.6, 9.4, 8.8, 5)), fill(0, oval(50, 57, 43)), cut(oval(50, 57, 38.6)), line(1.4, oval(50, 57, 35.6)),
  fill(0, ...times(12, (i) => (i % 3 === 0 ? '' : wedge(50, 57, 27.6, 32.6, i * 30, 5)))), fill(1, ...times(4, (i) => { const [a, b, c] = [polar(50, 57, 33.6, i * 90), polar(50, 57, 27, i * 90 - 9), polar(50, 57, 27, i * 90 + 9)]; return polygon([a, b, c]); })),
  fill(0, polygon([[50, 57], polar(50, 57, 6.8, -135), polar(50, 57, 30, -45)])), fill(1, polygon([[50, 57], polar(50, 57, 6.8, 45), polar(50, 57, 30, -45)])), fill(1, polygon([[50, 57], polar(50, 57, 6.8, -135), polar(50, 57, 30, 135)])), fill(0, polygon([[50, 57], polar(50, 57, 6.8, 45), polar(50, 57, 30, 135)])),
  cut(oval(50, 57, 3.6)), fill(0, oval(50, 57, 2)),
];

const dividers: Drawing = [
  fill(1, ...times(9, (i) => wedge(50, 94, 8, i % 2 === 0 ? 30 : 24, -164 + i * 18.5, 8))), fill(0, box(6, 94, 88, 2.4)),
  cut(half(polygon([[44, 16], [52, 20], [24, 97], [15, 99]]))), fill(0, half(polygon([[45.4, 18], [49.4, 22], [28, 80], [23.6, 78]])), half(polygon([[23, 80.4], [26.8, 82], [18, 97.4]]))), cutLine(1.4, half('M44.6 29L28.6 73')),
  line(2.4, 'M33.4 57A32 32 0 0 0 66.6 57'), fill(1, half(polygon([[35.4, 54.6], [38.8, 59], [34.6, 62.6], [31.4, 58.4]]))), cut(oval(50, 16, 10.6)), fill(0, oval(50, 16, 8.6)), cut(oval(50, 16, 5)), fill(1, oval(50, 16, 3.2)), fill(0, 'M47.6 -3H52.4V6H47.6Z'), ...glory(50, 16, 14, 30, -150, -128, -52, -30),
];

const flame = (x: number, y: number, s: number): Part[] => { const d = (k: number) => within(blob(`${x},${y - 20 * s}! ${x + 6 * s},${y - 9 * s} ${x + 6.4 * s},${y - 4 * s} ${x},${y}! ${x - 6.4 * s},${y - 4 * s} ${x - 6 * s},${y - 9 * s}`, 0.34), x, y - 5 * s, k); return [fill(0, d(1)), cut(d(0.68)), fill(1, d(0.5))]; };
const candle: Drawing = [
  ...glory(50, 14, 14, 24, -160, -125, -90, -55, -20), ...flame(50, 24, 1), ...flame(20, 34, 0.85), ...flame(80, 34, 0.85),
  fill(1, box(45.4, 26, 9.2, 26), half(box(16, 36, 8, 18))), cutLine(1.3, 'M47.8 29V50', half('M18.4 39V52')), fill(0, 'M40 53.6H60L57 59H43Z', half(polygon([[11, 55.6], [29, 55.6], [26, 61], [14, 61]]))),
  stroke(0, 3.4, half(curve('20,60! 21,72 32,77 50,77'))), stroke(1, 1.8, half(curve('28,61! 30,68 38,71 47,71'))), fill(0, box(48, 59, 4, 26), polygon([[50, 70], [56, 77], [50, 84], [44, 77]])), fill(0, 'M42 85H58V88.6H66V92.2H74V96H26V92.2H34V88.6H42Z'),
];

const belltower: Drawing = [
  fill(0, polygon([[50, -2], [48.8, 10], [51.2, 10]]), polygon([[49, 6], [49, 27], [35, 27]]), polygon([[51, 6], [51, 27], [65, 27]])), cutLine(1.4, half('M46.6 14L41 26')), fill(0, box(31, 28.6, 38, 3.6), box(34, 34, 32, 28)),
  cut('M39 62V48A11 11 0 0 1 61 48V62Z'), fill(1, blob('50,42! 54.6,44 55,50 58.4,56! 41.6,56! 45,50 45.4,44', 0.3), oval(50, 58, 2)), line(1.2, 'M50 37V43'), fill(0, box(29, 63.6, 42, 3.6), 'M33 69H67V94H33Z'),
  cut(...[37, 41, 59, 63].map((x) => box(x - 0.9, 71, 1.8, 21)), 'M43.4 94V82A6.6 6.6 0 0 1 56.6 82V94Z'), fill(1, 'M45.2 94V82A4.8 4.8 0 0 1 54.8 82V94Z'), ...[[14, 78], [21, 72]].map(([x, y], i): Part => fill(1 - i, half(box(x!, y!, 5, 94 - y!)))), fill(0, box(4, 95.6, 92, 2.6)),
  ...[0, 1, 2].map((i) => fine(line(1.6, half(curve(bow(50, 48, 26 + i * 7, -26, 22).map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')))))),
];

const jewel: Drawing = [
  ...glory(50, 26, 28, 40, -166, -147, -128, -109, -90, -71, -52, -33, -14),
  fill(0, oval(50, 70, 31)), cut(oval(50, 70, 25.6)), line(1.6, oval(50, 70, 22.6)), cut(polygon([[50, 48], [20, 22], [30, -2], [70, -2], [80, 22]])), cutLine(1.4, bowPath(28.4, 20, 160)),
  fill(0, half(polygon([[34, 6], [24, 18.4], [37, 18.4]])), polygon([[42, 18.4], [58, 18.4], [50, 8.4]])), fill(1, half(polygon([[36.4, 6], [48.4, 6], [39.6, 17]]))), fill(1, half(polygon([[24, 21], [37, 21], [46.6, 42]]))), fill(0, polygon([[40, 21], [60, 21], [50, 44]])),
  fill(0, half(polygon([[27.4, 27], [31, 31.6], [38, 42], [34, 45], [27, 36]]))),
];
function bowPath(r: number, a0: number, a1: number): string { return curve(bow(50, 70, r, a0, a1).map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')); }

const FLACON = polygon([...bow(50, 64, 34, 128, 412)]);
const perfume: Drawing = [
  ...times(7, (i): Part => fill(i % 2, wedge(50, 27, 5, 27, -90 + (i - 3) * 22, 17))), fill(0, band(50, 27, 0, 4, 180, 360), box(42, 28.4, 16, 3.4)), cut(box(40, 26, 20, 2.4)),
  cut(within(FLACON, 50, 64, 1.05)), fill(0, box(44, 28.6, 12, 6), FLACON), cut(within(FLACON, 50, 64, 0.89)), ...times(20, (i): Part => clip(within(FLACON, 50, 64, 0.83), fill(i % 2, wedge(50, 64, 15, 40, i * 18, 12)))), 
  cut(oval(50, 64, 15)), line(1.8, oval(50, 64, 12.6)), fill(1, polygon([[50, 54.4], [56, 64], [50, 73.6], [44, 64]])), cutLine(1.3, 'M50 56V72'), fill(0, box(20, 93.4, 60, 3)),
];
export const DECO_WORTH: Record<string, Drawing> = { coins, vault, columns, laurel, shieldCheck, padlock, gradCap, medal, trophy, hourglass, compass, dividers, candle, belltower, jewel, perfume };
