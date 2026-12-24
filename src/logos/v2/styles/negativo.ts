/** One ink and one hole: the empty space inside the first thing draws the second. */
import { circle, rect } from '../../geometry';
import { blob, curve, cut, fill, mirrored, polar, polygon, times, type Drawing } from '../pen';
import { ANIMALI } from './negativo/animali';
import { BOTTEGA } from './negativo/bottega';
import { COSE } from './negativo/cose';
import { GENTE } from './negativo/gente';
import { LAVORO } from './negativo/lavoro';
import { MESTIERI } from './negativo/mestieri';
import { SEGNALI } from './negativo/segnali';
import { VALORI } from './negativo/valori';

export { NEGATIVO_1 } from './negativo/info';

export const NEGATIVO: Record<string, Drawing> = {
  // A house whose door is a key, still in its lock.
  'house.negativo': [
    fill(0, blob('50,2! 97,42! 97,50! 88,50! 88,98! 12,98! 12,50! 3,50! 3,42!')),
    cut(circle(50, 45, 16), 'M45 58H55V98H45Z', 'M54 70H68V77H54Z', 'M54 82H64V89H54Z'), fill(0, circle(50, 41, 6)),
  ],
  // The sky between two peaks is a swallow.
  'mountain.negativo': [
    fill(0, polygon([[50, 4], [100, 94], [0, 94]])),
    cut(blob('69,51! 64,49 58,50.5 52,42 44,24! 41,40 46,56 39,67 20,84! 35,78 31,93! 45,81 54,69 66,71 87,85! 78,67 66,60 65,54', 0.34)),
  ],
  // Coffee up to the rim, and in the cup the mountains it comes from.
  'cup.negativo': [
    fill(0, 'M10 26H76V58C76 76 64 88 48 88H38C22 88 10 76 10 58Z', rect(4, 92, 80, 6, 3)),
    { d: 'M76 36H82A13 13 0 0 1 82 62H75', c: 0, line: 7, square: true },
    cut(polygon([[10, 74], [30, 42], [40, 57], [51, 36], [76, 74], [76, 70], [76, 60], [76, 100], [10, 100]].slice(0, 5) as [number, number][])),
    fill(0, polygon([[51, 35], [60, 48.6], [54, 53], [50, 48], [44.6, 47]]), polygon([[30, 41], [36.6, 51], [31, 55], [24.4, 50.4]])),
    fill(0, blob('34,20 30,14 36,8 34,2! 41,7 40,13', 0.36), blob('50,20 46,14 52,8 50,2! 57,7 56,13', 0.36)),
  ],
  'drop.negativo': [
    fill(0, blob('50,0! 64,20 80,42 84,62 76,84 60,96 50,98 40,96 24,84 16,62 20,42 36,20', 0.34)),
    cut(blob('32,86! 27,64 38,46 56,40 70,30! 74,50 70,72 54,84 40,84', 0.36)), { d: curve('30,92 38,74 50,62 63,50'), c: 0, line: 4.2 },
    { d: curve('43,68 42,58'), c: 0, line: 2.6 }, { d: curve('49,62.6 62,65'), c: 0, line: 2.6 },
  ],
  // The sun, and in it a mane.
  'lion.negativo': [
    fill(0, circle(50, 50, 50)),
    cut(blob(times(28, (i) => { const [x, y] = polar(50, 50, i % 2 === 0 ? 45.5 : 35.5, -90 + (i * 360) / 28); return `${x.toFixed(1)},${y.toFixed(1)}${i % 2 === 0 ? '!' : ''}`; }).join(' '), 0.3)),
    fill(0, blob('50,21 61,22 67,17 74,21 74,29 71,34 72,46 67,58 62,71 50,79 38,71 33,58 28,46 29,34 26,29 26,21 33,17 39,22', 0.34)),
    cut(blob('43.5,30! 46.6,44 41,54! 50,64.5! 59,54! 53.4,44 56.5,30! 58.6,44 63.5,55 58,62 51,66! 51,71 59,71.5! 50,76 41,71.5! 49,71 49,66! 42,62 36.5,55 41.4,44', 0.3)),
    cut(blob('32,39! 39,40 42,45! 36,45.6!', 0.3), mirrored(blob('32,39! 39,40 42,45! 36,45.6!', 0.3))),
  ],
  'tree.negativo': [
    fill(0, circle(50, 43, 43)),
    cut(blob('46,100 47,74 40,62 26,56! 40,57 47,63 46,48 38,36! 48,42 50,28 52,42 63,32! 55,47 54,60 62,52 76,48! 63,58 54,70 54,100', 0.3)),
    fill(0, blob('48.6,100! 49,72 50.4,72 51.6,100!'), rect(30, 95, 40, 4, 2)),
  ],
  'rocket.negativo': [
    fill(0, circle(50, 50, 49)),
    cut(blob('78,18! 60,20 46,33 38,46! 25,48 18,60! 32,60 30,70! 40,68 42,82! 54,75 56,62! 68,54 79,38', 0.34), polygon([[27, 72], [31, 76], [10, 96], [4, 90]])), fill(0, circle(60, 38, 6.4)),
  ],
  ...ANIMALI,
  ...COSE,
  ...LAVORO,
  ...SEGNALI,
  ...VALORI,
  ...MESTIERI,
  ...BOTTEGA,
  ...GENTE,
};
