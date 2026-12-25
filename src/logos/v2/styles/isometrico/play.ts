/** Things of the house, of the desk and of play. */
import { fine, times, type Part, type Point } from '../../pen';
import { ball, bend, eye as e, hoop, lathe, made, paint, plate, rect, rod, smooth, sweep, tilted, tube, turnedBy, wire, type Subject } from './forms';
import { block, face, type Solid } from './solids';

const HOLE_OF_KEY: Point[] = [...sweep(0, -8, 7, -58, 238, 18), [-8, -32], [8, -32]];
const keyhole = made('Serratura', 'Porta|Piastra|Maniglia|Toppa', '3f7fb0 ffc857 e6ecf6 2a3157', () => [
  ...block(e, 0, [-36, -10, -58], [72, 14, 116]), paint(e, 0, 'y', 4.1, -0.28, rect(-29, -51, 58, 102), rect(-26, -48, 52, 96)),
  ...plate(e, 1, 'y', rect(-15, -42, 30, 82, 12), 4, 4, [], 1, 0.05), paint(e, 3, 'y', 8.1, 0, HOLE_OF_KEY), ...rod(e, 2, [0, 8, 24], [0, 19, 24], 6), ...rod(e, 2, [0, 18, 24], [30, 18, 24], 4.4), ...ball(e, 2, [31, 18, 24], 4.8), fine(paint(e, 1, 'y', 8.1, -0.4, sweep(0, 34, 1.8, 0, 330, 10)))
  ]);

const clock = made('Orologio', 'Cassa|Quadrante|Campane e piedi|Lancette', 'ff6b57 fffaf0 ffc53d 2f3a68', () => [
  ...[-1, 1].flatMap((s) => rod(e, 2, [s * 22, 0, -34], [s * 31, 0, -52], 3.4, 4.6, 2, 16)), ...rod(e, 0, [0, -12, 0], [0, 10, 0], 40, 40, 0, 44), paint(e, 1, 'y', 10.1, 0, sweep(0, 0, 33, 0, 352, 40)), 
  ...times(12, (i) => { const a = (i * Math.PI) / 6; const w = i % 3 === 0 ? 2.8 : 1.6; return wire(e, 3, 0, w, ...[i % 3 === 0 ? 24 : 26.5, 29].map((r): Solid => [r * Math.sin(a), 10.2, r * Math.cos(a)])); }), 
  wire(e, 3, 0, 4.4, [0, 10.4, 0], [-11, 10.4, 11]), wire(e, 3, 0, 3.4, [0, 10.4, 0], [15, 10.4, 17]), wire(e, 0, 0, 1.6, [0, 10.4, 6], [0, 10.4, -20]), ...rod(e, 0, [0, 10, 0], [0, 12.4, 0], 3.4),
  ...block(e, 2, [-2, -2, 39], [4, 4, 15]), ...block(e, 2, [-6, -4, 53], [12, 8, 6]), ...[-1, 1].flatMap((s) => { const way: Solid = [s * 0.5, 0, 0.87]; const at = (k: number): Solid => [s * 21 + way[0] * k, 0, 37 + way[2] * k]; return [...rod(e, 2, at(-3), at(3), 14, 14, 2, 28), ...rod(e, 2, at(3), at(9), 14, 9, 2, 28), ...rod(e, 2, at(9), at(12), 9, 2, 2, 28)]; })
  ]);

const SPOTS: Record<number, Point[]> = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
const die = (c: number, k: number, x: number, y: number, z: number, s: number, [up, left, right]: [number, number, number]): Part[] => {
  const spots = (n: number, u: number, v: number) => SPOTS[n]!.map(([a, b]) => sweep(u + s / 2 + a * s * 0.26, v + s / 2 + b * s * 0.26, s * 0.1, 0, 340, 18));
  return [...block(e, c, [x, y, z], [s, s, s]), paint(e, k, 'z', z + s + 0.1, 0, ...spots(up, x, y)), paint(e, k, 'y', y + s + 0.1, 0, ...spots(left, x, z)), paint(e, k, 'x', x + s + 0.1, -0.08, ...spots(right, y, z))];
};
const dice = made('Dado da gioco', 'Dado grande|Dado piccolo|Punti', 'ff5f57 fff6e4 ffffff 2f3a68', () => [...die(0, 2, -32, -32, -26, 54, [5, 3, 6]), ...die(1, 3, 28, 4, -26, 30, [4, 1, 2])]);

