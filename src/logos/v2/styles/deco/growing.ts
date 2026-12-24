/** Plants, land, sky and water. */
import { blob, box, curve, cut, cutLine, fill, fine, oval, place, polar, polygon, stroke, times, type Drawing, type Part, type Point } from '../../pen';
import { band, clip, glory, ground, half, leaf, line, wedge, within } from './ruler';

const acorn: Drawing = (() => {
  const nutShell = blob('24,46! 76,46! 74,64 64,80 54,88 50,98! 46,88 36,80 26,64', 0.3);
  const cap = blob('16,42! 18,26 32,14 50,12 68,14 82,26 84,42! 50,46', 0.34);
  return [fill(0, blob('47,14! 47,6 52,0 58,-2! 60,2! 55,5 53,14!', 0.3)), ...[1, -1].flatMap((s) => { const d = place(blob('0,0! 6,-9 14,-9 16,-15 25,-15 28,-10 38,-10! 34,0 38,8 28,8 24,13 15,10 10,8'), 50 + 6 * s, 10, 1, -8, s < 0); return [fill(1, d), cutLine(1.4, place('M4 -1L32 -2', 50 + 6 * s, 10, 1, -8, s < 0))]; }),
    cut(within(cap, 50, 30, 1.09)), fill(0, cap), ...[0, 1, 2].flatMap((j) => times(6 + (j % 2), (i): Part => clip(cap, cut(band(50 + (i - 2.5 - (j % 2) / 2) * 13, 21 + j * 10, 4.6, 6, 0, 180), band(50 + (i - 2.5 - (j % 2) / 2) * 13, 21 + j * 10, 0, 2, 0, 180))))),
    ...times(7, (i): Part => clip(nutShell, fill(i % 2, polygon([[22 + i * 8.2, 49], [28.8 + i * 8.2, 49], [50 + (i - 3) * 4.4 + 1.5, 99], [50 + (i - 3) * 4.4 - 1.5, 99]])))),
  ];
})();

const pine: Drawing = [
  ...glory(50, 8, 9, 20, -170, -140, -110, -70, -40, -10), fill(1, polygon([[50, -4], [54, 4], [50, 12], [46, 4]])),
  ...([[14, 34, 15], [28, 54, 25], [44, 74, 35], [62, 92, 45]] as const).flatMap(([top, foot, w], k): Part[] => { const tier = polygon([[50, top - 2], [50 + w, foot], [50 - w, foot]]); return [cut(polygon([[50, top - 6], [50 + w + 2, foot + 2.6], [50 - w - 2, foot + 2.6]])), ...times(9, (i): Part => clip(tier, fill((i + k) % 2, wedge(50, top - 8, 0, 60, 90 + (i - 4) * (17.4 - k * 0.6), 14.4 - k * 0.6))))]; }),
  fill(0, box(45.6, 94.6, 8.8, 5), box(20, 101, 60, 2.4)),
];

const WING = blob('50,30! 60,20 78,16 104,36! 86,32 74,36 64,46 50,58!', 0.3);
const swallow: Drawing = [
  fill(0, half(WING)), cutLine(1.6, half(curve('58,36 68,28 82,26 97,34'))), fill(1, half(blob('62,51! 70,43 78,39 92,37.4! 82,46 74,53 60,61!', 0.3))),
  cutLine(2, half(curve('59,22 60.4,40 58,58 52,74'))), fill(0, blob('50,2! 54,9 58,18 58,42 54,62 50,72! 46,62 42,42 42,18 46,9', 0.32)), cut(blob('50,24! 54.6,30 53.6,48 50,60! 46.4,48 45.4,30')), fill(1, blob('50,28! 52.4,33 51.8,46 50,54! 48.2,46 47.6,33')), fill(1, polygon([[45, 17], [55, 17], [50, 23]])),
  fill(0, half(polygon([[51, 75], [55, 66], [61, 80], [82, 108], [57, 90]]))), fill(1, half(polygon([[51, 80], [55, 92], [64, 103], [51, 92]]))),
];

