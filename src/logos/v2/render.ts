/** Turns a layered logo into SVG. Text in, text out: nothing here depends on the browser. */
import { hashText } from './hash';
import { drawingOf } from './library';
import { HOLE, type Element, type LayeredLogo, type TextElement } from './model';
import type { Part } from './pen';
import { textParts } from './letters';
import { underpasses } from './lace';
import { shaded } from './shade';
import { smallForm } from './small';

const n = (v: number) => String(Math.round(v * 100) / 100);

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
  const ends = part.square === true ? ' stroke-linejoin="miter" stroke-miterlimit="2.2"' : ' stroke-linecap="round" stroke-linejoin="round"';
  const width = (part.line ?? 0) + ((part.swell ?? 0) + swell) * 2;
  const line = width > 0 ? ` stroke="${paint}" stroke-width="${n(width)}"${ends}` : '';
  const see = part.opacity !== undefined && colours !== undefined ? ` opacity="${part.opacity}"` : '';
  const rule = part.evenOdd === true ? ' fill-rule="evenodd"' : '';
  let out = `<path d="${part.d}" fill="${part.line === undefined ? paint : 'none'}"${rule}${line}${see}/>`;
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

function drawText(e: TextElement, sheet: Sheet): { ink: string; shape: (colour: string, swell: number) => string } {
  const letters = textParts(e);
  const put = (l: (typeof letters)[number], inner: string) =>
    `<g transform="translate(${n(l.x)} ${n(l.y)})${l.turn === 0 ? '' : `rotate(${n(l.turn)})`}">${inner}</g>`;
  const one = (l: (typeof letters)[number]) => put(l, path(l.part, e.colours[l.part.c]!, 0, sheet));
  const shape = (colour: string, swell: number) => letters.map((l) => put(l, path(l.part, colour, swell, sheet))).join('');
  if (e.laced !== true || letters.length < 2) return { ink: letters.map(one).join(''), shape };
  // Each letter passes over the one before, and under it at every other crossing.
  const back = underpasses(e.text, e.face, e.spacing ?? 0, e.drop ?? 0);
  let ink = one(letters[0]!);
  for (let i = 1; i < letters.length; i++) {
    const [under, over] = [letters[i - 1]!, letters[i]!];
    const places = back[i - 1] ?? [];
    if (places.length === 0) { ink = sheet.without(ink, put(over, path(over.part, '#000', 4.5, sheet))) + one(over); continue; }
    const id = sheet.name();
    const around = places.map(({ box: [x0, y0, x1, y1] }) => `M${n(x0 - 6)} ${n(y0 - 6)}H${n(x1 + 6)}V${n(y1 + 6)}H${n(x0 - 6)}Z`).join('');
    sheet.defs.push(`<clipPath id="${id}"><path transform="translate(${n(under.x)} ${n(under.y)})" d="${around}"/></clipPath>`);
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
    if (e.hidden === true) continue;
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
