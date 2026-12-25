/** Things made by hand: tools, buildings, a bicycle, scales, a book. */
import { blob, box, curve, fill, fine, mirrored, oval, polar, stroke, times, type Drawing, type Part } from '../../pen';
import { ball, clamp, form, hatch, INK, limb, PAPER, poly, turned, wire } from './kit';

const HANDLE = blob('44.6,28! 55.4,28! 54.6,54 57.4,74 57,92 53,101 47,101 43,92 42.6,74 45.4,54', 0.3);
export const HAMMER = (): Drawing => turned([
  ...form(HANDLE, (x) => clamp(0.1 + (x - 44) / 15), { angle: 88, gap: 1.5, thick: 1.2, bend: 1, step: 6 }, 1.1),
  fine(stroke(INK, 0.7, curve('48,60 47,72 48,84'), curve('50.4,40 49.6,56 51,70 50,90'))), stroke(INK, 0.9, 'M43 90L57 90', 'M43.4 93L56.6 93'),
  ...form(blob('46,12! 32,9 17,13 5,24 0,38! 9,31 20,27 33,28 45,31!', 0.32), (x, y) => clamp((y - 14) / 20 + (30 - x) / 90), { angle: 8, gap: 1.6, bend: -7 }, 1.05), stroke(INK, 0.9, curve('30,14 18,18 8,28')),
  ...form(blob('43,10! 57,10! 60,14 70,15! 70,29! 60,30 57,34! 43,34! 41,22', 0.24), (_, y) => clamp((y - 13) / 19), { angle: 0, gap: 1.6 }, 1.05),
  ...form(blob('70,11! 86,11! 88,22 86,34! 70,34! 69,22', 0.24), (x, y) => clamp((y - 12) / 19 + (x - 78) / 60), { angle: 0, gap: 1.6 }, 1.05), stroke(INK, 0.9, 'M83 11.4L83 33.6'),
], 38);

const tower = (x: number, w: number, top: number, foot: number, roof: number): Part[] => {
  const body = `M${x - w} ${top}L${x + w} ${top}L${x + w} ${foot}Q${x} ${foot + w * 0.5} ${x - w} ${foot}Z`;
  const [l, r] = [x - w * 1.25, x + w * 1.25];
  const solid = poly([x - w, top], [x + w, top], [x + w, foot], [x, foot + w * 0.26], [x - w, foot]);
  const teeth = times(4, (i) => box(l + (i * 2 * (r - l)) / 7, top - 9, (r - l) / 7, 5)).join('');
  return [
    fill(PAPER, body), fine(hatch(solid, (px) => clamp(0.08 + ((px - x) / w) * 0.85), { angle: 0, gap: 1.75, thick: 1.2, step: 2.6 })), stroke(INK, 0.95, body),
    ...(roof > 0 ? [...form(poly([l - 0.6, top - 3], [x, top - 3 - roof], [r + 0.6, top - 3]), (px) => clamp(0.35 + (px - x) / w), { angle: 78, gap: 1.35, thick: 1.2 }, 0.95), stroke(INK, 1, `M${x} ${top - 3 - roof}L${x} ${top - 9 - roof}`), ...form(poly([x, top - 10 - roof], [x + 8, top - 7.6 - roof], [x, top - 5 - roof]), undefined, {}, 0.8)] : [...form(teeth, undefined, {}, 0.8)]),
    ...form(box(l, top - 4, r - l, 4.6), (px) => clamp(0.1 + (px - x) / w), { angle: 90, gap: 1.4, thick: 1 }, 0.9),
  ];
};
const slot = (x: number, y: number, h = 6): string => blob(`${x - 1.5},${y + h}! ${x - 1.5},${y + 1.5} ${x},${y - 0.6} ${x + 1.5},${y + 1.5} ${x + 1.5},${y + h}!`, 0.3);
const ROCK = blob('0,96! 5,84 16,78 30,75 50,77 70,74 85,78 95,85 100,96! 80,99 50,100 20,99', 0.3);
export const CASTLE = (): Drawing => [
  ...tower(50, 11, 32, 76, 22), ...tower(31, 7, 45, 78, 17), ...tower(70, 7, 42, 78, 17),
  ...form(ROCK, (x, y) => clamp(0.25 + (y - 78) / 26 + Math.sin(x * 0.55) * 0.35), { angle: 62, gap: 1.9, thick: 1.4 }, 1.05),
  ...form(poly([18, 60], [83, 60], [83, 82], [18, 82]), (_, y) => clamp(0.1 + (70 - y) / 40), { angle: 0, gap: 1.8, thick: 0.8, step: 20 }),
  ...form(times(9, (i) => box(18 + i * 7.65, 55.6, 3.8, 5)).join(''), undefined, {}, 0.8),
  fine(stroke(INK, 0.7, 'M30 66H36M34 70H40M62 65H68M66 72H72M60 77H66M31 76H37')),
  ...tower(12, 9.4, 52, 84, 0), ...tower(88, 9.4, 52, 84, 0),
  // The gate and its bridge.
  fill(INK, blob('42,85! 42,74 50,66 58,74 58,85!', 0.34)), fine(stroke(PAPER, 0.9, 'M46 72L46 85', 'M50 69L50 85', 'M54 72L54 85', 'M43 76L57 76', 'M43 81L57 81')), stroke(INK, 0.9, blob('39.4,85! 39.4,73 50,63 60.6,73 60.6,85!', 0.34)),
  ...form(poly([42, 85], [58, 85], [66, 99], [38, 99]), () => 0.5, { angle: 0, gap: 2, thick: 1 }),
  fill(INK, slot(50, 42, 7), slot(31, 52, 5), slot(70, 50, 5), slot(12, 62), slot(88, 62)),
];

