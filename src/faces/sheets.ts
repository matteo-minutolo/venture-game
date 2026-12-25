/**
 * Hair as combed surfaces. A sheet goes from where the hair is rooted (t = 0) to its ends (t = 1),
 * across the locks from u = 0 to u = 1; it is turned and lit as the head is, then locks and single
 * hairs are laid over it.
 */
import type { Anatomy } from './anatomy';
import { place } from './features';
import type { Head, Point } from './head';
import { hex, mix } from './palette';
import type { Rgb } from './palette';
import { brush, line, loose, polygon } from './shapes';
import type { Drawing, Shape } from './shapes';
import type { Size } from './sizes';

export type V = readonly [x: number, y: number, z: number];
export interface Sheet {
  at: (u: number, t: number) => V;
  /** Locks for each unit of width, and how far they stray: neat hair has few and close ones. */
  rough: number;
  /** How much greyer than the rest. */
  grey?: number;
  /** Behind the shoulders from this height down. */
  behindFrom?: number;
  /** Falls before the shoulders, on both sides. */
  over?: boolean;
  /** On the far side the cheek hides it, from the temple down. */
  far?: boolean;
  /** Its sides go under the hair beside it. */
  tucked?: boolean;
  /** Curls instead of straight hairs: how wide. */
  curl?: number;
  /** Hairs so short that the skin shows: the opacity of the whole. */
  thin?: number;
  /** How far the hairs at the root go over the skin. */
  root?: number;
  detail?: number;
  /** Each a rope of its own: how many. */
  ropes?: number;
}
export interface Layers { behind: Drawing[number][]; front: Drawing[number][]; /** What casts a shadow on the face. */ edge: string }

const LIGHT: V = [0.44, -0.7, 0.56];
const HALF: V = [0.25, -0.4, 0.88];
const FINE = {
  page: { across: 20, along: 13, tones: 13, locks: 70, hairs: 330 },
  card: { across: 12, along: 8, tones: 8, locks: 34, hairs: 70 },
  row: { across: 7, along: 6, tones: 5, locks: 0, hairs: 0 },
} as const;

