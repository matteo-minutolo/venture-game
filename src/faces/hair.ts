/**
 * Hair that grows. Every lock starts from a root on the skull, leaves it the way it is combed, bends
 * under its own weight and never enters the head; it is then painted as a ribbon that takes the light
 * along its length. Locks from up the stream lie over the others.
 */
import { smoothstep } from './anatomy';
import type { Anatomy } from './anatomy';
import { place, UNIT } from './features';
import type { Head } from './features';
import { KEY } from './light';
import type { Point, Vec } from './light';
import { hex } from './palette';
import type { Rgb } from './palette';
import { brush, disc, line, loose } from './shapes';
import type { Drawing, Shape } from './shapes';

export type HairTone = (t: number, grey?: number) => Rgb;
export interface Root {
  /** Around the head, 0 in front and pi behind, to the right when above 0; and the point itself. */
  around: number; p: Vec;
  /** 0 at the edge of the hair, 1 from three centimetres in. */
  inside: number;
  /** Two draws of its own. */
  u: number; v: number;
}
export interface Groom {
  /** How many locks for a whole head on a page. */
  locks: number;
  /** Where hair grows, among the places where it could. */
  where?: (r: Root) => boolean;
  long: (r: Root) => number;
  /** The way the hair is combed at a point: any length, it is laid on the skull. */
  comb: (p: Vec, r: Root) => Vec;
  /** How much their lengths differ, as a part of the whole. */
  uneven?: number;
  /** How far from the skull it lies. */
  lift: (r: Root) => number;
  /** How soon weight takes over: 0 for hair that stands. */
  weight: number;
  /** How closely it follows the head: 1 lies on it. */
  cling?: number;
  /** How strongly it stands up at the root. */
  stand?: number;
  wide: number;
  /** Waves: how wide and how long, in centimetres. */
  wave?: readonly [wide: number, long: number];
  /** How far single locks stray. */
  stray: number;
  grey?: number;
  /** Plaited, each lock a rope. */
  rope?: boolean;
  /** How wide the dark mass under each lock is, as a part of its width. */
  dense?: number;
  /** Many short hairs, each of one colour. */
  flat?: true;
  /** Which lies over which: more is above. Without it, what is combed over what. */
  over?: (r: Root) => number;
}
export interface Laid { behind: Drawing[number][]; front: Drawing[number][]; /** What casts a shadow on the skin. */ mass: string }

const CX = -2.95, CZ = -0.3;
const skull = (a: Anatomy) => [a.form.temple, 8.5, 9.6] as const;
const unit = (x: number, y: number, z: number): [number, number, number] => {
  const n = Math.sqrt(x * x + y * y + z * z) || 1;
  return [x / n, y / n, z / n];
};

