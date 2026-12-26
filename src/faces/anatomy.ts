/**
 * From the genes, the sex and the age to the measures of a head, in centimetres: the eyes are at 0,
 * the chin at about 11, the top of the skull at about -11.5.
 */
import { GENES, readLook } from '../engine/looks';
import type { GeneId, Look } from '../engine/looks';
import { asChild, grownMan, OF_AGE } from './child';

export type Sex = 'm' | 'f';

/** The measures of the solid. */
export interface Form {
  male: number; old: number; young: number; fat: number; gaunt: number;
  temple: number; cheek: number; jaw: number; gonion: number; chinY: number; chinW: number; chinOut: number; brow: number;
  eyeX: number; eyeZ: number;
  noseY: number; noseOut: number; noseW: number; bridge: number; hump: number; tipR: number;
  mouthY: number; mouthW: number; lipUp: number; lipDown: number; lipOut: number; smile: number;
  /** How much one corner of the mouth rises above the other; how far apart the lips are; how tightly the corners are held. */
  wry: number; gap: number; tight: number;
  /** What the years write: how far the cheeks have slid, the folds, the bags, the slack of the jaw. */
  sag: number; fold: number; marionette: number; bags: number; tear: number; jowl: number; frown: number;
  neckR: number;
  /** Only of who is not grown yet: how much shorter the face is under the eyes than it will be. */
  low?: number;
}

export interface Anatomy {
  sex: Sex;
  /** 20 to 95, in steps of five years: a face does not change at every birthday. Under eighteen, their years. */
  age: number;
  /** 0 until thirty-five, three tenths at forty-five, two thirds at sixty-five, 1 at ninety. */
  old: number;
  /** 1 at twenty, 0 from forty on: what is still round and full. */
  young: number;
  /** The middle of life: nothing until thirty-five, most at forty-five and fifty, then left to `old`. */
  mid: number;
  /** Steps of the genes as they are, for what is chosen from a list. */
  gene: Record<GeneId, number>;
  /** The same steps, from -1 to 1. */
  part: Record<GeneId, number>;
  /** Always the same draws for the same person, between 0 and 1. */
  draw: Draw;
  /** How far the head is turned, nods and leans; `mirrored` who looks the other way. */
  yaw: number; pitch: number; roll: number; mirrored: boolean;
  /** The expression: how far the corners of the mouth rise, and how much the eyes narrow. */
  smile: number; warm: number; keen: number;
  form: Form;
  /** Half the opening of the eye across, and how far its lids are from the middle. */
  eyeW: number; eyeUp: number; eyeDown: number; slant: number;
  /** How much of the upper lid shows, and how far the skin above falls on it. */
  lidShown: number; hood: number;
  browY: number; browThick: number; browArch: number;
  /** 0 to 1: grey hair. */
  grey: number;
  /** 0 to 1: how far the hair has gone back, 1 for a bald top. */
  bald: number;
  /** 0 until sixty-four, 1 at ninety: skin gone thin, less flesh under it. */
  late: number;
  /** Who wears glasses, from an age on. */
  glasses: boolean;
  /** For the clothes, in units of ten centimetres or so. */
  neck: number; shoulders: number;
  /** Only of who is under eighteen: how far they are from grown, 1 at birth. */
  child?: number;
}

const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
export const smoothstep = (lo: number, hi: number, x: number) => {
  const t = clamp((x - lo) / (hi - lo));
  return t * t * (3 - 2 * t);
};

/**
 * What the genes do not say. Each draw has a name of its own and hangs on the person's seed alone, never on
 * a gene: a change of hair colour, or a gene added one day, moves nothing else. A name never changes its use.
 */
