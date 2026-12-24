/** Rooster, bee and octopus. */
import { blob, curve, fill, fine, flatten, mirrored, oval, stroke, times, type Drawing, type Part } from '../../pen';
import { ball, both, clamp, form, ground, hairs, hatch, INK, limb, lines, lock, PAPER, sym, taper, wire } from './kit';

const flip = (parts: readonly Part[]): Part[] => parts.map((p) => ({ ...p, d: mirrored(p.d), ...(p.inside === undefined ? {} : { inside: mirrored(p.inside) }) }));

const plume = (t: number) => 0.4 + 5 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)) ** 0.7;
const COMB = blob('60,15 54,9 58,4 62,8! 61,-1 65,-4 69,4! 71,-5 76,-4 76,4! 81,-2 85,2 82,10 78,16 68,18', 0.36);
const WATTLE = blob('74,26 80,27 82,35 78,41 73,37 72,30');
export const ROOSTER = (): Drawing => [
  // The tail: long curved plumes, the longest last.
  ...['34,64 20,66 8,74 2,84', '34,60 18,58 4,64 -4,76', '35,56 20,46 4,48 -6,60', '36,54 24,36 10,30 -4,38', '38,53 32,30 20,16 4,18', '41,52 42,30 34,12 20,4'].flatMap((d) => limb(d, plume, { gap: 2.8, cover: 1.5, thick: 1 })),
  ...limb('46,78 46,86 44,95', taper(4, 1.5, 0.6), { gap: 1.5 }), ...limb('58,76 60,86 60,95', taper(4, 1.5, 0.6), { gap: 1.5 }),
  ...[44, 60].flatMap((x) => wire(2, `M${x + 12} 98L${x} 95L${x - 8} 98`, `M${x} 95L${x + 5} 101`)),
  ...form(blob('28,54 38,46 54,38 66,38 74,48 74,62 66,75 54,82 42,80 32,70'), ball(54, 58, 24, 22, 0.02, 1.1), { angle: 40, gap: 1.8, bend: 6 }, 1.05),
  // The wing: coverts over the long feathers.
  ...times(5, (i) => lock(54 - i * 1.4, 68 - i * 3.6, 25 - i, 3.2, 172 + i * 4, -2, 2)).flat(),
  ...form(blob('60,52 64,60 58,69 48,68 42,60 46,52 54,49'), ball(52, 58, 13, 12, 0.1), { angle: 120, gap: 1.6, bend: 4 }),
  // Hackle.
  ...times(4, (i) => lock(54 + i * 5.2, 34 - Math.abs(i - 2) * 1.2, 21, 3.8, 124 - i * 15, 2 - i, 2)).flat(), ...times(4, (i) => lock(58 + i * 5, 24, 19, 3.8, 120 - i * 15, 2 - i, 1)).flat(),
  ...form(COMB, () => 0.8, { angle: 75, gap: 1.6 }), ...form(WATTLE, () => 0.85, { angle: 80, gap: 1.5 }),
  ...form(blob('62,14 70,11 78,14 81,20 78,27 70,30 62,27 59,20'), ball(68, 20, 11, 10, 0.02), { angle: 30, gap: 1.5, bend: 3 }),
  ...form(blob('78,14! 86,15 93,22! 86,22.6 88,26! 82,26 78,24!'), ball(83, 18, 9, 7, 0.1), { angle: 20, gap: 1.4 }), fill(INK, oval(72, 19, 2.3)), fill(PAPER, oval(71.4, 18.2, 0.7)), stroke(INK, 0.8, curve('67.6,17 71,14.6 75,16')),
  ground(101, 28, 84),
];

