/** Prizes, instruments, two trees and a bird, in the manner of a coat of arms. */
import { blob, box, curve, cut, cutLine, fill, fine, mirrored, oval, place, polar, polygon, stroke, times, type Drawing, type Part } from '../../pen';
import { feather, over } from './kit';

const both = (d: string) => [d, mirrored(d)] as const;
const rose = (count: number, out: number, inside: number, x: number, y: number, first = -90) => polygon(times(count * 2, (i) => polar(x, y, i % 2 === 0 ? out : inside, first + (i * 180) / count)));

/** The cap on its scroll, with a full tassel. */
export const GRADCAP: Drawing = [
  ...over(0, blob('24,40! 76,40! 78,60 74,68! 62,74 50,75 38,74 26,68! 22,60', 0.3)), fine(cutLine(1.5, curve('30,60 40,64 50,65 60,64 70,60'))),
  ...over(0, blob('50,5! 74,17 99,28! 75,41 50,52! 25,41 1,28! 26,17', 0.12)), cutLine(1.5, 'M50 11.6L85.6 28L50 45.4L14.4 28Z'), ...over(1, oval(50, 28, 4.6, 3)),
  cutLine(5, curve('50,28! 72,33 86,40 88,56')), stroke(1, 2.6, curve('50,28! 72,33 86,40 88,56')), ...over(1, blob('84,55! 92,55! 93,62 97,78! 91,75 88,80! 85,75 79,78! 83,62', 0.3)), fine(cutLine(1.3, 'M87 62L85.4 73', 'M90 62L91 73')),
  ...over(1, blob('12,84! 30,80 50,86 70,80 88,84! 88,96! 70,92 50,98 30,92 12,96!', 0.36)), ...both(oval(12, 90, 5, 7.4)).flatMap((d) => over(1, d)), ...both(oval(12, 90, 1.6, 3)).map((d) => cut(d)),
];
/** A star of rays hanging from a folded ribbon. */
export const MEDAL: Drawing = [
  fill(1, polygon([[24, -2], [44, -2], [55, 30], [46, 32]])), ...over(1, polygon([[76, -2], [56, -2], [43, 32], [53, 34]])), fine(cutLine(1.6, 'M70 0L48 35', 'M30 0L36 14')),
  fill(0, oval(50, 37, 5)), cut(oval(50, 37, 2)), ...over(0, rose(16, 32, 26, 50, 69)), ...over(0, oval(50, 69, 24)), cutLine(1.6, oval(50, 69, 20.4)),
  fill(1, rose(5, 16, 6.8, 50, 70)), cutLine(1, ...times(5, (i) => { const [x, y] = polar(50, 70, 14, i * 72 - 90); return `M50 70L${x.toFixed(1)} ${y.toFixed(1)}`; })),
];
/** A cup with scrolls for handles and a laurel leaf on each side. */
export const TROPHY: Drawing = [
  ...both(curve('27,20! 14,12 4,18 4,30 12,44 26,48 36,52')).flatMap((d) => [stroke(0, 5.4, d)]), ...both(curve('14,28 19,28 19,22 13,20')).map((d) => stroke(0, 3.4, d)),
  ...over(0, blob('24,10! 76,10! 76,30 70,48 58,58 50,60 42,58 30,48 24,30', 0.34)), ...over(0, blob('20,4! 80,4! 81,8 80,12! 20,12! 19,8', 0.36)),
  fill(1, rose(5, 11, 4.6, 50, 30)), fine(cutLine(1.6, curve('31,20 32,34 38,45 45,51'), mirrored(curve('31,20 32,34 38,45 45,51')))),
  ...over(1, oval(50, 63.6, 7.4, 4.2)), ...over(0, blob('45,68! 55,68! 56,76 66,82! 34,82! 44,76', 0.34)), ...over(1, box(28, 83, 44, 9)), ...over(0, box(22, 92, 56, 7)), cut(box(40, 86, 20, 3)),
];
/** Sand between two turned wings: time flies. */
export const HOURGLASS: Drawing = [
  ...[[4, 26], [2, 38], [6, 50], [14, 60], [22, 68]].flatMap(([x, y], i) => over(1, ...both(feather(36, 46 + i * 2.6, x!, y!, 9.6)))), ...over(1, ...both(blob('36,40! 26,30 14,22 4,14! 2,22 8,30 20,38 34,52!', 0.34))),
  ...over(0, blob('31,12! 69,12! 69,28 63,40 54,50! 63,60 69,72 69,88! 31,88! 31,72 37,60 46,50! 37,40 31,28', 0.34)), cut(blob('35,15! 65,15! 65,27 59,38 50,48! 41,38 35,27', 0.34), blob('50,52! 59,62 65,73 65,85! 35,85! 35,73 41,62', 0.34)),
  fill(1, blob('38,28! 50,31 62,28! 58,37 50,46.6! 42,37', 0.34), blob('37.4,84! 38,76 50,69! 62,76 62.6,84!', 0.34)), stroke(1, 1.4, 'M50 46V72'),
  ...over(0, blob('25,3! 75,3! 77,7.6 75,12! 25,12! 23,7.6', 0.36)), ...over(0, blob('25,88! 75,88! 77,92.6 75,97! 25,97! 23,92.6', 0.36)),
];
/** The rose of the winds, with the lily to the north. */
export const COMPASS: Drawing = [
  fill(0, oval(50, 53, 34)), cut(oval(50, 53, 28)), ...[45, 135, 225, 315].flatMap((a) => { const at = (r: number, t: number) => polar(50, 53, r, a + t - 90); return [...over(1, polygon([at(40, 0), at(11, -38), [50, 53], at(11, 38)]))]; }),
  ...[0, 90, 180, 270].flatMap((a) => { const at = (r: number, t: number) => polar(50, 53, r, a + t - 90); const long = a === 0 ? 34 : 46; return [...over(0, polygon([at(long, 0), at(12, -45), [50, 53], at(12, 45)])), { ...fill(0, polygon([at(long, 0), [50, 53], at(12, 45)])), shade: -0.34 }]; }),
  ...over(1, blob('50,-4! 55,3 55,9 53,14! 59,7 66,9 65,16 60,17! 58,20 54,20! 55,24! 45,24! 46,20! 42,20 40,17! 35,16 34,9 41,7 47,14! 45,9 45,3', 0.36)), cut(oval(50, 53, 2.6)),
];
/** Dividers open over an arc they have just drawn. */
export const DIVIDERS: Drawing = [
  ...times(2, (i): Part[] => { const at = (d: string) => (i === 0 ? d : mirrored(d)); return [...over(0, at(blob('45,14! 54,18! 50,34 44,44 36,60 24,86 17,99! 15,98! 20,80 32,54 39,40 42,26', 0.34))), fine(cutLine(1.5, at(curve('46,26 42,40 30,66')))), ...over(1, at(blob('36.4,42! 45,46! 42,52.6! 33,48.6!', 0.3)))]; }).flat(),
  stroke(1, 3, curve('8,72 28,84 50,88 72,84 92,72')), fill(1, ...both(oval(7, 71, 3.4))),
  ...over(1, oval(50, 17, 9.4)), cut(oval(50, 17, 3.2)), ...over(0, blob('46.4,8! 53.6,8! 54,3 57,0 50,-4 43,0 46,3', 0.36)),
];
/** A candle in a chamber-stick, wax running down one side. */
export const CANDLE: Drawing = [
  fill(1, blob('50,-3! 54,7 61,14 61,23 55,29 50,30 45,29 39,23 39,14 47,8', 0.36)), cut(blob('50,14! 54,20 53,25 50,27 47,25 46,20', 0.36)), stroke(0, 2, 'M50 27V36'),
  ...over(0, blob('39,38! 50,35 61,38! 61,76! 39,76!', 0.3)), ...over(0, blob('37,37 44,34 56,34 63,37 63,46 64,56 60,60 57,55 56,47 52,45 49,50 48,58 44,58 43,49 40,46', 0.38)),
  stroke(1, 5, curve('72,82! 84,74 95,78 95,88 86,94 74,90!')), ...over(1, blob('34,70! 66,70! 64,79! 36,79!', 0.2)), ...over(1, blob('10,79! 90,79! 86,89 74,95 50,97 26,95 14,89', 0.34)), fine(cutLine(1.5, curve('20,86 34,90 50,91 66,90'))),
];
/** A bell-tower with a spire, three lights and a weathercock's arrow. */
export const BELLTOWER: Drawing = [
  stroke(1, 2, 'M50 12V-3M42 1.6H58'), fill(1, oval(50, 9, 2.6), polygon([[58, -1.6], [63, 1.6], [58, 4.8]])), fill(1, polygon([[50, 10], [70, 33], [30, 33]])), fine(cutLine(1.4, 'M50 14L42 32', 'M50 14L58 32')),
  ...over(0, box(26, 33, 48, 6)), fill(0, box(30, 39, 40, 30)), cut('M37 70V50A13 13 0 0 1 63 50V70Z'), ...over(1, blob('50,41 54,43 58,49 59,56 63,62! 37,62! 41,56 42,49 46,43', 0.34)), fill(1, oval(50, 64.6, 3)),
  ...over(0, box(24, 68, 52, 6)), fill(0, polygon([[30, 74], [70, 74], [72, 95], [28, 95]])), ...over(0, box(20, 94, 60, 6)), cut('M44 94.4V86A6 6 0 0 1 56 86V94.4Z'), fine(cutLine(1, 'M31 80H42', 'M58 80H69', 'M30 87H41', 'M59 87H70', 'M36 74V80', 'M64 74V80', 'M35 80V87', 'M65 80V87', 'M50 74V79')),
];
/** A ring with leaves on its shoulders, and a stone cut in facets. */
export const JEWEL: Drawing = [
  stroke(0, 7.6, oval(50, 66, 29.6, 30)), fine(cutLine(1.4, curve('26,58 24,72 34,86 50,90 66,86 76,72 74,58'))), ...both(blob('43,40! 32,35 22,40 16,50! 26,52 36,49', 0.36)).flatMap((d) => over(0, d)), fine(cutLine(1.3, ...both(curve('40,42 30,43 21,48')))),
  ...over(1, polygon([[33, 3], [67, 3], [80, 17], [50, 44], [20, 17]])), cutLine(1.6, 'M21 17H79', 'M33 3L40 17L50 42L60 17L67 3', 'M40 17L50 4L60 17'), ...both(blob('27,30! 34,26! 43,40! 38,44!', 0.2)).flatMap((d) => over(0, d)),
];
/** A cut bottle, its stopper, and the bulb with its tassel. */
export const PERFUME: Drawing = [
  ...over(0, blob('38,36! 62,36! 66,42 80,48 90,62 88,80 76,93 62,98! 38,98! 24,93 12,80 10,62 20,48 34,42', 0.35)), cutLine(1.7, blob('50,44 66,48 80,60 80,76 70,88 50,92 30,88 20,76 20,60 34,48', 0.36)),
  ...over(1, blob('21,68! 34,65 50,70 66,65 79,68! 79,77 69,87 50,90.6 31,87 21,77', 0.35)), ...over(1, ...times(5, (i) => place(blob('0,0! 4,-3 4.4,-8 0,-10 -4.4,-8 -4,-3', 0.36), 50, 56.6, 0.94, i * 72))),
  ...over(1, box(38, 28, 24, 8)), ...over(0, blob('50,-3! 58,4 63,14 58,23 50,27 42,23 37,14 42,4', 0.35)), fine(cutLine(1.5, 'M50 1V24', curve('44,8 43,15 46,21'), curve('56,8 57,15 54,21'))),
];
/** An acorn on its twig between two leaves of oak. */
export const ACORN: Drawing = [
  ...both(place(blob('0,0! 4,-7 11,-5 14,-10 10,-16! 17,-16 21,-21 18,-27 12,-29! 18,-32 18,-39 13,-42 9,-41! 10,-48 5,-53 0,-54 -5,-53 -10,-48 -9,-41! -13,-42 -18,-39 -18,-32 -12,-29! -18,-27 -21,-21 -17,-16 -10,-16! -14,-10 -11,-5 -4,-7', 0.42), 40, 42, 0.9, -62)).flatMap((d) => over(1, d)), fine(cutLine(1.5, ...both('M36 40L6 24'), ...both('M27 35L25 25'), ...both('M24 33.6L15 37'), ...both('M17 30L16 22'))),
  stroke(1, 4.6, curve('50,30 49,16 56,6 58,-1')), ...over(0, blob('26,52! 50,56 74,52! 74,68 66,84 55,92 50,101! 45,92 34,84 26,68', 0.35)), fine(cutLine(1.7, curve('34,62 36,74 43,84'), curve('66,62 65,70 62,76'))),
  ...over(0, blob('50,24 66,27 79,37 82,50 78,56! 64,59 50,60 36,59 22,56! 18,50 21,37 34,27', 0.36)), fine(cutLine(1.6, ...[[32, 40], [44, 37], [56, 37], [68, 40], [27, 50], [38.6, 48], [50, 47], [61.4, 48], [73, 50]].map(([x, y]) => curve(`${x! - 5},${y! - 2} ${x},${y! + 3.4} ${x! + 5},${y! - 2}`)))),
];
/** A pine uprooted, as trees are on a shield. */
export const PINE: Drawing = [
  ...over(1, blob('46,70! 54,70! 55,84 62,90 74,92! 63,95 57,93! 58,101! 51,95! 44,102! 43,93! 36,96 25,93! 38,90 45,84', 0.34)),
  ...[[78, 44], [63, 37], [47, 29], [31, 21]].flatMap(([y, w]) => over(0, blob(`50,${y! - 34}! ${50 + w! * 0.36},${y! - 16} ${50 + w! * 0.75},${y! - 7} ${50 + w!},${y! - 5}! ${50 + w! * 0.86},${y! + 3} ${50 + w! * 0.6},${y!}! ${50 + w! * 0.5},${y! + 6} ${50 + w! * 0.24},${y! + 2}! 50,${y! + 9}! ${50 - w! * 0.24},${y! + 2}! ${50 - w! * 0.5},${y! + 6} ${50 - w! * 0.6},${y!}! ${50 - w! * 0.86},${y! + 3} ${50 - w!},${y! - 5}! ${50 - w! * 0.75},${y! - 7} ${50 - w! * 0.36},${y! - 16}`, 0.34))),
  fine(cutLine(1.5, ...[[66, 1], [51, 0.85], [36, 0.7]].flatMap(([y, s]) => both(curve(`${50 - 8 * s!},${y! - 2} ${50 - 15 * s!},${y! + 5} ${50 - 24 * s!},${y! + 9}`))))),
];
/** A swallow in full flight, its tail in two blades. */
export const SWALLOW: Drawing = [
  // Far wing, tail.
  ...over(0, feather(36, 50, 34, -1, 9), feather(34, 50, 23, 5, 9)), ...over(0, blob('26,50! 19,38 15,24 14,8! 24,18 34,32 42,48!', 0.34)), fine(cutLine(1.5, curve('20,24 26,36 33,46'))),
  ...over(0, blob('60,60! 72,64 86,72 101,86! 84,82 70,78 58,70!', 0.34)), ...over(0, blob('56,64! 66,72 76,84 82,101! 68,90 56,80 50,72!', 0.34)),
  // Body, belly, throat.
  ...over(0, blob('14,44 22,41 32,45 46,49 58,56 68,66! 58,73 44,74 30,71 18,64 9,56 7,49', 0.36)), ...over(2, blob('14,59! 26,60 38,62 50,64 66,66.4! 58,72 44,74 30,71 20,65', 0.34)),
  fill(1, blob('7.4,51 11,50 18,53 23,58 21,64! 15,61 10,57', 0.36)), fill(1, blob('8,48! 2,50 -2,54! 4,55 9,55!', 0.3)), cut(oval(14.6, 49, 1.8)), cutLine(1.4, curve('8,55! 14,60 22,65')),
  // Near wing: long feathers, then the shorter ones over their roots.
  ...([[62, 54, 11], [74, 45, 11], [84, 34, 11], [92, 21, 11], [99, 5, 11]] as const).flatMap(([x, y, w], i) => over(0, feather(38 + i * 3, 57 - i * 6, x, y, w))),
  ...([[53, 51, 9], [62, 41, 9], [69, 31, 9], [75, 20, 9]] as const).flatMap(([x, y, w], i) => over(0, feather(36 + i * 3, 57 - i * 6, x, y, w))),
  ...over(0, blob('31,60! 30,50 38,38 52,24 72,10 99,3! 84,14 68,25 56,37 48,48 42,60', 0.35)), fine(cutLine(1.5, curve('37,54 42,45 52,34'))),
];