const SPROUT = blob('51.6,62! 53,40 68,24 96,16! 95,40 82,58', 0.34);
const sprout: Drawing = [
  ...glory(50, 34, 12, 36, -114, -102, -90, -78, -66), line(3, 'M50 86V56'), fill(0, half(SPROUT)), cut(half(within(SPROUT, 74, 40, 0.8))), fill(1, half(within(SPROUT, 74, 40, 0.66))), cutLine(1.5, half('M52 61L88 24'), half('M66 47V34'), half('M66 47L80 46'), half('M76 37V27')),
  ...[34, 25, 16, 7].map((r, i): Part => fill(i % 2, band(50, 96, r - 6, r, 180, 360))), fill(0, box(4, 97.6, 92, 2.4)),
];

const petals: Drawing = [
  ...times(8, (i): Part[] => { const [a, b] = [polar(50, 50, 16, i * 45 + 22.5), polar(50, 50, 46, i * 45 + 22.5)]; return [fill(1, leaf(...a, ...b, 9))]; }).flat(),
  ...times(8, (i): Part[] => { const p = (r: number) => polar(50, 50, r, i * 45); return [cut(leaf(...p(8), ...p(54), 20)), fill(0, leaf(...p(10), ...p(51), 16.4)), cut(leaf(...p(16), ...p(43), 9)), fill(1, leaf(...p(19), ...p(40), 5.4))]; }).flat(),
  cut(oval(50, 50, 14)), fill(0, oval(50, 50, 12)), cut(...times(12, (i) => oval(...polar(50, 50, 8.6, i * 30), 1.2)), oval(50, 50, 6)), fill(1, oval(50, 50, 4.4)),
];

const tulip: Drawing = [
  fill(0, half(blob('50,56! 30,54 20,36 24,4! 38,12 46,28'))), cut(half(blob('44,49! 32,46 26,34 28,14! 36,20 42,32'))), fill(1, half(blob('42,46! 33,42 29,32 30.4,19! 36,24 40,34'))),
  cut(leaf(50, 60, 50, -4, 29)), fill(0, leaf(50, 56, 50, -1, 24)), cutLine(1.6, 'M50 14V50', half('M46.6 24L48 48')), 
  line(3, 'M50 57V96'), fill(0, half(blob('51.4,95! 54,76 66,58 86,46! 84,68 72,88'))), cut(half(blob('57,90! 60,78 68,66 80,56! 78,70 70,82'))), fill(1, half(blob('60.6,85! 63,77 69,69 77,61.4! 75,71 69,79'))), fill(0, box(24, 97, 52, 2.4)),
];

const lotus: Drawing = [
  ...([[80, 48, 1], [54, 58, 0], [27, 66, 1]] as const).flatMap(([a, r, c]): Part[] => { const p = (k: number, off = 0): Point => { const [x, y] = polar(50, 74, k, off + a - 90); return [x, y]; }; return [cut(half(leaf(...p(2), ...p(r + 4), 21))), fill(c, half(leaf(...p(4), ...p(r), 17))), cut(half(leaf(...p(12), ...p(r - 10), 10))), fill(1 - c, half(leaf(...p(16), ...p(r - 14), 6)))]; }),
  cut(leaf(50, 78, 50, 0, 25)), fill(0, leaf(50, 75, 50, 5, 20)), cut(leaf(50, 68, 50, 17, 11.4)), fill(1, leaf(50, 64, 50, 23, 7)),
  cut(box(0, 76, 100, 30)), fill(0, box(8, 78, 84, 2.8)), fill(1, box(18, 84, 64, 2.6)), fill(0, box(28, 90, 44, 2.6)), fill(1, box(38, 96, 24, 2.4)),
];

const CLOVE = blob('0,-3! -15,-15 -20,-31 -11,-42 0,-34! 11,-42 20,-31 15,-15', 0.36);
const shamrock: Drawing = [
  fill(0, blob('49,46! 54,46! 57,70 68,92! 62,97! 51,72', 0.3)), cut(...times(4, (i) => place(CLOVE, 50, 43, 1.1, 45 + i * 90))),
  ...times(4, (i): Part[] => { const on = (d: string) => place(d, 50, 43, 1, 45 + i * 90); return [fill(0, on(CLOVE)), cut(on(within(CLOVE, 0, -25, 0.78))), fill(1, on(within(CLOVE, 0, -25, 0.64))), cutLine(1.7, on('M0 -4L0 -30'), on('M0 -16L-8 -26'), on('M0 -16L8 -26'))]; }).flat(), fill(0, polygon([[50, 38], [55, 43], [50, 48], [45, 43]])),
];

