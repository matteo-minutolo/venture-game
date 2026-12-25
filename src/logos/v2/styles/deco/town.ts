/** Travel, shops, home and people. */
import { blob, box, curve, cut, cutLine, fill, fine, oval, place, polar, polygon, times, type Drawing, type Part } from '../../pen';
import { band, clip, glory, half, leaf, line, wedge, within } from './ruler';

const PROW = half(blob('50,40! 64,42 76,42 84,38! 82,58 72,78 60,90! 50,94!', 0.26));
const ship: Drawing = [
  ...glory(50, 34, 26, 46, -168, -154, -140, -40, -26, -12), ...[34, 57].flatMap((x): Part[] => [fill(1, polygon([[x, 6], [x + 9, 6], [x + 10, 24], [x - 1, 24]])), cut(box(x - 2, 10, 13, 2))]), fill(0, box(49, -4, 2, 27)),
  fill(0, box(36, 25, 28, 5), box(30, 31.4, 40, 6)), cut(...times(9, (i) => box(33 + i * 4, 33.2, 2.2, 2.4))), fill(0, PROW), ...times(4, (i): Part => clip(PROW, cut(half(`M${54 + i * 7.4} 30L${51 + i * 2.6} 100L${52.4 + i * 2.6} 100L${56 + i * 7.4} 30Z`)))), cut(box(49.2, 38, 1.6, 60)), clip(PROW, fill(1, half('M61 30L53.4 100L56 100L68.4 30Z'))), cut(half(oval(72, 51, 2))),
  ...[[82, 0, 0], [88.4, 1, 8], [94.8, 0, 18]].flatMap(([y, c, inset]): Part[] => [cut(box(-10, y! - 2, 120, 7)), fill(c!, box(inset!, y!, 100 - inset! * 2, 2.8))]), cut(polygon([[50, 78], [58, 86], [42, 86]])), fill(0, polygon([[50, 76], [56, 84.8], [44, 84.8]])),
];

const train: Drawing = [
  ...[[44, 0], [36.6, 1], [29.2, 0]].map(([r, c]): Part => fill(c!, `${band(50, 46, r! - 5, r!, 180, 360)}${half(box(50 + r! - 5, 46, 5, 26))}`)), fill(0, `${band(50, 46, 0, 22, 180, 360)}${box(28, 46, 44, 26)}`), cut(oval(50, 42, 12.4)), line(2.2, oval(50, 42, 10.4)), fill(1, oval(50, 42, 7)), fine(cut(oval(48, 40, 1.8))),
  cut(...times(4, (i) => box(31, 58 + i * 3.4, 38, 1.5))), cut(box(0, 72, 100, 1.8)), fill(0, half(polygon([[50, 74], [90, 74], [80, 88], [50, 96]]))), cutLine(1.7, 'M50 74V96', ...[59, 68, 77].map((x) => half(`M${x} 74L${50 + (x - 50) * 0.76} 96`))), 
  fill(1, half(polygon([[84, 92], [89, 92], [100, 102], [92, 102]]))), fill(0, box(47.6, -4, 4.8, 9)),
];

const COACH = 'M12 90V30C12 14 20 6 34 6H66C80 6 88 14 88 30V90Z';
const bus: Drawing = [
  fill(0, half(box(76, 86, 11, 12))), fill(0, COACH), cut('M30 10H70V18H30Z'), fill(1, 'M32 11.8H68V16.2H32Z'), cut(half(polygon([[51.4, 22], [76, 22], [82, 28], [82, 50], [51.4, 50]]))), fill(1, half(polygon([[53.4, 24], [75, 24], [80, 29], [80, 48], [53.4, 48]]))), cut(half(polygon([[62, 22], [66, 22], [57, 50], [53, 50]])), half(polygon([[72, 22], [74, 22], [65, 50], [63, 50]]))),
  cut(box(8, 53.6, 84, 1.7)), cut(half(oval(76, 67, 8))), fill(0, half(oval(76, 67, 6))), cut(half(oval(76, 67, 3.2))), fill(1, half(oval(76, 67, 1.8))), cut(...times(6, (i) => polygon([[36 + i * 0.9, 59 + i * 3.4], [64 - i * 0.9, 59 + i * 3.4], [64 - i * 0.9, 60.7 + i * 3.4], [36 + i * 0.9, 60.7 + i * 3.4]]))),
  cut(box(8, 81, 84, 1.7)), fill(0, half(polygon([[90, 26], [97, 26], [97, 42], [92, 42], [92, 31], [90, 31]]))), fill(0, box(0, 99, 100, 2.6)),
];

