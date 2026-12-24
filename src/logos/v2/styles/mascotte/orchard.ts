/** Characters: fruit and vegetables, each with a temper of its own. */
import { blob, curve, fill, fine, oval, place, polar, polygon, shade, stroke, times, type Drawing, type Point } from '../../pen';
import { ball, boot, brows, cheeks, dots, fit, foot, lashes, lidded, lit, mitt, smile, startled } from './faces';
import { ACCENT, eyes, FUR, glare, laugh, limb, LINE, put, shoe, shut, smirk, solid, sym, WHITE } from './kit';

const SEED = blob('0,-2.4 1.5,0.6 0,2 -1.5,0.6');

/** Laughs with the eyes shut, and lifts a slice as one lifts a glass. */
export const citrus = (): Drawing => fit([
  ...foot(FUR, 36, 95), ...foot(FUR, 60, 95),
  ...limb(FUR, '80,56 96,52 100,34', 7),
  ...ball(FUR, 48, 54, 38, 36),
  fine(shade(-0.24, fill(FUR, ...[[20, 66], [26, 74], [34, 82], [44, 85], [16, 57], [66, 27], [74, 35], [58, 23]].map(([x, y]) => oval(x!, y!, 1.3))))),
  stroke(LINE, 5, curve('48,21 47,13 42,8')), ...lit(ACCENT, blob('48,17! 56,4 70,-1 86,4! 80,16 66,22')), stroke(LINE, 1.7, curve('54,15 66,10 78,7')),
  shut(34, 47, 7), shut(62, 47, 7), ...laugh(48, 56, 14, FUR), cheeks(48, 57, 25, 4.4, FUR, 0.35),
  ...limb(FUR, '14,64 18,80 32,81', 7), ...mitt(FUR, 34, 80, 0.9, 10),
  ...put([...solid(FUR, blob('-24,0! 24,0! 20,16 0,24 -20,16')), fill(WHITE, blob('-20.6,1.6! 20.6,1.6! 17,14.4 0,20.6 -17,14.4')),
    ...times(4, (i) => fill(FUR, polygon([polar(0, 2.6, 3, 22.5 + i * 45), polar(0, 2.6, 16, 6 + i * 45), polar(0, 2.6, 17, 22.5 + i * 45), polar(0, 2.6, 16, 39 + i * 45)] as Point[])))], 104, 12, 0.92, -18),
  ...mitt(FUR, 101, 33, 0.9, -10, true),
]);

/** Twins on one stalk: one laughs, the other knows why. */
export const cherries = (): Drawing => fit([
  stroke(LINE, 8.4, curve('27,50 34,26 60,4'), curve('76,46 74,24 60,4')), stroke(ACCENT, 3.2, curve('27,50 34,26 60,4'), curve('76,46 74,24 60,4')),
  ...lit(ACCENT, blob('58,6! 70,-8 88,-8 104,2! 94,14 74,16'), blob('66,3 78,-4 92,-2 78,3'), [4, 5]), stroke(LINE, 1.7, curve('64,5 78,3 94,2')),
  ...ball(FUR, 78, 66, 24, 23), ...ball(FUR, 27, 72, 27, 26),
  stroke(LINE, 2.6, curve('18,49.6 27,53 36,49.6'), curve('69,45.6 76,48.6 84,45.4')),
  ...eyes(28, 68, 6, 9), ...laugh(28, 79, 9.6, FUR), cheeks(28, 79, 18, 3.4, FUR, 0.4),
  ...dots(71, 62, 0, 4.2).slice(0, 2), shut(87, 63, 5), smirk(78, 73, 7), cheeks(79, 71, 15, 3, FUR, 0.4), stroke(LINE, 2.4, curve('66,54 70,52 75,53.6')),
]);

