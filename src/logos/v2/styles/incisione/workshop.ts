/** The workshop: tools, parts of engines, a wall, a crane, a mill. */
import { hash01 } from '../../../../engine/rng';
import { blob, box, curve, fill, fine, oval, place, polar, stroke, times, type Drawing, type Part, type Point } from '../../pen';
import { flip, pillar, ticks } from './honours';
import { ball, clamp, form, hairs, hatch, INK, limb, PAPER, poly, sym, taper, turned, wire, type Tone } from './kit';

/** A round bar bent into a ring: paper between two lines, ribs on the side away from the light. */
const hoop = (cx: number, cy: number, r: number, w: number, count: number, squash = 1): Part[] => [
  stroke(INK, w + 2.2, oval(cx, cy, r, r * squash)), stroke(PAPER, w, oval(cx, cy, r, r * squash)),
  fine(fill(INK, ...times(count, (i) => {
    const a = (i * 360) / count;
    const dark = Math.cos(((a - 45) * Math.PI) / 180);
    const [from, to] = dark > 0 ? [r + w / 2, r + w / 2 - w * (0.35 + 0.6 * dark)] : [r - w / 2, r - w / 2 + w * (0.2 - 0.6 * dark)];
    const [p, q, s] = [polar(cx, cy, from, a - 1.1 * (40 / r)), polar(cx, cy, from, a + 1.1 * (40 / r)), polar(cx, cy, to, a)];
    return poly(...[p, q, s].map(([x, y]): Point => [x, cy + (y - cy) * squash]));
  }))),
];
const wood = (cx: number, half: number): Tone => (x) => clamp(0.12 + ((x - cx) / half) * 0.7 + (x < cx - half * 0.7 ? 0.35 : 0));

const shear = (): Part[] => [
  ...limb('51,54 46,66 41,76', taper(4.4, 3.4), { gap: 1.7 }), ...hoop(36, 90, 12, 5, 26, 1.12),
  ...form(blob('45,58! 45,24 48.4,-10! 55,16 56.4,44 56,58!', 0.3), (x) => clamp((x - 48.6) / 8), { angle: 88, gap: 1.4, thick: 1.4, step: 8 }, 1.15), stroke(INK, 0.9, curve('49.4,-4 51,22 50.6,54')),
];
export const SCISSORS = (): Drawing => [...turned(flip(shear()), -17, 50, 50), ...turned(shear(), 17, 50, 50), ...form(oval(50, 50, 4.4), ball(50, 50, 4.4), { angle: 40, gap: 1.3, step: 1.6 }), stroke(INK, 1.1, 'M48 52L52 48')];

export const ANVIL = (): Drawing => [
  // The stump, with its rings, under the iron.
  ...form('M16 74L18 98C30 104 70 104 82 98L84 74Z', (x) => clamp(0.4 + Math.abs(x - 42) / 60), { angle: 90, gap: 2, thick: 1.7, step: 6 }, 1.15), ...form(oval(50, 74, 34, 6.6), undefined, {}, 1.1), fine(stroke(INK, 0.7, oval(50, 74, 29, 5), oval(50, 74, 23, 3.4))),
  ...form(blob('22,76! 24,68 36,64 40,56 38,48! 66,48! 65,56 69,64 80,68 82,75! 66,78.4 50,79.4 36,78.4', 0.32), (x, y) => clamp(0.3 + (x - 44) / 40 + (y - 62) / 60), { angle: 0, gap: 1.6, thick: 1.4 }, 1.15),
  ...form(blob('-4,24! 14,22 30,20! 97,20! 97,34! 82,36 70,42 66,50! 38,50! 32,42 18,38 6,32', 0.32), (x, y) => clamp((y - 25) / 22 + (x - 60) / 160), { angle: 0, gap: 1.7, thick: 1.5, bend: -2, step: 5 }, 1.2),
  ...form(poly([30, 20], [36, 14], [99, 14], [97, 20]), undefined, {}, 1.1), stroke(INK, 0.9, 'M30 20L31.6 27'), fine(fill(INK, box(84, 16, 5, 2.4), oval(78, 17.2, 1.4, 1))),
];

