/** Flowers and trees, land, sky and sea. */
import { circle } from '../../../geometry';
import { blob, box, curve, cut, cutLine, fill, fine, oval, place, polar, polygon, shade, stroke, times, type Drawing, type Part, type Point } from '../../pen';
import { leaf, taper } from '../brush';
import { mass, on } from './ink';

/** Rays of a rising sun, wide outside. */
const rays = (x: number, y: number, from: number, to: number, count: number, start = -180, turn = 180, wide = 3) => times(count, (i) => { const a = start + (turn * (i + 0.5)) / count; return polygon([polar(x, y, from, a - wide), polar(x, y, to, a - wide * 0.62), polar(x, y, to, a + wide * 0.62), polar(x, y, from, a + wide)] as Point[]); });

const sprout: Drawing = [
  fill(2, ...rays(50, 52, 34, 50, 7, -172, 164, 4)), 
  ...mass(3, blob('49,58! 44,44 28,34 6,34! 8,52 24,64 48,60!', 0.36), blob('49,60! 34,50 20,42 4,33! 4,72! 48,70!'), 3), ...mass(3, blob('51,46! 52,28 66,14 92,10! 92,32 78,46 53,50!', 0.36), blob('51,49! 66,34 78,22 94,9! 100,50! 60,60!'), 3),
  cutLine(8, curve('49,86 50,74 50,64')), fill(3, taper('49,88 50,66 50,45', [6, 5, 3.6])), ...mass(1, blob('6,98! 14,86 32,78 50,75 68,78 86,86 94,98!', 0.34), blob('60,70! 70,84 76,99! 100,99! 100,70!'), 3), fine(fill(0, oval(30, 90, 3, 1.8), oval(48, 84, 2.6, 1.6), oval(46, 93, 3, 1.8), oval(66, 91, 2.6, 1.6))),
];

const bloom = (x: number, y: number, s: number, t: number): Part[] => [
  ...times(5, (i) => { const d = place(blob('0,-4! -10,-15 -11,-27 -4,-33 0,-29! 4,-33 11,-27 10,-15', 0.36), x, y, s, t + i * 72); return mass(2, d, place(blob('3,-40! 5,-22 0,-4! 20,-4! 20,-40!'), x, y, s, t + i * 72), 2.2); }).flat(),
  cutLine(2, circle(x, y, 7 * s)), fill(1, circle(x, y, 7 * s)), fine(fill(0, ...times(5, (i) => circle(...polar(x, y, 11.6 * s, t - 90 + i * 72), 1.5 * s)))), fine(fill(0, circle(x - s, y - s, 2.6 * s))),
];
const loose = (x: number, y: number, s: number, t: number): Part[] => mass(2, place(blob('0,14! -9,4 -9,-9 0,-14 9,-9 9,4', 0.36), x, y, s, t), place(blob('2,-16! 4,0 0,15! 14,15! 14,-16!'), x, y, s, t));
const petals: Drawing = [...bloom(43, 42, 1.2, 0), ...loose(87, 58, 0.72, 40), ...loose(77, 86, 0.86, -58), ...loose(28, 91, 0.56, 72)];

const tulip: Drawing = [
  fill(3, taper('50,52 51,74 50,99', [4.6, 5, 6])), ...mass(3, blob('50,98! 34,90 22,72 20,48! 36,62 46,78!', 0.34), blob('20,47! 34,72 50,99! 20,99!'), 2.4), ...mass(3, blob('50,98! 66,92 80,76 84,54! 68,64 55,80!', 0.34), blob('84,53! 70,76 50,99! 90,99!'), 2.4),
  shade(-0.28, fill(2, blob('50,6! 62,16 68,30! 60,44! 40,44! 32,30! 38,16'))), ...mass(2, blob('28,8! 40,18 48,34 50,56! 36,55 25,43 23,26', 0.36), '', 2.6), ...mass(2, blob('72,8! 60,18 52,34 50,56! 64,55 75,43 77,26', 0.36), blob('73,6! 66,26 62,42 50,57! 80,57! 80,6!'), 2.6), fine(fill(0, blob('30,20! 28,30 32,42! 34,30', 0.34))),
];

