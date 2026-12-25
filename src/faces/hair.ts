/**
 * Hair as it grows: locks that start from the skull, follow it in the direction they are combed,
 * and fall when they leave it. They turn with the head, so every cut has its true outline.
 */
import { smoothstep } from './anatomy';
import type { Anatomy } from './anatomy';
import type { Head, Point } from './head';

type V = [x: number, y: number, z: number];
/** A piece of a lock: `light` from 0 to 1, `front` if it lies before the face and the neck. */
interface Piece { points: Point[]; light: number; front: boolean; /** 1 where the skull faces who looks, 0 at its edge. */ facing: number }
export type Lock = Piece[];

export interface Cut {
  /** Where the parting is, or null for hair without one. */
  part: number | null;
  /** How the hair is combed on the skull. */
  comb: 'down' | 'back' | 'side' | 'forward' | 'up';
  /** Thickness on the top and on the sides, of the skull's own size. */
  top: number; sides: number;
  /** How long the locks are, and how low they may fall. */
  length: number; low: number;
  /** Width of the waves and of the curls. */
  wave: number;
  /** Gathered behind, in a knot or in a tail. */
  tied: 'knot' | 'tail' | null;
  fringe: boolean; coils: boolean;
}

const CENTRE: V = [0, -0.33, -0.1];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: V): V => {
  const n = Math.hypot(...a) || 1;
  return [a[0] / n, a[1] / n, a[2] / n];
};
const LIGHT = unit([0.42, -0.72, 0.55]);

const MEN: readonly Cut[] = ([
  ['forward', 0.035, 0.02, 0.14, null], ['forward', 0.09, 0.03, 0.3, null], ['side', 0.13, 0.035, 0.62, -0.3], ['side', 0.2, 0.05, 0.8, -0.34],
  ['back', 0.16, 0.05, 0.75, null], ['up', 0.2, 0.05, 0.4, null], ['back', 0.21, 0.1, 1.0, null], ['side', 0.2, 0.13, 1.1, -0.22],
] as const).map(([comb, top, sides, length, part], i) => ({ comb, top, sides, length, part, low: i >= 6 ? 0.75 : 0.5, wave: 0, tied: null, fringe: false, coils: false }));
const WOMEN: readonly Cut[] = ([
  ['side', 0.13, 0.07, 0.62, -0.28, 0.5, null], ['side', 0.2, 0.13, 0.95, -0.3, 0.55, null], ['down', 0.13, 0.13, 1.9, -0.1, 0.8, null],
  ['down', 0.17, 0.17, 2.1, -0.3, 1.0, null], ['back', 0.13, 0.07, 1.0, null, 0.4, 'knot'], ['down', 0.15, 0.17, 2.5, -0.25, 1.45, null],
  ['down', 0.15, 0.18, 3.1, 0.02, 2.05, null], ['back', 0.11, 0.06, 1.1, null, 0.5, 'tail'],
] as const).map(([comb, top, sides, length, part, low, tied]) => ({ comb, top, sides, length, part, low, wave: 0, tied, fringe: false, coils: false }));

export function cutOf(a: Anatomy): Cut {
  const { gene, sex, bald, old } = a;
  const style = sex === 'm' ? Math.min(gene.style, bald > 0.45 ? 1 : bald > 0.15 ? 4 : 7) : gene.style;
  const cut = { ...(sex === 'm' ? MEN : WOMEN)[style]! };
  const thin = 1 - 0.35 * old - 0.3 * bald;
  cut.top *= thin; cut.sides *= 1 - 0.3 * old;
  // Long hair is worn shorter with the years.
  if (cut.low > 1) cut.low -= (cut.low - 0.95) * smoothstep(30, 80, a.age);
  cut.wave = [0, 0.022, 0.05, 0.075, 0.03][gene.hairKind]! * (cut.tied ? 0.3 : 1);
  cut.fringe = sex === 'f' && gene.hairKind < 3 && style !== 4 && a.draw(15) < 0.36;
  if (gene.hairKind >= 3 && cut.length > 0.2) { cut.top *= 1.25; cut.sides *= 1.4; }
  if (gene.hairKind === 4) {
    cut.coils = cut.tied === null;
    if (cut.coils) {
      const full = sex === 'm' ? 0.03 + 0.022 * gene.style : 0.07 + 0.05 * gene.style;
      Object.assign(cut, { comb: 'up', part: null, top: full * thin, sides: full * (sex === 'm' ? 0.45 : 0.9), length: 0.1, low: 0.6 });
    }
  }
  return cut;
}

