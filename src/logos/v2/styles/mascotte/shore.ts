/** Characters: crab, clam and dolphin, and the couple that sets the table. */
import { blob, curve, fill, fine, oval, shade, stroke, type Drawing, type Part } from '../../pen';
import { ball, brows, cheeks, dots, fit, lashes, lit, moustache } from './faces';
import { ACCENT, eye, FUR, laugh, limb, LINE, put, WHITE } from './kit';

const CLAW = blob('-5,15 -15,5 -17,-10 -8,-24 4,-30! 4,-18 1,-10 5,-6! 12,-12 17,-24! 22,-10 18,5 8,15');
/** Snaps its claws like castanets. */
export const crab = (): Drawing => {
  const side = (m: boolean): Part[] => put([
    ...['76,64 94,62 102,72', '72,72 90,76 96,88', '64,78 78,88 80,100'].flatMap((d) => limb(FUR, d, 7)),
    ...limb(FUR, '80,56 96,48 98,36', 9), ...put(lit(FUR, CLAW, undefined, [4, 3]), 98, 20, 1, 8),
    stroke(LINE, 9.6, curve('60,42 62,30 64,22')), stroke(FUR, 3.8, curve('60,42 62,30 64,22')),
  ], m ? 100 : 0, 0, 1, 0, m);
  return fit([
    ...side(false), ...side(true), ...lit(FUR, blob('50,36 72,38 90,50 90,66 74,80 50,85 26,80 10,66 10,50 28,38'), blob('17,56 21,48 32,43 38,44 28,50 23,58'), [6, 6]),
    fine(shade(-0.24, fill(FUR, oval(38, 45, 2.4, 1.6), oval(50, 42, 2, 1.4), oval(63, 45, 2.6, 1.8), oval(72, 50, 1.8, 1.3)))),
    ...eye(35, 14, 8.4), ...eye(65, 14, 8.4, -0.4), ...laugh(50, 58, 15), cheeks(50, 60, 27, 4.4),
  ]);
};

/** Opens a crack, to show off the pearl. */
export const shell = (): Drawing => {
  const top = blob('4,54! 2,34 14,14 32,2 50,-2 68,2 86,14 98,34 96,54! 88,46 80,55! 72,46 61,55! 50,46 39,55! 28,46 20,55! 12,46', 0.34);
  const under = blob('4,60! 12,69 20,62! 29,71 39,63! 50,72 61,63! 71,71 80,62! 88,69 96,60! 94,78 78,92 60,99 40,99 22,92 6,78', 0.34);
  return fit([
    ...lit(FUR, blob('34,94! 66,94! 74,106! 26,106!', 0.1), undefined, [4, 3], -0.1),
    fill(LINE, blob('4,48! 96,48! 97,70 80,76 20,76 3,70', 0.2)), 
    ...lit(FUR, under, undefined, [6, 5]), { ...shade(-0.24, stroke(FUR, 3, curve('20,62 28,82 42,100'), curve('39,63 42,82 48,100'), curve('61,63 58,82 52,100'), curve('80,62 72,82 58,100'))), inside: under },
    ...lit(FUR, top, blob('10,34 18,20 30,11 38,10 26,20 18,34'), [6, 6]), { ...shade(-0.24, stroke(FUR, 3, curve('20,55 24,26 40,-4'), curve('39,55 41,26 47,-4'), curve('61,55 59,26 53,-4'), curve('80,55 76,26 60,-4'))), inside: top },
    ...eye(32, 32, 9), ...eye(68, 32, 9, -0.4), lashes(32, 30, 9, -1), lashes(68, 30, 9, 1),
    ...lit(ACCENT, blob('36,60 50,56 64,60 66,74 58,84 42,84 34,74'), undefined, [3, 3]), ...ball(WHITE, 50, 64, 9.4),
  ]);
};