const FIELD = polygon([[-2, 44], [102, 44], [102, 96], [-2, 96]]);
const road: Drawing = [
  fill(0, band(50, 40, 0, 16, 180, 360)), cut(band(50, 40, 10, 11.6, 180, 360)), ...times(11, (i): Part => fill(i % 2, wedge(50, 40, 19, i % 2 === 0 ? 42 : 33, -172 + i * 16.4, 4.4))), 
  ...[36, 58, 78].map((a, i): Part => clip(FIELD, fill((i + 1) % 2, half(wedge(50, 42, 0, 130, 90 - a, 12.4))))), clip(FIELD, cut(polygon([[50, 30], [84, 100], [16, 100]]))), fill(0, polygon([[47.6, 44], [52.4, 44], [78, 96], [22, 96]])), cut(...[[48, 51, 0.6], [55, 61, 1], [66, 76, 1.7], [82, 96, 2.6]].map(([a, b, w]) => polygon([[50 - w!, a!], [50 + w!, a!], [50 + w! * 1.3, b!], [50 - w! * 1.3, b!]]))), fill(0, half(box(56, 41.6, 46, 2.4))),
];

const WICKER = polygon([[10, 50], [90, 50], [78, 94], [22, 94]]);
const basket: Drawing = [
  ...[[39, 0], [32.6, 1]].map(([r, c]): Part => fill(c!, band(50, 46, r! - 4, r!, 180, 360))), ...[-34, 0, 34].map((a): Part => fill(0, ...[0, 1, 2].flatMap((k) => [1, -1].map((s) => { const [p, q] = [polar(50, 58, 20 + k * 6, a - 90), polar(50, 58, 31 + k * 6, a - 90 + s * 11)]; return leaf(...p, ...q, 4); })))),
  cut(half(oval(66, 42, 9.6)), oval(50, 42, 9.6)), fill(1, half(oval(67, 42, 7.8)), oval(50, 42, 7.8)), cut(half(band(65, 41, 4, 5.4, 180, 270)), band(48, 41, 4, 5.4, 180, 270)), cut(box(0, 45, 100, 8)), fill(0, 'M6 46.6H94V52H6Z'),
  ...times(5, (j) => times(10, (i): Part => clip(WICKER, fill((i + j) % 2, polygon([[4 + i * 9.4, 54.4 + j * 8], [8.7 + i * 9.4, 57 + j * 8], [13.4 + i * 9.4 - 1.4, 54.4 + j * 8], [13.4 + i * 9.4 - 1.4, 59.8 + j * 8], [8.7 + i * 9.4, 62.4 + j * 8], [4 + i * 9.4, 59.8 + j * 8]]))))).flat(), fill(0, box(18, 95.4, 64, 3.2)),
];

const storefront: Drawing = [
  fill(0, 'M34 0H66V4H74V14H26V4H34Z'), cut(...times(3, (i) => band(50, 13, 3.4 + i * 3.6, 4.8 + i * 3.6, 180, 360))), ...times(9, (i): Part => { const [a, b, p, q] = [12 + i * 8.45, 12 + (i + 1) * 8.45, 2 + i * 10.7, 2 + (i + 1) * 10.7]; return fill(i % 2, `${polygon([[a, 16.4], [b, 16.4], [q, 38], [p, 38]])}${band((p + q) / 2, 38, 0, (q - p) / 2, 0, 180)}`); }),
  cutLine(1.2, ...times(8, (i) => `M${20.45 + i * 8.45} 15L${12.7 + i * 10.7} 38V44`)), fill(0, half(box(88, 46, 6, 46)), half(box(62, 76, 25, 16)), half(box(62, 46, 3, 30))), fill(1, half(box(67, 48, 19, 26))), cut(half(polygon([[70, 48], [74, 48], [67, 62], [67, 55]])), half(polygon([[86, 58], [86, 64], [80, 74], [77, 74]]))), cut(half(box(66, 80, 17, 1.6)), half(box(66, 85, 17, 1.6))),
  fill(0, 'M40.4 92V58A9.6 9.6 0 0 1 59.6 58V92Z'), cut('M43 88V60A7 7 0 0 1 57 60V88Z'), ...times(5, (i): Part => fill(i % 2, wedge(50, 61, 1.6, 6.6, -162 + i * 36, 26))), fill(1, box(44.4, 63.4, 11.2, 23)), cut(oval(53, 76, 1.2)), fill(0, box(0, 94, 100, 3)),
];

