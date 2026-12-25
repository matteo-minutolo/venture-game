/**
 * The head as a true solid, in centimetres: skull, cheekbones, jaw, chin, nose, lips and lids are
 * simple forms melted into one another, so that they turn together. Between the eyes is the origin;
 * x goes to the left of the person's own face as we see it on the right, y down, z towards us.
 */
import type { Form } from './anatomy';

export type Field = (x: number, y: number, z: number) => number;

/** Joins two distances softly, over a space of `k`. */
const join = (a: number, b: number, k: number): number => {
  const h = k - Math.abs(a - b);
  return (a < b ? a : b) - (h > 0 ? (h * h) / (4 * k) : 0);
};
const egg = (x: number, y: number, z: number, rx: number, ry: number, rz: number): number => {
  const a = x / rx, b = y / ry, c = z / rz, p = a / rx, q = b / ry, r = c / rz;
  const k = Math.sqrt(a * a + b * b + c * c);
  return (k * (k - 1)) / (Math.sqrt(p * p + q * q + r * r) + 1e-6);
};
/** A rod between two points, thick `r` at the first and `t` at the second. */
const rod = (x: number, y: number, z: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number, t: number): number => {
  const dx = bx - ax, dy = by - ay, dz = bz - az, px = x - ax, py = y - ay, pz = z - az;
  let h = (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz);
  h = h < 0 ? 0 : h > 1 ? 1 : h;
  const ex = px - h * dx, ey = py - h * dy, ez = pz - h * dz;
  return Math.sqrt(ex * ex + ey * ey + ez * ez) - r - (t - r) * h;
};
const hill = (x: number, y: number, sx: number, sy: number): number => {
  const e = (x * x) / (sx * sx) + (y * y) / (sy * sy);
  return e > 7 ? 0 : Math.exp(-e);
};
/** A groove along a segment that fades at its ends. */
const cut = (x: number, y: number, ax: number, ay: number, bx: number, by: number, wide: number): number => {
  const dx = bx - ax, dy = by - ay;
  let t = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy);
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const d = (x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2, e = d / (wide * wide);
  return e > 7 ? 0 : Math.exp(-e) * Math.min(1, 4 * t, 4 * (1 - t));
};

/** The ball under the lids, larger than the eye itself: as the lids are, wide and rather flat. */
export const LID = 1.85;

