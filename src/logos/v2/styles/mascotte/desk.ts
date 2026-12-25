/** Characters: paper, music and pictures. */
import { blob, curve, fill, fine, oval, polygon, shade, stroke, times, type Drawing, type Part } from '../../pen';
import { ball, bar, brows, cheeks, dots, fit, foot, lit, mitt, moustache, ooh, smile } from './faces';
import { ACCENT, eye, eyes, FUR, laugh, limb, LINE, put, shoe, shut, smirk, solid, WHITE } from './kit';

/** Marvels at its own colours: the hole for the thumb is its mouth. */
export const palette = (): Drawing => fit([
  ...put([...lit(ACCENT, blob('-3,-22! 3,-22! 3,40! -3,40!', 0.1), undefined, [2, 0], -0.2), ...lit(WHITE, blob('-5,-34! 5,-34! 4,-20! -4,-20!', 0.1), undefined, [3, 0], -0.2), ...lit(ACCENT, blob('-5,-33! -7,-44 2,-58! 7,-44 5,-33!'), undefined, [3, 0])], 92, 28, 1, 34),
  ...lit(FUR, blob('50,2 74,6 94,22 102,46 96,68 80,72 72,82 74,96 62,104 38,102 14,88 0,64 2,36 20,12', 0.36), blob('9,48 12,32 24,18 36,13 24,26 17,48')),
  ...solid(ACCENT, blob('28,16 38,14 42,22 36,29 26,27')), ...solid(WHITE, blob('52,9 62,10 64,18 56,23 48,18')), ...solid(ACCENT, blob('76,20 86,24 87,33 78,35 71,28')).map((p) => (p.line ? p : { ...p, shade: 0.35 })), ...solid(ACCENT, blob('84,46 93,48 93,57 84,60 78,53')).map((p) => (p.line ? p : { ...p, shade: -0.35 })),
  ...eyes(42, 47, 7.4, 13), brows(42, 35, 13, 5, -1), ...ooh(44, 76, 9, 10), stroke(LINE, 2.2, oval(44, 76, 11.4, 12.4)), cheeks(42, 62, 23, 5, WHITE),
]);

/** Knows the answer, always. */
export const pencil = (): Drawing => {
  const shaft = blob('34,16! 66,16! 66,88! 34,88!', 0.04);
  return fit([
    ...foot(LINE, 40, 118, 7, 4), ...foot(LINE, 62, 118, 7, 4), ...limb(ACCENT, '32,62 12,70 14,84 30,82', 5.4), ...limb(ACCENT, '68,60 88,54 90,30', 5.4), ...mitt(ACCENT, 90, 23, 0.76, 2),
    ...lit(ACCENT, blob('34,98! 66,98! 66,108 60,113 40,113 34,108', 0.3), undefined, [5, 3]), ...lit(WHITE, blob('33,86! 67,86! 67,99! 33,99!', 0.04), undefined, [6, 0], -0.24), stroke(LINE, 2, bar(33, 92.6, 67, 92.6)),
    ...lit(WHITE, polygon([[34, 18], [50, -24], [66, 18]]), undefined, [6, 0], -0.02), fill(LINE, polygon([[43.6, -7], [50, -24], [56.4, -7], [52, -9.6], [48, -7]])),
    ...lit(FUR, blob('34,16! 39,11 44,16! 50,10 56,16! 61,11 66,16! 66,88! 34,88!', 0.3), undefined, [8, 0]), { ...shade(0.35, fill(FUR, polygon([[36, 20], [41, 20], [41, 88], [36, 88]]))), fine: true, inside: shaft },
    fill(WHITE, oval(41, 41, 8.4), oval(59, 41, 8.4)), stroke(LINE, 3, oval(41, 41, 8.4), oval(59, 41, 8.4), bar(33, 40, 28, 37), bar(67, 40, 72, 37)), fill(LINE, oval(42.6, 41.6, 3, 4), oval(60.6, 41.6, 3, 4)), brows(50, 29.6, 9, 4.4, -0.4), smile(50, 56, 6, 0.6), cheeks(50, 55, 12, 3),
  ]);
};

