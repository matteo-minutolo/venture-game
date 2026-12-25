/** Makes logos and pieces of logos that already go together: examples with the player's name, new elements, palettes. */
import { contrast } from '../colours';
import { kitOf, type StyleId } from './catalogue';
import { DRAWINGS } from './drawings';
import { COMBINATIONS, STYLES, type Sample } from './examples';
import { laceOf } from './lace';
import { figuredWord, initialsOf, wordsOf } from './layouts';
import { textWidth } from './letters';
import { coloursOf, inksOf, lettersOf, styleOf } from './library';
import { HOLE, type DrawingElement, type Element, type LayeredLogo, type TextElement } from './model';
import { standsIn } from './generate';
import { inStyle } from './propose';
import { TEXT_MAX } from './save';
import { legibility } from './under';

const DRAWN = Object.keys(DRAWINGS);
const round = (v: number) => Math.round(v * 10) / 10;

/** Which colour of the palette each part of a drawing takes, where it is not simply the first for the first. */
const ROLES: Record<string, number[]> = {
  'araldico/shape': [1, 0, 3], 'araldico/symbol': [0, 2, 3, 1], 'araldico/ornament': [0, 2, 1], 'araldico/cartiglio': [3, 0], 'araldico/stelle': [0], 'araldico/onde': [3],
  'vintage/symbol': [0, 3, 1, 2], 'vintage/fascia': [1, 0], 'vintage/losanga': [2, 0], 'vintage/etichetta': [0, 1], 'vintage/raggi': [1],
  'geometrico/shape': [1], 'mascotte/shape': [1, 3], 'mascotte/ornament': [1], 'sfumato/shape': [1, 2], 'monogramma/shape': [1, 0], 'monogramma/ornament': [1, 0, 1], 'monogramma/moneta': [0, 1],
  'intaglio/shape': [1], 'isometrico/shape': [3], 'isometrico/ornament': [3], 'scritta/shape': [1],
};