/** Pops out of the ground. */
export const carrot = (): Drawing => fit([
  ...lit(ACCENT, blob('46,24! 30,14 24,-2 28,-14! 42,-6 49,10'), undefined, [4, 3]), ...lit(ACCENT, blob('54,24! 70,14 78,-2 74,-16! 60,-8 52,10'), undefined, [4, 3]), ...lit(ACCENT, blob('50,26! 40,8 42,-14 50,-26! 58,-14 60,8'), undefined, [4, 3]),
  stroke(LINE, 1.7, 'M50 -12L50 14', curve('33,-4 38,8 45,16'), curve('69,-5 63,8 56,16')),
  ...limb(FUR, '30,52 14,46 8,28', 7), ...mitt(FUR, 7, 22, 1, -14, true), ...limb(FUR, '70,52 86,46 92,28', 7), ...mitt(FUR, 93, 22, 1, 14),
  ...lit(FUR, sym('50,18 64,20 74,30 75,46 70,68 62,96! 50,98'), blob('30,44 30,34 36,26 44,23 39,31 35,40 34,50')),
  fine(shade(-0.32, stroke(FUR, 2.4, curve('70,40 65,41 60,40'), curve('29.6,60 34,62 38,61'), curve('68,66 63,67 59,66')))),
  ...startled(40, 42, 7.4), ...startled(60, 42, 7.4), ...laugh(50, 56, 10, FUR), brows(50, 30, 10, 4.4, -1.4),
  // The hole it came from.
  stroke(LINE, 6.8, blob('6,98 14,88 26,84 36,88 50,85 64,88 76,84 88,89 95,98! 80,103 20,103')), shade(0.26, fill(LINE, blob('6,98 14,88 26,84 36,88 50,85 64,88 76,84 88,89 95,98! 80,103 20,103'))),
  shade(0.42, fill(LINE, oval(22, 92, 4, 2.4), oval(44, 94, 3, 2), oval(70, 91, 4.4, 2.6), oval(58, 98, 2.6, 1.6))),
  fine(shade(0.26, fill(LINE, oval(6, 82, 2.6), oval(96, 80, 2.2), oval(100, 88, 1.8)))),
]);

const CALYX = blob('50,20! 38,10 24,10! 28,20 16,26! 28,31 30,42! 41,33 50,42! 59,33 70,42! 72,31 84,26! 72,20 76,10! 62,10', 0.3);
/** Overcome by a compliment. */
export const strawberry = (): Drawing => fit([
  ...limb(FUR, '40,86 38,96 37,102', 6), ...limb(FUR, '60,86 60,96 58,102', 6), ...lit(ACCENT, blob('26,106! 28,99 36,98 42,101 42,106!')), ...lit(ACCENT, blob('53,106! 54,100 62,98 70,102 71,106!')),
  ...lit(FUR, sym('50,22 68,20 84,28 90,44 84,64 70,82 50,95'), blob('17,46 18,36 24,29 28,30 23,38 22,50')),
  fine(shade(-0.06, fill(WHITE, ...[[24, 57], [33, 70], [42, 82], [58, 83], [68, 72], [77, 58], [50, 73], [50, 90]].map(([x, y]) => place(SEED, x!, y!, 1.1))))),
  ...lit(ACCENT, CALYX, undefined, [3, 4]), stroke(LINE, 9, curve('50,18 51,8 57,2')), stroke(ACCENT, 3.8, curve('50,18 51,8 57,2')),
  ...dots(50, 52, 14, 5), lashes(36, 52, 5, -1), lashes(64, 52, 5, 1), smile(50, 59, 5, 0.7), cheeks(50, 61, 22, 5, WHITE, -0.06),
  // Hands on the cheeks.
  ...limb(FUR, '12,58 6,72 18,74', 6.4), ...mitt(FUR, 20, 69, 0.86, 16, true), ...limb(FUR, '88,58 94,72 82,74', 6.4), ...mitt(FUR, 80, 69, 0.86, -16),
]);

const blade = (x: number, y: number, long: number, turn: number, wide = 6.4) => place(blob(`0,0! ${-wide},${-long * 0.42} 0,${-long}! ${wide},${-long * 0.42}`), x, y, 1, turn);
/** Arms folded: nothing impresses it. */
export const pineapple = (): Drawing => {
  const skin = oval(50, 66, 29, 34);
  return fit([
    ...boot(ACCENT, 37, 110, 0.9, true), ...boot(ACCENT, 63, 110, 0.9),
    ...([[42, 40, 34, -62], [58, 40, 34, 62], [43, 38, 42, -38], [57, 38, 42, 38], [46, 38, 48, -18], [54, 38, 48, 18]] as const).flatMap(([x, y, l, t]) => lit(ACCENT, blade(x, y, l, t), undefined, [3, 2])), ...lit(ACCENT, blade(50, 40, 54, 0, 7.4), undefined, [3, 2]),
    ...lit(FUR, skin, blob('24,64 26,48 34,38 40,37 32,48 29,64')),
    { ...fine(shade(-0.26, stroke(FUR, 2, ...times(7, (i) => `M${-6 + i * 14} 104L${54 + i * 14} 30`), ...times(7, (i) => `M${106 - i * 14} 104L${46 - i * 14} 30`)))), inside: skin },
    ...lidded(39, 57, 7), ...lidded(61, 57, 7, FUR, -0.3), smirk(51, 69, 8), brows(50, 45.6, 11, 5, 1.4),
    ...limb(FUR, '22,70 20,84 38,86 60,80', 7.6), ...limb(FUR, '78,70 80,85 62,87 42,82', 7.6), ...mitt(FUR, 38, 80, 0.72, -70, true),
  ]);
};

