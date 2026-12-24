/** Characters: hand tools and what is used in the workshop. */
import { blob, curve, fill, fine, oval, place, polar, polygon, shade, stroke, times, type Drawing, type Part, type Point } from '../../pen';
import { ball, bar, boot, brows, cheeks, dim, dots, fit, foot, lidded, lit, mitt, moustache, ooh, smile, startled, teeth } from './faces';
import { ACCENT, eye, eyes, fist, FUR, glare, laugh, limb, LINE, put, shoe, shut, solid, WHITE } from './kit';

const rect = (x: number, y: number, w: number, h: number, r = 3) => blob(`${x},${y + r} ${x + r},${y} ${x + w - r},${y} ${x + w},${y + r} ${x + w},${y + h - r} ${x + w - r},${y + h} ${x + r},${y + h} ${x},${y + h - r}`, 0.26);

/** The handles are its spectacles, the blades its long legs. */
export const scissors = (): Drawing => {
  const leg = (m: boolean) => put([...boot(ACCENT, 74, 122, 1.05), ...lit(FUR, blob('34,40! 46,34! 60,54 82,108! 70,108! 48,68', 0.2), undefined, [4, 0])], m ? 100 : 0, 0, 1, 0, m);
  const ring = (x: number): Part[] => [fill(WHITE, oval(x, 22, 15)), stroke(LINE, 16, oval(x, 22, 18, 19)), stroke(ACCENT, 9.2, oval(x, 22, 18, 19)), { ...fine(shade(0.4, stroke(ACCENT, 2.4, curve(`${x - 18},18 ${x - 13},9 ${x - 5},4`)))) }, fill(LINE, oval(x + (x < 50 ? 4 : -4), 24, 6.4, 7.4)), fill(WHITE, oval(x + (x < 50 ? 6 : -2), 20.6, 2.2))];
  return fit([...leg(true), ...leg(false), ...ring(27), ...ring(73), ...ball(ACCENT, 50, 50, 5.4), smile(50, 58.6, 4.6, 0.7, 2.4)]);
};

/** Takes a hammering every day and has never complained. */
export const anvil = (): Drawing => fit([
  ...limb(FUR, '84,44 104,42 108,22', 9), ...put([...lit(ACCENT, rect(-3.4, -26, 6.8, 54, 2.4)), ...lit(FUR, rect(-17, -40, 34, 17, 4), undefined, [4, 4], 0.14)], 108, 4, 1, 14), ...fist(108, 14, 1, 0, true),
  ...limb(FUR, '18,48 2,56 8,72', 9), ...fist(10, 74, 0.94, -20),
  ...lit(FUR, blob('-12,22! 10,20 22,18! 88,18! 90,46! 74,54 70,64 72,74! 88,84! 88,96! 14,96! 14,84! 30,74! 32,64 28,54 14,46 -2,36', 0.26), blob('26,24! 50,23 80,23 80,27 50,28 26,29!'), [7, 5]),
  ...glare(39, 38, 0.86).map((p) => ({ ...p, d: place(p.d, 3, 0), ...(p.inside ? { inside: place(p.inside, 3, 0) } : {}) })), ...teeth(53, 59, 11, 8, 2, 5),
  stroke(LINE, 2, curve('30,86 50,87 72,86')),
]);

const HOLE = blob('86,38 97,32 103,42 106,56 104,66 92,62 84,54');
/** Bites whatever it is given. */
export const saw = (): Drawing => {
  const edge = times(9, (i) => `${76 - i * 10.4},${62 - i * 0.7}! ${70.8 - i * 10.4},${74 - i * 1.4}!`).join(' ');
  return fit([
    ...lit(WHITE, blob('-8,82! 66,82! 66,102! -8,102!', 0.1), undefined, [0, 6], -0.12), stroke(LINE, 1.8, curve('2,92 20,88 40,94 58,90')), 
    fill(LINE, blob('-10,58! 74,58! 72,84! -10,84!', 0.1)),
    ...lit(FUR, blob(`76,26! 78,40 76,62! ${edge} -18,56! -16,40! 20,32 50,28`, 0.12), undefined, [0, 6]),
    ...lit(ACCENT, blob('70,24! 84,18 98,8 114,12! 112,24 118,40 118,58 128,74! 116,84 102,78 88,74 70,72!', 0.34), blob('77,29 88,24 98,16 100,20 90,28 78,34')), stroke(LINE, 3.4, HOLE), shade(-0.55, fill(ACCENT, HOLE)),
    ...eyes(38, 43, 7.4, 11), stroke(LINE, 3, curve('19,33 26,28.6 34,33'), curve('43,31 50,27 57,31')), cheeks(38, 55, 24, 3.4, ACCENT),
    fine(shade(-0.12, fill(WHITE, oval(-16, 76, 2.4), oval(74, 88, 2.6), oval(80, 98, 2), oval(-18, 92, 1.8), oval(82, 90, 1.6)))),
  ]);
};