const BLADE = (() => { const teeth = times(25, (i): Point[] => [[3 + i * 2.72, 60 - i * 0.06], [4 + i * 2.72, 64.4 - i * 0.06]]).flat(); return poly([2, 46], [71, 30], [71, 58], ...teeth.reverse()); })();
export const SAW = (): Drawing => turned([
  ...form(BLADE, (x, y) => clamp(0.02 + (x - 40) / 60 + (y - 52) / 40), { angle: -8, gap: 1.75, thick: 1.2, step: 7 }, 1.1), fine(stroke(INK, 0.8, 'M6 49L68 35')),
  ...form(blob('66,30! 74,25 84,24 92,19 102,22 101,30 97,36 101,46 104,58 98,67 88,68 82,63 74,64 66,60!', 0.36), (x, y) => clamp(0.15 + (x - 74) / 36 + (y - 48) / 50), { angle: 78, gap: 1.6, thick: 1.3, bend: 4 }, 1.2),
  ...form(blob('81,36 88,34 91,42 92,52 88,57 82,54 78,46', 0.36), () => 1, { angle: 0, gap: 0.9, thick: 1.3 }), ...[[72, 36], [72, 52], [76, 44]].flatMap(([x, y]) => form(oval(x!, y!, 1.9), undefined, {}, 0.8)),
], -28);

const hexAt = (cx: number, cy: number, r: number, k: number, turn = 0): Point[] => times(6, (i) => { const [x, y] = polar(cx, cy, r, i * 60 + turn); return [x, cy + (y - cy) * k]; });
export const NUT = (): Drawing => {
  const top = hexAt(50, 36, 50, 0.62, 8);
  const low = top.map(([x, y]): Point => [x, y + 34]);
  const side = (i: number, dark: number) => form(poly(top[i]!, top[i + 1]!, low[i + 1]!, low[i]!), (x, y) => clamp(dark + (y - 70) / 120 + (x - 50) / 400), { angle: 90, gap: 1.7, thick: 1.5, step: 6 }, 1.2);
  return [
    ...side(0, 0.95), ...side(1, 0.5), ...side(2, 0.12), ...form(poly(...top), undefined, {}, 1.2), fine(hatch(poly(...top), (x, y) => clamp(Math.hypot((x - 50) / 42, (y - 36) / 26) > 1 ? 0.7 : 0), { angle: 20, gap: 1.6 })), ...form(oval(50, 36, 42, 26)),
    fine(hatch(oval(50, 36, 42, 26), (x, y) => clamp((x + y * 1.5 - 118) / 46), { angle: 28, gap: 1.8, thick: 1.1, step: 5 })),
    ...form(oval(50, 36, 25, 15.4), () => 1, { angle: 0, gap: 1.4, thick: 1.5, step: 8 }, 1.2), ...times(4, (i) => ({ ...stroke(PAPER, 1.5, curve(`${24},${34 + i * 5} 38,${24.6 + i * 5} 56,${23.6 + i * 5} 76,${35 + i * 5}`)), inside: oval(50, 36, 24.4, 14.8) })), stroke(INK, 1.2, oval(50, 36, 25, 15.4)),
  ];
};

