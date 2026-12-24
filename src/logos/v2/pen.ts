/** Tools to draw with: smooth outlines, cut edges, engraved shading. All in a box of 100 by 100, all repeatable. */
import { hash01 } from '../../engine/rng';

export type Point = readonly [number, number];

/** One area or one line of a drawing. */
export interface Part {
  d: string;
  /** Which of the colours of the element it takes. */
  c: number;
  /** Where its outlines overlap they leave a hole; otherwise everything inside is filled. */
  evenOdd?: boolean;
  /** Drawn as a line this thick instead of being filled. */
  line?: number;
  /** Lines end square instead of round. */
  square?: boolean;
  /** Lighter above zero, darker below, from -1 to 1. */
  shade?: number;
  /** Fades to another colour of the element along the line from the first point to the second. */
  fade?: { to: number; from: Point; at: Point; shade?: number };
  /** Grown by this much all around, to close the hairline between two areas that touch. */
  swell?: number;
  opacity?: number;
  /** Removes what the drawing has so far, instead of adding to it. */
  cut?: boolean;
  /** Left out where the logo is small. */
  fine?: boolean;
  /** Only the piece inside this path is seen. */
  inside?: string;
}

export type Drawing = readonly Part[];

const n = (v: number) => String(Math.round(v * 100) / 100);
export const at = (x: number, y: number) => `${n(x)} ${n(y)}`;

/** Reads "x,y x,y! …"; a point followed by `!` is a corner. */
function read(points: string): { p: Point; corner: boolean }[] {
  return points.trim().split(/\s+/).map((word) => {
    const corner = word.endsWith('!');
    const [x, y] = word.replace('!', '').split(',').map(Number);
    return { p: [x!, y!] as const, corner };
  });
}

function spline(points: string, closed: boolean, ease: number): string {
  const list = read(points);
  const count = list.length;
  const get = (i: number) => (closed ? list[(i + count) % count] : list[i]);
  /** The way the curve runs through a point; none at a corner or at an open end. */
  const tangent = (i: number): Point => {
    const [a, b, c] = [get(i - 1), get(i)!, get(i + 1)];
    if (a === undefined || c === undefined || b.corner) return [0, 0];
    return [c.p[0] - a.p[0], c.p[1] - a.p[1]];
  };
  let d = `M${at(...list[0]!.p)}`;
  for (let i = 0; i < (closed ? count : count - 1); i++) {
    const [a, b] = [get(i)!.p, get(i + 1)!.p];
    const [s, t] = [tangent(i), tangent(i + 1)];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    // As long as the piece it bends, whatever the distance to the points beyond.
    const pull = (v: Point) => {
      const size = Math.hypot(v[0], v[1]);
      return size === 0 ? 0 : (long * ease) / size;
    };
    const [ks, kt] = [pull(s), pull(t)];
    d += `C${at(a[0] + s[0] * ks, a[1] + s[1] * ks)} ${at(b[0] - t[0] * kt, b[1] - t[1] * kt)} ${at(...b)}`;
  }
  return closed ? `${d}Z` : d;
}

/** The smooth closed outline through these points. */
export const blob = (points: string, ease = 0.36) => spline(points, true, ease);
/** The smooth open line through these points. */
export const curve = (points: string, ease = 0.36) => spline(points, false, ease);

export const polygon = (points: readonly Point[]) => (points.length === 0 ? '' : `M${points.map((p) => at(...p)).join('L')}Z`);
export const polyline = (points: readonly Point[]) => `M${points.map((p) => at(...p)).join('L')}`;

/** Every run of a path as points close to one another. Arcs included; absolute capital commands only. */
export function flatten(d: string, steps = 14): Point[][] {
  const runs: Point[][] = [];
  let run: Point[] = [];
  let [x, y] = [0, 0];
  const end = () => { if (run.length > 1) runs.push(run); run = []; };
  for (const [, command, rest] of d.matchAll(/([A-Z])([^A-Z]*)/g)) {
    const v = (rest!.match(/-?\d*\.?\d+/g) ?? []).map(Number);
    const to = (px: number, py: number) => { x = px; y = py; run.push([x, y]); };
    if (command === 'M') { end(); to(v[0]!, v[1]!); for (let i = 2; i < v.length; i += 2) to(v[i]!, v[i + 1]!); }
    else if (command === 'L') for (let i = 0; i < v.length; i += 2) to(v[i]!, v[i + 1]!);
    else if (command === 'H') to(v[0]!, y);
    else if (command === 'V') to(x, v[0]!);
    else if (command === 'C') {
      for (let i = 0; i < v.length; i += 6) {
        const [x0, y0] = [x, y];
        const [x1, y1, x2, y2, x3, y3] = v.slice(i, i + 6) as [number, number, number, number, number, number];
        for (let k = 1; k <= steps; k++) {
          const [t, u] = [k / steps, 1 - k / steps];
          to(u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
            u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3);
        }
      }
    } else if (command === 'Q') {
      for (let i = 0; i < v.length; i += 4) {
        const [x0, y0] = [x, y];
        const [x1, y1, x2, y2] = v.slice(i, i + 4) as [number, number, number, number];
        for (let k = 1; k <= steps; k++) {
          const [t, u] = [k / steps, 1 - k / steps];
          to(u * u * x0 + 2 * u * t * x1 + t * t * x2, u * u * y0 + 2 * u * t * y1 + t * t * y2);
        }
      }
    } else if (command === 'A') {
      for (let i = 0; i < v.length; i += 7) arcTo(v.slice(i, i + 7), x, y, steps * 2, to);
    } else if (command === 'Z') { const first = run[0]; end(); if (first !== undefined) [x, y] = first; }
  }
  end();
  return runs;
}

