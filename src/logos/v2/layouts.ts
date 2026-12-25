/** Ways of putting a figure, a name and a ground together. Everything here works on measures alone, without the drawings. */
import { contrast } from '../colours';
import { kitOf, type StyleId } from './catalogue';
import { hasSmallLetters } from './faces';
import { laceOf } from './lace';
import { latin } from './latin';
import { textWidth } from './letters';
import { boxOf, coloursOf, lettersOf, subjectOf } from './library';
import { HOLE, type DrawingElement, type Element, type LayeredLogo, type TextElement } from './model';
import { AS_ORNAMENT, COMPANIONS } from './subjects';
import { bestOn, hexOf, isPlain, shadeOf, tinted, type Scheme } from './tint';

export const LAYOUTS = ['mark', 'stack', 'side', 'badge', 'badgeName', 'label', 'seal', 'crest', 'supporters', 'banner', 'lozenge', 'word', 'monogram', 'initial', 'name', 'wordmark', 'plate'] as const;
export type Layout = (typeof LAYOUTS)[number];

/** Those with no figure of their own. */
export const LETTERS_ONLY: readonly Layout[] = ['monogram', 'name', 'wordmark', 'plate'];

/** How a name is written: which case, how far apart. */
export interface Hand { lower?: boolean; title?: boolean; spacing?: number }

export interface Brief {
  style: StyleId;
  /** The figure, or null where letters are enough. */
  symbol: string | null;
  /** A second figure: another symbol of the same style, or an ornament. */
  second?: { kind: 'symbol' | 'ornament'; id: string } | undefined;
  name: string;
  trade: string;
  /** What letters may be shown. */
  text: 'name' | 'initials' | 'none';
  inks(id: string): string[];
  scheme: Scheme;
  /** A ground that was asked for. */
  shape?: string | undefined;
  /** Typefaces, lettering and colour of the name, where they are not those of the style. */
  faces?: readonly string[] | undefined;
  hand?: Hand | undefined;
  ink?: 'main' | 'light' | 'metal' | undefined;
  /** From 0 to 1: which of the equally good choices is taken. */
  at(i: number): number;
}

const round = (v: number) => Math.round(v * 10) / 10;
const pick = <T>(list: readonly T[], at: number): T => list[Math.min(list.length - 1, Math.floor(at * list.length))]!;
const upper = (text: string) => text.toLocaleUpperCase('it');

/** A symbol as large as an area allows, its ink in the middle of it. */
function into(id: string, cx: number, cy: number, w: number, h: number, colours: string[], more: Partial<DrawingElement> = {}): DrawingElement {
  const [bx, by, bw, bh] = boxOf(id);
  const s = Math.min(w / bw, h / bh);
  const way = more.mirror === true ? -1 : 1;
  return { kind: 'symbol', id, x: round(cx - (bx + bw / 2 - 50) * s * way), y: round(cy - (by + bh / 2 - 50) * s), size: round(s * 100), colours, ...more };
}
const shape = (id: string, x: number, y: number, size: number, colours: string[]): DrawingElement => ({ kind: 'shape', id, x, y, size, colours: fitted('shape', id, colours) });
const ornament = (id: string, x: number, y: number, size: number, colours: string[], more: Partial<DrawingElement> = {}): DrawingElement => ({ kind: 'ornament', id, x, y, size, colours: fitted('ornament', id, colours), ...more });
const fitted = (kind: 'shape' | 'ornament', id: string, colours: string[]) => Array.from({ length: Math.min(4, coloursOf({ kind, id })) }, (_, i) => colours[i] ?? colours.at(-1)!);

/** How each style writes. */
const HAND: Partial<Record<StyleId, Hand>> = {
  geometrico: { lower: true }, sfumato: { title: true }, linea: { spacing: 24 }, deco: { spacing: 10 }, araldico: { spacing: 10 }, incisione: { spacing: 12 }, monogramma: { spacing: 16 }, vintage: { spacing: 6 },
};

const handOf = (b: Brief): Hand => b.hand ?? HAND[b.style] ?? {};
const facesOf = (b: Brief, most: number): readonly string[] => (b.faces !== undefined && b.faces.length > 0 ? b.faces : kitOf(b.style).faces.slice(0, most));

function written(text: string, face: string, hand: Hand): string {
  if (!hasSmallLetters(face) || (hand.lower !== true && hand.title !== true)) return upper(text);
  return hand.lower === true ? text.toLocaleLowerCase('it') : text;
}

const line = (text: string, face: string, x: number, y: number, size: number, colour: string, spacing = 0, more: Partial<TextElement> = {}): TextElement => ({
  kind: 'text', text, face, x: round(x), y: round(y), size: round(size), colours: [colour], ...(spacing === 0 ? {} : { spacing }), ...more,
});

