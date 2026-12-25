/** The typefaces: capitals made of measures (see `lettering.ts`), and letters made of one line, small ones too. */
import { latin } from './latin';
import { PLAIN, placeLetters, type Face } from '../lettering';
import { curve, handCut } from './pen';

export interface PlacedGlyph {
  letter: string;
  d: string;
  /** Drawn as a line this thick; filled where absent. */
  line?: number;
  square?: boolean;
  /** Grown by this much, to close the cuts between its strokes. */
  swell?: number;
  /** It has an accent, which reaches above the others. */
  marked?: boolean;
  x: number;
  width: number;
}

/** Measures of a face whose letters are one line of even thickness. */
interface LineFace {
  weight: number;
  /** Width of the round letters against their height. */
  round: number;
  /** Width of B, E, F, L, P, R, S against their height. */
  narrow: number;
  /** Height of the middle bar, from the top. */
  waist: number;
  space: number;
  square?: boolean;
}

const MEASURED: Record<string, Face & { cutBy?: number }> = {
  massiccio: { ...PLAIN, stem: 29, bar: 24, width: 1.12, space: 9 },
  grottesco: { ...PLAIN, stem: 21, bar: 18, width: 1, space: 14 },
  stretto: { ...PLAIN, stem: 20, bar: 16, width: 0.64, radius: 26, space: 13 },
  corsa: { ...PLAIN, stem: 28, bar: 21, radius: 26, width: 1, lean: 14, space: 10 },
  romano: { ...PLAIN, stem: 17, bar: 6.5, serif: 9, serifHeight: 4, bracket: 13, space: 16, width: 1.04 },
  didone: { ...PLAIN, stem: 23, bar: 4, serif: 9, serifHeight: 3.5, bracket: 0, space: 15, width: 1.05 },
  egizio: { ...PLAIN, stem: 21, bar: 15, serif: 9, serifHeight: 14, bracket: 5, space: 15, width: 1 },
  tecnico: { ...PLAIN, stem: 18, bar: 18, radius: 24, cut: true, width: 0.92, space: 14 },
  intaglio: { ...PLAIN, stem: 26, bar: 21, width: 0.86, radius: 34, space: 11, cutBy: 2.1 },
};

const LINES: Record<string, LineFace> = {
  tondo: { weight: 17, round: 1, narrow: 0.62, waist: 0.5, space: 13 },
  medio: { weight: 12.5, round: 1, narrow: 0.6, waist: 0.5, space: 18 },
  filo: { weight: 9.5, round: 1, narrow: 0.6, waist: 0.5, space: 24 },
  nastro: { weight: 10.5, round: 0.94, narrow: 0.6, waist: 0.5, space: 18, square: true },
  deco: { weight: 9, round: 1.02, narrow: 0.44, waist: 0.66, space: 20, square: true },
};

export const FACE_IDS = [...Object.keys(MEASURED), ...Object.keys(LINES)];
/** Only these have small letters; the others draw capitals. */
export const hasSmallLetters = (face: string) => LINES[face] !== undefined;

const r2 = (v: number) => Math.round(v * 100) / 100;
const j = (...parts: (string | number)[]) => parts.map((p) => (typeof p === 'number' ? r2(p) : p)).join(' ');

