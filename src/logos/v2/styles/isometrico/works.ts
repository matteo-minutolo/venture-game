/** What is used on a building site, in a workshop, in a field. */
import { fine, times, type Part, type Point } from '../../pen';
import { bend, dot, eye as e, hoop, lathe, made, paint, plate, rect, rod, rolled, smooth, sweep, tilted, tube, turnedBy, wire, type Eye, type Subject } from './forms';
import { block, face, lid, onLeft, onRight, type Solid } from './solids';

const hand = tilted('x', 32);
const steeringWheel = made('Volante', 'Corona|Razze|Mozzo|Piantone', '3c4a78 dbe4f2 ff6b57 8b9bc4', () => [
  ...rod(hand, 3, [0, -46, 0], [0, -2, 0], 8, 10), ...plate(hand, 1, 'y', [[-42, -2], [-42, 8], [-12, 13], [12, 13], [42, 8], [42, -2], [14, -9], [6, -20], [6, -42], [-6, -42], [-6, -20], [-14, -9]], -3, 6, [], 1, 0.02),
  ...tube(hand, 0, hoop([0, 0, 0], [0, 1, 0], 44, 48), 6, true), ...[-1, 1].map((s) => wire(hand, 2, 0, 5.4, ...sweep(0, 0, 44, s === 1 ? 24 : 156, s === 1 ? 48 : 132, 5).map(([x, z]): Solid => [x, 3, z]))), ...rod(hand, 2, [0, 3, 0], [0, 8, 0], 11, 10), paint(hand, 1, 'y', 8.1, 0.2, sweep(0, 0, 4.6, 0, 340, 18))
  ]);

const dial = (r0: number, r1: number, a: number, b: number): Point[] => [...sweep(0, 4, r1, a, b, 12), ...sweep(0, 4, r0, b, a, 12)];
const gauge = made('Contagiri', 'Cassa|Quadrante|Settori|Lancetta e fondo scala', '3f4d80 f7f9fd 2fc3a7 ff5f57', () => [
  ...block(e, 0, [-30, -16, -54], [60, 32, 8]), ...block(e, 0, [-14, -9, -46], [28, 18, 12]), ...rod(e, 0, [0, -12, 4], [0, 10, 4], 45, 45, 0, 44), paint(e, 1, 'y', 10.1, 0, sweep(0, 4, 38, 0, 352, 44)),
  paint(e, 2, 'y', 10.2, 0.3, dial(27, 34, 222, 140)), paint(e, 2, 'y', 10.2, 0, dial(27, 34, 136, 56)), paint(e, 3, 'y', 10.2, 0, dial(27, 34, 52, -42)), ...times(9, (i) => fine(wire(e, 0, 0, 1.6, ...[19, 24].map((r): Solid => { const a = ((222 - i * 33) * Math.PI) / 180; return [r * Math.cos(a), 10.2, 4 + r * Math.sin(a)]; })))),
  ...plate(e, 3, 'y', turnedBy([[-10, -3], [29, -0.8], [29, 0.8], [-10, 3]], 36, 0, 4), 10.4, 3), ...rod(e, 0, [0, 10, 4], [0, 15, 4], 6), paint(e, 0, 'y', 10.3, 0, rect(-10, -23, 20, 8, 2))
  ]);

const screwdriver = made('Cacciavite', 'Manico|Lama e vite|Fascia|Legno', 'ff5f57 d5deee ffc53d d99a55', () => [
  ...block(e, 3, [-26, -26, -62], [52, 52, 14]), ...times(3, (i) => fine(onLeft(e, 3, -0.36, -20 + i * 7, 26.1, -58 + i * 3.4, 32 - i * 5, 1.4))), ...lathe(e, 1, 0, 0, [[-48, 11], [-45, 11], [-41, 6]], 28),
  ...rod(e, 1, [0, 0, -42], [0, 0, 2], 3.4), ...lathe(e, 2, 0, 0, [[2, 6], [8, 8.6]], 28), ...lathe(e, 0, 0, 0, [[8, 9], [14, 12.5], [44, 13], [51, 10], [54, 5]], 28), ...[-44, -14, 16, 46].map((u) => rolled(e, 0, -0.42, 0, 0, 12.9, [[u - 5, 16], [u + 5, 16], [u + 5, 43], [u - 5, 43]]))
  ]);