const BIGTOP = blob('50,14! 56,30 72,44 92,52! 88,92! 12,92! 8,52! 28,44 44,30', 0.24);
const tent: Drawing = [
  fill(0, box(49, -2, 2, 18)), fill(1, polygon([[51, -2], [66, 2.6], [51, 7]])), ...times(11, (i): Part => clip(BIGTOP, fill(i % 2, wedge(50, 6, 0, 120, 90 + (i - 5) * 10.2, 8)))), cut(polygon([[0, 51], [100, 51], [100, 53], [0, 53]])),
  ...times(8, (i): Part => fill((i + 1) % 2, band(12.2 + i * 10.8, 53, 0, 5, 0, 180))), cut(...times(8, (i) => band(12.2 + i * 10.8, 53, 5, 6.6, 0, 180))), cut(blob('50,54! 56,72 68,92! 32,92! 44,72', 0.24)), fill(0, half(blob('51.6,64! 56,76 64,92! 58,92! 54,80', 0.24))), fill(1, polygon([[50, 76], [53, 92], [47, 92]])), fill(0, box(0, 94, 100, 2.8)), fill(1, box(12, 99, 76, 2)),
];

const suitcase: Drawing = [
  ...[[0, 13, 4], [1, 7.4, 2.6]].map(([c, r, w]): Part => fill(c!, `${band(50, 22, r! - w!, r!, 180, 360)}${half(box(50 + r! - w!, 22, w!, 5))}`)), fill(0, 'M8 26H92V30H98V86H92V90H8V86H2V30H8Z'), cut('M10.6 29H89.4V33H95V83H89.4V87H10.6V83H5V33H10.6Z'), fill(0, 'M13 31.4H87V35.4H92.6V80.6H87V84.6H13V80.6H7.4V35.4H13Z'), 
  cut(half(box(68, 26, 12, 66))), fill(1, half(box(70, 26, 8, 64))), cut(half(box(68, 44, 12, 10))), fill(0, half('M69.4 45.4L78.6 45.4L78.6 52.6L69.4 52.6Z')), cut(half(box(72, 47.6, 4, 2.8))), cut(oval(50, 58, 15.4)), ...times(12, (i): Part => fill(i % 2, wedge(50, 58, 5.4, 13.4, i * 30, 22))), fill(0, oval(50, 58, 3.4)), 
  ...[[8, 0], [92, 0]].map(([x]): Part => cut(polygon([[x! - 1, 40], [x! + 1, 40], [x! + 1, 76], [x! - 1, 76]]))), fill(0, half(box(76, 91.4, 9, 3.6))),
];

const bed: Drawing = [
  ...times(13, (i): Part => fill(i % 2, wedge(50, 56, 14, 48, -180 + (i + 0.5) * 13.85, 10.6))), fill(0, band(50, 56, 49.4, 53, 180, 360)), fill(0, band(50, 56, 0, 11, 180, 360)), cut(box(-10, 50, 120, 60)),
  fill(0, half(blob('52,56! 54,46 62,44.6 80,44.6 88,46 90,56!', 0.3))), fill(0, box(4, 58, 92, 6)), fill(1, box(4, 66, 92, 13)), cut(...times(11, (i) => polygon([[8 + i * 8.4, 66], [12.2 + i * 8.4, 72.5], [8 + i * 8.4, 79], [6.4 + i * 8.4, 79], [10.6 + i * 8.4, 72.5], [6.4 + i * 8.4, 66]]))), fill(0, box(-2, 81, 104, 5)), fill(0, half(box(94, 40, 6, 58))), fill(1, half(oval(97, 36, 4))),
];