/** How low the hair grows, around the head: from the forehead, past the sideburn and the ear, to the nape. */
export function hairlineOf(a: Anatomy): (around: number) => number {
  const m = a.sex === 'm', own = 0.7 * (a.draw('hairline') - 0.5) - 0.35 * a.old, peak = 0.5 * a.draw('widow peak');
  const knots: readonly (readonly [number, number])[] = m
    ? [[0, -6.9], [0.35, -7.3], [0.62, -7.1], [0.85, -5.6], [1.02, -4.6], [1.18, -3.2], [1.3, -0.6], [1.4, 1.5], [1.52, 1.6], [1.6, -2.0], [2.0, -1.8], [2.25, 2.6], [2.5, 5.4], [3.2, 6]]
    : [[0, -6.8], [0.4, -6.9], [0.7, -6.2], [0.95, -4.7], [1.15, -2.9], [1.32, -0.6], [1.46, 0.9], [1.55, 0.6], [1.62, -2.0], [2.0, -1.7], [2.25, 2.5], [2.5, 5], [3.2, 5.6]];
  return (around) => {
    const s = Math.min(3.15, Math.abs(around));
    const i = Math.max(1, knots.findIndex(([at]) => at >= s)), [[x0, y0], [x1, y1]] = [knots[i - 1]!, knots[i]!];
    const front = s < 1.2 ? 1 : 0, top = smoothstep(1.3, 0.9, s);
    // With the years it draws back at the corners, then from the top down to a crown of hair.
    const gone = (m ? 1.25 * smoothstep(28, 58, a.age) * Math.exp(-(((s - 0.55) / 0.4) ** 2)) : 0) + a.bald * (3.4 * Math.exp(-(((s - 0.6) / 0.33) ** 2)) + 2.2 * front) + 9 * top * Math.max(0, a.bald - 0.28);
    return y0 + ((y1 - y0) * (s - x0)) / (x1 - x0) + front * own + peak * Math.exp(-((s / 0.14) ** 2)) - gone;
  };
}
/** Where around the skull a point is. */
export const aroundOf = (a: Anatomy, x: number, z: number): number => Math.atan2(x / a.form.temple, (z - CZ) / 9.6);
/** 0 on bare skin, up to 1 well inside the hair: for the shade of the roots. */
export function rootsOf(a: Anatomy): (x: number, y: number, z: number) => number {
  const line = hairlineOf(a), top = baldTop(a), most = a.child !== undefined && a.age < 1 ? 0.3 : 1;
  return (x, y, z) => {
    const d = line(aroundOf(a, x, z)) - y - 0.35 + 0.3 * (Math.sin(x * 5.1 + z * 2) * Math.sin(y * 4.3 + x) * 0.6 + Math.sin(x * 13) * 0.3);
    if (d < -0.5) return 0;
    return most * Math.min(1, (d + 0.5) / 1.5) * (1 - top(x, y, z));
  };
}
/** The bare top that opens behind the forehead. */
export function baldTop(a: Anatomy): (x: number, y: number, z: number) => number {
  const { bald } = a;
  if (bald <= 0.2) return () => 0;
  const r = 9 * Math.min(1, (bald - 0.2) / 0.65), back = 3.5 - 5 * Math.min(1, Math.max(0, (bald - 0.35) / 0.45));
  // Half gone, no tuft is left alone over the forehead.
  const forelock = smoothstep(0.32, 0.48, bald);
  return (x, y, z) => {
    const d = Math.sqrt((x * 1.1) ** 2 + (Math.min(0, y + 6) * 0.3) ** 2 + (z + back) ** 2 * 0.7);
    const over = Math.min(1, Math.max(0, (r - d) / 2.2)) * Math.min(1, Math.max(0, (-2.6 - y) / 2.4));
    return Math.max(over, forelock * smoothstep(1.2, 0.95, Math.abs(aroundOf(a, x, z))));
  };
}

interface Lock { points: Point[]; lights: number[]; width: number; rank: number; tint: number; front: boolean; whole: boolean; root: boolean; rope: boolean; grey: number }

