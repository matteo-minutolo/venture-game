/** Signs of computing, science and medicine as solid things. */
import { fine, shade, times, type Part, type Point } from '../../pen';
import { ball, dot, eye as e, lathe, made, paint, plate, rect, rod, sweep, tube, wire, type Subject } from './forms';
import { block, lid, onLeft, onRight, type Solid } from './solids';

const BRACE = [...sweep(4, 30, 15, 90, 180, 6), ...sweep(-19, 9, 8, 0, -90, 4), ...sweep(-19, -9, 8, 90, 0, 4), ...sweep(4, -30, 15, 180, 270, 6)];
const INNER = [...sweep(4, -30, 5.5, 270, 180, 4), ...sweep(-14.6, -7, 13, 0, 34, 3), ...sweep(-14.6, 7, 13, -34, 0, 3), ...sweep(4, 30, 5.5, 180, 90, 4)];
const brace = (x: number, side: 1 | -1) => plate(e, 0, 'y', [...BRACE, ...INNER].map(([u, z]): Point => [x + u * side, z * 1.06]), -5, 10, [], 0, 0.04);
const brackets = made('Parentesi', 'Parentesi|Base|Cubetti', '7c6bff 3f4b86 ffc53d', () => [
  ...block(e, 1, [-50, -13, -55], [100, 26, 7]), ...brace(-22, 1), ...times(3, (i) => block(e, 2, [-15 + i * 11.5, -4, -48], [8, 8, 8])).flat(), ...brace(22, -1)
  ]);

const node = (x: number, y: number, c: number): Part[] => [...block(e, 3, [x - 12, y - 12, -10], [24, 24, 4]), ...block(e, c, [x - 8, y - 8, -6], [16, 16, 13]), onLeft(e, 3, 0.1, x - 5, y + 8, -1, 10, 3), onRight(e, 3, -0.1, x + 8, y - 5, -1, 10, 3)];
const link = (x: number, y: number, w: number, l: number) => block(e, 2, [x, y, -10], [w, l, 4]);
const network = made('Rete', 'Nodo centrale|Nodi|Collegamenti|Basi e luci', '6b8cff ff7a5c ffc53d e6ecfb', () => [
  ...link(-44, -3, 30, 6), ...link(-3, -44, 6, 30), ...node(-50, 0, 1), ...node(0, -50, 1),
  ...block(e, 3, [-18, -18, -10], [36, 36, 5]), ...block(e, 0, [-13, -13, -5], [26, 26, 32]),
  ...times(3, (i) => [onLeft(e, 3, 0.05, -9, 13, i * 8.5, 12, 4), onLeft(e, 2, 0, 5, 13, i * 8.5, 4, 4), onRight(e, 3, -0.16, 13, -9, i * 8.5, 18, 4)]).flat(),
  ...link(18, -3, 24, 6), ...link(-3, 18, 6, 24), ...node(50, 0, 1), ...node(0, 50, 1)
  ]);

const HEART = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
const pixels = made('Pixel', 'Pixel|Pixel in luce|Pixel sparsi', 'ff5470 ffd0d6 ffb03d', () => [
  ...HEART.flatMap((row, j) => [...row].flatMap((q, i) => (q === '.' ? [] : [{ i, j }]))).sort((a, b) => a.i - b.i || b.j - a.j)
    .flatMap(({ i, j }) => block(e, (i === 1 && (j === 0 || j === 1)) || (i === 2 && j === 0) ? 1 : 0, [-42 + i * 12, -4, 24 - j * 12], [12, 8, 12]).map((q, k) => (k === 0 ? shade((i + j) % 2 === 0 ? -0.02 : -0.13, q) : q))),
  ...([[44, 40, 8], [52, 20, 6], [40, -26, 7], [28, -40, 5]] as const).flatMap(([x, z, s]) => block(e, 2, [x, -4, z], [s, s, s]))
  ]);

const flatRing = (r: number, c: number): Part[] => [wire(e, c, 0.05, 1.6, ...times(41, (i): Solid => [r * Math.cos((i * Math.PI) / 20), r * Math.sin((i * Math.PI) / 20), 0.3]))];
const on = (r: number, a: number, z: number): Solid => [r * Math.cos((a * Math.PI) / 180), r * Math.sin((a * Math.PI) / 180), z];
const orbit = made('Orbita', 'Sole|Pianeti|Disco|Orbite', 'ffc53d ff7a5c 3c4da8 aebcff', () => [
  ...lathe(e, 2, 0, 0, [[-9, 44], [-7, 48], [0, 48]], 40), ...[19, 31, 43].flatMap((r) => flatRing(r, 3)),
  ...ball(e, 1, on(43, 214, 5), 5), ...ball(e, 3, on(31, 300, 4), 4),
  ...ball(e, 0, [0, 0, 11], 11.5),
  ...ball(e, 1, on(31, 92, 7), 7), ...ball(e, 3, on(43, 20, 5.4), 5.4)
  ]);

