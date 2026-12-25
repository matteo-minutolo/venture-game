/** Instruments and means of speaking to one another. */
import { fine, times, type Part, type Point } from '../../pen';
import { ball, bend, dot, eye as e, hoop, lathe, made, onBall, paint, plate, rect, rod, shift, smooth, sweep, tube, wire, type Subject } from './forms';
import { block, face, lid, type Solid } from './solids';

const stethoscope = made('Stetoscopio', 'Tubo|Metallo|Testina e auricolari', '3f7fe0 cfd9ea ff6b6b', () => [
  ...tube(e, 1, bend([[-52, -24, 0], [-36, -30, 0], [-14, -22, 0], [0, 0, 0]]), 1.9), ...tube(e, 1, bend([[-24, -52, 0], [-30, -36, 0], [-22, -14, 0], [0, 0, 0]]), 1.9),
  ...ball(e, 2, [-54, -23, 0], 4.6), ...ball(e, 2, [-23, -54, 0], 4.6),
  ...tube(e, 0, bend([[-9, -9, 0], [6, 8, 0], [30, 18, 0], [40, 38, 0], [22, 48, 0], [2, 34, 0], [-16, 30, 0], [-26, 34, 0]]), 3.1), ...rod(e, 1, [-10, -10, 0], [-1, -1, 0], 4, 4),
  ...lathe(e, 1, -34, 38, [[-4, 15], [2, 15], [6, 12]], 32), lid(e, 2, -34, 38, 12, 6.1), lid(e, 2, -34, 38, 8, 6.2, 0.35), lid(e, 2, -34, 38, 5, 6.3, -0.05)
  ]);

const TOOTH = smooth([[-25, 27], [-13, 32], [0, 26], [13, 32], [25, 27], [29, 12], [23, -6], [20, -30], [13, -40], [7, -26], [0, -12], [-7, -26], [-13, -40], [-20, -30], [-23, -6], [-29, 12]]);
const tooth = made('Dente', 'Dente|Gengiva', 'fbf7ef ff8c9c', () => [
  ...block(e, 1, [-42, -18, -52], [84, 36, 5]), ...plate(e, 0, 'y', TOOTH, -13, 26, [], 0, 0.02), paint(e, 0, 'y', 13.1, 0.9, smooth([[-22, 18], [-18, 24], [-12, 22], [-17, 14], [-18, 2], [-22, 4]])),
  // The gum covers the tips of the roots.
  ...plate(e, 1, 'y', [[-42, -47], [42, -47], [42, -25], [34, -18], [26, -22], [18, -29], [8, -24], [0, -18], [-8, -24], [-18, -29], [-26, -22], [-34, -18], [-42, -25]], 12, 6),
  ...block(e, 1, [42, -18, -47], [0.1, 36, 22]).slice(1, 2)
  ]);

const blade = (long: number, a: number): Point[] => ([[-2.2, 2], [-4, 10], [-1.4, long], [0.8, long], [3, 8], [2.2, 2]] as const).map(([u, v]) => { const t = (a * Math.PI) / 180; return [u * Math.cos(t) - v * Math.sin(t), u * Math.sin(t) + v * Math.cos(t)]; });
const mill = (x: number, y: number, s: number, a: number): Part[] => [
  ...lathe(e, 0, x, y, [[-36, 4.4 * s], [-36 + 74 * s, 2.4 * s]], 20), ...rod(e, 1, [x, y - 7 * s, -34 + 76 * s], [x, y + 6 * s, -34 + 76 * s], 4 * s, 4 * s),
  ...times(3, (i) => plate(e, 0, 'y', shift(blade(40, a + i * 120), x, -34 + 76 * s, s), y + 6 * s, 1.6, [], 0, 0.02)).flat(), ...rod(e, 1, [x, y + 6 * s, -34 + 76 * s], [x, y + 11 * s, -34 + 76 * s], 4 * s, 1.6 * s)];
const turbine = made('Pala eolica', 'Torri e pale|Navicella|Prato|Terra', 'f4f7fb ff7a5c 63bf7a a8683a', () => [
  ...block(e, 3, [-34, -34, -44], [68, 68, 5]), ...block(e, 2, [-34, -34, -39], [68, 68, 4]), ...block(e, 0, [-26, 8, -35], [14, 13, 10]), ...block(e, 1, [-27, 7, -25], [16, 15, 2.4]), ...mill(0, 0, 1.1, -12)
  ]);

