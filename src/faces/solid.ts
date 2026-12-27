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

/** What the measures of a head are made into: a list of simple forms, one after the other, each melted into those before it. */
const EGG = 0, ROD = 1, HOLLOW = 2, ZONE = 3, FRONT = 4, NOSE = 5, STEP = 12;
class Forms {
  readonly list: number[] = [];
  egg(x: number, y: number, z: number, rx: number, ry: number, rz: number, k: number, kind = EGG): this {
    this.list.push(kind, k, x, y, z, 1 / rx, 1 / ry, 1 / rz, 0, 0, 0, 0);
    return this;
  }
  rod(ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number, t: number, k: number): this {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    this.list.push(ROD, k, ax, ay, az, dx, dy, dz, 1 / (dx * dx + dy * dy + dz * dz + 1e-9), r, t - r, 0);
    return this;
  }
  /** Of what is small, only what is near is worked out: outside this box the rest says that it is at least so far. */
  zone(top: number, foot: number, side: number, inside: () => void): this {
    const at = this.list.length;
    this.list.push(ZONE, 0, top, foot, side, 0, 0, 0, 0, 0, 0, 0);
    inside();
    this.list[at + 1] = this.list.length;
    return this;
  }
  op(kind: number, k = 0): this {
    this.list.push(kind, k, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    return this;
  }
}

/** `rough` leaves out folds and hollows, for pictures too small to show them. */
export function headField(f: Form, rough = false): Field {
  const { temple, cheek, jaw, chinY, chinW, chinOut, fat, gaunt, brow, eyeX, eyeZ, noseY, noseOut, noseW, bridge, hump, tipR, mouthY, mouthW, lipUp, lipDown, lipOut, old, sag, smile, wry, gap } = f;
  const gonY = f.gonion, chinR = 1.35, low = f.low ?? 1;
  const fold = f.fold, bags = f.bags, wings = noseW - 0.62;
  const lidSoft = 0.5 + 0.5 * f.young, shallow = 0.3 * f.young + 0.12 * (1 - f.male);
  const lipTop = mouthY - lipUp * 0.5 - 0.02 - 0.4 * gap, lipLow = mouthY + lipDown * 0.5 + 0.03 + 0.6 * gap, lipEnd = mouthW - 0.35;
  const forms = new Forms();
  // The forehead, over the skull.
  forms.egg(0, -4.6, 3.6, temple - 1.05, 4.7, 5.35, 1.5);
  // The face below the eyes, and the jaw from under the ear to the chin.
  forms.egg(0, 2.6 * low, 2.6, cheek - 1.15, 7.4 * low, 6.35, 1.6);
  forms.rod(jaw - 1.3, gonY, 0.9, chinW, chinY - chinR, 7.25, 1.35, chinR, 2.6);
  forms.rod(cheek - 1.35, 1.2, 0.2, jaw - 1.35, gonY - 0.4, 0.8, 1.25, 1.25, 3);
  forms.egg(0, chinY - 1.35, 7.35 + chinOut, chinW + 0.7, 1.35, 1.65, 1.3);
  forms.op(FRONT);
  // Cheekbones, and what covers them; the round of the teeth.
  forms.egg(cheek - 2.45, 2.5 * low, 5.0, 1.9, 1.5, 2.3, 1.7);
  forms.egg(3.05, 4.5 * low + sag, 5.8, 1.9 + 0.65 * fat, 2.3, 1.95 + 0.5 * fat, 1.8);
  if (!rough) forms.egg(0, mouthY - 0.2, 6.7, 2.9, 2.5, 2.75, 1.5);
  forms.zone(-4.9, 3.4, 7.4, () => {
    // The brow, then the hollow where the eye lies, then the ball under its lids.
    forms.rod(1.0, -1.75, 8.35, 4.3, -1.9, 6.65, 0.55 + brow, 0.55 + 0.7 * brow, 1.3);
    forms.egg(eyeX - 0.2, 0, eyeZ + 2.2 + shallow, 1.95, 1.0 + 0.2 * brow, 1.35, 1, HOLLOW);
    forms.rod(eyeX, 0.05, eyeZ, eyeX, 0.05, eyeZ, LID, LID, lidSoft);
  });
  forms.zone(-3.1, noseY + 1.9, noseW + 1.9, () => {
    // The nose, by itself first: bridge, side walls, tip, wings, and what parts the nostrils.
    forms.op(NOSE);
    forms.rod(0, -0.9, 8.55, 0, noseY - 0.75, noseOut - tipR + hump * 0.2, bridge, tipR * 0.86, 0.6);
    if (!rough) forms.rod(0, 0.7, 8.35 + hump, 0, 1.9, 8.95 + hump, bridge, bridge, 0.6);
    forms.rod(0.35, 0.6, 7.2, 0.7, noseY - 0.6, 8.6, 0.75, 0.95, 0.9);
    forms.rod(0, noseY - 0.7, noseOut - tipR, 0, noseY - 0.7, noseOut - tipR, tipR, tipR, 0.5);
    forms.egg(wings, noseY - 0.42, 9.0, 0.62, 0.64, 1.0, 0.28);
    if (!rough) forms.rod(0, noseY - 0.35, noseOut - 0.75, 0, noseY + 0.05, 9.0, 0.36, 0.4, 0.35);
    forms.op(NOSE, 0.62);
  });
  forms.zone(mouthY - 2.6, mouthY + 3, mouthW + 1.9, () => {
    // The lips, each a soft roll that thins towards the corners.
    forms.rod(0.25, lipTop, 9.05 + lipOut, lipEnd, mouthY - smile, 8.0, 0.3 + lipUp * 0.36, 0.2, 0.36);
    forms.rod(0, lipLow, 8.95 + lipOut, lipEnd - 0.25, mouthY + 0.14 - smile, 8.05, 0.3 + lipDown * 0.38, 0.2, 0.36);
  });
  const P = Float64Array.from(forms.list), n = P.length, tx = 1 / temple, slant = (wry * smile) / mouthW;
  // All in one loop, without a call: it is asked some thousand times for the smallest picture.
  return (x, y, z) => {
    const s = Math.sqrt(x * x + 0.02);
    // The skull, a little flat at its sides.
    let a = s * tx, b = (y + 2.95) / 8.5, c = (z + 0.3) / 9.6, q = Math.sqrt(a * a + b * b + c * c);
    a *= tx; b /= 8.5; c /= 9.6;
    let d = (q * (q - 1)) / (Math.sqrt(a * a + b * b + c * c) + 1e-6);
    const far = Math.min(d - 1.5, Math.sqrt(s * s + (y - 4) * (y - 4) + (z - 4) * (z - 4)) - 9);
    if (far > 1.2) return far;
    // One corner of a wry mouth is higher than the other.
    const leant = y + slant * x * (s < mouthW ? s / mouthW : 1);
    let kept = 0, i = 0, Y = y;
    while (i < n) {
      const kind = P[i]!, k = P[i + 1]!;
      let e: number;
      if (kind === EGG || kind === HOLLOW) {
        const u = P[i + 5]!, v = P[i + 6]!, w = P[i + 7]!;
        a = (s - P[i + 2]!) * u; b = (Y - P[i + 3]!) * v; c = (z - P[i + 4]!) * w;
        q = Math.sqrt(a * a + b * b + c * c);
        a *= u; b *= v; c *= w;
        e = (q * (q - 1)) / (Math.sqrt(a * a + b * b + c * c) + 1e-6);
      } else if (kind === ROD) {
        a = s - P[i + 2]!; b = Y - P[i + 3]!; c = z - P[i + 4]!;
        const u = P[i + 5]!, v = P[i + 6]!, w = P[i + 7]!;
        let h = (a * u + b * v + c * w) * P[i + 8]!;
        h = h < 0 ? 0 : h > 1 ? 1 : h;
        a -= h * u; b -= h * v; c -= h * w;
        e = Math.sqrt(a * a + b * b + c * c) - P[i + 9]! - P[i + 10]! * h;
      } else if (kind === ZONE) {
        const top = P[i + 2]! - y, foot = y - P[i + 3]!, side = s - P[i + 4]!;
        const out = top > foot ? (top > side ? top : side) : foot > side ? foot : side;
        if (out > 0) { if (out + 1.6 < d) d = out + 1.6; i = k; } else { i += STEP; if (i > n - 3 * STEP) Y = leant; }
        continue;
      } else if (kind === FRONT) {
        if (z <= 1.5) break;
        i += STEP;
        continue;
      } else if (k === 0) {
        // From here the nose is alone.
        kept = d; d = 1e3;
        i += STEP;
        continue;
      } else {
        e = d; d = kept;
      }
      if (kind === HOLLOW) { const h = k - Math.abs(d + e); d = (d > -e ? d : -e) + (h > 0 ? (h * h) / (4 * k) : 0); }
      else { const h = k - Math.abs(d - e); d = (d < e ? d : e) - (h > 0 ? (h * h) / (4 * k) : 0); }
      i += STEP;
    }
    if (!rough && d < 0.9 && z > 0) {
      // What lies on the surface: folds, hollows, bags. The deeper ones come with the years.
      let e = 0;
      const smiled = leant - mouthY + smile * Math.min(1.5, (s / mouthW) ** 2);
      if (y > noseY - 2.5) {
        e -= 0.13 * Math.exp(-((smiled / (0.13 + 0.5 * gap)) ** 2)) * Math.exp(-((s / mouthW) ** 6));
        e -= (0.1 + 0.08 * old + f.tight) * hill(s - mouthW - 0.05, smiled - 0.02, 0.35, 0.4);
        e -= 0.09 * hill(x, y - (noseY + mouthY - lipUp) / 2, 0.26, 0.55);
        e -= 0.3 * hill(s, y - mouthY - lipDown - 0.65 - 0.6 * gap, 1.7, 0.45);
        e -= fold * cut(s, y, noseW + 0.15, noseY - 0.9, mouthW + 0.75, mouthY + 0.5, 0.5);
        e += fold * 0.6 * cut(s, y, noseW + 1.2, noseY - 0.9, mouthW + 1.7, mouthY + 0.5, 0.9);
        e -= f.marionette * cut(s, y, mouthW + 0.1, mouthY + 0.4, mouthW + 0.5, chinY - 1.8, 0.8);
        e += f.jowl * hill(s - mouthW - 1.5, y - chinY + 2.0, 1.4, 1.5);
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