const slant = tilted('y', -24, [2, 14, -30]);
const lead = (a: number, b: number, r0: number, r1: number, c: number) => rod(slant, c, [2, 14, -30 + a], [2, 14, -30 + b], r0, r1, c, c === 2 || c === 3 ? 24 : 6);
const pencil = made('Matita', 'Matita|Foglio e legno|Gomma|Grafite e ghiera', 'ffb52e fff3dc ff6f7d 4a5b93', () => [
  ...plate(e, 1, 'z', rect(-44, -40, 88, 84, 5), -35, 4, [], 1, 0.3), ...times(3, (i) => fine(wire(e, 3, 0.62, 1.6, [-34, -30 + i * 10, -30.9], [16 - i * 9, -30 + i * 10, -30.9]))),
  wire(e, 3, 0, 3, ...bend([[-36, 26, -30.8], [-28, 12, -30.8], [-22, 26, -30.8], [-14, 12, -30.8], [-8, 25, -30.8], [2, 14, -30.8]])), ...lead(0, 6, 0.4, 2.6, 3), ...lead(6, 19, 2.6, 9, 1), ...lead(19, 82, 9, 9, 0), ...lead(82, 90, 9.4, 9.4, 3), ...lead(90, 99, 9, 8.4, 2)
  ]);

const tag = made('Cartellino', 'Cartellino|Bordo e righe|Cordino', 'ff7a5c fff0d8 ffc53d', () => [
  ...plate(e, 0, 'y', [[-26, -52], [26, -52], [26, 20], [12, 38], [-12, 38], [-26, 20]], -5, 9, [sweep(0, 23, 6, 0, 340, 22)], 0, 0.04), paint(e, 1, 'y', 4.1, 0, [[-22, -48], [22, -48], [22, 18], [10, 34], [-10, 34], [-22, 18]], [[-20, -46], [20, -46], [20, 17.4], [9, 32], [-9, 32], [-20, 17.4]]),
  paint(e, 1, 'y', 4.2, 0, rect(-13, -4, 26, 6, 2.6), rect(-13, -16, 26, 6, 2.6), rect(-13, -28, 15, 6, 2.6)), ...tube(e, 2, bend([[0, 5, 23], [4, 12, 34], [2, 6, 52], [-8, -6, 62], [-14, -14, 54], [-8, -12, 40]]), 1.8)
  ]);

const wave = (x: number): number => 6 * Math.sin((x + 4) / 9.5) * Math.min(1, x / 14);
const cloth = (c: number, by: number, low: (x: number) => number, high: (x: number) => number, from: number, to: number): Part[] => times(14, (i) => { const [a, b] = [from + ((to - from) * i) / 14, from + ((to - from) * (i + 1)) / 14]; const slope = (wave(b) - wave(a)) / (b - a); return face(e, c, by - 0.08 + slope * 0.24, [a - 20, wave(a), low(a)], [b - 20, wave(b), low(b)], [b - 20, wave(b), high(b)], [a - 20, wave(a), high(a)]); });
const flag = made('Bandiera', 'Telo|Banda|Asta|Prato', 'ff5f57 ffe3a6 d5deee 5fc080', () => [
  ...lathe(e, 3, -20, 0, [[-58, 25], [-51, 21]], 36), ...lathe(e, 2, -20, 0, [[-51, 5], [-48, 5]], 20), ...rod(e, 2, [-20, 0, -48], [-20, 0, 56], 2.4), ...ball(e, 1, [-20, 0, 58], 4),
  ...cloth(0, 0, () => 8, () => 29, 1, 60), ...cloth(0, 0, () => 28.8, () => 50, 1, 60),
  ...times(4, (i) => { const [a, b] = [60 + i * 4.5, 64.5 + i * 4.5]; const at = (x: number, z: number): Solid => [x - 20, wave(x), z]; return [face(e, 0, -0.14, at(a, 50), at(b, 50), at(b, 29 + (b - 60) * 1.12), at(a, 29 + (a - 60) * 1.12)), face(e, 0, -0.14, at(a, 8), at(b, 8), at(b, 29 - (b - 60) * 1.12), at(a, 29 - (a - 60) * 1.12))]; }).flat(), ...cloth(1, 0.1, () => 8, () => 50, 8, 19)
  ]);

