/** Things held in the hand or bolted to a machine. */
import { fine, times, type Part, type Point } from '../../pen';
import { ball, eye as e, lathe, made, paint, plate, rect, rod, rolled, sweep, tilted, turnedBy, wire, type Subject } from './forms';
import { block, facet, lid, onLeft, round, type Solid } from './solids';

const BOLT: Point[] = [[8, 20], [-22, -7], [-3, -7], [-9, -29], [24, 1], [4, 1]];
const battery = made('Batteria', 'Corpo|Testa|Fulmine|Polo', '39477a ffb93d ffffff d5deee', () => [
  ...lathe(e, 0, 0, 0, [[-50, 23], [-48, 25], [22, 25]], 40), ...lathe(e, 1, 0, 0, [[22, 25], [40, 25], [43, 22]], 40), lid(e, 1, 0, 0, 16, 43.1, -0.16), ...lathe(e, 3, 0, 0, [[43, 9], [50, 9]], 28), rolled(e, 2, 0, 0, 0, 25.1, BOLT)
  ]);

const tile = (c: number, x: number, y: number, up: number): Part[] => [paint(e, 1, 'z', -11.9, -0.3, rect(x, y, 17, 17, 4)), ...plate(e, c, 'z', rect(x, y, 17, 17, 4), up, 4)];
const phone = made('Telefono', 'Scocca|Schermo|Icone|Icone chiare', 'dbe4f5 2c3a78 ff6b57 ffc53d', () => [
  ...plate(e, 0, 'z', rect(-30, -52, 60, 104, 9), -20, 7), paint(e, 1, 'z', -12.9, 0.05, rect(-26, -46, 52, 92, 5)),
  ...tile(2, -21, -40, 0), ...tile(3, 4, -40, 5), ...tile(3, -21, -15, 8), ...tile(2, 4, -15, 0), paint(e, 0, 'z', -11.8, 0, rect(-21, 12, 42, 5, 2.4), rect(-21, 21, 30, 5, 2.4)), ...plate(e, 2, 'z', rect(-21, 31, 42, 10, 5), -12, 3)
  ]);

const gamepad = made('Joystick', 'Base|Asta e piastra|Pomello|Pulsanti', '4a5fc8 cdd8ee ff5470 ffc53d', () => [
  ...plate(e, 0, 'z', rect(-42, -42, 84, 84, 10), -48, 20, [], 0, 0.12), ...plate(e, 1, 'z', rect(-32, -32, 52, 52, 8), -28, 3), ...lathe(e, 0, -6, -6, [[-25, 17], [-18, 11], [-15, 6]], 28),
  ...rod(e, 1, [-6, -6, -16], [-6, -6, 26], 4), ...ball(e, 2, [-6, -6, 35], 15),
  ...([[31, -20], [31, 2], [6, 31], [-16, 31]] as const).flatMap(([x, y], i) => lathe(e, i % 2 === 0 ? 3 : 2, x, y, [[-28, 7], [-23, 7]], 22))
  ]);

const camera = made('Macchina fotografica', 'Corpo|Metallo|Obiettivo|Pulsante e spia', 'ff7a5c e2e8f4 33406f ffc53d', () => [
  ...block(e, 0, [-44, -14, -32], [88, 28, 40]), ...block(e, 1, [-44, -14, 8], [88, 28, 10]), ...plate(e, 1, 'y', [[-20, 18], [20, 18], [13, 30], [-13, 30]], -12, 24),
  ...rod(e, 3, [-32, 0, 18], [-32, 0, 24], 7), ...rod(e, 2, [31, 0, 18], [31, 0, 22], 8), onLeft(e, 2, 0.05, -9, 12.1, 20.5, 18, 7), onLeft(e, 1, 0.3, 24, 14.1, 9.6, 14, 7), ...rod(e, 3, [-34, 14, 0], [-34, 15.4, 0], 3.4),
  ...rod(e, 1, [0, 14, -10], [0, 20, -10], 24, 24, 1, 36), ...rod(e, 2, [0, 20, -10], [0, 36, -10], 20.5, 20.5, 1, 36), paint(e, 2, 'y', 36.1, -0.1, sweep(0, -10, 17.4, 0, 350, 30)), paint(e, 2, 'y', 36.2, 0.22, sweep(0, -10, 11.5, 0, 350, 26)), paint(e, 2, 'y', 36.3, -0.3, sweep(0, -10, 6.4, 0, 350, 20)), paint(e, 1, 'y', 36.4, 0.4, sweep(-5, -2.6, 3.4, 0, 345, 16))
  ]);