const paintRoller = made('Rullo', 'Rullo e colore|Telaio|Manico', 'ff6b57 cfd9ea 3f55b8', () => [
  paint(e, 0, 'z', -14, 0.12, [[-28, -74], [-19, -66], [-10, -76], [-1, -68], [9, -76], [18, -66], [28, -72], [28, -4], [-28, -4]]),
  ...rod(e, 0, [-29, 0, 0], [29, 0, 0], 13, 13, 1, 32), ...rod(e, 0, [29, 0, 0], [29.2, 0, 0], 9.6, 9.6, 0, 26),
  ...tube(e, 1, [[29, 0, 0], [37, 0, 0], [38, 3, 2], [38, 22, 14], [36, 25, 15.4], [3, 25, 16], [0, 28, 16.4], [0, 40, 17]], 2.6), ...rod(e, 2, [0, 38, 17], [0, 46, 18], 4, 6.4), ...rod(e, 2, [0, 46, 18], [0, 84, 22], 6.4, 8)
  ]);

const brush = made('Pennello', 'Manico|Ghiera|Setole|Colore', 'ff8f4d d5deee f3dcae 3f8cff', () => [
  paint(e, 3, 'z', -56, -0.1, smooth([[-44, 16], [-30, 2], [-8, -6], [14, -20], [40, -16], [46, 0], [28, 12], [10, 18], [-10, 32], [-34, 32]])),
  ...plate(e, 3, 'y', [[-17, -44], [-12, -54], [-4, -49], [2, -56], [9, -50], [15, -54], [18, -44]], -6, 12), ...plate(e, 2, 'y', [[-17, -44], [-15, -20], [15, -20], [18, -44], [10, -39], [4, -44], [-4, -38], [-10, -43]], -6, 12), ...times(5, (i) => fine(wire(e, 2, -0.35, 1, [-10 + i * 5, 6.1, -22], [-11 + i * 5.4, 6.1, -34 - (i % 2) * 3]))),
  ...block(e, 1, [-16.5, -7.5, -20], [33, 15, 14]), onLeft(e, 1, -0.32, -16.5, 7.6, -16.4, 33, 2), onLeft(e, 1, -0.32, -16.5, 7.6, -11.4, 33, 2), ...plate(e, 0, 'y', smooth([[-14, -6], [14, -6], [9, 8], [5, 22], [8, 42], [4, 52], [-4, 52], [-8, 42], [-5, 22], [-9, 8]]), -5, 10, [sweep(0, 43, 3, 0, 330, 14)])
  ]);

const tap = made('Rubinetto', 'Rubinetto|Manopola|Goccia|Piano', 'c5d2e8 ff6b57 3fa9f5 4a5fb0', () => [
  ...plate(e, 3, 'z', rect(-30, -30, 60, 60, 8), -50, 7), ...lathe(e, 0, 0, -12, [[-43, 15], [-37, 15], [-33, 9], [2, 9], [5, 12], [12, 12], [15, 7], [22, 5]], 32),
  ...rod(e, 1, [-17, -12, 27], [17, -12, 27], 4.4, 4.4, 1, 18), ...rod(e, 1, [0, -29, 27], [0, 5, 27], 4.4, 4.4, 1, 18), ...lathe(e, 1, 0, -12, [[21, 7], [32, 7]], 26), lid(e, 0, 0, -12, 4, 32.2, 0.2),
  ...lathe(e, 0, 0, 38, [[-12, 8.4], [-4, 8.4]], 26), ...tube(e, 0, bend([[0, 0, 0], [0, 12, 8], [0, 26, 10], [0, 36, 4], [0, 38, -5]]), 6),
  (() => { const [x, y] = e([0, 38, -28]); return { ...dot(2, 0, [x, y], 6), d: `M${x} ${y - 11}C${x + 3} ${y - 5} ${x + 7} ${y} ${x + 7} ${y + 4}C${x + 7} ${y + 12} ${x - 7} ${y + 12} ${x - 7} ${y + 4}C${x - 7} ${y} ${x - 3} ${y - 5} ${x} ${y - 11}Z` }; })()
  ]);