/** `salt` keeps the draws of one sheet apart from those of the others. */
export function sheetShapes(a: Anatomy, head: Head, sheet: Sheet, tone: (t: number, grey: number) => Rgb, size: Size, salt: number): Layers {
  const fine = FINE[size];
  const nu = Math.max(3, Math.round(fine.across * (sheet.detail ?? 1))), nt = fine.along;
  const W = nt + 1;
  const spots: V[] = [], seen: Point[] = [];
  for (let i = 0; i <= nu; i++) for (let k = 0; k <= nt; k++) {
    const p = sheet.at(i / nu, k / nt);
    const [x, y] = head.turn(p[0], p[1], p[2]);
    spots.push(p);
    seen.push(place([x, y]));
  }
  const lights = new Float32Array(nu * nt), fronts = new Uint8Array(nu * nt);
  const { cos, sin } = head;
  for (let i = 0; i < nu; i++) for (let k = 0; k < nt; k++) {
    const [p, q, r, s] = [spots[i * W + k]!, spots[(i + 1) * W + k]!, spots[(i + 1) * W + k + 1]!, spots[i * W + k + 1]!];
    const mx = (p[0] + r[0]) / 2, my = (p[1] + r[1]) / 2, mz = (p[2] + r[2]) / 2;
    const ux = q[0] - p[0] + r[0] - s[0], uy = q[1] - p[1] + r[1] - s[1], uz = q[2] - p[2] + r[2] - s[2];
    const tx = s[0] - p[0] + r[0] - q[0], ty = s[1] - p[1] + r[1] - q[1], tz = s[2] - p[2] + r[2] - q[2];
    let nx = uy * tz - uz * ty, ny = uz * tx - ux * tz, nz = ux * ty - uy * tx;
    const out = nx * mx + ny * (Math.min(my, -0.3) + 0.3) + nz * (mz + 0.1) < 0 ? -1 : 1;
    const n = (out / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1));
    // On the skull the light goes by its round, so that two sheets that meet are lit alike.
    const on = my < -0.2 ? 0.65 : 0, rx = mx / 0.6, ry = (my + 0.33) / 0.7, rz = (mz + 0.1) / 0.9, rn = on / (Math.sqrt(rx * rx + ry * ry + rz * rz) || 1);
    [nx, ny, nz] = [nx * n * (1 - on) + rx * rn, ny * n * (1 - on) + ry * rn, nz * n * (1 - on) + rz * rn];
    let wx = nx * cos + nz * sin, wz = nz * cos - nx * sin;
    const ahead = sheet.over === true && my > 0.98 && i < nu * 0.55;
    if (ahead && wz < 0.3) [wx, wz] = [wx * 0.6, 0.3];
    const tl = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1;
    const along = ((tx * cos + tz * sin) * HALF[0] + ty * HALF[1] + (tz * cos - tx * sin) * HALF[2]) / tl;
    const shine = Math.max(0, 1 - along * along) ** 9 * Math.max(0, wz);
    const isFront = wz > -0.06 && (sheet.far !== true || ahead || my < -0.25) && (sheet.behindFrom === undefined || my < sheet.behindFrom);
    const lit = 0.18 + 0.4 * Math.max(0, wx * LIGHT[0] + ny * LIGHT[1] + wz * LIGHT[2]) + 0.22 * shine + 0.05 * Math.max(0, -wx);
    // The locks part at the root: it is darker there.
    const side = sheet.tucked === true ? Math.min(i, nu - 1 - i) / nu : 1;
    lights[i * nt + k] = wz > -0.06 ? lit * (side < 0.14 ? 0.68 + 2.2 * side : 1) * (k === 0 ? 0.72 : 1) : 0.03 + 0.1 * Math.max(0, wx);
    fronts[i * nt + k] = isFront ? 1 : 0;
  }
  const grey = sheet.grey ?? 0, thin = sheet.thin;
  const layers: Layers = { behind: [], front: [], edge: '' };
  const quad = (i: number, k: number): string => polygon([seen[i * W + k]!, seen[(i + 1) * W + k]!, seen[(i + 1) * W + k + 1]!, seen[i * W + k + 1]!]);
  const cells: [string[], string[]] = [Array.from({ length: fine.tones }, () => ''), Array.from({ length: fine.tones }, () => '')];
  for (let i = 0; i < nu; i++) {
    // What parts the locks: some lie lower, in the shade of the others.
    const dip = 0.09 * sheet.rough * (a.draw(salt + i) - 0.5);
    if (size === 'row') {
      // Fewer steps, closer to one another: at this size a strong contrast reads as two things.
      const toneAt = (cellAt: number) => Math.min(fine.tones - 1, Math.floor((0.12 + 0.7 * lights[cellAt]!) * fine.tones));
      // Cells alike, one after the other, are one shape.
      for (let k = 0, from = 0; k < nt; k++) {
        const at = i * nt + k, j = toneAt(at);
        if (k + 1 < nt && fronts[at + 1] === fronts[at] && toneAt(at + 1) === j) continue;
        const outline: Point[] = [];
        for (let h = from; h <= k + 1; h++) outline.push(seen[i * W + h]!);
        for (let h = k + 1; h >= from; h--) outline.push(seen[(i + 1) * W + h]!);
        cells[fronts[at]!]![j] += polygon(outline);
        from = k + 1;
      }
      continue;
    }
    for (let k = 0; k < nt; k++) {
      const at = i * nt + k, f = fronts[at]!;
      const j = Math.min(fine.tones - 1, Math.max(0, Math.floor((lights[at]! + dip) * fine.tones)));
      const d = quad(i, k);
      cells[f]![j] += d;
      if (f === 1) layers.edge += d;
    }
  }
  const colour = (j: number) => hex(tone((j + 0.5) / fine.tones, grey));
  if (sheet.ropes === undefined) for (const f of [0, 1] as const) {
    const into = f === 1 ? layers.front : layers.behind;
    const shapes: Shape[] = [];
    cells[f]!.forEach((d, j) => { if (d !== '') shapes.push({ d, fill: colour(j), stroke: colour(j), width: 0.7 }); });
    if (shapes.length === 0 || (f === 0 && thin !== undefined)) continue;
    if (size === 'row') into.push(...shapes.map((s) => (thin === undefined ? s : { ...s, opacity: thin })));
    else into.push({ blur: thin === undefined ? 0.4 : 0.7, ...(thin === undefined ? {} : { fade: thin }), shapes });
  }

  /** A point of the sheet as it is seen, between those worked out. */
  const spot = (u: number, t: number): Point => {
    const x = Math.min(nu - 1e-6, Math.max(0, u * nu)), y = Math.min(nt - 1e-6, Math.max(0, t * nt));
    const [i, k] = [Math.floor(x), Math.floor(y)], [fx, fy] = [x - i, y - k];
    const [p, q, r, s] = [seen[i * W + k]!, seen[(i + 1) * W + k]!, seen[(i + 1) * W + k + 1]!, seen[i * W + k + 1]!];
    const [w1, w2, w3, w4] = [(1 - fx) * (1 - fy), fx * (1 - fy), fx * fy, (1 - fx) * fy];
    return [p[0] * w1 + q[0] * w2 + r[0] * w3 + s[0] * w4, p[1] * w1 + q[1] * w2 + r[1] * w3 + s[1] * w4];
  };
  const cell = (u: number, t: number) => Math.min(nu - 1, Math.max(0, Math.floor(u * nu))) * nt + Math.min(nt - 1, Math.max(0, Math.floor(t * nt)));
  const draws = (i: number, k: number) => a.draw(salt + 1000 + 8 * i + k);

  if (sheet.ropes !== undefined) {
    const n = size === 'row' ? Math.ceil(sheet.ropes * 0.6) : sheet.ropes;
    const wide = (size === 'row' ? 3.6 : 2.7) * Math.min(1.3, 26 / sheet.ropes);
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n, steps = size === 'page' ? 15 : 7;
      const points = Array.from({ length: steps + 1 }, (_, k) => spot(u + 0.01 * (draws(i, 0) - 0.5), k / steps));
      const cut = Array.from({ length: steps }, (_, k) => fronts[cell(u, (k + 0.5) / steps)] === 1);
      for (const f of [true, false]) {
        const parts: Point[][] = [];
        cut.forEach((c, k) => { if (c === f) { if (k > 0 && cut[k - 1] === f) parts.at(-1)!.push(points[k + 1]!); else parts.push([points[k]!, points[k + 1]!]); } });
        const into = f ? layers.front : layers.behind;
        const light = lights[cell(u, 0.35)]! * (f ? 1 : 0.5) + 0.12 * (draws(i, 1) - 0.5);
        for (const p of parts) {
          into.push({ d: loose(p), stroke: hex(tone(0.02, grey)), width: wide + 0.7 }, { d: loose(p), stroke: hex(tone(light, grey)), width: wide });
          if (size !== 'row') {
            // The turns of the plait.
            const marks: string[] = [];
            for (let k = 0; k + 1 < p.length; k++) for (const h of size === 'page' ? [0.2, 0.7] : [0.5]) {
              const [x, y] = [p[k]![0] + (p[k + 1]![0] - p[k]![0]) * h, p[k]![1] + (p[k + 1]![1] - p[k]![1]) * h];
              marks.push(line([[x - wide * 0.42, y - 0.5], [x + wide * 0.42, y + 0.5]]));
            }
            into.push({ d: marks.join(''), stroke: hex(tone(Math.max(0, light - 0.24), grey)), width: 0.5, opacity: 0.45 });
          }
        }
      }
    }
    return layers;
  }
  if (size === 'row') return layers;

  /** Where a lock that starts in front goes behind, it is cut. */
  const seenTo = (u: number, t0: number, t1: number): number => {
    if (fronts[cell(u, t0)] !== 1) return t1;
    let t = t0;
    while (t < t1 && fronts[cell(u, t)] === 1) t += 0.04;
    return Math.min(t1, Math.max(t0 + 0.04, t - 0.04));
  };
  type Stroke = { d: string; j: number; front: boolean };
  const put = (strokes: Stroke[], levels: number, from: number, to: number, look: (colour: string) => Omit<Shape, 'd'>) => {
    for (const f of [false, true]) for (let j = 0; j < levels; j++) {
      const d = strokes.filter((s) => s.front === f && s.j === j).map((s) => s.d).join('');
      if (d !== '') (f ? layers.front : layers.behind).push({ d, ...look(hex(tone(from + ((to - from) * (j + 0.5)) / levels, grey))) });
    }
  };
  const level = (light: number, levels: number) => Math.min(levels - 1, Math.max(0, Math.floor(light * levels)));
  const page = size === 'page';
  const curl = sheet.curl ?? 0;
  // Locks: broad, tapering, a little apart from the surface; at the ends they break its edge.
  const locks: Stroke[] = [];
  const nLocks = Math.round(fine.locks * (sheet.detail ?? 1) * (thin === undefined ? 1 : 0));
  for (let i = 0; i < nLocks; i++) {
    const u = (i + draws(i, 0)) / nLocks, t0 = draws(i, 1) < 0.45 ? 0.55 * draws(i, 2) : 0, long = 0.35 + 0.65 * draws(i, 3);
    const t1 = seenTo(u, t0, Math.min(1, t0 + long)), steps = curl > 0 ? 7 : 5;
    const stray = (draws(i, 4) - 0.5) * 0.09 * sheet.rough;
    const points = Array.from({ length: steps + 1 }, (_, k): Point => {
      const h = k / steps;
      const [x, y] = spot(u + stray * h * h + (curl > 0 ? 0 : 0), t0 + (t1 - t0) * h);
      const swing = curl * 27 * Math.sin(6.28 * (draws(i, 5) + 1.4 * h));
      return [x + swing * 0.8, y + swing * 0.4];
    });
    if (t1 > 0.985) {
      const [p, q] = [points.at(-2)!, points.at(-1)!];
      const more = Math.min(0.9 * sheet.rough * draws(i, 6), 2.4 / (Math.hypot(q[0] - p[0], q[1] - p[1]) || 1));
      points[points.length - 1] = [q[0] + (q[0] - p[0]) * more, q[1] + (q[1] - p[1]) * more];
    }
    const mid = cell(u, (t0 + t1) / 2), shown = [0, 0.25, 0.5, 0.75, 1].every((h) => fronts[cell(u, t0 + (t1 - t0) * h)] === 1);
    const wide = (page ? 1.9 : 2.2) * (0.6 + 0.8 * draws(i, 7)) * (curl > 0 ? 1.3 : 1);
    locks.push({ d: brush(points, (t) => wide * Math.sin(Math.PI * (0.1 + 0.82 * t)) ** 0.8), j: level(lights[mid]! + 0.2 * (draws(i, 6) - 0.5), 6), front: shown });
  }
  put(locks, 6, 0, 1, (fill) => ({ fill, opacity: 0.75 }));
  // Single hairs, darker and lighter than what they lie on.
  const hairs: Stroke[] = [];
  const nHairs = Math.round(fine.hairs * (sheet.detail ?? 1) * (thin === undefined ? 1 : 1.6));
  for (let i = 0; i < nHairs; i++) {
    const k = i + 5000;
    const u = draws(k, 0), t0 = draws(k, 1) < 0.4 ? -(sheet.root ?? 0) * draws(k, 2) : 0.8 * draws(k, 2);
    const t1 = seenTo(u, Math.max(0, t0), Math.min(1, Math.max(0, t0) + (thin === undefined ? 0.2 + 0.5 * draws(k, 3) : 0.1 + 0.1 * draws(k, 3))));
    const points = [0, 1, 2, 3].map((h): Point => {
      const t = t0 + ((t1 - t0) * h) / 3;
      const [x, y] = spot(u + 0.02 * sheet.rough * (draws(k, 4) - 0.5) * h, t);
      const swing = curl * 27 * Math.sin(6.28 * (draws(k, 5) + 0.4 * h));
      if (t >= 0) return [x + swing, y + swing * 0.5];
      const [x1, y1] = spot(u, 0.12);
      return [x + (x - x1) * (-t / 0.12), y + (y - y1) * (-t / 0.12)];
    });
    const mid = cell(u, Math.max(0, (t0 + t1) / 2)), shown = [0, 0.33, 0.67, 1].every((h) => fronts[cell(u, Math.max(0, t0 + (t1 - t0) * h))] === 1);
    hairs.push({ d: line(points), j: level(lights[mid]! + 0.5 * (draws(k, 6) - 0.45), 5), front: shown });
  }
  put(hairs, 5, 0.02, 1.05, (stroke) => ({ stroke, width: page ? 0.42 : 0.8, opacity: 0.62 }));
  return layers;
}