/** Grows the locks of a groom and says where they are seen. */
function grow(head: Head, groom: Groom, count: number, steps: number, salt: string): Lock[] {
  const { a, view } = head, [rx, ry, rz] = skull(a);
  const hairline = hairlineOf(a), bare = baldTop(a), tuck = 0.4 + 3.6 * a.draw('hair tucked') ** 2;
  const locks: Lock[] = [];
  const draw = (i: number, k: number) => a.draw(salt, 8 * i + k);
  // Points spread evenly over the skull, a little out of place.
  const n = Math.round(count * 1.5), golden = 2.399963;
  for (let i = 0; i < n; i++) {
    const h = 1 - (1.62 * (i + 0.15 + 0.7 * draw(i, 0))) / n, w = Math.sqrt(1 - h * h), way = golden * i + 0.6 * (draw(i, 1) - 0.5);
    const p: Vec = [rx * w * Math.sin(way), CX - ry * h, CZ + rz * w * Math.cos(way)];
    const around = aroundOf(a, p[0], p[2]), inside = (hairline(around) - p[1]) / 3;
    if (inside < 0.02 || bare(...p) > 0.25 + 0.4 * draw(i, 2)) continue;
    // None from under the ear, nor short ones where the far temple turns away.
    if (Math.abs(around) > 1.38 && Math.abs(around) < 1.85 && p[1] > -2.6) continue;
    if (groom.weight < 0.3 && (p[1] > -7.5 || a.bald > 0.4) && view.turn(p[0], p[1] - CX, (p[2] - CZ) * 0.6)[2] < (a.bald > 0.3 ? 3 : 0.9) + 0.3 * Math.max(0, -5 - p[1]) && view.turn(p[0], 0, 0)[2] < 0 && p[2] > -2) continue;
    const r: Root = { around, p, inside: Math.min(1, inside), u: draw(i, 3), v: draw(i, 4) };
    if (groom.where !== undefined && !groom.where(r)) continue;
    locks.push(...follow(r, i));
  }
  return locks;

  function follow(r: Root, i: number): Lock[] {
    const long = groom.long(r) * (1 + (groom.uneven ?? 0.28) * (draw(i, 5) - 0.5)), ds = long / steps, lift = groom.lift(r);
    let [x, y, z] = r.p;
    const normal = (): [number, number, number] => unit(x / (rx * rx), (y - CX) / (ry * ry), (z - CZ) / (rz * rz));
    const first = groom.comb(r.p, r);
    const rank = groom.over !== undefined ? groom.over(r) : -(first[0] * x + first[1] * (y - CX) + first[2] * (z - CZ)) / (Math.sqrt(first[0] ** 2 + first[1] ** 2 + first[2] ** 2) || 1);
    const [sx, sy, sz] = [groom.stray * (draw(i, 6) - 0.5), groom.stray * (r.u - 0.5), groom.stray * (r.v - 0.5)];
    let dx = 0, dy = 0, dz = 0;
    const seen: { p: Point; z: number; light: number }[] = [];
    for (let k = 0; k <= steps; k++) {
      const t = k / steps, [nx, ny, nz] = normal();
      let [cx, cy, cz] = groom.comb([x, y, z], r);
      const dot = cx * nx + cy * ny + cz * nz;
      [cx, cy, cz] = unit(cx - dot * nx, cy - dot * ny, cz - dot * nz);
      const w = k === 0 ? 1 : 0.45;
      const up = k === 0 ? (groom.stand ?? 0.4) : 0;
      [dx, dy, dz] = unit(dx * (1 - w) + (cx + sx + up * nx) * w, dy * (1 - w) + (cy + sy + up * ny) * w + groom.weight * t * ds * 0.35, dz * (1 - w) + (cz + sz + up * nz) * w);
      // Light: on the round of the head, and on the hair across its length.
      const [vx, vy, vz] = view.turn(nx, ny, nz), [tx, ty, tz] = view.turn(dx, dy, dz);
      const low = y > 3 ? Math.min(1, (y - 3) / 6) : 0;
      const face = Math.max(0, (vx * KEY[0] + vy * KEY[1] * (1 - low) + vz * KEY[2] + 0.25) / 1.25);
      const [hx, hy, hz] = unit(KEY[0] * 0.8, KEY[1], KEY[2] + 0.75), c = tx * hx + ty * hy + tz * hz;
      const shine = Math.max(0, 1 - c * c) ** 7 * face;
      const [px, py, pz] = view.turn(x, y, z);
      seen.push({ p: place([px, py]), z: pz + 0.4 * low, light: 0.13 + 0.45 * face + 0.36 * shine - 0.16 * Math.max(0, 1 - 5 * t) - 0.1 * low });
      if (k === 0) {
        // It comes out a little up the stream, so that no skin is left bare at a parting.
        const o = 0.55 * groom.wide;
        const [ox, oy] = view.turn(x - dx * o, y - dy * o, z - dz * o);
        seen[0]!.p = place([ox, oy]);
      }
      if (k === steps) break;
      x += dx * ds; y += dy * ds; z += dz * ds;
      // Never into the skull, nor into the cheeks and the neck below it.
      const room = lift * Math.min(1, 0.25 + 3.2 * t) + 0.1;
      const q = Math.sqrt((x / (rx + room)) ** 2 + ((y - CX) / (ry + room)) ** 2 + ((z - CZ) / (rz + room)) ** 2);
      // Above the ears it also follows the round of the head, unless it stands up by itself.
      const hold = q < 1 ? 1 : (groom.cling ?? 0.55) * Math.min(1, Math.max(0, (2 - y) / 3));
      const by = 1 + (1 / q - 1) * hold;
      x *= by; y = CX + (y - CX) * by; z = CZ + (z - CZ) * by;
      // Beside the face it is held back, behind the cheek or at its edge: it frames the face and does not hide it.
      if (groom.weight > 0.6 && y > -4.5 && z > tuck) z += (tuck - z) * Math.min(0.5, 0.13 * (y + 4.5));
      if (y > -1) {
        const wide = (y < 11 ? a.form.cheek + 0.35 - 0.16 * Math.max(0, y - 4) : a.form.neckR + 0.6) + room * 0.5;
        const e = Math.sqrt((x / wide) ** 2 + ((z - 0.6) / (y < 11 ? 8.6 : 6)) ** 2);
        if (e < 1) { x /= e; z = 0.6 + (z - 0.6) / e; }
      }
    }
    // What the head hides is drawn behind it: the lock is cut where it goes over the edge.
    // Coming back into sight on the far side its end would lie on the cheek, alone: there it stays behind.
    const parts: Lock[] = [], far = view.turn(x, 0, 0)[2] < 0;
    const make = (from: number, to: number) => {
      const part = seen.slice(from, to + 1);
      // A stub at the edge of the head would be a dark dot; the shade of the roots is enough there.
      if (part.length < (from === 0 && to < steps ? Math.min(4, steps) : 2)) return;
      parts.push({
        points: waved(part.map((q) => q.p), i, from), lights: part.map((q) => q.light), width: groom.wide * (0.72 + 0.56 * r.v), rank, tint: 0.17 * (r.u - 0.5),
        front: part[part.length >> 1]!.z > 0 && !(from > 0 && far), whole: to === steps, root: from === 0, rope: groom.rope === true, grey: groom.grey ?? 0,
      });
    };
    let from = 0;
    for (let k = 1; k <= steps; k++) if (seen[k]!.z > 0 !== seen[k - 1]!.z > 0) { make(from, k); from = k - 1; }
    make(from, steps);
    return parts;

    function waved(points: Point[], at: number, start: number): Point[] {
      if (groom.wave === undefined) return points;
      const [wide, length] = groom.wave, phase = 2.6 * r.around + 0.5 * r.p[1] + 2.2 * draw(at, 7);
      return points.map((p, k) => {
        const q = points[Math.min(points.length - 1, k + 1)]!, o = points[Math.max(0, k - 1)]!, [ex, ey] = [q[0] - o[0], q[1] - o[1]], len = Math.hypot(ex, ey) || 1;
        const s = (start + k) * ds, by = wide * UNIT * Math.min(1, s / length) * Math.sin(phase + (6.28 * s) / length);
        return [p[0] - (ey / len) * by, p[1] + (ex / len) * by];
      });
    }
  }
}

