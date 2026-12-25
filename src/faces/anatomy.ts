/**
 * From the genes, the sex and the age to the measures of a head. Lengths are in heads' own unit:
 * the eyes are at 0, the chin at about 1.15, the top of the skull at about -1.15.
 */
import { GENES } from '../engine/looks';
import type { GeneId, Look } from '../engine/looks';

export type Sex = 'm' | 'f';

export interface Anatomy {
  sex: Sex;
  /** 20 to 95, in steps of five years: a face does not change at every birthday. */
  age: number;
  /** 0 until thirty, a fifth at forty-five, 1 at ninety. */
  old: number;
  /** Steps of the genes as they are, for what is chosen from a list. */
  gene: Record<GeneId, number>;
  /** The same steps, from -1 to 1. */
  part: Record<GeneId, number>;
  /** Always the same draws for the same look: `draw(i)` is between 0 and 1. */
  draw: (i: number) => number;
  yaw: number; roll: number;
  temple: number; cheek: number; jaw: number; chinWidth: number; chin: number; fat: number; gaunt: number;
  eyeX: number; eyeW: number; eyeUp: number; eyeDown: number; slant: number; lid: number;
  browY: number; browThick: number; browArch: number; browRidge: number;
  noseY: number; noseOut: number; noseWide: number; noseHump: number;
  mouthY: number; mouthW: number; lipUp: number; lipDown: number;
  /** 0 to 1: grey hair. */
  grey: number;
  /** 0 to 1: how far the hair has gone back, 1 for a bald top. */
  bald: number;
  /** Who wears glasses, from an age on. */
  glasses: boolean;
  neck: number; shoulders: number;
}

const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
export const smoothstep = (lo: number, hi: number, x: number) => {
  const t = clamp((x - lo) / (hi - lo));
  return t * t * (3 - 2 * t);
};

function drawsOf(look: string): (i: number) => number {
  let h = 2166136261;
  for (let i = 0; i < look.length; i++) h = Math.imul(h ^ look.charCodeAt(i), 16777619);
  return (i) => {
    let x = (h ^ Math.imul(i + 1, 0x9e3779b9)) >>> 0;
    x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
    x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
    return ((x ^ (x >>> 16)) >>> 0) / 2 ** 32;
  };
}

export function anatomyOf(look: Look, sex: Sex, years: number): Anatomy {
  const gene = {} as Record<GeneId, number>;
  const part = {} as Record<GeneId, number>;
  GENES.forEach(({ id, steps }, i) => {
    gene[id] = parseInt(look[i]!, 36);
    part[id] = (2 * gene[id]) / (steps - 1) - 1;
  });
  const age = clamp(Math.round((Number.isFinite(years) ? years : 40) / 5) * 5, 20, 95);
  const old = clamp((age - 28) / 62) ** 1.25;
  const draw = drawsOf(look);
  const m = sex === 'm' ? 1 : 0;
  const { shape, jaw, cheekbones, eyeSize, eyeSlant, brows, noseLength, noseWidth, mouth, build } = part;
  // The middle of life adds some weight, the end takes it away.
  const middle = smoothstep(28, 55, age) * (1 - smoothstep(68, 92, age));
  const fat = clamp(0.5 + 0.5 * build + 0.26 * middle - 0.22 * smoothstep(66, 90, age) + 0.06 * (1 - smoothstep(20, 34, age)), 0, 1.2);
  const early = gene.greying / 5;
  const greyFrom = 50 - 17 * early + 5 * draw(1);
  // Not every man loses his hair: about half of them, the more the earlier it turns grey.
  const loses = m * clamp(1.5 * draw(2) + 0.35 * early - 0.55);
  return {
    sex, age, old, gene, part, draw,
    yaw: 0.33 + 0.1 * (draw(3) - 0.5), roll: 2.4 * (draw(4) - 0.5),
    temple: 0.735 - 0.025 * shape - 0.02 * old + 0.02 * m,
    cheek: 0.725 - 0.045 * shape + 0.015 * cheekbones + 0.055 * (fat - 0.4) + 0.015 * m,
    jaw: 0.545 + 0.05 * jaw + 0.07 * m - 0.03 * shape + 0.1 * (fat - 0.4) + 0.035 * old,
    chinWidth: 0.25 + 0.04 * jaw + 0.08 * m + 0.07 * (fat - 0.4),
    chin: 1.13 + 0.05 * shape + 0.035 * m,
    fat, gaunt: clamp(0.65 - fat + 0.45 * smoothstep(55, 90, age)),
    eyeX: 0.325 - 0.008 * shape + 0.006 * m,
    eyeW: 0.163 + 0.012 * eyeSize - 0.006 * m,
    eyeUp: (0.083 + 0.013 * eyeSize - 0.01 * m) * (1 - 0.3 * old), eyeDown: (0.036 + 0.007 * eyeSize) * (1 - 0.1 * old),
    slant: 0.02 * eyeSlant + 0.012 * (1 - m) - 0.022 * old, lid: old,
    browY: -0.225 - 0.02 * (1 - m) + 0.02 * m - 0.012 * brows + 0.02 * old,
    browThick: 0.027 + 0.01 * brows + 0.023 * m - 0.005 * old, browArch: 0.045 - 0.02 * brows - 0.018 * m, browRidge: 0.012 + 0.043 * m + 0.008 * brows,
    noseY: 0.4 + 0.04 * noseLength + 0.015 * m + 0.03 * old, noseOut: 0.235 + 0.028 * noseLength + 0.045 * m + 0.02 * old,
    noseWide: 0.098 + 0.021 * noseWidth + 0.02 * m + 0.01 * old, noseHump: 0.045 * (draw(5) - 0.35) * (1 + 0.4 * m),
    mouthY: 0.72 + 0.025 * noseLength + 0.02 * old, mouthW: 0.242 + 0.018 * mouth + 0.036 * m,
    lipUp: (0.064 + 0.02 * mouth - 0.012 * m) * (1 - 0.5 * old), lipDown: (0.092 + 0.024 * mouth - 0.014 * m) * (1 - 0.4 * old),
    grey: smoothstep(greyFrom, greyFrom + 40, age),
    bald: clamp(loses * 1.25) * smoothstep(24, 76 - 14 * early, age),
    glasses: draw(50) < 0.16 || (age >= 45 && draw(50) < 0.42),
    neck: 0.355 + 0.095 * m + 0.07 * (fat - 0.4) - 0.03 * smoothstep(70, 92, age), shoulders: 1.62 + 0.2 * m + 0.22 * (fat - 0.4) - 0.08 * old,
  };
}