/** A plait seen from its side: links that cross, along a line. */
export function plait(points: readonly Point[], wide: number, tone: (t: number, grey: number) => Rgb, light: (t: number) => number, size: Size): Shape[] {
  const n = points.length - 1;
  const shapes: Shape[] = [{ d: brush(points, () => wide * 0.95), fill: hex(tone(0.04, 0)) }];
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
    const [p, q] = [points[i]!, points[i + 1]!];
    const [dx, dy] = [q[0] - p[0], q[1] - p[1]], len = Math.hypot(dx, dy) || 1;
    const [ox, oy] = [(-dy / len) * wide * 0.5 * s, (dx / len) * wide * 0.5 * s];
    const l = light((i + 0.5) / n) + (s > 0 ? 0.06 : -0.04);
    const link: Point[] = [[p[0] + ox * 0.95 - dx * 0.25, p[1] + oy * 0.95 - dy * 0.25], [p[0] + ox * 0.75 + dx * 0.55, p[1] + oy * 0.75 + dy * 0.55], [p[0] - ox * 0.2 + dx * 1.15, p[1] - oy * 0.2 + dy * 1.15]];
    shapes.push({ d: brush(link, (t) => wide * 0.62 * Math.sin(Math.PI * (0.16 + 0.68 * t))), fill: hex(tone(l, 0)) });
    if (size === 'page') shapes.push({ d: line(link), stroke: hex(mix(tone(l, 0), tone(1, 0), 0.4)), width: 0.4, opacity: 0.6 });
  }
  return shapes;
}
