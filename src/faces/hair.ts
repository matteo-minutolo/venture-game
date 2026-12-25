/**
 * The cuts: each is a few combed surfaces over the skull and beside the face. They turn with the
 * head, so every cut has its true outline; age thins them, greys them and shortens them.
 */
import { smoothstep } from './anatomy';
import type { Anatomy } from './anatomy';
import type { Head } from './head';
import type { Sheet, V } from './sheets';

/** The shape of the cut; `scarf` covers the hair. */
export type CutName =
  | 'shorn' | 'crop' | 'textured' | 'side' | 'sideFull' | 'back' | 'backFull' | 'quiff' | 'wavy' | 'sideLong' | 'curtain' | 'nape' | 'long' | 'topknot'
  | 'pixie' | 'layered' | 'bob' | 'sideBob' | 'lob' | 'chignon' | 'highBun' | 'shoulder' | 'longFront' | 'longBack' | 'tail' | 'crown' | 'scarf'
  | 'bald' | 'afro' | 'puff' | 'braids';
const MEN: readonly CutName[] = ['shorn', 'crop', 'textured', 'side', 'sideFull', 'back', 'backFull', 'quiff', 'wavy', 'sideLong', 'curtain', 'nape', 'long', 'topknot'];
const WOMEN: readonly CutName[] = ['shorn', 'pixie', 'layered', 'bob', 'sideBob', 'lob', 'chignon', 'highBun', 'shoulder', 'longFront', 'longBack', 'tail', 'crown', 'scarf'];
/** The same places of the scale, for hair that coils. */
const MEN_COILED: readonly CutName[] = ['shorn', 'shorn', 'crop', 'crop', 'crop', 'crop', 'afro', 'crop', 'crop', 'afro', 'afro', 'afro', 'afro', 'crop'];
const WOMEN_COILED: readonly CutName[] = ['shorn', 'crop', 'afro', 'afro', 'afro', 'braids', 'chignon', 'puff', 'braids', 'braids', 'braids', 'puff', 'crown', 'scarf'];

export function cutOf(a: Anatomy): CutName {
  const { gene, sex, bald, age } = a;
  const coiled = gene.hairKind === 4;
  if (sex === 'm') {
    if (bald > 0.55) return 'bald';
    const cut = (coiled ? MEN_COILED : MEN)[gene.style]!;
    if (bald > 0.24) return coiled ? 'shorn' : (['shorn', 'crop', 'back'] as const)[gene.style % 3]!;
    // Few men keep long hair for the whole of their life.
    if (age >= 60 && (cut === 'long' || cut === 'topknot')) return 'nape';
    if (age >= 60 && (cut === 'curtain' || cut === 'textured')) return 'side';
    return cut;
  }
  const cut = (coiled ? WOMEN_COILED : WOMEN)[gene.style]!;
  if (age >= 65) return ({ longFront: 'bob', longBack: 'chignon', highBun: 'chignon', lob: 'bob', tail: 'chignon' } as Partial<Record<CutName, CutName>>)[cut] ?? cut;
  return age >= 50 && cut === 'longFront' ? 'shoulder' : cut;
}

const CENTRE: V = [0, -0.33, -0.1];
const PI = Math.PI;
/** A direction from the middle of the skull: around, 0 in front; and up. */
const dir = (around: number, up: number): V => [Math.sin(around) * Math.cos(up), -Math.sin(up), Math.cos(around) * Math.cos(up)];
const unit = (p: V): V => {
  const n = Math.hypot(p[0], p[1], p[2]) || 1;
  return [p[0] / n, p[1] / n, p[2] / n];
};
/** The way over the skull from one direction to another. */
const over = (p: V, q: V, t: number): V => {
  const c = Math.min(0.9999, Math.max(-0.9999, p[0] * q[0] + p[1] * q[1] + p[2] * q[2]));
  const w = Math.acos(c), s = Math.sin(w), [f, g] = [Math.sin((1 - t) * w) / s, Math.sin(t * w) / s];
  return [p[0] * f + q[0] * g, p[1] * f + q[1] * g, p[2] * f + q[2] * g];
};
const mid = (a: number, b: number, t: number) => a + (b - a) * t;