/** A tenor: the hole is his highest note. */
export const nut = (): Drawing => {
  const six = (r: number, y = 48) => polygon(times(6, (i) => polar(50, y, r, i * 60)) as Point[]);
  return fit([
    ...limb(ACCENT, '38,84 36,96', 6), ...limb(ACCENT, '62,84 64,96', 6), ...foot(LINE, 34, 101, 9, 4), ...foot(LINE, 66, 101, 9, 4),
    ...limb(ACCENT, '90,52 108,46 112,26', 6), ...mitt(WHITE, 113, 20, 0.9, 16),
    ...lit(FUR, six(47), polygon([[8, 46], [28, 12], [48, 12], [44, 18], [31, 18], [14, 47]]), [6, 6]), { ...stroke(FUR, 2.4, six(41)), shade: -0.24, fine: true },
    ...eyes(50, 30, 6.6, 12), brows(50, 18, 13, 5, -2),
    shade(0.24, fill(FUR, oval(50, 60, 21))), stroke(LINE, 2, oval(50, 60, 21)), fine({ ...stroke(LINE, 1.6, oval(50, 60, 18.4)) }), ...ooh(50, 60, 15.6, 15.6, ACCENT),
    ...limb(ACCENT, '12,56 6,76 26,84', 6), ...mitt(WHITE, 28, 80, 0.86, 30, true),
    stroke(LINE, 7, bar(-4, 14, -4, 32), curve('-4,14 4,16 6,22')), stroke(ACCENT, 2.6, bar(-4, 14, -4, 32), curve('-4,14 4,16 6,22')), ...lit(ACCENT, oval(-8, 33, 5, 4)),
  ]);
};

/** Goes up, comes down, and enjoys both. */
export const piston = (): Drawing => fit([
  ...limb(ACCENT, '22,44 4,36 0,14', 7), ...mitt(WHITE, -1, 6, 0.92, -8, true), ...limb(ACCENT, '78,44 96,36 100,14', 7), ...mitt(WHITE, 101, 6, 0.92, 8),
  ...lit(FUR, blob('42,62! 58,62! 60,90! 40,90!', 0.1), undefined, [5, 0], -0.14), ...lit(ACCENT, oval(50, 100, 15)), stroke(LINE, 2.4, oval(50, 100, 7.4)), shade(-0.5, fill(ACCENT, oval(50, 100, 7))),
  ...lit(FUR, blob('20,6 30,1 50,-1 70,1 80,6! 80,68! 66,73 50,70 34,73 20,68!', 0.3), blob('26,30 31,30 31,60 26,60'), [9, 0]),
  ...[11, 19].flatMap((y) => [stroke(LINE, 5, curve(`20,${y} 34,${y + 3} 50,${y + 4} 66,${y + 3} 80,${y}`)), shade(0.3, stroke(FUR, 1.4, curve(`20,${y} 34,${y + 3} 50,${y + 4} 66,${y + 3} 80,${y}`)))]),
  ...startled(39, 39, 8), ...startled(61, 39, 8), ...laugh(50, 52, 11), 
  fine(stroke(WHITE, 3, bar(26, 84, 26, 98), bar(14, 90, 14, 104), bar(74, 84, 74, 98), bar(86, 90, 86, 104))),
]);

/** Runs even when it could roll. */
export const wheel = (): Drawing => fit([
  ...limb(ACCENT, '36,84 22,94 6,92', 7), ...put(shoe(0, 0, true), 3, 92, 1.15, 70), ...limb(ACCENT, '64,86 74,98 70,108', 7), ...put(shoe(0, 0), 73, 112, 1.15),
  stroke(LINE, 7, times(20, (i) => { const [x, y] = polar(50, 46, 43, i * 18); const [u, v] = polar(50, 46, 47, i * 18 + 5); return bar(x, y, u, v); }).join('')),
  fill(LINE, oval(50, 46, 45)), shade(0.2, fill(LINE, oval(50, 46, 41))), { ...shade(0.1, fill(LINE, 'M-20 -20L120 -20L120 120L-20 120Z' + oval(43, 41, 41))), evenOdd: true, inside: oval(50, 46, 41) }, fine(shade(0.45, stroke(LINE, 3, curve('15,38 20,24 32,14')))),
  ...ball(FUR, 50, 46, 28), ...eye(41, 41, 6.6, 0.1), shut(62, 41, 6.4), ...laugh(51, 52, 10), brows(51, 28, 11, 4.4, -1),
  ...limb(ACCENT, '16,58 2,66 6,80', 7), ...fist(8, 83, 0.86), ...limb(ACCENT, '88,58 104,54 104,38', 7), ...fist(104, 33, 0.86, 0, true),
  fine(stroke(WHITE, 3, bar(-10, 30, -24, 30), bar(-8, 44, -28, 44), bar(-10, 58, -20, 58))),
]);

