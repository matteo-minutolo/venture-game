/** What moves people and goods, and where they stop to rest. */
import { fine, times, type Part, type Point } from '../../pen';
import { ball, bend, eye as e, hoop, lathe, made, paint, plate, rect, rod, rolled, smooth, sweep, tilted, tube, turnedBy, wire, type Subject } from './forms';
import { block, face, facet, lid, onLeft, onRight, type Solid } from './solids';

const HULL: Point[] = [[-54, -16], [30, -16], [44, -10], [56, 0], [44, 10], [30, 16], [-54, 16]];
const load = (c: number, x: number, y: number, z: number): Part[] => [...block(e, c, [x, y, z], [19, 13, 10]), ...times(4, (i) => fine(onLeft(e, c, -0.34, x + 2.6 + i * 4, y + 13, z + 1.4, 1.6, 7)))];
const ship = made('Nave', 'Scafo|Carichi e fumaiolo|Ponte|Mare e finestre', 'e4553c ffb93d f4f7fb 3f7fd8', () => [
  ...plate(e, 3, 'z', smooth([[-66, -20], [-20, -32], [40, -26], [66, 0], [44, 26], [-10, 32], [-66, 22]]), -40, 4), ...plate(e, 0, 'z', HULL.map(([x, y]) => [x * 0.94, y * 0.9]), -36, 9), ...plate(e, 2, 'z', HULL.map(([x, y]) => [x * 0.95, y * 0.93]), -27, 3), ...plate(e, 0, 'z', HULL, -24, 8, [], 0, -0.3),
  ...block(e, 2, [-50, -13, -16], [22, 26, 30]), ...times(3, (i) => [onLeft(e, 3, -0.2, -47, 13.1, -9 + i * 7.6, 16, 3.6), onRight(e, 3, -0.3, -27.9, -10, -9 + i * 7.6, 20, 3.6)]).flat(), ...block(e, 2, [-52, -15, 14], [24, 30, 3]), ...rod(e, 1, [-42, 0, 17], [-42, 0, 32], 5.4), ...rod(e, 3, [-42, 0, 24], [-42, 0, 28], 5.6),
  ...load(1, -23, -14, -16), ...load(3, -23, 0, -16), ...load(0, -23, -14, -6), ...load(1, -23, 0, -6), ...load(0, -2, -14, -16), ...load(1, -2, 0, -16), ...load(3, -2, -14, -6), ...load(3, 19, -7, -16), ...rod(e, 2, [46, 0, -16], [46, 0, 4], 1.4, 1, 2, 8)
  ]);

const crate = (c: number, x: number, y: number, z: number): Part[] => [...block(e, c, [x, y, z], [72, 28, 28]), ...times(10, (i) => onLeft(e, c, i % 2 === 0 ? -0.3 : -0.02, x + 5 + i * 6.3, y + 28.1, z + 4, 3.2, 20)),
  onRight(e, c, -0.5, x + 72.1, y + 13.4, z + 2, 1.4, 24), ...[4, 9, 18, 23].map((v) => onRight(e, 3, -0.1, x + 72.2, y + v, z + 2, 1.4, 24)), ...times(5, (i) => fine(paint(e, c, 'z', z + 28.1, -0.12, rect(x + 6 + i * 13, y + 3, 7, 22))))];
const containers = made('Container', 'Container rosso|Container giallo|Container blu|Chiusure', 'ff6b57 ffc53d 3f7fe0 e8eefb', () => [...crate(2, -36, -30, -40), ...crate(1, -36, 0, -40), ...crate(0, -30, -16, -12)]);

