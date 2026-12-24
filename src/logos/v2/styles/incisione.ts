/** Drawn as with a burin: paper (first colour) and ink (second), all shadows made of lines that swell and fade. */
import { hash01 } from '../../../engine/rng';
import { CATALOGUE } from './incisione/index';
import { blob, curve, engrave, fill, fine, oval, place, polar, polygon, stroke, times, type Drawing, type Part, type Point } from '../pen';

const PAPER = 0;
const INK = 1;
const clamp = (v: number) => Math.max(0, Math.min(1, v));

/** A cluster of leaves: a scalloped edge, lit from the upper left. */
function clump(x: number, y: number, r: number, seed: number): Part[] {
  const bumps = Math.round(r * 0.75) + 4;
  const edge = blob(times(bumps * 2, (i) => {
    const a = (i / (bumps * 2)) * 2 * Math.PI;
    const k = r * (i % 2 === 0 ? 1.06 + hash01(seed, i) * 0.12 : 0.9);
    return `${(x + Math.cos(a) * k).toFixed(2)},${(y + Math.sin(a) * k * 0.86).toFixed(2)}${i % 2 === 0 ? '' : '!'}`;
  }).join(' '), 0.42);
  const count = Math.round(r / 0.95);
  const shade = engrave(edge, count, (i, t) => {
    const k = r * (1.02 - (i * 1.25) / r / 1.02);
    const a = -0.55 + t * 2.9;
    return [x + Math.cos(a) * k * 1.04, y + Math.sin(a) * k * 0.9];
  }, (px, py) => clamp(((px - x) * 0.5 + (py - y) * 0.95) / r * 1.1 + 0.12 + (hash01(seed, Math.round(px * 2), Math.round(py)) - 0.5) * 0.25), 0.95, 36);
  return [fill(PAPER, edge), stroke(INK, 0.75, edge), fine(fill(INK, shade))];
}

const TRUNK = blob('42,60 45,72 44,82 38,90 26,96! 40,95 47,97! 52,94 60,97! 64,95 77,96! 64,90 57,82 56,70 60,58', 0.34);
const TREE = (): Drawing => [
  fill(PAPER, TRUNK), stroke(INK, 0.9, TRUNK),
  fill(INK, engrave(TRUNK, 17, (i, t) => {
    const x = 40 + i * 1.35;
    const spread = 1 + Math.max(0, t - 0.45) ** 2 * 5;
    return [50.5 + (x - 51) * spread * 0.86 + Math.sin(t * 7 + i) * 0.5, 56 + t * 42];
  }, (x, y) => clamp((x - 43) / 14 + 0.12 + (y < 68 ? 0.5 : 0)), 1.15)),
  stroke(INK, 0.8, curve('12,97 24,96.6 36,98'), curve('60,98.4 76,97 90,97.4'), curve('30,99.6 48,99 58,99.8')),
  ...([[24, 53, 12], [77, 53, 12], [50, 56, 12], [37, 57, 10], [64, 57, 10], [14, 43, 11], [87, 43, 11], [31, 42, 13], [70, 42, 13], [50, 43, 13],
    [20, 29, 12], [81, 29, 12], [37, 27, 13], [64, 27, 13], [50, 30, 11], [31, 16, 10], [69, 16, 10], [50, 13, 12]] as const).flatMap(([x, y, r], i) => clump(x, y, r, i + 3)),
];

const pine = (x: number, y: number, s: number, seed: number): Part[] => {
  const rows = 7;
  const side = (way: number) => times(rows, (i) => {
    const k = (i + 1) / rows;
    const w = (3 + k * 14 + hash01(seed, i) * 2) * way;
    return [[x + w * s, y - (rows - i - 1) * 6.4 * s + 1.5 * s], [x + w * 0.42 * s, y - (rows - i - 1) * 6.4 * s - 0.6 * s]] as Point[];
  }).flat();
  const d = polygon([[x, y - rows * 6.6 * s - 4 * s], ...side(1), ...side(-1).reverse()]);
  const trunk = polygon([[x - 1.4 * s, y - s], [x + 1.4 * s, y - s], [x + 1.8 * s, y + 5 * s], [x - 1.8 * s, y + 5 * s]]);
  return [fill(INK, trunk, d), fine(fill(PAPER, engrave(d, 24, (i, t) => [x + (-18 + t * 20) * s, y + (4 - i * 2.05 - t * 4 + (t * 3) ** 2 * 0.2) * s], (px) => clamp((x - px) / (12 * s) + 0.25), 0.9 * s, 30)))];
};