/** Keeps its eyes on the road and both hands at the wheel. */
export const steeringWheel = (): Drawing => fit([
  ...lit(ACCENT, blob('16,44! 50,34 84,44! 86,58! 60,66 58,90! 42,90! 40,66 14,58!', 0.24), undefined, [3, 5], -0.12),
  stroke(LINE, 19, oval(50, 50, 43)), stroke(FUR, 12.2, oval(50, 50, 43)), { ...shade(-0.2, stroke(FUR, 5, curve('90,40 92,60 80,81 60,92 36,91'))) }, fine(shade(0.4, stroke(FUR, 3, curve('8,44 14,26 28,13')))),
  fine(stroke(LINE, 1.8, ...times(8, (i) => { const a = 60 + i * 9; return bar(...polar(50, 50, 38, a), ...polar(50, 50, 48, a)); }))),
  ...ball(ACCENT, 50, 53, 23, 21), ...eyes(50, 47, 6, 9), brows(50, 36, 9, 4.4, 1.6), ...teeth(50, 59, 9, 6, 1.6, 4),
  ...fist(11, 32, 1.24, 24), ...fist(89, 32, 1.24, -24, true),
]);

/** Its nose tells how fast it is going. */
export const gauge = (): Drawing => fit([
  ...lit(FUR, rect(36, 84, 28, 18, 4), undefined, [6, 0], -0.1), ...ball(FUR, 50, 48, 46), fill(LINE, oval(50, 48, 38)), fill(WHITE, oval(50, 48, 35.6)),
  stroke(ACCENT, 6, curve([-44, -20, 4, 24].map((a) => polar(50, 48, 30, a).join(',')).join(' '))),
  stroke(LINE, 2.8, ...times(9, (i) => { const a = -204 + i * 28.5; return bar(...polar(50, 48, 27, a), ...polar(50, 48, 33, a)); })),
  ...eyes(50, 44, 6, 14), stroke(LINE, 2.6, curve('30,34 35,31 40,33'), curve('61,33 66,30 70,33')), ...laugh(50, 61, 11),
  stroke(LINE, 9, bar(50, 53, 58, 21)), stroke(ACCENT, 4, bar(50, 53, 58, 21)), ...ball(ACCENT, 50, 53, 5),
  fine(stroke(WHITE, 3, bar(98, 14, 106, 6), bar(104, 28, 114, 24), bar(86, 2, 90, -8))),
]);

/** Turns on its toe like a dancer. */
export const screwdriver = (): Drawing => fit([
  ...lit(WHITE, blob('46,60! 54,60! 54,98! 57,102 57,112! 43,112! 43,102 46,98!', 0.2), undefined, [4, 0], -0.1),
  stroke(LINE, 8, curve('24,102 30,112 50,117 72,111 80,100')), stroke(ACCENT, 3, curve('24,102 30,112 50,117 72,111 80,100')),
  ...limb(ACCENT, '68,36 88,28 78,2', 6), ...mitt(ACCENT, 76, -5, 0.8, -24), ...limb(ACCENT, '32,40 12,48 2,38', 6), ...mitt(ACCENT, -4, 34, 0.8, -60, true),
  ...lit(FUR, blob('36,-14 50,-20 64,-14 69,2 68,26 66,44 60,54 58,62! 42,62! 40,54 34,44 32,26 31,2', 0.34), blob('37,4 39,-6 45,-11 48,-10 43,-2 41,10'), [8, 2]),
  fine(shade(-0.26, stroke(FUR, 2.6, curve('40,-12 39,-4 39,4'), curve('50,-15 50,-6 50,2'), curve('60,-12 61,-4 61,4'), curve('44,44 45,52 45,58'), curve('56,44 55,52 55,58')))),
  shut(41, 17, 5.4), shut(59, 17, 5.4), smile(50, 28, 6, 0.6), cheeks(50, 26, 14, 3.4), 
]);

