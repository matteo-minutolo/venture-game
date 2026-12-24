/** Flowers, fruit, buildings and the other things borne on a shield. */
import { circle } from '../../../geometry';
import { blob, box, curve, cut, cutLine, fill, fine, place, polar, polygon, shade, stroke, times, type Drawing, type Part, type Point } from '../../pen';
import { over } from './kit';

const PETAL = blob('-7,-6 -17,-17 -20,-32 -11,-42 0,-37! 11,-42 20,-32 17,-17 7,-6', 0.36);
const spun = (d: string, count: number, from: number, s = 1) => times(count, (i) => place(d, 50, 50, s, from + (i * 360) / count));
/** Five petals, five smaller ones, the seeds, and the green points between. */
export const ROSE: Drawing = [
  fill(1, ...spun(blob('-7,-28! -5,-40 0,-52! 5,-40 7,-28!'), 5, 36)),
  ...spun(PETAL, 5, 0, 1.1).flatMap((d) => over(0, d)),
  fine(cutLine(1.5, ...spun(curve('-10,-36 -14,-29 -11,-22'), 5, 0, 1.1), ...spun(curve('10,-36 14,-29 11,-22'), 5, 0, 1.1))),
  ...spun(PETAL, 5, 36, 0.58).flatMap((d) => over(0, d)),
  cut(circle(50, 50, 10.6)), fill(2, circle(50, 50, 8.4)), cut(circle(50, 50, 1.7), ...times(6, (i) => { const [x, y] = polar(50, 50, 5, i * 60); return circle(x, y, 1.3); })),
];

const VINE = blob('0,0 -10,3 -19,14! -23,3 -35,0! -28,-9 -33,-21! -20,-20 -14,-32! -6,-24 0,-36! 6,-24 14,-32! 20,-20 33,-21! 28,-9 35,0! 23,3 19,14! 10,3', 0.3);
const GRAPES_AT: Point[] = [[26, 44], [42, 42], [58, 42], [74, 44], [34, 56], [50, 55], [66, 56], [42, 69], [58, 69], [50, 82.6]];
export const GRAPES: Drawing = [
  stroke(1, 4.4, 'M50 34V2M50 4C44 0 38 0 34 3'), stroke(1, 2.6, 'M52 12C66 6 80 10 82 20C83 28 73 29 74 22C75 17 84 16 90 22'),
  ...GRAPES_AT.flatMap(([x, y]) => over(0, circle(x, y, 9.6))),
  fine(cutLine(1.7, ...GRAPES_AT.map(([x, y]) => curve(`${x - 5},${y - 1} ${x - 3.4},${y - 4.4} ${x},${y - 5.4}`)))),
  ...over(1, place(VINE, 50, 34, 0.86)),
  fine(cutLine(1.5, 'M50 33V10', 'M50 31L34 20', 'M50 31L66 20', 'M50 32L31 34', 'M50 32L69 34')),
];

/** Ten facets, and flames between the points. */
export const STAR: Drawing = [
  fill(1, ...spun(blob('-5,-20! -7,-29 -1,-37 0,-49! 5,-38 2,-30 5,-20!'), 5, 36)),
  ...times(5, (i): Part[] => {
    const [tip, left, right] = [polar(50, 50, 53, i * 72 - 90), polar(50, 50, 21, i * 72 - 126), polar(50, 50, 21, i * 72 - 54)];
    return [...over(0, polygon([tip, left, [50, 50], right])).slice(0, 1)];
  }).flat(),
  ...times(5, (i): Part[] => {
    const [tip, left, right] = [polar(50, 50, 53, i * 72 - 90), polar(50, 50, 21, i * 72 - 126), polar(50, 50, 21, i * 72 - 54)];
    return [{ ...fill(0, polygon([tip, left, [50, 50]])), swell: 0.15 }, shade(-0.3, fill(0, polygon([tip, [50, 50], right])))];
  }).flat(),
];

