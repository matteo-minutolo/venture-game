/**
 * Capitals drawn from a few measures instead of taken from a font file: the game ships no fonts, and a
 * font of the machine would make the same logo different on every computer. Each face is a set of measures;
 * each letter is built out of stems, bars, slanted strokes and rounded corners.
 */
import type { FaceId } from './types';

/** Height of a capital. */
export const CAP = 100;

export interface Face {
  /** Thickness of vertical strokes and of horizontal ones. */
  stem: number;
  bar: number;
  /** Multiplies the width of the letters. */
  width: number;
  /** Largest radius of a rounded corner; a round letter is a circle where it is not limited. */
  radius: number;
  /** Corners are cut straight instead of rounded. */
  cut: boolean;
  /** How far serifs stick out, and how thick they are. Zero for none. */
  serif: number;
  serifHeight: number;
  /** How far up the stem a serif melts into it. Zero, or absent, for square serifs. */
  bracket?: number;
  /** Space between letters. */
  space: number;
  /** Degrees by which letters lean forward. */
  lean: number;
  /** Drawn all around by a line this thick, which rounds every corner. */
  swell: number;
}

export const PLAIN: Face = {
  stem: 20, bar: 18, width: 1, radius: Infinity, cut: false, serif: 0, serifHeight: 0, space: 13, lean: 0, swell: 0,
};

const FACES: Record<FaceId, Face> = {
  linear: PLAIN,
  heavy: { ...PLAIN, stem: 28, bar: 23, width: 1.1, space: 7 },
  rounded: { ...PLAIN, stem: 12, bar: 12, swell: 11, width: 0.9, space: 15 },
  condensed: { ...PLAIN, stem: 18, bar: 15, width: 0.66, radius: 26, space: 10 },
  slanted: { ...PLAIN, stem: 24, bar: 19, radius: 30, width: 0.98, lean: 13, space: 8 },
  technical: { ...PLAIN, stem: 16, bar: 16, radius: 24, cut: true, width: 0.9, space: 13 },
  fine: { ...PLAIN, stem: 11, bar: 10, width: 1.02, space: 19 },
  serif: { ...PLAIN, stem: 20, bar: 8, serif: 8, serifHeight: 6, space: 17, width: 1.02 },
  slab: { ...PLAIN, stem: 18, bar: 14, serif: 9, serifHeight: 13, space: 15, width: 0.98 },
};

type Point = [number, number];
/** A closed outline: straight between points, or curved through two controls. */
type Step = { to: Point; by?: [Point, Point] };

const KAPPA = 0.5523;
const fmt = ([x, y]: Point) => `${Math.round(x * 10) / 10} ${Math.round(y * 10) / 10}`;

function area(points: Point[]): number {
  return points.reduce((sum, [x, y], i) => {
    const [u, v] = points[(i + 1) % points.length]!;
    return sum + x * v - u * y;
  }, 0);
}

/** All outlines run the same way round, so that where two overlap the letter stays full. */
function outline(steps: Step[]): string {
  const points = steps.map((s) => s.to);
  let run = steps;
  if (area(points) < 0) {
    run = steps.map((_, i) => {
      const to = points[(steps.length - i) % steps.length]!;
      const by = steps[(steps.length - i + 1) % steps.length]!.by;
      return by === undefined ? { to } : { to, by: [by[1], by[0]] };
    });
  }
  const parts = run.map(({ to, by }, i) => {
    if (i === 0) return '';
    return by === undefined ? `L${fmt(to)}` : `C${fmt(by[0])} ${fmt(by[1])} ${fmt(to)}`;
  });
  const last = run[0]!.by;
  return `M${fmt(run[0]!.to)}${parts.join('')}${last === undefined ? '' : `C${fmt(last[0])} ${fmt(last[1])} ${fmt(run[0]!.to)}`}Z`;
}

const polygon = (...points: Point[]) => outline(points.map((to) => ({ to })));

/** A corner of a round letter: centre of the bowl, half its size, and which way it lies. */
interface Quarter {
  cx: number;
  cy: number;
  a: number;
  b: number;
  sx: 1 | -1;
  sy: 1 | -1;
  /** Thickness at its horizontal end, where not that of every bar. */
  bar?: number;
  /** Only the part from the horizontal end to here, from 0 to 1. */
  part?: number;
}