/** The line of a letter, and how far right its middle goes; from `h`, half a line in. */
function lineLetter(letter: string, f: LineFace): [d: string, right: number, sides: string] | null {
  const h = f.weight / 2;
  const [T, B] = [h, 100 - h];
  const H = B - T;
  const [R, N] = [(H * f.round) / 2, H * f.narrow];
  const M = T + H * f.waist;
  const L = h;
  // Small letters.
  const X = 34 + h;
  const r = (B - X) / 2;
  const cy = (B + X) / 2;
  const D = 128 - h;
  // A round end makes a dot of a point; a square one needs some length.
  const DOT = f.square === true ? f.weight * 0.9 : 0.1;
  const a = r * 0.84;
  const o = (cx: number) => j('M', cx - r, cy, 'A', r, r, '0 1 1', cx + r, cy, 'A', r, r, '0 1 1', cx - r, cy, 'Z');
  const on = (cx: number, cyy: number, rx: number, ry: number, deg: number) => {
    const t = (deg * Math.PI) / 180;
    return j(cx + rx * Math.cos(t), cyy + ry * Math.sin(t));
  };
  const arch = (x: number) => j('M', x, X + a, 'A', a, a, '0 0 1', x + 2 * a, X + a, 'V', B);
  const ess = (w: number, top: number, foot: number) => {
    const m = (top + foot) / 2 - (foot - top) * 0.02;
    const [ru, rl] = [(m - top) / 2, (foot - m) / 2];
    const cx = L + w / 2;
    const [au, al] = [w * 0.47, w * 0.5];
    return j('M', on(cx, top + ru, au, ru, -28), 'A', au, ru, '0 0 0', cx, top, 'A', au, ru, '0 0 0', cx, m,
      'A', al, rl, '0 0 1', cx, foot, 'A', al, rl, '0 0 1', on(cx, m + rl, al, rl, 152));
  };
  const bowl = (y0: number, y1: number, w: number) => {
    const b = (y1 - y0) / 2;
    return j('M', L, y0, 'H', L + w - b, 'A', b, b, '0 0 1', L + w - b, y1, 'H', L);
  };
  switch (letter) {
    case 'a': return [o(L + r) + j('M', L + 2 * r, X, 'V', B), L + 2 * r, 'rs'];
    case 'b': return [o(L + r) + j('M', L, T, 'V', B), L + 2 * r, 'sr'];
    case 'c': return [j('M', on(L + r, cy, r, r, -46), 'A', r, r, '0 1 0', on(L + r, cy, r, r, 46)), L + 1.75 * r, 'ro'];
    case 'd': return [o(L + r) + j('M', L + 2 * r, T, 'V', B), L + 2 * r, 'rs'];
    case 'e': return [j('M', L, cy, 'H', L + 2 * r, 'A', r, r, '0 1 0', on(L + r, cy, r, r, 48)), L + 2 * r, 'rr'];
    case 'f': return [j('M', L + 33, T, 'H', L + 28, 'A', 17, 17, '0 0 0', L + 11, T + 17, 'V', B, 'M', L, X, 'H', L + 30), L + 31, 'oo'];
    case 'g': return [o(L + r) + j('M', L + 2 * r, X, 'V', D - r, 'A', r, r, '0 0 1', on(L + r, D - r, r, r, 140)), L + 2 * r, 'rs'];
    case 'h': return [j('M', L, T, 'V', B) + arch(L), L + 2 * a, 'ss'];
    case 'i': return [j('M', L, X, 'V', B, 'M', L, T + 2, 'V', T + 2 + DOT), L, 'ss'];
    case 'j': return [j('M', L + 12, X, 'V', D - 16, 'A', 16, 16, '0 0 1', L - 4, D, 'M', L + 12, T + 2, 'V', T + 2 + DOT), L + 12, 'os'];
    case 'k': return [j('M', L, T, 'V', B, 'M', L + 1.55 * r, X, 'L', L, cy + 9, 'M', L + 0.6 * r, cy, 'L', L + 1.7 * r, B), L + 1.7 * r, 'sd'];
    case 'l': return [j('M', L, T, 'V', B), L, 'ss'];
    case 'm': return [j('M', L, X, 'V', B) + arch(L) + arch(L + 2 * a), L + 4 * a, 'ss'];
    case 'n': return [j('M', L, X, 'V', B) + arch(L), L + 2 * a, 'ss'];
    case 'o': return [o(L + r), L + 2 * r, 'rr'];
    case 'p': return [o(L + r) + j('M', L, X, 'V', D), L + 2 * r, 'sr'];
    case 'q': return [o(L + r) + j('M', L + 2 * r, X, 'V', D), L + 2 * r, 'rs'];
    case 'r': return [j('M', L, X, 'V', B, 'M', L, X + a, 'A', a, a, '0 0 1', on(L + a, X + a, a, a, -62)), L + 1.4 * a, 'so'];
    case 's': return [ess(r * 1.45, X, B), L + r * 1.45, 'rr'];
    case 't': return [j('M', L + 11, T + 12, 'V', B - 15, 'A', 15, 15, '0 0 0', L + 26, B, 'H', L + 30, 'M', L, X, 'H', L + 29), L + 30, 'oo'];
    case 'u': return [j('M', L, X, 'V', B - a, 'A', a, a, '0 0 0', L + 2 * a, B - a, 'M', L + 2 * a, X, 'V', B), L + 2 * a, 'ss'];
    case 'v': return [j('M', L, X, 'L', L + r * 0.92, B, 'L', L + r * 1.84, X), L + r * 1.84, 'dd'];
    case 'w': return [j('M', L, X, 'L', L + r * 0.75, B, 'L', L + r * 1.5, X, 'L', L + r * 2.25, B, 'L', L + r * 3, X), L + r * 3, 'dd'];
    case 'x': return [j('M', L, X, 'L', L + r * 1.7, B, 'M', L + r * 1.7, X, 'L', L, B), L + r * 1.7, 'dd'];
    case 'y': return [j('M', L, X, 'L', L + r * 0.92, B, 'M', L + r * 1.84, X, 'L', L + r * 0.5, D), L + r * 1.84, 'dd'];
    case 'z': return [j('M', L, X, 'H', L + r * 1.5, 'L', L, B, 'H', L + r * 1.5), L + r * 1.5, 'oo'];
    case 'A': {
      const w = H * 0.88 * Math.sqrt(f.round);
      const y = T + H * Math.max(0.64, f.waist + 0.06);
      const inset = ((B - y) / H) * (w / 2);
      return [j('M', L, B, 'L', L + w / 2, T, 'L', L + w, B, 'M', L + inset, y, 'H', L + w - inset), L + w, 'dd'];
    }
    case 'B': return [bowl(T, M, N * 0.94) + bowl(M, B, N) + j('M', L, T, 'V', B), L + N, 'sr'];
    case 'C': return [j('M', on(L + R, 50, R, H / 2, -45), 'A', R, H / 2, '0 1 0', on(L + R, 50, R, H / 2, 45)), L + 1.72 * R, 'ro'];
    case 'D': {
      const w = R * 1.7;
      return [j('M', L, T, 'V', B, 'H', L + w - H / 2, 'A', H / 2, H / 2, '0 0 0', L + w - H / 2, T, 'Z'), L + w, 'sr'];
    }
    case 'E': return [j('M', L + N, T, 'H', L, 'V', B, 'H', L + N, 'M', L, M, 'H', L + N * 0.88), L + N, 'so'];
    case 'F': return [j('M', L + N, T, 'H', L, 'V', B, 'M', L, M, 'H', L + N * 0.86), L + N, 'so'];
    case 'G': return [j('M', on(L + R, 50, R, H / 2, -45), 'A', R, H / 2, '0 1 0', L + 2 * R, 50, 'H', L + 1.1 * R), L + 2 * R, 'rs'];
    case 'H': return [j('M', L, T, 'V', B, 'M', L + H * 0.74, T, 'V', B, 'M', L, M, 'H', L + H * 0.74), L + H * 0.74, 'ss'];
    case 'I': return [j('M', L, T, 'V', B), L, 'ss'];
    case 'J': return [j('M', L + N * 0.8, T, 'V', B - 22, 'A', 22, 22, '0 0 1', on(L + N * 0.8 - 22, B - 22, 22, 22, 150)), L + N * 0.8, 'os'];
    case 'K': return [j('M', L, T, 'V', B, 'M', L + H * 0.64, T, 'L', L, M + 8, 'M', L + H * 0.2, M - 7, 'L', L + H * 0.7, B), L + H * 0.7, 'sd'];
    case 'L': return [j('M', L, T, 'V', B, 'H', L + N * 0.95), L + N * 0.95, 'so'];
    case 'M': return [j('M', L, B, 'V', T, 'L', L + H * 0.46, B - H * 0.2, 'L', L + H * 0.92, T, 'V', B), L + H * 0.92, 'ss'];
    case 'N': return [j('M', L, B, 'V', T, 'L', L + H * 0.78, B, 'V', T), L + H * 0.78, 'ss'];
    case 'O': return [j('M', L, 50, 'A', R, H / 2, '0 1 1', L + 2 * R, 50, 'A', R, H / 2, '0 1 1', L, 50, 'Z'), L + 2 * R, 'rr'];
    case 'P': return [bowl(T, M + 5, N) + j('M', L, T, 'V', B), L + N, 'so'];
    case 'Q': return [`${lineLetter('O', f)![0]}${j('M', L + 1.2 * R, 50 + H * 0.24, 'L', L + 1.95 * R, B)}`, L + 2 * R, 'rr'];
    case 'R': return [bowl(T, M + 3, N) + j('M', L, T, 'V', B, 'M', L + N * 0.42, M + 3, 'L', L + N * 1.04, B), L + N * 1.04, 'sd'];
    case 'S': return [ess(N * 1.02, T, B), L + N * 1.02, 'rr'];
    case 'T': return [j('M', L, T, 'H', L + H * 0.74, 'M', L + H * 0.37, T, 'V', B), L + H * 0.74, 'oo'];
    case 'U': {
      const b = H * 0.37;
      return [j('M', L, T, 'V', B - b, 'A', b, b, '0 0 0', L + 2 * b, B - b, 'V', T), L + 2 * b, 'ss'];
    }
    case 'V': return [j('M', L, T, 'L', L + H * 0.42, B, 'L', L + H * 0.84, T), L + H * 0.84, 'dd'];
    case 'W': return [j('M', L, T, 'L', L + H * 0.32, B, 'L', L + H * 0.64, T, 'L', L + H * 0.96, B, 'L', L + H * 1.28, T), L + H * 1.28, 'dd'];
    case 'X': return [j('M', L, T, 'L', L + H * 0.74, B, 'M', L + H * 0.74, T, 'L', L, B), L + H * 0.74, 'dd'];
    case 'Y': return [j('M', L, T, 'L', L + H * 0.39, M + 2, 'L', L + H * 0.78, T, 'M', L + H * 0.39, M + 2, 'V', B), L + H * 0.78, 'dd'];
    case 'Z': return [j('M', L, T, 'H', L + H * 0.68, 'L', L, B, 'H', L + H * 0.68), L + H * 0.68, 'oo'];
    case '0': { const w = R * 0.76; return [j('M', L, 50, 'A', w, H / 2, '0 1 1', L + 2 * w, 50, 'A', w, H / 2, '0 1 1', L, 50, 'Z'), L + 2 * w, 'rr']; }
    case '1': return [j('M', L, T + H * 0.22, 'L', L + H * 0.26, T, 'V', B), L + H * 0.26, 'os'];
    case '2': { const q = H * 0.29; return [j('M', on(L + q, T + q, q, q, 200), 'A', q, q, '0 0 1', on(L + q, T + q, q, q, 38), 'L', L, B, 'H', L + 2.05 * q), L + 2.05 * q, 'ro']; }
    case '3': { const [u, w] = [H * 0.24, H * 0.27]; return [j('M', on(L + w, T + u, u, u, 205), 'A', u, u, '0 1 1', L + w, T + 2 * u, 'A', w, H / 2 - u, '0 1 1', on(L + w, B - H / 2 + u, w, H / 2 - u, 155)), L + 2 * w, 'or']; }
    case '4': return [j('M', L + H * 0.62, B - H * 0.24, 'H', L, 'L', L + H * 0.44, T, 'V', B), L + H * 0.62, 'do'];
    case '5': { const q = H * 0.31; return [j('M', L + 1.8 * q, T, 'H', L + q * 0.35, 'L', L + q * 0.2, B - 1.85 * q, 'A', q, q, '0 1 1', on(L + q, B - q, q, q, 155)), L + 2 * q, 'rr']; }
    case '6': { const q = H * 0.31; return [j('M', L + 1.45 * q, T, 'L', on(L + q, B - q, q, q, 205), 'A', q, q, '0 1 1', on(L + q, B - q, q, q, 204), 'Z'), L + 2 * q, 'rr']; }
    case '7': return [j('M', L, T, 'H', L + H * 0.6, 'L', L + H * 0.18, B), L + H * 0.6, 'od'];
    case '8': { const [u, w] = [H * 0.23, H * 0.27]; return [j('M', L + w, T + 2 * u, 'A', u, u, '0 1 1', L + w + 0.01, T + 2 * u, 'A', w, H / 2 - u, '0 1 1', L + w, T + 2 * u, 'Z'), L + 2 * w, 'rr']; }
    case '9': { const q = H * 0.31; return [j('M', L + 0.55 * q, B, 'L', on(L + q, T + q, q, q, 25), 'A', q, q, '0 1 1', on(L + q, T + q, q, q, 24), 'Z'), L + 2 * q, 'rr']; }
    case '&': return [curve(`${L + 62},${B} ${L + 14},${T + 26} ${L + 28},${T} ${L + 42},${T + 20} ${L},${B - 22} ${L + 24},${B} ${L + 62},${M + 6}`), L + 62, 'rd'];
    case '-': return [j('M', L, 56, 'H', L + 24), L + 24, 'oo'];
    case '.': return [j('M', L, B, 'V', B + 0.1), L, 'oo'];
    case '’': return [j('M', L + 4, T, 'L', L, T + 18), L + 4, 'oo'];
    case ' ': return ['', L + 14, 'oo'];
    default: return null;
  }
}

