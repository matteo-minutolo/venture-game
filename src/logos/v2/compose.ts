/** Makes logos and pieces of logos that already go together: examples with the player's name, new elements, palettes. */
import { contrast } from '../colours';
import { SHAPES as OLD_SHAPES } from '../shapes';
import type { FaceId, Logo } from '../types';
import { kitOf, STYLES_ON, styleOf, subjectOf, type StyleId } from './catalogue';
import { COMBINATIONS, STYLES, word, type Sample } from './examples';
import { hasSmallLetters } from './faces';
import { laceOf } from './lace';
import { textWidth } from './letters';
import { coloursOf } from './library';
import { HOLE, type DrawingElement, type Element, type LayeredLogo, type TextElement } from './model';
import { PLAIN_STYLE } from './plain';
import { TEXT_MAX } from './save';
import { legibility } from './under';

const round = (v: number) => Math.round(v * 10) / 10;

/** Which colour of the palette each part of a drawing takes, where it is not simply the first for the first. */
const ROLES: Record<string, number[]> = {
  'araldico/shape': [1, 0, 3], 'araldico/symbol': [0, 2, 3, 1], 'araldico/ornament': [0, 2, 1], 'araldico/cartiglio': [3, 0], 'araldico/stelle': [0], 'araldico/onde': [3],
  'vintage/symbol': [0, 3, 1, 2], 'vintage/fascia': [1, 0], 'vintage/losanga': [2, 0], 'vintage/etichetta': [0, 1], 'vintage/raggi': [1],
  'geometrico/shape': [1], 'mascotte/shape': [1, 3], 'mascotte/ornament': [1], 'sfumato/shape': [1, 2], 'monogramma/shape': [1, 0], 'monogramma/ornament': [1, 0, 1], 'monogramma/moneta': [0, 1],
  'intaglio/shape': [1], 'isometrico/shape': [3], 'isometrico/ornament': [3], 'scritta/shape': [1], 'semplice/symbol': [0, 2],
};

export function inksFor(style: string, kind: DrawingElement['kind'], id: string, palette: string[] = kitOf(style).palettes[0]!): string[] {
  const own = kind === 'symbol' ? styleOf(id) : style;
  // A drawing keeps the order of colours of the style it was drawn for.
  const roles = ROLES[`${own}/${id}`] ?? ROLES[`${own}/${kind}`] ?? [0, 1, 2, 3];
  const list = kind === 'symbol' && own !== style && palette.length < 4 ? kitOf(own).palettes[0]! : palette;
  return Array.from({ length: Math.min(4, coloursOf({ kind, id })) }, (_, i) => list[(roles[i] ?? i) % list.length]!);
}

/** The element with colours that can be told from what is under it, if those it has cannot. */
export function legibleOn(logo: LayeredLogo, e: Element, least = 1.8): Element {
  const withIt = { ...logo, elements: [...logo.elements, e] };
  const at = logo.elements.length;
  if (legibility(withIt, at) >= least) return e;
  const palette = [...kitOf(logo.style).palettes.flat(), '#ffffff', '#15171c'];
  const other = palette.find((c) => legibility(withIt, at, [c]) >= least + 1);
  return other === undefined ? e : { ...e, colours: [other, ...e.colours.slice(1)] };
}

const cased = (text: string, like: string) => (like === like.toLocaleLowerCase('it') ? text.toLocaleLowerCase('it') : like === like.toLocaleUpperCase('it') ? text.toLocaleUpperCase('it') : text);

/** The name as far as it can be read in a logo: its first word where the whole is long. */
export function shortName(company: string, most = 16): string {
  const clean = company.trim().replace(/\s+/g, ' ').slice(0, 60);
  if (clean.length <= most) return clean === '' ? 'Nome' : clean;
  return clean.split(' ')[0]!.slice(0, TEXT_MAX);
}
export function initialsOf(company: string): string {
  const words = company.normalize('NFD').replace(/[^\p{L}\p{N} ]/gu, '').trim().split(/\s+/).filter((w) => w !== '');
  const [first = 'A', second] = words;
  return `${first[0]!}${second?.[0] ?? first[1] ?? ''}`.toLocaleUpperCase('it');
}