const lp = (t: number, l: number, w: number, dark = false): Part[] => { const to = (d: string) => place(d, 50, 74, 1, t); const d = to(blob(`0,0! ${-w},${-l * 0.42} 0,${-l}! ${w},${-l * 0.42}`, 0.34)); return [cutLine(2.4, d), dark ? shade(-0.28, fill(2, d)) : fill(2, d), ...(dark ? [] : [on(d, shade(-0.28, fill(2, to(blob(`0,2! ${w * 0.3},${-l * 0.4} 0,${-l - 2}! 30,${-l}! 30,2!`)))))])]; };
const lotus: Drawing = [
  ...lp(-34, 56, 11, true), ...lp(34, 56, 11, true), ...lp(0, 66, 12, true).slice(0, 2), ...lp(-66, 50, 10), ...lp(66, 50, 10), ...lp(-46, 50, 11.4), ...lp(46, 50, 11.4), ...lp(-22, 53, 12), ...lp(22, 53, 12), ...lp(0, 54, 12.4), fine(fill(0, place(leaf(0, 0, 30, -90, 0.08), 47, 62))),
  ...mass(3, blob('0,78! 20,72 38,73 50,78! 62,73 80,72 100,78! 84,87 66,86 50,82! 34,86 16,87', 0.34), box(0, 81, 100, 20), 2.6), fill(3, box(16, 91, 68, 3), box(32, 96, 36, 3)),
];

const heart = 'M0 0C-3 -8 -19 -14 -21 -25C-23 -35 -8 -40 0 -29C8 -40 23 -35 21 -25C19 -14 3 -8 0 0Z';
const shamrock: Drawing = [
  fill(2, taper('49,48 54,72 70,96', [3, 4.6, 7])), ...[-45, 45, 135, 225].flatMap((t) => { const to = (d: string) => place(d, 50, 45, 1.13, t); return [...mass(2, to(heart), to('M0 2C2 -10 3 -20 0 -40L40 -40L40 2Z'), 3), fine(stroke(0, 1.6, to('M0 -7L0 -22'), to('M0 -12L-7 -20'), to('M0 -12L7 -20')))]; }),
];

const limbL = blob('40,62! 40,72! 26,72 17,66 14,56 14,40 18,35 23,40 23,54 28,61', 0.34);
const limbR = blob('60,50! 60,60! 74,60 83,54 86,44 86,28 82,23 77,28 77,42 72,49', 0.34);
const trunk = 'M38 92V18C38 1 62 1 62 18V92Z';
const cactus: Drawing = [
  ...mass(3, limbL, box(19, 30, 6, 30)), ...mass(3, limbR, box(82, 20, 8, 60)), ...mass(3, trunk, box(52, 0, 20, 100), 2.4), 
  cutLine(1.5, 'M45 14V92', 'M52 8V92'), fine(fill(0, ...([[41.4, 24], [48.6, 34], [41.4, 48], [48.6, 60], [41.4, 76], [57, 22], [57, 46], [57, 70], [18.6, 48], [81.6, 36], [48.6, 84]] as const).map(([x, y]) => place('M-2 -1.6L0 0L2 -1.6L0 2Z', x, y, 1.1)))),
  ...times(5, (i) => fill(2, place(leaf(0, 0, 10, -90 + (i - 2) * 34, 0.28), 50, 10))), ...times(3, (i) => fill(2, place(leaf(0, 0, 8, -90 + (i - 1) * 40, 0.28), 18.4, 37))), ...times(3, (i) => fill(2, place(leaf(0, 0, 8, -90 + (i - 1) * 40, 0.28), 81.8, 25))),
  ...mass(1, blob('0,97! 12,90 34,88 66,88 88,90 100,97! 84,99 16,99', 0.34), box(60, 86, 40, 20), 2), 
];

const palmLeaf = (points: string, teeth: number): Part[] => {
  const p = points.split(' ').map((w) => w.split(',').map(Number)) as unknown as [Point, Point, Point];
  const at = (t: number): Point => { const u = 1 - t; return [0, 1].map((k) => u * u * p[0][k]! + 2 * u * t * p[1][k]! + t * t * p[2][k]!) as unknown as Point; };
  const lower = times(teeth, (i) => { const t = 1 - (i + 0.5) / teeth; const [x, y] = at(t); const h = 15 * Math.sin(Math.PI * (0.16 + t * 0.7)); const lean = (p[2][0] - p[0][0]) * 0.05; return `${(x + lean).toFixed(1)},${(y + h).toFixed(1)}! ${at(t - 0.4 / teeth).map((v, k) => (v + (k === 1 ? h * 0.4 : 0)).toFixed(1)).join(',')}!`; });
  return [fill(3, blob(`${p[0].join(',')}! ${at(0.3).join(',')} ${at(0.65).join(',')} ${p[2].join(',')}! ${lower.join(' ')}`, 0.3))];
};
const palm: Drawing = [
  ...mass(2, circle(68, 44, 25)), cut(box(40, 53, 60, 2.4), box(40, 60, 60, 3)), 
  cutLine(3, taper('47,28 42,58 34,90', [7, 7, 11])), fill(1, taper('47,28 42,58 34,90', [7, 7, 11])), on(taper('47,28 42,58 34,90', [7, 7, 11]), cutLine(1.6, ...times(8, (i) => curve(`${30 + (7 - i) * 1.4},${34 + i * 7} ${40 + (7 - i) * 1},${37 + i * 7} ${50 + (7 - i) * 1},${33 + i * 7}`)))),
  ...['47,26 22,2 2,42', '47,26 76,0 94,38', '47,26 26,-14 6,14', '47,26 66,-14 90,12'].flatMap((d, i) => { const l = palmLeaf(d, 6); return [cutLine(2, l[0]!.d), ...(i < 2 ? l.map((q) => shade(-0.25, q)) : l)]; }), cutLine(2, circle(44, 30, 4), circle(52, 31, 4)), fill(1, circle(44, 30, 4), circle(52, 31, 4)),
  ...mass(0, blob('4,96! 14,88 34,85 58,88 80,96!', 0.34), blob('40,84! 46,97! 84,97! 80,84!'), 2.4), fill(3, box(0, 97, 100, 3), box(70, 91, 28, 2.6)), 
];