const lean = tilted('y', 24, [4, 0, 6]);
const microscope = made('Microscopio', 'Stativo|Tubo|Oculare e obiettivi|Vetrino', '4a6fd8 f1f5fc 33406f ffc53d', () => [
  ...plate(e, 0, 'z', rect(-38, -22, 76, 44, 8), -52, 9), ...rod(e, 0, [22, -11, -20], [22, 11, -20], 11),
  ...plate(e, 0, 'y', [[12, -43], [32, -43], [35, -20], [36, 0], [31, 18], [20, 30], [8, 34], [2, 20], [12, 15], [18, 4], [18, -8], [14, -22]], -8, 16),
  ...block(e, 0, [-26, -17, -21], [44, 34, 5]), ...block(e, 3, [-20, -7, -16], [26, 14, 1.6]), ...rod(e, 2, [22, 8, -20], [22, 17, -20], 8.5),
  ...rod(lean, 2, [4, 0, -14], [4, 0, -6], 2.6, 4), ...rod(lean, 2, [4, 0, -6], [4, 0, 4], 6.4), ...rod(lean, 1, [4, 0, 4], [4, 0, 44], 8.6), ...rod(lean, 0, [4, 0, 16], [4, 0, 22], 9.8), ...rod(lean, 2, [4, 0, 44], [4, 0, 56], 6.2, 7.6), paint(lean, 1, 'z', 56.1, 0.2, sweep(4, 0, 5, 0, 345, 20))
  ]);

const strip = (swap: boolean, z: number): Part[] => {
  const on = (points: Point[]): Point[] => (swap ? points.map(([x, y]) => [y, x]) : points);
  return [...plate(e, 0, 'z', on(rect(-54, -15, 108, 30, 14)), z, 6), ...plate(e, 1, 'z', on(rect(-16, -15, 32, 30)), z + 6, 1.4),
    ...[-44, -36, -28, 28, 36, 44].flatMap((x, i) => (i % 2 === 0 ? [-5, 5] : [0]).map((y) => paint(e, 1, 'z', z + 6.1, -0.02, on(sweep(x, y, 2, 0, 330, 10))))), ...[-8, 0, 8].flatMap((x) => [-8, 0, 8].map((y) => fine(paint(e, 0, 'z', z + 7.5, 0, on(sweep(x, y, 1.6, 0, 330, 8))))))];
};
const plaster = made('Cerotto', 'Cerotto|Garza e fori', 'ff9466 fff0dc', () => [...strip(false, -8), ...strip(true, -1)]);

const bulb = made('Lampadina', 'Vetro|Attacco|Filamento|Base', 'ffd84a aab8d4 ff7a3d 4a5b93', () => [
  ...lathe(e, 3, 0, 0, [[-54, 24], [-46, 24]], 36), lid(e, 3, 0, 0, 24, -46, 0.14), ...lathe(e, 1, 0, 0, [[-46, 9], [-42, 11], [-39, 11], [-37, 10], [-34, 12], [-31, 12], [-29, 10.6], [-26, 12.6], [-22, 12.6]], 28),
  ...lathe(e, 0, 0, 0, [[-22, 12], [-14, 15], [-2, 24]], 36), ...ball(e, 0, [0, 0, 14], 28),
  wire(e, 2, 0, 2.6, [4, -4, -20], [7, -7, 8], [3, -3, 16], [0, 0, 7], [-3, 3, 16], [-7, 7, 8], [-4, 4, -20]), ...times(5, (i) => { const a = ((-160 + i * 35) * Math.PI) / 180; const [x, y] = e([0, 0, 14]); return { ...wire(e, 2, 0.1, 3.4), d: `M${(x + 41 * Math.cos(a)).toFixed(1)} ${(y + 41 * Math.sin(a)).toFixed(1)}L${(x + 49 * Math.cos(a)).toFixed(1)} ${(y + 49 * Math.sin(a)).toFixed(1)}` }; })
  ]);

const BLADE: Point[] = [[-10, -4.5], [6, -6], [58, 3], [6, 5], [-10, 4.5]];
const shears = (side: 1 | -1, z: number): Part[] => {
  const on = (points: readonly Point[]) => turnedBy(points.map(([x, y]): Point => [x, y * side]), side * -15);
  return [...plate(e, 0, 'z', on(BLADE), z, 4, [], 0, side === 1 ? 0.2 : 0), ...plate(e, 1, 'z', on([[-8, -5], [-8, 5], [-22, 7], ...sweep(-38, 7, 17, 25, 335, 22, 12)]), z - 1, 6, [on(sweep(-38, 7, 10.4, 0, 340, 20, 6))])];
};
const scissors = made('Forbice', 'Lame|Manici|Perno', 'd8e1f0 ff5f6d ffc53d', () => [...shears(-1, -4), ...shears(1, 1), ...lathe(e, 2, 0, 0, [[5, 4], [7, 4]], 20)]);

const anvil = made('Incudine', 'Ferro|Ceppo|Anelli del legno', '8495b8 c98a4e 8a5a30', () => [
  ...lathe(e, 1, 0, 0, [[-56, 31], [-34, 29]], 32), lid(e, 1, 0, 0, 29, -34, 0.2), ...lathe(e, 2, 0, 0, [[-48, 31.2], [-43, 30.8]], 32),
  ...block(e, 0, [-21, -15, -34], [42, 30, 7]), facet(e, 0, [-18, 12, -27], [18, 12, -27], [12, 8, -12], [-12, 8, -12]), facet(e, 0, [18, 12, -27], [18, -12, -27], [12, -8, -12], [12, 8, -12]),
  ...block(e, 0, [-14, -10, -12], [28, 20, 8]), ...block(e, 0, [-38, -14, -4], [56, 28, 14]), ...block(e, 0, [18, -11, -2], [8, 22, 9]), ...rod(e, 0, [26, 0, 2.6], [56, 0, 8], 8.6, 0.6, 0, 28), paint(e, 0, 'z', 10.1, -0.5, rect(-32, -9, 6, 6))
  ]);