/** Express delivery. */
export const envelope = (): Drawing => {
  const wing = (m: boolean) => put([...lit(WHITE, blob('88,44! 98,26 116,14 136,12! 134,24 128,30! 130,38 120,44! 118,52 106,56! 96,58', 0.34), undefined, [3, 5]), fine(stroke(LINE, 1.8, curve('100,40 112,30 124,28'), curve('100,47 110,42 119,42')))], m ? 100 : 0, 0, 1, 0, m);
  return fit([
    ...wing(false), ...wing(true), ...limb(ACCENT, '36,82 34,94 26,98', 5.6), ...limb(ACCENT, '64,82 66,94 76,96', 5.6), ...foot(ACCENT, 22, 100, 8, 4), ...foot(ACCENT, 80, 99, 8, 4),
    ...lit(FUR, blob('4,20! 96,20! 96,86! 4,86!', 0.04), undefined, [7, 6]), stroke(LINE, 2.2, bar(4, 86, 30, 60), bar(96, 86, 70, 60)),
    ...lit(FUR, polygon([[4, 20], [96, 20], [56, 46], [50, 48], [44, 46]]), undefined, [0, 5], 0.16), ...ball(ACCENT, 50, 42, 8.4), fill(WHITE, blob('50,47! 44.6,41 46.4,37.4 50,39.6! 53.6,37.4 55.4,41')),
    ...eyes(50, 60, 6.4, 14), ...laugh(50, 69, 9), cheeks(50, 70, 26, 4.4),
  ]);
};

/** Half price, but only for you. */
export const tag = (): Drawing => fit(put([
  stroke(LINE, 9, curve('50,2 40,-20 54,-36 72,-26 64,-8 50,2')), stroke(ACCENT, 3.6, curve('50,2 40,-20 54,-36 72,-26 64,-8 50,2')),
  ...lit(FUR, blob('38,-12! 62,-12! 88,16! 88,102! 12,102! 12,16!', 0.06), blob('17,20! 34,2! 38,5! 22,22! 22,44! 17,44!', 0.1), [7, 5]), stroke(LINE, 9, oval(50, 6, 6)), stroke(ACCENT, 3.6, oval(50, 6, 6.4)), fill(LINE, oval(50, 6, 4.6)), stroke(LINE, 7, curve('50,4 46,-6 45,-14')), stroke(ACCENT, 3.4, curve('50,5 46,-6 45,-14')),
  ...eye(34, 42, 8.4), shut(65, 42, 8), brows(50, 26, 16, 5, 0.4), smirk(50, 62, 13), cheeks(50, 58, 28, 4.6, WHITE), fine(shade(-0.24, stroke(FUR, 3, bar(26, 84, 74, 84), bar(26, 92, 56, 92)))),
], 0, 0, 1, 12));

/** Has walked here, and will walk on. */
export const pin = (): Drawing => fit([
  fine(shade(0.2, fill(LINE, oval(50, 118, 22, 5)))),
  ...lit(ACCENT, blob('74,40 90,38 98,46 98,68 90,76 74,74', 0.3), undefined, [4, 4], -0.2), 
  ...lit(FUR, blob('50,2 72,8 84,24 86,42 78,60 64,80 54,100 50,117! 46,100 36,80 22,60 14,42 16,24 28,8', 0.36), blob('21,44 23,30 31,20 32,34 28,50')),
  fill(WHITE, oval(50, 42, 24)), stroke(LINE, 2.4, oval(50, 42, 24)), { ...shade(-0.12, fill(WHITE, 'M0 0L100 0L100 100L0 100Z' + oval(46, 38, 24))), evenOdd: true, inside: oval(50, 42, 24) },
  ...dots(50, 39, 9, 4.2), ...moustache(50, 51, 13, FUR, -0.3), 
  ...limb(FUR, '20,58 4,70 -4,60', 6), stroke(LINE, 9, bar(-8, 18, -8, 112)), stroke(ACCENT, 3.8, bar(-8, 18, -8, 112)), ...mitt(FUR, -7, 56, 0.78, 20),
  ...lit(ACCENT, blob('26,16! 28,-6 40,-13 50,-8 60,-13 72,-6 74,16!', 0.34), undefined, [5, 3]), shade(-0.5, fill(ACCENT, blob('26,8! 50,12 74,8! 75,16 50,19 25,16', 0.3))), ...lit(ACCENT, blob('0,18 20,14 50,18 80,14 100,18 86,26 50,28 14,26', 0.36), undefined, [2, 4]),
]);