const roller = (x: number, y: number, z: number, r: number, c: number, hub: number, w = 5): Part[] => [...rod(e, c, [x, y - w, z], [x, y, z], r, r, c, 28), paint(e, hub, 'y', y + 0.1, 0, sweep(x, z, r * 0.66, 0, 345, 22)), paint(e, c, 'y', y + 0.2, 0, sweep(x, z, r * 0.28, 0, 340, 14))];
const train = made('Treno', 'Caldaia e cabina|Ruote e camino|Ottoni e vetri|Rotaie', 'e4483c 36426b ffc857 a8b4cc', () => [
  ...times(7, (i) => block(e, 1, [-54 + i * 17, -22, -48], [8, 44, 3])).flat(), ...block(e, 3, [-58, -14, -45], [116, 3, 3]), ...block(e, 3, [-58, 12, -45], [116, 3, 3]),
  ...block(e, 1, [-48, -10, -32], [92, 20, 8]), ...roller(-32, -11, -30, 12, 1, 0), ...block(e, 0, [-48, -15, -24], [32, 30, 16]), ...rod(e, 0, [-16, 0, -10], [40, 0, -10], 14, 14, 1, 32), ...rod(e, 2, [40, 0, -10], [42, 0, -10], 9), ...[-2, 14, 30].map((x) => wire(e, 2, 0, 2, ...hoop([x, 0, -10], [1, 0, 0], 14.2, 24, -62, 180).filter(([, y, z]) => y + z + 10 > -4))),
  ...lathe(e, 1, 30, 0, [[2, 5], [14, 5], [22, 9], [26, 9]], 26), lid(e, 1, 30, 0, 6, 26.1, -0.5), ...lathe(e, 2, 8, 0, [[2, 6], [7, 6], [11, 3]], 24), 
  ...block(e, 0, [-46, -14, -8], [28, 28, 30]), onLeft(e, 2, 0.2, -40, 14.1, 4, 16, 12), onRight(e, 2, -0.02, -17.9, -9, 6, 6, 10), onRight(e, 2, -0.02, -17.9, 4, 6, 6, 10), ...block(e, 1, [-50, -18, 22], [36, 36, 4]),
  face(e, 1, -0.1, [44, -12, -24], [44, 12, -24], [56, 14, -42], [56, -14, -42]), ...times(4, (i) => wire(e, 3, 0, 1.4, [44.2, -9 + i * 6, -25], [56.2, -10 + i * 6.7, -41])), ...roller(-34, 15, -29, 13, 1, 0), ...roller(-6, 15, -29, 13, 1, 0), ...roller(22, 15, -33, 9, 1, 0), wire(e, 2, 0, 3, [-34, 15.8, -33], [22, 15.8, -33])
  ]);

const scooter = made('Scooter', 'Carrozzeria|Sella e gomme|Metallo|Fanale e freccia', 'ff7a5c 36426b dfe7f4 ffd35c', () => [
  ...roller(34, 4, -36, 13, 1, 2, 8), ...rod(e, 2, [33, 0, -30], [24, 0, 8], 3.4), ...plate(e, 0, 'y', [...sweep(34, -36, 18, 25, 165, 10), [18, -30], [24, -14], [32, -14]], -6, 13),
  ...roller(-32, 4, -36, 13, 1, 2, 8), ...block(e, 0, [-14, -11, -38], [34, 22, 6]), ...block(e, 1, [-12, -9, -32], [28, 18, 1.2]),
  ...plate(e, 0, 'y', smooth([[-54, -20], [-50, -8], [-34, -4], [-12, -6], [-8, -18], [-10, -36], [-20, -37], [-24, -26], [-34, -22], [-44, -26]]), -11, 22), paint(e, 3, 'y', 11.1, 0, rect(-50, -15, 6, 4, 1.6)), ...plate(e, 1, 'y', smooth([[-46, -5], [-44, 1], [-30, 2], [-14, 0], [-8, -4], [-14, -7], [-34, -6]]), -9, 18),
  ...plate(e, 0, 'y', [[14, -34], [22, -36], [32, 4], [25, 8]], -13, 26), ...rod(e, 2, [27, -22, 13], [27, 22, 13], 2.4), ...rod(e, 1, [27, -26, 13], [27, -17, 13], 3.2), ...block(e, 0, [21, -8, 6], [12, 16, 13]), ...rod(e, 3, [33, 0, 12], [35, 0, 12], 5.6), ...rod(e, 1, [27, 16, 13], [27, 26, 13], 3.2),
  ...block(e, 2, [-58, -10, 1], [18, 20, 17]), onLeft(e, 0, 0, -58, 10.1, 11, 18, 3), onRight(e, 0, -0.2, -39.9, -10, 11, 20, 3)
  ]);

const bus = made('Autobus', 'Carrozzeria|Vetri|Gomme e paraurti|Fascia e fari', '2fb39c bfe9f7 36426b ffd35c', () => [
  ...block(e, 2, [-52, -15, -30], [104, 30, 5]), ...block(e, 0, [-54, -17, -25], [108, 34, 40]), ...block(e, 0, [-36, -10, 15], [34, 20, 4]), onLeft(e, 3, 0, -54, 17.1, -13, 108, 3.4), onRight(e, 3, -0.2, 54.1, -17, -13, 34, 3.4),
  ...times(5, (i) => onLeft(e, 1, 0, -50 + i * 16, 17.1, -5, 14, 15)), onLeft(e, 1, 0, 32, 17.1, -22, 8, 32), onLeft(e, 1, 0, 41.4, 17.1, -22, 8, 32), onRight(e, 1, -0.14, 54.1, -14.6, -6, 29, 14), onRight(e, 2, 0, 54.1, -11, 9.4, 22, 4.4), onRight(e, 3, 0.1, 54.2, -14, -21, 6, 4.6), onRight(e, 3, 0.1, 54.2, 8, -21, 6, 4.6),
  ...roller(-32, 18, -28, 9.6, 2, 3), ...roller(20, 18, -28, 9.6, 2, 3)
  ]);