/** Most characters a text element takes. */
const TEXT_MAX = 24;
/** Short words that belong with the next one, and that a name cannot end with. */
const JOINTS = new Set('di del dello della dei degli delle da dal dalla e ed & il lo la i gli le l’ al alla per con in su the of and de'.split(' '));
/** The faces draw the letters of Latin alphabets, with their accents. */
const isWritable = (w: string) => /[A-Za-z0-9&]/.test(w.normalize('NFD'));
const isJoint = (w: string) => JOINTS.has(w.toLocaleLowerCase('it'));

/** A name in one or two parts that can stand on lines of their own; what does not fit is left out from the end. */
export function wordsOf(name: string): string[] {
  let words = latin(name).normalize('NFC').trim().replace(/\s+/g, ' ').split(' ').filter(isWritable).map((w) => w.slice(0, TEXT_MAX));
  while (words.length > 1 && words.join(' ').length > TEXT_MAX) words = words.slice(0, -1);
  while (words.length > 1 && isJoint(words.at(-1)!)) words = words.slice(0, -1);
  if (words.length < 2) return words.length === 0 ? ['Nome'] : words;
  // Parted where the two sides are most alike, never after a word that waits for the next.
  const cuts = words.map((_, i) => i).slice(1).filter((i) => !isJoint(words[i - 1]!));
  if (cuts.length === 0) return [words.join(' ')];
  const side = (i: number) => [words.slice(0, i).join(' '), words.slice(i).join(' ')] as const;
  const at = cuts.reduce((x, y) => (Math.max(...side(y).map((t) => t.length)) < Math.max(...side(x).map((t) => t.length)) ? y : x));
  return [...side(at)];
}
/** A name on a narrow ribbon: all of it if it is short, or else the part that says most. */
const ribbonName = (name: string) => { const parts = wordsOf(name); const whole = parts.join(' '); return upper(whole.length <= 15 ? whole : parts.find((p) => p.length > 3) ?? parts[0]!); };

export function initialsOf(name: string): string {
  const words = latin(name).normalize('NFD').replace(/[^A-Za-z0-9 ]/g, '').split(/\s+/).filter((w) => w.length > 0);
  const own = words.filter((w) => !isJoint(w));
  const [first = 'A', second] = own.length > 0 ? own : words;
  return upper(`${first[0]!}${second?.[0] ?? ''}`);
}

/** A name in one line, or in two where one would be small. `tall` is the height of its letters at most. */
function nameBlock(b: Brief, cx: number, cy: number, room: number, tall: number, colour: string, more: Partial<TextElement> = {}, lines = 2): TextElement[] {
  const face = pick(facesOf(b, 2), b.at(20));
  const spacing = handOf(b).spacing ?? 0;
  const words = wordsOf(b.name);
  const whole = written(words.join(' '), face, handOf(b));
  const one = Math.min(tall, room / textWidth(whole, face, 1, spacing));
  if (words.length < 2 || lines < 2 || one > tall * 0.62) return [line(whole, face, cx, cy, one, colour, spacing, more)];
  const [a, c] = [written(words[0]!, face, handOf(b)), written(words[1]!, face, handOf(b))];
  const size = Math.min(tall * 0.66, room / textWidth(a, face, 1, spacing));
  const under = Math.min(size * (words[1]!.length > words[0]!.length * 1.5 ? 0.9 : 0.72), room / textWidth(c, face, 1, spacing));
  const gap = size * 0.34;
  const top = cy - (size + gap + under) / 2;
  return [line(a, face, cx, top + size / 2, size, colour, spacing, more), line(c, face, cx, top + size + gap + under / 2, under, colour, spacing, more)];
}

/** Room for a figure inside each ground: middle, width and height, for a ground 100 wide. */
const INSIDE: Record<string, [cx: number, cy: number, w: number, h: number]> = {
  disco: [50, 50, 66, 66], quadrato: [50, 50, 76, 76], morbido: [50, 50, 74, 74], esagono: [50, 50, 62, 62], quadrifoglio: [50, 50, 66, 66], quarto: [50, 50, 64, 64], portale: [50, 56, 68, 66],
  cerchioAperto: [50, 47, 62, 62], riquadroAperto: [50, 47, 72, 70], anelli: [50, 50, 60, 60], scudo: [50, 47, 64, 62], scudoFrancese: [50, 46, 64, 62], scudoOvale: [50, 50, 52, 66], finestra: [50, 53, 60, 64],
  etichetta: [50, 50, 70, 70], moneta: [50, 50, 62, 62], losanga: [50, 50, 56, 56], scoppio: [50, 50, 58, 58], distintivo: [50, 49, 62, 62], fumetto: [50, 50, 66, 66], velo: [50, 50, 64, 64], ciottolo: [50, 50, 64, 64],
  piastrella: [50, 50, 72, 72], triangolo: [50, 64, 44, 44], goccia: [50, 62, 46, 46], tondoTagliato: [50, 50, 68, 68], quadroTagliato: [50, 50, 76, 76], stendardo: [50, 43, 68, 58], rombo: [50, 50, 52, 52],
  ottagono: [50, 50, 66, 66], arcoDeco: [50, 57, 66, 66], scalini: [50, 50, 70, 70], smerlo: [50, 50, 68, 68], rondella: [50, 50, 40, 40], corona: [50, 50, 39, 39],
};
export const canHold = (id: string) => INSIDE[id] !== undefined;