/**
 * Without the few locks that lie apart from the others: under short hair, a dot alone on the temple or beside the ear.
 * Two locks hold together when they are nearer than `reach`, on the page. In a list they are so few that only one by itself is alone.
 */
export function together<L extends { points: Point[] }>(locks: readonly L[], reach: number, few = Math.max(3, 0.035 * locks.length)): L[] {
  const cells = new Map<string, number[]>(), group = locks.map((_, i) => i);
  const root = (i: number): number => { while (group[i] !== i) i = group[i] = group[group[i]!]!; return i; };
  const at = (v: number) => Math.floor(v / reach);
  locks.forEach(({ points }, i) => points.forEach(([x, y]) => {
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const j of cells.get(`${at(x) + dx} ${at(y) + dy}`) ?? []) {
      if (root(i) !== root(j) && locks[j]!.points.some(([u, v]) => (u - x) ** 2 + (v - y) ** 2 < reach * reach)) group[root(i)] = root(j);
    }
    const key = `${at(x)} ${at(y)}`, cell = cells.get(key);
    if (cell === undefined) cells.set(key, [i]); else if (!cell.includes(i)) cell.push(i);
  }));
  const size = new Map<number, number>();
  locks.forEach((_, i) => size.set(root(i), (size.get(root(i)) ?? 0) + 1));
  return locks.filter((_, i) => size.get(root(i))! > few);
}

