/** The skin as a small painting: the light on the solid, and the colour of each part of the face. */
import type { Anatomy } from './anatomy';
import { smoothstep } from './anatomy';
import { lipsAt, mouthAt, ORIGIN, place, UNIT } from './features';
import { hex, LIPS, mix, ramp, rgb, SKINS, times } from './palette';
import type { Rgb } from './palette';
import { lightAt, lightOn, look } from './light';
import type { Point, View } from './light';
import { png } from './png';
import type { Picture } from './shapes';
import type { Field } from './solid';

export function skinTone(a: Anatomy): (t: number) => Rgb {
  // The years take some colour away.
  const skin = mix(SKINS[a.gene.skin]!, rgb('#a98d72'), 0.12 * a.old);
  const dark = a.gene.skin / 9;
  return ramp([
    [0, times(skin, rgb(dark > 0.6 ? '#3c2624' : '#4c2c28'))], [0.2, times(skin, rgb('#8c5e52'))], [0.42, times(skin, rgb('#cda292'))], [0.64, times(skin, rgb('#fbeee6'))],
    [0.84, mix(skin, rgb('#fff0da'), 0.36)], [1, mix(skin, rgb('#fff8ec'), 0.72 - 0.16 * dark)],
  ]);
}

/** How much hair covers the skin at a point of the head, and in what colour: for shorn heads, hairlines and beards. */
export type Cover = (x: number, y: number, z: number) => number;

export interface Layer { step: number; x0: number; y0: number; cols: number; rows: number }