const [LEFT_ARM, RIGHT_ARM, STEM] = ['M23 44V56C23 66 30 68 48 68', 'M77 30V44C77 54 70 56 52 56', 'M50 18V100'];
const cactus: Drawing = [
  ...times(13, (i): Part => fill(1, wedge(50, 64, 31, i % 2 === 0 ? 48 : 42, -180 + i * 15, 5))), fill(1, band(50, 64, 0, 27, 180, 360)), cut(box(0, 64.6, 100, 40)),
  cutLine(17, LEFT_ARM, RIGHT_ARM), cutLine(24, STEM), stroke(0, 11.6, LEFT_ARM, RIGHT_ARM), stroke(0, 19, STEM), cutLine(1.6, 'M23 44V56C23 64 29 67 38 67.8', 'M77 30V44C77 52 71 55 62 55.8', 'M50 13V94', 'M45 16V94', 'M55 16V94'), cut(box(0, 94, 100, 30)), 
  ...[[50, 7], [23, 36], [77, 22]].map(([x, y]): Part => fill(1, polygon([[x! - 4, y! - 5], [x! - 1.4, y! - 2.4], [x!, y! - 7], [x! + 1.4, y! - 2.4], [x! + 4, y! - 5], [x! + 2.4, y! + 2], [x! - 2.4, y! + 2]]))), ...ground(95.6, 92),
];

const FRONDS = [['50,36! 53,18 66,2 84,-2! 74,8 64,22', 0, 'M52 32L78 3'], ['50,36! 64,20 84,18 101,34! 84,30 66,34', 1, 'M54 34L92 28'], ['50,37! 66,34 82,44 90,66! 76,52 62,44', 0, 'M54 38L84 56']] as const;
const palm: Drawing = [
  ...times(10, (i): Part => { const [y, w] = [38 + i * 5.2, 3 + i * 0.42]; return fill(i % 2, polygon([[50 - w, y], [50, y + 2], [50 + w, y], [50 + w + 0.3, y + 3.8], [50, y + 5.8], [50 - w - 0.3, y + 3.8]])); }),
  ...FRONDS.flatMap(([d, c, rib]): Part[] => [fill(c, half(blob(d))), cutLine(1.5, half(rib))]), cutLine(1.6, half('M72 0L70 14'), half('M64 6L64 20'), half('M80 16L78 32'), half('M90 22L86 32'), half('M68 20L68 34'), half('M74 37L70 50'), half('M83 46L77 56')), cut(half(oval(53.4, 39.4, 4.4))), fill(0, half(oval(53.6, 39.6, 3))),
  ...[30, 22, 14].map((r, i): Part => fill(i % 2, clipTop(r))), fill(0, box(4, 94, 92, 2.4)), fill(1, box(14, 98.6, 72, 2.2)),
];
function clipTop(r: number): string { return polygon([...times(13, (i): Point => { const a = Math.PI + (i * Math.PI) / 12; return [50 + r * 1.3 * Math.cos(a), 92.4 + r * 0.32 * Math.sin(a)]; }), ...times(13, (i): Point => { const a = -(i * Math.PI) / 12; return [50 + (r - 5) * 1.3 * Math.cos(a), 92.4 + Math.max(0, r - 5) * 0.32 * Math.sin(a)]; })]); }

const mound = (cx: number, r: number, c: number): Part[] => [cut(band(cx, 84, 0, r + 2.4, 180, 360)), ...times(Math.floor(r / 6.4), (i): Part => fill((i + c) % 2, band(cx, 84, Math.max(0, r - 4.4 - i * 6.4), r - i * 6.4, 180, 360)))];
const hills: Drawing = [
  fill(0, band(50, 38, 0, 11, 180, 360)), ...times(9, (i): Part => fill(i % 2, wedge(50, 38, 14, i % 2 === 0 ? 34 : 26, -164 + i * 18.5, 5))),
  ...mound(50, 46, 0), ...mound(17, 27, 1), ...mound(83, 27, 1), ...mound(50, 20, 0), cut(box(-20, 0, 9.4, 100), box(110.6, 0, 20, 100)), fill(0, box(-10, 86.4, 120, 2.8)), fill(1, box(4, 92, 92, 2.2)),
];