/** Pen for the letters of one face. */
class Pen {
  readonly paths: string[] = [];
  constructor(readonly face: Face) {}

  block(x: number, y: number, w: number, h: number): void {
    this.paths.push(polygon([x, y], [x + w, y], [x + w, y + h], [x, y + h]));
  }

  /** An upright stroke; serifs at its head and foot, on the sides asked for. */
  stem(x: number, top = 0, foot = CAP, serifs: { head?: string; foot?: string } = { head: 'lr', foot: 'lr' }, thick = this.face.stem): void {
    const { serif, serifHeight } = this.face;
    this.block(x, top, thick, foot - top);
    for (const [sides, y] of [[serifs.head, top], [serifs.foot, foot - serifHeight]] as const) {
      if (serif === 0 || sides === undefined) continue;
      const left = sides.includes('l') ? serif : 0;
      this.block(x - left, y, thick + left + (sides.includes('r') ? serif : 0), serifHeight);
      if (sides.includes('l')) this.bracket(x, y, -1);
      if (sides.includes('r')) this.bracket(x + thick, y, 1);
    }
  }

  /** The hollow curve between a stem and its serif, on the side `way` of the edge `x`. */
  private bracket(x: number, y: number, way: 1 | -1): void {
    const { serif, serifHeight, bracket = 0 } = this.face;
    if (bracket === 0) return;
    const [from, up] = y === 0 ? [serifHeight, 1] : [CAP - serifHeight, -1];
    const tip = x + way * serif * 0.9;
    this.paths.push(outline([
      { to: [x - way * 2, from] }, { to: [tip, from] },
      { to: [x, from + up * bracket], by: [[x + way * serif * 0.3, from + up * 0.5], [x, from + up * bracket * 0.4]] },
      { to: [x - way * 2, from + up * bracket] },
    ]));
  }

  /** A slanted stroke from the point `x0` at `y0` to `x1` at `y1`, both its left edges; ends are cut level. */
  slant(x0: number, y0: number, x1: number, y1: number, wide: number): void {
    this.paths.push(polygon([x0, y0], [x0 + wide, y0], [x1 + wide, y1], [x1, y1]));
  }

  /** The level width of a stroke of this thickness that moves by `dx` over `dy`. */
  level(thick: number, dx: number, dy = CAP): number {
    return thick * Math.hypot(1, dx / dy);
  }

  foot(x: number, wide: number, y: 'head' | 'foot'): void {
    const { serif, serifHeight } = this.face;
    if (serif > 0) this.block(x - serif, y === 'head' ? 0 : CAP - serifHeight, wide + 2 * serif, serifHeight);
  }

  quarter({ cx, cy, a, b, sx, sy, bar = this.face.bar, part = 1 }: Quarter): void {
    const { stem, radius, cut } = this.face;
    const edge = (w: number, h: number, rx: number, ry: number): Step[] => {
      const at = (x: number, y: number): Point => [cx + sx * x, cy + sy * y];
      const [p0, p3] = [at(w - rx, h), at(w, h - ry)];
      const curve: [Point, Point] = [at(w - rx * (1 - KAPPA), h), at(w, h - ry * (1 - KAPPA))];
      const start: Step = { to: at(0, h) };
      if (part === 1) return [start, { to: p0 }, cut ? { to: p3 } : { to: p3, by: curve }, { to: at(w, 0) }];
      const mid = (p: Point, q: Point): Point => [p[0] + (q[0] - p[0]) * part, p[1] + (q[1] - p[1]) * part];
      if (cut) return [start, { to: p0 }, { to: mid(p0, p3) }];
      const [p01, p12, p23] = [mid(p0, curve[0]), mid(curve[0], curve[1]), mid(curve[1], p3)];
      const [p012, p123] = [mid(p01, p12), mid(p12, p23)];
      return [start, { to: p0 }, { to: mid(p012, p123), by: [p01, p012] }];
    };
    // Cut deeper than this, a small bowl becomes a rhombus.
    const cutBy = Math.min(a * 0.6, b * 0.55, radius);
    const [rx, ry] = cut ? [cutBy, cutBy] : [Math.min(a, radius), Math.min(b, radius)];
    const inner = cut
      // A cut corner stays as thick as the rest.
      ? [Math.max(rx - stem * 0.45, 2), Math.max(ry - bar * 0.45, 2)] as const
      : [Math.max(rx - stem, 2), Math.max(ry - bar, 2)] as const;
    const out = edge(a, b, rx, ry);
    const back = edge(a - stem, b - bar, Math.min(inner[0], a - stem), Math.min(inner[1], b - bar)).reverse();
    // Reversing a run of steps moves each curve to the step before it.
    const reversed = back.map((step, i): Step => {
      const by = back[i - 1]?.by;
      return by === undefined ? { to: step.to } : { to: step.to, by: [by[1], by[0]] };
    });
    this.paths.push(outline([...out, ...reversed]));
  }

