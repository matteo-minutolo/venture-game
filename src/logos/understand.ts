/** Reads an Italian description of a logo: what is wanted, what is not, and what could not be understood. */
import type { Mood } from './colours';
import { CUES, corrected, FILLERS, formsOf, plain, REFUSALS, TURNS, wordsOf } from './italian';
import type { Word } from './italian';
import { SYMBOL_TAGS } from './symbolTags';
import type { ShapeId } from './types';
import {
  BRANDS, COLOUR_CUES, COLOUR_WORDS, IDEAS, KINDS, LETTERS_ALONE, MOOD_WORDS, NEAREST, SHAPE_WORDS, SHOWN_WORDS, STYLE_WORDS,
} from './vocabulary';
import type { ColourWord, Showing, StyleId } from './vocabulary';
import { DIRECT_WORDS, KIND_MEMBERS, leadOf, subjectsFor } from './v2/subjects';
import { MANNERS_SAID } from './v2/manners';
import { STYLES_SAID } from './v2/styleWords';
import type { StyleId as DrawingStyle } from './v2/catalogue';

/** Something asked for, or refused. The player can take each away. */
export interface Wish {
  /** The same thing said twice has the same one. */
  id: string;
  /** As the player said it, mistakes corrected. */
  label: string;
  refused: boolean;
  /** How strongly it calls for each subject; for a refusal, the subjects to leave out. */
  symbols: Record<string, number>;
  colours: ColourWord[];
  shapes: ShapeId[];
  styles: StyleId[];
  moods: Mood[];
  showing: Showing | null;
  /** Ways of drawing that were named: "una mascotte", "stile art déco". */
  drawn: DrawingStyle[];
  /** What it names, where there is a drawing of it; empty where it only leads to one. */
  figures: string[];
  /** Signs of a trade it should look like, as "da supermercato": see `v2/manners.ts`. */
  manners: readonly string[];
  /** Said together with the thing before: "un leone con la corona". */
  joined: boolean;
}

export interface Understood {
  wishes: Wish[];
  /** Words there is no drawing for, with the nearest there are. */
  nearest: { word: string; symbols: string[] }[];
  /** Words that meant nothing here. */
  unused: string[];
  /** Names of others, whose marks are not imitated. */
  brands: { word: string; symbols: string[] }[];
}

interface Meaning {
  direct: string[];
  related: string[];
  near: string[] | null;
  brand: string[] | null;
  colours: ColourWord[];
  shapes: ShapeId[];
  styles: StyleId[];
  moods: Mood[];
  showing: Showing | null;
  drawn: DrawingStyle[];
}

const LONGEST = 4;

function nothing(): Meaning {
  return { direct: [], related: [], near: null, brand: null, colours: [], shapes: [], styles: [], moods: [], showing: null, drawn: [] };
}

interface Lexicon {
  /** Every form of every word known. */
  forms: Map<string, Meaning>;
  /** Beginnings that are enough, as "ripar" for ripariamo and riparatore. */
  stems: [string, string[]][];
  /** Forms worth correcting a mistake to. */
  known: string[];
}