const GAP: Record<string, number> = { s: 0.62, r: 0.4, d: 0.12, o: 0.18 };
const KERN: Record<string, number> = { AV: 14, VA: 14, AT: 14, TA: 14, AY: 14, YA: 14, LT: 14, LV: 14, LY: 14, PA: 12, FA: 11, To: 14, Ta: 14, Te: 14, Va: 10, Ve: 10, Vo: 10, rt: 3 };

function setLines(text: string, f: LineFace, spacing: number): { glyphs: PlacedGlyph[]; width: number } {
  const glyphs: PlacedGlyph[] = [];
  let x = 0;
  let before: { letter: string; sides: string } | null = null;
  for (const letter of text) {
    const made = lineLetter(letter, f);
    if (made === null) continue;
    const [d, right, sides] = made;
    if (before !== null) x += spacing + f.space * (GAP[before.sides[1]!]! + GAP[sides[0]!]!) - (KERN[before.letter + letter] ?? 0);
    const width = right + f.weight / 2;
    if (d !== '') glyphs.push({ letter, d, line: f.weight, ...(f.square === true ? { square: true } : {}), x, width });
    x += width;
    before = { letter, sides };
  }
  return { glyphs, width: x };
}

/** Signs over a letter, on a letter 100 wide around zero; thin at one end where the face has thin strokes. */
const MARKS: Record<string, [x0: number, y0: number, x1: number, y1: number][]> = {
  '\u0300': [[-20, -34, 6, -14]], '\u0301': [[20, -34, -6, -14]], '\u0302': [[-22, -14, 0, -33], [0, -33, 22, -14]], '\u0308': [[-17, -22, -17, -22], [17, -22, 17, -22]], '\u0303': [[-22, -20, 0, -27], [0, -27, 22, -20]],
};
const isMark = (c: string) => /\p{M}/u.test(c);

