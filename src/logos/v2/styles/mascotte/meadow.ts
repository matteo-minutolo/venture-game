/** Characters: small beasts of the farm, the wood and the pond. */
import { blob, curve, fill, fine, oval, shade, stroke, times, type Drawing, type Part } from '../../pen';
import { ball, bar, boot, brows, cheeks, dots, fit, lidded, lit, mitt, ooh, smile } from './faces';
import { ACCENT, eye, FUR, limb, LINE, put, shut, solid, sym, WHITE } from './kit';

/** One ear up, one down; it says hello with a paw. */
export const rabbit = (): Drawing => fit([
  ...ball(WHITE, 76, 92, 8),
  ...lit(FUR, blob('38,66 62,66 74,82 74,98 64,106 36,106 26,98 26,82')), fill(WHITE, blob('42,72 58,72 63,86 57,100 43,100 37,86')),
  ...lit(FUR, blob('12,109! 12,102 22,97 34,98 41,103 42,109!')), ...lit(FUR, blob('88,109! 88,102 78,97 66,98 59,103 58,109!')),
  ...lit(FUR, blob('30,30 20,10 18,-16 28,-30 38,-24 44,-2 46,26')), fill(ACCENT, blob('33,18 26,2 25,-14 30,-20 35,-10 39,14')),
  ...lit(FUR, blob('56,26 58,4 66,-12 80,-16 92,-6! 98,8 100,24 92,28 84,16 78,6! 74,16 72,30')), { ...shade(-0.1, fill(ACCENT, blob('82,1 90,0 94,10 95,22 91,22 87,12'))) }, stroke(LINE, 2, curve('78,6 82,-2 90,-7')),
  ...ball(FUR, 50, 45, 30, 25), fill(WHITE, blob('50,48 60,46 70,53 68,64 58,69 50,67 42,69 32,64 30,53 40,46')),
  ...dots(50, 40, 14, 5), fill(ACCENT, blob('45,49 50,47.6 55,49 50,55!')), stroke(LINE, 1.7, blob('45,49 50,47.6 55,49 50,55!')),
  fill(WHITE, blob('45.6,60! 54.4,60! 54,68 46,68', 0.2)), stroke(LINE, 1.8, blob('45.6,60! 54.4,60! 54,68 46,68', 0.2), bar(50, 60, 50, 68)), stroke(LINE, 2.4, curve('40,58 45,61 50,55.6 55,61 60,58')),
  fine(stroke(LINE, 1.6, bar(30, 53, 16, 50), bar(30, 57, 16, 59), bar(70, 53, 84, 50), bar(70, 57, 84, 59))),
  ...limb(FUR, '30,78 12,80 4,66', 7), ...mitt(FUR, 3, 58, 0.96, -10, true), ...limb(FUR, '68,78 74,88 60,90', 7),
]);

/** Scratches its head. */
export const monkey = (): Drawing => fit([
  stroke(LINE, 12, curve('70,92 92,94 102,76 94,60 82,66 86,76')), stroke(FUR, 5.4, curve('70,92 92,94 102,76 94,60 82,66 86,76')),
  ...lit(FUR, blob('38,62 62,62 74,80 74,96 64,104 36,104 26,96 26,80')), fill(ACCENT, blob('42,68 58,68 64,84 57,98 43,98 36,84')),
  ...lit(ACCENT, blob('16,108! 14,99 26,94 38,98 41,108!')), ...lit(ACCENT, blob('84,108! 86,99 74,94 62,98 59,108!')),
  ...ball(FUR, 14, 40, 13), ...ball(FUR, 86, 40, 13), fill(ACCENT, oval(13, 41, 6.6), oval(87, 41, 6.6)),
  ...lit(FUR, blob('50,6! 58,10 72,14 82,28 82,48 72,62 50,68 28,62 18,48 18,28 28,14 40,12 42,4! 46,8', 0.34), blob('24,40 25,28 32,20 38,20 32,28 29,40')),
  fill(ACCENT, sym('50,26 60,20 72,25 75,38 71,46 77,56 68,65 50,68')),
  ...dots(50, 38, 11, 4.8), fill(LINE, oval(46.6, 48, 1.4, 1.1), oval(53.4, 48, 1.4, 1.1)), ...ooh(51, 57, 5, 4.6, WHITE), brows(50, 29, 11, 4.4, -1.6),
  ...limb(FUR, '72,76 98,66 100,34 84,16', 7.4), ...mitt(ACCENT, 80, 13, 0.92, -96), ...limb(FUR, '30,76 18,84 26,96', 7.4), ...mitt(ACCENT, 28, 98, 0.8, 100),
]);