/** How far up the hair begins, for each direction around the head: 0 in front, pi behind. */
function hairline(a: Anatomy, side: number, around: number): number {
  const m = a.sex === 'm';
  const knots: [number, number][] = m
    ? [[0, -0.81], [0.35, -0.84], [0.7, -0.77], [0.95, -0.55], [1.18, -0.3], [1.3, side > 0 ? -0.15 : 0.06], [1.42, 0.06], [1.5, -0.3], [1.75, -0.12], [2.1, 0.5], [3.2, 0.62]]
    : [[0, -0.79], [0.4, -0.78], [0.8, -0.66], [1.05, -0.42], [1.25, side > 0 ? -0.3 : -0.16], [1.45, -0.05], [1.6, -0.25], [1.8, -0.02], [2.1, 0.45], [3.2, 0.6]];
  const i = Math.max(1, knots.findIndex(([at]) => at >= around));
  const [[x0, y0], [x1, y1]] = [knots[i - 1]!, knots[i]!];
  return y0 + ((y1 - y0) * (around - x0)) / (x1 - x0) + 0.05 * (a.draw(11) - 0.5);
}

/** `count` roots over the whole skull, those of the face left out, `inside` away from where the hair begins. */
export function growHair(a: Anatomy, head: Head, cut: Cut, count: number, salt: number, inside: number): Lock[] {
  const radii: V = [a.temple + 0.035, 0.835, 0.95];
  const locks: Lock[] = [];
  const onShell = (q: V, thick: number): V => {
    const n = Math.hypot(...q) || 1;
    return [0, 1, 2].map((i) => CENTRE[i]! + (q[i]! / n) * radii[i]! * (1 + thick)) as V;
  };
  const inShell = (p: V): V => [0, 1, 2].map((i) => (p[i]! - CENTRE[i]!) / radii[i]!) as V;
  for (let i = 0; i < count; i++) {
    const jitter = (k: number) => a.draw(1000000 * salt + 40 * i + k);
    // Evenly over the sphere, along a spiral.
    const qy = 1 - (2 * (i + 0.5)) / count;
    const turnAround = i * 2.399963 + 0.5 * jitter(0);
    const ring = Math.sqrt(1 - qy * qy);
    const q: V = [ring * Math.sin(turnAround), qy, ring * Math.cos(turnAround)];
    const y = CENTRE[1] + qy * radii[1];
    if (y > hairline(a, q[0], Math.abs(Math.atan2(q[0], q[2]))) + 0.03 * (jitter(1) - 0.5) - inside) continue;
    if (a.bald > 0) {
      const crown = Math.acos(dot(q, [0, -0.9, 0.436]));
      const corner = Math.acos(Math.min(1, dot([Math.abs(q[0]), q[1], q[2]], [0.46, -0.62, 0.635])));
      if (crown < a.bald * 1.42 - 0.18 + 0.12 * jitter(2) + inside * 1.2 || corner < 0.62 * Math.min(1, a.bald * 1.6) + 0.06 * jitter(2) + inside) continue;
    }
    follow(q, jitter);
  }
  if (cut.tied !== null) for (let i = 0; i < count * 0.16; i++) gather(i);
  return locks;

  /** The knot, or the tail, behind the head: on the side that is seen. */
  function gather(i: number): void {
    const u = a.draw(3000000 + 1000 * salt + 3 * i), v = a.draw(3000001 + 1000 * salt + 3 * i);
    let track: V[];
    if (cut.tied === 'knot') {
      const turnAround = 6.28 * u, r = 0.24 * Math.sqrt(0.15 + 0.85 * v);
      track = [0, 0.5, 1, 1.5, 2].map((k): V => [-0.42 + r * Math.cos(turnAround + k), 0.16 + r * 0.95 * Math.sin(turnAround + k), -0.86]);
    } else {
      const across = 0.3 * (u - 0.5);
      track = [0, 1, 2, 3, 4].map((k): V => [-0.3 - 0.1 * Math.sin(k * 0.9) + across * (0.7 + 0.5 * Math.sin(k * 0.75)), -0.15 + k * (0.42 + 0.06 * v), -0.95 + 0.06 * k]);
    }
    const points = track.map((p): Point => {
      const [x, y] = head.turn(...p);
      return [x, y];
    });
    const light = 0.35 + 0.3 * (cut.tied === 'knot' ? 0.6 - v * u : v - 0.4) + 0.25 * u;
    locks.push([{ points: points.slice(0, 3), light, front: false, facing: 0 }, { points: points.slice(2), light, front: false, facing: 0 }]);
  }

  function follow(root: V, jitter: (k: number) => number): void {
    const up = smoothstep(-0.1, 0.62, -root[1]);
    const thick = cut.sides + (cut.top - cut.sides) * up;
    const side = cut.part === null ? Math.sign(root[0]) || 1 : root[0] > cut.part ? 1 : -1;
    const fringe = cut.fringe && root[2] > 0.42 && Math.abs(root[0]) < 0.62 && up > 0.6;
    const comb = fringe ? 'forward' : cut.comb;
    const length = fringe ? 0.42 + 0.3 * (root[2] < 0.7 ? 1 - root[2] : 0) + 0.1 * jitter(3) : cut.length * (0.82 + 0.36 * jitter(3)) * (cut.comb === 'down' ? 1 : 0.35 + 0.65 * up) * (1 - 0.6 * a.bald);
    const steps = cut.length < 0.25 ? 2 : Math.max(4, Math.ceil(length / 0.16));
    const phase = 6.28 * jitter(4), far = 0.55 + 0.45 * jitter(5);
    let p = onShell(root, comb === 'forward' ? thick * 0.6 : 0.01);
    let v: V = [0, 0, 0];
    const track: V[] = [p];
    if (cut.coils) {
      // Out from the skull, then a curl.
      const out = thick * (0.5 + 0.5 * far), turnAround = 6.28 * jitter(6);
      const [side1, side2] = [unit([root[2], 0.2, -root[0]]), unit([0.1, root[2], -root[1]])];
      p = onShell(root, out);
      track.splice(0, 1, onShell(root, out * 0.75), p);
      for (let k = 1; k <= 3; k++) {
        const [c, s] = [0.05 * Math.cos(turnAround + 1.5 * k), 0.05 * Math.sin(turnAround + 1.5 * k)];
        track.push([p[0] + c * side1[0] + s * side2[0], p[1] + c * side1[1] + s * side2[1], p[2] + c * side1[2] + s * side2[2]]);
      }
    }
    for (let k = 1; k <= steps && !cut.coils; k++) {
      const q = inShell(p);
      let d: V;
      switch (comb) {
        case 'back': d = [0.25 * q[0] + 0.1 * Math.sign(q[0]), -0.55 * smoothstep(0, 0.6, q[2]) + 0.4 * smoothstep(0.1, -0.5, q[2]), -1]; break;
        case 'side': d = up > 0.35 ? [side * 1.0, 0.25 * Math.abs(q[0]) - 0.25, -0.42] : [0.1 * side, 0.75, -0.65]; break;
        case 'forward': d = up > 0.3 ? [0.25 * side + 0.15, q[2] > 0.75 ? 0.6 : 0, 1] : [0, 0.9, 0.1]; break;
        case 'up': d = up > 0.45 ? [0.25 + 0.5 * (jitter(6) - 0.5), -0.8, 0.35 - 0.6 * jitter(7)] : [0.1 * side, 0.6, -0.7]; break;
        case 'down': d = [side * (Math.abs(q[0]) < 0.8 ? 1 : 0.12), Math.abs(q[0]) < 0.45 ? 0.35 : 1.3, -0.18 * (1 - Math.abs(q[2]))]; break;
      }
      const wanted = unit(d);
      v = k === 1 ? wanted : unit([v[0] * 0.45 + wanted[0], v[1] * 0.45 + wanted[1], v[2] * 0.45 + wanted[2]]);
      const h = length / steps;
      p = [p[0] + v[0] * h, p[1] + v[1] * h, p[2] + v[2] * h];
      const t = k / steps;
      const now = inShell(p), r = Math.hypot(...now);
      const lift = thick * far * Math.min(1, 0.45 + 2.2 * t);
      if (p[1] < 0.05 || comb !== 'down') {
        p = onShell(now, comb === 'up' && up > 0.45 ? Math.min(thick * (0.3 + t), Math.max(0.02, r - 1)) : lift);
      } else {
        // Free of the skull: it falls beside the face and the neck, and turns in at the end.
        const away = head.width(Math.min(p[1], 0.75)) * 0.98 + thick * 0.75 * far;
        const inwards = cut.low < 1.2 ? 0.16 * smoothstep(cut.low - 0.35, cut.low, p[1]) : 0.12 * smoothstep(0.7, 1.3, p[1]);
        const wanted = side * (away - inwards + (0.13 + 0.26 * smoothstep(0.5, 1.4, p[1])) * (jitter(8) - 0.35));
        p = [p[0] + 0.4 * (wanted - p[0]), p[1], p[2] + 0.22 * (-0.05 - p[2])];
      }
      if (cut.wave > 0) {
        const swing = cut.wave * Math.sin(phase * 0.3 + p[1] * 9 + p[2] * 5 + (cut.wave > 0.06 ? k * 1.1 + phase : 0)) * Math.min(1, 1.6 * t) * Math.min(1, length / 0.8);
        p = [p[0] + swing * (Math.abs(root[0]) > 0.5 ? 0.8 : 0.4), p[1] + swing * 0.6, p[2] + swing * 0.4];
      }
      track.push(p);
      if (p[1] > cut.low - (cut.low > 1.2 ? 0.35 : 0.12) * jitter(9)) break;
    }
    const turned = track.map((at) => head.turn(...at));
    const pieces: Lock = [];
    // In pieces of three points, each with its own light: the shine runs across the locks.
    for (let k = 0; k + 1 < turned.length; k += 2) {
      const piece = turned.slice(k, k + 3);
      const [first, last] = [piece[0]!, piece.at(-1)!];
      const mid = track[Math.min(track.length - 1, k + 1)]!;
      const q = inShell(mid);
      const n = unit([q[0] / radii[0], mid[1] > 0.2 ? 0 : q[1] / radii[1], q[2] / radii[2]]);
      const turnedN = head.turn(...n);
      const along = unit([last[0] - first[0], last[1] - first[1], last[2] - first[2]]);
      const shine = (1 - Math.min(1, dot(along, unit([LIGHT[0], LIGHT[1], LIGHT[2] + 1]))) ** 2) ** 14;
      const light = (mid[1] > 0.2 ? 0.24 : 0.14) + 0.5 * Math.max(0, dot(turnedN, LIGHT)) + 0.34 * shine * Math.max(0, turnedN[2]) + 0.2 * (jitter(20 + k) - 0.5);
      pieces.push({
        points: piece.map(([x, y]) => [x, y]), light: Math.min(1, Math.max(0, light)),
        front: mid[1] > 0.25 ? mid[2] > -0.35 && first[2] > -0.12 && mid[0] < 0 : turnedN[2] > -0.12, facing: turnedN[2],
      });
    }
    locks.push(pieces);
  }
}