/** `rough` leaves out folds and hollows, for pictures too small to show them. */
export function headField(f: Form, rough = false): Field {
  const { temple, cheek, jaw, chinY, chinW, chinOut, fat, gaunt, brow, eyeX, eyeZ, noseY, noseOut, noseW, bridge, hump, tipR, mouthY, mouthW, lipUp, lipDown, lipOut, old, sag, smile } = f;
  const gonY = f.gonion, chinR = 1.35;
  const boneX = cheek - 2.45;
  const lidY = 0.05;
  const fold = f.fold, bags = f.bags, wings = noseW - 0.62;
  const lidSoft = 0.5 + 0.5 * f.young, shallow = 0.3 * f.young + 0.12 * (1 - f.male);
  const lipTop = mouthY - lipUp * 0.5 - 0.02, lipLow = mouthY + lipDown * 0.5 + 0.03, lipEnd = mouthW - 0.35;
  return (x, y, z) => {
    const s = Math.sqrt(x * x + 0.02);
    // The skull, a little flat at its sides; the forehead.
    let d = egg(s, y + 2.95, z + 0.3, temple, 8.5, 9.6);
    const far = Math.min(d - 1.5, Math.sqrt(s * s + (y - 4) ** 2 + (z - 4) ** 2) - 9);
    if (far > 1.2) return far;
    d = join(d, egg(s, y + 4.6, z - 3.6, temple - 1.05, 4.7, 5.35), 1.5);
    // The face below the eyes, and the jaw from under the ear to the chin.
    d = join(d, egg(s, y - 2.6, z - 2.6, cheek - 1.15, 7.4, 6.35), 1.6);
    d = join(d, rod(s, y, z, jaw - 1.3, gonY, 0.9, chinW, chinY - chinR, 7.25, 1.35, chinR), 2.6);
    d = join(d, rod(s, y, z, cheek - 1.35, 1.2, 0.2, jaw - 1.35, gonY - 0.4, 0.8, 1.25, 1.25), 3);
    d = join(d, egg(s, y - chinY + 1.35, z - 7.35 - chinOut, chinW + 0.7, 1.35, 1.65), 1.3);
    if (z > 1.5) {
      // Cheekbones, and what covers them.
      d = join(d, egg(s - boneX, y - 2.5, z - 5.0, 1.9, 1.5, 2.3), 1.7);
      d = join(d, egg(s - 3.05, y - 4.5 - sag, z - 5.8, 1.9 + 0.65 * fat, 2.3, 1.95 + 0.5 * fat), 1.8);
      // The round of the teeth.
      if (!rough) d = join(d, egg(s, y - mouthY + 0.2, z - 6.7, 2.9, 2.5, 2.75), 1.5);
      // Of what is small, only what is near is worked out; the rest says that it is at least so far.
      const eyes = Math.max(-4.9 - y, y - 3.4, s - 7.4);
      if (eyes > 0) d = Math.min(d, eyes + 1.6);
      else {
        // The brow, then the hollow where the eye lies, then the ball under its lids.
        d = join(d, rod(s, y, z, 1.0, -1.75, 8.35, 4.3, -1.9, 6.65, 0.55 + brow, 0.55 + 0.7 * brow), 1.3);
        d = -join(-d, egg(s - eyeX + 0.2, y - 0.0, z - eyeZ - 2.2 - shallow, 1.95, 1.0 + 0.2 * brow, 1.35), 1);
        d = join(d, Math.sqrt((s - eyeX) ** 2 + (y - lidY) ** 2 + (z - eyeZ) ** 2) - LID, lidSoft);
      }
      const nose = Math.max(-3.1 - y, y - noseY - 1.9, s - noseW - 1.9);
      if (nose > 0) d = Math.min(d, nose + 1.6);
      else {
        // The nose: bridge, side walls, tip, wings, and what parts the nostrils.
        let n = rod(s, y, z, 0, -0.9, 8.55, 0, noseY - 0.75, noseOut - tipR + hump * 0.2, bridge, tipR * 0.86);
        if (!rough) n = join(n, rod(s, y, z, 0, 0.7, 8.35 + hump, 0, 1.9, 8.95 + hump, bridge, bridge), 0.6);
        n = join(n, rod(s, y, z, 0.35, 0.6, 7.2, 0.7, noseY - 0.6, 8.6, 0.75, 0.95), 0.9);
        n = join(n, Math.sqrt(s * s + (y - noseY + 0.7) ** 2 + (z - noseOut + tipR) ** 2) - tipR, 0.5);
        n = join(n, egg(s - wings, y - noseY + 0.42, z - 9.0, 0.62, 0.64, 1.0), 0.28);
        if (!rough) n = join(n, rod(s, y, z, 0, noseY - 0.35, noseOut - 0.75, 0, noseY + 0.05, 9.0, 0.36, 0.4), 0.35);
        d = join(d, n, 0.62);
      }
      const lips = Math.max(mouthY - 2.6 - y, y - mouthY - 3, s - mouthW - 1.9);
      if (lips > 0) d = Math.min(d, lips + 1.6);
      else {
        // The lips, each a soft roll that thins towards the corners.
        d = join(d, rod(s, y, z, 0.25, lipTop, 9.05 + lipOut, lipEnd, mouthY - smile, 8.0, 0.3 + lipUp * 0.36, 0.2), 0.36);
        d = join(d, rod(s, y, z, 0, lipLow, 8.95 + lipOut, lipEnd - 0.25, mouthY + 0.14 - smile, 8.05, 0.3 + lipDown * 0.38, 0.2), 0.36);
      }
    }
    if (d < 0.9 && z > 0 && !rough) {
      // What lies on the surface: folds, hollows, bags. The deeper ones come with the years.
      let e = 0;
      const smiled = y - mouthY + smile * Math.min(1.5, (s / mouthW) ** 2);
      if (y > noseY - 2.5) {
        e -= 0.13 * Math.exp(-((smiled / 0.13) ** 2)) * Math.exp(-((s / mouthW) ** 6));
        e -= (0.1 + 0.12 * old) * hill(s - mouthW - 0.05, smiled - 0.02, 0.35, 0.4);
        e -= 0.09 * hill(x, y - (noseY + mouthY - lipUp) / 2, 0.26, 0.55);
        e -= 0.3 * hill(s, y - mouthY - lipDown - 0.65, 1.7, 0.45);
        e -= fold * cut(s, y, noseW + 0.15, noseY - 0.9, mouthW + 0.75, mouthY + 0.5, 0.5);
        e += fold * 0.6 * cut(s, y, noseW + 1.2, noseY - 0.9, mouthW + 1.7, mouthY + 0.5, 0.9);
        e -= f.marionette * cut(s, y, mouthW + 0.1, mouthY + 0.4, mouthW + 0.5, chinY - 1.8, 0.65);
        e += f.jowl * hill(s - mouthW - 1.5, y - chinY + 2.0, 1.1, 1.2);
        e -= (0.3 + 0.25 * f.male) * gaunt * hill(s - 4.6, y - 5.4, 1.2, 1.9);
      }
      if (y < 4) {
        e -= 0.35 * gaunt * hill(s - 6, y + 2.6, 1.5, 2.2);
        e += bags * 0.6 * hill(s - eyeX + 0.05, y - 1.45, 1.25, 0.42) - bags * 0.75 * hill(s - eyeX + 0.2, y - 2.15, 1.5, 0.42);
        e -= f.tear * cut(s, y, eyeX - 1.6, 0.8, eyeX + 0.3, 2.6, 0.5);
        if (old > 0.25 && y < -2.6) e += 0.055 * (old - 0.2) * Math.sin(y * 5.2 + 0.4 * Math.cos(s)) * hill(s, y + 4.9, 4.4, 2.1);
        e -= f.frown * hill(s - 0.55, y + 1.65, 0.2, 0.7);
      }
      d -= e;
    }
    return d;
  };
}

