/** Characters: what is found about the house, and toys. */
import { blob, curve, fill, fine, oval, place, polar, polygon, shade, stroke, times, type Drawing, type Part, type Point } from '../../pen';
import { ball, bar, boot, brows, cheeks, dots, fit, foot, lit, mitt, ooh, smile, startled } from './faces';
import { ACCENT, eye, eyes, FUR, laugh, limb, LINE, put, shoe, shut, smirk, WHITE } from './kit';

/** Fell asleep before its guest did. */
export const armchair = (): Drawing => fit([
  ...foot(ACCENT, 14, 104, 7, 6), ...foot(ACCENT, 86, 104, 7, 6),
  ...lit(FUR, blob('14,60 12,28 22,12 50,6 78,12 88,28 86,60 80,92! 20,92!', 0.34), blob('20,46 20,30 27,20 36,17 28,27 26,46')),
  stroke(LINE, 2.8, curve('28,38 35,43 42,38'), curve('58,38 65,43 72,38')), ...ooh(50, 51, 4, 5), cheeks(50, 48, 24, 4.4), 
  ...lit(FUR, blob('18,70 24,64 76,64 82,70 82,80 78,84! 22,84! 18,80', 0.3), undefined, [2, 6], 0.18), ...lit(FUR, blob('20,82! 80,82! 80,99! 20,99!', 0.06), undefined, [0, 3]),
  ...lit(FUR, blob('-2,62 2,52 14,50 23,55 25,66 24,99! 2,99! 1,76', 0.3), undefined, [6, 4]), ...lit(FUR, blob('102,62 98,52 86,50 77,55 75,66 76,99! 98,99! 99,76', 0.3), undefined, [6, 4]), fine(stroke(LINE, 2, blob('8,64 12,59 18,62 17,69 10,70'), blob('83,64 87,59 93,62 92,69 85,70'))),
  fine(shade(-0.24, stroke(FUR, 2.2, bar(28, 90, 28, 98), bar(39, 90, 39, 98), bar(50, 90, 50, 98), bar(61, 90, 61, 98), bar(72, 90, 72, 98)))),
  ...lit(ACCENT, blob('24,20! 30,2 48,-10 72,-8 92,4 98,26 96,36! 88,26 78,16 74,20!', 0.34), undefined, [5, 4]), ...ball(WHITE, 96, 39, 6), ...lit(WHITE, blob('20,18 28,12 50,9 72,12 79,18 76,25 50,20 24,25', 0.34), undefined, [3, 3], -0.04),
  fine(stroke(WHITE, 3, 'M106 6L116 6L106 18L116 18', 'M122 -14L130 -14L122 -4L130 -4')),
]);

/** Shy: it pulls the shade down over its eyes. */
export const lamp = (): Drawing => fit([
  { ...fill(WHITE, blob('20,48! 80,48! 104,106! -4,106!', 0.1)), opacity: 0.24 },
  ...foot(LINE, 38, 111, 9, 4), ...foot(LINE, 62, 111, 9, 4),
  ...limb(ACCENT, '34,78 8,84 -2,60', 6), ...limb(ACCENT, '66,78 92,84 102,60', 6),
  ...lit(ACCENT, blob('42,40! 58,40! 60,50 72,62 78,78 72,96 60,106! 40,106! 28,96 22,78 28,62 40,50', 0.34), blob('29,78 32,68 40,60 42,63 36,72 34,82')),
  ...eyes(50, 66, 6.6, 9.4), smile(50, 82, 6, 0.6), cheeks(50, 80, 18, 4, WHITE),
  ...lit(FUR, blob('28,-4! 72,-4! 98,50! 88,58 78,52! 68,60 58,54! 50,62 42,54! 32,60 22,52! 12,58 2,50!', 0.34), blob('30,3! 38,3! 24,42! 14,42!', 0.1), [8, 4]), fine(shade(-0.22, stroke(FUR, 2.2, bar(42, 0, 34, 50), bar(58, 0, 66, 50)))), ...lit(FUR, blob('26,-9 74,-9 75,0 25,0', 0.2), undefined, [3, 3], -0.16),
  ...mitt(ACCENT, -1, 52, 0.9, 20), ...mitt(ACCENT, 101, 52, 0.9, -20, true),
]);