/** Has eaten well. */
export const pig = (): Drawing => fit([
  ...lit(FUR, blob('16,26 6,18 2,2! 16,0 32,6 36,16')), ...lit(FUR, blob('84,30 96,22 100,6! 86,0 68,4 64,16')), fill(ACCENT, blob('18,20 12,14 9,7! 18,7 27,13')), shade(-0.12, fill(FUR, blob('66,8 80,6 92,16 90,28! 82,24 72,20'))), stroke(LINE, 2.4, curve('66,10 80,8 92,18 89,30 80,25')),
  ...lit(FUR, blob('50,10 70,13 86,26 95,46 92,68 78,84 50,90 22,84 8,68 5,46 14,26 30,13'), blob('13,46 18,32 28,23 36,22 26,32 20,46')),
  shut(27, 42, 7.4), shut(73, 42, 7.4), brows(50, 29, 23, 5, -1),
  stroke(LINE, 3, curve('22,66 32,76 50,79 68,76 78,66')), stroke(LINE, 2.4, curve('19,69 21,65 25,64'), curve('81,69 79,65 75,64')), ...solid(ACCENT, blob('55,77.6! 67,74! 69,82 64,87 57,86')).map((p) => ({ ...p, ...(p.line ? { line: 4.4 } : { shade: -0.14 }) })),
  ...lit(ACCENT, oval(50, 56, 19, 14), blob('36,53 40,46 48,45 43,49 40,55'), [4, 4]), fill(LINE, oval(43, 56, 3.4, 5), oval(57, 56, 3.4, 5)), cheeks(50, 58, 33, 5, ACCENT),
]);

const DAISY = times(6, (i) => oval(58 + Math.cos(i * 1.047) * 5.4, 70 + Math.sin(i * 1.047) * 5.4, 3.4)).join('');
/** Chews over the same thought all day. */
export const sheep = (): Drawing => fit([
  ...times(4, (i) => { const x = [26, 40, 62, 76][i]!; return [stroke(LINE, 11, bar(x, 74, x, 99)), stroke(ACCENT, 4.6, bar(x, 74, x, 92))]; }).flat(),
  ...lit(FUR, blob('20,36! 26,20 42,20! 50,10 66,20! 82,18 86,32! 100,40 94,54! 100,68 86,74! 80,86 66,80! 54,90 42,80! 26,86 20,74! 4,72 8,56! 0,42 20,36!', 0.44), blob('60,26 72,24 78,32 70,30 64,33'), [6, 6]),
  fine(shade(-0.2, stroke(FUR, 2.6, curve('60,40 66,46 74,42'), curve('72,58 78,63 86,58'), curve('54,68 60,73 68,69'), curve('82,42 87,45 90,41')))),
  ...lit(ACCENT, blob('12,42 -2,38 -10,44 -6,52 8,53')), ...lit(ACCENT, blob('46,42 60,38 68,44 64,52 50,53')),
  ...lit(ACCENT, blob('29,28 42,30 49,42 47,58 41,70 29,75 17,70 11,58 9,42 16,30'), undefined, [5, 4]),
  ...lit(FUR, blob('10,38! 4,28 14,22! 16,12 28,14! 38,8 44,20! 56,24 49,38! 40,44 30,38! 18,44 10,38!', 0.44), undefined, [3, 3]),
  ...lidded(20, 50, 5.6, ACCENT), ...lidded(38, 50, 5.6, ACCENT, -0.2),
  fill(LINE, oval(26, 60, 1.6, 1.2), oval(32, 60, 1.6, 1.2)), stroke(LINE, 2.4, curve('22,67 28,69 37,65')),
  stroke(LINE, 5.6, curve('36,66 46,72 54,70')), stroke(WHITE, 2, curve('36,66 46,72 54,70')), stroke(LINE, 5, DAISY), fill(WHITE, DAISY), shade(0.2, fill(ACCENT, oval(58, 70, 2.8))),
]);

