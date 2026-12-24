/** Soft light: folded sheets and layers of air, every surface fading from one colour to the next. */
import { circle } from '../../geometry';
import { blob, curve, fill, fine, place, times, type Drawing, type Part, type Point } from '../pen';
import { ANIMALI } from './sfumato/animali';
import { COSE } from './sfumato/cose';
import { GENTE } from './sfumato/gente';
import { LASTRE } from './sfumato/lastre';
import { NATURA } from './sfumato/natura';
import { STRUMENTI } from './sfumato/strumenti';

export { SFUMATO_1 } from './sfumato/info';

const fade = (c: number, to: number, from: Point, at: Point, d: string, more: Partial<Part> = {}): Part => ({ ...fill(c, d), fade: { to, from, at }, ...more });

const DROP = blob('50,0! 63,20 78,40 84,60 77,82 60,95 50,97 40,95 23,82 16,60 22,40 37,20', 0.34);
const BLADE = 'M50 4C74 4 95 23 96 49C88 36 72 30 58 35C54 25 52 14 50 4Z';

function feather(long: number, wide: number, bend: number): string {
  return blob(`0,0! ${long * 0.35},${-wide * 0.9 + bend * 0.3} ${long * 0.75},${-wide * 0.75 + bend * 0.75} ${long},${bend}! ${long * 0.7},${wide * 0.35 + bend * 0.7} ${long * 0.3},${wide * 0.4 + bend * 0.25}`, 0.34);
}
const DISC = circle(50, 50, 49);

export const SFUMATO: Record<string, Drawing> = {
  // A sheet folded along a wave.
  'drop.sfumato': [
    fade(0, 1, [30, 10], [60, 96], DROP),
    fade(1, 2, [44, 60], [84, 60], blob('50,0! 63,20 78,40 84,60 77,82 60,95 50,97! 34,88 34,72 48,58 60,44 60,24', 0.34)),
    fade(2, 0, [38, 82], [72, 62], blob('50,97! 34,88 34,72 48,58! 46,72 54,84 72,86! 62,95', 0.34), { opacity: 0.85 }),
    fine({ ...fill(3, blob('27,56 32,42 40,30 38,42 33,54 32,66', 0.36)), opacity: 0.55 }),
  ],
  'bird.sfumato': [
    ...times(5, (i) => fade(i % 2 === 0 ? 0 : 1, 2, [46, 60], [30 + i * 9, 6], place(feather(58 - i * 3.5, 12, -5), 47 + i * 1.5, 62 - i * 0.6, 1, -142 + i * 17), { opacity: 0.88 })),
    fade(1, 0, [8, 92], [60, 60], blob('46,58 28,74 4,88! 26,86 44,78 58,70', 0.34)),
    fade(1, 0, [30, 84], [78, 44], blob('99,40! 88,41 80,36 71,39 62,50 48,58 36,72 48,76 64,72 77,62 84,50', 0.34)),
    fill(3, circle(78.5, 44.5, 1.9)),
  ],
  // Six sheets, each one coming out from under the next.
  'mark.sfumato': times(6, (i) => ({ ...fade(i % 2, 2, [56, 14], [96, 48], BLADE), i })).flatMap(({ i, ...p }) => {
    const turned = (x: number, y: number): Point => { const a = (i * Math.PI) / 3; return [50 + (x - 50) * Math.cos(a) - (y - 50) * Math.sin(a), 50 + (x - 50) * Math.sin(a) + (y - 50) * Math.cos(a)]; };
    return [{ ...p, d: place(p.d, 50, 50, 1, i * 60).length > 0 ? place(shift(p.d), 50, 50, 1, i * 60) : '', fade: { ...p.fade!, from: turned(53, 16), at: turned(94, 44) } }];
  }),
  'mountain.sfumato': [
    fade(0, 1, [50, 0], [50, 70], DISC),
    { ...fill(3, circle(66, 36, 11)) }, fine({ ...fill(3, circle(66, 36, 17)), opacity: 0.18 }), fine({ ...fill(3, circle(66, 36, 24)), opacity: 0.12 }),
    fade(2, 1, [40, 24], [40, 74], blob('-4,70! 14,50! 22,54! 40,26! 52,44! 58,40! 74,60! 84,54! 104,74! 104,104! -4,104!'), { inside: DISC, opacity: 0.6 }),
    fade(2, 1, [60, 46], [60, 90], blob('-4,82! 20,60! 30,68! 44,56! 62,72! 78,50! 104,80! 104,104! -4,104!'), { inside: DISC, opacity: 0.85 }),
    { ...fill(2, blob('-4,84 14,76 34,82 56,74 78,83 104,74! 104,104! -4,104!')), inside: DISC, fade: { to: 2, from: [50, 74], at: [50, 100], shade: -0.45 } },
  ],
  'waves.sfumato': [
    fade(0, 1, [50, 0], [50, 100], DISC),
    { ...fade(1, 2, [30, 20], [70, 90], blob('-4,64 12,44 34,26 58,22 78,32 84,48 76,58! 78,46 68,38 56,40 48,52 54,68 76,78 104,76! 104,104! -4,104!', 0.36)), inside: DISC },
    { ...fade(2, 3, [50, 20], [20, 70], blob('-4,64 12,44 34,26 58,22 78,32 84,48 76,58! 78,44 66,32 50,32 34,42 16,58 -4,74!', 0.36)), inside: DISC, opacity: 0.8 },
    { ...fade(2, 1, [0, 70], [90, 100], blob('-4,82 16,72 36,76 56,86 78,88 104,82! 104,104! -4,104!', 0.36)), inside: DISC, opacity: 0.85 },
    fine({ ...fade(3, 2, [20, 80], [90, 96], blob('-4,94 20,85 44,90 66,97 104,92! 104,104! -4,104!', 0.36)), inside: DISC, opacity: 0.5 }),
    fine(fill(3, circle(88, 24, 2.4), circle(80, 17, 1.6))),
  ],
  ...ANIMALI,
  ...COSE,
  ...LASTRE,
  ...STRUMENTI,
  ...NATURA,
  ...GENTE,
};
void curve;

/** From the box to the origin, for `place`. */
function shift(d: string): string {
  return place(d, -50, -50);
}