/** Holds its breath, and is about to burst. */
export const tomato = (): Drawing => fit([
  ...foot(FUR, 34, 93, 10), ...foot(FUR, 66, 93, 10), ...limb(FUR, '10,52 -4,58 0,72 14,70', 7.4), ...limb(FUR, '90,52 104,58 100,72 86,70', 7.4),
  ...lit(FUR, sym('50,24 66,18 86,26 98,46 95,66 80,84 62,89 50,87'), blob('8,50 11,36 20,27 28,25 20,35 15,50')),
  ...lit(ACCENT, blob('50,22! 42,12 28,14! 32,22 20,30! 36,30 42,40! 50,31 58,40! 64,30 80,30! 68,22 72,14! 58,12', 0.3), undefined, [3, 4]), stroke(LINE, 10, curve('50,22 48,10 54,2')), stroke(ACCENT, 4.6, curve('50,22 48,10 54,2')),
  ...glare(33, 49, 1.04), shade(0.3, fill(FUR, oval(19, 66, 8.4, 7), oval(81, 66, 8.4, 7))), stroke(LINE, 2.4, curve('27,58 30,65 27,73'), curve('73,58 70,65 73,73')),
  stroke(LINE, 3.4, curve('39,70 44,66 47,70 50,66 53,70 56,66 61,70')),
  fine(stroke(WHITE, 3, 'M6 12L0 4', 'M16 6L14 -4', 'M94 12L100 4', 'M84 6L86 -4')),
]);

/** Cannot sleep, and cannot think why. The crease of the bean is its grin. */
export const coffeeBean = (): Drawing => {
  const bean = place(blob('-46,2 -42,-20 -22,-32 6,-34 32,-28 46,-10 45,12 28,28 2,33 -26,29 -42,18'), 50, 48, 1, -9);
  return fit([
    ...limb(LINE, '34,74 24,84 12,84', 5.4), ...limb(LINE, '62,74 70,84 66,95', 5.4), ...put(shoe(0, 0, true), 10, 84, 1, 62), ...shoe(68, 98),
    ...limb(LINE, '10,42 -4,30 -2,16', 5.4), ...limb(LINE, '90,36 104,22 102,8', 5.4), ...mitt(WHITE, -2, 10, 0.92, -12, true), ...mitt(WHITE, 102, 2, 0.92, 12),
    ...lit(FUR, bean, blob('10,44 14,30 28,21 40,18 28,27 18,40')),
    { ...fill(LINE, blob('0,60! 16,57 30,64 46,63 62,55 78,57 100,44! 100,49 80,66 62,66 46,76 28,75 14,63 0,65')), inside: bean },
    { ...fill(WHITE, blob('22,64.6! 30,68 46,66.4 62,59 74,60! 62,63.4 46,72 30,71.4')), inside: bean },
    { ...stroke(LINE, 1.4, 'M30 63L30 73', 'M38 63L38 74', 'M46 62L46 74', 'M54 58L54 70', 'M62 55L62 66'), inside: bean },
    ...startled(36, 41, 10.6), ...startled(60, 38, 11.6), brows(47, 24, 12, 5, -2),
    fine(stroke(ACCENT, 3, 'M46 6L44 -4', 'M58 5L60 -5', 'M34 9L28 1')),
  ]);
};

/** A forest elder, more beard than stalk. */
export const mushroom = (): Drawing => fit([
  ...boot(LINE, 38, 104, 0.9, true), ...boot(LINE, 60, 104, 0.9),
  stroke(LINE, 10, 'M91 98L88 42'), stroke(ACCENT, 4, 'M91 98L88 42'), ...limb(WHITE, '68,72 80,76 88,68', 6), ...mitt(WHITE, 89, 63, 0.8, 4),
  ...lit(WHITE, sym('50,40 68,40 72,60 76,80 68,94 50,96'), undefined, [7, 3], -0.1),
  ...lit(WHITE, blob('26,60! 40,64 50,60 60,64 74,60! 78,74 70,80! 68,90 60,88! 54,102 50,106! 44,100 40,88! 32,90 30,80! 22,74', 0.32), undefined, [5, 3], 0.2),
  ...ball(WHITE, 50, 59, 6.6, 5, -0.12), smile(50, 71, 5, 0.6, 2.4), ...dots(50, 51.4, 13, 3.6), stroke(WHITE, 5, curve('30,46 37,43 44,46'), curve('56,46 63,43 70,46')),
  ...lit(FUR, blob('2,40 6,22 22,6 46,-2 72,2 92,18 99,38! 84,46 66,41 50,40 34,41 16,46'), blob('12,30 18,18 32,8 40,8 28,17 20,32'), [8, 6]),
  fine(shade(-0.26, stroke(FUR, 2.2, curve('22,38 34,34 46,34'), curve('60,34 72,34 84,37')))),
  ...limb(WHITE, '26,70 14,78 20,88', 6), ...mitt(WHITE, 22, 91, 0.78, 100),
]);