/** Asks for a high five. */
export const paw = (): Drawing => fit([
  ...lit(FUR, blob('34,104! 30,90 20,78 10,66 1,54 0,42 8,34 14,33! 12,18 18,6 30,4 36,12! 42,-2 56,-4 64,10! 74,2 86,8 88,22 85,34! 96,36 101,46 96,60 86,74 74,86 70,104!', 0.36), undefined, [5, 3]),
  ...lit(ACCENT, oval(27, 22, 7.4, 10.6), undefined, [2, 2]), ...lit(ACCENT, oval(51, 14, 7.8, 11), undefined, [2, 2]), ...lit(ACCENT, oval(74, 24, 7.2, 10.4), undefined, [2, 2]), ...lit(ACCENT, blob('8,46 14,43 21,50 21,58 14,58 8,53'), undefined, [2, 2]),
  ...lit(ACCENT, blob('52,40 66,44 78,56 82,70 74,80 62,79 52,82 42,79 30,80 23,70 28,55 38,44'), blob('30,64 34,54 42,48 45,50 38,57 35,64'), [5, 4]),
  ...dots(52, 58, 11, 4.4), stroke(LINE, 2.6, curve('43,67 48,71 52,66 56,71 61,67')), cheeks(52, 66, 18, 3.4, WHITE),
  fine(stroke(WHITE, 3, bar(0, 16, -8, 8), bar(10, 4, 4, -6), bar(98, 20, 106, 12), bar(92, 4, 98, -4))),
]);

/** Off to find a puddle. */
export const duck = (): Drawing => fit([
  stroke(LINE, 9, bar(40, 80, 34, 92), bar(58, 80, 64, 92)), stroke(ACCENT, 3.6, bar(40, 80, 34, 92), bar(58, 80, 64, 92)),
  ...boot(ACCENT, 32, 106, 1), ...put(boot(ACCENT, 0, 0, 1), 66, 100, 1, -16),
  ...lit(FUR, blob('38,38 54,40 72,48 78,64 70,80 50,86 28,82 12,68 2,50! 16,52 28,50'), undefined, [6, 6]),
  ...lit(FUR, blob('28,56 40,54 52,58 56,68! 48,76 34,78 14,76! 22,70 16,66! 24,62'), undefined, [3, 4], -0.08),
  ...solid(FUR, blob('48,2! 44,-10 52,-16! 54,-8 62,-14! 62,-4 58,2!')), ...ball(FUR, 56, 22, 25, 24),
  ...ooh(80, 33, 9, 7, WHITE), ...lit(ACCENT, blob('66,32! 76,36 90,38 88,44 78,46 68,41'), undefined, [2, 2]), ...lit(ACCENT, blob('66,20! 74,20 84,24 98,24! 98,31 86,34 74,34 65,32'), undefined, [2, 4]), fill(LINE, oval(80, 26, 1.6, 1)),
  ...eye(52, 18, 6), ...eye(68, 16, 5.2, -0.1), cheeks(48, 30, 0, 4.4, ACCENT), stroke(LINE, 2.4, curve('45,8 50,5 55,7')),
  fine(fill(WHITE, blob('92,92! 95,99 92,102 89,99'), blob('100,84! 102.6,90 100,92.6 97.4,90'))),
]);

const leg = (d: string): Part[] => [stroke(LINE, 7.6, curve(d)), shade(0.3, stroke(LINE, 2.8, curve(d)))];
/** Out for a walk on six legs. */
export const ladybird = (): Drawing => {
  const shell = blob('44,16 64,14 84,26 94,48 90,70 74,84 50,86 30,78 20,60 22,36');
  const head = oval(26, 54, 24, 22);
  return fit([
    ...['40,82 38,92 30,96', '58,84 58,94 50,99', '74,80 78,90 72,97', '88,64 98,70 98,80'].flatMap(leg), 
    ...lit(FUR, shell, blob('48,24 60,20 72,26 62,26 52,30'), [8, 6]),
    { ...stroke(LINE, 3.6, curve('40,14 66,34 78,60 76,88')), inside: shell }, { ...fill(LINE, oval(52, 24, 5.4, 4.6), oval(56, 48, 6.6), oval(60, 72, 6), oval(74, 24, 5, 5.4), oval(86, 44, 5, 7), oval(88, 66, 4, 5.4)), inside: shell },
    ...leg('16,36 8,24 -2,22'), ...leg('32,34 30,20 22,12'), ...ball(FUR, -4, 22, 4.4), ...ball(FUR, 20, 9, 4.4),
    stroke(LINE, 6.8, head), shade(0.14, fill(LINE, head)), { ...shade(0.32, fill(LINE, blob('6,50 12,38 24,35 16,42 11,52'))), fine: true },
    ...eye(17, 52, 7, -0.1), ...eye(37, 52, 7, -0.36), stroke(WHITE, 2.8, curve('17,66 26,71 36,66')), cheeks(27, 64, 17, 3.4, FUR),
    ...['12,74 6,84 -4,84', '30,76 26,88 16,92'].flatMap(leg),
  ]);
};

