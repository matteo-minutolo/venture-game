/** Turns a logo into the paths to draw, in a square of 100 by 100. Nothing here depends on the browser. */
import { contrast, GAME_BACKGROUNDS, mix } from './colours';
import { circle, rect } from './geometry';
import { CAP, isElegant, typeset } from './lettering';
import { SHAPES } from './shapes';
import { isSymbolId, SYMBOLS } from './symbols';
import type { Layer } from './symbols';
import type { FaceId, Logo } from './types';

export interface Part {
  d: string;
  colour: string;
  /** Drawn as a line this thick. */
  line?: number;
  /** Also drawn around with a line this thick, besides being filled. */
  swell?: number;
  square?: boolean;
  /** Made of strokes laid over one another; everything else has its holes cut by the even-odd rule. */
  letters?: boolean;
  /** Moved and scaled before being drawn: x, y, scale. */
  place?: [number, number, number];
  /** Cut along the edge of the shape. */
  clipped?: boolean;
}

type Box = readonly [number, number, number, number];

/** Below this contrast with the game the edge of a shape would be lost, and is lit. */
const EDGE_CONTRAST = 1.45;
const round = (x: number) => Math.round(x * 1000) / 1000;

/** The colours a logo is drawn with, all from its two. `grounds` are those that symbol and letters are seen on. */
export function paletteOf({ shape, ground, ink, layout }: Logo): {
  grounds: string[]; tone: string; soft: string; ghost: string; ink: string;
} {
  if (SHAPES[shape].open === true) {
    return { grounds: [...GAME_BACKGROUNDS], tone: ground, soft: ground, ghost: ground, ink };
  }
  // Away from the ink, so that letters are read even better on it.
  const lightInk = contrast(ink, '#000000') > contrast(ground, '#000000');
  const tone = mix(ground, lightInk ? '#000000' : '#ffffff', lightInk ? 0.2 : 0.38);
  // The symbol behind the letters: nearer to the ground, for the same reason.
  const ghost = mix(ground, lightInk ? '#000000' : '#ffffff', lightInk ? 0.28 : 0.45);
  const grounds = [ground];
  if (SHAPES[shape].tone !== undefined) grounds.push(tone);
  if (layout === 'backdrop') grounds.push(ghost);
  return { grounds, tone, soft: mix(ink, ground, 0.42), ghost, ink };
}

function drawLayers(layers: readonly Layer[], [x, y, w, h]: Box, full: string, soft: string): Part[] {
  const size = Math.min(w, h);
  const place: Part['place'] = [round(x + (w - size) / 2), round(y + (h - size) / 2), round(size / 100)];
  return layers.map((layer) => ({
    d: layer.d, colour: layer.soft === true ? soft : full, place,
    ...(layer.line === undefined ? {} : { line: layer.line }), ...(layer.square === true ? { square: true } : {}),
  }));
}

/** A text over one line or two, as big as its box allows. */
function drawText(lines: string[], face: FaceId, [x, y, w, h]: Box, colour: string): Part[] {
  const set = lines.map((line) => typeset(line, face));
  const gap = CAP * 0.3;
  const widest = Math.max(...set.map((s) => s.width));
  if (widest === 0) return [];
  const scale = Math.min(w / widest, h / (lines.length * (CAP + gap) - gap));
  const top = y + (h - (lines.length * (CAP + gap) - gap) * scale) / 2;
  return set.map(({ d, width, swell }, i) => ({
    d, colour, letters: true, ...(swell > 0 ? { swell } : {}),
    place: [round(x + (w - width * scale) / 2), round(top + i * (CAP + gap) * scale), round(scale)],
  }));
}

/** In two lines where there is a space to break at and one line would be small. */
function linesOf(text: string): string[] {
  const at = text.indexOf(' ');
  return at > 0 && text.length > 4 ? [text.slice(0, at), text.slice(at + 1)] : [text];
}

/** What is left of a text where there is no room for all of it. */
export function initialsOf(text: string): string {
  if (text.length <= 3) return text;
  return text.split(' ').map((word) => word[0]).join('').slice(0, 2);
}

function grow([x, y, w, h]: Box, by: number): Box {
  return [x - (w * (by - 1)) / 2, y - (h * (by - 1)) / 2, w * by, h * by];
}

/** A long name on one line, which alone would leave the shape empty: each kind of face fills it in its own way. */
function drawName(name: string, face: FaceId, box: Box, ink: string, soft: string): Part[] {
  const [x, y, w, h] = grow(box, 1.1);
  if (isElegant(face)) {
    return [
      ...drawText([name[0]!], face, [x, y + h * 0.04, w, h * 0.52], soft),
      ...drawText([name], face, [x, y + h * 0.68, w, h * 0.24], ink),
    ];
  }
  const parts = drawText([name], face, [x, y + h * 0.2, w, h * 0.6], ink);
  const height = parts[0]!.place![2] * CAP;
  const [mid, off] = [y + h / 2, height / 2 + 9];
  const bars = ['linear', 'rounded', 'technical'].includes(face)
    ? rect(x, mid + off, w * 0.38, 5, 2.5)
    : rect(x, mid - off - 6, w, 6) + rect(x, mid + off, w, 6);
  return [{ d: bars, colour: soft }, ...parts];
}

