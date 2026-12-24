/** What makes a logo valid, and how to put right one that is not. */
import { contrast, distance, GAME_BACKGROUNDS, isColour, SWATCHES } from './colours';
import { LETTERS } from './lettering';
import { SHAPES } from './shapes';
import { isSymbolId } from './symbols';
import { FACE_IDS, LAYOUT_IDS, SHAPE_IDS } from './types';
import type { LayoutId, Logo, ShapeId } from './types';

export const TEXT_MAX = 12;
/** Letters that fit beside a symbol. */
export const BESIDE_MAX = 3;
/** Least contrast between the two colours, that of the guidelines for signs and large letters. */
export const MIN_CONTRAST = 3;

export const showsLetters = (layout: LayoutId) => layout !== 'symbol';
export const showsSymbol = (layout: LayoutId) => layout !== 'letters';

/** The most letters a layout has room for. */
export const textMaxOf = (layout: LayoutId) => (layout === 'beside' ? BESIDE_MAX : TEXT_MAX);

export function fitsShape(layout: LayoutId, shape: ShapeId): boolean {
  const { band, open } = SHAPES[shape];
  if (layout === 'band') return band === true;
  return layout !== 'backdrop' || open !== true;
}

/** Turns what somebody typed into letters that can be drawn: capitals, without accents. */
export function cleanText(typed: string, max = TEXT_MAX): string {
  return [...typed.normalize('NFD').replace(/['`‘]/g, '’').toUpperCase()]
    .filter((c) => LETTERS.includes(c))
    .join('')
    .replace(/ +/g, ' ')
    .trim()
    .slice(0, max)
    .trim();
}

const seenOnGame = (colour: string) => GAME_BACKGROUNDS.every((b) => contrast(colour, b) >= MIN_CONTRAST);

export function isReadableGround(ground: string, shape: ShapeId): boolean {
  return SHAPES[shape].open !== true || seenOnGame(ground);
}

export function isReadableInk(ink: string, ground: string, shape: ShapeId): boolean {
  return SHAPES[shape].open === true ? seenOnGame(ink) : contrast(ink, ground) >= MIN_CONTRAST;
}

/** The logo in some data that may be damaged, or null. */
export function readLogo(data: unknown): Logo | null {
  if (typeof data !== 'object' || data === null) return null;
  const { shape, symbol, text, face, ground, ink, layout } = data as Record<keyof Logo, unknown>;
  const isOneOf = <T extends string>(ids: readonly T[], x: unknown): x is T => (ids as readonly unknown[]).includes(x);
  if (!isOneOf(SHAPE_IDS, shape) || !isOneOf(FACE_IDS, face) || !isOneOf(LAYOUT_IDS, layout) || !isSymbolId(symbol)) return null;
  if (!isColour(ground) || !isColour(ink) || !isReadableGround(ground, shape) || !isReadableInk(ink, ground, shape)) return null;
  if (typeof text !== 'string' || cleanText(text, textMaxOf(layout)) !== text) return null;
  if (!fitsShape(layout, shape) || (showsLetters(layout) && text === '')) return null;
  return { shape, symbol, text, face, ground, ink, layout };
}

function nearest(to: string, isFine: (colour: string) => boolean): string {
  return Object.values<string>(SWATCHES).filter(isFine).sort((a, b) => distance(a, to) - distance(b, to))[0]!;
}

/**
 * After one part has changed, the others brought to go with it: a layout the shape has room for,
 * and the nearest colours that can be read. Never touches a logo that is already right, nor adds missing letters.
 */
export function settleLogo(logo: Logo): Logo {
  const layout = fitsShape(logo.layout, logo.shape) ? logo.layout : 'above';
  const ground = isReadableGround(logo.ground, logo.shape)
    ? logo.ground : nearest(logo.ground, (c) => isReadableGround(c, logo.shape));
  const ink = isReadableInk(logo.ink, ground, logo.shape)
    ? logo.ink : nearest(logo.ink, (c) => isReadableInk(c, ground, logo.shape));
  return { ...logo, layout, ground, ink, text: logo.text.slice(0, textMaxOf(layout)).trim() };
}
