/** Shared by all charges: limbs with a gap around them, claws, quills. */
import { blob, cutLine, fill, place, type Part } from '../../pen';

/** A limb laid over what is already there, with a thin gap all around it. */
export const over = (c: number, ...d: string[]): Part[] => [cutLine(2.6, ...d), fill(c, ...d)];

export const claws = (...at: [number, number, number][]) => at.map(([x, y, turn]) => place(blob('0,-2.2 6,0! 0,2.2 -1,0'), x, y, 1, turn)).join('');

/** A quill from its root to its tip, `w` wide. */
export const feather = (x0: number, y0: number, x1: number, y1: number, w: number) => {
  const [dx, dy] = [x1 - x0, y1 - y0];
  const long = Math.hypot(dx, dy);
  return place(blob(`0,${-w * 0.45} ${long * 0.6},${-w * 0.62} ${long - 1},${-w * 0.3} ${long},${w * 0.45}! ${long * 0.6},${w * 0.5} 0,${w * 0.45}`), x0, y0, 1, (Math.atan2(dy, dx) * 180) / Math.PI);
};
/** Moves and resizes a path of any absolute commands, arcs of circles included. */
const resize = (d: string, x: number, y: number, s: number) => d.replace(/([A-Z])([^A-Z]*)/g, (_, command: string, rest: string) => {
  const n = (v: number) => String(Math.round(v * 100) / 100);
  const v = (rest.match(/-?\d*\.?\d+/g) ?? []).map(Number);
  const moved = v.map((q, i) => {
    if (command === 'H') return x + q * s;
    if (command === 'V') return y + q * s;
    if (command === 'A') return [q * s, q * s, q, q, q, x + q * s, y + q * s][i % 7]!;
    return (i % 2 === 0 ? x : y) + q * s;
  });
  return command + moved.map(n).join(' ');
});
/** Parts moved and resized together, their lines too. */
export const put = (parts: readonly Part[], x: number, y: number, s: number): Part[] => parts.map((p) => ({ ...p, d: resize(p.d, x, y, s), ...(p.line === undefined ? {} : { line: p.line * s }), ...(p.swell === undefined ? {} : { swell: p.swell * s }) }));