const merlons = (x: number, y: number, w: number, count: number, h = 6) => {
  const step = w / (count * 2 - 1);
  return times(count, (i) => box(x + i * step * 2, y - h, step, h + 0.4)).join('');
};
const courses = (x0: number, x1: number, y0: number, y1: number, step: number) => times(Math.floor((y1 - y0) / step), (r) => {
  const y = y0 + (r + 1) * step;
  return `M${x0} ${y}H${x1}${times(3, (i) => { const x = x0 + ((x1 - x0) * (i + (r % 2 === 0 ? 0.5 : 1))) / 3; return x < x1 ? `M${x.toFixed(1)} ${y}V${y + step}` : ''; }).join('')}`;
}).join('');
const slit = (x: number, y: number, h: number) => `M${x - 2.2} ${y}A2.2 2.2 0 0 1 ${x + 2.2} ${y}V${y + h}H${x - 2.2}Z`;
const flag = (x: number, y: number, h: number): Part[] => [stroke(0, 1.8, `M${x} ${y}V${y - h}`), fill(1, blob(`${x + 0.9},${y - h}! ${x + 7},${y - h + 1} ${x + 14},${y - h + 0.4}! ${x + 11},${y - h + 4}! ${x + 14},${y - h + 7.4}! ${x + 7},${y - h + 8} ${x + 0.9},${y - h + 7.6}!`))];
/** A gate between two towers, a third one behind, a banner on each. */
export const CASTLE: Drawing = [
  ...flag(50, 13, 17), ...flag(17, 33, 15), ...flag(83, 33, 15),
  fill(0, box(39, 24, 22, 40), box(36, 18.6, 28, 6), merlons(36, 19, 28, 4)),
  ...over(0, box(22, 58, 56, 38) + merlons(24, 58.4, 52, 6, 5.4)),
  ...[17, 83].flatMap((x) => over(0, box(x - 12, 44, 24, 52) + box(x - 15, 38, 30, 7) + merlons(x - 15, 38.4, 30, 4))),
  fill(0, box(1, 96, 98, 4)),
  fine(cutLine(1, courses(6, 28, 58, 95, 7), courses(72, 94, 58, 95, 7), courses(40, 60, 34, 47, 6))),
  cut(slit(17, 52, 9), slit(83, 52, 9), slit(50, 30, 8)),
  // The gate, with its grating half down.
  cut('M37 96.4V78A13 13 0 0 1 63 78V96.4Z'), stroke(1, 2, 'M42.5 71.6V86M50 67V88M57.5 71.6V86M38 77H62M37.6 83H62.4'),
  cutLine(1.6, 'M34 80A16 16 0 0 1 66 80'),
];

const PAN = 'M-15 0L15 0C13 9 7 12 0 12C-7 12 -13 9 -15 0Z';
/** The sword of justice holds up the beam. */
export const BALANCE: Drawing = [
  // Blade, guard, grip.
  fill(0, polygon([[50, -4], [54.6, 5], [54.6, 70], [45.4, 70], [45.4, 5]])), cutLine(1.4, 'M50 6V66'),
  // The beam, curling at the ends.
  ...over(1, blob('50,17 56,12 64,17 76,20 86,15 94,17 94,24 87,25 86,21! 78,27 64,25 57,22 50,25 43,22 36,25 22,27 14,21! 13,25 6,24 6,17 14,15 24,20 36,17 44,12')),
  fill(1, circle(50, 18, 5)), cut(circle(50, 18, 2)),
  stroke(0, 1.7, 'M15 24L2 53M15 24L28 53M85 24L72 53M85 24L98 53'),
  fill(1, place(PAN, 15, 53), place(PAN, 85, 53)), fine(cutLine(1.5, 'M4 56.6H26', 'M74 56.6H96')),
  ...over(1, blob('50,68 59,69 67,66 74,69 74,75 68,77 66,73! 58,77 50,77 42,77 34,73! 32,77 26,75 26,69 33,66 41,69')),
  fill(0, blob('46,78 54,78 53.4,85 54,92 46,92 46.6,85')), fine(cutLine(1.3, 'M46 81.4L54 80', 'M46 85L54 83.6', 'M46 88.6L54 87.2')),
  fill(1, circle(50, 97, 5.4)), cut(circle(50, 97, 1.9)),
];