const PEAK = polygon([[4, 80], [17, 62], [23, 57], [33, 40], [37, 36], [46, 17], [51, 8], [55, 13], [59, 24], [66, 33], [71, 45], [79, 53], [86, 66], [97, 80]]);
const DARK = polygon([[51, 8], [55, 13], [59, 24], [66, 33], [71, 45], [79, 53], [86, 66], [97, 80], [58, 80], [63, 70], [55, 62], [60, 50], [51, 42], [55, 30], [49, 22]]);
const GULLY = polygon([[37, 36], [42, 44], [38, 52], [44, 60], [38, 70], [42, 80], [22, 80], [30, 66], [27, 58], [33, 48]]);
const LAKE = oval(50, 82, 48, 10);
const MOUNTAIN = (): Drawing => [
  fill(PAPER, PEAK), stroke(INK, 1, PEAK),
  fill(INK, engrave(DARK, 46, (i, t) => [40 + i * 1.5 + t * 34, 4 + t * 80 - i * 0.2], (x, y) => clamp(0.62 + (x - 50) / 120 - (y - 40) / 260), 1.35, 70)),
  fine(fill(INK, engrave(DARK, 40, (i, t) => [100 - t * 52, 14 + i * 2.2 + t * 16], (x, y) => clamp((x - 50) / 60 - (y - 20) / 160 + 0.05) * 0.8, 0.8, 50))),
  fill(INK, engrave(GULLY, 30, (i, t) => [36 + i * 1.3 - t * 26, 34 + t * 50], (x, y) => clamp(0.35 + (x - 24) / 50 - (y - 50) / 180), 1, 50)),
  fine(fill(INK, engrave(PEAK, 24, (i, t) => [52 - i * 2.2 - t * 14, 10 + i * 2.8 + t * 12], (x) => clamp((x - 8) / 90) * 0.7, 0.7, 24))),
  fill(PAPER, polygon([[51, 8], [55, 13], [57, 20], [54, 24], [51, 20], [48, 27], [44, 22], [47, 15]])), stroke(INK, 0.8, polygon([[51, 8], [55, 13], [57, 20], [54, 24], [51, 20], [48, 27], [44, 22], [47, 15]])),
  fill(PAPER, LAKE),
  fill(INK, engrave(LAKE, 11, (i, t) => [t * 100, 74 + i * 1.75 + Math.sin(t * 25 + i * 2) * 0.35], (x, y) => clamp(0.95 - Math.abs(x - 58) / 52 + Math.sin(x * 0.7 + y * 3) * 0.35), 1.1, 90)),
  ...pine(12, 84, 0.62, 1), ...pine(22, 89, 0.82, 2), ...pine(88, 85, 0.66, 3), ...pine(77, 90, 0.86, 4), ...pine(94, 90, 0.5, 5),
];

/** A round bar between two points, shaded like a tube by short lines across it. */
function tube(ax: number, ay: number, bx: number, by: number, w: number): Part[] {
  const long = Math.hypot(bx - ax, by - ay);
  const [ux, uy] = [(bx - ax) / long, (by - ay) / long];
  const d = polygon([[ax - uy * w, ay + ux * w], [bx - uy * w, by + ux * w], [bx + uy * w, by - ux * w], [ax + uy * w, ay - ux * w]]);
  const count = Math.round(long / 1.55);
  return [fill(PAPER, d), stroke(INK, 0.95, d), fine(fill(INK, engrave(d, count, (i, t) => {
    const s = (i + 0.5) * 1.55;
    const across = (0.5 - t) * 2 * w;
    return [ax + ux * (s + (1 - (2 * t - 1) ** 2) * 1.1) - uy * across, ay + uy * (s + (1 - (2 * t - 1) ** 2) * 1.1) + ux * across];
  }, (x, y) => { const a = ((x - ax) * uy - (y - ay) * ux) / w; return clamp(a * 0.75 + 0.35); }, 1.05, 16)))];
}

