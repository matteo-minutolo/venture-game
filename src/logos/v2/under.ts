/** What colour there is at a point of a logo, and whether its parts can be told from what they lie on. */
import { contrast, GAME_BACKGROUNDS } from '../colours';
import { boundsOf } from './bounds';
import { drawingOf } from './library';
import { textParts } from './letters';
import { HOLE, type DrawingElement, type Element, type LayeredLogo } from './model';
import { flatten, within, type Point } from './pen';
import { shaded } from './shade';
import { smallForm } from './small';

const runs = new Map<string, Point[][]>();
function runsOf(d: string): Point[][] {
  let made = runs.get(d);
  if (made === undefined) {
    if (runs.size > 400) runs.clear();
    made = flatten(d, 5);
    runs.set(d, made);
  }
  return made;
}

function colourIn(e: DrawingElement, x: number, y: number): string | null {
  const a = (-(e.turn ?? 0) * Math.PI) / 180;
  const s = e.size / 100;
  const [dx, dy] = [x - e.x, y - e.y];
  const [px, py] = [
    50 + ((dx * Math.cos(a) - dy * Math.sin(a)) / s) * (e.mirror === true ? -1 : 1),
    50 + (dx * Math.sin(a) + dy * Math.cos(a)) / (s * (e.stretch ?? 1)),
  ];
  let colour: string | null = null;
  for (const part of drawingOf(e)) {
    if (part.line !== undefined || part.fine === true || !within(runsOf(part.d), px, py)) continue;
    if (part.inside !== undefined && !within(runsOf(part.inside), px, py)) continue;
    colour = part.cut === true ? null : shaded(e.colours[Math.min(part.c, e.colours.length - 1)]!, part.shade);
  }
  return colour === HOLE ? null : colour;
}

/** The colour seen at a point under the element number `below`; that of the game where there is nothing. */
export function colourAt(logo: LayeredLogo, x: number, y: number, below = logo.elements.length): string {
  for (let i = below - 1; i >= 0; i--) {
    const e = logo.elements[i]!;
    if (e.kind === 'text' || e.hidden === true) continue;
    const colour = colourIn(e, x, y);
    if (colour !== null) return colour;
  }
  return GAME_BACKGROUNDS[0];
}

/** Points of an element to look under. */
function samples(e: Element): Point[] {
  if (e.kind === 'text') {
    const s = e.size / 100;
    const letters = textParts(e);
    return [0, 0.5, 1].flatMap((t): Point[] => {
      const l = letters[Math.round(t * (letters.length - 1))];
      if (l === undefined) return [];
      const a = (l.turn * Math.PI) / 180;
      const [mx, my] = [l.x + (l.width / 2) * Math.cos(a) - 50 * Math.sin(a), l.y + (l.width / 2) * Math.sin(a) + 50 * Math.cos(a)];
      const b = ((e.turn ?? 0) * Math.PI) / 180;
      return [[e.x + (mx * Math.cos(b) - my * Math.sin(b)) * s, e.y + (mx * Math.sin(b) + my * Math.cos(b)) * s]];
    });
  }
  const [x, y, w, h] = boundsOf(e);
  return [[x + w / 2, y + h / 2], [x + w * 0.2, y + h / 2], [x + w * 0.8, y + h / 2], [x + w / 2, y + h * 0.85]];
}

/** How well the best of these colours is told from what the element lies on, at the worst of a few points. */
export function legibility(logo: LayeredLogo, index: number, colours = logo.elements[index]!.colours): number {
  const seen = colours.filter((c) => c !== HOLE);
  const e = logo.elements[index]!;
  if (seen.length === 0) return 21;
  const edge = e.outline !== undefined && e.outline.colour !== HOLE ? e.outline.colour : null;
  // Letters take the colours in turn, so each one must be read; a drawing is told by any of its own.
  const best = (ground: string) => {
    const each = seen.map((c) => Math.max(contrast(c, ground), edge === null ? 0 : contrast(c, edge)));
    return e.kind === 'text' ? Math.min(...each) : Math.max(...each);
  };
  return Math.min(21, ...samples(e).map(([x, y]) => best(colourAt(logo, x, y, index))));
}

export type Remark =
  | { kind: 'faint'; index: number }
  | { kind: 'tiny'; index: number }
  | { kind: 'unwritten'; index: number }
  | { kind: 'smallFaint' };

const FAINT = { text: 2.2, symbol: 1.7, shape: 1.25, ornament: 1.25 };
/** Height of a letter at 64 pixels under which it is only a mark. */
const TINY = 5.5;

/** What the player may want to know; nothing here is forbidden. */
export function remarksOn(logo: LayeredLogo): Remark[] {
  const found: Remark[] = [];
  logo.elements.forEach((e, index) => {
    if (e.hidden === true) return;
    if (e.kind === 'text' && textParts(e).length === 0) found.push({ kind: 'unwritten', index });
    else if (legibility(logo, index) < FAINT[e.kind]) found.push({ kind: 'faint', index });
    else if (e.kind === 'text' && e.size * 0.64 < TINY) found.push({ kind: 'tiny', index });
  });
  const small = smallForm(logo).logo;
  const last = small.elements.length - 1;
  if (last >= 0 && !found.some((r) => r.kind === 'faint') && legibility(small, last) < 1.7) found.push({ kind: 'smallFaint' });
  return found;
}