const chip = made('Chip', 'Piastra|Involucro|Contatti|Nucleo', '2fa07a 34406b ffcf5c 7fe3d0', () => [
  ...block(e, 0, [-46, -46, -12], [92, 92, 7]),
  ...times(5, (i) => [[-32 + i * 13, -46], [-32 + i * 13, 26]].map(([x, y]) => paint(e, 2, 'z', -4.9, 0, rect(x!, y!, 5, 20)))).flat(), ...times(5, (i) => [-46, 26].map((x) => paint(e, 2, 'z', -4.9, 0, rect(x, -32 + i * 13, 20, 5)))).flat(),
  ...block(e, 1, [-29, -29, -5], [58, 58, 13]), ...times(5, (i) => [onLeft(e, 2, -0.05, -23.5 + i * 10.6, 29, -5, 4.6, 7), onRight(e, 2, -0.25, 29, -23.5 + i * 10.6, -5, 4.6, 7)]).flat(),
  ...block(e, 3, [-15, -15, 8], [30, 30, 3]), paint(e, 1, 'z', 11.1, 0, rect(-9, -9, 18, 18), rect(-6, -6, 12, 12)), fine(paint(e, 3, 'z', 8.1, 0, sweep(-23, 23, 2.4, 0, 340, 14)))
  ]);

const LINE: Point[] = [[-46, 28], [-20, 44], [-4, 38], [22, 74]];
const barsRising = made('Grafico', 'Colonne|Colonna più alta|Freccia|Base', '5b8cff 2fd0b5 ff7a5c dfe6f7', () => [
  ...block(e, 3, [-46, -20, -34], [92, 40, 6]),
  ...plate(e, 2, 'y', [...LINE.map(([x, z]): Point => [x, z + 4.5]), [17, 79], [38, 86], [36, 60], [29, 67], ...LINE.slice(0, 3).reverse().map(([x, z]): Point => [x + 1, z - 4.5])], -15, 6),
  ...times(4, (i) => block(e, i === 3 ? 1 : 0, [-41 + i * 21, -6, -28], [16, 18, [22, 38, 34, 68][i]!])).flat()
  ]);

const percent = made('Percentuale', 'Barra|Anello in alto|Anello in basso', '4a5fd8 ff6b57 ffc53d', () => [
  ...plate(e, 1, 'y', sweep(-24, 21, 17, 0, 345, 24), -8, 16, [sweep(-24, 21, 7.4, 0, 340, 18)]),
  ...plate(e, 0, 'y', [[-26, -40], [-13, -40], [26, 40], [13, 40]], -8, 16),
  ...plate(e, 2, 'y', sweep(24, -21, 17, 0, 345, 24), -8, 16, [sweep(24, -21, 7.4, 0, 340, 18)])
  ]);

const oblong = (r: number, half: number): Point[] => [...sweep(half - r, 0, r, -90, 90, 9), ...sweep(r - half, 0, r, 90, 270, 9)];
/** Half a link: what lies over the others, or under. */
const halfLink = (up: 1 | -1): Point[] => [...sweep(9, 0, 13, 0, 90, 7), ...sweep(-9, 0, 13, 90, 180, 7), ...sweep(-9, 0, 5.6, 180, 90, 6), ...sweep(9, 0, 5.6, 90, 0, 6)].map(([x, z]) => [x, z * up]);
const lying = (x: number, c: number) => plate(e, c, 'z', oblong(14, 23).map(([u, v]) => [u + x, v]), -4, 8, [oblong(6.4, 15.4).map(([u, v]) => [u + x, v])]);
const chain = made('Catena', 'Anelli distesi|Anello in piedi', '8fa3c8 ffb03d', () => [...plate(e, 1, 'y', halfLink(-1), -4, 8), ...lying(-26, 0), ...lying(26, 0), ...plate(e, 1, 'y', halfLink(1), -4, 8)]);

