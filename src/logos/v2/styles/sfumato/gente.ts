/** People and hands in soft light. */
import { circle } from '../../../geometry';
import { blob, curve, fill, fine, type Drawing, type Part, type Point } from '../../pen';
import { fade, velo } from './luce2';

const BUST = '50,52! 66,53 84,60 94,76 97,97! 3,97! 6,76 16,60 34,53';
/** Head and shoulders, `x` to the right and `k` as large. */
const figure = (x: number, y: number, k: number, light: number, deep: number, opacity = 1): Part[] => {
  const p = (words: string) => words.replace(/(-?[\d.]+),(-?[\d.]+)/g, (_, a: string, b: string) => `${(x + Number(a) * k).toFixed(1)},${(y + Number(b) * k).toFixed(1)}`);
  const q = (a: number, b: number): Point => [x + a * k, y + b * k];
  return [
    fade(light, deep, q(20, 50), q(80, 100), blob(p('0,52! 17,54 35,62 44,78 46,97! -46,97! -44,78 -35,62 -17,54'), 0.34), { opacity }),
    fade(light, deep, q(-16, 4), q(20, 48), circle(...q(0, 26), 21 * k), { opacity }),
  ];
};
/** A finger: a thick line with round ends. */
const finger = (c: number, to: number, from: Point, at: Point, line: number, d: string): Part => ({ ...fade(c, to, from, at, d), line });

export const GENTE: Record<string, Drawing> = {
  'person.sfumato': [
    fade(1, 2, [20, 50], [80, 100], blob(BUST, 0.34)), fade(0, 1, [10, 60], [60, 100], blob('50,52! 34,53 16,60 6,76 3,97! 60,97! 40,82 38,66', 0.34)),
    fade(3, 0, [40, 50], [60, 76], blob('36,53! 50,50 64,53! 60,66 50,76 40,66', 0.34)),
    fade(0, 1, [34, 4], [68, 48], circle(50, 26, 24)), fade(1, 2, [60, 6], [66, 52], blob('54,0! 80,0! 80,54! 38,54! 56,42 62,24', 0.34), { inside: circle(50, 26, 24) }), velo(41, 17, 4, 7),
  ],
  'people.sfumato': [
    ...figure(28, 22, 0.62, 0, 1), ...figure(72, 22, 0.62, 1, 2), ...figure(50, 6, 0.88, 3, 0),
    fade(0, 1, [50, 54], [90, 98], blob('50,51.8! 65,53.5 80.8,60.6 88.7,74.6 90.5,91.4! 56,91.4! 62,76', 0.34), { opacity: 0.55 }), fade(0, 1, [54, 10], [66, 48], blob('54,0! 80,0! 80,54! 40,54! 56,42 61,24', 0.34), { opacity: 0.6, inside: circle(50, 28.9, 18.5) }),
  ],
  'openHand.sfumato': [
    finger(1, 2, [86, 20], [66, 60], 12.5, 'M83 27L73 58'), finger(1, 2, [68, 6], [62, 56], 13.5, 'M66 13L62 54'), finger(0, 1, [46, 2], [50, 56], 13.5, 'M46.5 9L50 54'), finger(0, 1, [26, 14], [38, 60], 13, 'M27.5 18L37 56'),
    fade(0, 2, [30, 44], [76, 96], blob('30.6,55! 44,46 66,46 79.5,58! 78,76 72,90 66,98! 40,98! 32,88 18,72 6,62 6,54 14,52 24,58 33,68!', 0.34)),
    fade(1, 2, [60, 56], [70, 98], blob('79.5,58! 78,76 72,90 66,98! 48,98! 60,86 58,72 66,62', 0.34), { opacity: 0.55 }),
    fine({ ...fade(3, 0, [34, 60], [58, 92], curve('36,72 48,68 56,74 58,86')), line: 2.4, opacity: 0.55 }), fine({ ...fade(3, 0, [40, 56], [72, 62], curve('42,62 54,60 70,63')), line: 2.4, opacity: 0.45 }),
  ],
  // Two hands around a light.
  'hands.sfumato': [
    fine({ ...fill(3, circle(50, 28, 26)), opacity: 0.14 }), fade(3, 0, [40, 14], [60, 44], circle(50, 28, 16)),
    ...[false, true].flatMap((right) => [
      fade(right ? 1 : 0, right ? 2 : 1, [6, 30], [46, 98], blob('4,34! 10,30 15,36 18,48! 26,56! 34,54 44,64 48,76! 48,97! 26,97! 24,86 10,76 5,60', 0.34)),
      fade(right ? 2 : 1, right ? 1 : 2, [20, 48], [46, 80], blob('24,72! 20,62 18,50 24,43 31,46 36,56 45,66 48,78! 42,82 32,80', 0.34)),
      fine({ ...fade(3, 0, [6, 34], [20, 70], curve('9,38 10,54 17,68 28,76')), line: 2.4, opacity: 0.5 }),
    ].map((p) => (right ? turnover(p) : p))),
  ],
};

function turnover(p: Part): Part {
  const to = (q: Point): Point => [100 - q[0], q[1]];
  return { ...p, d: p.d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x: string, y: string) => `${Math.round((100 - Number(x)) * 100) / 100} ${y}`), fade: { ...p.fade!, from: to(p.fade!.from), at: to(p.fade!.at) } };
}