/** A leap over the wave. */
export const dolphin = (): Drawing => {
  const body = blob('100,42! 94,38 84,36 76,22 58,12 38,14 20,28 8,50 2,70! 14,64 26,52 40,46 56,52 72,56 86,54 98,50 104,46', 0.36);
  return fit([
    ...lit(FUR, blob('8,62! 2,72 -14,72 -22,84! -8,86 0,82! 0,96 10,102! 14,90 12,76 16,64!', 0.34), undefined, [3, 3]),
    ...lit(FUR, blob('40,18! 34,2 20,-6! 38,-8 54,0 62,16!', 0.34), undefined, [4, 3]),
    stroke(LINE, 6.8, body), fill(FUR, body), { ...fill(WHITE, blob('106,46 92,47 80,46 66,44 48,36 32,40 18,54 0,72 30,70 90,66')), inside: body }, { ...stroke(LINE, 1.8, curve('78,46 66,44 48,36 32,40 18,54 6,68')), inside: body }, { ...fine(shade(0.4, fill(FUR, blob('26,30 38,20 52,17 44,24 34,32')))), inside: body },
    ...lit(FUR, blob('56,46! 70,50 72,64 62,78! 52,72 48,60', 0.34), undefined, [3, 3]),
    stroke(LINE, 2.8, curve('104,44 92,47 80,46 75,40')), ...dots(71, 32, 0, 4.4).slice(0, 2), stroke(LINE, 2.4, curve('65,24 70,21 76,24')), fine({ ...fill(ACCENT, oval(80, 41, 0.1), oval(71, 42, 4, 2.4)), opacity: 0.8 }),
    ...lit(ACCENT, blob('-20,112! -14,98 -2,104 4,94 14,92! 14,102 24,106 34,96 46,102 56,94 68,102 80,96 90,104 104,98 112,112!', 0.4), undefined, [2, 6]),
    fine(fill(ACCENT, oval(26, 84, 2.6), oval(-14, 58, 2.4), oval(34, 78, 1.8))),
  ]);
};

/** They go out together, always. */
export const cutlery = (): Drawing => fit([
  ...put([
    ...lit(ACCENT, blob('-5,44! 5,44! 8,84 6,98 0,101 -6,98 -8,84', 0.3), undefined, [4, 2]),
    ...lit(FUR, blob('-5,48! -5,34 -18,24 -21,6 -20,-20! -15,-22! -12.6,-20! -12,2! -6,2! -6,-20! -3,-22! 3,-22! 6,-20! 6,2! 12,2! 12.6,-20! 15,-22! 20,-20! 21,6 18,24 5,34 5,48!', 0.24), undefined, [4, 2]),
    ...dots(0, 11, 8, 3.6), brows(0, 3.6, 8, 3.6, -0.6, 2.2), ...moustache(0, 21, 10),
  ], 20, 22, 1, -9),
  ...put([
    ...lit(ACCENT, blob('-5,44! 5,44! 8,84 6,98 0,101 -6,98 -8,84', 0.3), undefined, [4, 2]),
    ...lit(FUR, blob('-5,48! -5,36 -16,26 -21,6 -16,-14 0,-22 16,-14 21,6 16,26 5,36 5,48!', 0.34), blob('-15,4 -11,-8 -2,-15 2,-14 -6,-6 -10,5'), [5, 3]),
    ...dots(0, 4, 8, 3.8), lashes(-8, 4, 3.8, -1), lashes(8, 4, 3.8, 1), ...laugh(0, 13, 7), cheeks(0, 14, 14, 3, ACCENT),
  ], 78, 24, 1, 9),
  // Arm in arm.
  ...limb(FUR, '17,74 40,86 52,72', 6.4), ...limb(FUR, '79,74 60,88 46,72', 6.4), ...limb(FUR, '9,72 -8,76 -4,92', 6.4), ...limb(FUR, '87,72 106,66 108,50', 6.4), ...lit(FUR, oval(-4, 94, 5)), ...lit(FUR, oval(108, 46, 5)),
]);