const brick = (x: number, z: number, w: number, tone: number): Part[] => block(e, 0, [x, -13, z], [w, 26, 15]).map((q) => ({ ...q, shade: (q.shade ?? 0) + tone }));
const bricks = made('Mattone', 'Mattoni|Malta|Fori', 'e8653f f0dcc4 8a3422', () => [
  ...block(e, 1, [-47, -12, -46], [94, 24, 31]), ...[[-48, 30, 0], [-16, 31, -0.08], [17, 31, 0.04]].flatMap(([x, w, t]) => brick(x!, -46, w!, t!)), ...[[-48, 14, -0.06], [-32, 31, 0.05], [1, 31, 0], [34, 14, -0.1]].flatMap(([x, w, t]) => brick(x!, -29, w!, t!)),
  ...[[-48, 30, 0.04], [-16, 31, -0.04]].flatMap(([x, w, t]) => brick(x!, -12, w!, t!)), ...brick(-6, 16, 32, 0.03), ...times(3, (i) => paint(e, 2, 'z', 31.1, 0, sweep(1 + i * 9, 0, 3.4, 0, 340, 16)))
  ]);

const lattice = (to: Eye, x: number, y: number, w: number, from: number, up: number, steps: number): Part[] => {
  const h = (up - from) / steps;
  return [...times(steps, (i) => { const z = from + i * h; return [wire(to, 0, -0.08, 1.6, [x, y + w, z], [x + w, y + w, z + h], [x, y + w, z + h]), wire(to, 0, -0.26, 1.6, [x + w, y + w, z + h], [x + w, y, z], [x + w, y, z + h], [x + w, y + w, z + h])]; }).flat(),
    ...([[0, 1], [1, 1], [1, 0]] as const).map(([i, j]) => wire(to, 0, i === 1 && j === 0 ? -0.24 : 0, 2.6, [x + i * w, y + j * w, from], [x + i * w, y + j * w, up]))];
};
const crane = made('Gru', 'Traliccio|Cabina e zavorra|Carico|Base', 'ffb52e 4a5fb0 ff6b57 9fb0cc', () => [
  ...block(e, 3, [-34, -20, -58], [40, 40, 7]), ...block(e, 1, [-24, -10, -51], [20, 20, 5]), ...lattice(e, -20, -6, 12, -46, 30, 6),
  ...block(e, 0, [-22, -8, 30], [16, 16, 4]), wire(e, 0, -0.1, 1.6, [-36, 0, 39], [-14, 0, 62], [54, 0, 39]), ...block(e, 1, [-46, -7, 28], [13, 14, 12]), ...block(e, 0, [-44, -4, 38], [30, 8, 3]),
  ...plate(e, 0, 'y', [[-19, 38], [-9, 38], [-12, 64], [-16, 64]], -3, 6), ...block(e, 1, [-22, 1, 34], [15, 11, 13]), onLeft(e, 3, 0.4, -19, 12.1, 38, 9, 7), onRight(e, 3, 0.2, -6.9, 3, 38, 7, 7),
  wire(e, 0, -0.1, 1.8, [-8, 4, 38], ...times(8, (i): Solid => [-4 + i * 8, 4, i % 2 === 0 ? 45 : 38]), [56, 4, 38]), wire(e, 0, 0, 3, [-8, 4, 38], [58, 4, 38]), wire(e, 0, 0.1, 2.2, [-10, 4, 46], [54, 4, 45], [58, 4, 38]),
  wire(e, 3, 0, 1.6, [42, 4, 38], [42, 4, 6]), wire(e, 3, 0, 1.4, [32, 4, -8], [42, 4, 6], [52, 4, -8]), ...block(e, 2, [30, -5, -24], [24, 18, 16])
  ]);

const swept = tilted('y', -20);
const broom = made('Scopa', 'Setole|Manico|Legature', 'ffc04d c8763f ff5f57', () => [
  ...lathe(swept, 0, 0, 0, [[-60, 21], [-40, 18], [-22, 11], [-12, 5]], 30), ...times(8, (i) => { const u = ((-38 + i * 24) * Math.PI) / 180; const at = (r: number, z: number): Solid => [r * Math.cos(u), r * Math.sin(u), z]; return fine(wire(swept, 0, -0.42, 1.5, at(11, -22), at(18.1, -40), at(20.6, -57 + (i % 3) * 5))); }),
  ...lathe(swept, 2, 0, 0, [[-31, 15.4], [-27, 13.8]], 30), ...lathe(swept, 2, 0, 0, [[-16, 8.4], [-10, 5]], 26), ...rod(swept, 1, [0, 0, -10], [0, 0, 82], 2.8)
  ]);

