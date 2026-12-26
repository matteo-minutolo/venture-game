/** How the solid head is seen: turned, and lit by a warm light from above on the side it looks to. */
import type { Anatomy } from './anatomy';
import type { Field } from './solid';

export type Point = [x: number, y: number];
export type Vec = readonly [x: number, y: number, z: number];

export interface View {
  /** From the head's own axes to those of who looks. */
  turn: (x: number, y: number, z: number) => [number, number, number];
  /** Where the line of sight through (x, y) at depth z is, in the head's own axes. */
  back: (x: number, y: number, z: number) => [number, number, number];
  m: Float64Array;
}
export function viewOf({ yaw, pitch }: Pick<Anatomy, 'yaw' | 'pitch'>): View {
  const [c, s, k, t] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
  // First around the neck, then the nod.
  const m = Float64Array.from([c, 0, s, s * t, k, -c * t, -s * k, t, c * k]);
  return {
    m,
    turn: (x, y, z) => [m[0]! * x + m[1]! * y + m[2]! * z, m[3]! * x + m[4]! * y + m[5]! * z, m[6]! * x + m[7]! * y + m[8]! * z],
    back: (x, y, z) => [m[0]! * x + m[3]! * y + m[6]! * z, m[1]! * x + m[4]! * y + m[7]! * z, m[2]! * x + m[5]! * y + m[8]! * z],
  };
}

const norm = (x: number, y: number, z: number): Vec => {
  const n = Math.sqrt(x * x + y * y + z * z);
  return [x / n, y / n, z / n];
};
export const KEY = norm(0.62, -0.56, 0.62);
const FILL = norm(-0.75, -0.12, 0.62);
const HALF = norm(KEY[0], KEY[1], KEY[2] + 1);

/** What the light says of a point: how bright (0 to 1), how far from the light's edge, the shine, the way it faces. */
export interface Lit { tone: number; shine: number; rim: number; open: number }

export interface Seen { x0: number; y0: number; step: number; cols: number; rows: number; depth: Float32Array }
const FAR = -99;

/** Looks at a solid along a grid of lines of sight. */
export function look(field: Field, view: View, x0: number, y0: number, step: number, cols: number, rows: number, from = 13.5, to = -5.5): Seen {
  const depth = new Float32Array(cols * rows).fill(FAR);
  const { m } = view;
  const [dx, dy, dz] = [m[6]!, m[7]!, m[8]!], near = Math.max(0.02, 0.07 * step), least = 0.1 * step;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const j = r * cols + c, sx = x0 + c * step, sy = y0 + r * step;
    const ox = m[0]! * sx + m[3]! * sy, oy = m[1]! * sx + m[4]! * sy, oz = m[2]! * sx + m[5]! * sy;
    let z = from;
    // Most of the way is known from the points beside it.
    if (r > 0 && c > 0 && c + 1 < cols) {
      const a = depth[j - 1]!, b = depth[j - cols]!, e = depth[j - cols + 1]!;
      if (a > FAR && b > FAR && e > FAR) z = Math.min(from, Math.max(a, b, e, depth[j - cols - 1]!) + 0.5 + Math.min(1.6, 2.5 * step));
    }
    for (let k = 0; k < 40 && z > to; k++) {
      const d = field(ox + dx * z, oy + dy * z, oz + dz * z);
      if (k === 0 && d < 0.02 && z < from) { z = from; continue; }
      if (d < near) { depth[j] = z; break; }
      z -= Math.max(least, d * 0.96);
    }
  }
  return { x0, y0, step, cols, rows, depth };
}

/** The light without shadows, for a point that faces that way. */
export function lightOn(vx: number, vy: number, vz: number, clear: number, open: number): Lit {
  const nl = vx * KEY[0] + vy * KEY[1] + vz * KEY[2], w = Math.max(0, (nl + 0.22) / 1.22), key = w * w * (1.9 - 0.9 * w) * clear;
  const fill = Math.max(0, vx * FILL[0] + vy * FILL[1] + vz * FILL[2]), half = Math.max(0, vx * HALF[0] + vy * HALF[1] + vz * HALF[2]);
  return {
    tone: 0.07 + 0.66 * key + (0.24 * fill + 0.07 * (0.5 - 0.5 * vy)) * open * open,
    shine: half ** 22 * clear, rim: vx < 0 ? Math.max(0, 1 - vz) ** 3 * -vx * open : 0, open,
  };
}

/**
 * The same for a small picture, on a coarse grid, and the outline with it: each line of sight that
 * passes beside the head knows by how much, so that no other needs to be looked along.
 */