const fir = (x: number, y: number, s: number): Part[] => [...rod(e, 3, [x, y, -20], [x, y, -20 + 6 * s], 1.6 * s, 1.6 * s, 3, 12), ...[0, 1, 2].flatMap((i) => rod(e, 2, [x, y, -20 + (4 + i * 7) * s], [x, y, -20 + (17 + i * 7) * s], (9 - i * 2) * s, 0.01, 2, 18))];
const WAY = bend([[-30, -46, 0], [-30, -24, 0], [-14, -8, 0], [10, 2, 0], [24, 16, 0], [24, 46, 0]], false, 6);
const beside = (off: number): Point[] => WAY.map(([x, y], i) => { const [a, b] = [WAY[Math.max(0, i - 1)]!, WAY[Math.min(WAY.length - 1, i + 1)]!]; const long = Math.hypot(b[0] - a[0], b[1] - a[1]); return [x + ((b[1] - a[1]) / long) * off, y - ((b[0] - a[0]) / long) * off]; });
const road = made('Strada', 'Asfalto|Strisce e muretto|Prato e alberi|Terra', '47527a fff3d6 5fc080 a8683a', () => [
  ...block(e, 3, [-46, -46, -30], [92, 92, 7]), ...block(e, 2, [-46, -46, -23], [92, 92, 3]), paint(e, 1, 'z', -19.9, 0, [...beside(14.4), ...beside(-14.4).reverse()]), paint(e, 0, 'z', -19.8, 0.05, [...beside(12), ...beside(-12).reverse()]),
  ...times(7, (i) => paint(e, 1, 'z', -19.7, 0, [...beside(1.3).slice(i * 4 + 1, i * 4 + 4), ...beside(-1.3).slice(i * 4 + 1, i * 4 + 4).reverse()])),
  ...fir(8, -34, 1.5), ...fir(30, -26, 1.9), ...fir(38, -8, 1.2), ...fir(-34, 20, 1.7), ...fir(-14, 34, 1.35)
  ]);

const parcel = made('Pacco', 'Cartone|Nastro|Etichetta', 'd99a55 ffd98f fff6e4', () => [
  ...block(e, 0, [-40, -40, -40], [80, 80, 66]), paint(e, 1, 'z', 26.1, 0.1, rect(-40, -8, 80, 16)), onRight(e, 1, -0.24, 40.1, -8, 6, 16, 20), wire(e, 0, -0.4, 1.4, [-40, 0, 26.2], [40, 0, 26.2], [40, 0, 6]),
  paint(e, 2, 'y', 40.1, 0, rect(-32, -30, 36, 24, 2)), ...[-13, -18, -23].map((z, i) => paint(e, 0, 'y', 40.2, -0.45, rect(-28, z, [26, 18, 22][i]!, 2.4))), ...[16, 28].map((x) => paint(e, 0, 'y', 40.1, -0.5, [[x, 12], [x + 5, 4], [x + 2, 4], [x + 2, -6], [x - 2, -6], [x - 2, 4], [x - 5, 4]])), paint(e, 0, 'y', 40.1, -0.5, rect(10, -11, 24, 2.4))
  ]);