const leg = (sx: number, sy: number, z: number): Solid => { const r = 17 - (13.6 * z) / 92; return [sx * r, sy * r, z - 44]; };
const truss = (a: [number, number], b: [number, number], by: number, w: number): Part[] => [0, 24, 44, 60, 74].flatMap((z, i, all) => { const up = all[i + 1] ?? 92; return [wire(e, 0, by, w, leg(...a, z), leg(...b, up)), wire(e, 0, by, w, leg(...b, z), leg(...a, up)), wire(e, 0, by, w, leg(...a, up), leg(...b, up))]; });
const arm = (z: number, long: number): Part[] => [
  ...[-1, 1].flatMap((s) => [wire(e, 0, -0.1, 2, [0, 0, z + 7], [s * long, 0, z]), wire(e, 0, 0, 2.6, [0, 0, z], [s * long, 0, z])]), ...[-1, 1].flatMap((s) => [...rod(e, 1, [s * long, 0, z - 9], [s * long, 0, z - 1], 2, 2, 1, 10)])];
const pylon = made('Traliccio', 'Tralicci|Isolatori|Cavi|Prato', 'c9d4e8 ff7a5c ffc53d 5dbb85', () => [
  ...block(e, 3, [-30, -30, -52], [60, 60, 7]), ...truss([-1, -1], [1, -1], -0.4, 1.3), ...truss([-1, -1], [-1, 1], -0.4, 1.3),
  ...truss([-1, 1], [1, 1], -0.06, 1.7), ...truss([1, 1], [1, -1], -0.22, 1.7), ...([[-1, -1], [1, -1], [-1, 1], [1, 1]] as const).map(([x, y]) => wire(e, 0, x === 1 && y === -1 ? -0.2 : 0.05, 3, leg(x, y, 0), leg(x, y, 92), [0, 0, 56])),
  ...arm(6, 34), ...arm(24, 27), ...arm(40, 19),
  ...([[34, -3], [27, 15], [19, 31]] as const).flatMap(([x, z]) => [-1, 1].map((s) => wire(e, 2, 0, 1.5, ...times(9, (i): Solid => { const y = 34 - i * 8.5; return [s * x, y, z - 5 + (y / 34) ** 2 * 5]; }))))
  ]);

const hinge = (x: number, z: number, r: number): Part[] => [...rod(e, 1, [x, -9, z], [x, 9, z], r), ...rod(e, 2, [x, 9, z], [x, 11, z], r * 0.5)];
const robotArm = made('Braccio robotico', 'Bracci|Snodi e base|Perni e segnali|Cassa', 'ff8a3d 47557f ffd35c 4fc3c0', () => [
  ...lathe(e, 1, -22, 0, [[-46, 25], [-39, 25]], 32), lid(e, 1, -22, 0, 25, -39, 0.16), ...lathe(e, 0, -22, 0, [[-39, 16], [-28, 13]], 28),
  ...block(e, 0, [-31, -7, -28], [18, 14, 12]), ...hinge(-22, -14, 9),
  ...plate(e, 0, 'y', [[-29, -14], [-15, -14], [-23, 32], [-35, 32]], -6, 12), ...hinge(-29, 34, 10),
  ...plate(e, 0, 'y', [[-29, 41], [-29, 27], [22, 33], [22, 42]], -5, 10), ...hinge(24, 37, 7.6),
  ...block(e, 0, [19.6, -4, 14], [9, 8, 16]), ...block(e, 1, [10, -6, 10], [28, 12, 5]),
  ...block(e, 1, [10, -5, -6], [4, 10, 16]), ...block(e, 3, [14, -10, -16], [20, 20, 20]), ...block(e, 1, [34, -5, -6], [4, 10, 16])
  ]);

const film = made('Pellicola', 'Bobina|Pellicola|Fotogrammi|Mozzo', 'ff6b57 34406b ffe3a6 e6ecfb', () => [
  ...plate(e, 1, 'z', [[-20, -7], [62, -7], [62, 7], [-20, 7]], -37, 1), ...times(4, (i) => paint(e, 2, 'z', -35.9, 0, rect(4 + i * 15, -3.6, 11.6, 7.2))),
  ...times(11, (i) => [-6.4, 4.6].map((y) => fine(paint(e, 2, 'z', -35.9, 0, rect(2 + i * 5.6, y, 2.6, 1.8))))).flat(),
  ...rod(e, 0, [-14, -11, 0], [-14, -8, 0], 37, 37, 0, 44), ...rod(e, 1, [-14, -8, 0], [-14, 8, 0], 31, 31, 1, 40),
  ...plate(e, 0, 'y', sweep(-14, 0, 37, 0, 352, 44), 8, 4, times(5, (i) => { const a = ((i * 72 + 90) * Math.PI) / 180; return sweep(-14 + 21 * Math.cos(a), 21 * Math.sin(a), 9, 0, 340, 18); }), 0, 0.05), ...rod(e, 3, [-14, 12, 0], [-14, 15, 0], 7)
  ]);

