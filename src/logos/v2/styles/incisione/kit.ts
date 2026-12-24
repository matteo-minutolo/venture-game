/** The burin: fields of lines that swell in the shadow, ribs across a rounded limb, short hairs. */
import { hash01 } from '../../../../engine/rng';
import { blob, curve, fill, fine, flatten, mirrored, place, polygon, stroke, within, type Part, type Point } from '../../pen';

export const PAPER = 0;
export const INK = 1;
export const clamp = (v: number) => Math.max(0, Math.min(1, v));
export type Tone = (x: number, y: number) => number;

const two = (v: number) => String(Math.round(v * 100) / 100);
/** Ink lines are many: one decimal is enough for them, and written as short as a path allows. */
const ten = (v: number) => String(Math.round(v * 10) / 10);
const spot = ([x, y]: Point) => `${ten(x)} ${ten(y)}`;
const join = (points: readonly Point[]) => `M${points.map(spot).join('L')}Z`;

/** Darkness of a rounded thing lit from the upper left. */
export const ball = (cx: number, cy: number, rx: number, ry = rx, bias = 0.12, gain = 0.95): Tone =>
  (x, y) => clamp(bias + gain * (((x - cx) / rx) * 0.58 + ((y - cy) / ry) * 0.62));
export const both = (points: string, ease?: number) => { const d = blob(points, ease); return d + mirrored(d); };
export const twin = (half: string) => {
  const points = half.trim().split(/\s+/);
  const left = points.map((p) => {
    const [x, y] = p.replace('!', '').split(',');
    return { x: Number(x), text: `${(100 - Number(x)).toFixed(2)},${y}${p.endsWith('!') ? '!' : ''}` };
  }).filter((p) => p.x !== 50).reverse();
  return [...points, ...left.map((p) => p.text)].join(' ');
};
export const sym = (half: string, ease?: number) => blob(twin(half), ease);
export const lines = (points: string) => { const d = curve(points); return d + mirrored(d); };

export interface Hatch {
  /** Way of the lines, in degrees. */
  angle?: number; gap?: number; thick?: number;
  /** How far the middle of each line is pushed across, to turn round the form. */
  bend?: number;
  step?: number;
}
/** Parallel lines over an area, as thick as it is dark. */
export function hatch(region: string, tone: Tone, { angle = 0, gap = 1.75, thick = 1.25, bend = 0, step = 4 }: Hatch = {}): Part {
  const runs = flatten(region, 8);
  const all = runs.flat();
  const [x0, x1] = [Math.min(...all.map((p) => p[0])), Math.max(...all.map((p) => p[0]))];
  const [y0, y1] = [Math.min(...all.map((p) => p[1])), Math.max(...all.map((p) => p[1]))];
  const [cx, cy, r] = [(x0 + x1) / 2, (y0 + y1) / 2, Math.hypot(x1 - x0, y1 - y0) / 2 + 1];
  const [ux, uy] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
  const count = Math.ceil((2 * r + Math.abs(bend)) / gap);
  const samples = Math.ceil((2 * r) / step);
  let d = '';
  for (let i = 0; i < count; i++) {
    const off = -r - Math.max(0, bend) + i * gap;
    const at = (k: number) => {
      const s = -r + k * step;
      const o = off + bend * (1 - (s / r) ** 2);
      const slope = (-2 * bend * s) / (r * r);
      const [px, py] = [cx + ux * s - uy * o, cy + uy * s + ux * o];
      const long = Math.hypot(1, slope);
      const half = (thick * tone(px, py)) / 2;
      const [nx, ny] = [(-uy - ux * slope) / long, (ux - uy * slope) / long];
      return { px, py, half, nx, ny, inside: within(runs, px, py) };
    };
    const row = Array.from({ length: samples + 1 }, (_, k) => at(k));
    let open: typeof row = [];
    const close = () => {
      if (open.length > 1) d += join([...open.map((p): Point => [p.px + p.nx * p.half, p.py + p.ny * p.half]), ...open.reverse().map((p): Point => [p.px - p.nx * p.half, p.py - p.ny * p.half])]);
      open = [];
    };
    row.forEach((p, k) => {
      // One sample beyond the edge, that the outline cuts off.
      const near = p.inside || row[k - 1]?.inside === true || row[k + 1]?.inside === true;
      if (near && p.half > thick * 0.035) open.push(p); else close();
    });
    close();
  }
  return { ...fill(INK, d), inside: region };
}

