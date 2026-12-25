/**
 * The head as a solid: a surface worked out from the measures, turned a little to one side, with
 * the light that falls on it. Whoever draws asks where a point of the face is, and how bright.
 */
import { smoothstep } from './anatomy';
import type { Anatomy } from './anatomy';

export type Point = [x: number, y: number];
/** Brightness of a picture, row by row, and what part of each row the head takes. */
export interface Relief { x0: number; y0: number; step: number; cols: number; rows: number; tone: Float32Array; left: Float32Array; right: Float32Array }

/** Where the light comes from: above, in front, from the side the face looks to. */
const LIGHT = [0.5, -0.52, 0.69] as const;

const bell = (x: number, sx: number) => Math.exp(-(x * x) / (sx * sx));
const mound = (x: number, y: number, sx: number, sy: number) => {
  const e = (x * x) / (sx * sx) + (y * y) / (sy * sy);
  return e > 9 ? 0 : Math.exp(-e);
};

/** A smooth curve through the points, by their first number. */
function through(knots: readonly Point[]): (at: number) => number {
  const slopes = knots.map(([x, y], i) => {
    const [a, b] = [knots[i - 1], knots[i + 1]];
    if (a === undefined || b === undefined) return 0;
    const [l, r] = [(y - a[1]) / (x - a[0]), (b[1] - y) / (b[0] - x)];
    return l * r <= 0 ? 0 : (2 * l * r) / (l + r);
  });
  slopes[slopes.length - 1] = 2 * ((knots.at(-1)![1] - knots.at(-2)![1]) / (knots.at(-1)![0] - knots.at(-2)![0]));
  return (at) => {
    let i = 1;
    while (i < knots.length - 1 && at > knots[i]![0]) i++;
    const [x0, y0] = knots[i - 1]!, [x1, y1] = knots[i]!;
    const h = x1 - x0, t = Math.min(1, Math.max(0, (at - x0) / h));
    return (1 + 2 * t) * (1 - t) ** 2 * y0 + t * (1 - t) ** 2 * h * slopes[i - 1]! + t * t * (3 - 2 * t) * y1 + t * t * (t - 1) * h * slopes[i]!;
  };
}

