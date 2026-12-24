/** What lets a block be cut quickly and still by hand: rows of gouge marks that follow a form, and a proof that fills the sheet. */
import { hash01 } from '../../../../engine/rng';
import { blob, cut, fill, flatten, handCut, mirrored, oval, place, within, type Drawing, type Part } from '../../pen';
import { gouge } from './knife';

export const nick = (seed: number, ...d: string[]): Part => cut(...d.map((x, i) => handCut(x, seed + i, 0.35)));

interface Grain { gap?: number; long?: number; wide?: number; where?: (x: number, y: number) => number }
const marks = (seed: number, d: string, turn: number | ((x: number, y: number) => number), { gap = 5.4, long = 11, wide = 1.7, where = () => 0.7 }: Grain = {}): string[] => {
  const runs = flatten(d, 6);
  const all = runs.flat();
  const [x0, x1] = [Math.min(...all.map((p) => p[0])), Math.max(...all.map((p) => p[0]))];
  const [y0, y1] = [Math.min(...all.map((p) => p[1])), Math.max(...all.map((p) => p[1]))];
  const list: string[] = [];
  const lead = typeof turn === 'number' ? turn : null;
  /** Rows run along the grain where it is the same everywhere, or level where it is not. */
  const a0 = ((lead ?? 0) * Math.PI) / 180;
  const [cx, cy, reach] = [(x0 + x1) / 2, (y0 + y1) / 2, Math.hypot(x1 - x0, y1 - y0) / 2];
  let i = 0;
  for (let v = -reach; v < reach; v += gap) {
    for (let u = -reach + (i % 2) * long * 0.6; u < reach; u += lead === null ? gap * 1.25 : long * 1.25, i++) {
      const [ju, jv] = [u + (hash01(seed, i) - 0.5) * long * 0.4, v + (hash01(seed, i, 1) - 0.5) * gap * 0.4];
      const [x, y] = [cx + ju * Math.cos(a0) - jv * Math.sin(a0), cy + ju * Math.sin(a0) + jv * Math.cos(a0)];
      if (hash01(seed, i, 2) > where(x, y)) continue;
      const turned = (typeof turn === 'number' ? turn : turn(x, y)) + (hash01(seed, i, 3) - 0.5) * 12;
      const size = long * (0.7 + hash01(seed, i, 4) * 0.5);
      const [c, s] = [Math.cos((turned * Math.PI) / 180), Math.sin((turned * Math.PI) / 180)];
      const inside = ([[-2, 0], [size + 2, 0], [size / 2, wide + 1.4], [size / 2, -wide - 1.4]] as const).every(([p, q]) => within(runs, x + p * c - q * s, y + p * s + q * c));
      if (inside) list.push(gouge(x, y, size, turned, wide));
    }
  }
  return list;
};
/** Rows of gouge marks inside a form; `where` tells how likely a mark is at each place. */
export const grain = (seed: number, d: string, turn: number | ((x: number, y: number) => number), how?: Grain): Part => cut(...marks(seed, d, turn, how));
/** The same marks left standing instead of cut away. */
export const spared = (seed: number, c: number, d: string, turn: number | ((x: number, y: number) => number), how?: Grain): Part => ({ d: marks(seed, d, turn, how).join(''), c });
/** Marks that go round a centre, and marks that run away from it. */
export const around = (cx: number, cy: number, squash = 1) => (x: number, y: number) => (Math.atan2((y - cy) * squash, x - cx) * 180) / Math.PI + 90;
export const away = (cx: number, cy: number) => (x: number, y: number) => (Math.atan2(y - cy, x - cx) * 180) / Math.PI;

/** Brings a block, however it was drawn, to fill the field of 100 by 100. */
export function fit(parts: Drawing, margin = 1): Drawing {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of parts) if (p.cut !== true) for (const [x, y] of flatten(p.d, 4).flat()) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
  const s = (100 - 2 * margin) / Math.max(x1 - x0, y1 - y0);
  return parts.map((p) => ({ ...p, d: place(p.d, 50 - ((x0 + x1) / 2) * s, 50 - ((y0 + y1) / 2) * s, s) }));
}

/** A closed outline of which only the right half is given, from top to bottom. */
export const twin = (half: string, ease?: number): string => {
  const points = half.trim().split(/\s+/);
  const left = points.filter((p) => Number(p.split(',')[0]) !== 50).map((p) => { const [x, y] = p.split(','); return `${(100 - Number(x)).toFixed(2)},${y}`; }).reverse();
  return blob([...points, ...left].join(' '), ease);
};
/** The same shape on both sides of the middle. */
export const both = (d: string): string => d + mirrored(d);
/** The line the figure stands on. */
export const ledge = (seed: number, y: number, x0 = 0, x1 = 100): Part => fill(0, handCut(blob(`${x0},${y}! ${x0 + (x1 - x0) * 0.4},${y - 1} ${x0 + (x1 - x0) * 0.7},${y + 0.4} ${x1},${y - 1.6}! ${x1 - 2},${y + 4} ${(x0 + x1) / 2},${y + 5} ${x0 + 3},${y + 4.6}!`), seed));
/** A disc drawn with curves, which can be moved with the rest. */
export const disc = (x: number, y: number, r: number): string => oval(x, y, r);