  /** Two quarters making the right or the left half of a round letter between two heights. */
  half(cx: number, top: number, foot: number, a: number, sx: 1 | -1): void {
    const [cy, b] = [(top + foot) / 2, (foot - top) / 2];
    this.quarter({ cx, cy, a, b, sx, sy: -1 });
    this.quarter({ cx, cy, a, b, sx, sy: 1 });
  }

  /** A short tick at the end of an arm, only for faces with serifs. */
  tick(x: number, y: number, length: number, down: boolean): void {
    if (this.face.serif > 0) this.block(x, down ? y : y - length, this.face.serifHeight, length);
  }
}

/** What a side of a letter looks like, for spacing: upright, round, slanted, or open. */
type Side = 's' | 'r' | 'd' | 'o';
const SIDE_SPACE: Record<Side, number> = { s: 0.62, r: 0.38, d: 0.12, o: 0.2 };

interface Glyph {
  /** Width before that of the face is applied. */
  width: number;
  sides: [Side, Side];
  draw(pen: Pen, w: number): void;
}

const glyph = (width: number, sides: string, draw: Glyph['draw']): Glyph => ({
  width, sides: [sides[0] as Side, sides[1] as Side], draw,
});

const TICK = 20;

/** Bars that arms of E, F, L, T and Z end with. */
function arm(p: Pen, x: number, y: number, to: number, tick: 'up' | 'down' | null): void {
  p.block(x, y, to - x, p.face.bar);
  if (tick !== null) p.tick(to - p.face.serifHeight, tick === 'down' ? y : y + p.face.bar, TICK, tick === 'down');
}

/** S, and the figures that share its bends. */
function bend(p: Pen, w: number, waist: number): { cx: number; bar: number; upper: [number, number]; lower: [number, number] } {
  // Where strokes are thin the back of the letter must not be, or it breaks in the middle.
  const bar = Math.max(p.face.bar, p.face.stem * 0.8);
  return { cx: w / 2, bar, upper: [0, waist + bar / 2], lower: [waist - bar / 2, CAP] };
}

function vee(p: Pen, x: number, w: number, thickFirst: boolean, down: boolean): void {
  const { stem, bar } = p.face;
  const [first, second] = thickFirst ? [stem, Math.max(bar, stem * 0.42)] : [Math.max(bar, stem * 0.42), stem];
  const lean = w / 2 - stem / 2;
  const [a, b] = [p.level(first, lean), p.level(second, lean)];
  const tip = Math.max(a, b);
  const [far, near] = down ? [0, CAP] : [CAP, 0];
  const mid = x + (w - tip) / 2;
  p.slant(x, far, mid, near, a);
  p.slant(x + w - b, far, mid + tip - b, near, b);
  p.foot(x, a, down ? 'head' : 'foot');
  p.foot(x + w - b, b, down ? 'head' : 'foot');
}