/** Grounds each style puts a figure on, the usual ones first. */
export const GROUNDS: Partial<Record<StyleId, string[]>> = {
  geometrico: ['disco', 'morbido', 'esagono', 'quadrifoglio', 'quarto', 'portale', 'quadrato'], linea: ['cerchioAperto', 'riquadroAperto', 'anelli'],
  araldico: ['scudo', 'scudoFrancese', 'scudoOvale'], incisione: ['moneta', 'etichetta', 'finestra', 'scudoOvale'], vintage: ['losanga', 'etichetta', 'smerlo'], mascotte: ['scoppio', 'distintivo', 'fumetto', 'disco'],
  sfumato: ['velo', 'ciottolo', 'piastrella', 'piastrella'], negativo: ['disco', 'morbido', 'esagono'], intaglio: ['tondoTagliato', 'quadroTagliato', 'stendardo'], isometrico: ['esagono', 'disco'],
  deco: ['arcoDeco', 'scalini', 'ottagono', 'rombo'], monogramma: ['anelli', 'rombo', 'ottagono', 'moneta'],
};
/** Grounds that are only lines: what is on them is seen on the dark of the game. */
const OPEN = new Set(['cerchioAperto', 'riquadroAperto', 'anelli', 'rombo', 'ottagono']);

interface Ground { element: DrawingElement; inside: [number, number, number, number]; colour: string | null }

/** A ground of the brief's own style, coloured so that the figure is seen on it. `at` is where its middle goes. */
function groundFor(b: Brief, x: number, y: number, size: number): Ground {
  const { scheme: k } = b;
  const id = b.shape !== undefined && canHold(b.shape) ? b.shape : pick(GROUNDS[b.style] ?? ['disco'], b.at(10));
  const [cx, cy, w, h] = INSIDE[id]!;
  const s = size / 100;
  const inside: Ground['inside'] = [x + (cx - 50) * s, y + (cy - 50) * s, w * s, h * s];
  if (OPEN.has(id)) return { element: shape(id, x, y, size, [b.style === 'deco' || b.style === 'monogramma' ? k.metal : k.main]), inside, colour: null };
  const paper = id === 'moneta' || id === 'etichetta' || id === 'finestra' || (id === 'scudoOvale' && b.style === 'incisione');
  if (paper) return { element: shape(id, x, y, size, [k.light, k.deep]), inside, colour: k.light };
  if (id === 'velo' || id === 'ciottolo' || id === 'piastrella') return { element: shape(id, x, y, size, [k.main, k.field]), inside, colour: k.field };
  if (id === 'arcoDeco' || id === 'scalini') return { element: shape(id, x, y, size, [k.metal, k.deep]), inside, colour: k.deep };
  if (id === 'scoppio' || id === 'distintivo' || id === 'fumetto') return { element: shape(id, x, y, size, [k.accent, k.deep]), inside, colour: k.accent };
  if (id === 'losanga') return { element: shape(id, x, y, size, [k.field, k.light]), inside, colour: k.field };
  if (id.startsWith('scudo')) return { element: shape(id, x, y, size, [k.field, k.metal, k.light]), inside, colour: k.field };
  // A plain ground: light or dark, whichever sets the figure off.
  const inks = b.symbol === null ? [k.light] : b.inks(b.symbol).slice(0, 2);
  const worst = (c: string) => Math.min(...inks.map((ink) => contrast(ink, c)));
  const colour = b.style === 'negativo' || b.style === 'intaglio' ? k.field : [k.field, k.light, '#fff3dc'].reduce((x, y) => (worst(y) > worst(x) ? y : x));
  return { element: shape(id, x, y, size, [colour, k.deep]), inside, colour };
}