export const PISTON = (): Drawing => turned([
  // The rod goes in from below.
  ...form(poly([43, 44], [57, 44], [59, 88], [41, 88]), (x) => clamp(0.1 + Math.abs(x - 47) / 12), { angle: 90, gap: 1.5, thick: 1.3, step: 6 }, 1.1), ...form(poly([47, 50], [53, 50], [54, 84], [46, 84]), () => 0.95, { angle: 90, gap: 1.3, thick: 1.2 }, 0.9),
  ...hoop(50, 98, 13, 7, 30), ...form(blob('32,93! 38,93! 38,103! 32,103!', 0.1) + blob('62,93! 68,93! 68,103! 62,103!', 0.1), () => 0.7, { angle: 0, gap: 1.4 }),
  ...form('M22 4L22 52C30 50 36 54 38 62L62 62C64 54 70 50 78 52L78 4Z', pillar(50, 28, 0.02), { angle: 90, gap: 1.75, thick: 1.6, step: 8 }, 1.2),
  ...[10, 18, 26].flatMap((y) => [...form(`M21 ${y}C34 ${y + 6} 66 ${y + 6} 79 ${y}L79 ${y + 4}C66 ${y + 10} 34 ${y + 10} 21 ${y + 4}Z`, undefined, {}, 1), fill(INK, `M21 ${y + 4}C34 ${y + 10} 66 ${y + 10} 79 ${y + 4}L79 ${y + 5.6}C66 ${y + 11.6} 34 ${y + 11.6} 21 ${y + 5.6}Z`)]),
  ...form(oval(50, 4, 28, 6.4), undefined, {}, 1.2), fine(hatch(oval(50, 4, 28, 6.4), (x) => clamp((x - 48) / 34), { angle: 0, gap: 1.5, thick: 1 })), ...form(oval(50, 45, 8, 7.4)), ...form(oval(50, 45, 5), () => 0.95, { angle: 45, gap: 1.2 }),
], 30);

export const WHEEL = (): Drawing => [
  ...times(10, (i) => turned(form(blob('47.4,46! 47,34 45.6,24 47,14! 53,14! 54.4,24 53,34 52.6,46!', 0.3), (x) => clamp(0.2 + (x - 48) / 7 * Math.cos(((i * 36 - 30) * Math.PI) / 180) + 0.1), { angle: 88, gap: 1.5, thick: 1.2, step: 5 }, 1), i * 36 + 18)).flat(),
  stroke(INK, 13, oval(50, 50, 42)), stroke(PAPER, 10.8, oval(50, 50, 42)), stroke(INK, 1, oval(50, 50, 44.6)), fine(fill(INK, ...times(80, (i) => { const a = i * 4.5; const dark = 0.5 + 0.5 * Math.cos(((a - 45) * Math.PI) / 180); return poly(polar(50, 50, 44.8, a - 0.9), polar(50, 50, 44.8, a + 0.9), polar(50, 50, 44.8 - 1.4 - 7 * dark, a)); }))),
  stroke(INK, 1, ...ticks(50, 50, 36.8, 44.4, 5, -90)), fine(fill(INK, ...times(10, (i) => oval(...polar(50, 50, 46.2, i * 36), 0.8)))),
  ...form(oval(50, 50, 11.6), ball(50, 50, 11.6, 11.6, 0.15, 1), { angle: 45, gap: 1.5, thick: 1.3, step: 2 }, 1.2), ...form(oval(50, 50, 7)), ...form(oval(50, 50, 4), () => 1, { angle: 45, gap: 1 }),
];

export const STEERINGWHEEL = (): Drawing => [
  ...[90, 210, 330].flatMap((a) => turned([...form(blob('46.4,44! 47.6,28 46,9! 54,9! 52.4,28 53.6,44!', 0.3), (x) => clamp(0.1 + (x - 47) / 8), { angle: 90, gap: 1.4, thick: 1.2, step: 6 }, 1.1), ...[17, 25, 33].flatMap((y) => form(oval(50, y, 1.5, 1.9), () => 1, { angle: 0, gap: 0.8 }, 0.7))], a + 90)),
  ...hoop(50, 50, 44.6, 8.4, 84), fine(stroke(INK, 0.8, ...[90, 210, 330].flatMap((a) => [-13, 13].map((b) => { const [p, q] = [polar(50, 50, 40.6, a + b), polar(50, 50, 48.8, a + b)]; return `M${p[0].toFixed(1)} ${p[1].toFixed(1)}L${q[0].toFixed(1)} ${q[1].toFixed(1)}`; })))),
  ...form(oval(50, 50, 14.6), ball(50, 50, 14.6, 14.6, 0.05, 1), { angle: 45, gap: 1.5, thick: 1.3, bend: 3 }, 1.2), ...form(oval(50, 50, 10)), fine(hatch(oval(50, 50, 10), ball(50, 50, 10, 10, 0.05, 1), { angle: 45, gap: 1.5, bend: -3, step: 2 })), stroke(INK, 0.8, oval(50, 50, 5.4)),
];