/** Goggles down, scarf in the wind. */
export const paperPlane = (): Drawing => fit([
  ...lit(ACCENT, blob('46,66! 30,70 16,64 4,72 -12,68! -8,76 -14,84! 4,86 18,78 32,84 50,78!'), undefined, [3, 3]),
  ...lit(FUR, polygon([[108, 8], [-6, 34], [38, 58]]), undefined, [0, 0], 0.12), ...lit(FUR, polygon([[108, 8], [38, 58], [44, 92], [58, 68]]), undefined, [0, 0], -0.3), ...lit(FUR, polygon([[108, 8], [50, 62], [92, 88]]), undefined, [6, 6]),
  stroke(LINE, 3, bar(56, 44, 96, 34)), ...[[66, 46, 8.6], [84, 41, 7.8]].flatMap(([x, y, r]) => [stroke(LINE, 6, oval(x!, y!, r!)), fill(WHITE, oval(x!, y!, r!)), stroke(ACCENT, 2.2, oval(x!, y!, r! + 0.4)), fill(LINE, oval(x! + 2, y! + 0.6, 3.2, 4)), fill(WHITE, oval(x! + 3.2, y! - 1, 1.1))]),
  stroke(LINE, 2.8, curve('72,62 80,62 87,56')), 
  fine(stroke(WHITE, 3, bar(-10, 50, 8, 48), bar(4, 100, 26, 97))),
]);

/** Has something to say, and says it. */
export const megaphone = (): Drawing => fit([
  ...limb(FUR, '26,82 22,96 18,102', 6), ...limb(FUR, '40,80 46,94 52,100', 6), ...shoe(14, 106, true), ...shoe(56, 104),
  ...lit(ACCENT, blob('0,42! 14,38! 16,76! 2,74!', 0.14), undefined, [3, 3]), 
  ...lit(FUR, blob('12,36! 40,30 78,2! 84,104! 44,84 16,80!', 0.26), blob('18,43! 40,38 68,20! 68,26! 42,45 19,49!', 0.3), [2, 10]), { ...fill(ACCENT, blob('42,20! 52,16! 56,98! 46,94!', 0.1)), inside: blob('12,36! 40,30 78,2! 84,104! 44,84 16,80!', 0.26) },
  ...lit(LINE, oval(81, 53, 20, 52)), { ...shade(-0.3, fill(FUR, oval(81, 53, 16, 47))) }, { ...fill(LINE, oval(76, 53, 15, 43)), inside: oval(81, 53, 16, 47) }, { ...fill(WHITE, blob('62,20! 100,20! 98,26 82,32 66,28', 0.3)), inside: oval(81, 53, 16, 47) }, { ...fill(ACCENT, oval(80, 88, 15, 20)), inside: oval(81, 53, 16, 47) },
  ...solid(WHITE, oval(40, 16, 12, 14)), ...solid(WHITE, oval(62, 6, 11, 13)), fill(LINE, oval(45, 18, 4.4, 5.6), oval(66, 8, 4, 5.4)), fill(WHITE, oval(46.6, 15.6, 1.6), oval(67.4, 5.6, 1.5)), stroke(LINE, 4, curve('28,2 36,-3 46,0'), curve('54,-12 62,-15 71,-10')),
  fine(stroke(WHITE, 4, curve('112,30 118,52 112,76'), curve('124,18 133,52 124,88'))),
]);