/** How much a thin face is thickened at small sizes. */
const COMPACT_SWELL = 5;

function drawLetters(text: string, face: FaceId, box: Box, ink: string, soft: string, compact: boolean): Part[] {
  const [x, y, w, h] = box;
  const lines = compact ? [initialsOf(text)] : linesOf(text);
  if (lines.length > 1) return drawText(lines, face, [x - w * 0.05, y + h * 0.14, w * 1.1, h * 0.72], ink);
  if (lines[0]!.length > 3) return drawName(lines[0]!, face, box, ink, soft);
  // One letter alone may be as tall as the box; more of them reach its sides first.
  const tall = lines[0]!.length === 1 ? 0.88 : 0.8;
  const parts = drawText(lines, face, [x - w * 0.03, y + (h * (1 - tall)) / 2, w * 1.06, h * tall], ink);
  return compact && face === 'fine' ? parts.map((part) => ({ ...part, swell: COMPACT_SWELL })) : parts;
}

/** `compact` is for sizes of a line of text: the one thing that tells the logo from the others, larger. */
export function composeLogo(logo: Logo, compact: boolean): Part[] {
  const { shape: shapeId, text, face, ground } = logo;
  const shape = SHAPES[shapeId];
  const { tone, soft, ghost, ink } = paletteOf(logo);
  const symbol = isSymbolId(logo.symbol) ? SYMBOLS[logo.symbol] : [];
  const parts: Part[] = [];

  if (shape.d !== null) {
    parts.push({ d: shape.d, colour: ground });
    if (shape.tone !== undefined) parts.push({ d: shape.tone, colour: tone });
    // Under the edge, which it would cover.
    if (logo.layout === 'backdrop' && !compact) {
      parts.push(...drawLayers(symbol, [-6, -6, 112, 112], ghost, ghost).map((part) => ({ ...part, clipped: true })));
    }
    if (shape.open !== true && contrast(ground, GAME_BACKGROUNDS[0]) < EDGE_CONTRAST) {
      parts.push({ d: shape.d, colour: mix(ground, ink, 0.4), line: compact ? 3 : 2 });
    }
    if (shape.trim !== undefined && !compact) parts.push({ d: shape.trim, colour: soft, line: 2 });
  }

  const box = compact ? grow(shape.box, shape.d === null ? 1.06 : 1.14) : shape.box;
  const [x, y, w, h] = box;
  const layout = compact ? { symbol: 'symbol', above: 'symbol', band: 'symbol', letters: 'letters', beside: 'letters', backdrop: 'letters' }[logo.layout] : logo.layout;
  switch (layout) {
    case 'symbol':
      parts.push(...drawLayers(symbol, box, ink, soft));
      break;
    case 'letters':
      if (shape.d === null && text.length <= 3) {
        // With no shape around them, letters alone would say nothing of the second colour.
        parts.push(...drawLetters(text, face, [x, y - 4, w, h * 0.86], ink, soft, compact));
        parts.push({ d: rect(x + 4, y + h * 0.87, w - 8, 9), colour: ground });
      } else parts.push(...drawLetters(text, face, box, ink, soft, compact));
      break;
    case 'above': {
      const long = text.length > 3;
      parts.push(...drawLayers(symbol, [x, y - h * 0.04, w, h * (long ? 0.68 : 0.62)], ink, soft));
      parts.push(...drawText([text], face, [x - w * 0.02, y + h * (long ? 0.76 : 0.7), w * 1.04, h * (long ? 0.24 : 0.3)], ink));
      break;
    }
    case 'beside':
      parts.push(...drawLayers(symbol, [x - w * 0.05, y, w * 0.5, h], ink, soft));
      parts.push({ d: rect(x + w * 0.51, y + h * 0.26, 1.6, h * 0.48), colour: soft });
      parts.push(...drawText([text], face, [x + w * 0.59, y + h * 0.3, w * 0.47, h * 0.4], ink));
      break;
    case 'band': {
      parts.push(...drawLayers(symbol, [x, 12, w, 48], ink, soft));
      parts.push({ d: rect(0, 66, 100, 34), colour: ink, clipped: true });
      parts.push(...drawText([text], face, [22, 71, 56, 15], ground));
      break;
    }
    case 'backdrop':
      parts.push(...drawLetters(text, face, box, ink, soft, false));
      break;
  }
  return parts;
}

/** The path that clipped parts are cut along. */
export const clipOf = (logo: Logo): string => SHAPES[logo.shape].d ?? circle(50, 50, 71);