/** Paints a groom: a dark mass, then every lock over it. `fine` is 1 on a page, less when smaller. */
export function hairOf(head: Head, groom: Groom, tone: HairTone, fine: number, salt: string): Laid {
  const { a } = head, page = fine > 0.8;
  const steps = groom.wave !== undefined || groom.rope === true ? (groom.flat === true ? (page ? 7 : 5) : page ? 13 : fine > 0.2 ? 9 : 4) : page ? 8 : fine > 0.2 ? 6 : 3;
  const locks = grow(head, groom, Math.round(groom.locks * fine * (fine >= 0.2 ? 1 : groom.rope === true ? 2 : groom.weight >= 0.3 ? 1.1 : groom.flat === true ? 0.42 : 1.3)), steps, salt).sort((p, q) => p.rank - q.rank);
  const scale = page ? 1 : 0.95 / Math.sqrt(fine);
  const laid: Laid = { behind: [], front: [], mass: '' }, isStubble = groom.dense === 0, isShort = groom.weight < 0.3;
  // On a head that is losing its hair a small tuft by itself is a speck too.
  const loses = a.bald >= 0.4, wide = groom.wide * UNIT * scale;
  const held = (all: Lock[]) => (!isShort || isStubble ? all : fine < 0.2 ? together(all, wide * 2.6, loses ? 0.2 * all.length : 1) : together(all, wide * (page ? 0.55 : 1.1), Math.max(3, (loses ? 0.09 : 0.035) * all.length)));
  const before = held(locks.filter((l) => l.front));
  // Of short hair behind the head only a speck would be seen under the ear, and on the far side wherever there is none before it.
  const [centre, low] = place([loses ? -0.4 : 0, -0.8]);
  const ends = before.reduce((y, { points }) => points.reduce((z, p) => (p[0] >= centre ? Math.max(z, p[1]) : z), y), -Infinity);
  const isSeen = ([x, y]: Point) => !isShort || fine < 0.2 || y < (x < centre ? low : Math.min(low, ends));
  for (const front of [false, true]) {
    const into = front ? laid.front : laid.behind, own = front ? before : held(locks.filter((l) => !l.front && isSeen(l.points[0]!)));
    if (own.length === 0) continue;
    const under = own.map(({ points, root, whole }) => {
      const n = points.length, part = points.slice(root && n > 3 ? 1 : 0, n > 4 ? -Math.ceil(n * (whole ? 0.4 : 0.2)) : n);
      return part.length < 3 ? '' : loose(part);
    }).join('');
    if (front) laid.mass = under;
    into.push({ d: under, stroke: hex(tone(front ? 0.1 : 0.04, own[0]!.grey)), width: groom.wide * UNIT * scale * (groom.dense ?? (groom.wave === undefined ? 0.6 : 1)) });
    // In a list: broad strokes of a few tones, and behind the head only the mass.
    if (fine < 0.2) {
      if (!front) { (into[0] as Shape).width = groom.wide * UNIT * scale; continue; }
      // Fewer steps from dark to light than there are: a strong contrast would read as two things.
      // Grey hair even less: its light and dark strokes would read as ropes.
      const even = 1 - 0.6 * Math.min(1, a.grey * 1.4);
      const bands = 2, levels = 4, cells = Array.from({ length: bands * levels }, () => '');
      const mean = own.reduce((sum, l) => sum + l.lights[l.lights.length >> 1]!, 0) / own.length;
      Object.assign(into[0] as Shape, { d: own.map((l) => (groom.flat === true ? line([l.points[0]!, l.points.at(-1)!]) : loose(l.points))).join(''), width: groom.wide * UNIT * scale * (groom.flat === true ? 1.5 : 1.05), stroke: hex(tone(mean * (1 - 0.25 * even), own[0]!.grey)) });
      own.forEach((l, i) => {
        const light = 0.45 * mean + 0.6 * (l.lights[l.lights.length >> 1]! + 0.6 * l.tint);
        cells[Math.floor((i / own.length) * bands) * levels + Math.min(levels - 1, Math.max(0, Math.floor(light * 1.35 * levels)))] += groom.flat === true ? line([l.points[0]!, l.points.at(-1)!]) : line([l.points[0]!, l.points[l.points.length >> 1]!, l.points.at(-1)!]);
      });
      cells.forEach((d, k) => { if (d !== '') into.push({ d, stroke: hex(tone(mean + (((k % levels) + 0.5) / levels / 1.35 - mean) * even, own[0]!.grey)), width: groom.wide * UNIT * scale * 0.5 }); });
      continue;
    }
    if (groom.flat === true) {
      const bands = 8, levels = 7, cells = Array.from({ length: bands * levels }, () => '');
      own.forEach((l, i) => {
        const w = l.width * UNIT * scale, light = l.lights[l.lights.length >> 1]! * (front ? 1 : 0.45) + l.tint * 1.4;
        cells[Math.floor((i / own.length) * bands) * levels + Math.min(levels - 1, Math.max(0, Math.floor(light * levels)))] += brush(l.points, (t) => w * (t < 0.15 ? 0.5 + 3 * t : Math.max(0.05, 0.95 * (1 - ((t - 0.15) / 0.85) ** 2.5))));
      });
      cells.forEach((d, k) => { if (d !== '') into.push({ d, fill: hex(tone(((k % levels) + 0.5) / levels, own[0]!.grey)) }); });
      continue;
    }
    const strands: [string, string] = ['', ''];
    own.forEach((l, i) => {
      const w = l.width * UNIT * scale, back = front ? 1 : 0.45;
      const light = (t: number) => {
        const at = t * (l.lights.length - 1), k = Math.min(l.lights.length - 2, Math.floor(at));
        return Math.min(1, Math.max(0, (l.lights[k]! + (l.lights[k + 1]! - l.lights[k]!) * (at - k)) * back + l.tint));
      };
      if (l.rope) {
        if (l.points.length < 4 || (front && !l.root)) return;
        into.push(...rope(l.points, w, tone, light, l.grey, page));
        return;
      }
      const [p, q] = [l.points[0]!, l.points.at(-1)!];
      const stops = (page ? [0, 0.35, 0.65, 1] : [0, 0.5, 1]).map((t) => [t, hex(tone(light(t), l.grey))] as const);
      const root = l.root ? 0.1 : 0.4, tip = l.whole ? 0.04 : 0.15;
      const shape = (t: number) => (root + (1 - root) * Math.min(1, t * 5) ** 0.7) * (tip + (1 - tip) * Math.min(1, (1 - t) * 2.3) ** 0.85);
      into.push({ d: brush(l.points, (t) => w * shape(t)), fill: !front ? hex(tone(light(0.4), l.grey)) : { line: [p[0], p[1], q[0], q[1]], stops } });
      if (!page || !front) return;
      // In every lock a few hairs catch the light and a few part from it.
      for (let s = 0; s < 2; s++) {
        const off = (a.draw(`${salt} strands`, 3 * i + s) - 0.5) * 0.8, kind = s === 0 ? 1 : 0;
        strands[kind] += loose(l.points.map(([x, y], k): Point => {
          const o = l.points[Math.max(0, k - 1)]!, e = l.points[Math.min(l.points.length - 1, k + 1)]!, len = Math.hypot(e[0] - o[0], e[1] - o[1]) || 1, by = off * w * shape(k / (l.points.length - 1));
          return [x - ((e[1] - o[1]) / len) * by, y + ((e[0] - o[0]) / len) * by];
        }));
      }
      if ((i + 1) % 14 === 0 || i === own.length - 1) {
        into.push({ d: strands[0], stroke: hex(tone(0.05, l.grey)), width: 0.2, opacity: 0.4 }, { d: strands[1], stroke: hex(tone(front ? 0.68 : 0.4, l.grey)), width: 0.16, opacity: 0.3 });
        strands[0] = strands[1] = '';
      }
    });
  }
  return laid;
}