/** How high the hair begins, for each direction around the head: 0 in front, pi behind. */
function hairlineOf(a: Anatomy, bald: number): (around: number) => number {
  const m = a.sex === 'm', own = 0.05 * (a.draw(11) - 0.5) - (m ? 0 : 0.03 * a.old);
  const knots: readonly (readonly [number, number])[] = m
    ? [[0, -0.76], [0.35, -0.79], [0.6, -0.78], [0.82, -0.66], [1.0, -0.56], [1.2, -0.42], [1.33, -0.14], [1.4, 0.03], [1.46, 0], [1.52, -0.24], [1.85, -0.2], [2.1, 0.26], [3.2, 0.42]]
    : [[0, -0.73], [0.4, -0.73], [0.7, -0.65], [0.95, -0.48], [1.15, -0.26], [1.35, 0.0], [1.48, -0.1], [1.56, -0.26], [1.85, -0.16], [2.1, 0.25], [3.2, 0.36]];
  // Asked for at every point of every sheet: it is worked out once, close enough.
  const STEPS = 64, table = new Float32Array(STEPS + 2);
  for (let k = 0; k <= STEPS + 1; k++) table[k] = height((k * PI) / STEPS);
  return (around) => {
    const x = Math.min(STEPS, (Math.abs(around) * STEPS) / PI), k = Math.floor(x);
    return table[k]! + (table[k + 1]! - table[k]!) * (x - k);
  };
  function height(s: number): number {
    const i = Math.max(1, knots.findIndex(([at]) => at >= s));
    const [[x0, y0], [x1, y1]] = [knots[i - 1]!, knots[i]!];
    // With the years it draws back at the corners, then everywhere.
    const gone = bald * (0.95 * Math.exp(-(((s - 0.62) / 0.3) ** 2)) + 0.35 * smoothstep(1.1, 0.2, s));
    return y0 + ((y1 - y0) * (s - x0)) / (x1 - x0) + own - gone * 0.55;
  }
}
const rise = (y: number) => Math.asin(Math.min(0.985, Math.max(-0.95, (CENTRE[1] - y) / 0.835)));