const microphone = made('Microfono', 'Corpo|Griglia|Fascia|Base', '3f4a78 c9d4e8 ff6b57 ffc53d', () => [
  ...lathe(e, 3, 0, 0, [[-50, 25], [-44, 25]], 36), lid(e, 3, 0, 0, 25, -44, 0.16), ...lathe(e, 0, 0, 0, [[-44, 8], [-40, 3.4], [-26, 3.4]], 24), 
  ...lathe(e, 0, 0, 0, [[-26, 5], [-22, 13], [2, 17]], 36), ...lathe(e, 2, 0, 0, [[2, 18.4], [9, 18.4]], 36), ...lathe(e, 1, 0, 0, [[9, 18], [24, 19.4], [36, 16], [43, 9], [45, 0.1]], 28),
  ...([[16, 18.8], [24, 19.5], [31, 17.6], [37, 15]] as const).map(([z, r]) => wire(e, 0, 0.1, 1.2, ...sweep(0, 0, r, -48, 138, 16).map(([x, y]): Solid => [x, y, z]))),
  ...times(8, (i) => { const a = ((-40 + i * 24) * Math.PI) / 180; return wire(e, 0, 0.1, 1.2, ...([[9, 18], [24, 19.4], [36, 16], [43, 9], [45, 0]] as const).map(([z, r]): Solid => [r * Math.cos(a), r * Math.sin(a), z])); }), ...rod(e, 3, [0, 15, -12], [0, 18.4, -12], 3.4)
  ]);

const bubble = (x: number, z: number, w: number, h: number, tail: 1 | -1): Point[] => { const r = 8; const q = [...sweep(w - r, r, r, -90, 0, 5), ...sweep(w - r, h - r, r, 0, 90, 5), ...sweep(r, h - r, r, 90, 180, 5), ...sweep(r, r, r, 180, 270, 5), [16, 0], [10, -13], [28, 0]] as Point[]; return q.map(([u, v]) => [x + (tail === 1 ? u : w - u), z + v]); };
const speech = made('Fumetto', 'Fumetto dietro|Fumetto davanti|Segni', '4d8dff ffb93d ffffff', () => [
  ...plate(e, 0, 'y', bubble(-38, 0, 66, 46, 1), -26, 11, [], 0, 0), ...[32, 21].map((z, i) => paint(e, 2, 'y', -14.9, 0, rect(-28, z, i === 0 ? 46 : 30, 5, 2.4))),
  ...plate(e, 1, 'y', bubble(-20, -26, 58, 38, -1), 8, 11, [], 1, 0.02), ...times(3, (i) => paint(e, 2, 'y', 19.1, 0, sweep(-5 + i * 14, -7, 4.6, 0, 345, 20)))
  ]);

const WAY: Solid = [0.12, 0.72, 0.68];
const from = (k: number): Solid => [WAY[0] * k, WAY[1] * k, 8 + WAY[2] * k];
const antenna = made('Antenna', 'Parabola|Sostegno|Ricevitore', 'e8eefb 5b6fae ff6b57', () => [
  ...block(e, 1, [-26, -26, -52], [52, 52, 6]), ...lathe(e, 1, 0, -6, [[-46, 9], [-10, 5]], 20), ...rod(e, 1, from(-20), from(-10), 7, 9),
  ...rod(e, 0, from(-14), from(0), 10, 43, 0, 40), face(e, 0, 0, ...hoop(from(0), WAY, 43, 44)), face(e, 0, -0.2, ...hoop(from(-3), WAY, 38, 40)), face(e, 0, -0.1, ...hoop(from(-7), WAY, 29, 36)), face(e, 0, 0.02, ...hoop(from(-10), WAY, 18, 28)), face(e, 0, 0.3, ...hoop(from(-12), WAY, 7, 20)),
  ...times(3, (i) => wire(e, 1, 0, 2.2, hoop(from(0), WAY, 40, 3, 32)[i]!, from(27))), ...rod(e, 2, from(24), from(32), 5, 5)
  ]);