/** Another text in the place of one, no wider than the place allows. */
function rewrite(e: TextElement, text: string, free: number): TextElement {
  if (e.laced === true) {
    const lace = laceOf(text, e.face);
    return { ...e, text, ...lace };
  }
  const written = cased(text, e.text).slice(0, TEXT_MAX);
  const was = textWidth(e.text, e.face, e.size, e.spacing);
  const room = e.arc !== undefined && Math.abs(e.arc) < 60 ? Math.abs(e.arc) * 2.1 : Math.max(was, free);
  const wide = textWidth(written, e.face, 1, e.spacing);
  return { ...e, text: written, size: round(Math.max(3, Math.min(e.size * 1.15, wide === 0 ? e.size : room / wide))) };
}

const letters = (text: string) => text.toLocaleUpperCase('it').replace(/[^\p{L}\p{N}]/gu, '');

/** Which letter each figure of the figured words stands for, and how wide it is. */
const FIGURES: Record<string, [letter: string, wide: number]> = {
  gear: ['O', 1.08], mountain: ['A', 1.12], bird: ['V', 1.1], cup: ['U', 1], rocket: ['I', 0.66], tree: ['T', 1],
};

/** The name with a figure for one of its letters; null where it has no such letter. */
export function figuredWord(company: string, id: string, face: string, ink: string[]): LayeredLogo | null {
  const [letter, wide] = FIGURES[subjectOf(id)] ?? ['', 1];
  const name = shortName(company, 11).toLocaleUpperCase('it').normalize('NFD').replace(/\p{M}/gu, '').slice(0, 13);
  const at = name.indexOf(letter);
  if (letter === '' || at < 0) return null;
  const build = (size: number) => word(name.slice(0, at), id, name.slice(at + 1), face, size, wide, ink, letter === 'A' || letter === 'V' ? -1 : 0);
  const first = build(34);
  const { width, elements } = first.width <= 250 ? first : build((34 * 246) / first.width);
  return { style: 'scritta', width: Math.max(100, Math.min(260, width)), elements };
}

/** An example with the name of the company, and the trade where the example had one. */
export function withName(sample: Sample, company: string, trade: string): LayeredLogo | null {
  const { logo } = sample;
  if (logo.style === 'scritta') {
    const figure = logo.elements.find((e): e is DrawingElement => e.kind === 'symbol');
    const text = logo.elements.find((e): e is TextElement => e.kind === 'text');
    return figure === undefined || text === undefined ? null : figuredWord(company, figure.id, text.face, [text.colours[0]!, ...figure.colours]);
  }
  const wanted = letters(sample.name);
  const names = logo.elements.filter((e): e is TextElement => e.kind === 'text' && e.laced !== true);
  const nameText = names.find((e) => letters(e.text) === wanted) ?? names.find((e) => wanted.includes(letters(e.text)) && wanted.endsWith(letters(e.text)));
  const held = logo.elements.some((e) => e.kind !== 'text' && e.kind !== 'symbol');
  return {
    ...logo,
    elements: logo.elements.map((e) => {
      if (e.kind !== 'text') return e;
      if (e.laced === true) return rewrite(e, initialsOf(company), 0);
      const free = held ? 0 : logo.width === 100 ? 88 : 0;
      return rewrite(e, e === nameText ? shortName(company) : trade.toLocaleUpperCase('it'), free);
    }),
  };
}

export interface Example { key: string; logo: LayeredLogo; subjects: string[] }

const SECOND = COMBINATIONS.flatMap((g, i) => (i < 3 ? g.logos.map((x, k): Sample & { key: string } => ({ key: `c${i}-${k}`, name: '', trade: '', logo: x.logo })) : []));

export function examplesOf(style: StyleId, company: string, trade: string): Example[] {
  const samples = [
    ...(STYLES.find((s) => s.id === style)?.samples ?? []).map((s, i) => ({ ...s, key: `${style}-${i}` })),
    ...SECOND.filter((s) => s.logo.style === style),
  ];
  return samples.flatMap((s) => {
    const logo = withName(s, company, trade);
    return logo === null ? [] : [{ key: s.key, logo, subjects: logo.elements.flatMap((e) => (e.kind === 'symbol' ? [subjectOf(e.id)] : [])) }];
  });
}

/** Which subjects suit a sector, among those the styles draw. */
const SUITS: Record<string, string[]> = {
  software: ['mark', 'rocket'], fintech: ['key', 'mark', 'house'], biotech: ['drop', 'tree', 'mark'], salute: ['drop', 'tree', 'bird'], energia: ['drop', 'wave', 'mark'],
  alimentare: ['wheat', 'cup', 'tree'], moda: ['bird', 'lion', 'drop'], automotive: ['gear', 'tools', 'rocket'], industria: ['gear', 'tools', 'mark'], media: ['bird', 'rocket', 'mark'],
  immobiliare: ['house', 'key', 'tree'], distribuzione: ['cup', 'wheat', 'mark'], logistica: ['rocket', 'anchor', 'bird'], turismo: ['mountain', 'anchor', 'wave'],
};