const OUT: Solid = [-0.56, 0.78, 0.28];
const horn = (k: number, down = 0): Solid => [OUT[0] * k, OUT[1] * k, OUT[2] * k + 6 - down];
const megaphone = made('Megafono', 'Tromba|Bocca e impugnatura|Voce', 'ff6b57 f4f7fc ffc53d', () => [
  ...rod(e, 1, horn(-52), horn(-44), 10, 10), ...rod(e, 1, horn(-21, 34), horn(-24, 6), 5, 5.6), ...rod(e, 2, horn(-17, 16), horn(-14, 16), 3, 3), ...rod(e, 0, horn(-44), horn(-16), 12, 13), ...rod(e, 1, horn(-16), horn(-11), 14.4, 14.4), ...rod(e, 0, horn(-11), horn(28), 13, 33, 0, 36), ...rod(e, 1, horn(28), horn(34), 35.6, 35.6, 1, 40),
  face(e, 0, -0.42, ...hoop(horn(34.2), OUT, 30.6, 40)), face(e, 0, -0.26, ...hoop(horn(27), OUT, 20, 32)), ...rod(e, 1, horn(16), horn(30), 6, 7), ...[-26, 0, 26].map((v) => wire(e, 2, 0, 5, horn(46, -v), horn(59, -v * 1.35)))
  ]);

const HEAD = (x: number, z: number): Point[] => turnedBy(sweep(0, 0, 13, 0, 345, 24, 9.4), 20, x, z);
const notes = made('Nota musicale', 'Note|Base', '7c6bff ffc53d', () => [...lathe(e, 1, 0, 2, [[-54, 44], [-47, 44]], 44), 
  ...plate(e, 0, 'y', HEAD(-22, -34), -6, 14, [], 0, 0.04), ...plate(e, 0, 'y', [[-15, -32], [-9.4, -32], [-9.4, 28], [23, 38], [23, -22], [29, -22], [29, 56], [-15, 42]], -4, 10, [], 0, 0.04), ...plate(e, 0, 'y', HEAD(17, -24), -6, 14, [], 0, 0.04)]);

const BODY: Point[] = [[-34, 22], [34, 22], ...bend([[34, 6, 0], [30, -8, 0], [16, -20, 0], [8, -36, 0], [-6, -48, 0], [-24, -48, 0], [-34, -40, 0]], false, 5).map(([x, y]): Point => [x, y])];
const lifted = tilted('y', 62, [-34, 0, 4]);
const piano = made('Pianoforte', 'Cassa|Corde e pedali|Tasti bianchi|Tasti neri', '4a5fc8 ffc857 fffaf0 232b52', () => [
  ...[[-28, -38], [-28, 18], [28, 18]].flatMap(([x, y]) => rod(e, 0, [x!, y!, -50], [x!, y!, -12], 2, 3.4, 0, 14)), ...rod(e, 1, [0, 14, -46], [0, 14, -14], 1.6), 
  ...plate(lifted, 0, 'z', BODY, 4, 2.4, [], 0, 0.16), ...plate(e, 0, 'z', BODY, -14, 17), paint(e, 1, 'z', 3.1, -0.1, BODY.map(([x, y]): Point => [x * 0.86, -10 + (y + 10) * 0.82])), ...times(9, (i) => fine(wire(e, 0, 0.1, 1, [-26 + i * 6, 15, 3.2], [-26 + i * 4.4, -38 + i * 3.6, 3.2]))), ...block(e, 0, [-30, 12, 3], [60, 4, 3]), wire(e, 0, -0.45, 1.8, [-16, -34, 4], [-13, -34, 34]),
  ...block(e, 0, [-34, 22, -14], [68, 15, 8]), paint(e, 2, 'z', -5.9, 0, rect(-30, 23, 60, 13)), ...times(13, (i) => paint(e, 3, 'z', -5.8, 0.1, rect(-25.9 + i * 4.28, 23, 0.9, 13))), ...times(13, (i) => (i % 7 === 2 || i % 7 === 6 ? [] : block(e, 3, [-27 + i * 4.28, 23, -5.8], [2.8, 7.6, 1.6]))).flat(), ...block(e, 0, [-34, 22, -6], [3.4, 15, 5]), ...block(e, 0, [30.6, 22, -6], [3.4, 15, 5])
  ]);