const DECK = 'M-1 44C18 40 32 30 50 30C68 30 82 40 101 44L101 76L90 76A11.5 17 0 0 0 67 76L64 76A14 24 0 0 0 36 76L33 76A11.5 17 0 0 0 10 76L-1 76Z';
const under = (cx: number, rx: number, ry: number): Part[] => {
  const d = `M${cx - rx} 76A${rx} ${ry} 0 0 1 ${cx + rx} 76L${cx + rx - 5} 76A${rx} ${ry} 0 0 0 ${cx - rx + 1.6} ${76 - ry * 0.3}Z`;
  return form(d, () => 0.95, { angle: 90, gap: 1.35, thick: 1.3 }, 0.8);
};
const stones = (cx: number, rx: number, ry: number, count: number) => stroke(INK, 0.8, ...times(count, (i) => {
  const a = Math.PI + ((i + 0.5) / count) * Math.PI;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return `M${(cx + c * rx).toFixed(1)} ${(76 + s * ry).toFixed(1)}L${(cx + c * (rx + 4)).toFixed(1)} ${(76 + s * (ry + 4)).toFixed(1)}`;
}), curve(times(9, (i) => { const [x, y] = [cx + (rx + 4) * -Math.cos((i / 8) * Math.PI), 76 - (ry + 4) * Math.sin((i / 8) * Math.PI)]; return `${x.toFixed(1)},${y.toFixed(1)}`; }).join(' ')));
const pier = (x: number): Part[] => form(poly([x - 3.6, 58], [x + 3.6, 58], [x + 5, 79], [x - 5, 79]), (px) => clamp(0.1 + (px - x) / 6), { angle: 0, gap: 1.7 });
const RIVER = blob('-2,82 20,78 50,79 80,78 102,82 96,92 70,97 40,98 10,93', 0.3);
export const BRIDGE = (): Drawing => [
  ...form(RIVER, (x, y) => clamp(0.42 + Math.sin(x * 0.24 + Math.round(y / 1.9) * 2.3) * 0.62), { angle: 0, gap: 1.9, thick: 1.3, step: 2.6 }, 0.7),
  ...under(21.5, 11.5, 17), ...under(50, 14, 24), ...under(78.5, 11.5, 17),
  ...form(DECK, (x, y) => clamp(0.06 + (y - 44) / 70 + (x - 50) / 160), { angle: 0, gap: 1.9, thick: 1, bend: -3 }, 1.1),
  ...[21.5, 78.5].map((x) => stones(x, 11.5, 17, 10)), stones(50, 14, 24, 13), ...pier(34.5), ...pier(65.5),
  // Parapet.
  ...form('M-1 38C18 34 32 24 50 24C68 24 82 34 101 38L101 44C82 40 68 30 50 30C32 30 18 40 -1 44Z', undefined), stroke(INK, 0.8, ...times(14, (i) => { const x = 3 + i * 7.2; const y = 31.4 - Math.cos(((x - 50) / 50) * Math.PI) * 7.2; return `M${x.toFixed(1)} ${(y - 1.4).toFixed(1)}L${x.toFixed(1)} ${(y + 4.4).toFixed(1)}`; })),
  ...[2, 98].flatMap((x) => form(box(x - 3, 28, 6, 18), (px) => clamp((px - x + 2) / 5), { angle: 0, gap: 1.6 })), ...[2, 98].flatMap((x) => form(oval(x, 25.6, 3))),
];