const ARMS = blob('50,97 30,91 15,75 11,62! 4,67! 10,45! 26,59! 18.5,61 26,74 40,83 50,85 60,83 74,74 81.5,61 74,59! 90,45! 96,67! 89,62! 85,75 70,91', 0.36);
const swell = (y: number): Part[] => {
  const top = curve(`1,${y} 9,${y - 5} 17,${y} 25,${y - 5} 33,${y} 41,${y - 5} 50,${y} 59,${y - 5} 67,${y} 75,${y - 5} 83,${y} 91,${y - 5} 99,${y}`);
  return [stroke(INK, 1.1, top)];
};
const ANCHOR = (): Drawing => [
  ...tube(50, 24, 50, 88, 4.2), ...tube(25, 32, 75, 32, 3.4),
  fill(PAPER, oval(24, 32, 4.4), oval(76, 32, 4.4)), stroke(INK, 0.95, oval(24, 32, 4.4), oval(76, 32, 4.4)),
  fine(fill(INK, engrave(oval(24, 32, 4.4) + oval(76, 32, 4.4), 7, (i, t) => [18 + t * 64, 31 + i * 0.95], () => 0.8, 0.6, 80))),
  fill(PAPER, ARMS), stroke(INK, 1, ARMS),
  fill(INK, engrave(ARMS, 62, (i, t) => {
    const a = Math.PI * (0.02 + (i / 61) * 0.96);
    const r = 24 + t * 26;
    return [50 + Math.cos(a) * r * 1.02, 48 + Math.sin(a) * r];
  }, (x, y) => clamp((Math.hypot(x - 50, y - 48) - 31) / 15 + (x - 50) / 120), 1.15, 26)),
  stroke(INK, 5.4, oval(50, 14, 7.6)), stroke(PAPER, 3.6, oval(50, 14, 7.6)), stroke(INK, 0.8, curve('56,8.5 59.4,14 56,20 50,22.6')),
  // The rope, one twist after the other.
  ...times(34, (i): Part[] => {
    const at = ropeAt(i / 33);
    const next = ropeAt((i + 0.5) / 33);
    const turn = (Math.atan2(next[1] - at[1], next[0] - at[0]) * 180) / Math.PI;
    const d = place(oval(0, 0, 3.1, 1.75), at[0], at[1], 1, turn + 52);
    return ropeHidden(i / 33) ? [] : [fill(PAPER, d), stroke(INK, 0.8, d)];
  }).flat(),
];
function ropeAt(t: number): Point {
  const y = 22 + t * 66;
  return [50 + Math.sin(t * Math.PI * 3.1 + 0.55) * (15 - 3 * t), y];
}
function ropeHidden(t: number): boolean {
  const [x] = ropeAt(t);
  return Math.abs(x - 50) < 5.5 && Math.cos(t * Math.PI * 3.1 + 0.55) > 0;
}

/** One lock of a mane: a leaf with a bent tip. */
const lock = (long: number, wide: number, bend: number) => blob(`0,${-wide} ${long * 0.5},${-wide * 0.9 + bend * 0.4} ${long},${bend}! ${long * 0.55},${wide * 0.8 + bend * 0.55} 0,${wide}`, 0.36);
function mane(count: number, r0: number, long: number, wide: number, seed: number, from = 0, to = 360): Part[] {
  return times(count, (i): Part[] => {
    const deg = from + ((to - from) * (i + 0.5)) / count - 90;
    const a = (deg * Math.PI) / 180;
    const side = Math.cos(a) >= 0 ? 1 : -1;
    const l = long * (0.86 + hash01(seed, i) * 0.3) * (1 + 0.14 * Math.sin(a));
    const droop = side * l * 0.3 * (Math.sin(a) > 0.85 ? 0.2 : 1);
    const [x, y] = [50 + Math.cos(a) * r0 * 0.92, 47 + Math.sin(a) * r0 * 1.08];
    const d = lock(l, wide, droop);
    const strands = times(3, (k) => curve(`${l * 0.05},${(k - 1) * wide * 0.5} ${l * 0.45},${(k - 1) * wide * 0.42 + droop * 0.34} ${l * (0.84 - Math.abs(k - 1) * 0.14)},${droop * 0.78 + (k - 1) * 0.4}`));
    return [fill(PAPER, place(d, x, y, 1, deg)), stroke(INK, 0.8, place(d, x, y, 1, deg)), fine(stroke(INK, k3(i), ...strands.map((q) => place(q, x, y, 1, deg))))];
  }).flat();
}
const k3 = (i: number) => (i % 2 === 0 ? 0.75 : 0.55);