/** The parts of a lock that lie on one side, each as one line. */
export function strands(locks: readonly Lock[], front: boolean): { points: Point[]; light: number }[] {
  const all: { points: Point[]; light: number; n: number }[] = [];
  for (const lock of locks) {
    let open: (typeof all)[number] | null = null;
    for (const piece of lock) {
      if (piece.front !== front) open = null;
      else if (open === null) all.push(open = { points: [...piece.points], light: piece.light, n: 1 });
      else {
        open.points.push(...piece.points.slice(1));
        open.light = (open.light * open.n + piece.light) / ++open.n;
      }
    }
  }
  return all;
}

/** Hair of the face: short strokes that follow the jaw. */
export interface Beard { zone: 'none' | 'shadow' | 'moustache' | 'chin' | 'short' | 'full'; length: number }
export function beardOf(a: Anatomy): Beard {
  if (a.sex === 'f' || a.age < 30) return { zone: a.sex === 'm' && a.gene.beard > 2 ? 'shadow' : 'none', length: 0 };
  return ([
    { zone: 'none', length: 0 }, { zone: 'none', length: 0 }, { zone: 'none', length: 0 }, { zone: 'shadow', length: 0 },
    { zone: a.age >= 45 ? 'moustache' : 'shadow', length: 0.09 }, { zone: 'chin', length: 0.1 }, { zone: 'short', length: 0.07 }, { zone: 'full', length: 0.14 },
  ] as const)[a.gene.beard]!;
}