/** In no hurry whatever. */
export const snail = (): Drawing => {
  const foot = blob('-4,88! 2,76 6,60 4,46 10,34 22,32 32,40 36,56 48,68 70,72 92,78 108,92! 100,96 50,97 10,97 -2,94', 0.34);
  return fit([
    stroke(LINE, 9.6, curve('12,36 8,24 2,18'), curve('26,34 30,20 36,14')), stroke(FUR, 3.8, curve('12,36 8,24 2,18'), curve('26,34 30,20 36,14')),
    ...lidded(0, 11, 8, FUR, 0.06), ...lidded(36, 6, 8, FUR, -0.3),
    ...lit(FUR, foot, undefined, [2, 6]),
    ...ball(ACCENT, 66, 46, 35, 34),
    stroke(LINE, 4.4, curve('36,64 44,72 60,74 78,68 86,52 80,34 66,28 52,34 47,48 54,60 66,61 73,52 70,44 62,43')), { ...stroke(ACCENT, 1.4, curve('78,24 90,34 93,48')), shade: 0.5, fine: true },
    smile(16, 58, 7, 0.6), cheeks(16, 54, 11, 3, ACCENT), fine(stroke(WHITE, 2.6, bar(112, 74, 122, 74), bar(108, 64, 116, 64))),
  ]);
};

/** Has read everything, twice. */
export const turtle = (): Drawing => {
  const shell = blob('8,70! 10,46 24,26 46,18 66,24 80,42 84,70!', 0.34);
  return fit([
    ...lit(FUR, blob('8,74 -4,78 -10,86! 4,86 14,82')),
    ...lit(FUR, blob('16,74! 36,74! 36,90 34,97! 14,97! 13,90', 0.3)), ...lit(FUR, blob('58,74! 78,74! 79,90 78,97! 57,97! 56,90', 0.3)), fine(stroke(LINE, 1.6, bar(20, 93, 20, 97), bar(26, 93, 26, 97), bar(64, 93, 64, 97), bar(70, 93, 70, 97))),
    ...lit(FUR, blob('66,66! 78,56 82,40 82,24 94,12 110,14 119,28 116,44 104,52 98,64 90,76 74,80!', 0.34), undefined, [6, 4]),
    ...lit(ACCENT, shell, blob('16,56 20,42 32,30 42,28 30,40 24,54'), [8, 5]), { ...stroke(LINE, 2.4, blob('36,36! 54,34! 62,50! 50,62! 34,60! 28,46!', 0.1), bar(36, 36, 30, 20), bar(54, 34, 62, 18), bar(62, 50, 84, 50), bar(50, 62, 54, 74), bar(34, 60, 28, 74), bar(28, 46, 6, 52)), inside: shell }, { ...shade(-0.2, fill(ACCENT, blob('36,36! 54,34! 62,50! 50,62! 34,60! 28,46!', 0.1))), inside: shell },
    ...lit(ACCENT, blob('2,68! 88,68! 92,74 88,80! 4,80! 0,74', 0.3), undefined, [2, 4], 0.24),
    fill(WHITE, oval(94, 29, 9), oval(113, 28, 7.4)), stroke(LINE, 3, oval(94, 29, 9), oval(113, 28, 7.4), bar(103, 27, 105.6, 27), bar(85, 28, 80, 25)), fill(LINE, oval(97, 30.4, 3), oval(115, 29.6, 2.8)), brows(103, 15.6, 9, 5, -1.6, 3.4), stroke(LINE, 2.6, curve('96,43 104,46 113,41')),
  ]);
};