export function inksFor(style: string, kind: DrawingElement['kind'], id: string, palette: string[] = kitOf(style).palettes[0]!): string[] {
  // A figure starts with the colours it was drawn in.
  if (kind === 'symbol') return inksOf(id);
  const own = style;
  // A drawing keeps the order of colours of the style it was drawn for.
  const roles = ROLES[`${own}/${id}`] ?? ROLES[`${own}/${kind}`] ?? [0, 1, 2, 3];
  return Array.from({ length: Math.min(4, coloursOf({ kind, id })) }, (_, i) => palette[(roles[i] ?? i) % palette.length]!);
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
export function shortName(company: string, most = 22): string {
  const clean = wordsOf(company.slice(0, 60)).join(' ');
  if (clean.length <= most) return clean === '' ? 'Nome' : clean;
  return clean.split(' ')[0]!.slice(0, TEXT_MAX);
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

/** An example with the name of the company, and the trade where the example had one. */
export function withName(sample: Sample, company: string, trade: string): LayeredLogo {
  const { logo } = sample;
  const wanted = letters(sample.name);
  const names = logo.elements.filter((e): e is TextElement => e.kind === 'text' && e.laced !== true);
  const nameText = names.find((e) => letters(e.text) === wanted) ?? names.find((e) => wanted.includes(letters(e.text)) && wanted.endsWith(letters(e.text)));
  let turn = 0;
  const held = logo.elements.some((e) => e.kind !== 'text' && e.kind !== 'symbol');
  return {
    ...logo,
    elements: logo.elements.map((e) => {
      if (e.kind !== 'text') return e;
      if (e.laced === true) return rewrite(e, initialsOf(company), 0);
      const free = held ? 0 : logo.width === 100 ? 88 : 0;
      return rewrite(e, e === nameText || (nameText === undefined && turn++ === 0) ? shortName(company) : trade.toLocaleUpperCase('it'), free);
    }),
  };
}

export interface Example { key: string; logo: LayeredLogo }

const SECOND = COMBINATIONS.flatMap((g, i) => (i < 3 ? g.logos.map((x, k): Sample & { key: string } => ({ key: `c${i}-${k}`, name: '', trade: '', logo: x.logo })) : []));
/** How many are put together on the spot, after those made by hand. */
const MORE = 9;

/** Ready compositions of a style with the name of the company: some made by hand, some for its trade. */
export function examplesOf(style: StyleId, company: string, trade: string, sector = ''): Example[] {
  if (style === 'scritta') {
    return DRAWN.filter((id) => styleOf(id) === 'scritta' && standsIn(shortName(company), id)).flatMap((id) => {
      const logo = figuredWord(shortName(company), id, 'massiccio', '#ffffff', inksOf(id));
      return logo === null ? [] : [{ key: id, logo }];
    });
  }
  const samples = [
    ...(STYLES.find((s) => s.id === style)?.samples ?? []).map((s, i) => ({ ...s, key: `${style}-${i}` })),
    ...SECOND.filter((s) => s.logo.style === style),
  ];
  return [
    ...samples.map((s) => ({ key: s.key, logo: withName(s, company, trade) })),
    ...inStyle(style, shortName(company), sector, MORE).map((logo, i) => ({ key: `n${i}`, logo })),
  ];
}

/** The whole logo in another palette: its colours, from dark to light, become those of the palette in the same order. */
export function repaint(logo: LayeredLogo, palette: string[]): LayeredLogo {
  const light = (c: string) => contrast(c, '#000000');
  const used = [...new Set(logo.elements.flatMap((e) => [...e.colours, ...(e.outline === undefined ? [] : [e.outline.colour])]))].filter((c) => c !== HOLE).sort((a, b) => light(a) - light(b));
  const to = [...new Set(palette)].sort((a, b) => light(a) - light(b));
  const map = new Map(used.map((c, i) => [c, to[used.length === 1 ? to.length - 1 : Math.round((i * (to.length - 1)) / (used.length - 1))]!]));
  const paint = (c: string) => map.get(c) ?? c;
  return { ...logo, elements: logo.elements.map((e) => ({ ...e, colours: e.colours.map(paint), ...(e.outline === undefined ? {} : { outline: { ...e.outline, colour: paint(e.outline.colour) } }) })) };
}

/**
 * A figure in the place of the letter it can stand for, in a text that is already there: the text is parted in two.
 * Null where no straight text has such a letter, or where there would be too many elements.
 */
export function replaceLetter(logo: LayeredLogo, id: string, most: number, preferred: number | null): { logo: LayeredLogo; at: number } | null {
  const { letters: can, wide } = lettersOf(id);
  const order = logo.elements.map((_, i) => i).sort((a, b) => Number(b === preferred) - Number(a === preferred));
  for (const index of order) {
    const e = logo.elements[index]!;
    if (e.kind !== 'text' || e.arc !== undefined || e.laced === true || e.hidden === true) continue;
    const word = [...e.text.normalize('NFC')];
    const bare = word.map((c) => c.normalize('NFD')[0]!.toLocaleUpperCase('it')).join('');
    const letter = can.find((l) => bare.includes(l));
    if (letter === undefined) continue;
    const at = bare.indexOf(letter);
    const [before, after] = [word.slice(0, at).join(''), word.slice(at + letter.length).join('')];
    const parts = Number(before !== '') + Number(after !== '') + 1;
    if (logo.elements.length - 1 + parts > most) return null;
    const { size } = e;
    const gap = size * 0.07;
    const [a, c] = [before === '' ? 0 : textWidth(before, e.face, size, e.spacing) + gap, after === '' ? 0 : textWidth(after, e.face, size, e.spacing) + gap];
    const from = e.x - (a + size * wide + c) / 2;
    const plain: TextElement = { ...e };
    delete plain.mirror;
    const made: Element[] = [
      ...(before === '' ? [] : [{ ...plain, text: before, x: round(from + (a - gap) / 2) }]),
      { kind: 'symbol' as const, id, x: round(from + a + (size * wide) / 2), y: e.y, size, colours: inksOf(id) },
      ...(after === '' ? [] : [{ ...plain, text: after, x: round(from + a + size * wide + gap + (c - gap) / 2) }]),
    ];
    return { logo: { ...logo, elements: [...logo.elements.slice(0, index), ...made, ...logo.elements.slice(index + 1)] }, at: index + (before === '' ? 0 : 1) };
  }
  return null;
}
