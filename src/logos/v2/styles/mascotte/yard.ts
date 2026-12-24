/** Characters: what works outdoors, from the field to the building site. */
import { blob, curve, fill, fine, oval, place, polygon, shade, stroke, times, type Drawing, type Part } from '../../pen';
import { ball, bar, brows, cheeks, fit, lidded, lit, moustache } from './faces';
import { ACCENT, eye, FUR, laugh, LINE, put, WHITE } from './kit';

const quad = (...p: [number, number][]) => polygon(p);

/** Up since four, a straw between the teeth. */
export const tractor = (): Drawing => {
  const tyre = (x: number) => { const d = blob(`${x - 13},48 ${x - 9},40 ${x + 9},40 ${x + 13},48 ${x + 13},94 ${x + 9},102 ${x - 9},102 ${x - 13},94`, 0.3); return [stroke(LINE, 6.8, d), shade(0.18, fill(LINE, d)), { ...stroke(LINE, 4.4, ...times(6, (i) => curve(`${x - 15},${44 + i * 11} ${x},${50 + i * 11} ${x + 15},${44 + i * 11}`))), inside: d }] as Part[]; };
  return fit([
    ...lit(LINE, blob('76,-6! 84,-6! 84,40! 76,40!', 0.1)).map((p) => (p.line ? p : { ...p, shade: 0.3 })), fine(shade(-0.06, fill(WHITE, oval(86, -16, 6, 5), oval(94, -25, 4.4, 4)))),
    ...tyre(8), ...tyre(92),
    ...lit(FUR, blob('26,42! 28,4! 72,4! 74,42!', 0.08), undefined, [5, 2], -0.1), fill(WHITE, blob('33,38! 34.4,11! 65.6,11! 67,38!', 0.06)), stroke(LINE, 2, blob('33,38! 34.4,11! 65.6,11! 67,38!', 0.06)), { ...shade(-0.16, fill(WHITE, quad([54, 8], [63, 8], [50, 40], [41, 40]))), inside: blob('33,38! 34.4,11! 65.6,11! 67,38!', 0.06) },
    ...lit(ACCENT, blob('20,0 28,-4 72,-4 80,0 80,6 20,6', 0.24), undefined, [4, 3]),
    ...lit(FUR, blob('26,38 36,32 64,32 74,38 78,62 76,90! 24,90! 22,62', 0.3), blob('29,52 31,43 38,38 44,38 36,44 34,54'), [8, 3]),
    ...eye(36, 50, 7.6), ...eye(64, 50, 7.6, -0.4), brows(50, 38, 14, 5, -0.6),
    fill(LINE, blob('32,64! 68,64! 66,80 58,85 42,85 34,80', 0.3)), { ...fill(WHITE, blob('32,63! 68,63! 67,70! 33,70!', 0.1)), inside: blob('32,64! 68,64! 66,80 58,85 42,85 34,80', 0.3) }, stroke(LINE, 1.8, bar(41, 64, 41, 70), bar(50, 64, 50, 70), bar(59, 64, 59, 70)),
    stroke(LINE, 5.6, curve('60,76 76,82 88,78')), stroke(ACCENT, 2.2, curve('60,76 76,82 88,78')), ...lit(ACCENT, place(blob('0,0! 5,-5 14,-3! 9,4'), 86, 79, 1, -8)),
    ...lit(ACCENT, blob('24,90! 76,90! 74,99! 26,99!', 0.1), undefined, [0, 4]),
  ]);
};

/** Turns its arms to keep the flies off. */
export const windmill = (): Drawing => {
  const sail = (a: number): Part[] => put([stroke(LINE, 8, 'M0 0L0 -60'), stroke(ACCENT, 3, 'M0 0L0 -60'), ...lit(FUR, quad([2, -14], [17, -17], [17, -58], [2, -58]), undefined, [2, 2]), stroke(LINE, 1.8, bar(9.6, -15, 9.6, -58), bar(2, -28, 17, -29), bar(2, -39, 17, -40), bar(2, -49, 17, -50))], 50, 22, 1, a);
  return fit([
    ...lit(WHITE, blob('32,26! 68,26! 78,108! 22,108!', 0.08), undefined, [10, 0]), ...lit(ACCENT, blob('26,30! 32,8 50,-2 68,8 74,30!', 0.34), undefined, [6, 3]),
    ...sail(24), ...sail(114), ...sail(204), ...sail(294), ...ball(ACCENT, 50, 22, 6.4),
    ...lidded(41, 52, 6.4, WHITE), ...lidded(59, 52, 6.4, WHITE, -0.3), ...moustache(50, 68, 18, FUR), ...lit(ACCENT, blob('42,108! 42,92 46,86 54,86 58,92 58,108!', 0.34), undefined, [3, 0], -0.2), fine(fill(LINE, oval(54.6, 98, 1.4))),
  ]);
};