export const GAUGE = (): Drawing => [
  ...form(oval(50, 50, 50), (x, y) => clamp((x + y - 86) / 56), { angle: 45, gap: 1.7, thick: 1.5, bend: 8, step: 5 }, 1.2), ...form(oval(50, 50, 42.6), (x, y) => clamp(0.2 + (74 - x - y) / 34), { angle: 45, gap: 1.6, thick: 1.2, bend: 6, step: 5 }, 1.1), 
  stroke(INK, 1.1, ...times(41, (i) => { const a = 135 + i * 6.75; const [p, q] = [polar(50, 50, 38.4, a), polar(50, 50, i % 5 === 0 ? 38 : 35, a)]; return `M${p[0].toFixed(1)} ${p[1].toFixed(1)}L${q[0].toFixed(1)} ${q[1].toFixed(1)}`; })), stroke(INK, 2.6, ...times(9, (i) => { const [p, q] = [polar(50, 50, 38, 135 + i * 33.75), polar(50, 50, 31, 135 + i * 33.75)]; return `M${p[0].toFixed(1)} ${p[1].toFixed(1)}L${q[0].toFixed(1)} ${q[1].toFixed(1)}`; })),
  // The red zone, in ink; the needle; the small window.
  fill(INK, (() => { const a = times(8, (i) => polar(50, 50, 28, -12.4 + i * 8)), b = times(8, (i) => polar(50, 50, 24, -12.4 + i * 8)); return poly(...a, ...b.reverse()); })()), stroke(INK, 0.8, oval(50, 50, 22.4)),
  ...form(box(39, 72, 22, 8.4)), fine(stroke(INK, 0.9, 'M44.5 72V80.4M50 72V80.4M55.5 72V80.4')), fine(fill(INK, box(46.4, 73.6, 2, 5.2), box(51.8, 73.6, 2, 5.2), box(57.2, 73.6, 2, 5.2), box(40.8, 73.6, 2, 5.2))),
  ...turned([...form(poly([48, 62], [52, 62], [50.9, 14], [49.1, 14])), fill(INK, poly([50, 62], [52, 62], [50.9, 14], [50, 14]))], 44), ...form(oval(50, 50, 6.4), ball(50, 50, 6.4, 6.4, 0.1), { angle: 45, gap: 1.3, bend: 2, step: 1.8 }, 1.1),
];

export const SCREWDRIVER = (): Drawing => turned([
  ...form(poly([46.6, -26], [53.4, -26], [52.6, -14], [52.6, 40], [47.4, 40], [47.4, -14]), pillar(50, 3, 0.15), { angle: 90, gap: 1.15, thick: 1, step: 8 }, 1.15), stroke(INK, 0.8, 'M47.4 -14L52.6 -14'),
  ...form(blob('44,38! 56,38! 57,48! 43,48!', 0.2), pillar(50, 6, 0.2), { angle: 90, gap: 1.3, thick: 1.2 }, 1.1), stroke(INK, 0.9, 'M43.6 42L56.4 42'),
  ...form(blob('43,48! 57,48! 59,54 57,60 62,68 63,88 61,106 56,113 44,113 39,106 37,88 38,68 43,60 41,54', 0.34), (x) => clamp((x - 50) / 14 + 0.1), { angle: 90, gap: 1.6, thick: 1.4, step: 6 }, 1.2),
  ...[41, 47, 53, 59].map((x) => fill(INK, blob(`${x},70 ${x + 1.2},76 ${x + 1.2},98 ${x},104 ${x - 1.2},98 ${x - 1.2},76`))), stroke(INK, 0.9, curve('42,60 50,62 58,60')),
], 42, 50, 44);

