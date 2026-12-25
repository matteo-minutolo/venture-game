/**
 * A logo as it is kept in a saved game: short lists instead of named values, each colour written once.
 * `[2, style, width, colours, elements]`; an element is `[kind, name or text, x, y, size, colours, turn, mirrored + 2 × hidden, outline, …]`.
 */
import { FACE_IDS } from './faces';
import { isDrawing } from './library';
import { COLOURS_MAX, ELEMENTS_MAX, HOLE, LOGO_VERSION, type Element, type LayeredLogo } from './model';

export type SavedLogo = [version: number, style: string, width: number, colours: string, elements: unknown[][]];

const KINDS = { y: 'symbol', s: 'shape', o: 'ornament', t: 'text' } as const;
const CODES = { symbol: 'y', shape: 's', ornament: 'o', text: 't' } as const;
export const TEXT_MAX = 24;
/** One character for each colour: as many as eight elements with four colours and an outline can have. */
const SIGNS = '0123456789abcdefghijklmnopqrstuvwxyzABCD';
const PALETTE_MAX = SIGNS.length;
const round = (v: number) => Math.round(v * 10) / 10;

export function saveLogo(logo: LayeredLogo): SavedLogo {
  const palette: string[] = [];
  const index = (colour: string) => {
    const short = colour === HOLE ? '' : colour.slice(1);
    if (!palette.includes(short)) palette.push(short);
    return SIGNS[palette.indexOf(short)] ?? '';
  };
  const elements = logo.elements.map((e): unknown[] => {
    const row: unknown[] = [
      CODES[e.kind], e.kind === 'text' ? e.text : e.id, round(e.x), round(e.y), round(e.size), e.colours.map(index).join(''),
      round(e.turn ?? 0), (e.mirror === true ? 1 : 0) + (e.hidden === true ? 2 : 0), e.outline === undefined ? 0 : [round(e.outline.width), index(e.outline.colour)],
    ];
    if (e.kind === 'text') row.push(e.face, round(e.spacing ?? 0), round(e.arc ?? 0), e.laced === true ? 1 : 0, round(e.drop ?? 0));
    else row.push(e.stretch ?? 0);
    while (row.at(-1) === 0) row.pop();
    return row;
  });
  return [LOGO_VERSION, logo.style, logo.width, palette.join(), elements];
}

const number = (v: unknown, low: number, high: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= low && v <= high;

/** What a saved game holds, checked piece by piece; null where anything is not as it should be. */
export function readSavedLogo(saved: unknown): LayeredLogo | null {
  if (!Array.isArray(saved) || saved.length !== 5 || saved[0] !== LOGO_VERSION) return null;
  const [, style, width, colours, rows] = saved as unknown[];
  if (typeof style !== 'string' || !/^[a-z]{1,16}$/.test(style) || !number(width, 100, 260) || typeof colours !== 'string') return null;
  const palette = colours.split(',').map((c) => (c === '' ? HOLE : `#${c}`));
  if (palette.length > PALETTE_MAX || palette.some((c) => c !== HOLE && !/^#[0-9a-f]{6}$/.test(c))) return null;
  if (!Array.isArray(rows) || rows.length === 0 || rows.length > ELEMENTS_MAX) return null;
  const elements: Element[] = [];
  for (const row of rows as unknown[]) {
    const e = readElement(row, palette);
    if (e === null) return null;
    elements.push(e);
  }
  return { style, width, elements };
}

function readElement(row: unknown, palette: string[]): Element | null {
  if (!Array.isArray(row) || row.length < 6) return null;
  const [code, name, x, y, size, inks, turn = 0, mirror = 0, line = 0, a = 0, b = 0, c = 0, d = 0, f = 0] = row as unknown[];
  if (typeof code !== 'string' || !Object.hasOwn(KINDS, code) || typeof name !== 'string' || typeof inks !== 'string') return null;
  if (!number(x, -60, 320) || !number(y, -60, 160) || !number(size, 2, 200) || !number(turn, -360, 360) || ![0, 1, 2, 3].includes(mirror as number)) return null;
  if (inks.length === 0 || inks.length > COLOURS_MAX) return null;
  const colours = [...inks].map((k) => palette[SIGNS.indexOf(k)]);
  if (!colours.every((k) => k !== undefined)) return null;
  const placed = { x, y, size, colours, ...(turn === 0 ? {} : { turn }), ...((mirror as number) % 2 === 1 ? { mirror: true } : {}), ...((mirror as number) >= 2 ? { hidden: true } : {}) };
  const outline = readOutline(line, palette);
  if (outline === null) return null;
  const kind = KINDS[code as keyof typeof KINDS];
  if (kind !== 'text') {
    if (!isDrawing(kind, name) || (a !== 0 && !number(a, 0.25, 4))) return null;
    return { kind, id: name, ...placed, ...outline, ...(a === 0 ? {} : { stretch: a as number }) };
  }
  if (name.length === 0 || name.length > TEXT_MAX || typeof a !== 'string' || !FACE_IDS.includes(a)) return null;
  if (!number(b, -100, 100) || !number(c, -2000, 2000) || (c !== 0 && Math.abs(c) < 8) || (d !== 0 && d !== 1) || !number(f, -60, 60)) return null;
  return {
    kind, text: name, face: a, ...placed, ...outline,
    ...(b === 0 ? {} : { spacing: b }), ...(c === 0 ? {} : { arc: c }), ...(d === 1 ? { laced: true } : {}), ...(f === 0 ? {} : { drop: f }),
  };
}

function readOutline(line: unknown, palette: string[]): { outline?: { width: number; colour: string } } | null {
  if (line === 0) return {};
  if (!Array.isArray(line) || line.length !== 2 || !number(line[0], 0.1, 10) || typeof line[1] !== 'string') return null;
  const colour = palette[SIGNS.indexOf(line[1] === '' ? '?' : line[1])];
  return colour === undefined ? null : { outline: { width: line[0], colour } };
}