const rail = (a: Solid, b: Solid, w = 2): Part => wire(e, 0, a[0] > 0 && b[0] > 0 ? -0.2 : 0, w, a, b);
const [B, T]: [Solid[], Solid[]] = [[[-24, -14, -14], [28, -14, -14], [28, 14, -14], [-24, 14, -14]], [[-36, -20, 24], [40, -20, 24], [40, 20, 24], [-36, 20, 24]]];
const mix = (a: Solid, b: Solid, k: number): Solid => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const cage = (i: number, j: number, bars: number): Part[] => [...times(bars + 1, (k) => rail(mix(B[i]!, B[j]!, k / bars), mix(T[i]!, T[j]!, k / bars))), ...[0.33, 0.66].map((k) => rail(mix(B[i]!, T[i]!, k), mix(B[j]!, T[j]!, k)))];
const caster = (x: number, y: number): Part[] => [...rod(e, 3, [x, y - 2.4, -44], [x, y + 2.4, -44], 6.4, 6.4, 3, 20), ...rod(e, 0, [x, y + 2.4, -44], [x, y + 3.4, -44], 2.4)];
const cart = made('Carrello', 'Gabbia|Manico|Spesa|Ruote', 'c9d6ec ff6b57 ffc53d 4a5b93', () => [
  ...caster(-20, -12), ...caster(26, -12), ...cage(0, 1, 7), ...cage(0, 3, 4), ...block(e, 2, [-22, -14, -10], [22, 22, 40]), ...block(e, 1, [4, -10, -10], [20, 20, 30]), ...rod(e, 3, [-12, 12, -8], [-12, 12, 34], 6), ...cage(1, 2, 4), ...cage(3, 2, 7),
  ...[[-24, 14], [28, 14]].map(([x, y]) => rail([x!, y!, -14], [x!, y!, -38], 3)), rail([-24, 14, -36], [28, 14, -36], 3), rail([28, 14, -36], [28, -14, -36], 3), ...T.map((p, i) => wire(e, 0, 0.1, 3.4, p, T[(i + 1) % 4]!)),
  wire(e, 0, 0, 3.4, [-36, -20, 24], [-48, -20, 36]), wire(e, 0, 0, 3.4, [-36, 20, 24], [-48, 20, 36]), ...rod(e, 1, [-48, -24, 36], [-48, 24, 36], 3.6), ...caster(-20, 14), ...caster(26, 14)
  ]);

const basket = made('Cesto', 'Vimini|Mele|Foglie|Bordo e manico', 'e0a04f e8453c 5fbf5a b8743a', () => [
  ...lathe(e, 0, 0, 0, [[-38, 28], [2, 37]], 40), ...times(5, (j) => times(11, (i) => { const [z, r] = [-37 + j * 8, 28.6 + j * 1.8]; const u = -92 + i * 17 + (j % 2) * 8.5; return rolled(e, 0, j % 2 === 0 ? 0.24 : -0.22, 0, 0, r, [[u, z], [u + 13, z], [u + 13, z + 5.6], [u, z + 5.6]]); })).flat(),
  ...lathe(e, 3, 0, 0, [[2, 39], [8, 39]], 40), lid(e, 0, 0, 0, 34, 8.1, -0.55), ...([[-16, -14], [14, -18], [-20, 12], [0, 0], [20, 6], [4, 22]] as const).flatMap(([x, y], i) => [...ball(e, 1, [x, y, 12 + (i === 3 ? 7 : 0)], 11), wire(e, 3, -0.2, 2, [x, y, 22 + (i === 3 ? 7 : 0)], [x + 2, y - 2, 28 + (i === 3 ? 7 : 0)])]),
  ...[[-20, 12, 25], [20, 6, 25]].map(([x, y, z]) => face(e, 2, 0, [x!, y!, z!], [x! + 6, y! - 8, z! + 4], [x! + 15, y! - 14, z! + 2], [x! + 8, y! - 4, z! - 2])),
  ...tube(e, 3, times(17, (i): Solid => { const a = (i * Math.PI) / 16; return [26 * Math.cos(a), -26 * Math.cos(a), 8 + 46 * Math.sin(a)]; }), 2.8)
  ]);

const tent = made('Tenda', 'Telo|Interno|Prato|Pali e sacco', 'ff8a3d 3b3563 5fc080 ffe3a6', () => [
  ...plate(e, 2, 'z', rect(-50, -48, 100, 100, 14), -44, 7), ...rod(e, 3, [0, 32, 38], [0, 42, -37], 1.2, 1.2, 3, 10), 
  facet(e, 0, [38, 32, -37], [38, -38, -37], [0, -38, 36], [0, 32, 36]), face(e, 0, -0.46, [20, 32.1, -2], [20.5, -38, -3], [18, -38, 1.4], [17.6, 32.1, 2.4]), face(e, 0, -0.05, [-38, 32, -37], [38, 32, -37], [0, 32, 36]), face(e, 1, 0, [-20, 32.1, -37], [20, 32.1, -37], [0, 32.1, 26]),
  face(e, 0, 0.36, [-20, 32.2, -37], [0, 32.2, 26], [-24, 34, -10]), face(e, 0, 0.24, [20, 32.2, -37], [0, 32.2, 26], [25, 34, -12]), wire(e, 3, 0, 1.4, [38, 32, -37], [0, 32, 36], [0, 46, -37]), ...block(e, 3, [-1, 45, -38], [2, 2, 4]), ...rod(e, 3, [30, 42, -34], [44, 42, -34], 4)
  ]);