const helix = made('DNA', 'Primo filamento|Secondo filamento|Basi', '3f8cff ff5f86 ffd35c', () => [
  ...times(14, (i) => {
    const at = (k: number, side: number): Solid => { const a = ((k * 28 + 20) * Math.PI) / 180; return [side * 21 * Math.cos(a), side * 21 * Math.sin(a), -52 + k * 8.4]; };
    const strand = (side: number) => [...(i === 0 ? [] : tube(e, side === 1 ? 0 : 1, [at(i - 1, side), at(i - 0.5, side), at(i, side)], 2)), ...ball(e, side === 1 ? 0 : 1, at(i, side), 5)];
    const [x, y] = at(i, 1);
    const near = x + y > 0 ? 1 : -1;
    return [...strand(-near), ...rod(e, 2, at(i, -near), at(i, near), 1.7, 1.7, 2, 8), ...strand(near)];
  }).flat()
  ]);

const flask = made('Beuta', 'Vetro|Liquido|Bollicine', 'bfeaf5 2fc9a8 e9fff6', () => [
  ...lathe(e, 1, 0, 0, [[-38, 30], [-35, 33], [-10, 21.4]], 32), lid(e, 1, 0, 0, 21.4, -10, 0.3),
  ...lathe(e, 0, 0, 0, [[-10, 21.6], [16, 9], [34, 9]], 32).map((q) => ({ ...q, opacity: 0.6, swell: 0 })), ...lathe(e, 0, 0, 0, [[34, 12], [39, 12]], 32), lid(e, 0, 0, 0, 8.4, 39, -0.55),
  ...([[-6, 16, -26, 3], [10, 20, -20, 2.2], [20, 10, -28, 3.4], [2, 18, -14, 1.8]] as const).map(([x, y, z, r]) => dot(2, 0, e([x, y + 6, z]), r)),
  shade(0.5, wire(e, 0, 0.4, 2, [-22, 10, -30], [-7, 6, 12]))
  ]);

const cellPart = (x: number, y: number, turn: number): Part[] => {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const to = (points: Point[]): Point[] => points.map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]);
  return [...plate(e, 2, 'z', to(oblong(5.4, 11)), 0, 5), wire(e, 1, 0.2, 1.4, ...to([[-7, 2], [-4, -2], [-1, 2], [2, -2], [5, 2], [7, -1]]).map(([u, v]): Solid => [u, v, 5.1]))];
};
const cell = made('Cellula', 'Membrana|Citoplasma|Organuli|Nucleo', '2fa9b8 a6ecdf ff8f5c 7a5be0', () => [
  ...lathe(e, 0, 0, 0, [[-12, 40], [-6, 46], [4, 46]], 44), lid(e, 0, 0, 0, 46, 4, 0.12), lid(e, 0, 0, 0, 41, 4, -0.3), lid(e, 1, 0, 0, 39, 0, 0.1),
  ...cellPart(-22, 14, 0.9), ...cellPart(18, -23, 2.6),
  ...ball(e, 3, [-7, -7, 8], 14), ...ball(e, 1, [-2, -2, 18], 3.2).slice(0, 1),
  ...cellPart(23, 13, 1.9), ...([[4, 29, 3], [13, 26, 2.2], [-30, -10, 2.8], [2, -32, 2.4], [8, 18, 2]] as const).flatMap(([x, y, r]) => ball(e, 3, [x, y, r], r))
  ]);

const TRACE: Point[] = [[-33, 6], [-19, 6], [-15, 12], [-10, 6], [-6, 6], [-1, 25], [5, -14], [9, 6], [15, 6], [19, 11], [23, 6], [31, 6]];
const pulse = made('Battito', 'Monitor|Schermo|Tracciato|Tasti e cuore', 'dce6f5 24345f 3fe0a8 ff5f6d', () => [
  ...block(e, 0, [-20, -12, -46], [40, 26, 5]), ...block(e, 0, [-7, -4, -41], [14, 10, 9]),
  ...block(e, 0, [-42, -9, -32], [84, 20, 64]), paint(e, 1, 'y', 11.1, 0, rect(-37, -19, 74, 46, 3)),
  ...times(3, (i) => fine(wire(e, 1, 0.16, 0.8, [-36, 11.2, -10 + i * 12], [36, 11.2, -10 + i * 12]))),
  wire(e, 2, 0, 3.2, ...TRACE.map(([x, z]): Solid => [x, 11.3, z + 2])), ...times(3, (i) => paint(e, i === 0 ? 3 : 1, 'y', 11.1, i === 0 ? 0 : 0.2, sweep(16 + i * 8, -25.5, 2.7, 0, 340, 14))),
  paint(e, 0, 'y', 11.1, -0.35, rect(-34, -28, 30, 4, 1.8))
  ]);

export { oblong };
export const SIGNS: Record<string, Subject> = { brackets, network, pixels, orbit, chip, barsRising, percent, chain, helix, flask, cell, pulse };