const GLYPHS: Record<string, Glyph> = {
  A: glyph(92, 'dd', (p, w) => {
    vee(p, 0, w, false, false);
    p.block(w * 0.24, 62, w * 0.52, p.face.bar);
  }),
  B: glyph(72, 'sr', (p, w) => {
    const { stem, bar } = p.face;
    p.stem(0, 0, CAP, { head: 'l', foot: 'l' });
    const waist = 48;
    const [a1, a2] = [Math.min((waist + bar / 2) / 2, w * 0.5), Math.min((CAP - waist + bar / 2) / 2, w * 0.52)];
    const [c1, c2] = [w * 0.95 - a1, w - a2];
    p.block(stem / 2, 0, c1 - stem / 2, bar);
    p.block(stem / 2, waist - bar / 2, Math.max(c1, c2) - stem / 2, bar);
    p.block(stem / 2, CAP - bar, c2 - stem / 2, bar);
    p.half(c1, 0, waist + bar / 2, a1, 1);
    p.half(c2, waist - bar / 2, CAP, a2, 1);
  }),
  C: glyph(90, 'ro', (p, w) => {
    const a = w * 0.52;
    p.half(a, 0, CAP, a, -1);
    for (const sy of [1, -1] as const) p.quarter({ cx: a, cy: 50, a: w - a, b: 50, sx: 1, sy, part: 0.78 });
  }),
  D: glyph(86, 'sr', (p, w) => {
    const { stem, bar } = p.face;
    p.stem(0, 0, CAP, { head: 'l', foot: 'l' });
    const a = Math.min(50, w * 0.62);
    p.block(stem / 2, 0, w - a - stem / 2, bar);
    p.block(stem / 2, CAP - bar, w - a - stem / 2, bar);
    p.half(w - a, 0, CAP, a, 1);
  }),
  E: glyph(64, 'so', (p, w) => {
    p.stem(0, 0, CAP, { head: 'l', foot: 'l' });
    arm(p, 0, 0, w, 'down');
    arm(p, 0, 49 - p.face.bar / 2, w * 0.86, null);
    arm(p, 0, CAP - p.face.bar, w, 'up');
  }),
  F: glyph(60, 'so', (p, w) => {
    p.stem(0, 0, CAP, { head: 'l', foot: 'lr' });
    arm(p, 0, 0, w, 'down');
    arm(p, 0, 52 - p.face.bar / 2, w * 0.86, null);
  }),
  G: glyph(94, 'rs', (p, w) => {
    const { stem, bar } = p.face;
    const a = w * 0.5;
    p.half(a, 0, CAP, a, -1);
    p.quarter({ cx: a, cy: 50, a: w - a, b: 50, sx: 1, sy: -1, part: 0.78 });
    p.quarter({ cx: a, cy: 50, a: w - a, b: 50, sx: 1, sy: 1 });
    p.block(w - stem, 48, stem, 12);
    p.block(w * 0.54, 48, w * 0.46, Math.max(bar, 8));
  }),
  H: glyph(82, 'ss', (p, w) => {
    p.stem(0);
    p.stem(w - p.face.stem);
    p.block(p.face.stem / 2, 50 - p.face.bar / 2, w - p.face.stem, p.face.bar);
  }),
  I: glyph(0, 'ss', (p) => p.stem(0)),
  J: glyph(60, 'os', (p, w) => {
    const a = w / 2;
    p.stem(w - p.face.stem, 0, CAP - a + 1, { head: 'lr' });
    p.quarter({ cx: a, cy: CAP - a, a, b: a, sx: 1, sy: 1 });
    p.quarter({ cx: a, cy: CAP - a, a, b: a, sx: -1, sy: 1, part: 0.85 });
  }),
  K: glyph(80, 'sd', (p, w) => {
    const { stem, bar } = p.face;
    p.stem(0);
    const thin = Math.max(bar, stem * 0.42);
    const up = p.level(thin, w * 0.75, 62);
    p.slant(w - up - w * 0.03, 0, stem * 0.75, 64, up);
    // The leg starts on the arm, both edges of the one from the edges of the other, so that no corner sticks out.
    const top = w - up - w * 0.03;
    const armAt = (y: number) => top + ((stem * 0.75 - top) * y) / 64;
    const down = p.level(stem, w * 0.45, 62);
    const from = 52;
    const run = (w - down - armAt(from)) / (CAP - from);
    const meet = (armAt(0) + up - w + CAP * run) / (run + (top - stem * 0.75) / 64);
    p.paths.push(polygon([armAt(meet) + up, meet], [w, CAP], [w - down, CAP], [armAt(from), from]));
    p.foot(w - up - w * 0.03, up, 'head');
    p.foot(w - down, down, 'foot');
  }),
  L: glyph(60, 'so', (p, w) => {
    p.stem(0, 0, CAP, { head: 'lr', foot: 'l' });
    arm(p, 0, CAP - p.face.bar, w, 'up');
  }),
  M: glyph(102, 'ss', (p, w) => {
    const { stem, bar, serif } = p.face;
    const thin = serif > 0 ? Math.max(bar, stem * 0.42) : stem;
    p.stem(0, 0, CAP, { foot: 'lr', head: 'l' }, thin);
    p.stem(w - stem, 0, CAP, { foot: 'lr', head: 'r' });
    const half = w / 2;
    const foot = 76;
    const a = p.level(stem, half * 0.75, foot);
    const b = p.level(thin, half * 0.75, foot);
    p.slant(0, 0, half - a / 2, foot, a);
    p.slant(w - b, 0, half + a / 2 - b, foot, b);
  }),
  N: glyph(86, 'ss', (p, w) => {
    const { stem, bar, serif } = p.face;
    const thin = serif > 0 ? Math.max(bar, stem * 0.42) : stem;
    p.stem(0, 0, CAP, { foot: 'lr', head: 'l' }, thin);
    p.stem(w - thin, 0, CAP, { head: 'lr' }, thin);
    const a = p.level(stem, (w - stem) * 0.8);
    p.slant(0, 0, w - a, CAP, a);
  }),
  O: glyph(100, 'rr', (p, w) => {
    p.half(w / 2, 0, CAP, w / 2, -1);
    p.half(w / 2, 0, CAP, w / 2, 1);
  }),
  P: glyph(70, 'so', (p, w) => {
    const { stem, bar } = p.face;
    p.stem(0, 0, CAP, { head: 'l', foot: 'lr' });
    const foot = 60;
    const a = Math.min(foot / 2, w * 0.55);
    p.block(stem / 2, 0, w - a - stem / 2, bar);
    p.block(stem / 2, foot - bar, w - a - stem / 2, bar);
    p.half(w - a, 0, foot, a, 1);
  }),
  Q: glyph(100, 'rr', (p, w) => {
    GLYPHS.O!.draw(p, w);
    const wide = p.level(p.face.stem, 26, 36);
    p.slant(w * 0.53, 66, w - wide * 0.86, 102, wide);
  }),
  R: glyph(76, 'sd', (p, w) => {
    const { stem, bar } = p.face;
    p.stem(0, 0, CAP, { head: 'l', foot: 'lr' });
    const foot = 58;
    const bowl = w * 0.94;
    const a = Math.min(foot / 2, bowl * 0.55);
    p.block(stem / 2, 0, bowl - a - stem / 2, bar);
    p.block(stem / 2, foot - bar, bowl - a - stem / 2, bar);
    p.half(bowl - a, 0, foot, a, 1);
    const wide = p.level(stem, w * 0.3, 48);
    p.slant(w * 0.36, foot - bar, w - wide, CAP, wide);
    if (p.face.serif > 0) p.block(w - wide * 0.7, CAP - p.face.serifHeight, wide * 0.7 + p.face.serif * 0.7, p.face.serifHeight);
  }),
  S: glyph(74, 'rr', (p, w) => {
    const { cx, bar, upper, lower } = bend(p, w, 48);
    const [cu, bu] = [(upper[0] + upper[1]) / 2, (upper[1] - upper[0]) / 2];
    const [cl, bl] = [(lower[0] + lower[1]) / 2, (lower[1] - lower[0]) / 2];
    const a = w / 2;
    p.quarter({ cx, cy: cu, a: a * 0.95, b: bu, sx: 1, sy: -1, part: 0.86 });
    p.quarter({ cx, cy: cu, a: a * 0.95, b: bu, sx: -1, sy: -1 });
    p.quarter({ cx, cy: cu, a: a * 0.95, b: bu, sx: -1, sy: 1, bar });
    p.quarter({ cx, cy: cl, a, b: bl, sx: 1, sy: -1, bar });
    p.quarter({ cx, cy: cl, a, b: bl, sx: 1, sy: 1 });
    p.quarter({ cx, cy: cl, a, b: bl, sx: -1, sy: 1, part: 0.86 });
  }),
  T: glyph(78, 'oo', (p, w) => {
    p.stem((w - p.face.stem) / 2, 0, CAP, { foot: 'lr' });
    p.block(0, 0, w, p.face.bar);
    p.tick(0, 0, TICK, true);
    p.tick(w - p.face.serifHeight, 0, TICK, true);
  }),
  U: glyph(82, 'ss', (p, w) => {
    const a = w / 2;
    const b = Math.min(50, a * 1.05);
    p.stem(0, 0, CAP - b + 1, { head: 'lr' });
    p.stem(w - p.face.stem, 0, CAP - b + 1, { head: 'lr' });
    p.quarter({ cx: a, cy: CAP - b, a, b, sx: -1, sy: 1 });
    p.quarter({ cx: a, cy: CAP - b, a, b, sx: 1, sy: 1 });
  }),
  V: glyph(90, 'dd', (p, w) => vee(p, 0, w, true, true)),
  W: glyph(134, 'dd', (p, w) => {
    const each = w * 0.5 + p.face.stem * 0.55;
    vee(p, 0, each, true, true);
    vee(p, w - each, each, true, true);
  }),
  X: glyph(84, 'dd', (p, w) => {
    const thin = Math.max(p.face.bar, p.face.stem * 0.42);
    const [a, b] = [p.level(p.face.stem, w * 0.7), p.level(thin, w * 0.7)];
    p.slant(0, 0, w - a, CAP, a);
    p.slant(w - b - w * 0.03, 0, w * 0.0, CAP, b);
    p.foot(0, a, 'head');
    p.foot(w - a, a, 'foot');
    p.foot(w - b - w * 0.03, b, 'head');
    p.foot(0, b, 'foot');
  }),
  Y: glyph(84, 'dd', (p, w) => {
    const { stem, bar } = p.face;
    const thin = Math.max(bar, stem * 0.42);
    const mid = (w - stem) / 2;
    const [a, b] = [p.level(stem, mid, 58), p.level(thin, mid, 58)];
    p.slant(0, 0, w / 2 - a / 2, 58, a);
    p.slant(w - b, 0, w / 2 + a / 2 - b, 58, b);
    p.stem(mid, 50, CAP, { foot: 'lr' });
    p.foot(0, a, 'head');
    p.foot(w - b, b, 'head');
  }),
  Z: glyph(76, 'oo', (p, w) => {
    arm(p, 0, 0, w, null);
    arm(p, 0, CAP - p.face.bar, w, 'up');
    p.tick(0, 0, TICK, true);
    const wide = p.level(p.face.stem, w * 0.75);
    p.slant(w - wide, 0, 0, CAP, wide);
  }),
  0: glyph(76, 'rr', (p, w) => {
    p.half(w / 2, 0, CAP, w / 2, -1);
    p.half(w / 2, 0, CAP, w / 2, 1);
  }),
  1: glyph(40, 'os', (p, w) => {
    const { stem, bar } = p.face;
    p.stem(w - stem, 0, CAP, { foot: 'lr' });
    p.paths.push(polygon([w - stem / 2, 0], [w - stem / 2, bar * 1.35], [0, 22 + bar * 1.2], [0, 22]));
  }),
  2: glyph(70, 'ro', (p, w) => {
    const { stem, bar } = p.face;
    const [a, b] = [w / 2, 31];
    p.quarter({ cx: a, cy: b, a: a * 0.97, b, sx: -1, sy: -1, part: 0.9 });
    p.quarter({ cx: a, cy: b, a, b, sx: 1, sy: -1 });
    p.block(0, CAP - bar, w, bar);
    const wide = p.level(stem, w * 0.6, 70);
    p.paths.push(polygon([w - stem, 30], [w, 30], [w - stem * 0.1, 45], [wide, CAP], [0, CAP], [0, CAP - bar], [w - stem * 1.25, 43]));
    p.tick(w - p.face.serifHeight, CAP, TICK, false);
  }),
  3: glyph(70, 'or', (p, w) => {
    const { bar } = p.face;
    const cx = w * 0.48;
    p.quarter({ cx, cy: 24 + bar / 4, a: cx * 0.95, b: 24 + bar / 4, sx: -1, sy: -1, part: 0.86 });
    p.half(cx, 0, 48 + bar / 2, w * 0.95 - cx, 1);
    p.half(cx, 48 - bar / 2, CAP, w - cx, 1);
    p.quarter({ cx, cy: 74 - bar / 4, a: cx, b: 26 + bar / 4, sx: -1, sy: 1, part: 0.86 });
    p.block(w * 0.3, 48 - bar / 2, w * 0.2, bar);
  }),
  4: glyph(80, 'do', (p, w) => {
    const { stem, bar } = p.face;
    const right = w * 0.84;
    p.stem(right - stem, 0, CAP, { foot: 'lr' });
    p.block(0, 80 - bar, w, bar);
    const wide = p.level(Math.max(bar, stem * 0.5), w * 0.55, 74);
    p.slant(right - wide, 0, 0, 80 - bar + 1, wide);
  }),
  5: glyph(70, 'rr', (p, w) => {
    const { stem, bar } = p.face;
    const cx = w * 0.48;
    p.block(w * 0.08, 0, w * 0.84, bar);
    p.block(w * 0.08, 0, Math.max(stem * 0.85, bar), 40 + bar);
    p.block(w * 0.08, 38, cx - w * 0.08, bar);
    p.half(cx, 38, CAP, w - cx, 1);
    p.quarter({ cx, cy: 70, a: cx, b: 30, sx: -1, sy: 1, part: 0.86 });
  }),
  6: glyph(74, 'rr', (p, w) => {
    const a = w / 2;
    p.quarter({ cx: a, cy: 50, a, b: 50, sx: -1, sy: -1 });
    p.quarter({ cx: a, cy: 50, a: a * 0.95, b: 50, sx: 1, sy: -1, part: 0.62 });
    p.block(0, 49, p.face.stem, 22);
    p.half(a, 38, CAP, a, -1);
    p.half(a, 38, CAP, a, 1);
  }),
  7: glyph(70, 'od', (p, w) => {
    p.block(0, 0, w, p.face.bar);
    p.tick(0, 0, TICK, true);
    const wide = p.level(p.face.stem, w * 0.6);
    p.slant(w - wide, 0, w * 0.14, CAP, wide);
  }),
  8: glyph(74, 'rr', (p, w) => {
    const { bar } = p.face;
    for (const sx of [1, -1] as const) {
      p.half(w / 2, 0, 47 + bar / 2, w * 0.465, sx);
      p.half(w / 2, 47 - bar / 2, CAP, w / 2, sx);
    }
  }),
  9: glyph(74, 'rr', (p, w) => {
    const a = w / 2;
    p.quarter({ cx: a, cy: 50, a, b: 50, sx: 1, sy: 1 });
    p.quarter({ cx: a, cy: 50, a: a * 0.95, b: 50, sx: -1, sy: 1, part: 0.62 });
    p.block(w - p.face.stem, 29, p.face.stem, 22);
    p.half(a, 0, 62, a, -1);
    p.half(a, 0, 62, a, 1);
  }),
  '&': glyph(78, 'rd', (p, w) => {
    const { stem, bar } = p.face;
    const cx = w * 0.52;
    p.quarter({ cx, cy: 24 + bar / 4, a: w * 0.36, b: 24 + bar / 4, sx: 1, sy: -1, part: 0.86 });
    p.half(cx, 0, 48 + bar / 2, w * 0.45, -1);
    p.half(cx, 48 - bar / 2, CAP, cx, -1);
    p.quarter({ cx, cy: 74 - bar / 4, a: w * 0.36, b: 26 + bar / 4, sx: 1, sy: 1 });
    p.block(cx, 48 - bar / 2, w - cx, bar);
    p.block(cx + w * 0.36 - stem, 48 - bar / 2, stem, 28 + bar / 2);
  }),
  '-': glyph(44, 'oo', (p, w) => p.block(0, 54 - p.face.bar / 2, w, p.face.bar)),
  '.': glyph(0, 'oo', (p) => p.block(0, CAP - p.face.stem, p.face.stem, p.face.stem)),
  '’': glyph(0, 'oo', (p) => p.slant(p.face.stem * 0.3, 0, 0, 34, p.face.stem * 0.8)),
  ' ': glyph(26, 'oo', () => {}),
};