/** Up to its ears in paint. */
export const paintRoller = (): Drawing => fit([
  stroke(LINE, 11, curve('94,22 110,22 110,44 84,52 54,52 50,66', 0.2)), stroke(WHITE, 4.6, curve('94,22 110,22 110,44 84,52 54,52 50,66', 0.2)),
  ...lit(ACCENT, blob('43,64! 57,64! 60,78 58,98 54,106 46,106 42,98 40,78', 0.3), undefined, [5, 2]),
  ...lit(WHITE, oval(92, 22, 6, 20), undefined, [3, 0], -0.2),
  ...lit(FUR, blob('6,2 14,0 84,0 92,4 95,22 92,40 86,44 76,43 74,54 70,60 65,54 64,44 46,44 44,62 39,70 33,62 32,44 14,44 6,42 2,22', 0.3), blob('10,10 14,6 40,6 40,9 18,11 11,18'), [2, 7]),
  ...dots(46, 17, 13, 5), brows(46, 7, 13, 4.4, -1.4), ...laugh(46, 27, 10), cheeks(46, 28, 22, 4),
]);

/** Works at night and signs everything. */
export const brush = (): Drawing => fit([
  ...limb(ACCENT, '62,64 82,62 88,42', 6), ...put([...lit(WHITE, blob('-20,0 -14,-12 2,-15 16,-9 18,2 10,6 8,12 -4,14 -16,10'), undefined, [3, 3], -0.06), fill(FUR, oval(-9, -3, 3.6, 3)), shade(-0.4, fill(FUR, oval(1, -8, 3.6, 3))), shade(0.4, fill(FUR, oval(10, -4, 3.4, 3))), fill(LINE, oval(0, 5, 3.6, 2.6))], 92, 34, 1.1, -14), ...mitt(ACCENT, 88, 44, 0.72, 0),
  ...limb(ACCENT, '38,64 18,68 16,84', 6), ...mitt(ACCENT, 17, 89, 0.72, 160),
  ...lit(ACCENT, blob('32,44! 68,44! 70,58 66,76 58,96 54,114 50,118 46,114 42,96 34,76 30,58', 0.34), blob('37,50 41,50 42,66 45,78 38,66'), [7, 2]),
  ...lit(WHITE, blob('30,28! 70,28! 69,46! 31,46!', 0.1), undefined, [8, 0], -0.2), stroke(LINE, 2, bar(31, 34, 69, 34), bar(31, 40, 69, 40)),
  ...lit(WHITE, blob('30,28! 26,10 34,-8 52,-26 66,-28! 62,-14 74,-4 76,12 70,28!', 0.34), undefined, [6, 0], -0.04),
  ...lit(FUR, blob('27,12! 26,2 34,-10 52,-26 68,-30! 63,-15 74,-4 76,10! 68,4 62,12 54,4 46,12 38,5', 0.34), blob('34,-2 42,-12 52,-20 48,-10 40,0'), [6, 2]),
  ...lidded(42, 56, 5.6, ACCENT), ...lidded(58, 56, 5.6, ACCENT, -0.3), ...moustache(50, 69, 15),
]);

/** Has a cold. */
export const tap = (): Drawing => fit([
  ...lit(FUR, blob('-14,40! -4,40! -4,80! -14,80!', 0.1), undefined, [3, 0], -0.1),
  ...lit(FUR, rect(26, 12, 14, 20, 3), undefined, [4, 0]), ...lit(ACCENT, blob('6,0 16,-3 33,1 50,-3 60,0 64,8 58,15 46,13 33,14 20,13 8,15 2,8'), blob('10,3 18,1 28,4 16,6'), [2, 5]),
  ...lit(FUR, blob('-6,46! 10,40 14,28 34,24 54,28 60,40 80,38 100,46 108,64 108,82! 88,82! 86,70 78,64 62,66 52,76 34,80 16,76 8,70 -6,74!', 0.34), blob('18,44 21,34 30,30 38,30 28,36 23,48'), [5, 6]),
  ...lit(FUR, blob('84,80! 112,80! 112,88! 84,88!', 0.1), undefined, [5, 0], 0.12),
  ...lidded(26, 46, 7.4, FUR, 0.2), ...lidded(46, 45, 7.4, FUR, 0), stroke(LINE, 2.8, curve('16,35 22,31 30,30'), curve('43,29 51,30 57,34')), stroke(LINE, 2.8, curve('24,65 32,61 41,65')), cheeks(68, 52, 0, 6),
  ...lit(WHITE, blob('98,92! 104,102 106,110 98,116 90,110 92,102'), blob('94,106 96,102 97,110 95,111'), [3, 3], -0.05),
]);