const NAP = blob('12,10! 84,10! 87,20 84,34! 12,34! 9,22', 0.3);
export const PAINTROLLER = (): Drawing => [
  ...form(blob('12,36! 84,36! 84,60! 78,62 75,70 71,63 60,62 57,80 52,81 49,64 38,62 34,72 29,72 27,62 12,60!', 0.32), (x, y) => clamp((x - 50) / 60 + (y - 46) / 50), { angle: 90, gap: 1.9, thick: 1.2, step: 7 }, 1),
  stroke(INK, 5.6, 'M86 22H97V50H62V66'), stroke(PAPER, 3.4, 'M86 22H97V50H62V66'), fine(stroke(INK, 0.8, 'M98 24V51H63V66')),
  fill(PAPER, NAP), hairs(NAP, (x, y) => clamp(0.35 + (y - 18) / 18 + (x - 50) / 200), () => 80, { long: 4.4, gap: 2.7, thick: 1.4 }), stroke(INK, 1.2, NAP), ...form(oval(85, 22, 4.4, 12), (x, y) => clamp(0.4 + (y - 18) / 20), { angle: 0, gap: 1.5 }, 1.1), fill(INK, oval(85.4, 22, 1.4, 3)),
  ...form(blob('58,64! 66,64! 67,70 66,76 69,86 68,99 64,103 60,103 56,99 55,86 58,76 57,70', 0.32), (x) => clamp((x - 59) / 9), { angle: 90, gap: 1.5, thick: 1.4, step: 5 }, 1.2), stroke(INK, 0.9, 'M57.6 72H66.4'),
];

const BRISTLE = blob('28,42! 72,42! 74,20 72,4 66,-6! 62,-1 56,-9! 50,-3 45,-10! 40,-2 34,-7! 28,2 26,20', 0.3);
export const BRUSH = (): Drawing => turned([
  fill(PAPER, BRISTLE), hairs(BRISTLE, (x, y) => clamp(0.5 + (x - 50) / 50 + (y - 24) / 60), (x) => -90 + (x - 50) * 0.24, { long: 13, gap: 2.5, thick: 1.3 }), stroke(INK, 1.15, BRISTLE), fill(INK, blob('29,30! 34,20 38,27 44,12 50,25 56,14 61,26 67,18 71,30! 72,42! 28,42!', 0.3)),
  ...form(box(26, 40, 48, 18), (x) => clamp((x - 38) / 36), { angle: 90, gap: 1.6, thick: 1.4, step: 8 }, 1.2), stroke(INK, 0.9, 'M26 44L74 44', 'M26 54L74 54'), fine(fill(INK, ...times(6, (i) => oval(31 + i * 7.6, 49, 1.1)))),
  ...form(blob('28,58! 72,58! 68,66 58,72 55,84 58,100 57,112 50,117 43,112 42,100 45,84 42,72 32,66', 0.34), (x, y) => clamp(0.1 + (x - 50) / 14 - Math.max(0, 74 - y) / 60), { angle: 88, gap: 1.6, thick: 1.4, step: 6 }, 1.2), fill(INK, oval(50, 109, 2.6)),
], 38);