/** The colours of a figure on a ground: another main colour where its own would be lost. */
function inksOn(b: Brief, id: string, ground: string | null): string[] {
  const inks = b.inks(id);
  if (ground === null) return inks;
  const least = Math.max(...inks.slice(0, 2).map((c) => contrast(c, ground)));
  if (b.style === 'incisione') return [ground, inks[1] ?? b.scheme.deep];
  // A character has an outline of its own.
  if (b.style === 'mascotte') return inks;
  // These grounds pass from the main colour to the field: the figure has to be told from both.
  if (b.style === 'sfumato') {
    const worst = (c: string) => Math.min(contrast(c, b.scheme.main), contrast(c, ground));
    if (Math.max(...inks.slice(0, 2).map(worst)) >= 1.7) return inks;
    return tinted(inks, worst(b.scheme.light) >= worst(b.scheme.deep) ? b.scheme.light : b.scheme.deep);
  }
  if (least >= 2.1) return inks;
  // On a coat of arms metal goes on colour, never black.
  return [b.style === 'araldico' ? bestOn(ground, b.scheme.light, b.scheme.metal) : bestOn(ground, b.scheme.light, b.scheme.deep, b.scheme.metal), ...inks.slice(1)];
}

/** Where the second figure goes, beside the first one that has already been placed. */
function withSecond(b: Brief, first: DrawingElement, area: [number, number, number, number]): Element[] {
  const { second } = b;
  if (second === undefined) return [first];
  const [cx, cy, w, h] = area;
  const how = COMPANIONS[subjectOf(second.id)] ?? (second.kind === 'ornament' && second.id === 'corona' ? 'above' : second.kind === 'ornament' ? 'below' : 'beside');
  const gap = { outline: { width: 1.6, colour: HOLE } };
  const add = (x: number, y: number, bw: number, bh: number): Element => (second.kind === 'symbol'
    ? into(second.id, x, y, bw, bh, b.inks(second.id), gap)
    : ornament(second.id, x, y, Math.min(bw, bh * 1.4), second.id === 'corona' ? [b.scheme.metal, b.scheme.accent, b.scheme.field] : [b.scheme.light], gap));
  const { symbol } = b;
  if (symbol === null) return [first];
  const small = (y: number, bw: number, bh: number) => into(symbol, cx, y, bw, bh, first.colours);
  switch (how) {
    // The crown sits on the head, a little into it.
    case 'above': return [small(cy + h * 0.12, w, h * 0.76), add(cx, cy - h * 0.36, w * 0.42, h * 0.27)];
    case 'below': return [small(cy - h * 0.09, w, h * 0.82), add(cx, cy + h * 0.38, w * 0.98, h * 0.26)];
    case 'sky': return [add(cx + w * 0.3, cy - h * 0.31, w * 0.4, h * 0.38), { ...small(cy + h * 0.08, w * 0.88, h * 0.82), ...gap }];
    default: return [into(symbol, cx - w * 0.12, cy - h * 0.06, w * 0.8, h * 0.84, first.colours), add(cx + w * 0.3, cy + h * 0.24, w * 0.46, h * 0.5)];
  }
}

const figure = (b: Brief, area: [number, number, number, number], ground: string | null = null): Element[] => {
  if (b.symbol === null) return [];
  const [x, y, w, h] = area;
  return withSecond(b, into(b.symbol, x, y, w, h, inksOn(b, b.symbol, ground)), area).map((e) => sticker(b, e));
};

/** Characters are cut out like stickers. */
function sticker(b: Brief, e: Element): Element {
  return b.style === 'mascotte' && e.kind === 'symbol' ? { ...e, outline: { width: 1.8, colour: b.scheme.light } } : e;
}

const nameColour = (b: Brief) => (b.style === 'negativo' || b.style === 'linea' ? b.inks(b.symbol ?? '')[0] ?? b.scheme.main : b.style === 'deco' || b.style === 'monogramma' ? b.scheme.metal : b.scheme.light);
const nameLook = (b: Brief): Partial<TextElement> => (b.style === 'mascotte' ? { outline: { width: 2.6, colour: b.scheme.field } } : {});

const logo = (b: Brief, elements: Element[], width = 100): LayeredLogo => ({ style: b.style, width, elements: elements.slice(0, 8) });

/** The first word of a name, and which of its letters the drawing `id` can stand for; null where there is none. */
export function letterFor(name: string, id: string): { word: string; bare: string; letter: string } | null {
  const word = upper(name.normalize('NFC').trim().split(/\s+/).find((w) => !isJoint(w)) ?? '');
  const bare = [...word].map((c) => c.normalize('NFD')[0]!).join('');
  const letter = lettersOf(id).letters.find((l) => bare.includes(l));
  return letter === undefined || word.length > 14 || word.length < 2 ? null : { word, bare, letter };
}

