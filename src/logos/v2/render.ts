/** Turns a layered logo into SVG. Text in, text out: nothing here depends on the browser. */
import { hashText } from './hash';
import { setText, type PlacedGlyph } from './faces';
import { drawingOf } from './library';
import { HOLE, type Element, type LayeredLogo, type TextElement } from './model';
import type { Part } from './pen';
import { smallForm } from './small';

const n = (v: number) => String(Math.round(v * 100) / 100);

function channel(hex: string, i: number): number {
  return parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
}
/** A colour made lighter (above zero) or darker (below). */
export function shaded(hex: string, by = 0): string {
  if (by === 0 || hex === HOLE) return hex;
  const to = by > 0 ? 255 : 0;
  // Shadows keep some blue and lights some yellow, as they do outdoors.
  const lean = by > 0 ? [1, 0.98, 0.9] : [1.04, 1.02, 0.86];
  return `#${[0, 1, 2].map((i) => {
    const v = channel(hex, i) + (to - channel(hex, i)) * Math.min(1, Math.abs(by) * lean[i]!);
    return Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  }).join('')}`;
}

/** Collects definitions, each with a name of its own in the page. */
class Sheet {
  readonly defs: string[] = [];
  constructor(private readonly prefix: string, private readonly width: number) {}
  name(): string { return `${this.prefix}${this.defs.length}`; }
  /** What was drawn so far, without the places that `holes` covers. */
  without(drawn: string, holes: string): string {
    if (drawn === '') return '';
    const id = this.name();
    this.defs.push(`<mask id="${id}" maskUnits="userSpaceOnUse" x="-200" y="-200" width="${this.width + 400}" height="500"><path d="M-200-200H${this.width + 200}V300H-200Z" fill="#fff"/>${holes}</mask>`);
    return `<g mask="url(#${id})">${drawn}</g>`;
  }
}

/** One path, in one colour or in black for a mask; `swell` is how much thicker it is all around. */
function path(part: Part, colour: string, swell: number, sheet: Sheet, colours?: readonly string[]): string {
  let paint = colour;
  if (part.fade !== undefined && colours !== undefined) {
    const { to, from, at, shade } = part.fade;
    const id = sheet.name();
    sheet.defs.push(`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${n(from[0])}" y1="${n(from[1])}" x2="${n(at[0])}" y2="${n(at[1])}"><stop stop-color="${colour}"/><stop offset="1" stop-color="${shaded(colours[to] ?? colour, shade)}"/></linearGradient>`);
    paint = `url(#${id})`;
  }
  const ends = part.square === true ? ' stroke-linejoin="miter" stroke-miterlimit="6"' : ' stroke-linecap="round" stroke-linejoin="round"';
  const width = (part.line ?? 0) + ((part.swell ?? 0) + swell) * 2;
  const line = width > 0 ? ` stroke="${paint}" stroke-width="${n(width)}"${ends}` : '';
  const see = part.opacity !== undefined && colours !== undefined ? ` opacity="${part.opacity}"` : '';
  let out = `<path d="${part.d}" fill="${part.line === undefined ? paint : 'none'}"${line}${see}/>`;
  if (part.inside !== undefined) {
    const id = sheet.name();
    sheet.defs.push(`<clipPath id="${id}"><path d="${part.inside}"/></clipPath>`);
    out = `<g clip-path="url(#${id})">${out}</g>`;
  }
  return out;
}

function drawParts(parts: readonly Part[], colours: readonly string[], sheet: Sheet): string {
  let out = '';
  let holes = '';
  const settle = () => { if (holes !== '') { out = sheet.without(out, holes); holes = ''; } };
  for (const part of parts) {
    const colour = colours[Math.min(part.c, colours.length - 1)]!;
    if (part.cut === true || colour === HOLE) { holes += path(part, '#000', 0, sheet); continue; }
    settle();
    out += path(part, shaded(colour, part.shade), 0, sheet, colours);
  }
  settle();
  return out;
}

const silhouette = (parts: readonly Part[], colour: string, swell: number, sheet: Sheet) => parts
  .filter((p) => p.cut !== true).map((p) => path(p, colour, swell, sheet)).join('');

/** The letters of a text around the point it is placed on, 100 high. */
export function textParts(e: TextElement): { part: Part; turn: number; x: number; y: number; width: number }[] {
  const { glyphs, width } = setText(e.text, e.face, e.spacing ?? 0);
  const scale = e.size / 100;
  const radius = e.arc === undefined ? 0 : e.arc / scale;
  return glyphs.map((g: PlacedGlyph, i) => {
    const mid = g.x + g.width / 2;
    const part: Part = {
      d: g.d, c: i % e.colours.length,
      ...(g.line === undefined ? {} : { line: g.line }), ...(g.square === true ? { square: true } : {}), ...(g.swell === undefined ? {} : { swell: g.swell }),
    };
    if (radius === 0) return { part, turn: 0, x: g.x - width / 2, y: -50, width: g.width };
    const angle = (mid - width / 2) / radius;
    // The letter turns around its own middle, which lies on the circle.
    const [cx, cy] = [Math.sin(angle) * radius, radius - Math.cos(angle) * radius];
    const [dx, dy] = [-g.width / 2, -50];
    return {
      part, width: g.width, turn: (angle * 180) / Math.PI,
      x: cx + dx * Math.cos(angle) - dy * Math.sin(angle), y: cy + dx * Math.sin(angle) + dy * Math.cos(angle),
    };
  });
}