/** Late! The hands are its moustache. */
export const clock = (): Drawing => fit([
  ...put(foot(ACCENT, 0, 0, 7, 8), 26, 97, 1, 22), ...put(foot(ACCENT, 0, 0, 7, 8), 74, 97, 1, -22),
  stroke(LINE, 11, bar(50, 6, 50, -8)), stroke(ACCENT, 4.4, bar(50, 6, 50, -8)), ...lit(ACCENT, blob('42,-15 50,-17 58,-15 59,-9 50,-7 41,-9'), undefined, [2, 2]),
  ...[-1, 1].flatMap((m) => put([...lit(ACCENT, blob('-19,5! -16,-9 0,-17 16,-9 19,5!', 0.36), blob('-13,-1 -10,-8 -2,-11 -6,-5 -10,1'), [5, 3])], 50 + m * 31, 8, 1, m * 36)),
  ...ball(FUR, 50, 52, 44), fill(LINE, oval(50, 52, 35)), fill(WHITE, oval(50, 52, 32.6)), { ...shade(-0.14, fill(WHITE, 'M-20 -20L120 -20L120 120L-20 120Z' + oval(55, 56, 32))), evenOdd: true, inside: oval(50, 52, 32.6) },
  fine(stroke(LINE, 2.6, ...times(12, (i) => bar(...polar(50, 52, 27, i * 30), ...polar(50, 52, 30, i * 30))))),
  ...startled(39, 42, 8), ...startled(61, 42, 8), brows(50, 29, 11, 4.4, -2.4),
  fill(LINE, blob('50,54! 40,56 27,68! 42,66 51,60!', 0.3), blob('50,54! 60,56 73,66! 60,65 49,60!', 0.3)), ...ball(FUR, 50, 57, 4.4), ...ooh(50, 73, 5, 5.6, ACCENT),
  fine(stroke(WHITE, 3, curve('-4,-10 -10,-2 -12,6'), curve('104,-10 110,-2 112,6'), curve('-14,-16 -21,-6 -23,4'), curve('114,-16 121,-6 123,4'))),
]);

/** Ta-da! */
export const gift = (): Drawing => fit([
  ...lit(ACCENT, blob('50,14! 34,16 18,10 12,-4 20,-14 34,-10 45,2'), undefined, [4, 4]), ...lit(ACCENT, blob('50,14! 66,16 82,10 88,-4 80,-14 66,-10 55,2'), undefined, [4, 4]), shade(-0.4, fill(ACCENT, blob('40,7 30,7 22,2 21,-5 29,-5 36,0'), blob('60,7 70,7 78,2 79,-5 71,-5 64,0'))), ...lit(ACCENT, blob('43,3 57,3 59,16 41,16', 0.3), undefined, [3, 3]),
  ...foot(LINE, 30, 104, 9, 4.4), ...foot(LINE, 70, 104, 9, 4.4),
  ...limb(ACCENT, '86,56 104,58 116,44', 6.4), ...mitt(ACCENT, 119, 37, 0.92, 24), ...limb(ACCENT, '14,56 -4,58 -16,44', 6.4), ...mitt(ACCENT, -19, 37, 0.92, -24, true),
  ...lit(FUR, blob('10,34! 90,34! 88,98! 12,98!', 0.06), undefined, [8, 5]), { ...fill(ACCENT, polygon([[43, 30], [57, 30], [57, 100], [43, 100]])), inside: blob('10,34! 90,34! 88,98! 12,98!', 0.06) }, { ...stroke(LINE, 2, bar(43, 34, 43, 52), bar(57, 34, 57, 52), bar(43, 86, 43, 98), bar(57, 86, 57, 98)) },
  ...lit(FUR, blob('4,17! 96,17! 95,37! 5,37!', 0.06), blob('9,21! 36,21! 36,25! 9,25!', 0.1), [6, 6], 0.1), { ...fill(ACCENT, polygon([[42, 17], [58, 17], [58, 37], [42, 37]])) }, stroke(LINE, 2, bar(42, 17, 42, 37), bar(58, 17, 58, 37)),
  ...eyes(50, 57, 7.4, 15), ...laugh(50, 71, 13, FUR), cheeks(50, 70, 27, 4.4, WHITE),
]);

