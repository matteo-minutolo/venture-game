/** Colours by hue, strength and lightness: how a drawing is given another colour, and how a set of colours is made from one. */
import { channels, contrast } from '../colours';

export interface Shade { h: number; s: number; l: number }

export function shadeOf(hex: string): Shade {
  const [r, g, b] = channels(hex).map((v) => v / 255) as [number, number, number];
  const [high, low] = [Math.max(r, g, b), Math.min(r, g, b)];
  const [l, d] = [(high + low) / 2, high - low];
  if (d === 0) return { h: 0, s: 0, l };
  const h = high === r ? ((g - b) / d + 6) % 6 : high === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s: d / (1 - Math.abs(2 * l - 1)), l };
}

export function hexOf({ h, s, l }: Shade): string {
  const [ss, ll] = [Math.max(0, Math.min(1, s)), Math.max(0, Math.min(1, l))];
  const a = ss * Math.min(ll, 1 - ll);
  return `#${[0, 8, 4].map((n) => {
    const k = (n + (((h % 360) + 360) % 360) / 30) % 12;
    return Math.round((ll - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255).toString(16).padStart(2, '0');
  }).join('')}`;
}

/** Grey, white or black: near black the strength of a colour says nothing. */
export const isPlain = ({ s, l }: Shade) => s < 0.15 || l < 0.1;
const isNeutral = ({ s, l }: Shade) => s < 0.12 || l < 0.13 || l > 0.94;
const between = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));

/**
 * A drawing in another colour: its strong colours turn towards the one given, each as light or dark as it was, while
 * white, black and what is far from the main colour, like a beak or a gem, stay as they are.
 */
export function tinted(inks: readonly string[], colour: string): string[] {
  const to = shadeOf(colour);
  const from = inks.map(shadeOf);
  const main = from.reduce<Shade | null>((a, b) => (isNeutral(b) || (a !== null && a.s * (1 - Math.abs(a.l - 0.5)) >= b.s * (1 - Math.abs(b.l - 0.5))) ? a : b), null);
  const isGrey = isPlain(to);
  if (main === null) {
    // Nothing to turn: the first colour takes the new one, lit as it was if it can be seen so.
    return inks.map((ink, i) => (i === 0 ? hexOf({ ...to, l: between(to.l, 0.5, 0.95) }) : ink));
  }
  return inks.map((ink, i) => {
    const own = from[i]!;
    if (isNeutral(own)) return ink;
    let away = own.h - main.h;
    if (away > 180) away -= 360;
    if (away < -180) away += 360;
    if (Math.abs(away) > 55 && i > 0) return ink;
    const l = own.l + (isGrey ? (to.l - main.l) * 0.7 : (between(to.l, 0.4, 0.75) - main.l) * 0.5);
    return hexOf({ h: to.h + away * 0.45, s: isGrey ? to.s : own.s * 0.5 + to.s * 0.5, l: between(l, 0.12, 0.93) });
  });
}

/** The same colour as somebody else would have mixed it: a little warmer or colder, stronger or lighter. */
export function varied(hex: string, at: (i: number) => number): string {
  const { h, s, l } = shadeOf(hex);
  if (s < 0.12) return hexOf({ h: at(0) * 360, s: s + at(1) * 0.05, l: between(l + (at(2) - 0.5) * 0.06, 0.05, 0.98) });
  return hexOf({ h: h + (at(0) - 0.5) * 26, s: between(s + (at(1) - 0.5) * 0.24, 0.3, 0.95), l: between(l + (at(2) - 0.5) * 0.12, 0.1, 0.9) });
}

/** A whole drawing in slightly other inks, all moved the same way so that they still go together. */
export function reinked(inks: readonly string[], at: (i: number) => number): string[] {
  const [turn, strength, light] = [(at(0) - 0.5) * 22, (at(1) - 0.5) * 0.2, (at(2) - 0.5) * 0.08];
  return inks.map((ink) => {
    const own = shadeOf(ink);
    return isNeutral(own) ? ink : hexOf({ h: own.h + turn, s: between(own.s + strength, 0.15, 1), l: between(own.l + light, 0.14, 0.92) });
  });
}

/** The colours one composition is made with, all from one. */
export interface Scheme {
  /** Bright enough for the dark of the game. */
  main: string;
  /** For grounds. */
  field: string;
  /** Nearly black, for outlines and the ink of engravings. */
  deep: string;
  /** Nearly white, for letters. */
  light: string;
  /** Something else beside the main one. */
  accent: string;
  /** Gold, silver or copper, whichever goes with it. */
  metal: string;
}

/** Gold, silver and copper of coats of arms and of the twenties. */
export const METALS = ['#e6c884', '#dfe6ea', '#e8b9a0'];

/** `at`, from 0 to 1, chooses among the accents that go with the colour. */
export function schemeOf(colour: string, at: number): Scheme {
  const own = shadeOf(colour);
  const { h, l } = own;
  const s = isPlain(own) ? 0 : own.s;
  const strong = s < 0.12 ? s : between(s, 0.42, 0.9);
  // Yellows and greens look brighter than blues and reds as light as they are.
  const bright = h > 40 && h < 190 ? 0.52 : h > 205 && h < 300 ? 0.69 : 0.62;
  const away = [180, 150, 205, 38, -38][Math.floor(at * 5)] ?? 180;
  const accent = s < 0.12 ? METALS[Math.floor(at * 3)]! : hexOf({ h: h + away, s: 0.78, l: 0.62 });
  return {
    main: s < 0.12 ? hexOf({ h, s, l: between(l, 0.72, 0.96) }) : hexOf({ h, s: strong, l: between(l, bright, 0.74) }),
    field: s < 0.12 && l > 0.8 ? '#f4efe4' : hexOf({ h, s: s < 0.12 ? s : between(s, 0.4, 0.78), l: s < 0.12 ? between(l, 0.16, 0.42) : between(l, 0.27, 0.4) }),
    deep: hexOf({ h: s < 0.12 ? 215 : h, s: s < 0.12 ? 0.2 : 0.45, l: 0.13 }),
    light: hexOf({ h: s < 0.12 ? 40 : h, s: 0.5, l: 0.95 }),
    accent,
    metal: s < 0.12 ? METALS[Math.floor(at * 3)]! : h > 170 && h < 300 && at > 0.5 ? METALS[1]! : at > 0.86 ? METALS[2]! : METALS[0]!,
  };
}

/** Whichever of these is best read on a ground. */
export const bestOn = (ground: string, ...colours: string[]): string => colours.reduce((a, b) => (contrast(b, ground) > contrast(a, ground) + 0.01 ? b : a));