const stripes = (x: number, y: number, long: number, d: string): Part => ({ ...fill(LINE, ...times(6, (i) => { const u = x + (i * long) / 5; return polygon([[u, y - 2], [u + long * 0.1, y - 2], [u + long * 0.02, y + 20], [u - long * 0.08, y + 20]]); })), inside: d });
/** Take one! It has been biting film for years. */
export const clapper = (): Drawing => {
  const arm = blob('0,-9! 100,-9! 100,9! 0,9!', 0.03);
  return fit([
    ...foot(ACCENT, 28, 114, 10, 5), ...foot(ACCENT, 72, 114, 10, 5),
    fill(LINE, polygon([[-2, 34], [92, 2], [98, 46], [0, 46]])), 
    ...times(5, (i) => { const x = 22 + i * 15; return solid(WHITE, polygon([[x, 25 - i * 5], [x + 11, 21.4 - i * 5], [x + 7, 34 - i * 5]])).map((p) => (p.line ? { ...p, line: 3 } : p)); }).flat(),
    ...put([...lit(WHITE, arm, undefined, [0, 4]), stripes(-4, -8, 100, arm), stroke(LINE, 2, arm), stroke(LINE, 6.8, bar(0, -9, 0, -9))], 1, 24, 1, -19),
    ...lit(FUR, blob('0,56! 100,56! 100,108! 0,108!', 0.05), undefined, [6, 5]), ...lit(WHITE, blob('0,40! 100,40! 100,57! 0,57!', 0.03), undefined, [0, 4]), stripes(-4, 41, 100, blob('0,40! 100,40! 100,57! 0,57!', 0.03)), stroke(LINE, 2, blob('0,40! 100,40! 100,57! 0,57!', 0.03)),
    ...ball(ACCENT, 6, 34, 4.6),
    ...eyes(50, 73, 7.6, 14), brows(50, 62.6, 14, 5, -0.4), smile(50, 88, 11, 0.5, 3), cheeks(50, 87, 28, 4.6), fine(stroke(WHITE, 2, bar(8, 100, 24, 100), bar(76, 100, 92, 100))),
  ]);
};

/** A duet; one of the two is a little sharp. */
export const notes = (): Drawing => {
  const beam = blob('30,6! 94,-10! 94,8! 30,24!', 0.04);
  return fit([
    stroke(LINE, 14, bar(34, 14, 34, 76), bar(90, -2, 90, 62)), stroke(FUR, 7.2, bar(34, 14, 34, 76), bar(90, -2, 90, 62)), ...lit(FUR, beam, undefined, [2, 5]),
    ...put(ball(FUR, 0, 0, 25, 21), 17, 80, 1, -14), ...put(ball(FUR, 0, 0, 24, 20), 74, 66, 1, -14),
    shut(8, 75, 5), shut(25, 71, 5), ...ooh(18, 85, 5.6, 7), cheeks(17, 82, 14, 3.4),
    ...eyes(73, 60, 5.4, 8.6), ...laugh(74, 71, 7.4), cheeks(74, 70, 15, 3.4),
    fine(stroke(WHITE, 3, curve('106,34 112,30 118,34'), curve('110,48 117,46 122,50'))),
  ]);
};

/** Sings through the hole. */
export const guitar = (): Drawing => fit(put([
  ...limb(FUR, '18,84 -4,80 -8,60', 7), ...mitt(FUR, -9, 53, 0.9, -8, true), ...limb(FUR, '84,86 104,90 100,108', 7), ...mitt(FUR, 99, 114, 0.9, 170),
  ...lit(ACCENT, blob('42,-44! 40,-62 44,-70 56,-70 60,-62 58,-44!', 0.24), undefined, [4, 2]), ...[-66, -57, -48].flatMap((y) => [...ball(WHITE, 37, y, 3.4), ...ball(WHITE, 63, y, 3.4)]).map((p) => (p.line ? { ...p, line: 4 } : p)),
  ...lit(ACCENT, blob('44,-46! 56,-46! 57,34! 43,34!', 0.04), undefined, [4, 0]), fine(stroke(LINE, 1.8, ...times(6, (i) => bar(43, -36 + i * 10, 57, -36 + i * 10)))),
  ...lit(FUR, blob('50,24 66,22 78,32 78,46 72,56 78,66 92,76 96,94 86,112 66,120 50,121 34,120 14,112 4,94 8,76 22,66 28,56 22,46 22,32 34,22', 0.36), blob('12,94 16,82 27,73 32,75 22,84 18,98')),
  stroke(LINE, 2, oval(50, 84, 18, 17)), ...ooh(50, 84, 14.6, 13.6), { ...fill(WHITE, blob('34,68! 66,68! 64,76 50,79 36,76', 0.3)), inside: oval(50, 84, 13, 12) },
  ...lit(ACCENT, blob('32,106! 68,106! 69,112! 31,112!', 0.06), undefined, [0, 2]),
  ...eyes(50, 48, 7, 11), brows(50, 36, 11, 5, -1.4),
], 0, 0, 1, 16));