const CONE = blob('38,42! 62,42! 68,58 80,76 98,92! 2,92! 20,76 32,58', 0.26);
const volcano: Drawing = [
  ...times(13, (i): Part => clip(CONE, fill(0, wedge(50, 20, 0, 100, 90 + (i - 6) * 8.4, 6.2)))), cut(blob('41.6,40! 58.4,40! 58.8,50 64,60 64.4,72 60,74 57,66 55.4,68 55.4,86 50,93 44.6,86 44.6,62 42.4,62 40,68 36,66 37.6,56 41.4,48', 0.3)), fill(1, blob('44,40! 56,40! 56.4,51 61.6,61 62,70 60,70.6 57.6,62 53.4,64 53,85 50,89.6 47,85 46.6,58 42.4,58 40,64 38.8,64 40,57 43.8,49', 0.3)), cut(box(30, 38.8, 40, 1.8)), fill(0, box(35, 41.6, 9, 3), box(56, 41.6, 9, 3)),
  ...[[50, 1.8, 0], [57, 6, 1], [63, 12, 0], [69, 19, 1]].flatMap(([x, y, c]): Part[] => (x === 50 ? [fill(0, polygon([[50, -4], [53, 10], [51.4, 37], [48.6, 37], [47, 10]]))] : [stroke(c!, 2.8, half(curve(`${51 + (x! - 50) * 0.24},37! ${51 + (x! - 50) * 0.5},${y! + 9} ${x! + 3},${y!} ${x! + 12},${y! + 5} ${x! + 15},${y! + 17}!`)))])), fine(fill(1, half(oval(60, -2, 1.8)), half(oval(74, 5, 1.8)), half(oval(88, 40, 1.8)))), fill(0, box(-1, 94.4, 102, 2.6)),
];

const lobe = (cx: number, cy: number, r: number, c: number): Part[] => { const floor = polygon([[-20, -20], [120, -20], [120, 55], [-20, 55]]); return [clip(floor, cut(oval(cx, cy, r + 2.2))), ...times(Math.floor(r / 5.6), (i): Part => clip(floor, fill((c + i) % 2, `${oval(cx, cy, r - i * 5.6)}`))).flatMap((q, i): Part[] => [q, clip(floor, cut(oval(cx, cy, r - i * 5.6 - 3.8)))])]; };
const rain: Drawing = [
  ...lobe(50, 28, 28, 0), ...lobe(22, 42, 21, 0), ...lobe(78, 42, 21, 0), ...lobe(50, 46, 17, 0), cut(box(-10, 55, 120, 60)), fill(0, box(4, 57, 92, 2.8)),
  ...times(9, (i): Part => { const x = 14 + i * 9; const long = [14, 24, 18, 30, 36, 30, 18, 24, 14][i]!; return fill(i % 2, polygon([[x - 1, 63], [x + 1, 63], [x + 1, 55 + long], [x + 3, 60 + long], [x, 66 + long], [x - 3, 60 + long], [x - 1, 55 + long]])); }),
];

const snowflake: Drawing = times(6, (i) => { const on = (r: number, off: number): Point => { const a = i * 60 - 90; const [x, y] = polar(50, 50, r, a); const n = (a * Math.PI) / 180; return [x - Math.sin(n) * off, y + Math.cos(n) * off]; }; const v = (r: number, w: number, deep: number, t: number) => polygon([on(r, 0), on(r + deep, w), on(r + deep + t, w), on(r + t * 1.5, 0), on(r + deep + t, -w), on(r + deep, -w)]); return [
  fill(0, polygon([on(11, 1.6), on(43, 1.6), on(43, -1.6), on(11, -1.6)]), v(23, 11, 9, 3.6), v(33, 9, 8, 3.4)), fill(1, polygon([on(42, 0), on(47, 3.4), on(53, 0), on(47, -3.4)]), polygon([on(4, 0), on(12, 5.4), on(20, 0), on(12, -5.4)])), cut(polygon([on(9, 0), on(12, 2), on(15, 0), on(12, -2)])),
]; }).flat();