function buildLexicon(): Lexicon {
  const lemmas = new Map<string, Meaning>();
  const stems = new Map<string, string[]>();
  // As descriptions are read: no accents, apostrophes or articles.
  const key = (word: string) => wordsOf(word).map((w) => w.text).join(' ') || plain(word);
  const at = (word: string) => {
    const lemma = key(word);
    let meaning = lemmas.get(lemma);
    if (meaning === undefined) lemmas.set(lemma, (meaning = nothing()));
    return meaning;
  };
  const push = (list: string[], ids: readonly string[]) => { for (const id of ids) if (!list.includes(id)) list.push(id); };
  for (const [id, tags] of Object.entries(SYMBOL_TAGS)) {
    const { exact, to } = leadOf(id);
    const [named = '', around = ''] = tags.split(';');
    for (const word of named.split(',').map((w) => w.trim()).filter(Boolean)) {
      if (word.endsWith('*')) stems.set(plain(word.slice(0, -1)), [...(stems.get(plain(word.slice(0, -1))) ?? []), ...to]);
      else if (exact) push(at(word).direct, to);
      else { const m = at(word); push(m.near ??= [], to); }
    }
    for (const word of around.split(',').map((w) => w.trim()).filter(Boolean)) {
      if (word.endsWith('*')) stems.set(plain(word.slice(0, -1)), [...new Set([...(stems.get(plain(word.slice(0, -1))) ?? []), ...to])]);
      else push(at(word).related, to);
    }
  }
  for (const [word, things] of IDEAS) push(at(word).related, subjectsFor(things));
  for (const [word, things] of NEAREST) push(at(word).near ??= [], subjectsFor(things));
  for (const [word, subject] of DIRECT_WORDS) push(at(word).direct, [subject]);
  for (const [word, things] of BRANDS) at(word).brand = things.filter((id) => leadOf(id).exact).flatMap((id) => leadOf(id).to);
  for (const [word, style] of STYLES_SAID) at(word).drawn.push(style);
  for (const [word, colour] of COLOUR_WORDS) at(word).colours.push(colour);
  for (const [word, moods] of MOOD_WORDS) at(word).moods.push(...moods);
  for (const [word, shapes] of SHAPE_WORDS) at(word).shapes.push(...shapes);
  for (const [word, showing] of SHOWN_WORDS) at(word).showing = showing;
  for (const [word, style] of STYLE_WORDS) at(word).styles.push(style);

  // What there is a drawing of needs nothing in its place.
  for (const meaning of lemmas.values()) if (meaning.direct.length > 0 || meaning.shapes.length > 0) meaning.near = null;
  // A plural never takes the place of a word that is in the list itself, as "porte" of "porta" and "porto".
  const forms = new Map(lemmas);
  const join = (a: Meaning, b: Meaning): Meaning => ({
    ...a, direct: [...new Set([...a.direct, ...b.direct])], related: [...new Set([...a.related, ...b.related])], near: a.near ?? b.near,
    colours: [...a.colours, ...b.colours], shapes: [...a.shapes, ...b.shapes], styles: [...a.styles, ...b.styles], moods: [...a.moods, ...b.moods], drawn: [...a.drawn, ...b.drawn],
  });
  for (const [lemma, meaning] of lemmas) {
    if (meaning.brand !== null) continue;
    const [first = '', ...rest] = lemma.split(' ');
    // Colours and qualities agree with what they are said of.
    const isQuality = meaning.colours.length + meaning.moods.length + meaning.styles.length + meaning.shapes.length > 0 && first.endsWith('o');
    const more = isQuality ? ['a', 'e'].map((end) => first.slice(0, -1).replace(/([cg])$/, end === 'e' ? '$1h' : '$1') + end) : [];
    const tail = rest.length === 0 ? [''] : [` ${rest.join(' ')}`, ` ${rest.map((w) => (w.length > 3 ? formsOf(w)[0] ?? w : w)).join(' ')}`];
    for (const form of [...formsOf(first), ...more]) {
      for (const end of new Set(tail)) {
        if (lemmas.has(form + end)) continue;
        // "lenti" are glasses as well as slow: both are kept, and the sector decides.
        const other = forms.get(form + end);
        forms.set(form + end, other === undefined || other === meaning ? meaning : join(other, meaning));
      }
    }
  }
  return {
    forms, stems: [...stems].sort((a, b) => b[0].length - a[0].length),
    known: [...forms].filter(([, m]) => m.brand === null).map(([form]) => form),
  };
}

let built: Lexicon | null = null;
/** Made the first time it is needed: only who describes a logo pays for it. */
const lexicon = () => (built ??= buildLexicon());

interface Found {
  meaning: Meaning;
  /** How many words it took. */
  length: number;
  label: string;
}

/** Alone between commas, as "mare, ancora, blu": there it can only be a thing. */
const isListed = (words: Word[], at: number) => words[at]!.after === ',' && (words[at + 1]?.after ?? '.') !== '';