/** Has caught something, and is proud of it. */
export const crane = (): Drawing => {
  const boom = quad([34, 40], [104, -34], [111, -28], [48, 50]);
  return fit([
    stroke(LINE, 5, bar(106, -28, 106, 18)), stroke(LINE, 8, curve('106,18 113,24 109,32 101,31')), shade(-0.1, stroke(WHITE, 3, curve('106,18 113,24 109,32 101,31'))),
    ...lit(ACCENT, quad([88, 36], [122, 36], [122, 64], [88, 64]), undefined, [5, 5]), stroke(LINE, 2, bar(88, 45, 122, 45), bar(88, 55, 122, 55)),
    ...lit(FUR, boom, undefined, [2, 4]), { ...stroke(LINE, 2.2, ...times(6, (i) => { const [x, y] = [44 + i * 11, 40 - i * 11.6]; return `M${x - 8} ${y - 2}L${x + 10} ${y - 4}L${x + 3} ${y - 14}`; })), inside: boom },
    ...lit(LINE, blob('-6,82 2,76 72,76 80,82 80,94 72,101 2,101 -6,94', 0.3)).map((p) => (p.line ? p : { ...p, shade: 0.22 })), ...[8, 28, 48, 67].flatMap((x) => [stroke(LINE, 3, oval(x, 88.6, 6)), shade(-0.2, fill(WHITE, oval(x, 88.6, 5.4))), fill(LINE, oval(x, 88.6, 1.8))]),
    ...lit(FUR, blob('-4,76! -4,30 4,22 50,22 58,30 70,50! 78,54 78,76!', 0.2), blob('1,38 4,29 16,27 16,30 7,34 5,44'), [7, 6]),
    ...eye(20, 42, 8.4), ...eye(42, 42, 8.4, -0.2), stroke(LINE, 2.8, curve('12,29 19,26 27,28.6'), curve('36,28 43,25.6 50,29')), ...laugh(32, 57, 11), cheeks(32, 58, 21, 4),
    ...lit(ACCENT, blob('2,22! 6,8 18,2 34,2 46,8 50,22!', 0.34), undefined, [4, 4]), stroke(LINE, 2, curve('20,3 18,12 19,20'), curve('32,3 34,12 33,20')), ...lit(ACCENT, blob('-4,20! 58,20! 60,26 58,27 -4,27 -6,26', 0.2), undefined, [2, 3]),
  ]);
};

/** Strolls about on its own two pillars, since Roman times. */
export const arches = (): Drawing => fit([
  ...lit(FUR, blob('0,98! 0,14! 100,14! 100,98! 70,98! 70,70 62,56 50,51 38,56 30,70 30,98!', 0.32), undefined, [7, 5]),
  { ...stroke(LINE, 2, blob('30,98! 30,70 38,56 50,51 62,56 70,70 70,98!'), bar(0, 80, 30, 80), bar(70, 80, 100, 80), bar(0, 62, 29, 62), bar(71, 62, 100, 62), bar(15, 98, 15, 80), bar(86, 98, 86, 80), bar(8, 80, 8, 62), bar(92, 80, 92, 62), bar(38, 56, 30, 48), bar(62, 56, 70, 48), bar(0, 44, 14, 44), bar(86, 44, 100, 44)), inside: blob('0,98! 0,14! 100,14! 100,98!', 0.1) },
  ...lit(FUR, blob('-8,2! 108,2! 106,16! -6,16!', 0.06), undefined, [0, 5], 0.16), ...lit(FUR, blob('-6,98! 34,98! 34,110! -6,110!', 0.06), undefined, [4, 4], 0.16), ...lit(FUR, blob('66,98! 106,98! 106,110! 66,110!', 0.06), undefined, [4, 4], 0.16),
  ...eye(33, 34, 7.6), ...eye(67, 34, 7.6, -0.4), brows(50, 23, 17, 5, 0), ...lit(FUR, blob('43,36! 57,36! 59,54 50,56 41,54', 0.2), undefined, [3, 3], 0.16), cheeks(50, 45, 27, 4),
  ...[0, 1].flatMap((m) => put(([[9, -2, -62], [18, -3, -52], [28, -4, -42], [38, -4, -30]] as const).flatMap(([x, y, t]) => lit(ACCENT, place(blob('0,0! 4,-7 21,0! 8,5'), x, y, 1, t), undefined, [2, 2])), m * 100, 0, 1, 0, m === 1)), ...ball(ACCENT, 50, -8, 5),
]);