/** Neck and the top of the shoulders, for whoever leaves them bare. */
export function neckField(f: Form): Field {
  const { neckR, old, male, chinY } = f;
  return (x, y, z) => {
    const s = Math.sqrt(x * x + 0.05);
    let d = rod(s, y, z, 0, 3, -1.6, 0, 19, -3.6, neckR, neckR * 1.04);
    // Muscles that run from behind the ear to the top of the breastbone.
    d = join(d, rod(s, y, z, neckR * 0.84, 5, -0.9, 1.7, 18.4, 1.3, 1.3, 0.7), 1.9 - 0.5 * old);
    d = join(d, rod(s, y, z, 1, 14.5, -4.6, 15.5, 22, -4.2, 2.2, 2.2), 3.5);
    d = join(d, egg(s, y - 25, z + 1.5, 17, 7, 5.6), 2.6);
    d = join(d, rod(s, y, z, 1.6, 19.0, 2.5, 13, 18.6, 0.6, 0.55, 0.55), 1.2);
    if (male > 0.5) d = join(d, egg(s, y - chinY - 2.4, z - neckR + 2.5, 0.8, 1.3, 0.7), 1.3);
    d += 0.35 * hill(x, y - 18.6, 0.8, 0.9);
    d += 0.1 * old * cut(s, y, 1.1, chinY + 1.4, 1.6, 17, 0.4);
    return d;
  };
}