/** A word where the drawing `id` stands for the letters it replaces. Null where the word has none of them. */
export function figuredWord(name: string, id: string, face: string, ink: string, inks: string[], most = 250): LayeredLogo | null {
  const found = letterFor(name, id);
  if (found === null) return null;
  const { word, bare, letter } = found;
  const { wide } = lettersOf(id);
  const at = bare.indexOf(letter);
  const [before, after] = [[...word].slice(0, at).join(''), [...word].slice(at + letter.length).join('')];
  const wideAt = (size: number) => {
    const gap = size * 0.09 - (letter === 'A' || letter === 'V' || letter === 'Y' ? size * 0.05 : 0);
    const [a, c, w] = [before === '' ? 0 : textWidth(before, face, size), after === '' ? 0 : textWidth(after, face, size), size * wide];
    return { gap, a, c, w, total: a + (a > 0 ? gap : 0) + w + (c > 0 ? gap : 0) + c };
  };
  const size = Math.min(34, (34 * (most - 14)) / wideAt(34).total);
  const { gap, a, c, w, total } = wideAt(size);
  const width = Math.max(100, Math.min(260, Math.ceil(total + 14)));
  let x = (width - total) / 2;
  const elements: Element[] = [];
  if (a > 0) { elements.push(line(before, face, x + a / 2, 50, size, ink)); x += a + gap; }
  elements.push({ kind: 'symbol', id, x: round(x + w / 2), y: 50, size: round(size), colours: inks });
  x += w + gap;
  if (c > 0) elements.push(line(after, face, x + c / 2, 50, size, ink));
  return { style: 'scritta', width, elements };
}

const MONOGRAM_FACES = ['nastro', 'romano', 'didone'];

type Maker = (b: Brief) => LayeredLogo | null;