/** Small letters that stay low, whose accent does too. */
const LOW = 'aceimnorsuvwxyz';

function marked(g: PlacedGlyph, marks: string, thick: number, lean: number): PlacedGlyph {
  const low = g.line !== undefined && LOW.includes(g.letter);
  const [cx, dy] = [g.width / 2 + lean * (low ? 0.8 : 1.15), low ? 34 : 0];
  const strokes = [...marks].flatMap((m) => MARKS[m] ?? []);
  if (strokes.length === 0) return g;
  // An i loses its dot under an accent.
  const body = g.letter === 'i' && low ? g.d.split('M').slice(0, 2).join('M') : g.d;
  const added = strokes.map(([x0, y0, x1, y1]) => {
    if (g.line !== undefined) return `M${r2(cx + x0)} ${r2(y0 + dy)}L${r2(cx + x1)} ${r2(y1 + dy + 0.1)}`;
    const long = Math.hypot(x1 - x0, y1 - y0);
    const [nx, ny] = long === 0 ? [0, thick / 2] : [(-(y1 - y0) / long) * (thick / 2), ((x1 - x0) / long) * (thick / 2)];
    if (long === 0) return `M${r2(cx + x0 - thick / 2)} ${y0 - thick / 2}H${r2(cx + x0 + thick / 2)}V${y0 + thick / 2}H${r2(cx + x0 - thick / 2)}Z`;
    return `M${r2(cx + x0 + nx)} ${r2(y0 + ny)}L${r2(cx + x1 + nx * 0.6)} ${r2(y1 + ny * 0.6)}L${r2(cx + x1 - nx * 0.6)} ${r2(y1 - ny * 0.6)}L${r2(cx + x0 - nx)} ${r2(y0 - ny)}Z`;
  });
  return { ...g, d: body + added.join(''), marked: true };
}