const hills: Drawing = [
  fill(2, ...rays(50, 52, 24, 44, 9, -180, 180, 4), 'M31 53A19 19 0 0 1 69 53Z'), ...mass(3, blob('0,60! 12,48 28,44 46,54 60,72! 60,92! 0,92!', 0.36), '', 3), shade(-0.28, fill(3, blob('30,44.4! 46,54 60,72! 40,72! 36,54!', 0.3))),
  ...mass(1, blob('30,80! 46,58 68,46 88,50 100,60! 100,92! 30,92!', 0.36), blob('76,46! 72,60 82,92! 100,92! 100,50!'), 3), ...mass(0, blob('0,74! 16,66 36,66 60,78 80,92! 0,92!', 0.36), '', 3), 
  on(blob('0,74! 16,66 36,66 60,78 80,92! 0,92!', 0.36), stroke(1, 2, curve('16,66 22,78 24,94'), curve('28,65 40,76 46,94'), curve('40,67 56,80 66,94'), curve('4,71 4,82 2,94'))), 
  ...([[80, 47, 1], [90, 51, 0.8]] as const).flatMap(([x, y, s]) => { const d = place(blob('0,-24! 5,-10 4,1 0,3 -4,1 -5,-10', 0.36), x, y, s); return [...mass(3, d, place(box(0, -30, 12, 40), x, y, s), 2)]; }), fill(3, box(0, 94, 100, 4)),
];

const cone = blob('36,40! 44,43 56,43 64,40! 70,58 82,76 98,92! 2,92! 18,76 30,58', 0.3);
const volcano: Drawing = [
  fill(0, blob('46,30 38,26 30,28 24,22 27,14 35,13 39,5 50,2 59,7 68,6 74,13 71,21 63,22 58,29 54,31', 0.36)), on(blob('46,30 38,26 30,28 24,22 27,14 35,13 39,5 50,2 59,7 68,6 74,13 71,21 63,22 58,29 54,31', 0.36), fill(1, blob('62,0! 58,12 64,18 54,22 50,34! 90,34! 90,0!'))),
  fill(2, ...([[22, 38, 3.4], [78, 34, 3.4], [14, 52, 2.2], [86, 48, 2.6]] as const).map(([x, y, r]) => circle(x, y, r))), ...mass(1, cone, blob('56,38! 62,56 58,70 70,92! 100,92! 100,38!'), 3),
  ...mass(2, blob('36,39.6! 44,43 56,43 64,39.6! 67,50 72,60 70,66 66,62 62,54 59,60 60,74 55,80 51,74 50,58 46,54 43,60 41,68 36,67 34,58', 0.32), blob('58,38! 60,60 54,82! 80,82! 80,38!'), 2), cut(oval(50, 39.6, 14.6, 3)), fill(2, oval(50, 40.2, 11, 1.6)),
  fill(3, box(0, 94, 100, 4)), ...([[10, 93, 0.9], [22, 94, 0.62], [90, 93, 0.9], [78, 94, 0.62]] as const).flatMap(([x, y, s]) => mass(3, place(polygon([[0, -22], [6, -10], [3.6, -10], [8, 0], [-8, 0], [-3.6, -10], [-6, -10]]), x, y, s), '', 2)),
];

