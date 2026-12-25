/** Where each letter of a text goes, on a straight line or around a circle. */
import { setText, type PlacedGlyph } from './faces';
import type { TextElement } from './model';
import type { Part } from './pen';

/** The letters of a text around the point it is placed on, 100 high. */
export function textParts(e: TextElement): { part: Part; turn: number; x: number; y: number; width: number; marked: boolean }[] {
  const { glyphs, width } = setText(e.text, e.face, e.spacing ?? 0);
  const scale = e.size / 100;
  const radius = e.arc === undefined ? 0 : e.arc / scale;
  return glyphs.map((g: PlacedGlyph, i) => {
    const mid = g.x + g.width / 2;
    const part: Part = {
      d: g.d, c: i % e.colours.length,
      ...(g.line === undefined ? {} : { line: g.line }), ...(g.square === true ? { square: true } : {}), ...(g.swell === undefined ? {} : { swell: g.swell }),
    };
    // Half above and half below, so that the whole stays in the middle.
    if (radius === 0) return { part, turn: 0, x: g.x - width / 2, y: -50 + (i % 2 === 0 ? -0.5 : 0.5) * (e.drop ?? 0), width: g.width, marked: g.marked === true };
    const angle = (mid - width / 2) / radius;
    // The letter turns around its own middle, which lies on the circle.
    const [cx, cy] = [Math.sin(angle) * radius, radius - Math.cos(angle) * radius];
    const [dx, dy] = [-g.width / 2, -50];
    return {
      part, width: g.width, marked: g.marked === true, turn: (angle * 180) / Math.PI,
      x: cx + dx * Math.cos(angle) - dy * Math.sin(angle), y: cy + dx * Math.sin(angle) + dy * Math.cos(angle),
    };
  });
}

const widths = new Map<string, number>();
/** Enough for the names of several worlds; beyond it, it starts again. */
const WIDTHS_MAX = 20_000;
/** How wide a text is, its capitals `size` high. */
export function textWidth(text: string, face: string, size: number, spacing = 0): number {
  const key = `${face}/${spacing}/${text}`;
  let wide = widths.get(key);
  if (wide === undefined) {
    if (widths.size >= WIDTHS_MAX) widths.clear();
    wide = setText(text, face, spacing).width;
    widths.set(key, wide);
  }
  return (wide * size) / 100;
}