const POINT: Solid = [22, 14, -16];
const EYELET: Solid = [-20.4, -23.9, 57];
const needle = made('Ago', 'Ago|Filo|Stoffa', 'dbe5f5 ff5f78 4a63c0', () => [
  ...plate(e, 2, 'z', rect(-44, -44, 88, 88, 6), -24, 6), ...[-39, 39].map((v) => fine(wire(e, 2, 0.4, 1.3, [-39, v, -17.9], [39, v, -17.9]))), ...[-39, 39].map((v) => fine(wire(e, 2, 0.4, 1.3, [v, -39, -17.9], [v, 39, -17.9]))),
  ...times(5, (i) => wire(e, 1, 0, 5, [-32 + i * 11, 26 - Math.sin(i / 1.4) * 5, -17], [-26 + i * 11, 26 - Math.sin((i + 0.55) / 1.4) * 5, -17])), ...tube(e, 1, bend([[23, 22, -17], [40, 6, -2], [34, -20, 26], [6, -14, 46], [-12, -20, 56], EYELET]), 1.9),
  ...rod(e, 0, POINT, [-14, -17.5, 45], 1.2, 5, 0, 16), ...rod(e, 0, [-14, -17.5, 45], [-24, -28, 66], 5, 3.6, 0, 16), wire(e, 2, -0.3, 3, [-18, -21.8, 53.4], [-22.4, -26.4, 62.6]), ...tube(e, 1, bend([EYELET, [-30, -20, 60], [-38, -6, 48], [-46, 4, 46]]), 1.9), wire(e, 2, -0.4, 5, POINT, POINT)
  ]);

const spool = made('Rocchetto', 'Filo|Rocchetto|Ago', 'ff5f78 e8b06a dbe5f5', () => [
  ...lathe(e, 1, 0, 0, [[-46, 34], [-38, 34], [-33, 26]], 38), lid(e, 1, 0, 0, 26, -33, 0.1), ...lathe(e, 0, 0, 0, [[-33, 25], [-28, 27], [22, 27], [27, 25]], 38),
  ...times(11, (i) => rolled(e, 0, i % 3 === 0 ? 0.24 : -0.44, 0, 0, 27.1, [...times(13, (k): Point => [-94 + k * 15.6, -27 + i * 4.8 - k * 0.24]), ...times(13, (k): Point => [94 - k * 15.6, -28.6 + i * 4.8 - 2.9 + k * 0.24])])),
  ...lathe(e, 1, 0, 0, [[27, 27], [32, 34], [40, 34]], 38), lid(e, 1, 0, 0, 10, 40.1, -0.5), lid(e, 1, 0, 0, 24, 40.05, -0.02), lid(e, 1, 0, 0, 10, 40.1, -0.5),
  ...tube(e, 0, bend([[22, 14, 14], [30, 16, 2], [36, 18, -18], [32, 26, -40], [40, 36, -46]]), 1.4), ...rod(e, 2, [12, 25.5, -48], [22, 21, 26], 0.8, 2.4, 2, 14)
  ]);

const disk = (x: number, w: number, r: number, c: number) => rod(e, c, [x, 0, 0], [x + w, 0, 0], r, r, c, 36);
const weights = (x: number, back: boolean): Part[] => (back ? [...disk(x, 9, 24, 0), ...disk(x + 9, 9, 33, 1), ...disk(x + 18, 5, 14, 2)] : [...disk(x - 23, 5, 14, 2), ...disk(x - 18, 9, 33, 1), ...disk(x - 9, 9, 24, 0)]);
const dumbbell = made('Manubrio', 'Dischi piccoli|Dischi grandi|Impugnatura', 'ff8a4d 4a5fc8 cfd9ea', () => [
  ...disk(-57, 6, 7, 2), ...weights(-51, true), ...disk(-28, 56, 6, 2), ...times(9, (i) => fine(wire(e, 2, -0.45, 1.2, ...hoop([-18 + i * 5, 0, 0], [1, 0, 0], 6.1, 12, -90, 180).filter(([, y, z]) => y + z > -0.2)))), ...weights(51, false), ...disk(51, 6, 7, 2)
  ]);