const brick = (x: number, y: number, face: Part[]): Part[] => [...lit(FUR, blob(`${x},${y}! ${x + 58},${y}! ${x + 58},${y + 36}! ${x},${y + 36}!`, 0.06), blob(`${x + 5},${y + 5}! ${x + 28},${y + 4.4}! ${x + 28},${y + 8}! ${x + 8},${y + 9}! ${x + 8},${y + 18}! ${x + 5},${y + 18}!`, 0.1), [6, 6]), fine(shade(-0.26, fill(FUR, oval(x + 50, y + 8, 1.6), oval(x + 7, y + 29, 1.8), oval(x + 53, y + 24, 1.3), oval(x + 12, y + 32, 1.2)))), ...put(face, x + 29, y + 17)];
/** Three brothers: the one on top has slept well. */
export const bricks = (): Drawing => fit([
  shade(-0.1, fill(WHITE, blob('-12,54! 114,54! 114,62! -12,62!', 0.1), blob('48,58! 54,58! 54,98! 48,98!', 0.1))),
  ...brick(-10, 62, [...dots(0, -3, 11, 3.8).slice(0, 0), ...lidded(-10, -3, 5.6), ...lidded(10, -3, 5.6, FUR, -0.3), stroke(LINE, 2.6, curve('-7,11 0,8 7,11')), brows(0, -11, 10, 4, 1.6)]),
  ...brick(54, 62, [...eyes(0, -3, 5.4, 9), ...ooh(0, 9.6, 3.6, 4), brows(0, -13, 10, 4, -1.6)]),
  ...brick(22, 18, [shut(-11, -1, 5.4), shut(11, -1, 5.4), smile(0, 6, 7, 0.7), ...solid(WHITE, blob('-2.6,8.6! 3,8.6! 2.6,13.6! -2,13.6!', 0.1)).map((p) => (p.line ? { ...p, line: 3 } : p)), cheeks(0, 6, 17, 3.6)]),
]);

/** Sweeps with its eyes shut, by heart. */
export const broom = (): Drawing => fit(dim(put([
  ...lit(ACCENT, rect(46, -46, 8, 62, 3), undefined, [3, 0]),
  ...limb(ACCENT, '30,34 8,30 6,8', 6), ...mitt(ACCENT, 5, 1, 0.78, -8, true), ...limb(ACCENT, '70,34 90,42 100,28', 6), ...mitt(ACCENT, 103, 22, 0.78, 20),
  ...lit(FUR, blob('38,20! 62,20! 74,40 84,66 92,96! 84,90! 80,101! 70,92! 64,103! 55,93! 48,103! 40,93! 32,102! 26,91! 17,98! 14,90! 6,94! 16,64 26,40', 0.3), undefined, [8, 1]),
  fine(shade(-0.26, stroke(FUR, 2.2, curve('28,60 23,72 20,84'), curve('40,72 38,82 37,88'), curve('60,72 61,82 62,88'), curve('72,62 77,74 79,82'), curve('50,76 50,82 50,88')))),
  ...lit(ACCENT, blob('36,14! 64,14! 66,26! 34,26!', 0.1), undefined, [5, 2]), stroke(LINE, 2, bar(35, 20, 65, 20)),
  shut(39, 45, 6), shut(61, 45, 6), ...laugh(50, 54, 8, WHITE), cheeks(50, 55, 19, 3.8, ACCENT),
], 0, 0, 1, 12), 0).concat(fine(shade(-0.1, fill(WHITE, blob('-22,96 -18,88 -10,88 -6,94 -10,100 -18,101'), blob('-30,84 -26,79 -20,81 -21,87 -27,88')))) as Part));