export function paintSkin(a: Anatomy, field: Field, view: View, { step, x0, y0, cols, rows }: Layer, options: { shade?: Field | undefined; cover?: Cover | undefined; hair?: Rgb; face: boolean; soft: number; steps: number; /** The outline, when it is known: nothing is looked for outside it. */ edge?: readonly Point[] }): Picture {
  const seen = look(field, view, x0, y0, step, cols, rows, options.edge && insideOf(options.edge, 0.6 * step));
  const tone = skinTone(a);
  const LEVELS = options.steps === 0 ? 24 : 160, table = new Float32Array(3 * (LEVELS + 1));
  for (let i = 0; i <= LEVELS; i++) table.set(tone(i / LEVELS), 3 * i);
  const pixels = new Uint8Array(3 * cols * rows), known = new Uint8Array(cols * rows);
  const { male, noseY, noseOut, cheek, chinY, eyeX, mouthW } = a.form;
  const lip = mix(LIPS[a.gene.skin]!, rgb('#a87a70'), 0.35 * a.old), dark = a.gene.skin / 9;
  const lipStrong = a.sex === 'f' ? 0.8 - 0.2 * a.old : 0.5;
  const red = [1 + 0.02 * (1 - dark), 0.8 + 0.1 * dark, 0.78 + 0.08 * dark] as const;
  const blood = (a.sex === 'f' ? 0.45 : 0.38) + 0.15 * a.young;
  /** The brown spots of great age, on the temples and the cheeks. */
  const spots = a.old < 0.7 ? [] : Array.from({ length: Math.round(30 * (a.old - 0.65)) }, (_, i) => [(a.draw(800 + 3 * i) < 0.5 ? -1 : 1) * (2.5 + 4 * a.draw(801 + 3 * i)), -8 + 12 * a.draw(802 + 3 * i) ** 1.3, 0.03 + 0.1 * a.draw(803 + 3 * i)] as const);
  const smooth = (0.18 + 0.16 * a.young) * (1 - a.old) * (1 - 0.35 * male);
  /** For small pictures the way the skin faces comes from the depths alone. */
  const rough = (c: number, r: number) => {
    const at = (cc: number, rr: number, z: number) => { const d = cc < 0 || rr < 0 || cc >= cols || rr >= rows ? -99 : seen.depth[rr * cols + cc]!; return d < -90 ? z - 1.2 * step : d; };
    const z = seen.depth[r * cols + c]!, gx = (at(c - 1, r, z) - at(c + 1, r, z)) / (2 * step), gy = (at(c, r - 1, z) - at(c, r + 1, z)) / (2 * step), n = 1 / Math.sqrt(1 + gx * gx + gy * gy);
    // What is lower than its neighbours lies in their shade.
    const dip = Math.max(0, at(c + 1, r - 1, z) - z) / step;
    return lightOn(gx * n, gy * n, n, 1 - 0.55 * Math.min(1, dip), 1 - 0.3 * Math.min(1, dip));
  };
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const j = r * cols + c, z = seen.depth[j]!;
    if (z < -90) continue;
    known[j] = 1;
    const sx = x0 + c * step, sy = y0 + r * step;
    const lit = options.steps === 0 ? rough(c, r) : lightAt(field, view, sx, sy, z, options.soft, options.steps, options.shade);
    // Young skin takes the light softly.
    let t = lit.tone + smooth * (0.62 - lit.tone);
    t += lit.shine * (0.11 + 0.08 * dark);
    const [x, y, d] = view.back(sx, sy, z), s = Math.abs(x);
    let [kr, kg, kb] = [1, 1, 1];
    const tint = (by: number) => { kr *= 1 + (red[0] - 1) * by; kg *= 1 + (red[1] - 1) * by; kb *= 1 + (red[2] - 1) * by; };
    let lipHere = 0;
    if (options.face && d > 0) {
      const u = x / mouthW, line = mouthAt(a, u), [up, down] = lipsAt(a, u);
      if (Math.abs(u) < 1.02) lipHere = smoothstep(up + 0.09, up - 0.09, line - y) * smoothstep(down + 0.12, down - 0.1, y - line);
      const g = (cx: number, cy: number, rx: number, ry: number) => Math.exp(-((s - cx) ** 2) / (rx * rx) - ((y - cy) ** 2) / (ry * ry));
      tint(blood * (0.95 * g(4.4, 3.3 + 0.6 * a.old, 2.5, 2.1) + 0.75 * g(0, noseY - 0.7, 1.5, 1.1) + 0.4 * g(0, chinY - 1.2, 1.5, 0.9) + 0.35 * g(cheek, 1.5, 1.2, 3)));
      // Around the eyes the skin is thin; the forehead is a little golden.
      tint((0.2 + 0.4 * a.old) * g(eyeX, 0.2, 2.1, 1.25));
      t -= (0.02 + 0.05 * a.old) * g(eyeX - 0.4, 1.0, 1.7, 0.7);
      kb *= 1 - 0.05 * g(0, -5, 4.5, 2.6);
      for (const [px, py, size] of spots) {
        const e = ((x - px) ** 2 + (y - py) ** 2 * 1.4) / size;
        if (e < 3) { const w = 0.2 * Math.exp(-e * e); kr *= 1 - w; kg *= 1 - 1.3 * w; kb *= 1 - 1.4 * w; }
      }
    }
    if (d < noseOut) tint(0.35 * (1 - lit.open));
    const at = 3 * Math.min(LEVELS, Math.max(0, Math.round(t * LEVELS)));
    let R = table[at]! * kr, G = table[at + 1]! * kg, B = table[at + 2]! * kb;
    if (lipHere > 0) {
      const w = lipHere * lipStrong, bright = 0.42 + 0.95 * t + 0.35 * lit.shine;
      // The upper lip looks down, the lower one takes the light.
      const l = bright * (y < mouthAt(a, x / mouthW) ? 0.86 : 1.04);
      R += (lip[0] * l - R) * w; G += (lip[1] * l - G) * w; B += (lip[2] * l - B) * w;
    }
    const rim = lit.rim * 55 * (options.face ? smoothstep(4.5, 2.5, y) : 1);
    R += rim * 0.75; G += rim * 0.95; B += rim * 1.15;
    if (options.cover !== undefined) {
      const w = options.cover(x, y, d);
      if (w > 0) {
        const hair = options.hair!, l = 0.42 + 0.62 * t;
        R += (hair[0] * l - R) * w; G += (hair[1] * l - G) * w; B += (hair[2] * l - B) * w;
      }
    }
    const p = 3 * j;
    pixels[p] = R > 255 ? 255 : R; pixels[p + 1] = G > 255 ? 255 : G; pixels[p + 2] = B > 255 ? 255 : B;
  }
  spread(pixels, known, cols, rows, 3);
  if (!options.face) soften(pixels, cols, rows);
  const [px, py] = place([x0 - step / 2, y0 - step / 2]);
  return { image: png(pixels, cols, rows), x: px, y: py, width: cols * step * UNIT, height: rows * step * UNIT };
}