function lookUp(words: Word[], from: number, isFuzzy: boolean): Found | null {
  const { forms, stems, known } = lexicon();
  for (let length = Math.min(LONGEST, words.length - from); length >= 1; length--) {
    const run = words.slice(from, from + length);
    // Words with a comma or a full stop between them are not one name.
    if (run.slice(1).some((w) => w.after !== '')) continue;
    // Words like "porta" are more often a verb than a thing, unless it is "una porta".
    if (length === 1 && FILLERS.has(run[0]!.text) && !run[0]!.isThing && !isListed(words, from)) return null;
    const meaning = forms.get(run.map((w) => w.text).join(' '));
    if (meaning !== undefined) return { meaning, length, label: run.map((w) => w.written).join(' ').toLowerCase() };
  }
  const { text, written } = words[from]!;
  if (FILLERS.has(text)) return null;
  const stem = stems.find(([start]) => text.startsWith(start) && text.length <= start.length + 7);
  if (stem !== undefined) return { meaning: { ...nothing(), related: stem[1] }, length: 1, label: written.toLowerCase() };
  // "stampiamo", "coltivando": the same as the thing they are the verb of.
  const root = /^(.{5,})(?:iamo|ando|endo|iate|avano|atore|atrice)$/.exec(text)?.[1];
  const thing = root === undefined ? undefined : known.find((form) => form.startsWith(root) && form.length <= root.length + 3);
  if (thing !== undefined) return { meaning: forms.get(thing)!, length: 1, label: written.toLowerCase() };
  const base = /^(.{3,})issim[oaie]$/.exec(text)?.[1];
  const plainForm = base === undefined ? undefined : [`${base}o`, `${base}e`, `${base}io`].find((form) => forms.has(form));
  if (plainForm !== undefined) return { meaning: forms.get(plainForm)!, length: 1, label: written.toLowerCase() };
  const right = isFuzzy ? corrected(text, known) : null;
  return right === null ? null : { meaning: forms.get(right)!, length: 1, label: right };
}

/** What a symbol is worth when it is the thing named, and when it only goes with it. */
const DIRECT = 10;
const RELATED = 3;
/** What is described as the logo counts more than what the company does. */
const ASKED = 2.2;
const THING = 1.8;
/** Only the nearest thing to the one that was named. */
const NEAR = 0.7;
const IN_NAME = 0.6;

const NUMBERS = new Set('due tre quattro cinque sei sette otto nove dieci dodici venti cento mille alcuni alcune molti molte tanti tante pochi poche'.split(' '));
/** Things of the feminine, which with "il" or "un" are colours: "un rosa antico". */
const FEMININE = new Set('rosa viola pesca nocciola albicocca prugna melanzana'.split(' '));
const NAMED_COLOURS = new Set(COLOUR_WORDS.map(([word]) => plain(word)));

/** Whether a word that may name a colour or a thing is the thing: "due limoni" and "la rosa", not "color limone" or "un cuore rosa". */
function isThingAt(words: Word[], at: number, { meaning, length }: Found): boolean {
  const word = words[at]!;
  if (meaning.colours.length === 0 || length > 1) return word.isThing;
  const before = word.after === '' ? words[at - 1]?.text : undefined;
  if (before !== undefined && COLOUR_CUES.has(before)) return false;
  // Colours that are the name of a thing have no plural: it is always the thing.
  if (!NAMED_COLOURS.has(word.text) || PLURALS.has(word.text)) return true;
  if (before !== undefined && (NUMBERS.has(before) || /^\d+$/.test(before))) return true;
  if (FEMININE.has(word.text)) return ['la', 'una'].includes(word.article) || before === 'da';
  return word.isThing || ['il', 'lo', 'l'].includes(word.article) || (before !== undefined && ['di', 'al', 'allo', 'con', 'dal', 'del'].includes(before));
}
/** In the list by themselves, since what shows them is another drawing. */
const PLURALS = new Set('viole pesche albicocche prugne melanzane'.split(' '));

