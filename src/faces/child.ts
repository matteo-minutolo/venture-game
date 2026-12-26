/**
 * Who is under eighteen: the same person as at twenty, not yet grown. The skull is nearly as large as it will be, the face under it still short and round, the nose small, the eyes
 * large; year by year it comes to the measures of the grown face. From eighteen on nothing here is asked, and a face is what it has always been.
 */
import { smoothstep } from './anatomy';
import type { Anatomy, Sex } from './anatomy';
import type { CutName } from './hairdo';

export const OF_AGE = 18;

/** How far from grown: 1 at birth, six tenths at six, nothing at eighteen. Fast at first, then slowly, as children do. */
export const childhood = (years: number): number => (years >= OF_AGE ? 0 : (1 - Math.max(0, years) / OF_AGE) ** 1.2);
/** How much of what makes the face of a man is there: it comes from twelve on. */
export const grownMan = (years: number): number => (years >= OF_AGE ? 1 : 0.85 * smoothstep(11, 18, years));

/** From the measures at twenty to those of `years`; `grown` was worked out without what only a man has. */
export function asChild(grown: Anatomy, years: number): Anatomy {
  const c = childhood(years), g = grown.form, baby = smoothstep(3, 0, years);
  const chinY = g.chinY - 3.3 * c, low = chinY / g.chinY;
  const noseY = g.noseY - 1.35 * c, lipUp = g.lipUp * (1 - 0.14 * c), lipDown = g.lipDown * (1 - 0.14 * c);
  return {
    ...grown, age: years, child: c, old: 0, mid: 0, late: 0, young: 1, grey: 0, bald: 0,
    form: {
      ...g, low, old: 0, chinY, noseY, lipUp, lipDown, fat: g.fat + 0.5 * c + 0.25 * baby, gaunt: g.gaunt * (1 - c),
      cheek: g.cheek - 0.1 * c, jaw: g.jaw - 0.35 * c, gonion: g.gonion * low, chinW: g.chinW * (1 - 0.35 * c), chinOut: g.chinOut - 0.55 * c - 0.2 * baby, brow: g.brow * (1 - 0.8 * c),
      eyeX: g.eyeX - 0.16 * c, noseOut: g.noseOut - 1.35 * c, noseW: g.noseW * (1 - 0.24 * c), bridge: g.bridge * (1 - 0.12 * c), hump: g.hump * (1 - c) - 0.35 * c, tipR: g.tipR * (1 - 0.16 * c),
      mouthY: noseY + (chinY - noseY) * 0.36, mouthW: g.mouthW * (1 - 0.27 * c), smile: g.smile * (1 - 0.35 * c),
      wry: g.wry * (1 - c), gap: years < 3 ? 0 : g.gap * (1 - 0.35 * c), tight: g.tight * (1 - c),
      fold: g.fold * (1 - c), marionette: 0, bags: g.bags * (1 - c), tear: 0, jowl: 0, frown: 0, neckR: g.neckR * (1 - 0.34 * c),
    },
    pitch: grown.pitch * (1 - baby), eyeW: grown.eyeW * (1 - 0.03 * c), eyeUp: grown.eyeUp + 0.2 * c, eyeDown: grown.eyeDown + 0.13 * c, slant: grown.slant * (1 - 0.4 * c),
    lidShown: grown.lidShown * (1 - 0.35 * c), hood: grown.hood * (1 - 0.8 * c), browY: grown.browY - 0.18 * c, browThick: grown.browThick * (years < 1 ? 0.2 : 1 - 0.42 * c - 0.2 * baby),
    glasses: years >= 7 && grown.draw('glasses') < 0.16,
    neck: grown.neck * (1 - 0.18 * c), shoulders: grown.shoulders * (1 - 0.1 * c),
  };
}

/** Below this, in the measures of the clothes, a small body is drawn out as far as the edge of the picture. */
const CHEST = 2.4;
/** Where a point of the clothes goes on a body that is smaller, and nearer to the chin. */
export function bodyOf(c: number, up: number): (x: number, y: number) => readonly [number, number] {
  const size = 1 - 0.27 * c, raised = up + 0.42 * c + 0.12 * smoothstep(0.85, 1, c), chest = 1.5 + size * (CHEST - 1.5) - raised, foot = 3.45 - up, long = (foot - chest) / (3.4 - CHEST);
  return (x, y) => [size * x, y < CHEST ? 1.5 + size * (y - 1.5) - raised : chest + long * (y - CHEST)];
}

/** What a child wears, as a place on the scale of everyday clothes: something else every three years, and never what is worn to work. */
export function childGarment(a: Anatomy): number {
  if (a.age < 2) return 0.95;
  const u = a.draw('child garment', Math.floor(a.age / 3));
  return u < 0.4 ? 0.95 : u < 0.68 ? 0.45 : u < 0.84 ? 0.2 : 0.3;
}

const PLAIN_CUT: Partial<Record<CutName, CutName>> = { shorn: 'crop', back: 'side', quiff: 'side', thin: 'side', topknot: 'curtain', long: 'nape', chignon: 'tail', highBun: 'tail', crown: 'tail', veil: 'tail' };
const SHORTER: Partial<Record<CutName, CutName>> = { longSide: 'lob', longBack: 'tail', lob: 'bob' };
/** The cut they will wear, made simple and as short as that age has it; `coiled` hair is never combed. */
export function childCut(own: CutName, sex: Sex, years: number, coiled: boolean): CutName {
  if (years < 2) return 'shorn';
  if (coiled) return years < 5 ? (sex === 'f' ? 'afro' : 'fade') : own === 'shorn' || own === 'chignon' || own === 'crown' || own === 'veil' ? (sex === 'f' ? 'puff' : 'fade') : own;
  if (years < 4) return sex === 'f' ? 'pixie' : 'crop';
  const plain = PLAIN_CUT[own] ?? own;
  return years < 10 ? SHORTER[plain] ?? plain : plain;
}