/** An area of paper with its outline and its shading. */
export const form = (d: string, tone?: Tone, how?: Hatch, line = 0.95): Part[] => [
  fill(PAPER, d), ...(tone === undefined ? [] : [fine(hatch(d, tone, how))]), stroke(INK, line, d),
];

export interface Limb { gap?: number; thick?: number; cover?: number; line?: number; step?: number }
/** A round limb along a line, `width(t)` from its middle to its edge, with ribs on the dark side. */
export function limb(points: string, width: (t: number) => number, { gap = 1.6, thick = 1.1, cover = 1.25, line = 0.95 }: Limb = {}): Part[] {
  const path = flatten(curve(points), 10)[0]!;
  const reach = [0];
  for (let i = 1; i < path.length; i++) reach.push(reach[i - 1]! + Math.hypot(path[i]![0] - path[i - 1]![0], path[i]![1] - path[i - 1]![1]));
  const long = reach.at(-1)!;
  const along = (s: number) => {
    let i = 1;
    while (i < path.length - 1 && reach[i]! < s) i++;
    const k = (s - reach[i - 1]!) / Math.max(1e-6, reach[i]! - reach[i - 1]!);
    const [a, b] = [path[i - 1]!, path[i]!];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, ux: (b[0] - a[0]) / l, uy: (b[1] - a[1]) / l };
  };
  const sides = Math.max(5, Math.round(long / 6));
  const edge = (way: number) => Array.from({ length: sides + 1 }, (_, i) => {
    const p = along((long * i) / sides);
    const w = width(i / sides) * way;
    return `${two(p.x - p.uy * w)},${two(p.y + p.ux * w)}`;
  });
  const [a, b] = [edge(1), edge(-1).reverse()];
  const mark = (list: string[]) => list.map((p, i) => (i === 0 || i === list.length - 1 ? `${p}!` : p));
  const outline = blob([...mark(a), ...mark(b)].join(' '), 0.34);
  let d = '';
  for (let s = gap * 0.6; s < long; s += gap) {
    const p = along(s);
    const w = width(s / long);
    const dark = -p.uy * 0.58 + p.ux * 0.66;
    const way = dark >= 0 ? 1 : -1;
    const depth = w * cover * (0.45 + 0.75 * Math.abs(dark));
    const from: Point = [p.x - p.uy * w * way, p.y + p.ux * w * way];
    const to: Point = [from[0] + p.uy * depth * way, from[1] - p.ux * depth * way];
    const mid: Point = [(from[0] + to[0]) / 2 + p.ux * w * 0.34, (from[1] + to[1]) / 2 + p.uy * w * 0.34];
    const h = (thick * (0.6 + 0.4 * Math.abs(dark))) / 2;
    const q = (f: number) => spot([mid[0] + p.ux * f, mid[1] + p.uy * f]);
    d += `M${spot([from[0] + p.ux * h, from[1] + p.uy * h])}Q${q(h * 0.8)} ${spot(to)}Q${q(-h * 0.8)} ${spot([from[0] - p.ux * h, from[1] - p.uy * h])}Z`;
  }
  return [fill(PAPER, outline), fine(fill(INK, d)), stroke(INK, line, outline)];
}
export const taper = (from: number, to: number, power = 1) => (t: number) => from + (to - from) * t ** power;

/** Short hairs over an area: `way` gives their direction in degrees, `tone` how many and how thick. */
export function hairs(region: string, tone: Tone, way: Tone, { long = 5, thick = 0.9, gap = 3, seed = 1 } = {}): Part {
  const runs = flatten(region, 8);
  const all = runs.flat();
  const [x0, x1] = [Math.min(...all.map((p) => p[0])), Math.max(...all.map((p) => p[0]))];
  const [y0, y1] = [Math.min(...all.map((p) => p[1])), Math.max(...all.map((p) => p[1]))];
  let d = '';
  for (let r = 0; y0 + r * gap * 0.8 <= y1; r++) {
    for (let c = 0; x0 + c * gap <= x1; c++) {
      const x = x0 + (c + (r % 2) * 0.5 + (hash01(seed, r, c) - 0.5) * 0.6) * gap;
      const y = y0 + (r + (hash01(seed, c, r, 1) - 0.5) * 0.6) * gap * 0.8;
      const dark = tone(x, y);
      if (!within(runs, x, y) || dark < 0.06 + hash01(seed, r, c, 2) * 0.45) continue;
      const a = ((way(x, y) + (hash01(seed, r, c, 3) - 0.5) * 16) * Math.PI) / 180;
      const l = long * (0.7 + hash01(seed, r, c, 4) * 0.6);
      const h = thick * (0.4 + dark * 0.6) / 2;
      const [ux, uy] = [Math.cos(a), Math.sin(a)];
      d += `M${spot([x - uy * h, y + ux * h])}L${spot([x + ux * l, y + uy * l])}L${spot([x + uy * h, y - ux * h])}Z`;
    }
  }
  return { ...fine(fill(INK, d)), inside: region };
}