export const TAP = (): Drawing => [
  ...form(blob('58,104 53,97 58,86! 63,97', 0.36), (x) => clamp((x - 56) / 8), { angle: 90, gap: 1.4 }, 1.1),
  // Flange on the wall, body, spout.
  ...form(blob('2,30! 9,30! 11,36 11,60 9,66! 2,66!', 0.2), (_, y) => clamp((y - 34) / 34), { angle: 0, gap: 1.6 }, 1.15),
  ...form(blob('10,40! 26,40 32,36! 52,36! 62,38 70,48 71,62 71,72! 53,72! 53,64 49,58 40,59! 30,59! 24,56 10,56!', 0.34), (x, y) => clamp((y - 42) / 18 + (x > 54 ? (x - 58) / 12 : 0) * (y > 46 ? 1 : 0.3)), { angle: 0, gap: 1.6, thick: 1.45, step: 4 }, 1.2),
  ...form(blob('50.6,71! 73.4,71! 74,75 73.4,79! 50.6,79! 50,75', 0.2), pillar(62, 11, 0.2), { angle: 90, gap: 1.5 }, 1.15), ...form(box(16, 37, 6, 22), (_, y) => clamp((y - 42) / 16), { angle: 0, gap: 1.4 }, 1.05),
  ...form(poly([33, 26], [51, 26], [54, 38], [30, 38]), pillar(42, 11, 0.15), { angle: 90, gap: 1.5, thick: 1.4 }, 1.15), stroke(INK, 0.9, 'M31.4 32H52.6'), ...form(box(38, 10, 8, 16), pillar(42, 4, 0.2), { angle: 90, gap: 1.3, step: 5 }, 1.1),
  ...form(blob('12,5 18,2 28,6 36,4! 48,4! 56,6 66,2 72,5 72,11 66,14 56,11 48,13! 36,13! 28,11 18,14 12,11', 0.36), (x, y) => clamp((y - 6) / 9 + (x - 50) / 160), { angle: 0, gap: 1.4, thick: 1.3 }, 1.15), ...form(oval(42, 4.6, 6.6, 3.4), ball(42, 4.6, 6.6, 3.4, 0.1), { angle: 0, gap: 1.2 }, 1),
];

const brick = (x: number, y: number, w: number, seed: number, dark: number): Part[] => {
  const d = blob(`${x},${y + 0.6}! ${x + w * 0.5},${y} ${x + w},${y + 0.4}! ${x + w - 0.4},${y + 13.4}! ${x + w * 0.5},${y + 14} ${x + 0.4},${y + 13.6}!`, 0.2);
  return [...form(d, (px, py) => clamp(dark + (py - y - 6) / 26 + (px - x - w * 0.6) / (w * 2.4)), { angle: seed % 2 === 0 ? 0 : 58, gap: 1.8, thick: 1.4, step: 6 }, 1.15), fine(fill(INK, ...times(3, (i) => oval(x + w * (0.14 + hash01(seed, i) * 0.7), y + 2.6 + hash01(seed, i, 1) * 7, 0.8, 0.6))))];
};
const ROWS: [number, number, number[]][] = [[2, 80, [22, 30, 30, 14]], [2, 64.6, [14, 30, 30, 22]], [2, 49.2, [22, 30, 30]], [2, 33.8, [14, 30, 26]], [2, 18.4, [22, 24]]];
export const BRICKS = (): Drawing => [
  ...form(box(-1, 95.6, 102, 5), (x) => clamp((x - 20) / 80), { angle: 0, gap: 1.5 }),
  fill(PAPER, poly([1, 17], [49.6, 17], [49.6, 33], [74, 33], [74, 48], [86, 48], [86, 64], [99.6, 64], [99.6, 96], [1, 96])),
  ...ROWS.flatMap(([x, y, widths], r) => { let at = x; return widths.flatMap((w, i) => { const b = brick(at, y, w, r * 5 + i, [0.1, 0.55, 0.25, 0.7, 0.05][(r * 3 + i * 2) % 5]!); at += w + 1.6; return b; }); }),
  // A trowel stands on top of the wall.
  ...turned([...form(poly([60, -6], [76, 26], [60, 32], [44, 26]), (x) => (x > 60 ? 0.85 : 0.05), { angle: 60, gap: 1.6, thick: 1.2 }, 1.15), stroke(INK, 0.9, 'M60 -6L60 30'), stroke(INK, 5, 'M60 27L60 36'), stroke(PAPER, 2.8, 'M60 27L60 36'), ...form(blob('56.6,36! 63.4,36! 65,46 63.6,58 60,60 56.4,58 55,46', 0.32), wood(60, 5), { angle: 90, gap: 1.4, step: 5 }, 1.15)], 118, 70, 20).map((p) => ({ ...p, d: place(p.d, 9, -4, 0.94), ...(p.inside === undefined ? {} : { inside: place(p.inside, 9, -4, 0.94) }) })),
];