export function glimpse(field: Field, view: View, step: number, n: number): { seen: Seen; outline: Point[] } {
  const [x0, y0, cols, rows] = [-9.4, -12.6, Math.ceil(18.8 / step), Math.ceil(26 / step)];
  const depth = new Float32Array(cols * rows).fill(FAR), beside = new Float32Array(cols * rows);
  const { m } = view, [dx, dy, dz] = [m[6]!, m[7]!, m[8]!];
  let [left, right, top, foot] = [cols, 0, rows, 0];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const j = r * cols + c, sx = x0 + c * step, sy = y0 + r * step;
    // Far from the head, the point before already says that there is nothing here.
    const known = Math.max(c > 0 ? beside[j - 1]! : 0, r > 0 ? beside[j - cols]! : 0) - step;
    if (known > 1.5 * step) { beside[j] = known; continue; }
    const ox = m[0]! * sx + m[3]! * sy, oy = m[1]! * sx + m[4]! * sy, oz = m[2]! * sx + m[5]! * sy;
    let z = 12;
    if (r > 0 && c > 0 && depth[j - 1]! > FAR && depth[j - cols]! > FAR) z = Math.min(12, Math.max(depth[j - 1]!, depth[j - cols]!) + 1.5);
    let least = 99;
    for (let k = 0; k < 24 && z > -6; k++) {
      const d = field(ox + dx * z, oy + dy * z, oz + dz * z);
      if (d < 0.09) { depth[j] = z; least = 0; break; }
      if (d < least) least = d;
      // Once it moves away from the head it will not come back.
      else if (d > least + 1.2) break;
      z -= Math.max(0.15, d);
    }
    beside[j] = least;
    if (least === 0) { left = Math.min(left, c); right = Math.max(right, c); top = Math.min(top, r); foot = Math.max(foot, r); }
  }
  // The edge is as far from each of those lines, towards the middle, as they said.
  const cx = x0 + (step * (left + right)) / 2, cy = y0 + (step * (top + foot)) / 2, turn = 2 * Math.PI;
  const edge: [way: number, far: number][] = [];
  for (let r = Math.max(0, top - 1); r <= Math.min(rows - 1, foot + 1); r++) for (let c = Math.max(0, left - 1); c <= Math.min(cols - 1, right + 1); c++) {
    const j = r * cols + c;
    if (beside[j] === 0) continue;
    if (!((c > 0 && beside[j - 1] === 0) || (c + 1 < cols && beside[j + 1] === 0) || (r > 0 && beside[j - cols] === 0) || (r + 1 < rows && beside[j + cols] === 0))) continue;
    const x = x0 + c * step - cx, y = y0 + r * step - cy;
    edge.push([(Math.atan2(y, x) + turn) % turn, Math.sqrt(x * x + y * y) - beside[j]!]);
  }
  edge.sort((p, q) => p[0] - q[0]);
  const outline = Array.from({ length: n }, (_, i): Point => {
    // The mean of what is near that direction, the nearer the more.
    const w = (turn * i) / n;
    let sum = 0, all = 0;
    for (const [way, far] of edge) { const e = Math.abs(way - w), off = Math.min(e, turn - e) / 0.16, by = Math.exp(-off * off); sum += by * far; all += by; }
    const l = all > 0 ? sum / all : 8;
    return [cx + l * Math.cos(w), cy + l * Math.sin(w)];
  });
  const [w, h] = [right - left + 1, foot - top + 1], own = new Float32Array(w * h);
  for (let r = 0; r < h; r++) own.set(depth.subarray((r + top) * cols + left, (r + top) * cols + left + w), r * w);
  return { seen: { x0: x0 + left * step, y0: y0 + top * step, step, cols: w, rows: h, depth: own }, outline };
}

/** Lights a point of a solid. `shade` adds what else stands before the light. */
export function lightAt(field: Field, view: View, sx: number, sy: number, z: number, soft: number, steps: number, shade?: Field): Lit {
  const { m } = view;
  const [px, py, pz] = view.back(sx, sy, z);
  const e = soft;
  const a = field(px + e, py - e, pz - e), b = field(px - e, py - e, pz + e), c = field(px - e, py + e, pz - e), d = field(px + e, py + e, pz + e);
  let nx = a - b - c + d, ny = -a - b + c + d, nz = -a + b - c + d;
  const n = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
  nx /= n; ny /= n; nz /= n;
  const vx = m[0]! * nx + m[1]! * ny + m[2]! * nz, vy = m[3]! * nx + m[4]! * ny + m[5]! * nz, vz = m[6]! * nx + m[7]! * ny + m[8]! * nz;
  const [lx, ly, lz] = view.back(KEY[0], KEY[1], KEY[2]);
  const nl = vx * KEY[0] + vy * KEY[1] + vz * KEY[2];
  let clear = 1;
  if (nl > -0.2) {
    let t = 0.5;
    for (let k = 0; k < steps; k++) {
      const [qx, qy, qz] = [px + nx * 0.12 + lx * t, py + ny * 0.12 + ly * t, pz + nz * 0.12 + lz * t];
      let h = field(qx, qy, qz);
      if (shade !== undefined) h = Math.min(h, shade(qx, qy, qz));
      clear = Math.min(clear, 0.5 + (3.2 * h) / t);
      if (clear <= 0) { clear = 0; break; }
      t += Math.min(1.6, Math.max(steps > 5 ? 0.35 : 0.8, h));
      if (t > 9) break;
    }
    clear = clear * clear * (3 - 2 * clear);
  }
  let near = 0;
  const all = (o: number) => { const h = field(px + nx * o, py + ny * o, pz + nz * o); return shade === undefined ? h : Math.min(h, shade(px + nx * o, py + ny * o, pz + nz * o)); };
  near += Math.max(0, 0.45 - all(0.45)) * 0.9 + Math.max(0, 1.5 - all(1.5)) * 0.38;
  const open = Math.max(0, 1 - near);
  return lightOn(vx, vy, vz, clear, open);
}