const PHI = (1 + Math.sqrt(5)) / 2;
const HUBS: Solid[] = ([[0, 1, PHI], [0, -1, PHI], [0, 1, -PHI], [0, -1, -PHI]] as Solid[]).flatMap(([a, b, c]): Solid[] => [[a, b, c], [b, c, a], [c, a, b]]);
const roll = ([x, y, z]: Solid): Solid => { const [c, s] = [Math.cos(0.32), Math.sin(0.32)]; const [u, v] = [x * c - y * s, x * s + y * c]; return [u, v * Math.cos(0.5) - z * Math.sin(0.5), v * Math.sin(0.5) + z * Math.cos(0.5)]; };
const onto = (p: Solid, r: number): Solid | null => { const q = roll(p); const long = Math.hypot(...q); const d: Solid = [(q[0] / long) * r, (q[1] / long) * r, (q[2] / long) * r]; return d[0] + d[1] + d[2] > -0.5 ? d : null; };
const blend = (a: Solid, b: Solid, k: number): Solid => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const football = made('Pallone', 'Pelle chiara|Pelle scura e cuciture|Prato', 'fbfaf4 34406b 5fc080', () => [
  ...lathe(e, 2, 6, 6, [[-54, 38], [-48, 38]], 40), ...ball(e, 0, [0, 0, 0], 42).map((q, i) => (i === 0 ? { ...q, shade: -0.2 } : q)),
  ...HUBS.flatMap((v, i) => {
    const near = HUBS.filter((w) => Math.abs(Math.hypot(v[0] - w[0], v[1] - w[1], v[2] - w[2]) - 2) < 0.01);
    const [n, first] = [v, near[0]!];
    const turn = (w: Solid) => { const u = blend(v, first, 1); const cross = (a: Solid, b: Solid): Solid => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const s = cross(n, u); return Math.atan2(w[0] * s[0] + w[1] * s[1] + w[2] * s[2], (w[0] - n[0] * 0.4472) * u[0] + (w[1] - n[1] * 0.4472) * u[1] + (w[2] - n[2] * 0.4472) * u[2]); };
    const corners = near.sort((a, b) => turn(a) - turn(b)).map((w) => blend(v, w, 0.34));
    const rim = corners.flatMap((q, k) => times(4, (j) => onto(blend(q, corners[(k + 1) % 5]!, j / 4), 42))).filter((q) => q !== null);
    const seams = near.filter((w) => HUBS.indexOf(w) > i).map((w) => times(6, (j) => onto(blend(v, w, 0.34 + j * 0.064), 42)).filter((q) => q !== null)).filter((q) => q.length > 1);
    return [...seams.map((q) => wire(e, 1, 0, 2, ...q)), ...(rim.length > 3 ? [face(e, 1, 0, ...rim)] : [])];
  })
  ]);

const smile = made('Sorriso', 'Faccia|Occhi e bocca|Guance e lingua', 'ffcb3d 3a2f5b ff7a6b', () => [
  ...rod(e, 0, [0, -14, 0], [0, 10, 0], 46, 46, 0, 48), ...rod(e, 0, [0, 10, 0], [0, 14, 0], 46, 42, 0, 48), paint(e, 0, 'y', 14.1, 0.1, sweep(0, 0, 41.6, 0, 352, 44)),
  ...[-15, 15].map((x) => paint(e, 1, 'y', 14.2, 0, sweep(x, 13, 5, 0, 345, 22, 8.4))), ...[-15, 15].map((x) => paint(e, 0, 'y', 14.3, 0.8, sweep(x - 1.6, 16.6, 1.9, 0, 340, 12))), paint(e, 1, 'y', 14.2, 0, sweep(0, -5, 23, 180, 360, 22)), paint(e, 2, 'y', 14.3, 0, [...sweep(0, -25, 11, 158, 22, 10), ...sweep(0, -5, 21.6, -56, -124, 10)]),
  ...[-29, 29].map((x) => paint(e, 2, 'y', 14.2, 0.2, sweep(x, 0, 5.4, 0, 345, 18, 4)))
  ]);