const HOLE = blob('50,18 64,24 70,38 65,51 59,57! 68,86! 32,86! 41,57! 35,51 30,38 36,24', 0.36);
/** There is somebody in there. */
export const keyhole = (): Drawing => fit([
  ...lit(FUR, blob('50,-12 60,-4 76,-4 86,6! 82,20 84,50 82,84 86,98! 76,108 60,108 50,116 40,108 24,108 14,98! 18,84 16,50 18,20 14,6! 24,-4 40,-4', 0.36), blob('24,30 23,14 28,6 40,4 40,8 31,12 28,30')),
  ...[[50, 3], [50, 100]].flatMap(([x, y]) => [...ball(ACCENT, x!, y!, 5.6), stroke(LINE, 1.8, bar(x! - 3, y! - 2, x! + 3, y! + 2))]),
  shade(-0.3, fill(FUR, place(HOLE, -2, -2.4, 1.04))), fill(LINE, HOLE), 
  ...eye(41.6, 38, 6.6, 0.1), ...eye(58.4, 38, 6.6, -0.1), { ...stroke(WHITE, 2.6, curve('43,62 50,66 57,62')) },
  fine(shade(-0.24, stroke(FUR, 2.2, curve('24,88 34,94 42,92'), curve('76,88 66,94 58,92'), curve('26,64 24,74 27,82'), curve('74,64 76,74 73,82')))),
]);

const bubble = (x: number, y: number, r: number): Part[] => [stroke(LINE, 6, oval(x, y, r)), shade(0.12, fill(FUR, oval(x, y, r))), { ...shade(-0.16, fill(FUR, 'M-80 -80L200 -80L200 200L-80 200Z' + oval(x - r * 0.16, y - r * 0.16, r))), evenOdd: true, inside: oval(x, y, r) },
  fine(shade(0.5, stroke(FUR, r * 0.08, curve([200, 230, 262].map((a) => polar(x, y, r * 0.8, a).map((v) => v.toFixed(1)).join(',')).join(' '))))), fill(WHITE, oval(x + r * 0.56, y - r * 0.56, r * 0.13, r * 0.17))];
/** The big one is about to go, and does not know. */
export const bubbles = (): Drawing => fit([
  ...bubble(42, 56, 40), ...dots(40, 50, 14, 5.4), ...laugh(40, 61, 10), cheeks(40, 62, 24, 5),
  ...bubble(90, 24, 23), ...startled(82, 21, 5), ...startled(96, 21, 5), ...ooh(89, 33, 3.4, 4), 
  ...bubble(94, 78, 17), shut(88, 76, 4), shut(100, 76, 4), smile(94, 82, 4, 0.6, 2.4), ...bubble(56, 2, 9),
]);

/** Wind it up and off it goes. */
export const grin = (): Drawing => {
  const up = blob('4,44! 6,20 24,8 50,5 76,8 94,20 96,44!', 0.36);
  const low = blob('6,62! 94,62! 92,80 76,92 50,95 24,92 8,80', 0.36);
  const row = (y0: number, y1: number, out: number): Part[] => times(8, (i) => { const x = 10 + i * 10; return [...lit(WHITE, blob(`${x},${y0}! ${x + 10},${y0}! ${x + 9.4},${y1} ${x + 5},${y1 + out} ${x + 0.6},${y1}`, 0.3), undefined, [2, 1])].map((p) => (p.line ? { ...p, line: 3.6 } : p)); }).flat();
  return fit([
    ...shoe(26, 104, true), ...shoe(74, 104), ...lit(ACCENT, blob('104,58! 114,58! 116,44 128,42 132,52 126,60 132,68 128,78 116,76 114,64! 104,64!', 0.36), undefined, [3, 3]),
    fill(LINE, blob('4,40! 96,40! 94,66! 6,66!', 0.1)), ...lit(FUR, up, blob('13,32 15,23 28,15 40,13 28,20 19,34')), ...lit(FUR, low, undefined, [6, 5]),
    ...row(34, 48, 2), ...row(72, 60, -2),
    ...ball(WHITE, 34, -2, 13), ...ball(WHITE, 66, -2, 13), fill(LINE, oval(38, 0, 5, 6), oval(70, 0, 5, 6)), fill(WHITE, oval(40, -3, 1.8), oval(72, -3, 1.8)),
    fine(stroke(WHITE, 3, bar(-8, 44, -18, 42), bar(-8, 56, -20, 56), bar(-8, 68, -18, 70))),
  ]);
};