function wishOf(found: Found, refused: boolean, strength: number, isThing: boolean): Wish {
  const { meaning } = found;
  const names = meaning.direct.length > 0 || meaning.near !== null;
  // "una rosa" is a flower, "rosa" a colour; "verde oliva" is never an olive.
  const isColour = meaning.colours.length > 0 && !(isThing && (names || meaning.related.length > 0));
  // Told apart where the player sees what was understood.
  const label = isColour && names && found.length === 1 ? `${found.label} (colore)` : found.label;
  const symbols: Wish['symbols'] = {};
  if (refused) {
    for (const id of KIND_MEMBERS[plain(found.label)] ?? []) symbols[id] = 1;
    const kind = KINDS.has(plain(found.label));
    for (const id of meaning.direct.length === 0 || kind ? [...meaning.direct, ...(kind ? meaning.related : [])] : meaning.direct) symbols[id] = 1;
  } else if (!isColour) {
    for (const id of meaning.related) symbols[id] = RELATED * strength;
    for (const id of meaning.near ?? meaning.direct) symbols[id] = DIRECT * strength * (meaning.near === null ? 1 : NEAR);
  }
  return {
    id: `${refused ? 'non ' : ''}${plain(label)}`, label, refused, symbols,
    colours: isColour ? meaning.colours : [], shapes: meaning.shapes, styles: meaning.styles, moods: meaning.moods, showing: meaning.showing,
    drawn: meaning.drawn, figures: refused || isColour ? [] : meaning.direct, manners: [], joined: false,
  };
}

/** Words that put two things in one picture. */
const JOINTS = new Set('con e ed sopra sotto su sulla sul sulle sui dentro accanto insieme davanti dietro tiene regge porta'.split(' '));

const saysSomething = (w: Wish) => (
  Object.keys(w.symbols).length > 0 || w.colours.length > 0 || w.shapes.length > 0 || w.styles.length > 0 || w.moods.length > 0 || w.showing !== null || w.drawn.length > 0 || w.manners.length > 0
);

/** "Da supermercato", "come una casa di moda", "stile banca", "tipo quello di una birra": what follows is a model, not a thing to draw. */
const LIKE = new Set(['da', 'come', 'stile', 'tipo']);
const BETWEEN = new Set('quello quella quelli quelle di del dello della dei degli delle da per'.split(' '));
/** The most words in the name of a trade. */
const TRADE_MAX = 4;

function mannerAt(words: Word[], at: number): { manners: readonly string[]; label: string; length: number } | null {
  if (!LIKE.has(words[at]!.text)) return null;
  let from = at + 1;
  while (from < words.length && words[from]!.after === '' && BETWEEN.has(words[from]!.text)) from++;
  for (let count = TRADE_MAX; count > 0; count--) {
    const run = words.slice(from, from + count);
    if (run.length < count || run.some((w) => w.after !== '')) continue;
    const manners = MANNERS_SAID.get(run.map((w) => w.text).join(' '));
    if (manners !== undefined) return { manners, label: `come: ${run.map((w) => w.written).join(' ').toLowerCase()}`, length: from + count - at };
  }
  return null;
}

/** Generic words of company names, which are no hint of what to draw. */
const NAME_FILLERS = new Set('studio studi centro casa service services lab group italia officina officine digital punto stella-spa hotel bar'.split(' '));