/** How thick the beard is at a point of the face: 0 where there is none. */
export function beardAt(a: Anatomy, zone: Beard['zone'], x: number, y: number, width: number): number {
  const s = Math.abs(x);
  const { mouthY, mouthW, noseY, chin } = a;
  if (zone === 'none') return 0;
  const upper = smoothstep(noseY + 0.09, noseY + 0.15, y) * smoothstep(mouthY + 0.02, mouthY - 0.045, y) * smoothstep(mouthW + 0.09, mouthW - 0.02, s);
  if (zone === 'moustache') return upper;
  const lipsFree = 1 - smoothstep(1.25, 1.0, Math.hypot(s / (mouthW * 0.95), (y - mouthY - 0.02) / (a.lipDown + 0.035)));
  const chinPart = smoothstep(mouthY + 0.05, mouthY + 0.16, y) * smoothstep(0.32, 0.2, s) * lipsFree;
  const beside = smoothstep(mouthW - 0.02, mouthW + 0.03, s) * smoothstep(mouthW + 0.12, mouthW + 0.05, s) * smoothstep(mouthY - 0.08, mouthY, y);
  if (zone === 'chin') return Math.min(1, upper + chinPart + beside) * smoothstep(chin + 0.06, chin, y);
  // The line on the cheek goes from the ear to the corner of the mouth.
  const edge = mouthY - 0.09 - 0.72 * smoothstep(mouthW, width * 0.99, s) ** 1.5;
  return Math.min(1, upper + smoothstep(edge - 0.03, edge + 0.07, y) * lipsFree * smoothstep(mouthW - 0.12, mouthW + 0.05, s + 0.9 * Math.max(0, y - mouthY)));
}