/** Luck has always been on its side. */
export const dice = (): Drawing => {
  const pip = (x: number, y: number, rx: number, ry = rx) => fill(WHITE, oval(x, y, rx, ry));
  return fit([
    ...boot(LINE, 32, 116, 0.8, true), ...boot(LINE, 62, 116, 0.8),
    ...lit(FUR, blob('6,34! 28,18! 98,18! 78,34!', 0.05), undefined, [0, 0], 0.2), ...lit(FUR, blob('78,34! 98,18! 98,84! 78,104!', 0.05), undefined, [0, 0], -0.24), ...lit(FUR, blob('6,34! 78,34! 78,104! 6,104!', 0.05), blob('11,40! 34,40! 34,44! 16,45! 15,62! 11,62!', 0.1), [5, 5]),
    ...eyes(42, 57, 8, 15), smirk(42, 78, 11), brows(42, 43, 15, 5, 0.6), pip(16, 93, 4.6), pip(68, 93, 4.6), pip(88, 48, 3.4, 5.4), pip(88, 72, 3.4, 5.4),
    ...lit(ACCENT, blob('30,24! 32,-14! 74,-14! 74,24 52,30', 0.14), blob('38,-8! 43,-8! 42,16! 37,15!', 0.1), [7, 2]), { ...fill(FUR, blob('28,10! 78,10! 78,20! 28,20!', 0.1)), inside: blob('30,24! 32,-14! 74,-14! 74,24 52,30', 0.14) }, ...lit(ACCENT, oval(52, 24, 32, 6.4), undefined, [2, 3]), { ...fill(ACCENT, blob('33,18! 71,18! 72,24 52,27 32,24')) }, fill(FUR, blob('32.6,12! 72,12! 72,21 52,24 32,21', 0.3)),
  ]);
};

/** Almost sure this is the right place. */
export const puzzle = (): Drawing => {
  const piece = blob('14,28! 38,28! 40,22 34,14 38,4 50,0 62,4 66,14 60,22 62,28! 88,28! 88,50! 94,52 102,46 112,50 116,61 112,72 102,76 94,70 88,72! 88,100! 62,100! 60,94 66,87 62,78 50,74 38,78 34,87 40,94 38,100! 14,100!', 0.36);
  return fit([...lit(FUR, piece, blob('19,34! 40,34! 40,38! 24,39! 23,58! 19,58!', 0.1)),
    ...dots(51, 48, 15, 5.6), brows(51, 36, 15, 5, -2), smile(51, 58, 9, 0.5), ...[...lit(ACCENT, blob('54,62.4! 62,60! 64,67 60,71 55,69'), undefined, [2, 2])].map((p) => (p.line ? { ...p, line: 4.4 } : p)), cheeks(51, 60, 25, 4.4),
    ...limb(FUR, '12,58 -8,60 -14,42', 7), ...mitt(FUR, -15, 35, 0.92, -10, true),
  ]);
};

/** Ninety minutes, and it would play on. */
export const football = (): Drawing => {
  const b = oval(50, 48, 42);
  const five = (x: number, y: number, r: number, a: number) => polygon(times(5, (i) => polar(x, y, r, a + i * 72)) as Point[]);
  return fit([
    ...limb(FUR, '38,84 34,96 22,104', 7), ...shoe(18, 108, true), ...limb(FUR, '64,84 82,94 96,84', 7), ...put(shoe(0, 0), 101, 82, 1, -34),
    ...limb(FUR, '10,58 -8,66 -4,82', 7), ...mitt(WHITE, -3, 88, 0.86, 170), ...limb(FUR, '88,40 104,30 100,12', 7), ...mitt(WHITE, 99, 5, 0.86, 0),
    ...ball(WHITE, 50, 48, 42), { ...fill(FUR, five(50, 98, 20, -90), five(4, 62, 16, -20), five(96, 62, 16, 200), five(18, 6, 16, 50), five(82, 6, 16, 130)), inside: b }, { ...stroke(FUR, 2.6, bar(18, 66, 36, 86), bar(82, 66, 64, 86)), inside: b, fine: true },
    { ...fill(ACCENT, blob('0,18! 50,10 100,18! 100,32! 50,23 0,32!', 0.3)), inside: b }, { ...stroke(LINE, 2.4, curve('0,18 50,10 100,18'), curve('0,32 50,23 100,32')), inside: b },
    ...eyes(50, 44, 7.4, 13), brows(50, 32.6, 13, 5, 1.2), ...laugh(50, 58, 13), stroke(LINE, 2, oval(50, 48, 42)),
  ]);
};