export function sheetsOf(a: Anatomy, head: Head, name: CutName): Sheet[] {
  const { gene, sex, old } = a;
  const man = sex === 'm';
  const radii: V = [a.temple + 0.03, 0.835, 0.95];
  const shell = (q: V, out: number): V => [CENTRE[0] + q[0] * radii[0] * (1 + out), CENTRE[1] + q[1] * radii[1] * (1 + out), CENTRE[2] + q[2] * radii[2] * (1 + out)];
  const kind = gene.hairKind;
  const full = (1 - 0.32 * old - 0.35 * a.bald) * (0.88 + 0.24 * a.draw(16));
  const wave = [0, 0.022, 0.045, 0.06, 0.06][kind]!;
  const curl = [undefined, undefined, 0.016, 0.034, 0.04][kind];
  const partSide = a.draw(17) < 0.6 ? -1 : 1;
  const hairline = hairlineOf(a, a.bald), edge = (around: number) => rise(hairline(around));
  const ripple = (u: number, y: number, phase: number) => Math.sin(6.6 * y + 2.6 * u + phase) + 0.4 * Math.sin(11 * y - 5 * u + phase);
  const phase = 6.28 * a.draw(18);

  /** Short hair over the ears and on the nape, following the skull. */
  const sides = (thick: number, thin?: number, top = 0.62, parted = 0): Sheet[] => ([-1, 1] as const).map((s): Sheet => ({
    rough: 0.7, grey: 0.22 * Math.min(1, 3 * a.grey), detail: 0.8, ...(thin === undefined ? {} : { thin }), root: 0,
    at: (u, t) => {
      const around = mid(s === parted ? 0.42 + 0.5 * t : 0.86, PI, u) + 0.12 * t * (1 - u);
      const low = edge(around), high = Math.max(low + 0.05, s === parted ? 1.12 : top - 0.2 * smoothstep(0.35, 0, u));
      return shell(dir(s * around, mid(high, low, t)), thick * (1 - 0.72 * t));
    },
  }));

  /** From a parting, or from the middle, over one side; lower than the ears it falls freely. */
  const fall = (s: 1 | -1, o: { part: number; low: number; lowBack?: number; vol: number; sweep: number; turnIn?: number; over?: boolean; tucked?: number; rough?: number; wave?: number }): Sheet => {
    const lowBack = o.lowBack ?? o.low;
    const w = (o.wave ?? 1) * wave;
    return {
      rough: o.rough ?? 0.8, grey: 0.1 * a.grey, root: 0.05, ...(curl === undefined ? {} : { curl }), ...(s > 0 ? { far: true } : {}), ...(o.over ? { over: true } : { behindFrom: 1.42 }),
      at: (u, t) => {
        const e = mid(edge(Math.asin(Math.min(0.9, Math.abs(o.part)))) - 0.02, 2.05, u);
        const px = o.part, c = Math.sqrt(1 - px * px);
        const root: V = [px, -Math.sin(e) * c, Math.cos(e) * c];
        const exitAround = mid(o.sweep, 3.05, u ** 0.9);
        const exit = dir(s * exitAround, -0.02);
        const T = 0.46;
        if (t <= T) {
          const k = t / T;
          const q = over(root, exit, k);
          // The lock in front bows over the forehead before it goes down.
          return shell(q, o.vol * full * (0.35 + 0.65 * Math.sin((PI / 2) * Math.min(1, 0.2 + 1.25 * k))));
        }
        const k = (t - T) / (1 - T);
        const low = mid(o.low, lowBack, smoothstep(0.1, 0.7, u)) + 0.05 * (o.rough ?? 0.8) * (Math.sin(31 * u + phase) + Math.sin(53 * u));
        const y = mid(CENTRE[1] + 0.017, low, k);
        const turnIn = (o.turnIn ?? 0) * smoothstep(low - 0.42, low, y);
        const lay = o.vol * full;
        const beside = Math.max(radii[0] * (1 + lay) * Math.sin(exitAround), u < 0.45 ? head.width(Math.min(0.5, y)) * mid(1.0, 0.9, u) + lay * 0.35 : 0);
        const tucked = (o.tucked ?? 0) * smoothstep(-0.2, 0.25, y);
        const draped = o.over ? smoothstep(0.95, 1.7, y) : 0;
        const wide = beside * (1 + 0.05 * Math.sin(PI * Math.min(1, k * 1.4)) - (o.over ? 0.04 : 0.16) * smoothstep(0.75, 1.35, y)) - turnIn * 0.16 + (o.over ? 0.13 * smoothstep(0.2, 0.95, y) : 0);
        const z = CENTRE[2] + radii[2] * (1 + lay) * Math.cos(exitAround) * (1 - 0.25 * smoothstep(0, 1, y)) - tucked * 0.45 * (1 - u) + draped * 0.2 * (1 - u) - turnIn * 0.05;
        const r = w * ripple(u, y, phase + s) * smoothstep(0, 0.35, k);
        return [s * (wide + r + tucked * 0.05), y, z + 0.6 * r];
      },
    };
  };

  /** From the hairline back over the skull, to a point behind. */
  const swept = (o: { to: V; lift: number; quiff?: number; spread?: number; reach?: number; from?: number; aside?: number; rough?: number; close?: number }): Sheet => ({
    rough: o.rough ?? 0.7, grey: 0.12 * a.grey, root: 0.06, detail: 1.3, ...(curl !== undefined && o.lift > 0.09 ? { curl: curl * 0.7 } : {}),
    at: (u, t) => {
      const around = (2 * u - 1) * (o.from ?? 1.42);
      const root = dir(around, edge(around));
      const spread = o.spread ?? 0;
      const to = unit([o.to[0] + spread * Math.sin(around), o.to[1], o.to[2]]);
      const crown = dir((o.aside ?? 0) + around * 0.55, 1.45);
      const k = t * (o.reach ?? 1);
      // Over the top, not straight through: the middle goes by the crown.
      const [p, q] = [over(root, crown, k), over(crown, to, k)];
      const middle = smoothstep(1.3, 0.5, Math.abs(around));
      const direct = over(root, to, k), high = over(p, q, k);
      const way = unit([mid(direct[0], high[0], middle), mid(direct[1], high[1], middle), mid(direct[2], high[2], middle)]);
      const front = Math.exp(-((t - 0.16) ** 2) / 0.022) * middle;
      return shell(way, (o.close ?? 0.012) + (o.lift * full * Math.sin(PI * Math.min(1, 0.08 + 1.15 * t)) ** 0.6 * (0.35 + 0.65 * middle)) + (o.quiff ?? 0) * full * front
        + 0.5 * wave * Math.sin(16 * t + 5 * u + phase) * smoothstep(0, 0.3, t) * Math.min(1, o.lift * 9));
    },
  });

  /** From a parting on one side, over the top, to the other side. */
  const across = (o: { part: number; vol: number; end: number; ahead?: number; rough?: number }): Sheet => {
    const s = Math.sign(o.part) || 1;
    return {
      rough: o.rough ?? 0.9, grey: 0, root: 0.05, detail: 1.1, ...(curl === undefined ? {} : { curl }),
      at: (u, t) => {
        const c = Math.sqrt(1 - o.part ** 2), front = edge(Math.asin(Math.abs(o.part)));
        const e = mid(front, 2.3, u);
        const root: V = [o.part, -Math.sin(e) * c, Math.cos(e) * c];
        const around = mid(1.0 - (o.ahead ?? 0), 2.7, u);
        const to = dir(-s * around, mid(o.end, 0.2, u));
        let q = over(root, to, t);
        // In front it keeps to the hairline.
        const here = Math.atan2(q[0], q[2]), least = edge(here) - (o.ahead ?? 0) * 0.5;
        const up = Math.asin(Math.min(1, -q[1]));
        if (u < 0.35 && up < least + 0.4 * u) q = dir(here, mid(least + 0.4 * u, up, 0.1));
        return shell(q, o.vol * full * (0.45 + 0.75 * Math.sin(PI * Math.min(1, 0.22 + 0.62 * t)) * (1 - 0.25 * u)) * (1 - 0.7 * smoothstep(0.75, 1, t))
          + 0.5 * wave * Math.sin(13 * t + 4 * u + phase) * smoothstep(0, 0.3, t));
      },
    };
  };

  /** From the crown forwards; `fringe` is how far it comes over the forehead. */
  const forward = (o: { vol: number; fringe: number; wide?: number; aside?: number; rough?: number; thin?: number }): Sheet => ({
    rough: o.rough ?? 1, grey: 0, root: 0, detail: 1.2, tucked: true, ...(curl === undefined ? {} : { curl }), ...(o.thin === undefined ? {} : { thin: o.thin }),
    at: (u, t) => {
      const around = (2 * u - 1) * (o.wide ?? 1.12);
      const e = edge(around) - o.fringe * smoothstep(1.2, 0.5, Math.abs(around)) * (1 + 0.12 * Math.sin(17 * u + phase));
      const q = over(o.fringe > 0.3 ? dir(around * 0.75, 1.12) : dir(around * 0.4 + 0.5, 1.5), dir(around + (o.aside ?? 0) * t, e), t);
      return shell(unit(q), 0.012 + o.vol * full * Math.sin(PI * Math.min(1, 0.4 + 0.56 * t)) ** 0.7 + 0.4 * wave * Math.sin(12 * t + 7 * u + phase));
    },
  });
  /** What is behind the crown, when the sheets begin at it. */
  const backOf = (vol: number, low = -0.62, thin?: number): Sheet => ({
    rough: 0.7, detail: 0.9, ...(thin === undefined ? {} : { thin }),
    at: (u, t) => {
      const around = mid(1.55, 2 * PI - 1.55, u);
      return shell(dir(around, mid(1.52, low, t)), 0.012 + vol * full * (1 - 0.6 * t));
    },
  });
  /** The whole skull at once, for hair that stands on it. */
  const cap = (vol: number, thin?: number, high = 0): Sheet => ({
    rough: 0.4, detail: 1.5, grey: 0, root: 0, ...(thin === undefined ? {} : { thin }),
    at: (u, t) => {
      const around = mid(-PI, PI, u);
      const bump = vol > 0.03 ? 0.022 * Math.sin(23 * around) * Math.sin(11 * t + 1) : 0;
      return shell(dir(around, mid(1.55, edge(around), t)), vol * (1 - 0.55 * smoothstep(0.55, 1, t) * (vol > 0.2 ? 0.75 : 1)) + bump + high * (1 - t));
    },
  });

  const P = partSide * (0.3 + 0.1 * a.draw(19));
  const s = partSide as 1 | -1, o = -s as 1 | -1;
  const fringed = !man && kind < 3 && a.draw(15) < 0.34;
  const long = 1 - 0.25 * smoothstep(30, 60, a.age);
  switch (name) {
    case 'shorn': return [cap(0.012, kind === 4 ? 0.8 : 0.62)];
    case 'bald': return wreath();
    case 'crop': return kind === 4 ? [cap(man ? 0.06 : 0.1)] : [backOf(0.06), ...sides(0.045, undefined, 1.3), forward({ vol: 0.1, fringe: 0.05, aside: 0.12 * s })];
    case 'textured': return [backOf(0.1), ...sides(0.05, undefined, 1.3), forward({ vol: 0.17, fringe: 0.13, rough: 1.8, aside: 0.2 * s })];
    case 'side': return [backOf(0.08), ...sides(0.05, undefined, 0.62, s), across({ part: P, vol: 0.13, end: 0.52 })];
    case 'sideFull': return [backOf(0.12), ...sides(0.075, undefined, 0.62, s), across({ part: P, vol: 0.2, end: 0.48, ahead: 0.1 })];
    case 'back': return [...sides(0.05), swept({ to: dir(PI, -0.1), lift: 0.08, spread: 0.7, from: 1.15 })];
    case 'backFull': return [...sides(0.075), swept({ to: dir(PI, -0.1), lift: 0.13, quiff: 0.09, spread: 0.7, from: 1.15 })];
    case 'quiff': return [...sides(0.035), swept({ to: dir(PI, 0.1), lift: 0.12, quiff: 0.17, spread: 0.8, from: 0.98, aside: 0.9 * s, rough: 1.4 })];
    case 'wavy': return [backOf(0.16), ...sides(0.1, undefined, 0.62, s), across({ part: P * 0.8, vol: 0.23, end: 0.42, ahead: 0.14, rough: 1.7 })];
    case 'sideLong': return [fall(s, { part: P, low: 0.1, lowBack: 0.6, vol: 0.1, sweep: 1.55, tucked: 0.8, rough: 1.1 }), fall(o, { part: P, low: 0.1, lowBack: 0.6, vol: 0.18, sweep: 1.4, tucked: 0.8, rough: 1.1 })];
    case 'curtain': return [fall(-1, { part: 0.03, low: 0.12, lowBack: 0.55, vol: 0.19, sweep: 1.2, rough: 1.8 }), fall(1, { part: 0.03, low: 0.12, lowBack: 0.55, vol: 0.19, sweep: 1.2, rough: 1.8 })];
    case 'nape': return [...([-1, 1] as const).map((x) => fall(x, { part: 0.02, low: 0.35, lowBack: 0.8, vol: 0.07, sweep: 1.62, tucked: 1 })), swept({ to: dir(PI, -0.1), lift: 0.12, quiff: 0.05, spread: 0.8, from: 1.3 })];
    case 'long': return [fall(-1, { part: 0.05, low: 1.25, lowBack: 1.4, vol: 0.09, sweep: 1.5, tucked: 0.8 }), fall(1, { part: 0.05, low: 1.25, lowBack: 1.4, vol: 0.09, sweep: 1.4, tucked: 0.6 })];
    case 'topknot': return [...sides(0.03), swept({ to: dir(PI, 0.75), lift: 0.05, from: 1.2 })];
    case 'pixie': return [backOf(0.13, -0.5), ...sides(0.075, undefined, 0.62, s), across({ part: P, vol: 0.18, end: 0.3, ahead: 0.24, rough: 1.5 })];
    case 'layered': return [fall(s, { part: P, low: 0.42, lowBack: 0.62, vol: 0.18, sweep: 1.3, turnIn: 0.8, rough: 1.6 }), fall(o, { part: P, low: 0.42, lowBack: 0.62, vol: 0.23, sweep: 1.15, turnIn: 0.8, rough: 1.6 })];
    case 'bob': return [...pair({ low: 0.86, lowBack: 0.8, vol: 0.16, sweep: 1.24, turnIn: 1 }), ...bangs(fringed)];
    case 'sideBob': return [fall(s, { part: P, low: 0.6, lowBack: 0.72, vol: 0.1, sweep: 1.46, tucked: 0.7 }), fall(o, { part: P, low: 0.82, lowBack: 0.72, vol: 0.18, sweep: 1.12, turnIn: 1 })];
    case 'lob': return [...pair({ low: 1.3, lowBack: 1.3, vol: 0.17, sweep: 1.2, turnIn: 0.5, wave: 1.5 }), ...bangs(fringed)];
    case 'chignon': return [...napes(), swept({ to: dir(PI, -0.35), lift: 0.075, quiff: 0.02, aside: 0.4 * s })];
    case 'highBun': return [...napes(), swept({ to: dir(PI, 1.05), lift: 0.05 })];
    case 'puff': return [...napes(), swept({ to: dir(PI, 1.05), lift: 0.03 })];
    case 'tail': return [...napes(), swept({ to: dir(PI, 0.15), lift: 0.07 }), ...bangs(fringed)];
    case 'crown': return [...napes(), swept({ to: dir(PI, -0.3), lift: 0.05, aside: 0.4 * s })];
    case 'shoulder': return pair({ low: 1.75, vol: 0.16, sweep: 1.3, tucked: 0.35 });
    case 'longFront': return pair({ low: 1.35 + 0.75 * long, lowBack: 2, vol: 0.16, sweep: 1.2, over: true, wave: 1.3 });
    case 'longBack': return pair({ low: 2.2, vol: 0.13, sweep: 1.5, tucked: 1 });
    case 'braids': return ([-1, 1] as const).map((x) => ({ ...fall(x, { part: 0.02, low: 1.95, lowBack: 2, vol: 0.09, sweep: 1.34, over: true }), ropes: 15 }));
    case 'afro': return [cap(man ? 0.2 : 0.3 + 0.12 * a.draw(20))];
    case 'scarf': return [];
  }

  /** What is left around a bald top: over the ears and behind. */
  function wreath(): Sheet[] {
    const line = hairlineOf(a, 0), high = 0.42 - 0.3 * smoothstep(0.55, 1, a.bald), thick = 0.05 - 0.02 * old;
    return ([-1, 1] as const).map((x): Sheet => ({
      rough: 1, detail: 0.8, root: 0.12, grey: 0.15,
      at: (u, t) => {
        const around = mid(1.12, PI, u) + 0.1 * t * (1 - u);
        const low = rise(line(around));
        return shell(dir(x * around, mid(Math.max(low + 0.1, high + 0.25 * u - 0.12 * smoothstep(0.2, 0, u)), low, t)), 0.008 + thick * Math.sin(PI * Math.min(1, 0.1 + 0.8 * t)));
      },
    }));
  }
  function pair(q: Omit<Parameters<typeof fall>[1], 'part'>): Sheet[] {
    const part = a.draw(20) < 0.45 ? 0.03 : P * 0.75;
    return [fall(-1, { ...q, part }), fall(1, { ...q, part })];
  }
  function napes(): Sheet[] {
    return ([-1, 1] as const).map((x): Sheet => ({ rough: 0.4, detail: 0.6, at: (u, t) => shell(dir(x * mid(1.5, PI, u), mid(0.3, edge(mid(1.5, PI, u)), t)), 0.012 + 0.03 * (1 - t)) }));
  }
  function bangs(worn: boolean): Sheet[] {
    return worn ? [forward({ vol: 0.12, fringe: 0.42, wide: 0.95, rough: 0.9, aside: 0.12 * s })] : [];
  }
}