/** A plait: links that cross, one after the other. */
export function rope(points: readonly Point[], wide: number, tone: HairTone, light: (t: number) => number, grey: number, page: boolean): Shape[] {
  const n = points.length - 1, all: Shape[] = [{ d: loose(points), stroke: hex(tone(0.02, grey)), width: wide * 1.12 }];
  const each = Math.max(1, Math.round(n / 5));
  for (let k = 0; k < n; k += each) all.push({ d: loose(points.slice(k, k + each + 1)), stroke: hex(tone(light((k + each / 2) / n), grey)), width: wide * 0.86 });
  let marks = '', shines = '';
  for (let k = 0; k < n; k++) for (const h of page ? [0.2, 0.7] : [0.5]) {
    const [p, q] = [points[k]!, points[k + 1]!], [dx, dy] = [q[0] - p[0], q[1] - p[1]], len = Math.hypot(dx, dy) || 1, [ex, ey] = [(dx / len) * wide * 0.4, (dy / len) * wide * 0.4];
    const [x, y] = [p[0] + dx * h, p[1] + dy * h];
    marks += line([[x - ey - ex, y + ex - ey], [x + ex * 0.4, y + ey * 0.4], [x + ey - ex, y - ex - ey]]);
    shines += line([[x + ey * 0.1 + ex * 0.2, y - ex * 0.1], [x + ey * 0.8 - ex * 0.4, y - ex * 0.8 - ey * 0.4]]);
  }
  all.push({ d: marks, stroke: hex(tone(0.02, grey)), width: wide * 0.16, opacity: 0.8 }, { d: shines, stroke: hex(tone(0.85, grey)), width: wide * 0.14, opacity: 0.4 });
  return all;
}