/** Where there is no logo yet: an example that suits the sector, in any of the styles. */
export function startingLogo(company: string, sector: string, trade: string, random: () => number): LayeredLogo {
  const all = STYLES_ON.flatMap((s) => examplesOf(s, company, trade));
  const suited = all.filter((e) => e.subjects.some((s) => SUITS[sector]?.includes(s)));
  const from = suited.length > 0 ? suited : all;
  return from[Math.floor(random() * from.length)]?.logo ?? plainText(company);
}
const plainText = (company: string): LayeredLogo => ({ style: PLAIN_STYLE, width: 100, elements: [{ kind: 'text', text: shortName(company), face: 'grottesco', x: 50, y: 50, size: 20, colours: ['#ffffff'] }] });

/** The whole logo in another palette: its colours, from dark to light, become those of the palette in the same order. */
export function repaint(logo: LayeredLogo, palette: string[]): LayeredLogo {
  const light = (c: string) => contrast(c, '#000000');
  const used = [...new Set(logo.elements.flatMap((e) => [...e.colours, ...(e.outline === undefined ? [] : [e.outline.colour])]))].filter((c) => c !== HOLE).sort((a, b) => light(a) - light(b));
  const to = [...new Set(palette)].sort((a, b) => light(a) - light(b));
  const map = new Map(used.map((c, i) => [c, to[used.length === 1 ? to.length - 1 : Math.round((i * (to.length - 1)) / (used.length - 1))]!]));
  const paint = (c: string) => map.get(c) ?? c;
  return { ...logo, elements: logo.elements.map((e) => ({ ...e, colours: e.colours.map(paint), ...(e.outline === undefined ? {} : { outline: { ...e.outline, colour: paint(e.outline.colour) } }) })) };
}

const FACE: Record<FaceId, string> = {
  linear: 'grottesco', heavy: 'massiccio', rounded: 'tondo', condensed: 'stretto', slanted: 'corsa', technical: 'tecnico', fine: 'filo', serif: 'romano', slab: 'egizio',
};

/** A proposal of the first generator, as elements that can be moved one by one. */
export function fromProposal(old: Logo): LayeredLogo {
  const shape = OLD_SHAPES[old.shape];
  const [x, y, w, h] = shape.box;
  const elements: Element[] = [];
  const soft = old.ground;
  if (shape.d !== null) elements.push({ kind: 'shape', id: `${old.shape}.${PLAIN_STYLE}`, x: 50, y: 50, size: 100, colours: [old.ground, ...(shape.tone === undefined && shape.trim === undefined ? [] : [shade(old.ground, old.ink)])] });
  const symbol = (cx: number, cy: number, size: number, colours = [old.ink, shape.open === true ? soft : shade(old.ink, old.ground)]) => elements.push({ kind: 'symbol', id: `${old.symbol}.${PLAIN_STYLE}`, x: cx, y: cy, size: round(size), colours });
  const text = (cx: number, cy: number, room: number, tall: number) => {
    const face = FACE[old.face];
    const written = hasSmallLetters(face) ? old.text.toLocaleUpperCase('it') : old.text;
    elements.push({ kind: 'text', text: written, face, x: round(cx), y: round(cy), size: round(Math.max(3, Math.min(tall, room / textWidth(written, face, 1)))), colours: [old.ink] });
  };
  const [cx, cy] = [x + w / 2, y + h / 2];
  switch (old.layout) {
    case 'symbol': symbol(cx, cy, Math.min(w, h)); break;
    case 'letters': text(cx, cy, w, h * 0.7); break;
    case 'beside': symbol(x + w * 0.22, cy, w * 0.46); text(x + w * 0.77, cy, w * 0.46, h * 0.36); break;
    case 'backdrop': symbol(cx, cy, 96, [shade(old.ground, old.ink), shade(old.ground, old.ink)]); text(cx, cy, w, h * 0.6); break;
    default: symbol(cx, y + h * 0.31, h * 0.62); text(cx, y + h * 0.87, w, h * 0.25);
  }
  return { style: PLAIN_STYLE, width: 100, elements };
}

/** A third of the way from one colour to the other. */
function shade(from: string, to: string): string {
  const at = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2].map((i) => Math.round(at(from, i) + (at(to, i) - at(from, i)) * 0.35).toString(16).padStart(2, '0')).join('')}`;
}
