/** Where eyes, brows, lips and ears are on a turned head, as outlines: every way of drawing starts from these. */
import type { Anatomy } from './anatomy';
import type { Head, Point } from './head';

const along = <T>(n: number, f: (t: number) => T): T[] => Array.from({ length: n + 1 }, (_, i) => f(i / n));
/** From heads' units to those of the drawing. */
export const SCALE = 27;
export const ORIGIN: Point = [57, 64];
export const place = ([x, y]: Point): Point => [ORIGIN[0] + SCALE * x, ORIGIN[1] + SCALE * y];

export interface Eye {
  /** From the inner corner to the outer one. */
  upper: Point[]; lower: Point[]; crease: Point[]; bag: Point[];
  outline: Point[]; iris: Point; radius: number;
}
export function eyeOf(a: Anatomy, head: Head, side: 1 | -1): Eye {
  const z = head.depth(side * a.eyeX, 0) + 0.02;
  const { eyeW, eyeUp, eyeDown, slant, lid } = a;
  const spot = (u: number, y: number): Point => {
    const dx = (u - 0.5) * 2 * eyeW;
    const [sx, sy] = head.turn(side * (a.eyeX + dx), y - slant * (u - 0.5) * 2 + 0.006 * (1 - 2 * u), z - 1.1 * dx * dx - (u > 0.5 ? 0.5 * dx * dx : 0));
    return place([sx, sy]);
  };
  const arch = (u: number, peak: number) => Math.sin(Math.PI * u ** peak) ** 0.8;
  const upper = along(8, (u) => spot(u, -eyeUp * arch(u, 0.92) + lid * 0.018 * u));
  const lower = along(8, (u) => spot(u, eyeDown * arch(u, 1.2)));
  const gap = 0.036 + 0.02 * (1 - a.browRidge * 8) - 0.018 * lid;
  const crease = along(8, (u) => spot(-0.02 + 1.08 * u, -eyeUp * arch(Math.min(1, u), 0.95) * 1.02 - gap * Math.sin(Math.PI * (0.12 + 0.7 * u)) + lid * 0.05 * u * u));
  const bag = along(6, (u) => spot(0.02 + 0.86 * u, eyeDown + 0.03 + (0.045 + 0.02 * lid) * Math.sin(Math.PI * (0.1 + 0.8 * u))));
  // The head is turned, the eyes look at who is looking.
  const iris = spot(0.5 - side * 0.09, -0.012 + 0.004 * lid);
  return { upper, lower, crease, bag, outline: [...upper, ...lower.slice(1, -1).reverse()], iris, radius: 0.079 * SCALE };
}

/** The middle line of a brow, from the nose outwards. */
export function browOf(a: Anatomy, head: Head, side: 1 | -1): Point[] {
  return along(7, (u) => {
    const x = side * (a.eyeX - a.eyeW * 1.12 + u * a.eyeW * 2.42);
    return place(head.at(x, a.browY + 0.008 - a.browArch * Math.sin(Math.PI * Math.min(1, u * 0.86) ** 1.25) + (0.02 + 0.02 * a.old) * u * u - a.slant * u * 0.5
      - 0.006 * (1 - u) ** 2 - (side < 0 ? 0.028 * a.keen * Math.sin(Math.PI * (0.15 + 0.75 * u)) : 0), 0.012));
  });
}

export interface Mouth { upper: Point[]; lower: Point[]; between: Point[]; under: Point[] }
export function mouthOf(a: Anatomy, head: Head): Mouth {
  const { mouthW, mouthY, lipUp, lipDown } = a;
  const at = (u: number, y: number) => place(head.at(u * mouthW, mouthY + y - a.smile * u * u, 0.004));
  const lineY = (u: number) => 0.012 * Math.cos(u * Math.PI * 2.2) * (1 - u * u) - 0.004;
  const between = along(12, (t) => at(2 * t - 1, lineY(2 * t - 1)));
  const top = along(12, (t) => {
    const u = 2 * t - 1, s = Math.abs(u);
    return at(u, lineY(u) * s - lipUp * (1 - s ** 1.7) ** 0.9 * (1 - 0.2 * Math.exp(-((u / 0.13) ** 2))));
  });
  const bottom = along(12, (t) => {
    const u = 2 * t - 1, s = Math.abs(u);
    return at(u * 0.94, lipDown * (1 - s ** 2.2) ** 0.85 + 0.003);
  });
  return {
    upper: [...top, ...between.slice(1, -1).reverse()], lower: [...between, ...bottom.slice(1, -1).reverse()], between,
    under: along(6, (t) => at((2 * t - 1) * 0.55, lipDown + 0.035)),
  };
}

export function nostrilsOf(a: Anatomy, head: Head): Point[][] {
  return ([-1, 1] as const).map((side) => {
    const x = side * a.noseWide * 0.55, y = a.noseY + 0.052;
    return ([[-1, 0.1], [-0.3, -0.9], [0.8, -0.5], [1, 0.4], [0, 0.55]] as const).map(([dx, dy]) => {
      const [sx, sy] = head.turn(x + side * dx * 0.04, y + dy * 0.017, 0.93 + a.noseOut * 0.35);
      return place([sx, sy]);
    });
  });
}

/** The line of the wing of the nose, on the side that is seen best. */
export const wingOf = (a: Anatomy, head: Head, side: 1 | -1): Point[] => along(5, (u) => (
  place(head.at(side * (a.noseWide * 0.95 + 0.062 * Math.sin(Math.PI * (0.1 + 0.75 * u))), a.noseY - 0.06 + 0.115 * u, 0.0))
));

export interface Ear { outline: Point[]; inner: Point[]; fold: Point[] }
/** An ear: the near one, or what the cheek leaves to be seen of the other. */
export function earOf(a: Anatomy, head: Head, side: 1 | -1): Ear {
  const [cx] = head.turn(side * a.cheek * 0.985, 0, -0.16);
  const long = 0.29 + 0.03 * a.old + 0.015 * (a.draw(13) - 0.5), out = -side * (0.15 + 0.05 * a.draw(14)) * (side > 0 ? 0.6 : 1.15 - 0.45 * a.yaw);
  const at = (x: number, y: number) => place([cx - x * out, 0.1 + y * long]);
  return {
    outline: ([[-0.45, -0.62], [0.1, -0.98], [0.75, -0.92], [1.02, -0.5], [0.92, 0], [0.55, 0.45], [0.35, 0.86], [-0.1, 0.98], [-0.5, 0.72]] as const).map(([x, y]) => at(x, y)),
    inner: ([[-0.2, -0.45], [0.35, -0.68], [0.66, -0.35], [0.5, 0.02], [0.18, 0.4], [-0.3, 0.32]] as const).map(([x, y]) => at(x, y)),
    fold: ([[-0.1, -0.72], [0.45, -0.8], [0.82, -0.45], [0.7, 0.02], [0.35, 0.42]] as const).map(([x, y]) => at(x, y)),
  };
}

/** The outline of the head as it is seen. */
export function edgeOf({ y0, step, rows, left, right }: { y0: number; step: number; rows: number; left: Float32Array; right: Float32Array }): Point[] {
  const [one, other]: [Point[], Point[]] = [[], []];
  for (let r = 0; r < rows; r++) {
    if (left[r]! >= right[r]!) continue;
    one.push(place([left[r]!, y0 + r * step]));
    other.unshift(place([right[r]!, y0 + r * step]));
  }
  return [...one, ...other];
}