const TEETH: Point[] = times(17, (i): Point[] => [[-52 + i * 5.6, -14 + i * 0.35], [-49.2 + i * 5.6, -20 + i * 0.35]]).flat();
const log = (y: number, l: number): Part[] => block(e, 1, [-26, y, -44], [46, l, 26]);
const saw = made('Sega', 'Lama|Legno|Impugnatura', 'dbe4f2 e0a05a e4553c', () => [
  ...log(-42, 41), ...plate(e, 0, 'y', [...TEETH, [44, -10], [46, 20], [-52, 0]], -1, 2.4, [], 0, 0.1), ...log(3, 38), ...times(3, (i) => fine(onLeft(e, 1, -0.34, -20 + i * 4, 41.1, -38 + i * 7, 34 - i * 6, 2))), 
  ...plate(e, 2, 'y', [[36, -10], [44, -16], [60, -12], [64, -4], [58, 4], [60, 18], [56, 26], [44, 26], [36, 20]], -4, 9, [[[46, -5], [52, -5], [51, 4], [52, 17], [46, 17]]])
  ]);

const hexagon = (r: number, x = 0, y = 0, off = 0): Point[] => times(6, (i) => { const a = (i * Math.PI) / 3 + off; return [x + r * Math.cos(a), y + r * Math.sin(a)]; });
const nut = made('Dado', 'Dado grande|Dado piccolo|Filetto', '8fa6d6 ffb93d 4a5b8c', () => [
  ...plate(e, 0, 'z', hexagon(43, -6, -8, 0.26), -34, 28, [round(-6, -8, 21, 36)]), ...times(3, (i) => wire(e, 2, 0, 1.6, ...sweep(-6, -8, 21, 196, 254, 18).map(([x, y]): Solid => [x, y, -13 - i * 6]))),
  paint(e, 0, 'z', -5.9, 0.3, sweep(-6, -8, 33, 0, 350, 36), sweep(-6, -8, 30.4, 0, 350, 36)),
  ...plate(e, 1, 'z', hexagon(19, 38, 32, 0.1), -34, 14, [round(38, 32, 9, 26)])
  ]);

const piston = made('Pistone', 'Pistone|Fasce|Biella|Spinotto', 'dbe4f2 4a5b8c ff8a4d ffc53d', () => [
  ...plate(e, 2, 'y', [[-5, 6], [5, 6], [8, -38], ...sweep(0, -54, 18, 62, -242, 26), [-8, -38]], -6, 12, [sweep(0, -54, 9.6, 0, 345, 24)]), 
  ...lathe(e, 0, 0, 0, [[-8, 28], [18, 28]], 40), ...rod(e, 0, [0, 22, 4], [0, 29.5, 4], 10.5), ...rod(e, 3, [0, 29.5, 4], [0, 31, 4], 6.4),
  ...[18, 28, 38].flatMap((z) => [...lathe(e, 1, 0, 0, [[z, 26.4], [z + 4, 26.4]], 40), ...lathe(e, 0, 0, 0, [[z + 4, 28], [z + 10, 28]], 40)]), lid(e, 0, 0, 0, 19, 48.1, -0.06)
  ]);

const wheel = made('Ruota', 'Gomma|Cerchio|Mozzo', '3c4668 dbe4f2 ff7a4d', () => [
  ...rod(e, 0, [0, -16, 0], [0, -12, 0], 44, 47, 0, 44), ...rod(e, 0, [0, -12, 0], [0, 10, 0], 47, 47, 0, 44), ...rod(e, 0, [0, 10, 0], [0, 15, 0], 47, 42, 0, 44), 
  ...[-7, 0, 7].map((y) => fine(wire(e, 0, 0.16, 1.2, ...sweep(0, 0, 47.2, -45, 135, 28).map(([x, z]): Solid => [x, y - 1, z])))),
  paint(e, 0, 'y', 15.1, -0.4, sweep(0, 0, 31, 0, 350, 36)), ...plate(e, 1, 'y', sweep(0, 0, 31, 0, 352, 44), 9, 6, times(5, (i) => turnedBy([...sweep(0, 0, 25.6, 63, 117, 8), ...sweep(0, 0, 12, 108, 72, 4)], i * 72)), 1, 0.04),
  ...rod(e, 2, [0, 15, 0], [0, 19, 0], 8), ...times(5, (i) => fine(paint(e, 1, 'y', 15.2, -0.4, turnedBy(sweep(0, 0, 1.4, 0, 320, 8).map(([x, z]) => [x, z + 10.4]), 36 + i * 72))))
  ]);

export const TOOLS: Record<string, Subject> = { battery, phone, gamepad, camera, microscope, plaster, bulb, scissors, anvil, saw, nut, piston, wheel };