const FACE = blob('50,20 60,21 69,28 71,38 68,48 66,58 63,68 57,76 50,79 43,76 37,68 34,58 32,48 29,38 31,28 40,21');
const half = (points: string) => [points, points.split(' ').map((p) => { const bang = p.endsWith('!') ? '!' : ''; const [x, y] = p.replace('!', '').split(','); return `${100 - Number(x)},${y}${bang}`; }).join(' ')];
const both = (points: string) => half(points).map((p) => blob(p)).join('');
const lines = (points: string) => half(points).map((p) => curve(p)).join('');
const LION = (): Drawing => [
  ...mane(26, 25, 25, 4.6, 1), ...mane(24, 21, 21, 4.4, 2, 7.5, 367.5), ...mane(22, 17, 18, 4, 3),
  fill(PAPER, both('33,30 24,26 22,17 30,14 38,20')), stroke(INK, 0.9, both('33,30 24,26 22,17 30,14 38,20')), fill(INK, both('33,27 27,24 26.5,19 31,18 35,22')),
  fill(PAPER, FACE), stroke(INK, 0.9, FACE),
  // Shadow at the sides of the face, forehead and under the brow.
  fill(INK, engrave(FACE, 30, (i, t) => [28 + t * 44, 22 + i * 1.75 + Math.sin(t * Math.PI) * 5], (x) => clamp((Math.abs(x - 50) - 9.5) / 11) * 0.95, 1, 60)),
  fill(PAPER, blob('44,30 56,30 57,44 60,57 50,62 40,57 43,44')),
  stroke(INK, 0.8, lines('43.5,33 43.8,44 40,56'), lines('48,21 47.4,27 48.4,33'), lines('45,23 44,28 45,33')),
  // Eyes.
  fill(INK, both('45,43! 39,39.4 32.5,41! 35,45.6 41,46.4')), fill(PAPER, oval(38.6, 42.6, 2.1), oval(61.4, 42.6, 2.1)), fill(INK, oval(38.8, 42.6, 1.1), oval(61.2, 42.6, 1.1)),
  stroke(INK, 1.4, lines('46,39 39,35.4 31.5,37.6')),
  // Nose and muzzle.
  fill(PAPER, both('50,58 42,60 36.5,66 39,73 46,74 50,71')), stroke(INK, 0.9, lines('50,70 46,74 39,73 36.5,66')),
  fill(INK, blob('41,55! 50,53.4 59,55! 57,60 50,65.5! 43,60')), stroke(PAPER, 0.7, curve('44,56.4 50,55.4 56,56.4')),
  stroke(INK, 1.1, 'M50 65V70'), fill(INK, oval(42, 66, 0.55), oval(44, 69, 0.55), oval(40, 69, 0.55), oval(58, 66, 0.55), oval(56, 69, 0.55), oval(60, 69, 0.55)),
  fill(PAPER, blob('44,75 50,73 56,75 55,83 50,90! 45,83')), stroke(INK, 0.85, blob('44,75 50,73 56,75 55,83 50,90! 45,83'), 'M50 77V86', 'M47.3 77.5L48.3 83.5', 'M52.7 77.5L51.7 83.5'),
];

const LOAF = blob('6,66 10,50 26,39 50,35 74,39 90,50 94,66 88,76 68,80 50,81 32,80 12,76');
const SLASH = (x: number) => blob(`${x - 7},68 ${x - 9},58 ${x - 1},46 ${x + 9},40! ${x + 10},50 ${x + 3},62 ${x - 4},70!`);
const grain = blob('0,0 4.2,-6 3,-13 0,-17! -3,-13 -4.2,-6');
const ear = (x: number, y: number, turn: number, s: number, mirror = false): Part[] => [
  stroke(INK, 1.5, place(curve('0,30 1,12 0,-32'), x, y, s, turn, mirror)),
  ...times(9, (i): Part[] => {
    const [gx, gy, gt] = i === 8 ? [0, -36, 0] : [i % 2 === 0 ? 2 : -2, -Math.floor(i / 2) * 9, i % 2 === 0 ? 34 : -34];
    const to = (d: string) => place(place(d, gx, gy, 0.95, gt), x, y, s, turn, mirror);
    return [fill(PAPER, to(grain)), stroke(INK, 0.8, to(grain)), fine(stroke(INK, 0.6, to(curve('1.6,-3 2.2,-8 0.6,-14')), to(curve('0,-2 0.4,-8 0,-12')), to('M0 -17L0 -25')))];
  }).flat(),
];
const BREAD = (): Drawing => [
  ...ear(30, 40, -38, 0.92), ...ear(70, 40, 38, 0.92, true), ...ear(50, 36, 0, 0.94),
  fill(PAPER, LOAF), stroke(INK, 1.1, LOAF),
  fill(INK, engrave(LOAF, 26, (i, t) => {
    const y = 38 + i * 1.75;
    return [t * 100, y + ((t - 0.5) ** 2) * (30 - i * 1.6)];
  }, (x, y) => clamp((y - 52) / 26 + ((x - 50) / 70) ** 2 + (x - 50) / 160), 1.45, 90)),
  ...[24, 42, 60, 78].flatMap((x): Part[] => [fill(PAPER, SLASH(x)), stroke(INK, 0.95, SLASH(x)), fine(fill(INK, engrave(SLASH(x), 14, (i, t) => [x - 12 + t * 24, 42 + i * 2.2 - t * 5], (px, py) => clamp((px - x) / 14 + (py - 50) / 40 + 0.1), 0.9, 24)))]),
  fine(fill(INK, engrave(oval(50, 85, 46, 4), 4, (i, t) => [t * 100, 82.5 + i * 1.7], (x) => clamp(1 - Math.abs(x - 52) / 46), 1.2, 60))),
];