/** One eye, but a very good one. */
export const needle = (): Drawing => fit([
  stroke(LINE, 10.4, curve('50,10 72,-8 92,6 84,28 66,34 74,52 96,52 104,70 92,88')), 
  ...lit(FUR, blob('50,-28 62,-22 66,-4 64,20 59,50 54,84 50,112! 46,84 41,50 36,20 34,-4 38,-22', 0.34), blob('40,26 43,26 47,64 48,84 44,56'), [6, 0]),
  fill(WHITE, blob('50,-20 58,-12 59,2 56,14 50,18 44,14 41,2 42,-12')), stroke(LINE, 3, blob('50,-20 58,-12 59,2 56,14 50,18 44,14 41,2 42,-12')), fill(LINE, oval(51, 1, 5, 7)), fill(WHITE, oval(53, -2, 1.8)), stroke(LINE, 3, curve('42,-24 50,-27 58,-24')),
  smile(50, 27, 6, 0.6, 2.8), stroke(LINE, 10.4, curve('36,42 28,48 40,53 54,50 63,44 58,39')), stroke(ACCENT, 4.6, curve('36,42 28,48 40,53 54,50 63,44 58,39')),
  stroke(LINE, 10.4, curve('60,44 74,52 96,52 104,70 92,88 76,86')), stroke(ACCENT, 4.6, curve('60,44 74,52 96,52 104,70 92,88 76,86')),
].filter((_, i) => i !== 0));

/** On guard! */
export const spool = (): Drawing => fit([
  ...limb(FUR, '78,54 96,58 104,44', 6), stroke(LINE, 9, bar(98, 46, 128, -14)), shade(-0.06, stroke(WHITE, 3.8, bar(98, 46, 128, -14))), ...mitt(FUR, 104, 38, 0.86, 10),
  ...limb(FUR, '22,56 4,60 14,74', 6), ...boot(ACCENT, 36, 112, 0.92, true), ...boot(ACCENT, 64, 112, 0.92),
  ...lit(ACCENT, blob('12,84 20,80 80,80 88,84 86,94 78,97 22,97 14,94', 0.3), undefined, [4, 4]),
  ...lit(FUR, blob('22,20! 78,20! 82,36 82,68 78,84! 22,84! 18,68 18,36', 0.24), undefined, [9, 0]), { ...shade(-0.2, stroke(FUR, 1.8, ...times(7, (i) => curve(`16,${27 + i * 9} 40,${31 + i * 9} 84,${24 + i * 9}`)))), inside: blob('22,20! 78,20! 82,36 82,68 78,84! 22,84! 18,68 18,36', 0.24), fine: true },
  ...lit(ACCENT, blob('12,10 20,6 80,6 88,10 86,20 78,23 22,23 14,20', 0.3), undefined, [4, 4]), ...lit(WHITE, blob('26,8 14,-4 14,-18 28,-24 26,-12 36,-14 34,-4 42,-2 38,8'), undefined, [3, 3], -0.05),
  ...eyes(51, 40, 6.6, 10), brows(51, 29, 11, 5, 2), stroke(LINE, 3, curve('51,55 42,53 34,56 30,52'), curve('51,55 60,53 68,56 72,52')), fill(LINE, blob('48,61! 54,61! 51,69!', 0.2)), smile(51, 58, 5, 0.4, 2),
]);

/** One of them is counting, the other is suffering. */
export const dumbbell = (): Drawing => {
  const plate = (x: number) => lit(FUR, blob(`${x - 24},22! ${x - 14},6! ${x + 14},6! ${x + 24},22! ${x + 24},66! ${x + 14},82! ${x - 14},82! ${x - 24},66!`, 0.08), blob(`${x - 19},24! ${x - 12},12! ${x + 4},11! ${x + 4},15! ${x - 9},16! ${x - 14},26! ${x - 14},40! ${x - 19},40!`, 0.1), [6, 5]);
  return fit([
    ...lit(ACCENT, rect(30, 34, 50, 20, 3), undefined, [0, 6]), stroke(LINE, 1.8, bar(50, 34, 50, 54), bar(56, 34, 56, 54), bar(62, 34, 62, 54)),
    ...plate(18), ...plate(94), stroke(LINE, 3, bar(8, 32, 16, 36), bar(16, 36, 8, 40), bar(28, 32, 20, 36), bar(20, 36, 28, 40)), ...teeth(18, 53, 11, 9, 1, 4), cheeks(18, 47, 15, 4),
    ...fine2([blob('40,4! 45,12 42,18 36,17 35,11')]), 
    ...eyes(94, 32, 6, 9), ...laugh(94, 46, 11), brows(94, 20, 10, 4.4, -1),
    ...foot(ACCENT, 8, 92, 8), ...foot(ACCENT, 28, 92, 8), ...foot(ACCENT, 84, 92, 8), ...foot(ACCENT, 104, 92, 8),
  ]);
};
const fine2 = (d: string[]): Part[] => [fine(stroke(LINE, 4, ...d)), fine(fill(WHITE, ...d))];