const lattice = (x0: number, y0: number, x1: number, y1: number, half: number, count: number, narrow = 1): string[] => {
  const l = Math.hypot(x1 - x0, y1 - y0); const [ux, uy] = [(x1 - x0) / l, (y1 - y0) / l];
  const at = (k: number, m: number) => { const w = half * (1 + (narrow - 1) * k) * m; return `${(x0 + (x1 - x0) * k - uy * w).toFixed(1)} ${(y0 + (y1 - y0) * k + ux * w).toFixed(1)}`; };
  return [`M${at(0, 1)}L${at(1, 1)}`, `M${at(0, -1)}L${at(1, -1)}`, ...times(count, (i) => `M${at(i / count, i % 2 === 0 ? 1 : -1)}L${at((i + 1) / count, i % 2 === 0 ? -1 : 1)}`)];
};
export const CRANE = (): Drawing => [
  ...form(blob('8,96! 14,91! 56,91! 62,96! 62,101! 8,101!', 0.1), (x) => clamp((x - 20) / 50), { angle: 90, gap: 1.7 }, 1.1),
  ...wire(1.1, 'M34 -4L4 18', 'M34 -4L70 18', 'M34 -4L96 18'), ...wire(2.1, ...lattice(34, 32, 34, 91, 6, 9)), ...wire(1.9, ...lattice(44, 21, 103, 21, 3.4, 11)), ...wire(1.9, ...lattice(-3, 21, 24, 21, 3.4, 5)), ...wire(2, 'M28 18L34 -5L40 18', 'M31 7H37'),
  ...form(box(-3, 22, 14, 15), (x, y) => clamp(0.4 + (x - 4) / 12 + (y - 30) / 30), { angle: 0, gap: 1.5, thick: 1.3 }, 1.1), stroke(INK, 0.9, 'M4 22V37'),
  ...form(box(24, 17, 21, 16), (x) => clamp((x - 32) / 18), { angle: 90, gap: 1.5 }, 1.1), fill(INK, poly([39, 20], [43.4, 20], [43.4, 27], [36, 27])), ...form(box(25, 32, 18, 4)),
  // Trolley, rope, hook, load.
  ...form(box(76, 24.6, 12, 4), () => 0.4, { angle: 0, gap: 1.3 }), ...wire(1.1, 'M79 28V54', 'M85 28V54'), ...form(poly([77, 52], [87, 52], [85, 60], [79, 60]), (x) => clamp((x - 78) / 9), { angle: 0, gap: 1.3 }), ...wire(1.9, curve('82,60 82,64 86,67 83,71 78,69')), ...wire(1, 'M81 70L66 80M81 70L97 80'),
  ...form(box(64, 80, 35, 6), (x) => clamp((x - 70) / 30), { angle: 0, gap: 1.4 }, 1.1), ...form(box(64, 86.6, 35, 6), (x) => clamp((x - 60) / 30), { angle: 0, gap: 1.4 }, 1.1),
];

export const NEEDLE = (): Drawing => [
  ...wire(2.1, curve('84,14 96,24 92,42 74,46 58,40 46,50 50,66 66,72 84,68 96,76 92,92 74,98 58,92')),
  ...turned([...form(blob('50,-26! 53.6,-22 54.4,-10 53.2,10 52,56 50,106! 48,56 46.8,10 45.6,-10 46.4,-22', 0.3), (x) => clamp((x - 49.6) / 5), { angle: 90, gap: 1.2, thick: 1, step: 7 }, 1.2), fill(INK, blob('50,-20 51.9,-15 51.4,-4 50,-1 48.6,-4 48.1,-15'))], 42, 50, 40),
  // The thread comes back through the eye.
  ...wire(2.1, curve('74,8 79,9.6 84,14')), 
  ...(() => { const b = ([x, y]: [number, number]) => oval(x, y, 2.4); return [...form(oval(24, 30, 18), (x, y) => clamp((x + y - 48) / 30), { angle: 45, gap: 1.6, thick: 1.4, bend: 4 }, 1.2), ...form(oval(24, 30, 13)), fine(hatch(oval(24, 30, 13), (x, y) => clamp((50 - x - y) / 22), { angle: 45, gap: 1.5, bend: 3 })), fill(INK, b([20, 26]), b([28, 26]), b([20, 34]), b([28, 34]))]; })(),
];