const CROWN = blob('12,80! 3,30! 26,52! 50,10! 74,52! 97,30! 88,80! 70,84 50,85.5 30,84', 0.3);
const WAVES = (): Drawing => [
  fill(PAPER, blob('0,62! 9,52 17,58 25,52 33,58 41,52 50,58 59,52 67,58 75,52 83,58 91,52 100,62! 86,86 50,94 14,86', 0.36)),
  ...[62, 72, 82].flatMap(swell),
  fill(INK, engrave(blob('2,64! 25,58 50,62 75,58 98,64! 84,85 50,92 16,85', 0.3), 20, (i, t) => [t * 100, 58 + i * 1.9 + Math.sin(t * 38 + Math.floor(i / 5) * 0) * 2.4], (x, y) => clamp(0.6 + Math.sin(x * 0.38 + 1) * 0.5 - (y - 60) / 90), 0.9, 110)),
];

const COG = polygon(times(12, (i): Point[] => [[-9, 39], [-6.5, 49], [6.5, 49], [9, 39]].map(([a, r]) => polar(50, 50, r!, i * 30 + a!))).flat());
const GEAR = (): Drawing => [
  fill(PAPER, COG), stroke(INK, 1.3, COG),
  // Turned metal: the light goes round it.
  fine(fill(INK, engrave(COG, 90, (i, t) => polar(50, 50, 27 + t * 24, i * 4), (x, y) => clamp(0.28 + Math.cos(Math.atan2(y - 50, x - 50) * 2 - 0.6) * 0.75), 1.5, 30))),
  fill(PAPER, oval(50, 50, 28)), stroke(INK, 1.2, oval(50, 50, 28)),
  fill(INK, engrave(oval(50, 50, 28), 9, (i, t) => polar(50, 50, 26 - i * 1.6, t * 360 - 160), (x, y) => clamp(((x - 50) + (y - 50)) / -34 + 0.35), 1.1, 90)),
  fill(PAPER, oval(50, 50, 11)), stroke(INK, 1.2, oval(50, 50, 11)), fill(INK, oval(50, 50, 6)),
];

/** Made one by one when they are first seen: all of them together would keep the page waiting. */
export const INCISIONE: Record<string, () => Drawing> = {
  ...Object.fromEntries(Object.entries(CATALOGUE).map(([id, e]) => [id, e.drawing])),
  'tree.incisione': TREE, 'mountain.incisione': MOUNTAIN, 'anchor.incisione': ANCHOR, 'lion.incisione': LION, 'wheat.incisione': BREAD, 'waves.incisione': WAVES,
  'crown.incisione': () => [
    fill(PAPER, CROWN), stroke(INK, 2.2, CROWN),
    fine(fill(INK, engrave(CROWN, 34, (i, t) => [2 + i * 2.9, 10 + t * 76], (x, y) => clamp((x - 42) / 60 + (y - 40) / 160), 2, 40))),
    fill(PAPER, oval(50, 10, 7), oval(4, 29, 6), oval(96, 29, 6)), stroke(INK, 2, oval(50, 10, 7), oval(4, 29, 6), oval(96, 29, 6)),
    fill(PAPER, blob('11,80! 30,84 50,86 70,84 89,80! 88,92! 70,96 50,97.5 30,96 12,92!')), stroke(INK, 2.2, blob('11,80! 30,84 50,86 70,84 89,80! 88,92! 70,96 50,97.5 30,96 12,92!')),
  ],
  'gear.incisione': GEAR,
};