export const textWidth = (text: string, face: string, size: number, spacing = 0) => (setText(text, face, spacing).width * size) / 100;

function drawText(e: TextElement, sheet: Sheet): { ink: string; shape: (colour: string, swell: number) => string } {
  const letters = textParts(e);
  const put = (l: (typeof letters)[number], inner: string) =>
    `<g transform="translate(${n(l.x)} ${n(l.y)})${l.turn === 0 ? '' : `rotate(${n(l.turn)})`}">${inner}</g>`;
  const one = (l: (typeof letters)[number]) => put(l, path(l.part, e.colours[l.part.c]!, 0, sheet));
  const shape = (colour: string, swell: number) => letters.map((l) => put(l, path(l.part, colour, swell, sheet))).join('');
  if (e.laced !== true || letters.length < 2) return { ink: letters.map(one).join(''), shape };
  // Each letter passes over the one before in the upper half and under it in the lower one.
  let ink = one(letters[0]!);
  for (let i = 1; i < letters.length; i++) {
    const [under, over] = [letters[i - 1]!, letters[i]!];
    // Two slanted letters cross halfway up, one crossing beside the other instead of above it.
    const sides = [e.text[i - 1], e.text[i]].every((l) => 'AVWXYM'.includes(l ?? ''));
    const id = sheet.name();
    sheet.defs.push(`<clipPath id="${id}"><path d="${sides ? `M${n((under.x + over.x + over.width) / 2)} -200H900V200H${n((under.x + over.x + over.width) / 2)}Z` : 'M-900 0H900V200H-900Z'}"/></clipPath>`);
    const lower = (inner: string) => `<g clip-path="url(#${id})">${inner}</g>`;
    const halo = (l: typeof over) => put(l, path(l.part, '#000', 4.5, sheet));
    ink = sheet.without(ink, halo(over)) + lower(one(under)) + sheet.without(one(over), lower(halo(under)));
  }
  return { ink, shape };
}

function placed(e: Element, inner: string): string {
  const s = e.size / 100;
  const stretch = e.kind !== 'text' && e.stretch !== undefined ? e.stretch : 1;
  const flip = e.mirror === true ? -1 : 1;
  const back = e.kind === 'text' ? '' : 'translate(-50 -50)';
  return `<g transform="translate(${n(e.x)} ${n(e.y)})${e.turn === undefined ? '' : `rotate(${n(e.turn)})`}scale(${Math.round(s * flip * 1e4) / 1e4} ${Math.round(s * stretch * 1e4) / 1e4})${back}">${inner}</g>`;
}

export interface RenderOptions {
  /** Its height on the screen, in pixels; below 44 the simple form is drawn. */
  size?: number;
}

/** The inside of an `<svg>` whose field is `width` by 100. */
export function renderLogo(logo: LayeredLogo, options: RenderOptions = {}): { body: string; box: [number, number, number, number] } {
  const small = options.size !== undefined && options.size < SMALL_BELOW;
  const { logo: shown, box } = small ? smallForm(logo) : { logo, box: [0, 0, logo.width, 100] as [number, number, number, number] };
  const sheet = new Sheet(`l${hashText(JSON.stringify(shown) + box.join())}`, logo.width);
  let out = '';
  for (const e of shown.elements) {
    const scale = e.size / 100;
    const text = e.kind === 'text' ? drawText(e, sheet) : null;
    const parts = e.kind === 'text' ? [] : (small ? sturdy(drawingOf(e), scale, box[3]) : drawingOf(e));
    const shape = (colour: string, swell: number) => (text !== null ? text.shape(colour, swell) : silhouette(parts, colour, swell, sheet));
    if (e.outline !== undefined) {
      const swell = e.outline.width / scale;
      if (e.outline.colour === HOLE) out = sheet.without(out, placed(e, shape('#000', swell)));
      else out += placed(e, shape(e.outline.colour, swell));
    }
    if (e.colours.every((c) => c === HOLE)) out = sheet.without(out, placed(e, shape('#000', 0)));
    else out += placed(e, text !== null ? text.ink : drawParts(parts, e.colours, sheet));
  }
  return { body: `${sheet.defs.length > 0 ? `<defs>${sheet.defs.join('')}</defs>` : ''}${out}`, box };
}

/** A drawing for a few pixels: no fine parts, and lines at least a fifteenth of the logo where the drawing is lines only. */
function sturdy(parts: readonly Part[], scale: number, side: number): Part[] {
  const kept = parts.filter((p) => p.fine !== true);
  if (kept.some((p) => p.line === undefined)) return kept;
  return kept.map((p) => ({ ...p, line: Math.max(p.line!, (side * 0.066) / scale) }));
}

/** Under this many pixels a logo is drawn in its simple form. */
export const SMALL_BELOW = 44;

export function logoSvg(logo: LayeredLogo, height: number): string {
  const { body, box } = renderLogo(logo, { size: height });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.map(n).join(' ')}" height="${height}" width="${n((height * box[2]) / box[3])}">${body}</svg>`;
}