/** Knows it is the prince. */
export const frog = (): Drawing => fit([
  ...lit(FUR, blob('22,62 6,66 -4,82 0,96! 30,98 34,80')), ...lit(FUR, blob('78,62 94,66 104,82 100,96! 70,98 66,80')),
  ...lit(FUR, blob('28,48 72,48 78,70 72,94 28,94 22,70')), fill(WHITE, blob('36,58 64,58 68,74 62,92 38,92 32,74')),
  ...[34, 66].flatMap((x, i) => put(lit(FUR, blob('-7,-22 5,-22 5,-4 13,4! 6,3 4,8! 0,4 -5,9! -7,3 -14,5! -8,-4', 0.3), undefined, [2, 2]), x, 92, 1, 0, i === 1)),
  ...ball(FUR, 25, 15, 16), ...ball(FUR, 75, 15, 16),
  ...lit(FUR, blob('50,18 70,17 88,24 99,40 92,56 72,64 50,66 28,64 8,56 1,40 12,24 30,17'), undefined, [6, 6]), fill(FUR, oval(25, 20, 12), oval(75, 20, 12)),
  ...lidded(25, 15, 9.6, FUR, 0.1), ...lidded(75, 15, 9.6, FUR, -0.1), fill(LINE, oval(46, 34, 1.5), oval(54, 34, 1.5)),
  stroke(LINE, 3.2, curve('12,40 28,50 50,53 72,50 90,36')), stroke(LINE, 2.6, curve('9,43 11.4,39 15,37.4'), curve('86,34 90.4,35.6 93,40')), cheeks(50, 45, 36, 4.4),
]);

const COIL = (x: number, y: number, rx: number): Part[] => [...lit(FUR, blob(`${x - rx},${y} ${x - rx + 6},${y - 9} ${x},${y - 11} ${x + rx - 6},${y - 9} ${x + rx},${y} ${x + rx - 6},${y + 9} ${x},${y + 11} ${x - rx + 6},${y + 9}`), undefined, [4, 5]),
  fill(ACCENT, ...times(3, (i) => blob(`${x - rx * 0.6 + i * rx * 0.6 - 6},${y - 1}! ${x - rx * 0.6 + i * rx * 0.6},${y - 6}! ${x - rx * 0.6 + i * rx * 0.6 + 6},${y - 1}! ${x - rx * 0.6 + i * rx * 0.6},${y + 4}!`, 0.1)))];
/** Would like a word with you. */
export const snake = (): Drawing => fit([
  ...lit(FUR, blob('82,88 96,82 102,68 112,60! 110,78 102,94 88,98')),
  ...COIL(48, 88, 46), ...COIL(48, 70, 36),
  ...lit(FUR, blob('40,66! 24,54 22,38 34,24 58,22! 60,36! 48,42 50,52 62,60 62,70 50,74', 0.36), undefined, [4, 5]), fill(WHITE, blob('58,38! 48,42 49,52 61,60 60,69 50,72! 40,60 38,46 46,34')), stroke(LINE, 1.6, curve('39,44 44,45 48,44'), curve('39,52 44,52 49,50'), curve('44,61 50,60 55,56'), curve('49,69 55,67 61,63')),
  stroke(LINE, 7.4, curve('78,32 90,38 98,36')), stroke(LINE, 5.6, bar(98, 36, 106, 31), bar(98, 36, 105, 42)), stroke(ACCENT, 3, curve('78,32 90,38 98,36')), stroke(ACCENT, 2, bar(98, 36, 106, 31), bar(98, 36, 105, 42)),
  ...lit(FUR, blob('24,14 34,0 54,-6 74,0 88,14 90,26 80,34 60,37 38,36 26,28'), blob('32,12 38,5 50,0 56,2 44,7 38,14'), [6, 5]),
  ...lidded(48, 10, 7.4, FUR, 0.1), ...lidded(69, 9, 6.6, FUR, -0.1), stroke(LINE, 3, curve('42,-6 50,-9 57,-6'), curve('63,-3 70,-4 77,1')), fill(LINE, oval(80, 17, 1.4), oval(85, 19, 1.2)), stroke(LINE, 2.8, curve('38,24 56,30 76,28 86,24')), stroke(LINE, 2.4, curve('36,27 37.6,23.6 41,22')),
]);