/** Goes on past the edge with the colours that are there: whoever draws cuts it where the head ends. */
function spread(pixels: Uint8Array, known: Uint8Array, cols: number, rows: number, times_: number): void {
  for (let k = 0; k < times_; k++) {
    const before = known.slice();
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const j = r * cols + c;
      if (before[j] !== 0) continue;
      let [n, R, G, B] = [0, 0, 0, 0];
      const take = (q: number) => { n++; R += pixels[3 * q]!; G += pixels[3 * q + 1]!; B += pixels[3 * q + 2]!; };
      if (c > 0 && before[j - 1] !== 0) take(j - 1);
      if (c + 1 < cols && before[j + 1] !== 0) take(j + 1);
      if (r > 0 && before[j - cols] !== 0) take(j - cols);
      if (r + 1 < rows && before[j + cols] !== 0) take(j + cols);
      if (n === 0) continue;
      known[j] = 1;
      pixels[3 * j] = R / n; pixels[3 * j + 1] = G / n; pixels[3 * j + 2] = B / n;
    }
  }
}

/** Whether a point is inside an outline that goes around its middle in equal angles, or beyond it by no more than `slack`. */
function insideOf(edge: readonly Point[], slack: number): (sx: number, sy: number) => boolean {
  const n = edge.length, cx = edge.reduce((sum, p) => sum + p[0], 0) / n, cy = edge.reduce((sum, p) => sum + p[1], 0) / n;
  const long = edge.map(([x, y]) => Math.hypot(x - cx, y - cy)), ex = edge.map((p, i) => (p[0] - cx) / long[i]!), ey = edge.map((p, i) => (p[1] - cy) / long[i]!), least = Math.min(...long);
  return (sx, sy) => {
    const x = ORIGIN[0] + UNIT * sx - cx, y = ORIGIN[1] + UNIT * sy - cy, far = Math.sqrt(x * x + y * y) - slack * UNIT;
    if (far <= least) return true;
    // Of the two corners in that direction the farther one decides.
    let best = -1e9, next = -1e9, one = 0, other = 0;
    for (let i = 0; i < n; i++) {
      const c = ex[i]! * x + ey[i]! * y;
      if (c > best) { next = best; other = one; best = c; one = long[i]!; } else if (c > next) { next = c; other = long[i]!; }
    }
    return far <= Math.max(one, other);
  };
}

/** Melts each point with those around it. */
function soften(pixels: Uint8Array, cols: number, rows: number): void {
  for (const step of [3, 3 * cols]) for (let k = 0; k < 2; k++) {
    const before = pixels.slice();
    for (let j = step; j < 3 * cols * rows - step; j++) pixels[j] = (before[j - step]! + 2 * before[j]! + before[j + step]!) / 4;
  }
}

/** The outline of a solid as it is seen, looked for around its middle. */
export function outlineOf(field: Field, view: View, [cx, cy]: Point, n: number, halves = 9): Point[] {
  const { m } = view, [dx, dy, dz] = [m[6]!, m[7]!, m[8]!];
  const hits = (sx: number, sy: number): boolean => {
    const [ox, oy, oz] = view.back(sx, sy, 0);
    let z = 11;
    for (let k = 0; k < 40 && z > -6; k++) {
      const d = field(ox + dx * z, oy + dy * z, oz + dz * z);
      if (d < 0.03) return true;
      z -= Math.max(0.2, d);
    }
    return false;
  };
  return Array.from({ length: n }, (_, i): Point => {
    const w = (2 * Math.PI * i) / n, [c, s] = [Math.cos(w), Math.sin(w)];
    let [lo, hi] = [6, 13.6];
    for (let k = 0; k < halves; k++) {
      const mid = (lo + hi) / 2;
      if (hits(cx + c * mid, cy + s * mid)) lo = mid; else hi = mid;
    }
    return place([cx + c * lo, cy + s * lo]);
  });
}

const WALLS = [['#5c6a66', '#1c2a2f'], ['#6b6250', '#262521'], ['#53616f', '#1a2430'], ['#6d5a52', '#271f1f']] as const;
/** Behind the head, near the light and away from it: lighter for darker skin. */
export function wallOf(a: Anatomy, tiny: boolean): [string, string] {
  const dark = Math.max(0, a.gene.skin - 5) / 4;
  const wall = WALLS[Math.floor(4 * a.draw(31))]!;
  return [hex(mix(rgb(wall[0]), rgb('#a9b4ae'), (tiny ? 0.35 : 0.08) + 0.25 * dark)), hex(mix(rgb(wall[1]), rgb('#8d9a98'), (tiny ? 0.35 : 0.12) * dark))];
}