const bell: Drawing = [
  ...glory(50, 60, 48, 62, -150, -135, -120, -105, -90, -75, -60, -45, -30), fill(0, 'M40 17V14C40 8 60 8 60 14V17Z'), fill(1, box(46.4, 18.6, 7.2, 8)), fill(0, band(50, 70, 0, 41, 180, 360)), cut(band(50, 70, 0, 36.6, 180, 360)), ...times(11, (i): Part => fill((i + 1) % 2, wedge(50, 70, 10, 34.6, -180 + (i + 0.5) * 16.36, 12.6))), fill(0, band(50, 70, 0, 7, 180, 360)),
  fill(0, box(4, 72, 92, 4.6)), fill(1, box(12, 78.4, 76, 5)), fill(0, 'M18 85.2H82V89H90V94H10V89H18Z'),
];

const bubble = (x: number, y: number, rx: number, c: number): Part[] => { const ry = rx * 1.22; return [cut(oval(x, y, rx + 2.4, ry + 2.4)), fill(c, oval(x, y, rx, ry)), ...[0.66, 0.3].flatMap((k, i): Part[] => [cut(oval(x, y, rx * k + 1.5, ry)), fill((c + i + 1) % 2, oval(x, y, rx * k, ry - 0.6))]), fill(c, polygon([[x, y + ry - 1], [x + 3.4, y + ry + 5], [x - 3.4, y + ry + 5]]))]; };
const balloon: Drawing = [
  line(1.4, half(curve('22,58 28,76 49.4,90')), 'M50 54V98'), ...bubble(22, 36, 17, 1), ...bubble(78, 36, 17, 1), ...bubble(50, 25, 21, 0), cut(polygon([[50, 84], [56, 90], [50, 96], [44, 90]])), fill(0, polygon([[50, 86.4], [53.8, 90], [50, 93.6], [46.2, 90]]), half(polygon([[52, 93], [55.6, 91], [62, 101], [57, 100]]))),
];

const COAT = half(blob('50,72! 58,66 74,70 88,76 94,90 96,100! 50,100!', 0.28));
const person: Drawing = [
  fill(0, COAT), cut(polygon([[50, 98], [38, 64], [62, 64]])), fill(0, half(polygon([[54.4, 68], [58, 65], [59.6, 74], [54.6, 80]]))), fill(1, polygon([[47, 72], [53, 72], [52, 77], [54, 93], [50, 98], [46, 93], [48, 77]])), cutLine(1.6, half('M62 68L72 78L64 82L54 98'), half('M84 84V100')),
  cut(blob('36,30! 64,30! 65,48 60,60 50,68 40,60 35,48')), fill(0, box(45.6, 58, 8.8, 9), 'M38 32H49.4V65C42 63 37 54 37 46Z'), fill(1, 'M50.6 32H62L63 46C63 54 58 63 50.6 65Z'), cut(half(polygon([[53, 42.4], [59.6, 41], [59.6, 42.8], [53, 44.6]])), box(46, 56.6, 8, 1.5)),
  cut(blob('12,27 30,20 70,20 88,27 74,37 26,37')), fill(0, blob('14,27! 28,28 50,26 72,28 86,27! 78,34 62,33 50,32 38,33 22,34', 0.3), blob('31,25! 32,8 40,2 50,5.6 60,2 68,8 69,25! 50,23.4', 0.3)), cut(polygon([[30, 17.4], [70, 17.4], [70, 19], [30, 19]])), clip(blob('31,25! 32,8 40,2 50,5.6 60,2 68,8 69,25! 50,23.4', 0.3), fill(1, box(28, 19, 44, 7))),
];

