/** Money, honours and measure: coins, safe, temple, wreath, shield, lock, cap, medal, cup, hourglass, compasses. */
import { blob, box, curve, fill, fine, mirrored, oval, place, polar, stroke, times, type Drawing, type Part, type Point } from '../../pen';
import { ball, both, clamp, form, hatch, INK, limb, PAPER, poly, sym, taper, wire, type Tone } from './kit';

export const flip = (parts: readonly Part[]): Part[] => parts.map((p) => ({ ...p, d: mirrored(p.d), ...(p.inside === undefined ? {} : { inside: mirrored(p.inside) }) }));
/** Darkness of a pillar: a light band left of the middle, dark towards both edges. */
export const pillar = (cx: number, half: number, bias = 0.05): Tone => (x) => { const t = (x - cx) / half + 0.35; return clamp(bias + (t > 0 ? t * 0.8 : -t * 0.9)); };
/** Short marks from one circle to another. */
export const ticks = (cx: number, cy: number, from: number, to: number, count: number, start = -90) => times(count, (i) => {
  const [a, b] = [polar(cx, cy, from, start + (i * 360) / count), polar(cx, cy, to, start + (i * 360) / count)];
  return `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
});
export const star = (cx: number, cy: number, r: number, inner: number, points = 5, start = -90): Point[] => times(points * 2, (i) => polar(cx, cy, i % 2 === 0 ? r : inner, start + (i * 180) / points));
/** A star cut like a jewel: one half of each ray in the shade. */
export const cutStar = (cx: number, cy: number, r: number, inner: number, points = 5, start = -90, line = 0.9): Part[] => {
  const at = star(cx, cy, r, inner, points, start);
  return [fill(PAPER, poly(...at)), fill(INK, ...times(points, (i) => poly([cx, cy], at[i * 2]!, at[i * 2 + 1]!))), stroke(INK, line, poly(...at))];
};
/** A disc lying flat: its edge, ribbed, and its upper face. */
export const disc = (cx: number, y: number, rx: number, ry: number, high: number, how: { gap?: number; bias?: number } = {}): Part[] => [
  ...form(`M${cx - rx} ${y}L${cx - rx} ${y + high}A${rx} ${ry} 0 0 0 ${cx + rx} ${y + high}L${cx + rx} ${y}Z`, (x) => clamp((how.bias ?? 0.3) + ((x - cx) / rx) * 0.75 + (x < cx - rx * 0.7 ? 0.4 : 0)), { angle: 90, gap: how.gap ?? 2.3, thick: 1.6, step: high * 0.8 }),
  ...form(oval(cx, y, rx, ry), undefined),
];

const coin = (cx: number, y: number): Part[] => [...disc(cx, y, 20, 6.6, 5.4), ...(y < 34 || (cx > 50 && y < 64) ? [fine(stroke(INK, 0.7, oval(cx, y, 16.6, 5)))] : [])];
export const COINS = (): Drawing => [
  ...times(8, (i) => coin(24 + [0, 1, -1, 0.6, 0, 1.4, -0.6, 0][i]!, 86 - i * 8)).flat(), ...times(4, (i) => coin(76 + [0, -1.2, 0.8, 0][i]!, 86 - i * 8)).flat(),
  fine(hatch(oval(24, 30, 16, 4.6), (x) => clamp((x - 18) / 30), { angle: 0, gap: 1.5, thick: 1 })), fine(hatch(oval(76, 62, 16, 4.6), (x) => clamp((x - 70) / 30), { angle: 0, gap: 1.5, thick: 1 })),
  // One coin stands in front, with an ear of wheat on it.
  ...form(oval(54, 75, 22.4), (x, y) => clamp(0.3 + (x - 54) / 40 + (y - 75) / 40), { angle: 45, gap: 1.8, thick: 1.5 }), ...form(oval(52, 74, 22.4)), stroke(INK, 0.8, oval(52, 74, 19)), fine(stroke(INK, 0.9, ...ticks(52, 74, 19.6, 21.6, 44))),
  fine(hatch(oval(52, 74, 18.6), (x, y) => clamp((x + y - 122) / 34), { angle: 45, gap: 1.5, thick: 1.1, bend: 6 })),
  stroke(INK, 1.1, curve('52,90 52,80 52,66')), ...times(4, (i) => [-1, 1].flatMap((m) => form(place(blob('0,0! 4,-3 4.4,-7 1,-10! -1.6,-6 -1.8,-3'), 52 + m * 1.2, 83 - i * 5.6, 0.92, m * 30, m < 0)))).flat(), ...form(blob('52,56! 55,61 52,66! 49,61')),
];

const spoke = (a: number): Part[] => { const [p, q] = [polar(46, 48, 4, a), polar(46, 48, 17, a)]; return [...wire(2.4, `M${p[0].toFixed(1)} ${p[1].toFixed(1)}L${q[0].toFixed(1)} ${q[1].toFixed(1)}`), ...form(oval(...polar(46, 48, 18.6, a), 3), ball(...polar(46, 48, 18.6, a), 3), { angle: 40, gap: 1.2, step: 1.4 })]; };
export const VAULT = (): Drawing => [
  ...form(box(12, 90, 14, 8) + box(68, 90, 14, 8), () => 0.9, { angle: 0, gap: 1.4 }),
  ...form(poly([88, 6], [98, 12], [98, 88], [88, 93]), () => 0.9, { angle: 90, gap: 1.4, thick: 1.2 }),
  ...form(blob('4,6! 88,6! 88,93! 4,93!'), (x, y) => clamp(0.35 + (x + y - 100) / 160), { angle: 0, gap: 1.8, step: 8 }, 1.2),
  ...form(box(11, 13, 70, 73)), stroke(INK, 0.8, box(15, 17, 62, 65)),
  fine(hatch(box(15, 17, 62, 65), (x, y) => clamp((x + y - 96) / 74), { angle: 90, gap: 1.8, thick: 1.35, step: 8 })),
  fine(fill(INK, ...times(5, (i) => [7.6, 84.4].map((x) => oval(x, 14 + i * 17.8, 1.2))).flat())),
  // Corners of the panel, hinges, handle, dial.
  ...[[17, 19, 0], [75, 19, 90], [17, 80, 270]].flatMap(([x, y, t]) => form(place(blob('0,0! 13,0! 8,3 7,7 3,8 0,13!'), x!, y!, 1, t))),
  ...[24, 64].flatMap((y) => [...form(box(1, y, 12, 11), (_, py) => clamp((py - y) / 10), { angle: 0, gap: 1.3 }), stroke(INK, 0.8, `M1 ${y + 3.6}H13`, `M1 ${y + 7.4}H13`)]),
  stroke(INK, 5.6, oval(46, 48, 12.4)), stroke(PAPER, 3.6, oval(46, 48, 12.4)), ...times(5, (i) => spoke(i * 72 - 90)).flat(), ...form(oval(46, 48, 5.4), ball(46, 48, 5.4), { angle: 40, gap: 1.3, step: 1.6 }),
  ...form(oval(67, 71, 7)), fine(stroke(INK, 0.7, ...ticks(67, 71, 4.4, 6.4, 12))), fill(INK, oval(67, 71, 2)),
];

const shaft = (x: number): Part[] => [
  ...form(`M${x - 5} 38L${x + 5} 38L${x + 6} 82L${x - 6} 82Z`, pillar(x, 6, 0.24), { angle: 90, gap: 2, thick: 1.5, step: 5 }), ...form(box(x - 7, 82, 14, 3.4)), ...form(blob(`${x - 5},38! ${x - 8},33.6! ${x + 8},33.6! ${x + 5},38!`, 0.3), (px) => clamp((px - x + 3) / 9), { angle: 0, gap: 1.2 }), ...form(box(x - 8.6, 30.6, 17.2, 3.2)),
];
export const COLUMNS = (): Drawing => [
  fill(PAPER, box(10, 32, 80, 54)), fine(hatch(box(10, 32, 80, 54), () => 1, { angle: 0, gap: 1.5, thick: 1.35, step: 20 })), fill(INK, 'M43 86V56C43 50 57 50 57 56V86Z'),
  ...[14, 38, 62, 86].flatMap(shaft),
  ...form(box(3, 21.6, 94, 9.4), undefined, {}, 1.1), stroke(INK, 0.8, 'M3 25H97'), fine(stroke(INK, 0.9, ...times(13, (i) => { const x = 7 + i * 7; return `M${x} 25V31M${x + 1.6} 25V31M${x + 3.2} 25V31`; }))),
  ...form(poly([-1, 21.6], [50, -1], [101, 21.6]), undefined, {}, 1.1), ...form(poly([11, 19], [50, 2.6], [89, 19]), (x, y) => clamp(0.55 + (6 - y) / 30 + Math.abs(x - 50) / 90), { angle: 0, gap: 1.5, thick: 1.2, step: 8 }), ...form(oval(50, 12.8, 5)), ...cutStar(50, 12.8, 4, 1.7, 5, -90, 0.5).map(fine),
  ...[0, 1, 2].flatMap((i) => form(box(5 - i * 4, 85.4 + i * 4.6, 90 + i * 8, 4.6), (_, y) => (y > 87.4 + i * 4.6 ? 0.8 : 0), { angle: 0, gap: 1.5, thick: 1, step: 20 })),
];

/** A light leaf: one half shaded by cuts that run from the edge and die at the rib. */
export const bay = (x: number, y: number, long: number, wide: number, turn: number, cuts = 7, side = 1): Part[] => {
  const to = (d: string) => place(d, x, y, 1, turn);
  const d = to(blob(`0,0! ${long * 0.25},${-wide * 0.86} ${long * 0.55},${-wide} ${long * 0.84},${-wide * 0.44} ${long},0! ${long * 0.84},${wide * 0.44} ${long * 0.55},${wide} ${long * 0.25},${wide * 0.86}`, 0.3));
  const half = (t: number) => wide * Math.sin(Math.min(1, t * 1.02) * Math.PI) ** 0.62 * (t < 0.5 ? 0.98 : 1);
  return [fill(PAPER, d), fine(fill(INK, ...times(cuts, (i) => { const t = 0.12 + (0.8 * i) / cuts; const w = (long / cuts) * 0.62; return to(poly([long * t, side * half(t)], [long * t + w, side * half(t + w / long)], [long * t - wide * 0.55, side * 0.2])); }))), stroke(INK, 0.9, d, to(`M0 0L${long * 0.93} 0`))];
};
const sprayAt = (t: number): [number, number, number] => { const a = 104 - 168 * t; const [x, y] = polar(50, 47, 37, a); return [x, y, a - 90]; };
const spray = (): Part[] => [
  ...wire(1.5, curve(times(8, (i) => sprayAt(i / 7).slice(0, 2).map((v) => v.toFixed(1)).join(',')).join(' '))),
  ...times(7, (i) => { const [x, y, a] = sprayAt(0.1 + i * 0.132); const s = 1 - i * 0.035; return [...bay(x, y, 24 * s, 6.2 * s, a - 34), ...bay(x, y, 23 * s, 6 * s, a + 36), ...(i % 2 === 1 ? form(oval(...polar(x, y, 6, a + 90), 2.3), ball(...polar(x, y, 6, a + 90), 2.3), { angle: 40, gap: 1.2, step: 1.2 }) : [])]; }).flat(),
  ...(() => { const [x, y, a] = sprayAt(1); return bay(x, y, 17, 4.8, a); })(),
];
export const LAUREL = (): Drawing => [
  ...spray(), ...flip(spray()),
  ...form(blob('49,85! 60,88 68,98 73,104! 66,103 63,107! 56,96 50,89', 0.3), (x) => clamp((x - 50) / 18), { angle: 60, gap: 1.4 }), ...flip(form(blob('49,85! 60,88 68,98 73,104! 66,103 63,107! 56,96 50,89', 0.3), (x) => clamp(1 - (x - 50) / 18), { angle: 60, gap: 1.4 })),
  ...form(both('51,84! 60,76 70,78 69,87 60,90'), (x) => clamp(1 - Math.abs(x - 50) / 16), { angle: 0, gap: 1.3 }), ...form(oval(50, 84.4, 4.4, 4), ball(50, 84.4, 4.4), { angle: 90, gap: 1.2, step: 1.6 }),
];

const SHIELD = sym('50,0! 62,6 78,9 93,8! 94,34 88,62 73,84 50,100!', 0.3);
const FIELD = sym('50,9! 63,14 76,16 86,15.6! 86,36 81,58 69,76 50,90!', 0.3);
export const SHIELD_ = (): Drawing => [
  ...form(SHIELD, (x, y) => clamp((x - 40) / 60 + (y - 40) / 160), { angle: 20, gap: 1.8, thick: 1.4 }, 1.2),
  fine(fill(PAPER, both('90,13 88,13 88,15 90,15'))), ...form(FIELD), { ...fine(hatch(FIELD, (x, y) => (x > 50 ? clamp(0.6 + (y - 20) / 180) : clamp((34 - x) / 30 + (y - 40) / 120)), { angle: 0, gap: 1.9, thick: 1.6, bend: 5, step: 5 })) }, stroke(INK, 0.9, 'M50 9V90'),
  ...([[50, 4.6], [70, 11.4], [89.6, 11.6], [90, 34], [85, 60], [71.6, 80]] as const).flatMap(([x, y]) => (x === 50 ? [x] : [x, 100 - x]).flatMap((px) => [...form(oval(px, y, 1.9), undefined, {}, 0.8)])),
  // The boss, with its petals.
  ...times(8, (i) => form(place(blob('0,-8! 6,-14 5,-20 0,-25! -5,-20 -6,-14'), 50, 45, 1, i * 45), (x, y) => clamp(0.15 + (x - 50) / 50 + (y - 45) / 40), { angle: i * 45 + 90, gap: 1.9, thick: 1.4 })).flat(),
  ...form(oval(50, 45, 11), ball(50, 45, 11, 11, 0, 1.1), { angle: 45, gap: 1.5, bend: 3, step: 2 }, 1.1), ...form(oval(50, 45, 3.6), ball(50, 45, 3.6), { angle: 45, gap: 1.2, step: 1.4 }),
];

export const PADLOCK = (): Drawing => [
  ...limb('26,50 25,26 34,10 50,4 66,10 75,26 74,50', () => 6.6, { gap: 1.8, thick: 1.3, cover: 1.1 }, ), 
  ...form(sym('50,40! 80,40! 88,48 90,64 83,82 68,96 50,101', 0.32), (x, y) => clamp((x - 44) / 50 + (y - 64) / 60), { angle: 0, gap: 1.75, thick: 1.4, bend: 8 }, 1.2),
  stroke(INK, 0.8, sym('50,45! 78,45! 83,51 84.6,64 78.6,79 65,91 50,95.4', 0.32)),
  ...form(sym('50,37! 84,37! 84,44! 50,44!', 0.1), (x) => clamp((x - 40) / 50), { angle: 90, gap: 1.6 }),
  ...([[23, 54], [77, 54], [30, 80], [70, 80]] as const).flatMap(([x, y]) => form(oval(x, y, 2.4), ball(x, y, 2.4), { angle: 40, gap: 1.2, step: 1.4 })),
  ...form(sym('50,50 59,53 62,61 58,68 60,79 50,86'), undefined, {}, 1), fine(stroke(INK, 0.6, sym('50,52.4 57.4,55 59.8,61 55.6,68 57.4,77.4 50,83.4'))),
  fill(INK, 'M50 57A4.6 4.6 0 0 1 52.4 65.6L54 76H46L47.6 65.6A4.6 4.6 0 0 1 50 57Z'),
];

export const GRADCAP = (): Drawing => [
  ...form(blob('24,50! 24,72! 34,81 50,84 66,81 76,72! 76,50!', 0.3), (x) => clamp(0.35 + (x - 40) / 50), { angle: 90, gap: 1.6, thick: 1.4, bend: 2 }, 1.1), fine(stroke(INK, 0.8, curve('24,68 34,77 50,80 66,77 76,68'))),
  ...form(poly([50, 18], [101, 40], [50, 63], [-1, 40]), (x, y) => clamp((x + y * 1.4 - 100) / 70), { angle: 23, gap: 1.8, thick: 1.3, step: 6 }, 1.1), ...form(poly([-1, 40], [50, 63], [101, 40], [101, 43.6], [50, 67], [-1, 43.6]), () => 0.9, { angle: 90, gap: 1.4, thick: 1.1 }),
  ...wire(1.5, curve('50,39 68,42 84,47 88,54 88,64')), ...form(oval(50, 39.4, 4, 2.4), ball(50, 39, 4, 2.4), { angle: 0, gap: 1.1, step: 1.6 }),
  ...form(blob('85,68! 91,68! 94,88! 82,88!', 0.2), () => 0.85, { angle: 88, gap: 1.7, thick: 1.1 }), ...form(oval(88, 66, 3.6, 3.4), ball(88, 66, 3.6), { angle: 0, gap: 1.2, step: 1.4 }), stroke(INK, 0.9, 'M84.6 71.6H91.4'),
];

export const MEDAL = (): Drawing => [
  ...form(poly([18, -1], [40, -1], [60, 42], [44, 48]), (x, y) => clamp(0.15 + (y - 20) / 40 + x / 400), { angle: 65, gap: 1.6 }), fill(INK, poly([24, -1], [34, -1], [55, 43], [49, 46])),
  ...form(poly([82, -1], [60, -1], [40, 42], [56, 48]), (_, y) => clamp(0.3 + (y - 20) / 40), { angle: 115, gap: 1.6 }), fill(INK, poly([76, -1], [66, -1], [45, 43], [51, 46])), ...form(oval(50, 43, 5.4, 4), () => 0.6, { angle: 0, gap: 1.3 }),
  ...form(blob(times(48, (i) => polar(50, 71, i % 2 === 0 ? 30 : 28, i * 7.5).map((v) => v.toFixed(1)).join(',')).join(' ')), (x, y) => clamp((x + y - 112) / 34), { angle: 45, gap: 1.5, bend: 4 }, 1.1),
  ...form(oval(50, 71, 23.6), (x, y) => clamp(0.1 + (108 - x - y) / 44), { angle: 45, gap: 1.6, thick: 1.2, bend: 5 }), fine(fill(INK, ...times(32, (i) => oval(...polar(50, 71, 25.8, i * 11.25), 0.8)))),
  ...cutStar(50, 72, 18, 7.4),
];

const handle = (): Part[] => limb('74,14 90,8 100,18 94,34 82,42 70,48', taper(3, 2.4), { gap: 1.7, cover: 1.1 });
const CUP = sym('50,4! 78,4! 78,24 73,42 63,54 56,60! 50,60!', 0.32);
export const TROPHY = (): Drawing => [
  ...handle(), ...flip(handle()),
  ...form(sym('50,56! 55,56! 55,64 58,72 66,78! 50,78!', 0.3), pillar(50, 9, 0.1), { angle: 0, gap: 1.5, thick: 1.3, step: 2 }), ...form(oval(50, 63, 7, 2.8), ball(50, 63, 7, 3, 0.2), { angle: 0, gap: 1.2, step: 2 }),
  ...form(CUP, pillar(50, 26, 0), { angle: 90, gap: 1.75, thick: 1.6, step: 3 }, 1.1), ...form(blob('24.6,28! 38,31 62,31 75.4,28! 74,37! 60,40 40,40 26,37!', 0.3), undefined, {}, 0.9), fine(fill(INK, ...times(9, (i) => oval(30 + i * 5, 34.4 - Math.abs(i - 4) * 0.35, 1.2)))),
  ...form(oval(50, 4.6, 29, 5), undefined, {}, 1.1), ...form(oval(50, 4.8, 25, 3.4), () => 0.95, { angle: 0, gap: 1.2, thick: 1.1 }),
  ...form(poly([31, 78], [69, 78], [71, 94], [29, 94]), (x) => clamp(0.4 + (x - 40) / 50), { angle: 90, gap: 1.5, thick: 1.4 }, 1.1), ...form(box(39, 81.4, 22, 8.6)), fine(stroke(INK, 0.8, 'M42 84.4H58', 'M44.4 87.2H55.6')), ...form(box(25, 93, 50, 6), (_, y) => clamp((y - 93) / 5), { angle: 0, gap: 1.4 }, 1.1),
];

const post = (x: number): Part[] => [...limb(`${x},12 ${x},34 ${x},64 ${x},88`, (t) => 1.8 + 1.5 * Math.abs(Math.sin(t * Math.PI * 3)) ** 3, { gap: 1.7 }), ...form(oval(x, 50, 3.8, 2.2), ball(x, 50, 4, 2.2), { angle: 0, gap: 1.1, step: 1.4 })];
const GLASS = sym('50,12! 72,12! 75,26 68,38 56,46 52.6,50 56,54 68,62 75,74 72,88! 50,88!', 0.34);
export const HOURGLASS = (): Drawing => [
  ...form(GLASS, (x) => clamp((Math.abs(x - 49) - 13) / 12), { angle: 90, gap: 1.6, thick: 1.1, step: 3 }, 1.1),
  // Sand above, a thread of it, sand below.
  fill(INK, sym('50,31 60,28! 69,31! 66,38 56,45 51,50! 50,50!', 0.34)), fine(fill(PAPER, ...([[42, 34], [47, 37], [53, 34], [58, 36], [50, 41], [45, 41], [61, 33], [38, 33]] as const).map(([x, y]) => oval(x, y, 0.7)))), stroke(INK, 1.1, 'M50 48V72'),
  fill(INK, sym('50,68! 58,76 69,82 73,87! 50,87!', 0.3)), fine(fill(PAPER, ...([[46, 77], [52, 75], [56, 80], [49, 82], [41, 82], [62, 84], [35, 84.6], [54, 85]] as const).map(([x, y]) => oval(x, y, 0.7)))),
  fine(stroke(PAPER, 1.6, curve('31,19 30,26 34,33'))), stroke(INK, 0.8, curve('31.4,18 30.4,26 34.4,33')),
  ...[18, 82].flatMap(post), ...disc(50, 6, 40, 5, 5, { gap: 1.8 }), fine(stroke(INK, 0.7, oval(50, 6, 34, 3.6))), ...disc(50, 89, 40, 4.6, 5.4, { gap: 1.8 }).slice(0, 3), ...form(`M10 89A40 4.6 0 0 0 90 89L90 88.4L10 88.4Z`),
];

export const COMPASS = (): Drawing => [
  stroke(INK, 5, oval(50, 5, 6.4)), stroke(PAPER, 3, oval(50, 5, 6.4)), ...form(box(45.6, 10, 8.8, 7), pillar(50, 4.4, 0.2), { angle: 90, gap: 1.3, step: 3 }),
  ...form(oval(50, 58, 42), (x, y) => clamp((x + y - 96) / 44), { angle: 45, gap: 1.5, thick: 1.4, bend: 6 }, 1.2), ...form(oval(50, 58, 35.4), (x, y) => clamp(0.1 + (86 - x - y) / 30), { angle: 45, gap: 1.6, bend: 6 }, 1),
  stroke(INK, 0.8, oval(50, 58, 28.6)), fine(stroke(INK, 0.9, ...ticks(50, 58, 29.6, 33.4, 60))), stroke(INK, 1.6, ...ticks(50, 58, 29.2, 34, 8)),
  ...cutStar(50, 58, 19, 6.6, 4, -45), ...cutStar(50, 58, 28, 6.4, 4), ...form(oval(50, 58, 3.4)), fill(INK, oval(50, 58, 1.1)),
];

const legs = (): Part[] => [
  ...form(poly([47, 24], [55.6, 22], [80, 76], [75, 80]), (x, y) => clamp(0.5 + (x - 48 - (y - 24) * 0.46) / 9), { angle: 66, gap: 1.35, thick: 1.2 }, 1.05),
];
export const DIVIDERS = (): Drawing => [
  fine(stroke(PAPER, 1.2, 'M8 84C22 101 72 103 93 86')), 
  ...form(poly([24, 80], [27, 82], [19, 100]), () => 0.5, { angle: 60, gap: 1.3 }), ...form(poly([53, 24], [44.4, 22], [20, 76], [28, 80]), (x, y) => clamp(0.05 + (x - 42 + (y - 24) * 0.46) / 14), { angle: 114, gap: 1.35, thick: 1.2 }, 1.05), ...legs(),
  // The pencil in its clamp.
  ...form(poly([70, 62], [76, 59.4], [88, 88], [82, 91]), (x, y) => clamp(0.3 + (x - 72 - (y - 62) * 0.42) / 6), { angle: 67, gap: 1.6 }), ...form(poly([88, 88], [82, 91], [89, 100])), fill(INK, poly([86.9, 94.4], [84.9, 95.4], [89, 100])),
  ...form(poly([68, 68], [79, 63], [81.6, 69], [70.6, 74]), () => 0.75, { angle: -24, gap: 1.3 }), ...form(oval(84, 65, 3), ball(84, 65, 3), { angle: 40, gap: 1.2, step: 1.4 }),
  // The bow between the legs, the hinge, the grip.
  ...wire(1.8, curve('33,52 50,47 67,52')), ...form(oval(50, 48.4, 3.6, 4.4), () => 0.7, { angle: 90, gap: 1.2 }), 
  ...form(box(46.6, -1, 6.8, 14), pillar(50, 3.4, 0.3), { angle: 90, gap: 1.2, step: 3 }), ...form(oval(50, 21, 10.4), ball(50, 21, 10.4, 10.4, 0, 1.1), { angle: 45, gap: 1.5, bend: 3, step: 2 }, 1.1), ...form(oval(50, 21, 4)), stroke(INK, 1.3, 'M47.6 23.4L52.4 18.6'),
];
