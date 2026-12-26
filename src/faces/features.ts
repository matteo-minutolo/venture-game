/** Where eyes, brows, mouth, nostrils and ears are on the turned head, as outlines on the page. */
import type { Anatomy } from './anatomy';
import type { Point, View } from './light';
import { LID } from './solid';
import type { Field } from './solid';

/** From centimetres to the units of the drawing. */
export const UNIT = 2.75;
/** Where the middle of the head, between the eyes, is drawn. */
export const ORIGIN: Point = [57, 65];
export const place = ([x, y]: Point): Point => [ORIGIN[0] + UNIT * x, ORIGIN[1] + UNIT * y];
export const along = <T>(n: number, f: (t: number) => T): T[] => Array.from({ length: n + 1 }, (_, i) => f(i / n));

export interface Head {
  a: Anatomy; view: View; field: Field;
  /** A point in space, on the page. */
  put: (x: number, y: number, z: number) => Point;
  /** How far forward the skin is there, in front of the face. */
  skin: (x: number, y: number) => number;
  /** A point of the skin, on the page. */
  on: (x: number, y: number) => Point;
}
export function headOf(a: Anatomy, view: View, field: Field): Head {
  const put = (x: number, y: number, z: number) => {
    const [sx, sy] = view.turn(x, y, z);
    return place([sx, sy]);
  };
  const skin = (x: number, y: number) => {
    let z = 13;
    for (let k = 0; k < 30; k++) {
      const d = field(x, y, z);
      if (d < 0.02 || z < -2) break;
      z -= d * 0.95 + 0.005;
    }
    return z;
  };
  return { a, view, field, put, skin, on: (x, y) => put(x, y, skin(x, y)) };
}

export type Side = 1 | -1;
/** The edge of the lids: how high above the middle at `u`, from the inner corner (0) to the outer one (1). */
export const lidAt = (a: Anatomy, u: number, upper: boolean): number => {
  const tilt = a.slant * (0.35 - u);
  if (upper) return tilt - a.eyeUp * Math.sin(Math.PI * Math.min(1, Math.max(0, u)) ** 0.88) ** 0.72;
  return tilt + a.eyeDown * Math.sin(Math.PI * Math.min(1, Math.max(0, u)) ** 1.12) ** 0.85;
};
export interface Eye {
  upper: Point[]; lower: Point[]; crease: Point[]; bag: Point[]; outline: Point[]; iris: Point; radius: number;
  /** A point near the eye: across from the inner corner, and up or down in centimetres. */
  spot: (u: number, y: number, out?: number) => Point;
}
export function eyeOf({ a, view, put }: Head, side: Side): Eye {
  const { eyeX, eyeZ } = a.form;
  const spot = (u: number, y: number, out = 0): Point => {
    const dx = (2 * u - 1) * a.eyeW;
    return put(side * (eyeX + dx), 0.05 + y, eyeZ + Math.sqrt(Math.max(0.3, LID * LID - dx * dx * 0.9 - y * y)) + out);
  };
  const upper = along(10, (u) => spot(u, lidAt(a, u, true)));
  const lower = along(10, (u) => spot(u, lidAt(a, u, false)));
  // With the years the skin above comes down on the lid, first at its outer side.
  const crease = along(8, (t) => {
    const u = 0.02 + 1.06 * t, up = a.lidShown * (0.5 + 0.5 * Math.sin(Math.PI * (0.05 + 0.85 * t)));
    return spot(u, lidAt(a, u, true) - up * (1 - a.hood * (0.35 + 0.6 * t)) - 0.04 + 0.12 * a.hood * t * t);
  });
  const bag = along(6, (t) => spot(0.02 + 0.9 * t, lidAt(a, 0.02 + 0.9 * t, false) + 0.28 + (0.35 + 0.12 * a.old) * Math.sin(Math.PI * (0.12 + 0.76 * t))));
  // The head is turned, the eyes look at who is looking.
  const [dx, dy] = view.back(0, 0, 1);
  const iris = put(side * eyeX + 1.05 * dx, 0.05 + 1.05 * dy - 0.07, eyeZ + LID * 0.98);
  return { upper, lower, crease, bag, outline: [...upper, ...lower.slice(1, -1).reverse()], iris, radius: 0.66 * UNIT, spot };
}