export type Draw = (what: string, i?: number) => number;
function drawsOf(seed: string): Draw {
  const starts = new Map<string, number>();
  return (what, i = 0) => {
    let h = starts.get(what);
    if (h === undefined) {
      h = 2166136261;
      for (const text of [seed, '/', what]) for (let k = 0; k < text.length; k++) h = Math.imul(h ^ text.charCodeAt(k), 16777619);
      starts.set(what, h);
    }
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
  const { seed, genes } = readLook(look);
  GENES.forEach(({ id, steps }, i) => {
    gene[id] = genes[i]!;
    part[id] = (2 * gene[id]) / (steps - 1) - 1;
  });
  // Dark skin and coiled hair often go together, not always.
  if (gene.skin >= 7 && gene.hairKind % 2 === 1) gene.hairKind = 4;
  const isChild = Number.isFinite(years) && Math.floor(years) < OF_AGE, exact = Math.max(0, Math.floor(years));
  const age = clamp(Math.round((Number.isFinite(years) ? years : 40) / 5) * 5, 20, 95);
  const old = clamp((age - 33) / 58) ** 0.75, young = 1 - smoothstep(20, 42, age);
  const draw = drawsOf(seed);
  const m = sex === 'm' ? (isChild ? grownMan(exact) : 1) : 0, f = 1 - m;
  const { shape, jaw, cheekbones, eyeSize, eyeSlant, brows, noseLength, noseWidth, mouth, build } = part;
  const late = smoothstep(64, 92, age);
  const mid = smoothstep(33, 46, age) * (1 - smoothstep(50, 68, age));
  // Those years make some fuller and others leaner: by build first, then by chance.
  const tends = 1.1 * part.build + 1.6 * (draw('middle age') - 0.5), turn = (tends < 0 ? -1 : 1) * clamp(Math.abs(tends), 0.5, 1), filled = mid * Math.max(0, turn), dried = mid * Math.max(0, -turn);
  // The middle of life adds some weight, the end takes it away.
  const middle = smoothstep(26, 52, age) * (1 - smoothstep(68, 92, age));
  const fat = clamp(0.38 - 0.1 * m * young + 0.42 * build + (0.26 + 0.1 * m) * middle - 0.25 * smoothstep(66, 90, age) + 0.3 * filled - 0.12 * dried, 0, 1.1);
  const gaunt = clamp(0.26 - 0.32 * build - 0.2 * young + 0.38 * smoothstep(50, 88, age) + 0.22 * late - 0.25 * middle + 0.42 * dried);
  const early = gene.greying / 5;
  const greyFrom = 45 - 17 * early + 5 * draw('grey from');
  // Nearly every man loses some hair, few all of it: from an age of his own, over fifteen to twenty-five years, up to an end of his own.
  const end = m * clamp(1.15 * draw('hair loss end') ** 1.5 + 0.1 * (early - 0.5));
  const lossFrom = 27 + 26 * draw('hair loss from') - 5 * early, lossOver = 15 + 10 * draw('hair loss years');
  const moved = (x: number | undefined) => 0.6 * (Number.isFinite(x) ? clamp(x!, -1, 1) : 0);
  const warm = clamp(gene.mood / 5 + moved(expression.warm)), keen = clamp(gene.gaze / 4 + moved(expression.keen));
  // The mouth at rest: grave and straight, pursed, wry, a closed smile, or an open one that shows the teeth.
  // It all moves with `warm`, so that a trait or a moment can bring anyone from one to the other.
  const habit = draw('mouth habit'), open = smoothstep(0.72, 1, warm + 0.3 * (draw('mouth open') - 0.5));
  const purse = habit > 0.68 ? (0.55 + 0.45 * draw('mouth purse')) * (1 - smoothstep(0.45, 0.75, warm)) : 0;
  const wry = habit < 0.34 ? (draw('mouth side') < 0.5 ? -1 : 1) * (1 - open) * smoothstep(0.1, 0.3, warm) : 0;
  const smile = Math.max(0.012, (0.02 + 0.36 * warm ** 1.6 + 0.12 * Math.abs(wry) + 0.16 * open) * (1 - 0.7 * purse) - 0.04 * old);
  const chinY = 10.65 + 0.65 * shape + 0.75 * m - 0.1 * young;
  const noseY = 4.4 + 0.38 * noseLength + 0.2 * m + 0.25 * old;
  const mouthY = noseY + (chinY - noseY) * 0.335 + 0.1 * old;
  const lipUp = Math.max(0.28, (0.62 + 0.2 * mouth - 0.1 * m + 0.12 * f) * (1 - 0.42 * old) * (1 - 0.3 * purse - 0.12 * open) + 0.06 * young);
  const lipDown = Math.max(0.42, (0.88 + 0.23 * mouth - 0.08 * m + 0.12 * f) * (1 - 0.32 * old) * (1 - 0.16 * purse) + 0.06 * young);
  const form: Form = {
    male: m, old, young, fat, gaunt,
    temple: 7.2 - 0.18 * shape + 0.12 * m,
    cheek: 6.35 - 0.32 * shape + 0.16 * cheekbones + 0.32 * m + 0.3 * (fat - 0.4),
    jaw: 4.65 + 0.42 * jaw + 0.95 * m - 0.12 * shape + 0.75 * (fat - 0.4),
    gonion: 5.9 + 0.35 * m + 0.2 * shape, chinY,
    chinW: 0.8 + 0.36 * jaw + 0.65 * m + 0.2 * (fat - 0.4), chinOut: 0.15 * m + 0.5 * (draw('chin out') - 0.5),
    brow: 0.1 + 0.34 * m + 0.06 * brows,
    eyeX: 3.18 - 0.07 * shape + 0.05 * m, eyeZ: 6.62,
    noseY, noseOut: 10.95 + 0.38 * noseLength + 0.45 * m + 0.15 * old,
    noseW: 1.5 + 0.32 * noseWidth + 0.25 * m + 0.08 * old, bridge: 0.5 + 0.1 * noseWidth + 0.1 * m,
    hump: 0.75 * (draw('nose hump') - 0.38) * (0.7 + 0.5 * m), tipR: 0.78 + 0.1 * noseWidth + 0.1 * m + 0.05 * old,
    wry, gap: 0.68 * open, tight: 0.14 * purse + 0.06 * Math.abs(wry),
    mouthY, mouthW: 2.38 + 0.14 * mouth + 0.2 * m + 0.16 * warm + 0.42 * open - 0.38 * purse, lipUp, lipDown, lipOut: 0.12 * mouth + 0.16 * purse + 0.1 * (1 - old), smile,
    sag: 0.9 * old + 0.3 * late, fold: 0.02 + 0.24 * old + 0.05 * middle + (0.085 - 0.015 * f) * mid + 0.05 * warm + 0.09 * open + 0.04 * (fat - 0.4), marionette: 0.14 * smoothstep(0.25, 1, old),
    bags: 0.02 + 0.03 * middle + 0.06 * mid * (0.5 + draw('bags')) + 0.2 * smoothstep(0.1, 0.9, old) * (0.6 + 0.8 * draw('bags')), tear: 0.16 * old ** 1.5 + 0.045 * mid, jowl: 0.42 * smoothstep(0.3, 1, old) * (0.5 + fat) + 0.1 * filled, frown: 0.12 * smoothstep(0.2, 0.9, old) + 0.05 * mid + 0.05 * keen,
    neckR: 4.05 + 1.7 * m + 0.7 * (fat - 0.4) - 0.5 * late,
  };
  const grown: Anatomy = {
    warm, keen, smile, mirrored: draw('looks away') < 0.4,
    sex, age, old, young, mid, late, gene, part, draw, form,
    yaw: 0.16 + 0.4 * draw('yaw'), pitch: 0.12 * (draw('pitch') - 0.45), roll: 6 * (draw('roll') - 0.5),
    eyeW: 1.6 + 0.09 * eyeSize - 0.02 * m + 0.07 * f,
    eyeUp: (0.78 + 0.09 * eyeSize - 0.12 * m + 0.08 * young) * (1 - 0.2 * old - 0.05 * mid - 0.1 * late) * (1.02 - 0.2 * keen),
    eyeDown: (0.42 + 0.05 * eyeSize) * (1.02 - 0.14 * warm - 0.12 * open - 0.12 * keen),
    slant: 0.1 + 0.16 * eyeSlant + 0.08 * f - 0.14 * old,
    lidShown: 0.4 - 0.12 * m - 0.1 * old - 0.06 * late + 0.16 * (draw('lid shown') - 0.5), hood: clamp(0.15 * m + 0.7 * old + 0.12 * mid + 0.3 * late + 0.3 * (draw('hood') - 0.5)),
    browY: -2.0 - 0.28 * f + 0.1 * m - 0.08 * brows + 0.25 * old * f + 0.12 * keen, browThick: (0.42 + 0.12 * brows + 0.26 * m) * (1 - 0.2 * late), browArch: 0.42 - 0.16 * brows - 0.2 * m,
    // In two out of three the first grey is there at forty-five.
    grey: Math.max(smoothstep(greyFrom, greyFrom + 38, age), 0.26 * smoothstep(34, 46, age) * smoothstep(0.3, 0.75, draw('first grey') + 0.3 * early)),
    // Even steps: a face changes every five years, and never by more than a third of the way.
    bald: end * clamp((age - lossFrom) / lossOver),
    glasses: draw('glasses') < 0.16 || (age >= 45 && draw('glasses') < 0.42),
    neck: 0.34 + 0.13 * m + 0.07 * (fat - 0.4) - 0.03 * smoothstep(70, 92, age), shoulders: 1.66 + 0.24 * m + 0.22 * (fat - 0.4) - 0.08 * old,
  };
  return isChild ? asChild(grown, exact) : grown;
}