const tyre = (x: number, y: number, z: number, r: number, w: number): Part[] => [...rod(e, 2, [x, y - w, z], [x, y, z], r, r, 2, 32), ...(r > 14 ? times(9, (i) => { const a = ((-40 + i * 22) * Math.PI) / 180; const [p, q] = [r * 1.02 * Math.cos(a), r * 1.02 * Math.sin(a)]; return fine(wire(e, 2, 0.22, 2, [x + p, y - w, z + q], [x + p * 0.99, y, z + q * 0.99])); }) : []), ...rod(e, 3, [x, y, z], [x, y + 1.4, z], r * 0.56), ...rod(e, 0, [x, y + 1.4, z], [x, y + 3, z], r * 0.2)];
const tractor = made('Trattore', 'Carrozzeria|Vetri|Gomme|Mozzi e fari', '1fae9c bfe9f5 3a4566 ffc53d', () => [
  ...tyre(-22, -14, -24, 20, 9), ...tyre(33, -12, -33, 11, 7), ...block(e, 2, [-34, -12, -34], [76, 24, 8]),
  ...block(e, 0, [-2, -13, -26], [48, 26, 25]), ...block(e, 0, [-38, -15, -26], [36, 30, 22]), ...block(e, 2, [12, -9, -1], [4, 4, 24]),
  ...block(e, 1, [-34, -13, -4], [32, 26, 25]), ...[-34, -20, -5].map((x) => onLeft(e, 0, -0.14, x, 13.1, -4, 3, 25)), ...[-13, 10].map((y) => onRight(e, 0, -0.34, -1.9, y, -4, 3, 25)), ...block(e, 0, [-38, -17, 21], [40, 34, 5]),
  ...times(4, (i) => onRight(e, 2, 0, 46.1, -8, -22 + i * 4.6, 16, 2.4)), onRight(e, 3, 0.1, 46.1, -12, -6, 6, 4), onRight(e, 3, 0.1, 46.1, 6, -6, 6, 4), ...times(3, (i) => fine(onLeft(e, 2, 0, 8 + i * 8, 13.1, -14, 5, 7))),
  ...tyre(-20, 25, -24, 22, 11), ...tyre(33, 21, -33, 12, 8)
  ]);

const sail = (a: number): Part[] => { const on = (points: Point[]) => turnedBy(points, a, 0, 22); return [paint(e, 2, 'y', 26, 0, on([[2, 10], [15, 10], [15, 50], [2, 50]])), ...[18, 26, 34, 42].map((v) => paint(e, 3, 'y', 26.1, 0, on([[1, v], [15, v], [15, v + 1.6], [1, v + 1.6]]))), paint(e, 3, 'y', 26.1, 0, on([[7.6, 10], [9.2, 10], [9.2, 50], [7.6, 50]])), ...plate(e, 3, 'y', on([[-1.6, 0], [1.6, 0], [1.6, 51], [-1.6, 51]]), 25, 2)]; };
const windmill = made('Mulino', 'Muri|Tetto e porta|Vele|Legno e prato', 'f5ead6 e8653f fff6df a8683a', () => [
  ...lathe(e, 3, 0, 0, [[-52, 38], [-46, 38]], 8), ...lathe(e, 1, 0, 0, [[-46, 26], [-36, 24.6]], 8), ...lathe(e, 0, 0, 0, [[-36, 24], [12, 15.4]], 8), ...lathe(e, 3, 0, 0, [[12, 18], [15, 18]], 8), ...lathe(e, 1, 0, 0, [[15, 17], [28, 12], [36, 1]], 8),
  face(e, 1, -0.2, [-5, 24.6, -46], [5, 24.6, -46], [5, 22, -26], [-5, 22, -26]), face(e, 3, -0.3, [18, 13, -14], [20, 7, -14], [18.6, 7, -4], [17, 12, -4]),
  ...rod(e, 3, [0, 12, 22], [0, 25, 22], 3.4), ...[14, 104, 194, 284].flatMap(sail), ...rod(e, 1, [0, 25, 22], [0, 30, 22], 4.4)
  ]);

export const WORKS: Record<string, Subject> = { steeringWheel, gauge, screwdriver, paintRoller, brush, tap, bricks, crane, broom, needle, spool, dumbbell, tractor, windmill };
