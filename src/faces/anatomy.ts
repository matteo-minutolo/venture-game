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
  /** 0 until twenty-five, two fifths at forty-five, seven tenths at sixty-five, 1 at ninety. */
  old: number;
  /** Steps of the genes as they are, for what is chosen from a list. */
  gene: Record<GeneId, number>;
  /** The same steps, from -1 to 1. */
  part: Record<GeneId, number>;
  /** Always the same draws for the same look: `draw(i)` is between 0 and 1. */
  draw: (i: number) => number;
  /** How far the head is turned and leans; `mirrored` who looks the other way. */
  yaw: number; roll: number; mirrored: boolean;
  /** The expression: how far the corners of the mouth rise, and how much the eyes narrow. */
  smile: number; warm: number; keen: number;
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

/** What moves a face away from its usual expression, each from -1 to 1: for a trait of character, or a moment. */
export interface Expression { warm?: number; keen?: number }

export function anatomyOf(look: Look, sex: Sex, years: number, expression: Expression = {}): Anatomy {
  const gene = {} as Record<GeneId, number>;
  const part = {} as Record<GeneId, number>;
  GENES.forEach(({ id, steps }, i) => {
    gene[id] = parseInt(look[i]!, 36);
    part[id] = (2 * gene[id]) / (steps - 1) - 1;
  });
  // Dark skin and coiled hair often go together, not always.
  if (gene.skin >= 7 && gene.hairKind % 2 === 1) gene.hairKind = 4;
  const age = clamp(Math.round((Number.isFinite(years) ? years : 40) / 5) * 5, 20, 95);
  const old = clamp((age - 24) / 62) ** 0.85;
  const draw = drawsOf(look);
  const m = sex === 'm' ? 1 : 0;
  const { shape, jaw, cheekbones, eyeSize, eyeSlant, brows, noseLength, noseWidth, mouth, build } = part;
  // The middle of life adds some weight, the end takes it away.
  const middle = smoothstep(28, 55, age) * (1 - smoothstep(68, 92, age));
  const fat = clamp(0.5 + 0.5 * build + 0.34 * middle - 0.22 * smoothstep(66, 90, age) + 0.13 * (1 - smoothstep(24, 38, age)), 0, 1.2);
  const early = gene.greying / 5;
  const greyFrom = 46 - 17 * early + 5 * draw(1);
  // Not every man loses his hair: about half of them, the more the earlier it turns grey.
  const loses = m * clamp(1.5 * draw(2) + 0.35 * early - 0.55);
  const moved = (x: number | undefined) => 0.6 * (Number.isFinite(x) ? clamp(x!, -1, 1) : 0);
  // Calm at rest: the gravest is composed, the warmest smiles with closed lips.
  const warm = clamp(gene.mood / 5 + moved(expression.warm)), keen = clamp(gene.gaze / 4 + moved(expression.keen));
  return {
    warm, keen, smile: 0.018 + 0.08 * warm - 0.01 * old, mirrored: draw(6) < 0.4,
    sex, age, old, gene, part, draw,
    yaw: 0.15 + 0.34 * draw(3), roll: 7 * (draw(4) - 0.5),
    temple: 0.735 - 0.025 * shape - 0.02 * old + 0.02 * m,
    cheek: 0.725 - 0.045 * shape + 0.015 * cheekbones + 0.055 * (fat - 0.4) + 0.015 * m,
    jaw: 0.52 + 0.045 * jaw + 0.09 * m - 0.03 * shape + 0.1 * (fat - 0.4) + 0.035 * old,
    chinWidth: 0.25 + 0.035 * jaw + 0.075 * m + 0.07 * (fat - 0.4),
    chin: 1.09 + 0.05 * shape + 0.065 * m,
    fat, gaunt: clamp(0.65 - fat + 0.45 * smoothstep(55, 90, age)),
    eyeX: 0.325 - 0.008 * shape + 0.006 * m,
    eyeW: 0.174 + 0.012 * eyeSize - 0.014 * m,
    eyeUp: (0.096 + 0.013 * eyeSize - 0.018 * m) * (1 - 0.26 * old) * (1.03 - 0.2 * keen), eyeDown: (0.038 + 0.007 * eyeSize) * (1 - 0.1 * old) * (1.03 - 0.22 * warm - 0.12 * keen),
    slant: 0.008 + 0.018 * eyeSlant + 0.01 * (1 - m) - 0.014 * old, lid: old,
    browY: -0.232 - 0.02 * (1 - m) + 0.02 * m - 0.012 * brows + 0.014 * old + 0.014 * keen,
    browThick: 0.027 + 0.01 * brows + 0.023 * m - 0.005 * old, browArch: 0.045 - 0.02 * brows - 0.018 * m, browRidge: 0.012 + 0.043 * m + 0.008 * brows,
    noseY: 0.4 + 0.04 * noseLength + 0.015 * m + 0.03 * old, noseOut: 0.235 + 0.028 * noseLength + 0.045 * m + 0.02 * old,
    noseWide: 0.098 + 0.021 * noseWidth + 0.02 * m + 0.01 * old, noseHump: 0.045 * (draw(5) - 0.35) * (1 + 0.4 * m),
    mouthY: 0.72 + 0.025 * noseLength + 0.02 * old, mouthW: (0.242 + 0.018 * mouth + 0.036 * m) * (0.98 + 0.13 * warm),
    lipUp: (0.064 + 0.02 * mouth - 0.012 * m) * (1 - 0.5 * old), lipDown: (0.092 + 0.024 * mouth - 0.014 * m) * (1 - 0.4 * old),
    grey: smoothstep(greyFrom, greyFrom + 44, age),
    bald: clamp(loses * 1.25) * smoothstep(24, 76 - 14 * early, age),
    glasses: draw(50) < 0.16 || (age >= 45 && draw(50) < 0.42),
    neck: 0.355 + 0.095 * m + 0.07 * (fat - 0.4) - 0.03 * smoothstep(70, 92, age), shoulders: 1.62 + 0.2 * m + 0.22 * (fat - 0.4) - 0.08 * old,
  };
}