/** The letters of a text one after the other, 100 high, the first one at zero. Accents stand above. */
export function setText(written: string, face: string, spacing = 0): { glyphs: PlacedGlyph[]; width: number } {
  const text = latin(written).normalize('NFD').replace(/['`‘]/g, '’');
  const set = setBare(text.replace(/\p{M}/gu, ''), face, spacing);
  if (!/\p{M}/u.test(text)) return set;
  const measured = LINES[face] === undefined ? MEASURED[face] ?? MEASURED.grottesco! : undefined;
  const lean = measured === undefined ? 0 : Math.tan((measured.lean * Math.PI) / 180) * 24;
  // The letters that were drawn come in the order they were written; signs no face has are skipped in both.
  let next = 0;
  let last: number | null = null;
  const signs = new Map<number, string>();
  for (const c of measured === undefined ? text : text.toLocaleUpperCase('it')) {
    if (isMark(c)) { if (last !== null) signs.set(last, (signs.get(last) ?? '') + c); continue; }
    last = set.glyphs[next]?.letter === c ? next++ : null;
  }
  return { ...set, glyphs: set.glyphs.map((g, i) => (signs.has(i) ? marked(g, signs.get(i)!, Math.max(9, (measured?.stem ?? 0) * 0.72), lean) : g)) };
}

function setBare(text: string, face: string, spacing: number): { glyphs: PlacedGlyph[]; width: number } {
  const line = LINES[face];
  if (line !== undefined) return setLines(text, line, spacing);
  const measured = MEASURED[face] ?? MEASURED.grottesco!;
  const { letters, width } = placeLetters(text.toLocaleUpperCase('it'), measured);
  const by = measured.cutBy;
  return {
    glyphs: letters.map((l, i) => ({
      letter: l.letter, x: l.x + i * spacing, width: l.width,
      d: by === undefined ? l.d : handCut(l.d, l.letter.charCodeAt(0) + i * 7, by, 40),
      ...(by === undefined ? {} : { swell: 1.6 }),
    })),
    width: width + Math.max(0, letters.length - 1) * spacing,
  };
}