const cloud = blob('20,58! 8,56 2,46 6,35 18,31 22,17 36,8 52,10 63,21 76,18 89,24 93,36 99,44 94,55 82,58!', 0.36);
const raindrop = (x: number, y: number, s: number): Part[] => { const to = (d: string) => place(d, x, y, s, 14); return mass(2, to(blob('0,-13! 6.6,1 4.6,8 0,10 -4.6,8 -6.6,1', 0.36)), to(blob('1,-14! 2,2 0,12! 10,12! 10,-14!'))); };
const rain: Drawing = [
  ...mass(0, cloud, blob('100,30! 86,44 66,42 58,48 40,44 22,48 0,44! 0,64! 100,64!')), fine(cutLine(2, curve('30,26 36,20 44,21'), curve('66,29 73,26 80,30'))),
  ...raindrop(24, 74, 1), ...raindrop(50, 74, 1), ...raindrop(76, 74, 1), ...raindrop(36, 91, 0.8), ...raindrop(62, 91, 0.8),
];

const arm = (t: number): Part[] => { const to = (d: string) => place(d, 50, 50, 1, t); return [stroke(0, 4.4, to('M0 -10L0 -47')), stroke(0, 3.8, to('M0 -26L-10 -36'), to('M0 -26L10 -36'), to('M0 -37L-7 -44'), to('M0 -37L7 -44')), fill(2, to('M0 -14L5 -21L0 -28L-5 -21Z'))]; };
const snowflake: Drawing = [
  ...times(6, (i) => fill(2, place('M0 -20L3.4 -25L0 -33L-3.4 -25Z', 50, 50, 1, 30 + i * 60))), ...times(6, (i) => arm(i * 60)).flat(), cutLine(2.4, polygon(times(6, (i) => polar(50, 50, 13, i * 60)))), fill(0, polygon(times(6, (i) => polar(50, 50, 13, i * 60)))), fill(1, polygon([[50, 50], polar(50, 50, 13, 0), polar(50, 50, 13, 60), polar(50, 50, 13, 120)])), fill(2, polygon(times(6, (i) => polar(50, 50, 5.6, i * 60)))),
];

const crest = blob('0,92! 4,62 16,36 38,17 62,11 84,19 95,36! 84,31 73,33 67,41 68,52 76,60 88,62! 76,72 60,70 50,62 46,74 58,84 78,88 100,86! 100,92!', 0.36);
const bigWave: Drawing = [
  ...mass(2, crest, blob('0,94! 12,70 28,46 50,32 66,28! 58,40 56,54 46,60 38,74 48,86 70,93!', 0.36)),
  ...mass(0, blob('16,36 38,17 62,11 84,19 95,36! 90,36 89,42! 84,37 80,41! 76,36 70,40! 68,33 62,36! 58,28 50,30! 46,25 38,30! 32,28 24,36!', 0.36), '', 2.2), fill(0, circle(94, 48, 2.6), circle(84, 50, 2), circle(76, 50, 1.6), circle(98, 28, 2)), fill(0, blob('56,68! 66,74 78,72 90,62! 96,72 100,76! 100,82! 80,84 64,80', 0.36)),
  on(crest, stroke(0, 2.4, curve('10,90 20,64 36,46 52,38'), curve('24,92 30,70 42,56 50,52'))), fill(3, box(0, 93, 100, 4)),
];

const horizon: Drawing = [
  fill(2, ...rays(50, 56, 33, 50, 11, -180, 180, 3.4), 'M22 56A28 28 0 0 1 78 56Z'), on('M22 56A28 28 0 0 1 78 56Z', shade(-0.28, fill(2, blob('62,24! 72,40 68,58! 90,58! 90,24!')))), cut(box(10, 44, 80, 1.8), box(10, 50, 80, 2.4)),
  fill(0, blob('4,38! 6,32 14,32 18,27 26,28 29,33 36,33 38,38!', 0.36), blob('66,28! 68,23 75,23 79,18 87,20 89,24 95,24 97,28!', 0.36)), ...mass(3, box(0, 58, 100, 7), box(72, 50, 40, 20)), fill(3, box(5, 68, 24, 4), box(71, 68, 24, 4), box(16, 75, 18, 3.6), box(66, 75, 18, 3.6)), fill(2, box(32, 68, 36, 4), box(37, 75, 26, 3.6), box(41, 82, 18, 3.2), box(45, 88, 10, 2.8)),
];

export const GARDEN: Record<string, Drawing> = {
  'sprout.vintage': sprout, 'petals.vintage': petals, 'tulip.vintage': tulip, 'lotus.vintage': lotus, 'shamrock.vintage': shamrock, 'cactus.vintage': cactus, 'palm.vintage': palm, 'hills.vintage': hills,
  'volcano.vintage': volcano, 'rain.vintage': rain, 'snowflake.vintage': snowflake, 'bigWave.vintage': bigWave, 'horizon.vintage': horizon,
};