const weight = (x: number): Part[] => [...form(oval(x, 50, 22), ball(x, 50, 22, 22, 0.05, 1.15), { angle: 48, gap: 1.75, thick: 1.55, bend: 8, step: 4 }, 1.25), stroke(INK, 0.9, curve(`${x - 4},28.6 ${x - 9},50 ${x - 4},71.4`)), fine(fill(PAPER, place(blob('-2,0 0,-6 3,0 0,6'), x - 13, 41, 1.1, 30)))];
export const DUMBBELL = (): Drawing => turned([...weight(94), ...limb('26,50 40,50 60,50 74,50', (t) => 5 + 1.8 * Math.sin(Math.PI * t), { gap: 1.7, thick: 1.4 }), ...form(oval(73, 50, 3.4, 9), ball(73, 50, 4, 9, 0.2), { angle: 0, gap: 1.4 }, 1.1), ...form(oval(27, 50, 3.4, 9), ball(27, 50, 4, 9, 0.2), { angle: 0, gap: 1.4 }, 1.1), ...weight(6)], -32);

const sail = (a: number): Part[] => turned([
  ...form(poly([51.4, 28], [62, 28], [62, -20], [51.4, -20]), undefined, {}, 1), fine(stroke(INK, 0.8, 'M55 28L55 -20M58.6 28L58.6 -20', ...times(9, (i) => `M51.4 ${22.6 - i * 5.4}L62 ${22.6 - i * 5.4}`))), ...form(poly([48.4, 34], [51.6, 34], [51, -22], [49, -22]), (x) => clamp((x - 49) / 3), { angle: 90, gap: 1.1 }, 1),
], a, 50, 34);
export const WINDMILL = (): Drawing => [
  ...form(blob('8,100! 20,94 50,92 80,94 92,100! 50,103'), (x) => clamp((x - 30) / 60), { angle: 0, gap: 1.6 }, 1),
  ...form('M37 38L63 38L71 98C60 101 40 101 29 98Z', (x, y) => clamp(0.12 + (x - 46) / 24 + (y - 90) / 80), { angle: 0, gap: 1.8, thick: 1.3, step: 4 }, 1.15), fine(stroke(INK, 0.8, 'M36 60L41 60M34 68L40 68M42 74L48 74M33 82L38 82M40 53L45 53M35 91L40 91')),
  fill(INK, 'M44 99V88A6 6.4 0 0 1 56 88V99Z', box(47.4, 63, 5.2, 7)), stroke(INK, 0.9, 'M42.4 99V88A7.6 8 0 0 1 57.6 88V99', box(46, 61.6, 8, 9.8)), ...form(poly([25, 77], [75, 77], [75, 80], [25, 80]), (x) => clamp((x - 40) / 30), { angle: 0, gap: 1.2 }, 1), 
  ...form(sym('50,18 58,21 64,30 65.6,38.6! 50,40!', 0.34), (x, y) => clamp((x - 46) / 20 + (y - 30) / 40), { angle: 90, gap: 1.6, thick: 1.4 }, 1.15), ...[40, 130, 220, 310].flatMap(sail), ...form(oval(50, 34, 4.4), ball(50, 34, 4.4, 4.4, 0.2), { angle: 40, gap: 1.3, step: 1.6 }, 1.1),
];