const MAKERS: Record<Layout, Maker> = {
  mark: (b) => (b.symbol === null ? null : logo(b, figure(b, [50, 50, 92, 92]))),
  stack: (b) => {
    if (b.symbol === null) return null;
    const text = nameBlock(b, 50, 86, 90, 14, nameColour(b), nameLook(b));
    const isTwo = text.length > 1;
    return logo(b, [...figure(b, isTwo ? [50, 33, 80, 60] : [50, 37, 82, 68]), ...text]);
  },
  side: (b) => {
    if (b.symbol === null) return null;
    const text = nameBlock(b, 0, 50, 142, 25, nameColour(b), nameLook(b));
    const wide = Math.max(...text.map((e) => textWidth(e.text, e.face, e.size, e.spacing)));
    // Lines start at the same place.
    const from = 100;
    return logo(b, [...figure(b, [46, 50, 80, 84]), ...text.map((e) => ({ ...e, x: round(from + textWidth(e.text, e.face, e.size, e.spacing) / 2) }))], Math.min(260, Math.max(110, Math.ceil(from + wide + 8))));
  },
  badge: (b) => {
    if (b.symbol === null) return null;
    const g = groundFor(b, 50, 50, 98);
    return logo(b, [g.element, ...figure(b, g.inside, g.colour)]);
  },
  badgeName: (b) => {
    if (b.symbol === null) return null;
    const text = nameBlock(b, 50, 87, 92, 12, nameColour(b), nameLook(b));
    const g = groundFor(b, 50, text.length > 1 ? 36 : 38.5, text.length > 1 ? 70 : 76);
    return logo(b, [g.element, ...figure(b, g.inside, g.colour), ...text]);
  },
  // Figure and name on the same label.
  label: (b) => {
    if (b.symbol === null) return null;
    const { scheme: k } = b;
    const id = b.shape === 'finestra' || b.shape === 'etichetta' ? b.shape : b.at(11) < 0.5 ? 'etichetta' : 'finestra';
    const colours = b.style === 'vintage' && b.at(12) < 0.6 ? [k.field, k.light] : [k.light, k.deep];
    const text = nameBlock(b, 50, 80, 66, 9.5, colours[1]!, {}, 2);
    return logo(b, [shape(id, 50, 50, 98, id === 'finestra' ? colours : colours), ...figure(b, [50, id === 'finestra' ? 42 : 40, 62, 52], colours[0]!), ...text]);
  },
  // The name goes round the figure.
  seal: (b) => {
    if (b.symbol === null) return null;
    const { scheme: k } = b;
    const id = b.shape === 'rondella' || b.shape === 'corona' ? b.shape : b.at(11) < 0.6 ? 'rondella' : 'corona';
    const [r, face] = [id === 'rondella' ? 36.4 : 35.2, b.at(12) < 0.5 ? 'egizio' : 'stretto'];
    const [first, second = b.trade] = wordsOf(b.name).length > 1 ? [wordsOf(b.name)[0]!, wordsOf(b.name)[1]!] : [wordsOf(b.name)[0]!];
    const arc = (text: string, y: number, way: 1 | -1) => {
      const word = upper(text).slice(0, TEXT_MAX);
      return line(word, face, 50, y, Math.min(8.8, (r * 2.15) / textWidth(word, face, 1, 12)), k.light, 12, { arc: r * way });
    };
    // An engraving is ink on paper.
    const isLight = b.style === 'incisione' || b.at(13) < 0.45;
    const inner = isLight ? k.light : k.deep;
    return logo(b, [shape(id, 50, 50, 100, [k.light, k.field, inner]), ...figure(b, [50, 50, 42, 42], inner), arc(first, 50 - r, 1), ...(second === '' ? [] : [arc(second, 50 + r, -1)])]);
  },
  crest: (b) => {
    if (b.symbol === null) return null;
    const { scheme: k } = b;
    const id = b.shape?.startsWith('scudo') === true && canHold(b.shape) ? b.shape : pick(['scudo', 'scudoFrancese', 'scudoOvale'], b.at(11));
    const words = ribbonName(b.name);
    const [cx, cy, w, h] = INSIDE[id]!;
    const s = 0.66;
    const text = line(words, 'romano', 50, 90.6, Math.min(8.4, 62 / textWidth(words, 'romano', 1, 8)), k.light, 8, { arc: -166 });
    return logo(b, [ornament('corona', 50, 9.5, 24, [k.metal, k.accent, k.field]), shape(id, 50, 47, 66, [k.field, k.metal, k.light]), ...figure(b, [50 + (cx - 50) * s, 47 + (cy - 50) * s, w * s, h * s], k.field), ornament('cartiglio', 50, 86.5, 98, [k.field, k.metal]), text]);
  },
  // Two beasts hold the shield, on it the initials.
  supporters: (b) => {
    if (b.symbol === null || b.second !== undefined) return null;
    const { scheme: k } = b;
    const inks = b.inks(b.symbol);
    const words = ribbonName(b.name);
    const letter = initialsOf(b.name).slice(0, 1);
    return logo(b, [ornament('corona', 65, 11, 24, [k.metal, k.accent, k.field]), into(b.symbol, 25, 47, 46, 52, inks, { mirror: true }), into(b.symbol, 105, 47, 46, 52, inks), shape('scudoFrancese', 65, 48, 54, [k.field, k.metal]),
      line(letter, 'romano', 65, 46, 24, k.light), ornament('cartiglio', 65, 84, 104, [k.field, k.metal]), line(words, 'romano', 65, 88.3, Math.min(8.4, 66 / textWidth(words, 'romano', 1, 8)), k.light, 8, { arc: -186 })], 130);
  },
  banner: (b) => {
    if (b.symbol === null) return null;
    const { scheme: k } = b;
    const text = nameBlock(b, 50, 79, 70, 11, k.light, {}, 1);
    return logo(b, [...figure(b, [50, 36, 84, 66]), ornament('fascia', 50, 80, 100, [k.field, k.light], { outline: { width: 1.4, colour: HOLE } }), ...text]);
  },
  lozenge: (b) => {
    if (b.symbol === null) return null;
    const { scheme: k } = b;
    const text = nameBlock(b, 50, 71.6, 74, 10.5, k.light, {}, 1);
    return logo(b, [shape('losanga', 50, 50, 90, [k.field, k.light]), ...figure(b, [50, 41, 48, 40], k.field), ornament('fascia', 50, 72.5, 100, [k.deep, k.metal]), ...text]);
  },
  word: (b) => (b.symbol === null ? null : figuredWord(b.name, b.symbol, pick(['massiccio', 'grottesco'], b.at(11)), b.scheme.light, b.inks(b.symbol))),
  monogram: (b) => {
    const { scheme: k } = b;
    const initials = initialsOf(b.name);
    const face = pick(b.faces !== undefined && b.faces.length > 0 ? b.faces.filter((f) => MONOGRAM_FACES.includes(f)) : MONOGRAM_FACES, b.at(11));
    const frame = b.shape !== undefined && canHold(b.shape) ? b.shape : pick(['anelli', 'rombo', 'ottagono', 'alloro', ''], b.at(12));
    const colours = [k.light, k.main];
    const cy = b.text === 'initials' ? 50 : 39;
    const large = b.text === 'initials' ? 98 : 74;
    const tall = (frame === '' ? 0.62 : frame === 'rombo' ? 0.34 : 0.42) * large;
    const lace = initials.length > 1 ? laceOf(initials, face) : { spacing: 0, drop: 0 };
    const letters: TextElement = {
      kind: 'text', text: initials, face, x: 50, y: cy, size: round(Math.min(tall, (tall * 1.75) / Math.max(1, textWidth(initials, face, 1, lace.spacing)))), colours: initials.length > 1 ? colours : [k.light],
      ...(initials.length > 1 ? { spacing: lace.spacing, laced: true, ...(lace.drop === 0 ? {} : { drop: lace.drop }) } : {}),
    };
    const around = frame === '' ? [] : frame === 'alloro' ? [ornament('alloro', 50, cy, large, [k.main])] : [shape(frame, 50, cy, large, frame === 'moneta' ? [k.field, k.metal] : [k.metal])];
    return logo(b, [...around, letters, ...(b.text === 'initials' ? [] : nameBlock(b, 50, 88, 90, 9.5, k.light))]);
  },
  // A large initial with the figure in front of it.
  initial: (b) => {
    if (b.symbol === null) return null;
    const { scheme: k } = b;
    const letter = initialsOf(b.name).slice(0, 1);
    const clear = [k.field, k.light, k.accent, k.main].filter((c) => contrast(c, '#162830') >= 2.4);
    const seen = bestOn(b.inks(b.symbol)[0]!, ...(clear.length > 0 ? clear : [k.light]));
    return logo(b, [line(letter, 'massiccio', 44, 46, Math.min(84, 88 / textWidth(letter, 'massiccio', 1)), seen), { ...into(b.symbol, 60, 60, 74, 72, b.inks(b.symbol)), outline: { width: 2, colour: HOLE } }]);
  },
  name: (b) => {
    const face = pick(facesOf(b, 3), b.at(11));
    const { scheme: k } = b;
    const spacing = handOf(b).spacing ?? 0;
    const [first, second] = [wordsOf(b.name)[0]!, wordsOf(b.name).slice(1).join(' ')];
    const text = b.text === 'initials' ? initialsOf(b.name) : written(first, face, handOf(b));
    const size = Math.min(b.text === 'initials' ? 70 : 40, (b.text === 'initials' ? 84 : 190) / textWidth(text, face, 1, spacing));
    const wide = textWidth(text, face, size, spacing);
    const width = Math.max(100, Math.ceil(wide + 16));
    const under = kitOf(b.style).ornaments.find((id) => ['filetto', 'puntini', 'svolazzo', 'baffo', 'filettoDeco', 'pennellata', 'sfumatura', 'raggi'].includes(id)) ?? 'filetto';
    const below = second === '' || b.text === 'initials'
      ? [ornament(under, width / 2, 50 + size * 0.62 + 8, Math.min(wide, 90), [k.main, k.accent])]
      : [line(written(second, face, handOf(b)), face, width / 2, 50 + size * 0.62 + 9, Math.min(size * 0.42, (wide * 0.94) / textWidth(second, face, 1, 24)), k.main, 24)];
    return logo(b, [{ ...line(text, face, width / 2, 50 - size * 0.12, size, k.light, spacing), ...nameLook(b) }, ...below], width);
  },
  // The name alone, in the colour of the company.
  wordmark: (b) => {
    const { scheme: k } = b;
    const face = pick(facesOf(b, 2), b.at(11));
    const spacing = handOf(b).spacing ?? 0;
    const parts = wordsOf(b.name).map((w) => written(w, face, handOf(b)));
    const [first, second] = [parts[0]!, parts[1]];
    const ink = b.ink === undefined ? k.main : k[b.ink];
    const isTwo = second !== undefined && first.length + second.length > 9;
    // One of the two words is often enough; or the second goes under, small and wide or as large as the first.
    const how = second === undefined || b.at(13) < 0.3 ? 'one' : !isTwo ? 'both' : b.at(13) < 0.66 ? 'under' : 'even';
    const top = how === 'both' ? `${first} ${second}` : first;
    const size = Math.min(how === 'even' ? 34 : 40, 226 / textWidth(top, face, 1, spacing), ...(how === 'even' ? [226 / textWidth(second!, face, 1, spacing)] : []));
    const wide = Math.max(textWidth(top, face, size, spacing), how === 'even' ? textWidth(second!, face, size, spacing) : 0);
    const width = Math.max(100, Math.ceil(wide + 14));
    if (how === 'one' || how === 'both') return logo(b, [line(top, face, width / 2, 50, size, ink, spacing)], width);
    if (how === 'even') {
      // Both start at the same place.
      const from = (width - wide) / 2;
      const at = (text: string) => from + textWidth(text, face, size, spacing) / 2;
      return logo(b, [line(first, face, at(first), 50 - size * 0.62, size, ink, spacing), line(second!, face, at(second!), 50 + size * 0.62, size, b.at(14) < 0.5 ? ink : k.light, spacing)], width);
    }
    const small = Math.min(size * 0.36, (wide * 0.96) / textWidth(second!, face, 1, 28));
    return logo(b, [line(first, face, width / 2, 50 - small * 0.9, size, ink, spacing), line(second!, face, width / 2, 50 + size * 0.62 + small * 0.35, small, ink === k.light ? k.main : k.light, 28)], width);
  },
  // The name on a plate of one strong colour, like a sign over a door.
  plate: (b) => {
    const { scheme: k } = b;
    const id = b.shape ?? 'barra';
    const face = pick(facesOf(b, 2), b.at(11));
    const spacing = Math.min(8, handOf(b).spacing ?? 0);
    const parts = wordsOf(b.name).map((w) => written(w, face, handOf(b)));
    const strong = shadeOf(k.main);
    const plate = b.at(12) < 0.14 ? k.light : isPlain(strong) ? k.main : hexOf({ ...strong, s: Math.min(strong.h > 80 && strong.h < 195 ? 0.62 : 0.9, strong.s * 1.08), l: strong.h > 38 && strong.h < 190 ? 0.5 : 0.52 });
    const ink = plate === k.light ? bestOn(plate, k.field, k.deep) : contrast('#ffffff', plate) >= 2.9 ? '#ffffff' : k.deep;
    if (id === 'barra' || id === 'pillola') {
      const text = parts.length > 1 && parts.join(' ').length <= 11 ? parts.join(' ') : parts[0]!;
      const size = Math.min(34, (id === 'barra' ? 172 : 152) / textWidth(text, face, 1, spacing));
      const wide = textWidth(text, face, size, spacing);
      const across = Math.max(wide + size * (id === 'barra' ? 0.8 : 1.3), size * 3);
      // The drawing is 44 high for 100 of width.
      const stretch = Math.max(0.4, Math.min(1.2, (size * (id === 'barra' ? 1.9 : 2.2)) / (across * 0.44)));
      const width = Math.max(100, Math.min(260, Math.ceil(across + 4)));
      return logo(b, [{ ...shape(id, width / 2, 50, round(across), [plate]), stretch: Math.round(stretch * 100) / 100 }, line(text, face, width / 2, 50, size, ink, spacing)], width);
    }
    const [, , w] = INSIDE[id] ?? [50, 50, 70, 70];
    const room = Math.min(86, w * 1.14);
    const lines = parts.length > 1 && b.at(13) < 0.6 ? parts : [parts[0]!];
    const size = Math.min(lines.length > 1 ? 26 : 34, ...lines.map((t) => room / textWidth(t, face, 1, spacing)));
    return logo(b, [shape(id, 50, 50, 98, [plate, ink]), ...lines.map((t, i) => line(t, face, 50, 50 + (i - (lines.length - 1) / 2) * size * 1.32, size, ink, spacing))]);
  },
};