const BARS = [3, 2, 5, 2, 3, 6, 2, 4, 2, 5, 3];
const barcode = made('Codice a barre', 'Etichetta|Barre|Raggio', 'fbfaf4 2b3565 ff4d5e', () => [
  ...plate(e, 0, 'y', rect(-46, -32, 92, 66, 5), -6, 9, [], 0, 0.02),
  ...BARS.flatMap((w, i) => { const x = -38 + BARS.slice(0, i).reduce((s, v) => s + v + 3.9, 0); return plate(e, 1, 'y', rect(x, i % 5 === 0 ? -25 : -16, w, i % 5 === 0 ? 52 : 43), 3, 1.6); }),
  ...times(8, (i) => fine(paint(e, 1, 'y', 3.1, 0, rect(-30 + i * 7.9 + (i > 3 ? 3 : 0), -25, 4, 5)))), ...rod(e, 2, [-54, 8, 5], [54, 8, 5], 1.7, 1.7, 2, 10)
  ]);

const ARROW: Point[] = [[-44, -7], [12, -7], [12, -18], [44, 0], [12, 18], [12, 7], [-44, 7]];
const exchange = made('Scambio', 'Freccia dietro|Freccia davanti', '2fc3a7 ff8a4d', () => [
  ...plate(e, 0, 'z', ARROW.map(([x, y]) => [x + 5, y - 21]), -7, 14), ...plate(e, 1, 'z', ARROW.map(([x, y]) => [-x - 5, 21 - y]), -7, 14)
  ]);

const LANDS: Point[][] = [
  [[-17, 15], [-13, 27], [-5, 35], [10, 37], [12, 33], [20, 31], [32, 31], [36, 22], [43, 12], [51, 12], [42, -2], [40, -15], [34, -26], [20, -35], [14, -20], [12, -6], [9, 4], [-8, 5]],
  [[-9, 37], [-9, 43], [-1, 44], [-4, 48], [4, 52], [9, 56], [6, 60], [14, 68], [26, 71], [45, 67], [70, 73], [100, 74], [110, 50], [100, 22], [90, 21], [80, 13], [77, 8], [72, 20], [60, 25], [50, 28], [58, 20], [45, 13], [35, 29], [35, 36], [27, 37], [23, 37], [18, 41], [13, 45], [16, 38], [9, 44], [2, 42]],
  [[-45, 60], [-22, 70], [-24, 81], [-55, 82], [-58, 75]], [[-6, 50], [1, 51], [-3, 58], [-7, 57]], [[-36, -6], [-50, 0], [-62, 8], [-76, 8], [-78, -5], [-60, -30], [-42, -22]], [[49, -13], [47, -25], [44, -20]],
];
const HEART_OF: Solid = [0, 0, 8];
const globe = made('Globo', 'Mare|Terre|Arco e piede', '3f9be8 7fd38a ffb93d', () => [
  ...lathe(e, 2, 0, 0, [[-50, 21], [-45, 21], [-43, 6], [-36, 3.6], [-28, 3.6]], 32), 
  ...ball(e, 0, HEART_OF, 33).slice(0, 2),
  ...LANDS.map((land) => { const run = bend(land.map(([x, y]): Solid => [x, y, 0]), true, 4).map(([lon, lat]) => onBall(HEART_OF, 33, 53 - lon, lat)).filter((p) => p !== null); return face(e, 1, 0.04, ...run); }),
  (() => { const [x, y] = e(HEART_OF); return { ...dot(0, 0.5, [x - 14, y - 19], 13, 9), opacity: 0.35 }; })(),
  ...tube(e, 2, times(17, (i): Solid => { const a = ((-74 + i * 10.2) * Math.PI) / 180; const u = 38.5 * Math.cos(a); return [u * Math.SQRT1_2, -u * Math.SQRT1_2, 8 + 38.5 * Math.sin(a)]; }), 1.9), ...ball(e, 2, [0, 0, 8 + 42], 3), ...ball(e, 2, [0, 0, 8 - 38], 2.4)
  ]);

export const DEVICES: Record<string, Subject> = { stethoscope, tooth, turbine, pylon, robotArm, film, microphone, speech, antenna, barcode, exchange, globe };