const bed = made('Letto', 'Legno|Coperta|Lenzuolo e cuscini|Decoro', 'b8743a 4f7fe0 fff6e8 ffc53d', () => [
  ...block(e, 0, [-38, -54, -34], [76, 6, 58]), onLeft(e, 0, 0.16, -32, -47.9, -4, 64, 22), ...[[32, -46], [-38, 46], [32, 46]].flatMap(([x, y]) => block(e, 0, [x!, y!, -42], [6, 6, 12])), ...block(e, 0, [-38, -48, -30], [76, 100, 10]), ...block(e, 2, [-35, -48, -20], [70, 97, 12]),
  ...[-29, 3].flatMap((x) => [...plate(e, 2, 'z', rect(x, -44, 28, 21, 6), -8, 8, [], 2, 0.4)]), ...block(e, 1, [-37, -10, -22], [74, 61, 16]), ...block(e, 2, [-37.4, -18, -22], [74.8, 10, 17]), ...[6, 26].map((y) => paint(e, 3, 'z', -5.9, 0, rect(-37, y, 74, 5))), ...[6, 26].map((y) => onRight(e, 3, -0.3, 37.1, y, -22, 5, 16))
  ]);

const shade8 = tilted('y', -14, [0, 0, -40]);
const umbrella = made('Ombrellone', 'Spicchi|Spicchi chiari|Sabbia e palo|Telo', 'ff5f57 fff4e0 f2cf8a 2fb3c4', () => [
  ...lathe(e, 2, 0, 0, [[-52, 46], [-46, 42]], 40), ...plate(e, 3, 'z', turnedBy(rect(-13, -26, 26, 48), -8, 12, 22), -46, 1.4), ...times(3, (i) => paint(e, 1, 'z', -44.5, 0, turnedBy(rect(-13, -20 + i * 14, 26, 4), -8, 12, 22))), 
  ...rod(shade8, 2, [0, 0, -46], [0, 0, 30], 2), face(shade8, 0, -0.55, ...hoop([0, 0, 12], [0, 0, 1], 44, 40)), ...rod(shade8, 2, [0, 0, -10], [0, 0, 22], 2), 
  ...times(10, (i) => { const at = (k: number, r: number, z: number): Solid => { const a = (k * Math.PI) / 5 - 0.5; return [r * Math.cos(a), r * Math.sin(a), z]; }; const mid = (i + 0.5) * (Math.PI / 5) - 0.5; const by = 0.04 - 0.24 * Math.cos(mid) - 0.03 * Math.sin(mid);
    return { i, part: [face(shade8, i % 2, by, at(i, 47, 12), at(i + 1, 47, 12), at(i + 1, 29, 30), at(i, 29, 30)), face(shade8, i % 2, by + 0.06, at(i, 29, 30), at(i + 1, 29, 30), at(0, 0, 40)), face(shade8, i % 2, by - 0.14, at(i, 47, 12), at(i + 1, 47, 12), at(i + 0.75, 47, 7), at(i + 0.25, 47, 7))], d: Math.cos(mid) + Math.sin(mid) }; }).sort((a, b) => a.d - b.d).flatMap(({ part, d }) => (d > -0.1 ? part : part.slice(0, 2))),
  ...ball(shade8, 3, [0, 0, 43], 3)
  ]);

const vault = (x: number, r: number, foot: number, top: number): Point[] => [[x - r, foot], ...sweep(x, top, r, 180, 0, 12), [x + r, foot]];
const arches = made('Arco', 'Pietra|Cornici|Prato', 'f0d9b0 d98a55 5fc080', () => [
  ...block(e, 2, [-56, -22, -46], [112, 44, 6]), ...plate(e, 0, 'y', rect(-52, -40, 104, 38), -11, 22, [vault(-33, 12, -40.1, -22), vault(0, 12, -40.1, -22), vault(33, 12, -40.1, -22)]), ...block(e, 1, [-54, -13, -2], [108, 26, 5]),
  ...plate(e, 0, 'y', rect(-52, 3, 104, 26), -8, 16, times(5, (i) => vault(-40 + i * 20, 6.4, 3, 15))), ...block(e, 1, [-54, -10, 29], [108, 20, 5]), ...times(9, (i) => fine(onLeft(e, 0, -0.32, -50 + i * 12.5, 11.1, i % 2 === 0 ? -7 : -11, 7, 2)))
  ]);

export const TRAVEL: Record<string, Subject> = { ship, containers, train, scooter, bus, road, parcel, cart, basket, tent, bed, umbrella, arches };