const WHEELS = [[21, 68], [79, 68]] as const;
const FRAME = ['M21 68L41 68L35 42Z', 'M41 68L66 38L35.6 44', 'M79 68L64 32'];
export const BICYCLE = (): Drawing => [
  ...WHEELS.flatMap(([x, y]): Part[] => [
    ...wire(0.55, ...times(14, (i) => { const [px, py] = polar(x, y, 20, (i * 360) / 14 + 8); return `M${x} ${y}L${px.toFixed(1)} ${py.toFixed(1)}`; })).map((p) => (p.c === INK ? { ...p, line: 1.5 } : p)).map(fine),
    stroke(INK, 5, oval(x, y, 20)), stroke(PAPER, 3.2, oval(x, y, 20)), fine(stroke(INK, 0.6, oval(x, y, 19.4))), fine(stroke(INK, 1.3, ...times(10, (i) => { const [a, b] = [polar(x, y, 20.8, i * 9 - 12), polar(x, y, 18.4, i * 9 - 10)]; return `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`; }))),
    ...form(oval(x, y, 3)),
  ]),
  // Mudguards.
  ...wire(1.6, curve('-3,62 4,48 17,43 31,46'), curve('62,51 74,43 88,45 98,54')),
  // Chain, crank, frame.
  ...wire(1, 'M21 65.4L41 62', 'M21 70.6L41 74'),
  stroke(INK, 5, ...FRAME), stroke(PAPER, 3.1, ...FRAME), fine(stroke(INK, 0.7, 'M22 69L41 69', 'M36 44L41.4 67', 'M42 68L66 39.6', 'M79.6 67L65 33.4')),
  ...form(oval(41, 68, 6.4)), fine(stroke(INK, 0.8, oval(41, 68, 4))), fill(INK, oval(41, 68, 1.5)), ...wire(1.8, 'M41 68L47 80'), ...form(box(42.4, 79, 10, 3)),
  // Saddle, handlebar, lamp, basket.
  ...wire(2, 'M35.4 44L33.4 34'), ...form(blob('22,32 28,29 38,30 47,30 48,33 40,34 34,38 25,38'), (_, y) => clamp((y - 30) / 8), { angle: 0, gap: 1.4 }),
  ...wire(2.2, curve('64,33 62,25 66,20 60,17 53,20')), ...form(blob('48,18 54,17 55,21 49,22.6')),
  ...form(poly([69, 22], [93, 22], [89, 38], [73, 38]), () => 0.7, { angle: 62, gap: 2.1, thick: 0.9 }), fine(hatch(poly([69, 22], [93, 22], [89, 38], [73, 38]), () => 0.7, { angle: 118, gap: 2.1, thick: 0.9 })), ...form(blob('67.6,20.4! 94.4,20.4! 94.4,24! 67.6,24!', 0.1)),
];