/** An arc of an ellipse whose axes are level, which is all these drawings use. */
function arcTo(v: number[], x0: number, y0: number, steps: number, to: (x: number, y: number) => void): void {
  let [rx, ry] = [v[0]!, v[1]!];
  const [large, sweep, x1, y1] = [v[3] === 1, v[4] === 1, v[5]!, v[6]!];
  const [px, py] = [(x0 - x1) / 2, (y0 - y1) / 2];
  const over = (px / rx) ** 2 + (py / ry) ** 2;
  if (over > 1) { rx *= Math.sqrt(over); ry *= Math.sqrt(over); }
  const k = Math.sqrt(Math.max(0, 1 / Math.max(over, 1e-9) - 1)) * (large === sweep ? -1 : 1) * (over > 1 ? 0 : 1);
  const [cx, cy] = [(k * rx * py) / ry + (x0 + x1) / 2, (-k * ry * px) / rx + (y0 + y1) / 2];
  const a0 = Math.atan2((y0 - cy) / ry, (x0 - cx) / rx);
  let turn = Math.atan2((y1 - cy) / ry, (x1 - cx) / rx) - a0;
  if (sweep && turn <= 0) turn += 2 * Math.PI;
  if (!sweep && turn >= 0) turn -= 2 * Math.PI;
  for (let i = 1; i <= steps; i++) {
    const a = a0 + (turn * i) / steps;
    to(cx + rx * Math.cos(a), cy + ry * Math.sin(a));
  }
}

export function within(runs: readonly (readonly Point[])[], x: number, y: number): boolean {
  let rows = sides.get(runs);
  if (rows === undefined) sides.set(runs, rows = sidesOf(runs));
  let odd = false;
  const row = rows.get(Math.floor(y));
  if (row === undefined) return false;
  for (let i = 0; i < row.length; i += 4) {
    const [yi, yj] = [row[i + 1]!, row[i + 3]!];
    if (yi > y !== yj > y && x < ((row[i + 2]! - row[i]!) * (y - yi)) / (yj - yi) + row[i]!) odd = !odd;
  }
  return odd;
}

/** The sides of a region by the row of the plane they cross, since engravings ask for thousands of points of the same one. */
const sides = new WeakMap<readonly (readonly Point[])[], Map<number, number[]>>();
function sidesOf(runs: readonly (readonly Point[])[]): Map<number, number[]> {
  const rows = new Map<number, number[]>();
  for (const run of runs) {
    for (let i = 0, j = run.length - 1; i < run.length; j = i++) {
      const [a, b] = [run[i]!, run[j]!];
      for (let y = Math.floor(Math.min(a[1], b[1])); y <= Math.max(a[1], b[1]); y++) {
        const row = rows.get(y);
        if (row === undefined) rows.set(y, [a[0], a[1], b[0], b[1]]);
        else row.push(a[0], a[1], b[0], b[1]);
      }
    }
  }
  return rows;
}

/** The same outline as if cut with a knife: short straight strokes of uneven length, slightly off the mark. */
export function handCut(d: string, seed: number, off = 0.7, stroke = 6): string {
  return flatten(d, 10).map((run, r) => {
    const points = run.map((p) => p);
    const first = points[0]!;
    const last = points.at(-1)!;
    if (Math.hypot(first[0] - last[0], first[1] - last[1]) > 0.01) points.push(first);
    const kept: Point[] = [first];
    let gone = 0;
    let target = stroke * (0.5 + hash01(seed, r, 0));
    for (let i = 1; i < points.length - 1; i++) {
      const [a, b, c] = [points[i - 1]!, points[i]!, points[i + 1]!];
      gone += Math.hypot(b[0] - a[0], b[1] - a[1]);
      const bend = Math.abs(wrap(Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0])));
      if (bend > 0.45 || gone >= target) {
        kept.push(b);
        gone = 0;
        target = stroke * (0.5 + hash01(seed, r, i));
      }
    }
    return polygon(kept.map(([x, y], i) => [x + (hash01(seed, r, i, 1) - 0.5) * 2 * off, y + (hash01(seed, r, i, 2) - 0.5) * 2 * off]));
  }).join('');
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** The same line with only the points that bend it by more than the eye can see. */
function straighten(points: Point[], by = 0.07): Point[] {
  if (points.length < 3) return points;
  const [[ax, ay], [bx, by2]] = [points[0]!, points.at(-1)!];
  const long = Math.hypot(bx - ax, by2 - ay) || 1;
  let [far, at] = [0, 0];
  for (let i = 1; i < points.length - 1; i++) {
    const off = Math.abs((points[i]![0] - ax) * (by2 - ay) - (points[i]![1] - ay) * (bx - ax)) / long;
    if (off > far) [far, at] = [off, i];
  }
  if (far <= by) return [points[0]!, points.at(-1)!];
  return [...straighten(points.slice(0, at + 1), by).slice(0, -1), ...straighten(points.slice(at), by)];
}