const comet: Drawing = (() => {
  const on = (u: number, v: number): Point => [30 + (u + v) * Math.SQRT1_2, 70 - (u - v) * Math.SQRT1_2];
  return [...[[0, 94], [6.6, 76], [-6.6, 82], [13.2, 56], [-13.2, 62], [19.8, 34], [-19.8, 40]].map(([v, long], i): Part => fill([0, 1, 1, 0, 0, 1, 1][i]!, polygon([on(0, v! - 2.2), on(long! - 5, v! - 2.2), on(long!, v!), on(long! - 5, v! + 2.2), on(0, v! + 2.2)]))),
    cut(oval(30, 70, 26)), line(2.2, oval(30, 70, 22.4)), fill(1, ...times(8, (i) => polygon([[30, 70], polar(30, 70, 7, i * 45 - 22.5), polar(30, 70, 15.4, i * 45 + 0), polar(30, 70, 7, i * 45 + 22.5)]))), cut(...times(4, (i) => polygon([[30, 70], polar(30, 70, 8, i * 90), polar(30, 70, 24, i * 90 + 45), polar(30, 70, 8, i * 90 + 90)]))), fill(0, ...times(4, (i) => polygon([[30, 70], polar(30, 70, 6, i * 90), polar(30, 70, 20, i * 90 + 45), polar(30, 70, 6, i * 90 + 90)]))),
    fine(fill(0, ...[[82, 60], [66, 84], [28, 24], [50, 12]].map(([x, y]) => polygon([[x!, y! - 4.6], [x! + 1.7, y!], [x!, y! + 4.6], [x! - 1.7, y!]])))),
  ];
})();

const CREST: Point[] = [[-8, 92], [6, 68], [22, 42], [46, 20], [72, 18], [92, 36], [90, 60], [74, 68], [64, 58]];
const curl = (s: number) => curve(CREST.map(([x, y], i) => `${(66 + (x - 66) * s - (i < 2 ? (1 - s) * (2 - i) * 6 : 0)).toFixed(1)},${(48 + (y - 48) * s + (i === 0 ? (1 - s) * 44 : 0)).toFixed(1)}`).join(' '));
const bigWave: Drawing = [
  ...[1, 0.82, 0.64, 0.46, 0.28].map((s, i): Part => stroke(i % 2, 5.2 - i * 0.5, curl(s))), cut(box(-20, 92, 140, 30)),
  ...[16, 11.4, 6.8].flatMap((r, i): Part[] => [fill(i % 2, band(92, 92, r - 3, r, 180, 360))]), fill(0, box(-6, 94, 114, 2.8)), fill(1, box(8, 99, 86, 2.2)),
];

const FLOW = (t: number): [number, number, number] => [50 + Math.sin(t * 5.4) * (6 + 17 * t), 46 + 50 * t ** 1.25, 2.6 + 44 * t ** 1.25];
const river: Drawing = [
  fill(0, band(50, 43, 0, 15, 180, 360)), cut(band(50, 43, 9.4, 11, 180, 360)), ...times(11, (i): Part => fill(i % 2, wedge(50, 43, 18, i % 2 === 0 ? 40 : 32, -172 + i * 16.4, 4))),
  cut(half(polygon([[60, 43], [84, 20], [110, 43]]))), fill(0, half(polygon([[62, 43], [83, 22.6], [83, 43]]))), fill(1, half(polygon([[85, 22.6], [102, 39], [102, 43], [85, 43]]))), fill(0, half(polygon([[53.6, 45.6], [104, 45.6], [104, 48], [55, 48]]))),
  ...times(5, (k): Part => { const edge = (off: number) => times(25, (i): Point => { const [x, y, w] = FLOW(i / 24); return [x + (off - 0.5) * w, y]; }); return fill(k % 2 === 0 ? 0 : 1, polygon([...edge(k * 0.2 + 0.03), ...edge(k * 0.2 + 0.17).reverse()])); }),
  ...[[58, 0], [68, 1], [80, 0]].map(([y, c]): Part => { const [l, r] = [c === 0 ? 0 : 6, c === 0 ? 100 : 94]; const t = ((y! - 46) / 50) ** 0.8; const [x, , w] = FLOW(t); return fine(fill(c!, polygon([[l, y!], [Math.max(l, x - w / 2 - 6), y!], [Math.max(l, x - w / 2 - 7), y! + 2.2], [l, y! + 2.2]]), polygon([[Math.min(r, x + w / 2 + 7), y!], [r, y!], [r, y! + 2.2], [Math.min(r, x + w / 2 + 8), y! + 2.2]]))); }),
];

export const DECO_GROWING: Record<string, Drawing> = { acorn, pine, swallow, sprout, petals, tulip, lotus, shamrock, cactus, palm, hills, volcano, rain, snowflake, comet, bigWave, river };