/** Curls packed on a shell around a middle: afros, crops of coiled hair, puffs. `at` gives points of the shell. */
export function curls(a: Anatomy, places: readonly { p: Point; light: number }[], size: number, own: HairTone, salt: string, page: boolean, tiny = false): Shape[] {
  // Grey coils close up: between white curls and their shade there is less than between black ones, or they read as hooks.
  const soft = 0.75 * Math.min(1, a.grey * 1.4), tone: HairTone = (t, grey) => own(t + (0.42 + 0.35 * (t - 0.42) - t) * soft, grey);
  const levels = 5, paths = Array.from({ length: levels }, () => '');
  let mass = '';
  places.forEach(({ p: [x, y], light }, i) => {
    const from = 6.28 * a.draw(salt, 3 * i), r = size * UNIT * (0.7 + 0.6 * a.draw(salt, 3 * i + 1));
    mass += disc(x, y, r * 1.9);
    if (tiny) {
      if (light > 0.42) paths[light > 0.56 ? 2 : 1] += disc(x, y, r * 1.2);
      return;
    }
    const turns = page ? [0, 1.25, 2.5, 3.75, 5] : [0, 1.9, 3.8];
    paths[Math.min(levels - 1, Math.max(0, Math.floor((light + 0.3 * (a.draw(salt, 3 * i + 2) - 0.5)) * levels)))] += loose(turns.map((s, k): Point => [x + r * (1 - 0.13 * k) * Math.cos(from + s), y + r * (1 - 0.13 * k) * Math.sin(from + s)]));
  });
  if (tiny) return [{ d: mass, fill: hex(tone(0.16)) }, { d: paths[1]!, fill: hex(tone(0.3)) }, { d: paths[2]!, fill: hex(tone(0.42)) }];
  return [{ d: mass, fill: hex(tone(0.05)) }, ...paths.map((d, j) => ({ d, stroke: hex(tone(0.06 + (0.8 * j) / (levels - 1))), width: size * UNIT * 0.52 }))];
}

export { CX as SKULL_Y, CZ as SKULL_Z };