/** A closed outline written in as few characters as a tenth of a hundredth needs: steps from point to point. */
function tidy(points: Point[]): string {
  const whole = points.map(([x, y]) => [Math.round(x * 10), Math.round(y * 10)] as const);
  let d = `M${whole[0]![0] / 10} ${whole[0]![1] / 10}L`;
  whole.slice(1).forEach(([x, y], i) => { d += `${i === 0 ? '' : ' '}${x / 10} ${y / 10}`; });
  return `${d}Z`;
}

/**
 * The shading of an engraver: lines that follow a form and swell where it is dark. `line(i, t)` gives the point at
 * `t` (0 to 1) of the line `i`; `tone(x, y)` how dark it is there, from 0 (no line) to 1 (full).
 */
export function engrave(
  region: string, lines: number, line: (i: number, t: number) => Point, tone: (x: number, y: number) => number,
  thickest: number, steps = 60,
): string {
  const runs = flatten(region);
  let d = '';
  for (let i = 0; i < lines; i++) {
    let left: Point[] = [];
    let right: Point[] = [];
    const close = () => {
      if (left.length > 2) d += tidy([...straighten(left), ...straighten(right).reverse()]);
      left = [];
      right = [];
    };
    for (let k = 0; k <= steps; k++) {
      const p = line(i, k / steps);
      const q = line(i, (k + 0.5) / steps);
      const long = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const [nx, ny] = [-(q[1] - p[1]) / long, (q[0] - p[0]) / long];
      const dark = within(runs, p[0], p[1]) ? Math.min(1, tone(p[0], p[1])) : 0;
      if (dark <= 0.04) { close(); continue; }
      const half = (thickest * dark) / 2;
      left.push([p[0] + nx * half, p[1] + ny * half]);
      right.push([p[0] - nx * half, p[1] - ny * half]);
    }
    close();
  }
  return d;
}

/** Moves the points of a path through any function of the plane; curves stay curves. Not for arcs. */
export function warp(d: string, to: (x: number, y: number) => Point): string {
  return d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x: string, y: string) => at(...to(Number(x), Number(y))));
}

export const place = (d: string, x: number, y: number, scale = 1, turn = 0, mirror = false) => {
  const a = (turn * Math.PI) / 180;
  const [cos, sin] = [Math.cos(a) * scale, Math.sin(a) * scale];
  const m = mirror ? -1 : 1;
  return warp(d, (px, py) => [x + px * m * cos - py * sin, y + px * m * sin + py * cos]);
};
/** Seen in a mirror standing at `x`. */
export const mirrored = (d: string, x = 50) => warp(d, (px, py) => [2 * x - px, py]);

const K = 0.5523;
/** An ellipse made of curves, so that `warp` and `place` can take it. */
export function oval(cx: number, cy: number, rx: number, ry = rx): string {
  const p = (x: number, y: number) => at(cx + x * rx, cy + y * ry);
  return `M${p(-1, 0)}C${p(-1, -K)} ${p(-K, -1)} ${p(0, -1)}C${p(K, -1)} ${p(1, -K)} ${p(1, 0)}C${p(1, K)} ${p(K, 1)} ${p(0, 1)}C${p(-K, 1)} ${p(-1, K)} ${p(-1, 0)}Z`;
}
export const box = (x: number, y: number, w: number, h: number) => polygon([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);

export const polar = (cx: number, cy: number, r: number, degrees: number): Point => {
  const a = (degrees * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
};
export const times = <T>(count: number, make: (i: number) => T): T[] => Array.from({ length: count }, (_, i) => make(i));

export const fill = (c: number, ...d: string[]): Part => ({ d: d.join(''), c });
export const stroke = (c: number, line: number, ...d: string[]): Part => ({ d: d.join(''), c, line });
export const cut = (...d: string[]): Part => ({ d: d.join(''), c: 0, cut: true });
export const cutLine = (line: number, ...d: string[]): Part => ({ d: d.join(''), c: 0, cut: true, line });
export const fine = (part: Part): Part => ({ ...part, fine: true });
export const shade = (by: number, part: Part): Part => ({ ...part, shade: by });