/** A lock of hair or a feather: a leaf with a bent tip and its own strands. */
export function lock(x: number, y: number, long: number, wide: number, turn: number, bend: number, strands = 3): Part[] {
  const d = place(blob(`0,${-wide} ${long * 0.5},${-wide * 0.9 + bend * 0.4} ${long},${bend}! ${long * 0.55},${wide * 0.8 + bend * 0.55} 0,${wide}`), x, y, 1, turn);
  const inner = Array.from({ length: strands }, (_, k) => {
    const o = strands === 1 ? 0 : (k / (strands - 1)) * 2 - 1;
    return place(curve(`${long * 0.06},${o * wide * 0.55} ${long * 0.45},${o * wide * 0.45 + bend * 0.34} ${long * (0.84 - Math.abs(o) * 0.14)},${bend * 0.78 + o * 0.4}`), x, y, 1, turn);
  });
  return [fill(PAPER, d), fine(stroke(INK, 0.6, ...inner)), stroke(INK, 0.8, d)];
}
export const poly = (...points: Point[]) => polygon(points);
/** The ground under something that stands: a few broken lines. */
export const ground = (y: number, x0: number, x1: number): Part => fine(stroke(INK, 0.9,
  `M${x0} ${y}L${x1} ${y + 0.6}`, `M${x0 + (x1 - x0) * 0.1} ${y + 2.2}L${x0 + (x1 - x0) * 0.52} ${y + 2.4}`, `M${x0 + (x1 - x0) * 0.6} ${y + 2.4}L${x0 + (x1 - x0) * 0.9} ${y + 2.2}`));
/** Moves and resizes, and writes as short as can be, a path of any absolute commands, arcs of circles included. */
const resize = (d: string, x: number, y: number, s: number) => d.replace(/([A-Z])([^A-Z]*)/g, (_, command: string, rest: string) => {
  const n = (v: number) => String(Math.round(v * 10) / 10);
  const v = (rest.match(/-?\d*\.?\d+/g) ?? []).map(Number);
  const moved = v.map((q, i) => {
    if (command === 'H') return x + q * s;
    if (command === 'V') return y + q * s;
    if (command === 'A') return [q * s, q * s, q, q, q, x + q * s, y + q * s][i % 7]!;
    return (i % 2 === 0 ? x : y) + q * s;
  });
  return command + moved.map(n).join(' ').replace(/ -/g, '-').replace(/(^|[ -])0\./g, '$1.');
});
/** Parts moved and resized together, to one decimal: an engraving is the heaviest of all drawings. */
export const put = (parts: readonly Part[], x: number, y: number, s: number): Part[] => parts.map((p) => ({
  ...p, d: resize(p.d, x, y, s), ...(p.line === undefined ? {} : { line: p.line * s }), ...(p.inside === undefined ? {} : { inside: resize(p.inside, x, y, s) }),
}));
/** Parts turned around a point; for paths without arcs. */
export const turned = (parts: readonly Part[], degrees: number, x = 50, y = 50): Part[] => {
  const to = (d: string) => place(place(d, -x, -y), x, y, 1, degrees);
  return parts.map((p) => ({ ...p, d: to(p.d), ...(p.inside === undefined ? {} : { inside: to(p.inside) }) }));
};
/** A thin thing that must show on dark as well as on light: paper between two ink lines. */
export const wire = (width: number, ...d: string[]): Part[] => [stroke(INK, width + 1.8, ...d), stroke(PAPER, width, ...d)];