/** How far the point is from the segment, as a soft groove. */
function groove(x: number, y: number, ax: number, ay: number, bx: number, by: number, width: number): number {
  const [dx, dy] = [bx - ax, by - ay];
  const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  const d = (x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2;
  return d > 9 * width * width ? 0 : Math.exp(-d / (width * width)) * Math.min(1, 4 * t + 0.35, 4 * (1 - t) + 0.25);
}

export interface Head {
  width: (y: number) => number;
  /** Depth of the skin at a point of the front, before the head is turned. */
  depth: (x: number, y: number) => number;
  /** The same without the features. */
  oval: (x: number, y: number) => number;
  /** Where a point of the face goes once the head is turned; `out` lifts it from the skin. */
  at: (x: number, y: number, out?: number) => Point;
  turn: (x: number, y: number, z: number) => [x: number, y: number, z: number];
  cos: number; sin: number;
  /** `fine` is the side of a cell; the light is worked out for each. */
  relief: (fine: number) => Relief;
}

export function headOf(a: Anatomy): Head {
  const { old, fat, gaunt, sex } = a;
  const m = sex === 'm' ? 1 : 0;
  const TOP = -1.15, ROUND = -0.4;
  const low = a.chin + 0.03;
  const widths = through([
    [ROUND, a.temple], [-0.1, (a.temple + a.cheek) / 2 - 0.006], [0.2, a.cheek], [0.45, a.cheek * 0.55 + a.jaw * 0.47],
    [0.72, a.jaw], [0.9, a.jaw * 0.6 + a.chinWidth * 0.52], [a.chin - 0.11, a.chinWidth], [a.chin - 0.03, a.chinWidth * 0.7], [low, 0.03],
  ]);
  const fronts = through([[ROUND, 0.8], [0, 0.775], [0.45, 0.77], [0.8, 0.77], [a.chin - 0.14, 0.76], [a.chin - 0.03, 0.66], [low, 0.4]]);
  const dome = (y: number) => Math.sqrt(Math.max(0, 1 - ((ROUND - y) / (ROUND - TOP)) ** 2.08));
  const width = (y: number) => (y < ROUND ? a.temple * dome(y) : widths(y));
  const front = (y: number) => (y < ROUND ? 0.8 * dome(y) : fronts(y));

  const { noseY, noseOut, noseWide, mouthY, mouthW, eyeX, browY } = a;
  const root = -0.13;
  const bridge = 0.068 + 0.12 * (noseWide - 0.1);
  const lips = mouthW * 0.95, warmth = Math.max(0, a.smile) / 0.07;
  const sag = 0.02 + 0.05 * old;
  /** What the features add to the oval of the head. */
  const features = (x: number, y: number): number => {
    const s = Math.abs(x);
    if (y < -0.75 || s > 0.75) return 0;
    let z = 0;
    // The brow and what holds the eye.
    z += a.browRidge * mound(s - 0.27, y - browY - 0.045, 0.27, 0.075) - 0.035 * m * mound(x, y + 0.42, 0.5, 0.1);
    z -= (0.095 + 0.04 * old + 0.03 * m) * mound(s - eyeX + 0.015, y + 0.035, 0.19, 0.115);
    z += 0.085 * mound(s - eyeX, y - 0.005, 0.135, 0.085);
    z -= (0.012 + 0.03 * old) * mound(s - eyeX + 0.03, y - 0.145, 0.15, 0.03) - 0.028 * old * mound(s - eyeX, y - 0.1, 0.12, 0.035);
    // The nose, from between the eyes to its wings.
    if (y > root - 0.12 && y < noseY + 0.14 && s < 0.42) {
      const t = (y - root) / (noseY - root);
      const rise = t < 0 ? 0.05 * bell(y - root, 0.1) : 0.05 + (noseOut - 0.05) * Math.min(1, t) ** 1.25 + a.noseHump * bell(t - 0.42, 0.24);
      const end = t <= 0.95 ? 1 : bell(y - noseY + 0.05 * (noseY - root), 0.085);
      const wide = bridge + (noseWide * 0.7 - bridge) * smoothstep(0.35, 1, t);
      z += rise * end * Math.exp(-((s / wide) ** 1.9));
      z += 0.05 * mound(x, y - noseY + 0.03, noseWide * 0.72, 0.075);
      z += 0.1 * mound(s - noseWide * 0.86, y - noseY + 0.005, 0.05, 0.06);
    }
    // Cheeks: the bone, the hollow, the fold that runs from the nose to the mouth.
    z += (0.05 + 0.018 * a.part.cheekbones) * mound(s - 0.47, y - 0.24 - sag, 0.2, 0.13) + 0.05 * fat * mound(s - 0.4, y - 0.45 - sag, 0.2, 0.18);
    z -= (0.035 + 0.035 * m) * gaunt * mound(s - 0.47, y - 0.58, 0.13, 0.19);
    const fold = 0.004 + 0.034 * Math.min(old ** 0.75, 0.35 + 0.5 * old) + 0.007 * fat + 0.007 * warmth;
    z -= fold * groove(s, y, noseWide + 0.035, noseY - 0.03, mouthW + 0.07, mouthY + 0.03, 0.033);
    z += fold * 0.8 * groove(s, y, noseWide + 0.11, noseY, mouthW + 0.13, mouthY, 0.055);
    z += 0.022 * warmth * mound(s - 0.4, y - 0.3 - sag, 0.19, 0.12);
    z -= 0.024 * old * (1 - 0.5 * warmth) * groove(s, y, mouthW + 0.01, mouthY + 0.03, mouthW + 0.05, mouthY + 0.22, 0.03);
    z += 0.05 * smoothstep(0.35, 1, old) * (0.4 + fat) * mound(s - 0.4, y - 0.93, 0.1, 0.11);
    // The mouth: the round of the teeth, the lips, the line between them.
    if (y > noseY && y < a.chin) {
      // The mouth curves with the expression.
      const lined = y - mouthY + a.smile * Math.min(1.4, (s / mouthW) ** 2);
      z += 0.05 * (1 - 0.5 * old) * mound(x, y - mouthY, 0.3, 0.17);
      z += 0.036 * mound(x, lined + a.lipUp * 0.55, lips * 0.75, a.lipUp * 0.8) * (0.4 + 9 * a.lipUp);
      z += 0.05 * mound(x, lined - a.lipDown * 0.6, lips * 0.62, a.lipDown * 0.75) * (0.4 + 6 * a.lipDown);
      z -= 0.045 * bell(lined, 0.017) * Math.exp(-((s / mouthW) ** 6));
      z -= (0.007 + 0.02 * old) * mound(s - mouthW - 0.015, lined, 0.045, 0.05);
      z -= 0.014 * mound(x, y - (noseY + mouthY) / 2 - 0.03, 0.035, 0.06);
      z -= 0.045 * mound(x, y - mouthY - a.lipDown - 0.075, 0.18, 0.05);
      z += (0.05 + 0.02 * m) * mound(x, y - a.chin + 0.12, 0.17, 0.1);
    }
    // Lines of the forehead, soft: the sharp ones are drawn.
    if (old > 0.1 && y < browY - 0.05) z += 0.006 * old * Math.sin((y - browY) * 46) * bell(s, 0.42);
    z -= 0.04 * smoothstep(0.3, 1, old) * mound(s - 0.66, y + 0.33, 0.12, 0.2);
    return z;
  };

  const FLAT = 2.35;
  // The edge of the jaw rises from the chin to the ear: lower down, only the front is left.
  const behind = (y: number) => 0.52 * smoothstep(0.5, 1.12, y);
  const back = (y: number) => (y < ROUND ? 0.9 * dome(y) : 0.9 - 0.82 * smoothstep(0.12, 0.62, y));
  const oval = (x: number, y: number) => {
    const w = width(y);
    const r = w <= 0 ? 1 : Math.min(1, Math.abs(x) / w);
    return behind(y) + (front(y) - behind(y)) * (1 - r ** FLAT) ** (1 / FLAT);
  };
  const depth = (x: number, y: number) => oval(x, y) + features(x, y);
  const [cos, sin] = [Math.cos(a.yaw), Math.sin(a.yaw)];
  const turn = (x: number, y: number, z: number): [number, number, number] => [x * cos + z * sin, y, z * cos - x * sin];
  const at = (x: number, y: number, out = 0): Point => {
    const [sx, sy] = turn(x, y, depth(x, y) + out);
    return [sx, sy];
  };

  const relief = (step: number): Relief => {
    const x0 = -1.05, y0 = TOP - 0.02, cols = Math.ceil(2.15 / step), rows = Math.ceil((low - y0) / step) + 1;
    const far = new Float32Array(cols * rows).fill(-9), tone = new Float32Array(cols * rows);
    const left = new Float32Array(rows).fill(9), right = new Float32Array(rows).fill(-9);
    // One row of the solid is one row of the picture: the head turns, it does not nod.
    const N = Math.max(28, Math.ceil(3.2 / step));
    // From behind the near ear, over the face, to behind the far one.
    const angles = Array.from({ length: N }, (_, i) => (((2.7 * i) / (N - 1) - 1.35) * Math.PI) / 2);
    const across = angles.map((t) => (Math.cos(t) >= 0 ? Math.sign(t) * Math.abs(Math.sin(t)) ** (2 / FLAT) : Math.sin(t)));
    const outwards = angles.map((t) => (Math.cos(t) >= 0 ? Math.cos(t) ** (2 / FLAT) : Math.cos(t)));
    const rowOf = (y: number): { xs: Float32Array; zs: Float32Array } | null => {
      const w = width(y);
      if (w <= 0.02 || y > low) return null;
      const z0 = behind(y), f = front(y) - z0, b = back(y);
      const xs = new Float32Array(N), zs = new Float32Array(N);
      for (let i = 0; i < N; i++) {
        xs[i] = w * across[i]!;
        zs[i] = outwards[i]! >= 0 ? z0 + f * outwards[i]! + features(xs[i]!, y) : z0 + b * outwards[i]!;
      }
      return { xs, zs };
    };
    // The surface of three rows at a time: the one drawn needs its neighbours, to know how it leans.
    let [before, now, after] = [rowOf(y0 - step), rowOf(y0), rowOf(y0 + step)];
    const lit = new Float32Array(N), sx = new Float32Array(N), sz = new Float32Array(N);
    for (let r = 0; r < rows; r++, [before, now, after] = [now, after, rowOf(y0 + (r + 1) * step)]) {
      if (now === null) continue;
      const [up, down] = [before ?? now, after ?? now];
      const { xs, zs } = now;
      for (let i = 0; i < N; i++) {
        sx[i] = xs[i]! * cos + zs[i]! * sin;
        sz[i] = zs[i]! * cos - xs[i]! * sin;
        if (sx[i]! < left[r]!) left[r] = sx[i]!;
        if (sx[i]! > right[r]!) right[r] = sx[i]!;
        const p = i === 0 ? 0 : i - 1, q = i === N - 1 ? i : i + 1;
        const tx = xs[q]! - xs[p]!, tz = zs[q]! - zs[p]!;
        const vx = down.xs[i]! - up.xs[i]!, vy = (up === now || down === now ? 1 : 2) * step, vz = down.zs[i]! - up.zs[i]!;
        const mx = -tz * vy, my = tz * vx - tx * vz, mz = tx * vy;
        const n = Math.sqrt(mx * mx + my * my + mz * mz) || 1;
        const rx = (mx * cos + mz * sin) / n, ny = my / n, rz = (mz * cos - mx * sin) / n;
        const key = Math.max(0, rx * LIGHT[0] + ny * LIGHT[1] + rz * LIGHT[2]);
        const fill = Math.max(0, -0.6 * rx + 0.1 * ny + 0.55 * rz);
        const half = Math.max(0, rx * 0.27 - ny * 0.28 + rz * 0.92);
        const rim = Math.max(0, -rx) ** 3 * 0.12;
        lit[i] = 0.13 + 0.62 * key + 0.2 * fill + rim + 0.1 * half ** 26 - 0.05 * Math.max(0, ny);
      }
      for (let i = 0; i + 1 < N; i++) {
        const [a0, b0] = [sx[i]!, sx[i + 1]!];
        if (b0 <= a0) continue;
        for (let col = Math.max(0, Math.ceil((a0 - x0) / step)); col < cols && x0 + col * step <= b0; col++) {
          const t = (x0 + col * step - a0) / (b0 - a0);
          const z = sz[i]! + t * (sz[i + 1]! - sz[i]!);
          const j = r * cols + col;
          if (z > far[j]!) { far[j] = z; tone[j] = lit[i]! + t * (lit[i + 1]! - lit[i]!); }
        }
      }
    }
    castShadows(far, tone, cols, rows, step);
    // A young face, and a woman's more, takes the light softly.
    const softer = 0.27 * Math.max(0, 1 - 1.35 * old) * (1.25 - 0.5 * m);
    for (let j = 0; j < tone.length; j++) tone[j] = tone[j]! + softer * (0.68 - tone[j]!);
    // Outside the head goes on what is at its edge: whoever draws cuts it there.
    for (let r = 0; r < rows; r++) {
      if (left[r]! > right[r]!) continue;
      const [c0, c1] = [Math.ceil((left[r]! - x0) / step), Math.min(cols - 1, Math.floor((right[r]! - x0) / step))];
      for (let c = 0; c < c0; c++) tone[r * cols + c] = tone[r * cols + c0]!;
      for (let c = c1 + 1; c < cols; c++) tone[r * cols + c] = tone[r * cols + c1]!;
    }
    for (let r = rows - 1; r >= 0; r--) if (left[r]! > right[r]! && r > rows / 2) for (let c = 0; c < cols; c++) tone[r * cols + c] = 0.2;
    for (let r = Math.floor(rows / 2); r >= 0; r--) if (left[r]! > right[r]!) for (let c = 0; c < cols; c++) tone[r * cols + c] = tone[(r + 1) * cols + c]!;
    return { x0, y0, step, cols, rows, tone, left, right };
  };
  return { width, depth, oval, at, turn, cos, sin, relief };
}

/** What stands between a point and the light darkens it: the nose on the cheek, the brow on the eye. */
function castShadows(far: Float32Array, tone: Float32Array, cols: number, rows: number, step: number): void {
  const before = tone.slice();
  const stride = Math.max(0.03, step * 0.8), reach = Math.ceil(0.33 / stride);
  const [lx, ly, lz] = LIGHT;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const j = r * cols + c;
      if (far[j]! < -8) continue;
      let hidden = 0;
      for (let k = 1; k <= reach; k++) {
        const [cc, rr] = [Math.round(c + (lx * stride * k) / step), Math.round(r + (ly * stride * k) / step)];
        if (cc < 0 || rr < 0 || cc >= cols) break;
        const above = far[rr * cols + cc]! - (far[j]! + lz * stride * k);
        if (above > hidden) hidden = above;
      }
      if (hidden > 0.004) tone[j] = before[j]! * (1 - 0.4 * Math.min(1, hidden / 0.07));
    }
  }
}