/** The middle line of a brow, from the nose outwards. */
export function browOf({ a, on }: Head, side: Side): Point[] {
  const { eyeX } = a.form;
  return along(7, (u) => on(side * (eyeX - 1.95 + 0.35 * (a.child ?? 0) + u * (4.0 - 0.95 * (a.child ?? 0))), a.browY + 0.12 - (a.browArch + 0.16) * Math.sin(Math.PI * Math.min(1, u * 0.8) ** 1.35) + (0.25 + 0.3 * a.old) * u * u - a.slant * u * 0.7
    + 0.14 * a.keen * (1 - u) ** 2 - (side < 0 ? 0.12 * a.keen * Math.sin(Math.PI * (0.15 + 0.75 * u)) : 0)));
}

/** Where the lips meet, at `u` from -1 to 1. */
export const mouthAt = (a: Anatomy, u: number): number => {
  const { mouthY, smile, wry } = a.form;
  return mouthY - smile * Math.min(1.5, u * u) - wry * smile * u * Math.min(1, Math.abs(u)) + 0.06 * Math.cos(u * 6.6) * (1 - u * u);
};
/** How far the lips are from where they would meet, above and below: a smile with open lips. */
export const partedAt = (a: Anatomy, u: number): [up: number, down: number] => {
  const by = a.form.gap * Math.max(0, 1 - Math.abs(u) ** 2.4);
  return [0.4 * by, 0.6 * by];
};
/** The outer edges of the lips, as heights above and below where they meet. */
export const lipsAt = (a: Anatomy, u: number): [up: number, down: number] => {
  const s = Math.min(1, Math.abs(u)), [over, under] = partedAt(a, u);
  return [over + a.form.lipUp * (1 - s ** 1.55) ** 0.95 * (1 - 0.24 * Math.exp(-((u / 0.13) ** 2)) + 0.08 * Math.exp(-(((s - 0.3) / 0.15) ** 2))), under + a.form.lipDown * (1 - s ** 2.3) ** 0.9];
};

export interface Ear { outline: Point[]; helix: Point[]; bowl: Point[]; fold: Point[]; lobe: Point; near: boolean }
/** An ear stands out from the side of the skull, a little open to the front. */
export function earOf({ a, put }: Head, side: Side): Ear {
  const { cheek, old } = a.form;
  const tall = (1 - 0.14 * (a.child ?? 0)) * (3.05 + 0.25 * old + 0.3 * (a.draw('ear height') - 0.5) + 0.12 * a.form.male), flare = 0.42 + 0.3 * a.draw('ear flare'), wide = 3.3;
  /** `x` from the cheek (0) to the back of the ear (1), `y` from its top (-1) to the lobe (1). */
  const at = (x: number, y: number, out = 0): Point => {
    const back = x * wide - 0.35 * y;
    return put(side * (cheek + 0.12 + Math.sin(flare) * x * wide + out), 1.15 + y * tall, -0.1 - Math.cos(flare) * back);
  };
  const xy = (all: readonly (readonly [number, number])[]) => all.map(([x, y]) => at(x, y));
  return {
    near: side < 0,
    outline: xy([[0, -0.5], [0.12, -0.82], [0.45, -1], [0.82, -0.88], [1, -0.5], [0.95, -0.05], [0.74, 0.35], [0.52, 0.66], [0.38, 0.93], [0.12, 1], [-0.04, 0.78], [-0.03, 0.4]]),
    helix: xy([[0.08, -0.42], [0.2, -0.72], [0.5, -0.86], [0.78, -0.72], [0.88, -0.4], [0.82, -0.02], [0.62, 0.36]]),
    bowl: xy([[0.14, -0.16], [0.42, -0.42], [0.66, -0.2], [0.6, 0.14], [0.36, 0.42], [0.16, 0.36], [0.24, 0.1]]),
    fold: xy([[0.4, -0.66], [0.68, -0.48], [0.74, -0.16], [0.62, 0.2], [0.42, 0.5]]),
    lobe: at(0.2, 0.84),
  };
}