const figure = (x: number, top: number, s: number, c: number): Part[] => {
  const robe = polygon([[x - 9 * s, top + 27 * s], [x + 9 * s, top + 27 * s], [x + 15 * s, top + 34 * s], [x + 15 * s, 94], [x - 15 * s, 94], [x - 15 * s, top + 34 * s]]);
  return [cut(within(robe, x, 94, 1.1), oval(x, top + 12 * s, 14 * s)), fill(c, oval(x, top + 12 * s, 11.4 * s)), cut(polygon([[x - 0.8, top], [x + 0.8, top], [x + 0.8, top + 24 * s], [x - 0.8, top + 24 * s]])), fill(1 - c, band(x + 0.8, top + 12 * s, 0, 8.6 * s, -90, 90)), fill(c, robe), cut(polygon([[x - 5 * s, top + 26 * s], [x + 5 * s, top + 26 * s], [x, top + 37 * s]])), fill(1 - c, polygon([[x, top + 38.6 * s], [x + 2.6 * s, top + 43 * s], [x, top + 47.4 * s], [x - 2.6 * s, top + 43 * s]])), ...times(4, (i) => cut(box(x + (i - 1.5) * 6.4 * s - 0.8, top + (42 + Math.abs(i - 1.5) * 3) * s, 1.6, 100))), cut(box(x - 20, 94, 40, 30))];
};
const people: Drawing = [
  ...times(9, (i): Part => fine(line(1.6, `M${polar(50, 26, 18, -150 + i * 15).map((v) => v.toFixed(1)).join(' ')}L${polar(50, 26, i % 2 === 0 ? 30 : 25, -150 + i * 15).map((v) => v.toFixed(1)).join(' ')}`))), ...figure(17, 32, 0.96, 1), ...figure(83, 32, 0.96, 1), ...figure(50, 13, 1.16, 0), fill(0, box(-1, 95.4, 102, 2.8)),
];

const digit = (x: number, y: number, w: number, long: number, turn: number) => place(blob(`${-w / 2},0! ${-w / 2},${-long * 0.8} 0,${-long} ${w / 2},${-long * 0.8} ${w / 2},0!`, 0.3), x, y, 1, turn);
const hands: Drawing = [
  fill(0, oval(50, 22, 11)), ...times(7, (i): Part => fill(i % 2, wedge(50, 22, 14, i % 2 === 0 ? 29 : 24, -162 + i * 24, 8))),
  fill(0, half(digit(63.4, 62, 7, 26, -20)), half(digit(70, 56, 6.6, 32, 2)), half(digit(77, 56, 6.6, 34, 10)), half(digit(83.6, 58, 6.4, 32, 18)), half(digit(89, 63, 6, 26, 28))), fill(0, half(blob('66.6,57! 87,57! 92,64 86,76 78,84! 64,84! 60,72 60,60!', 0.28))), cutLine(1.4, half(curve('64,62 70,68 72,80')), half(curve('70,62 78,64 86,62'))),
  fill(1, half(polygon([[61.4, 86], [80, 86], [80, 91], [59.4, 91]]))), fill(0, half(polygon([[58.6, 93], [80, 93], [80, 101], [55, 101]]))),
];

const openHand: Drawing = [
  fill(0, digit(32, 53, 10.4, 41, -9), digit(43, 53, 10.8, 51, -2), digit(54.6, 53, 10.8, 49, 4), digit(65, 54, 10, 40, 12), blob('25.6,48! 71.4,49! 72,62 67,74 62,80! 34,80! 27,70 25,58', 0.28), blob('69,72! 74,60 84,50 91,47 95,52 88,62 78,74 64,81!', 0.32)), 
  cutLine(1.5, 'M37 47L35.6 26', 'M48.8 46L49 20', 'M60 47L62.4 28'), cut(oval(47.6, 62, 14)), ...times(12, (i): Part => fill(i % 2 === 0 ? 1 : 0, wedge(47.6, 62, 5.6, 12, i * 30, 20))), fill(0, oval(47.6, 62, 3.6)),
  fill(1, box(32, 82, 32, 4)), fill(0, 'M29 88H67V93H71V98H25V93H29Z'),
];

export const DECO_TOWN: Record<string, Drawing> = { ship, train, bus, road, basket, storefront, tent, suitcase, bed, bell, balloon, person, people, hands, openHand };
