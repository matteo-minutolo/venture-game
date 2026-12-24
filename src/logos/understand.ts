/** Reads an Italian description of a logo: what is wanted, what is not, and what could not be understood. */
import type { Mood } from './colours';
import { CUES, corrected, FILLERS, formsOf, plain, REFUSALS, TURNS, wordsOf } from './italian';
import type { Word } from './italian';
import type { SymbolId } from './symbols';
import { SYMBOL_TAGS } from './symbolTags';
import type { ShapeId } from './types';
import {
  BRANDS, COLOUR_WORDS, IDEAS, KINDS, LETTERS_ALONE, MOOD_WORDS, NEAREST, SHAPE_WORDS, SHOWN_WORDS, STYLE_WORDS,
} from './vocabulary';
import type { ColourWord, Showing, StyleId } from './vocabulary';

/** Something asked for, or refused. The player can take each away. */
export interface Wish {
  /** The same thing said twice has the same one. */
  id: string;
  /** As the player said it, mistakes corrected. */
  label: string;
  refused: boolean;
  /** How strongly it calls for each symbol; for a refusal, the symbols to leave out. */
  symbols: Partial<Record<SymbolId, number>>;
  colours: ColourWord[];
  shapes: ShapeId[];
  styles: StyleId[];
  moods: Mood[];
  showing: Showing | null;
}

export interface Understood {
  wishes: Wish[];
  /** Words there is no drawing for, with the nearest there are. */
  nearest: { word: string; symbols: SymbolId[] }[];
  /** Words that meant nothing here. */
  unused: string[];
  /** Names of others, whose marks are not imitated. */
  brands: { word: string; symbols: SymbolId[] }[];
}

interface Meaning {
  direct: SymbolId[];
  related: SymbolId[];
  near: SymbolId[] | null;
  brand: SymbolId[] | null;
  colours: ColourWord[];
  shapes: ShapeId[];
  styles: StyleId[];
  moods: Mood[];
  showing: Showing | null;
}

const LONGEST = 4;

function nothing(): Meaning {
  return { direct: [], related: [], near: null, brand: null, colours: [], shapes: [], styles: [], moods: [], showing: null };
}

interface Lexicon {
  /** Every form of every word known. */
  forms: Map<string, Meaning>;
  /** Beginnings that are enough, as "ripar" for ripariamo and riparatore. */
  stems: [string, SymbolId[]][];
  /** Forms worth correcting a mistake to. */
  known: string[];
}

function buildLexicon(): Lexicon {
  const lemmas = new Map<string, Meaning>();
  const stems = new Map<string, SymbolId[]>();
  // As descriptions are read: no accents, apostrophes or articles.
  const key = (word: string) => wordsOf(word).map((w) => w.text).join(' ') || plain(word);
  const at = (word: string) => {
    const lemma = key(word);
    let meaning = lemmas.get(lemma);
    if (meaning === undefined) lemmas.set(lemma, (meaning = nothing()));
    return meaning;
  };
  for (const [id, tags] of Object.entries(SYMBOL_TAGS) as [SymbolId, string][]) {
    const [direct = '', related = ''] = tags.split(';');
    for (const [words, kind] of [[direct, 'direct'], [related, 'related']] as const) {
      for (const word of words.split(',').map((w) => w.trim()).filter(Boolean)) {
        if (word.endsWith('*')) {
          const stem = plain(word.slice(0, -1));
          stems.set(stem, [...(stems.get(stem) ?? []), id]);
        } else if (!at(word).direct.includes(id) && !at(word)[kind].includes(id)) at(word)[kind].push(id);
      }
    }
  }
  for (const [word, symbols] of IDEAS) {
    const { related } = at(word);
    related.push(...symbols.filter((id) => !related.includes(id)));
  }
  for (const [word, symbols] of NEAREST) at(word).near = symbols;
  for (const [word, symbols] of BRANDS) at(word).brand = symbols;
  for (const [word, colour] of COLOUR_WORDS) at(word).colours.push(colour);
  for (const [word, moods] of MOOD_WORDS) at(word).moods.push(...moods);
  for (const [word, shapes] of SHAPE_WORDS) at(word).shapes.push(...shapes);
  for (const [word, showing] of SHOWN_WORDS) at(word).showing = showing;
  for (const [word, style] of STYLE_WORDS) at(word).styles.push(style);

  // A plural never takes the place of a word that is in the list itself, as "porte" of "porta" and "porto".
  const forms = new Map(lemmas);
  const join = (a: Meaning, b: Meaning): Meaning => ({
    ...a, direct: [...new Set([...a.direct, ...b.direct])], related: [...new Set([...a.related, ...b.related])], near: a.near ?? b.near,
    colours: [...a.colours, ...b.colours], shapes: [...a.shapes, ...b.shapes], styles: [...a.styles, ...b.styles], moods: [...a.moods, ...b.moods],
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

function wishOf({ meaning, label }: Found, refused: boolean, strength: number, isThing: boolean): Wish {
  // "una rosa" is a flower, "rosa" a colour; "verde oliva" is never an olive.
  const isColour = meaning.colours.length > 0 && !(isThing && meaning.direct.length > 0);
  const symbols: Wish['symbols'] = {};
  if (refused) {
    const kind = KINDS.has(plain(label));
    for (const id of meaning.direct.length === 0 || kind ? [...meaning.direct, ...(kind ? meaning.related : [])] : meaning.direct) symbols[id] = 1;
  } else if (!isColour) {
    for (const id of meaning.related) symbols[id] = RELATED * strength;
    for (const id of meaning.near ?? meaning.direct) symbols[id] = DIRECT * strength * (meaning.near === null ? 1 : NEAR);
  }
  return {
    id: `${refused ? 'non ' : ''}${plain(label)}`, label, refused, symbols,
    colours: isColour ? meaning.colours : [], shapes: meaning.shapes, styles: meaning.styles, moods: meaning.moods, showing: meaning.showing,
  };
}

const saysSomething = (w: Wish) => (
  Object.keys(w.symbols).length > 0 || w.colours.length > 0 || w.shapes.length > 0 || w.styles.length > 0 || w.moods.length > 0 || w.showing !== null
);

/** Generic words of company names, which are no hint of what to draw. */
const NAME_FILLERS = new Set('studio studi centro casa service services lab group italia officina officine digital punto stella-spa hotel bar'.split(' '));

export function understand(text: string, name: string): Understood {
  const words = wordsOf(text);
  const wishes: Wish[] = [];
  const [nearest, unused, brands]: [Understood['nearest'], string[], Understood['brands']] = [[], [], []];
  const add = (wish: Wish) => {
    const before = wishes.find((w) => w.id === wish.id);
    if (before === undefined) wishes.push(wish);
    else for (const [id, value] of Object.entries(wish.symbols) as [SymbolId, number][]) before.symbols[id] = Math.max(before.symbols[id] ?? 0, value);
  };

  let refusing: { word: string; found: Found | null } | null = null;
  let isAsked = false;
  for (let i = 0; i < words.length;) {
    const word = words[i]!;
    if (word.after === '.') isAsked = false;
    if (word.after !== '' && refusing?.found !== null) refusing = null;
    if (word.after === '.') refusing = null;
    if (CUES.has(word.text)) isAsked = true;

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
      const wish = wishOf(found, refused, (isAsked && isDirect ? ASKED : 1) * (word.isThing && isDirect ? THING : 1), word.isThing);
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