export function understand(text: string, name: string): Understood {
  const words = wordsOf(text);
  const wishes: Wish[] = [];
  const [nearest, unused, brands]: [Understood['nearest'], string[], Understood['brands']] = [[], [], []];
  const add = (wish: Wish) => {
    const before = wishes.find((w) => w.id === wish.id);
    if (before === undefined) wishes.push(wish);
    else for (const [id, value] of Object.entries(wish.symbols) as [string, number][]) before.symbols[id] = Math.max(before.symbols[id] ?? 0, value);
  };

  /** Where the last thing to be drawn ended. */
  let lastFigure = -1;
  let refusing: { word: string; found: Found | null } | null = null;
  let isAsked = false;
  for (let i = 0; i < words.length;) {
    const word = words[i]!;
    if (word.after === '.') isAsked = false;
    if (word.after !== '' && refusing?.found !== null) refusing = null;
    if (word.after === '.') refusing = null;
    if (CUES.has(word.text)) isAsked = true;

    const like = refusing === null || refusing.found === null ? mannerAt(words, i) : null;
    if (like !== null) {
      add({ id: `${refusing === null ? '' : 'non '}${plain(like.label)}`, label: like.label, refused: refusing !== null, symbols: {}, colours: [], shapes: [], styles: [], moods: [], showing: null, drawn: [], figures: [], manners: like.manners, joined: false });
      refusing = null;
      i += like.length;
      continue;
    }

    const found = lookUp(words, i, true);
    // "senza scritte" is a wish in itself, not the refusal of one.
    if (found !== null && found.length > 1 && REFUSALS.has(word.text)) {
      add(wishOf(found, false, 1, false));
      i += found.length;
      continue;
    }
    if (REFUSALS.has(word.text)) {
      refusing = word.text === 'non' && words[i + 1]?.text === 'solo' ? null : { word: word.text, found: null };
      i += word.text === 'non' && words[i + 1]?.text === 'solo' ? 2 : 1;
      continue;
    }
    if (TURNS.has(word.text) && !(refusing?.found === null && ['con', 'solo', 'vorrei'].includes(word.text)) && found === null) refusing = null;
    if (found === null) {
      if (!FILLERS.has(word.text) && !/^\d+$/.test(word.text)) {
        // What is refused without being understood needs no drawing.
        if (refusing === null) unused.push(word.written.toLowerCase());
        else refusing = null;
      }
      i++;
      continue;
    }

    const isThing = isThingAt(words, i, found);
    // "da pesca" and "la pesca" are what fishermen do; "una pesca" is a fruit, and "pesca" alone a colour.
    if (found.meaning.colours.length > 0 && found.meaning.near !== null && (!isThing || (found.meaning.related.length > 0 && word.article !== 'una'))) {
      found.meaning = { ...found.meaning, near: null };
    } else if (found.meaning.colours.length > 0 && found.meaning.near !== null) found.meaning = { ...found.meaning, related: [] };
    const { meaning } = found;
    if (refusing?.found) {
      const joint = words[i - 1]!.text;
      const isSameKind = (refusing.found.meaning.colours.length > 0) === (meaning.colours.length > 0);
      if (!isSameKind || !(['o', 'ne', 'od'].includes(joint) || (joint === 'e' && refusing.word !== 'non'))) refusing = null;
    }
    const refused = refusing !== null;
    if (refusing !== null) refusing.found = found;
    if (meaning.brand !== null) brands.push({ word: found.label, symbols: meaning.brand });
    else {
      const isDirect = meaning.direct.length > 0 || meaning.near !== null;
      const wish = wishOf(found, refused, (isAsked && isDirect ? ASKED : 1) * (isThing && isDirect ? THING : 1), isThing);
      if (wish.figures.length > 0) {
        const between = lastFigure < 0 ? null : words.slice(lastFigure, i + 1);
        wish.joined = between !== null && between.length <= 4 && between.every((w) => w.after === '') && between.slice(0, -1).some((w) => JOINTS.has(w.text)) && !between.some((w) => w.text === 'o');
        lastFigure = i + found.length;
      }
      if (saysSomething(wish)) add(wish);
      if (meaning.near !== null && !refused && !nearest.some((n) => n.word === found.label)) nearest.push({ word: found.label, symbols: meaning.near });
    }
    i += found.length;
  }

  const inName = wordsOf(name);
  for (let i = 0; i < inName.length;) {
    const found = NAME_FILLERS.has(inName[i]!.text) ? null : lookUp(inName, i, false);
    i += found?.length ?? 1;
    if (found === null || found.meaning.brand !== null) continue;
    // "Bianchi" is somebody, not a colour, and "Dragoni" no dragon.
    const isSurname = found.label.endsWith('i');
    const meaning = { ...found.meaning, near: isSurname ? null : found.meaning.near };
    const colours = isSurname ? [] : meaning.colours;
    const wish = wishOf({ ...found, meaning: { ...nothing(), direct: meaning.near ?? meaning.direct, colours } }, false, IN_NAME, true);
    if (!saysSomething(wish) || wishes.some((w) => w.id === wish.id || w.id === `non ${wish.id}`)) continue;
    wishes.push(wish);
    if (meaning.near !== null) nearest.push({ word: found.label, symbols: meaning.near });
  }

  return { wishes, nearest, brands, unused: [...new Set(unused)].filter((w) => !inName.some((n) => n.text === plain(w))) };
}

/** True for "solo iniziali" and the like, which leave no room for a symbol. */
export const wantsLettersAlone = (wishes: Wish[]) => wishes.some((w) => !w.refused && (
  w.showing === 'lettersOnly' || (w.showing === 'initials' && LETTERS_ALONE.test(plain(w.label)))
));