const spokes = (x: number, y: number, r: number): Part[] => [...rod(e, 2, [x, y - 3, -40], [x, y, -40], r, r, 2, 30), paint(e, 1, 'y', y + 0.1, 0.1, sweep(x, -40, r * 0.66, 0, 345, 24)), ...times(3, (i) => wire(e, 2, 0, 1.4, ...[1, -1].map((s): Solid => [x + s * r * 0.6 * Math.cos(i * 1.047), y + 0.2, -40 + s * r * 0.6 * Math.sin(i * 1.047)]))), paint(e, 3, 'y', y + 0.3, 0, sweep(x, -40, r * 0.24, 0, 340, 14))];
const stroller = made('Carrozzina', 'Culla|Mantice e cuscino|Ruote e telaio|Mozzi', '3fb8c8 fff0d8 3f4d80 ffc53d', () => [
  ...spokes(-24, -13, 12), ...spokes(26, -13, 12), wire(e, 2, 0, 3.6, [-24, -15, -40], [22, -15, -10]), wire(e, 2, 0, 3.6, [26, -15, -40], [-20, -15, -10]),
  ...tube(e, 2, bend([[30, -17, 0], [44, -17, 12], [56, -17, 32]]), 1.8), ...rod(e, 0, [56, -19, 32], [56, 19, 32], 3.2), 
  ...plate(e, 0, 'y', [[-38, 4], ...sweep(0, 4, 38, 180, 360, 22, 32), [38, 4]], -17, 34, [], 0, 0), paint(e, 1, 'z', 4.1, 0, rect(-32, -13, 66, 26)), ...block(e, 1, [6, -13, 4], [26, 26, 3]),
  ...plate(e, 0, 'y', [[0, 4], ...sweep(0, 4, 38, 100, 180, 14)], -17, 34, [], 0, 0.14), ...[127, 153].map((a) => wire(e, 1, 0, 2.4, [0, 17.1, 4], [38 * Math.cos((a * Math.PI) / 180), 17.1, 4 + 38 * Math.sin((a * Math.PI) / 180)], [38 * Math.cos((a * Math.PI) / 180), -17, 4 + 38 * Math.sin((a * Math.PI) / 180)])), paint(e, 1, 'y', 17.2, 0, rect(-38, 1.6, 76, 4.4)),
  ...tube(e, 2, bend([[30, 19, 0], [44, 18, 12], [56, 18, 32]]), 1.8), wire(e, 2, 0, 3.6, [-24, 18, -40], [22, 18, -12]), wire(e, 2, 0, 3.6, [26, 18, -40], [-20, 18, -12]), ...spokes(-24, 21, 13), ...spokes(26, 21, 13)
  ]);

const SOLE = smooth([[-46, 2], [-40, -13], [-22, -18], [-2, -15], [6, -13], [6, 14], [-4, 17], [-24, 17], [-40, 13]], 6);
const HEEL = smooth([[16, -11], [36, -12], [46, -6], [48, 1], [45, 9], [36, 13], [16, 12]], 5);
const footprint = made('Orma di scarpa', 'Suola|Disegno della suola|Sabbia', '44538c 9db4f5 f2cf8a', () => [
  ...plate(e, 2, 'z', rect(-56, -30, 112, 60, 9), -22, 9), ...plate(e, 0, 'z', smooth([[-50, 2], [-43, -16], [-22, -22], [0, -17], [16, -13], [36, -16], [49, -8], [52, 1], [48, 12], [36, 17], [16, 14], [-2, 20], [-24, 21], [-43, 16]], 6), -13, 3, [], 0, -0.36), ...[SOLE, HEEL].flatMap((q) => plate(e, 0, 'z', q, -10, 7)),
  ...[-34, -23, -12, -1].map((x, i) => paint(e, 1, 'z', -2.9, 0, [[x - 3, -9 - (i === 0 ? -2 : 1)], [x + 1.6, -9 - (i === 0 ? -2 : 1)], [x - 1.6, 0], [x + 1.6, 9 + (i === 0 ? -1 : 1)], [x - 3, 9 + (i === 0 ? -1 : 1)], [x - 6.4, 0]])), ...[23, 32, 41].map((x, i) => paint(e, 1, 'z', -2.9, 0, rect(x - 2, -8 + (i === 2 ? 3 : 0), 4, 17 - (i === 2 ? 6 : 0), 1.8)))
  ]);

export const PLAY: Record<string, Subject> = { keyhole, clock, dice, pencil, tag, flag, megaphone, notes, piano, football, smile, stroller, footprint };
