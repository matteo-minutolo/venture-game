/** Who is not one year old yet: lying in a blanket, the head small and low in the picture. */
import type { Anatomy } from './anatomy';
import { ORIGIN } from './features';
import type { Point } from './light';
import { clothOf, hex, mix, ramp, rgb, times } from './palette';
import { blob, brush } from './shapes';
import type { Drawing, Group } from './shapes';

export const inCradle = (a: Anatomy): boolean => a.child !== undefined && a.age < 1;
/** Everything but the wall: smaller, and lower, by so many units of the drawing. */
const SMALLER = 0.76, LOWER = 13;
export const laid = (shapes: Drawing): Group => ({ fit: [SMALLER, ORIGIN[0] * (1 - SMALLER) + 1, ORIGIN[1] * (1 - SMALLER) + LOWER], shapes });

const at = (points: readonly (readonly [number, number])[]) => points.map(([x, y]): Point => [ORIGIN[0] + x, ORIGIN[1] + y]);

/** A cushion under the head, and the blanket, folded over from one side to the other below the chin. */
export function blanket(a: Anatomy): { behind: Drawing; front: Drawing } {
  const { main } = clothOf(a, false, 'comfortable'), tone = ramp([[0, times(main, rgb('#6b6670'))], [0.5, main], [1, mix(main, rgb('#fff6e6'), 0.45)]]);
  const across = (from: number, to: number) => ({ line: [ORIGIN[0] - 40, 60, ORIGIN[0] + 40, 80] as const, stops: [[0, hex(tone(from))], [1, hex(tone(to))]] as const });
  const under = at([[-46, 62], [-37, 26], [-24, 18], [0, 25], [24, 18], [37, 26], [46, 62], [40, 110], [-40, 110]]);
  const over = at([[-37, 25], [-24, 18.5], [-8, 27], [14, 44], [34, 66], [44, 110], [-44, 110], [-46, 62]]);
  return {
    behind: [
      { d: blob(at([[-52, 20], [-54, -8], [-42, -26], [-14, -31], [14, -31], [42, -26], [54, -8], [52, 20], [40, 40], [-40, 40]])), fill: { line: [ORIGIN[0] - 50, 40, ORIGIN[0] + 50, 100], stops: [[0, '#8f949a'], [0.6, '#cfd0cc'], [1, '#a9aaa9']] } },
      { blur: 2.4, shapes: [{ d: blob(at([[-32, 8], [-30, -20], [0, -34], [30, -20], [33, 8], [24, 30], [-24, 30]])), fill: '#5d6066', opacity: 0.55 }] },
    ],
    front: [
      { d: blob(under), fill: across(0.3, 0.62) },
      { d: brush(at([[30, 30], [22, 44], [8, 52]]), (t) => 3.4 * Math.sin(Math.PI * t)), fill: hex(tone(0.1)), opacity: 0.4 },
      { d: blob(over), fill: across(0.42, 0.8) },
      { d: brush(at([[-24, 19.5], [-8, 28], [14, 45], [34, 67]]), (t) => 2.6 - t), fill: hex(tone(0.95)), opacity: 0.75 },
      { d: [[[-34, 34], [-20, 48], [-4, 76]], [[-40, 50], [-30, 66], [-22, 92]], [[-14, 38], [4, 56], [16, 86]]].map((fold) => brush(at(fold as [number, number][]), (t) => 2.2 * Math.sin(Math.PI * t))).join(''), fill: hex(tone(0.08)), opacity: 0.32 },
    ],
  };
}