const dish = (x: number, y: number): Part[] => [
  ...wire(0.8, `M${x} ${y - 32}L${x - 15} ${y}`, `M${x} ${y - 32}L${x + 15} ${y}`, `M${x} ${y - 32}L${x} ${y}`).map((p) => (p.c === INK ? { ...p, line: 2 } : p)),
  ...form(oval(x, y - 32, 2.2)),
  ...form(blob(`${x - 17},${y}! ${x + 17},${y}! ${x + 12},${y + 8} ${x},${y + 11.4} ${x - 12},${y + 8}`, 0.36), ball(x - 2, y + 2, 17, 11, 0.14, 1), { angle: 0, gap: 1.5, bend: 3 }), ...form(oval(x, y, 17, 2.6), () => 0.6, { angle: 0, gap: 1.2, thick: 0.8 }),
];
export const BALANCE = (): Drawing => [
  ...form(blob('24,96! 26,91 36,90 40,85 46,82! 54,82! 60,85 64,90 74,91 76,96! 50,99', 0.3), (x, y) => clamp((x - 34) / 46 + (y - 86) / 26), { angle: 0, gap: 1.6 }, 1.05), stroke(INK, 0.8, curve('36,90 50,92 64,90'), curve('40,85.4 50,87 60,85.4')),
  ...limb('50,84 50,66 50,46 50,20', (t) => 3.4 + 1.8 * Math.sin(Math.PI * Math.min(1, t * 2.1)) ** 2 + (t > 0.5 ? 0.3 : 0), { gap: 1.7, cover: 1.2 }), ...form(oval(50, 82, 6.6, 2.4), ball(50, 82, 7, 3, 0.2)), ...form(oval(50, 55, 6, 2.4), ball(50, 55, 6, 3, 0.2)),
  ...dish(15, 62), ...dish(85, 62),
  ...form(blob('50,17 60,15 70,21 80,23 88,20 91,25 86,29 78,29 68,28 58,24 50,26 42,24 32,28 22,29 14,29 9,25 12,20 20,23 30,21 40,15'), (_, y) => clamp((y - 19) / 9), { angle: 0, gap: 1.35, thick: 1.1 }, 1.05),
  ...form(oval(50, 20.6, 6.4), ball(50, 20.6, 6.4), { angle: 40, gap: 1.4, bend: 2, step: 2.4 }), fill(INK, oval(50, 20.6, 1.7)), ...form(blob('50,-3! 53,5 55,10 50,14.4 45,10 47,5', 0.3), ball(50, 8, 5, 8, 0.2), { angle: 0, gap: 1.4, step: 2 }),
];

const PAGE = 'M50 27C58 18 78 15 97 21L97 73C78 67 58 70 50 79Z';
const row = (y: number, from = 56, to = 91) => { const f = (x: number) => y - 6.4 * Math.sin(((x - 50) / 47) * Math.PI * 0.62) + ((x - 50) / 47) ** 2 * 0.6; return curve([from, (from * 2 + to) / 3, (from + to * 2) / 3, to].map((x) => `${x.toFixed(1)},${f(x).toFixed(1)}`).join(' ')); };
export const BOOK = (): Drawing => [
  // The cover, then the block of the pages seen from below.
  ...form(blob('-1,27! -1,85! 30,82 46,88 54,88 70,82 101,85! 101,27! 50,34', 0.2), () => 0.9, { angle: 0, gap: 1.3, thick: 1.2, step: 6 }, 1.1),
  ...form('M50 79C58 70 78 67 97 73L97 80C78 75 60 77 50 85C40 77 22 75 3 80L3 73C22 67 42 70 50 79Z', undefined, {}, 0.9), stroke(INK, 0.7, 'M50 81C59 72.4 78 69.4 97 75.2', 'M50 83C59 74.6 78 72 97 77.6', 'M50 81C41 72.4 22 69.4 3 75.2', 'M50 83C41 74.6 22 72 3 77.6'),
  ...form(PAGE, (x) => clamp(0.95 - (x - 50) / 9), { angle: 72, gap: 1.5, thick: 1.1 }, 1.05),
  ...form(mirrored(PAGE), (x) => clamp(1 - (50 - x) / 15), { angle: 108, gap: 1.5, thick: 1.1 }, 1.05),
  stroke(INK, 1.15, ...times(8, (i) => row(33 + i * 5.2, 59, i === 7 ? 78 : 92))),
  // On the left a rising sun for a picture, and its caption.
  stroke(INK, 1.15, mirrored(row(64.4, 59, 92)), mirrored(row(69.6, 64, 86))),
  stroke(INK, 0.9, 'M9 24.6C18 22 31 22.4 40 26.6L40 56.6C31 52.4 18 52 9 54.6Z'), fill(INK, 'M9 47C16 41 20 40 25 45C30 40 36 45 40 50L40 56.6C31 52.4 18 52 9 54.6Z'), ...form(oval(25, 36, 4)), stroke(INK, 0.9, ...times(9, (i) => { const [a, b] = [polar(25, 36, 6, 160 + i * 27.5), polar(25, 36, 9, 160 + i * 27.5)]; return `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`; })),
  // Ribbon.
  ...form(blob('50.6,79! 56,84 57,92 60,101! 56,98! 53,102! 53,92 50,86', 0.3), () => 0.8, { angle: 80, gap: 1.3 }),
];