/** What each style does best, and how often. */
export const HABITS: Record<StyleId, Partial<Record<Layout, number>>> = {
  geometrico: { mark: 4, stack: 5, side: 0.6, badge: 6, badgeName: 4, initial: 1.2 },
  linea: { mark: 3, stack: 5, side: 0.6, badge: 4, badgeName: 4 },
  araldico: { crest: 5, badge: 4, stack: 3, supporters: 2, badgeName: 1 },
  incisione: { stack: 5, label: 4, badge: 3, mark: 2 },
  vintage: { seal: 5, banner: 4, lozenge: 2, label: 1.5, stack: 2, badge: 1 },
  mascotte: { stack: 5, mark: 2.5, badge: 5, side: 0.3 },
  sfumato: { mark: 3, stack: 5, side: 0.7, badge: 4 },
  negativo: { mark: 4, stack: 4, side: 0.6, badge: 5, badgeName: 3 },
  scritta: { word: 1 },
  monogramma: { monogram: 1 },
  intaglio: { stack: 5, mark: 2.5, badge: 5, badgeName: 3, initial: 1.2 },
  isometrico: { stack: 5, mark: 4, side: 0.6, badge: 4 },
  deco: { stack: 5, badge: 4, badgeName: 2, mark: 2, name: 0.6 },
};
const WITH_NAME: readonly Layout[] = ['stack', 'side', 'badgeName', 'label', 'seal', 'crest', 'supporters', 'banner', 'lozenge', 'word', 'name', 'wordmark', 'plate'];
/** Whether a layout suits what may be written. */
export const suits = (layout: Layout, text: Brief['text']): boolean => (text === 'name' || (text === 'none' ? !WITH_NAME.includes(layout) && layout !== 'monogram' && layout !== 'initial' : layout === 'monogram' || layout === 'initial' || layout === 'name'));

export const compose = (layout: Layout, brief: Brief): LayeredLogo | null => MAKERS[layout](brief);

/** The ornament that says the same as a subject, for the styles that do not draw it. */
export const asOrnament = (subject: string): { kind: 'ornament'; id: string } | undefined => (AS_ORNAMENT[subject] === undefined ? undefined : { kind: 'ornament', id: AS_ORNAMENT[subject]! });