/** Pairs that spacing by sides alone leaves too far apart, in hundredths of the height. */
const KERNING: Record<string, number> = {
  AV: 13, VA: 13, AT: 13, TA: 13, AY: 14, YA: 14, AW: 9, WA: 9, LT: 12, LV: 14, LY: 14, PA: 12, FA: 11, TO: 3, OT: 3, 'L’': 12,
};

export const LETTERS = Object.keys(GLYPHS).join('');

export interface Lettering {
  d: string;
  width: number;
  /** Also drawn around with a line this thick, in the same colour. */
  swell: number;
}

const made = new Map<string, Lettering>();
/** Enough for every company of a world several times over; beyond it, it starts again. */
const MADE_MAX = 4000;

/** One letter of a text, from its own left edge, and where it starts and how wide it is. */
export interface PlacedLetter {
  letter: string;
  d: string;
  x: number;
  width: number;
}

/** The letters of a text one by one, for a baseline that bends or a letter that becomes a picture. */
export function placeLetters(text: string, face: Face): { letters: PlacedLetter[]; width: number } {
  const letters: PlacedLetter[] = [];
  const { width } = draw(text, face, letters);
  return { letters, width };
}

function draw(text: string, face: Face, letters?: PlacedLetter[]): Lettering {
  const swell = face.swell;
  // The line around it grows a letter by half its thickness on each side.
  const [scale, inset] = [(CAP - swell) / CAP, swell / 2];
  const lean = Math.tan((face.lean * Math.PI) / 180);
  let d = '';
  let x = 0;
  let before: string | null = null;
  for (const letter of text) {
    const g = GLYPHS[letter];
    if (g === undefined) continue;
    const width = Math.max(g.width * face.width, face.stem);
    if (before === null) {
      if (face.serif > 0 && g.sides[0] === 's') x += face.serif;
    } else {
      const last = GLYPHS[before]!;
      const serifs = face.serif * ((last.sides[1] === 's' ? 0.75 : 0.2) + (g.sides[0] === 's' ? 0.75 : 0.2));
      x += swell * 0.8 + face.space * (SIDE_SPACE[last.sides[1]] + SIDE_SPACE[g.sides[0]]) + serifs - (KERNING[before + letter] ?? 0) * face.width;
    }
    const pen = new Pen(face);
    g.draw(pen, width);
    const [x0, k] = [x, scale];
    const at = (left: number) => pen.paths.join('').replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, a: string, b: string) => {
      const y = Number(b);
      return fmt([inset + (left + Number(a)) * k + (CAP - y) * lean, inset + y * k]);
    });
    d += at(x0);
    letters?.push({ letter, d: at(0), x: x0 * k, width: width * k + swell });
    x += width;
    before = letter;
  }
  if (before === null) return { d: '', width: 0, swell: 0 };
  if (face.serif > 0 && GLYPHS[before]!.sides[1] === 's') x += face.serif;
  return { d, width: x * scale + swell + CAP * lean, swell };
}

/** The elegant faces, whose names are set in another way from the others. */
export const isElegant = (face: FaceId) => FACES[face].serif > 0 || face === 'fine';

/** The outline of a text, 100 high. Letters there is no drawing for are left out. */
export function typeset(text: string, face: FaceId): Lettering {
  const key = `${face}/${text}`;
  let lettering = made.get(key);
  if (lettering === undefined) {
    if (made.size >= MADE_MAX) made.clear();
    lettering = draw(text, FACES[face]);
    made.set(key, lettering);
  }
  return lettering;
}