const ABDOMEN = sym('50,46 60,48 66,57 67,69 63,82 56,92 50,99!');
const THORAX = sym('50,24 58,25 64,31 65,39 60,46 50,48');
const wing = (): Part[] => [
  ...form(blob('56,40 66,44 80,52 88,62 86,70 78,70 68,62 58,50')), fine(stroke(INK, 0.7, curve('58,43 70,52 82,66'), curve('60,46 68,56 76,66'), 'M70 52L78 53', 'M66 54L71 50')),
  ...form(blob('57,32 70,18 86,10 98,10 102,18 96,28 82,36 66,40 58,38')), fine(stroke(INK, 0.7, curve('59,34 76,22 98,14'), curve('60,36 78,29 98,21'), curve('62,37 78,33 90,30'), 'M74 23L77 29.4', 'M84 18.6L86 26', 'M80 28.6L82 32.6', 'M91 16.4L92 23.4', 'M68 28L70 33')),
];
const leg = (d: string): Part[] => wire(1.3, d);
const BANDS = [blob('30,53 50,57 70,53 70,59 50,63 30,59'), blob('28,66 50,70 72,66 72,72.6 50,76.6 28,72.6'), blob('28,79 50,83 72,79 72,86 50,90 28,86')];
export const BEE = (): Drawing => [
  ...leg('M60 30L70 27L73 19L77 17'), ...leg(mirrored('M60 30L70 27L73 19L77 17')), ...leg('M62 44L73 50L74 62L78 67'), ...leg(mirrored('M62 44L73 50L74 62L78 67')), ...leg('M60 54L72 72L72 84L76 90'), ...leg(mirrored('M60 54L72 72L72 84L76 90')),
  ...wing(), ...flip(wing()),
  fill(PAPER, ABDOMEN), ...BANDS.map((d): Part => ({ ...fill(INK, d), inside: ABDOMEN })), fine(hatch(ABDOMEN, ball(50, 70, 16, 40, 0.02, 1.2), { angle: 0, gap: 1.7, bend: 4, thick: 1.2 })), stroke(INK, 1.1, ABDOMEN),
  fill(PAPER, THORAX), hairs(THORAX, (x, y) => clamp(0.4 + Math.hypot(x - 48, y - 33) / 24), (x, y) => (Math.atan2(y - 32, x - 50) * 180) / Math.PI, { long: 4.6, gap: 2.3, thick: 1.1 }), stroke(INK, 1, THORAX),
  ...wire(1.2, curve('53,14 56,6 64,1'), mirrored(curve('53,14 56,6 64,1'))), ...form(oval(64.6, 0.6, 2) + oval(35.4, 0.6, 2)),
  ...form(sym('50,11 56,12 60,17 58,23 50,26')), fill(INK, both('55,14.4 59,16.6 58.4,21.4 55.4,22')), fine(stroke(INK, 0.8, lines('50,15 52,17 51,20'))),
];

/** Suckers along the inner side of an arm, smaller and smaller: round ends of lines of no length. */
const suckers = (points: string, side: number, from: number, to: number): Part[] => {
  const run = flatten(curve(points), 10)[0]!;
  return times(3, (group) => {
    const w = from + (to - from) * (0.36 + group * 0.25);
    const dots = times(3, (k) => {
      const i = Math.round((0.3 + (group * 3 + k) * 0.08) * (run.length - 1));
      const [a, b] = [run[Math.max(0, i - 1)]!, run[Math.min(run.length - 1, i + 1)]!];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const [x, y] = [run[i]![0] - ((b[1] - a[1]) / l) * w * 0.55 * side, run[i]![1] + ((b[0] - a[0]) / l) * w * 0.55 * side];
      return `M${x.toFixed(1)} ${y.toFixed(1)}L${(x + 0.1).toFixed(1)} ${y.toFixed(1)}`;
    });
    return [fine(stroke(INK, w * 0.66 + 1.2, ...dots)), fine(stroke(PAPER, w * 0.66 - 0.2, ...dots))];
  }).flat();
};
const ARMS: [string, number][] = [
  ['58,52 72,54 86,46 92,32 86,22 78,26 80,33', 1], ['60,58 76,66 92,64 100,54 97,46 91,49', 1], ['56,60 66,76 82,82 95,78 97,70 90,69', 1], ['57,60 57,78 63,92 76,98 86,93 83,87 77,89', 1],
];
export const OCTOPUS = (): Drawing => [
  ...ARMS.flatMap(([d, side]) => {
    const parts = [...limb(d, taper(6.6, 0.8, 0.85), { gap: 2.9, cover: 1, thick: 1.25 }), ...suckers(d, side, 6.6, 0.8)];
    return [...parts, ...flip(parts)];
  }),
  ...form(sym('50,-2 62,0 72,8 76,20 73,32 66,42 64,52 60,62 50,66'), ball(48, 28, 27, 36, 0.02, 1.15), { angle: 20, gap: 1.75, bend: 9, thick: 1.35 }, 1.1),
  fine(stroke(INK, 0.8, oval(42, 8, 2.4, 1.8), oval(52, 5, 1.6, 1.2), oval(35, 16, 1.8, 2.2), oval(47, 15, 1.4), oval(57, 11, 1.8, 1.4))),
  ...form(both('55,38 60,33 66,35 68,42 63,47 57,45')), fill(INK, both('57.4,40.4! 62,38 66,40.6! 62,43.4')), stroke(INK, 1.2, lines('54,37 60,31.6 68,35')), fine(stroke(INK, 0.8, lines('56,48 62,50 67,46'))),
  stroke(INK, 0.9, curve('44,56 50,58.4 56,56')),
];
