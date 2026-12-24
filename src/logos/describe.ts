/**
 * From the description of a logo to eight that answer it. All of it is worked out here, with word lists and rules:
 * nothing is sent anywhere, and the same description always gives the same proposals.
 */
import { hash01 } from '../engine/rng';
import { contrast, GAME_BACKGROUNDS, hueOf, OPEN_PAIRS, PAIRS, SWATCHES } from './colours';
import type { SwatchId } from './colours';
import { alikeAtAGlance, resemblance } from './resemblance';
import { cleanText, fitsShape, MIN_CONTRAST, readLogo, settleLogo, showsLetters, showsSymbol, TEXT_MAX, textMaxOf } from './rules';
import { PLAIN_STYLE, SECTOR_STYLES } from './sectorStyles';
import { SHAPES } from './shapes';
import type { SymbolId } from './symbols';
import { isSymbolId } from './symbols';
import { FACE_IDS, SHAPE_IDS } from './types';
import type { FaceId, LayoutId, Logo, ShapeId } from './types';
import { wantsLettersAlone } from './understand';
import type { Wish } from './understand';
import { LAYOUTS_OF, STYLES } from './vocabulary';
import type { StyleId } from './vocabulary';

export { understand, wantsLettersAlone } from './understand';
export type { Understood, Wish } from './understand';
export { STYLE_IDS } from './vocabulary';
export type { StyleId } from './vocabulary';

export const PER_PAGE = 8;

export interface Request {
  name: string;
  sector: string;
  wishes: readonly Wish[];
  /** Symbols that would recall a brand that was named. */
  avoid: readonly SymbolId[];
  /** Ground and ink taken from a picture, tried before any other. */
  pictureColours: readonly { ground: string; ink: string }[];
}

export interface Proposals {
  logos: Logo[];
  /** What the ones that were thrown away recalled. */
  avoided: string[];
}

/** The wish that one of the quick choices of style stands for. */
export function styleWish(style: StyleId, label: string): Wish {
  return { id: `stile ${style}`, label, refused: false, symbols: {}, colours: [], shapes: [], styles: [style], moods: [], showing: null };
}

/** The same for a colour. */
export function colourWish(colour: SwatchId, label: string): Wish {
  return { ...styleWish('modern', label), id: `colore ${colour}`, styles: [], colours: [{ want: [colour], ban: [colour] }] };
}

type Entry<T> = [T, number];

function choose<T>(entries: readonly Entry<T>[], at: number): T | undefined {
  let left = at * entries.reduce((sum, [, weight]) => sum + weight, 0);
  for (const [item, weight] of entries) {
    left -= weight;
    if (left < 0) return item;
  }
  return entries.at(-1)?.[0];
}

interface Brief {
  /** Best first. */
  symbols: Entry<SymbolId>[];
  shapes: Entry<ShapeId>[];
  faces: Entry<FaceId>[];
  layouts: Entry<LayoutId>[];
  closed: Entry<{ ground: string; ink: string }>[];
  open: Entry<{ ground: string; ink: string }>[];
  /** Colours that were refused. */
  banned: Set<string>;
  asksColours: boolean;
  text: { full: string; initials: string[] };
  /** Initials alone, and never the name. */
  isInitials: boolean;
  key: number;
}

/** Said in a company name of what it is, not of who it is. */
const TRADES = new Set(`PIZZERIA RISTORANTE TRATTORIA OSTERIA BAR HOTEL ALBERGO STUDIO OFFICINE OFFICINA GRUPPO SOCIETA AZIENDA CASEIFICIO CANTINA GELATERIA
  FARMACIA CLINICA ATELIER GIOIELLI EDIZIONI RADIO CAMPEGGIO TRASLOCHI FALEGNAMERIA IDRAULICA BANCA IL LO LA I GLI LE DI DEL DELLA DEI DA AGENZIA`.split(/\s+/));

/** Words that join others, and cannot end a text. */
const JOINTS = new Set(['E', 'ED', '&', 'DI', 'DEL', 'DELLA', 'DA', 'IL', 'LA', 'CON', 'PER']);

function textsOf(name: string): Brief['text'] {
  const words = cleanText(name, 200).split(' ').filter((word) => /[A-Z0-9]/.test(word));
  const own = words.filter((word) => !TRADES.has(word));
  const used = own.length > 0 ? own : words;
  const whole = [words, used, used.slice(0, 2), used.slice(0, 1), used.slice(1, 2)]
    .map((run) => (JOINTS.has(run.at(-1) ?? '') ? run.slice(0, -1) : run).join(' '))
    .find((run) => run !== '' && run.length <= TEXT_MAX);
  const initialsOf = (run: string[]) => cleanText(run.filter((word) => !JOINTS.has(word)).slice(0, 2).map((word) => word[0]).join(''), 3);
  const initials = [...new Set([initialsOf(used), initialsOf(words), initialsOf(used.slice(0, 1))])].filter((text) => text !== '');
  return { full: whole ?? initials[0] ?? 'A', initials: initials.length > 0 ? initials : ['A'] };
}

/** Partners for a colour that was asked for. */
const NEUTRALS: SwatchId[] = ['white', 'ivory', 'black', 'navy', 'cocoa', 'sand', 'silver'];
const GOOD_CONTRAST = 3.6;

function briefOf({ name, sector, wishes, avoid, pictureColours }: Request): Brief {
  const style = (Object.hasOwn(SECTOR_STYLES, sector) ? SECTOR_STYLES[sector] : undefined) ?? PLAIN_STYLE;
  const wanted = wishes.filter((w) => !w.refused);
  const refused = wishes.filter((w) => w.refused);
  const without = new Set<string>([...avoid, ...refused.flatMap((w) => Object.keys(w.symbols))]);

  const scores = new Map<SymbolId, number>();
  for (const { symbols } of wanted) {
    for (const [id, value] of Object.entries(symbols) as Entry<SymbolId>[]) if (!without.has(id)) scores.set(id, (scores.get(id) ?? 0) + value);
  }
  const affinity = (id: SymbolId) => style.symbols[id] ?? 0;
  // A word that goes with many symbols calls first for those of the sector.
  for (const [id, score] of scores) scores.set(id, score * (0.75 + affinity(id) * 0.25) + affinity(id) * 0.6);
  let symbols = [...scores].sort((a, b) => b[1] - a[1]);
  const best = symbols[0]?.[1] ?? 0;
  symbols = symbols.filter(([id, score]) => score >= best * (affinity(id) > 0 ? 0.12 : 0.27)).slice(0, 10);
  if (symbols.length === 0) symbols = (Object.entries(style.symbols) as Entry<SymbolId>[]).filter(([id]) => !without.has(id)).sort((a, b) => b[1] - a[1]);

  const styles = wanted.flatMap((w) => w.styles).map((id) => STYLES[id]);
  const disliked = refused.flatMap((w) => w.styles).map((id) => STYLES[id]);
  const weigh = <T extends string>(own: Partial<Record<T, number>>, of: (s: (typeof styles)[number]) => T[]): Entry<T>[] => {
    // Where a style was asked for, the habits of the sector only break ties.
    const entries: Entry<T>[] = styles.length === 0
      ? Object.entries(own) as Entry<T>[]
      : [...new Set(styles.flatMap(of))].map((id) => [id, 2 + (own[id] ?? 0) * 0.4 + 2 * (styles.filter((s) => of(s).includes(id)).length - 1)]);
    const kept = entries.filter(([id]) => !disliked.some((s) => of(s).includes(id)));
    return kept.length > 0 ? kept : entries;
  };

  const shapesBanned = new Set(refused.flatMap((w) => w.shapes));
  const shapesAsked = [...new Set(wanted.flatMap((w) => w.shapes))].filter((id) => !shapesBanned.has(id));
  // "Uno scudo" may be the drawing as well as what is behind it: then other shapes are not left out.
  const isShapeOnly = wanted.some((w) => w.shapes.length > 0 && Object.keys(w.symbols).length === 0);
  const usual = weigh<ShapeId>(style.shapes, (s) => s.shapes).filter(([id]) => !shapesBanned.has(id));
  const shapes = isShapeOnly
    ? shapesAsked.map((id, i): Entry<ShapeId> => [id, i < 2 ? 3 : 1])
    : usual.map(([id, weight]): Entry<ShapeId> => [id, shapesAsked.includes(id) ? weight + 3 : weight]);

  const showing = wanted.flatMap((w) => (w.showing === null ? [] : [w.showing]));
  const isAlone = wantsLettersAlone([...wishes]);
  const noText = refused.some((w) => w.showing === 'name' || w.showing === 'initials');
  const layouts: Entry<LayoutId>[] = isAlone ? [['letters', 1]]
    : showing.includes('symbol') || noText ? [['symbol', 1]]
      : showing.includes('initials') ? LAYOUTS_OF.initials.map((id) => [id, id === 'letters' ? 2 : 1])
        : showing.includes('name') ? LAYOUTS_OF.name.map((id) => [id, id === 'letters' ? 1 : 3])
          : [['symbol', 7], ['above', 7], ['band', 2.5], ['beside', 1.6]];

  const asked = wanted.flatMap((w) => w.colours);
  const bannedIds = new Set(refused.flatMap((w) => w.colours).flatMap((c) => c.ban));
  const banned = new Set<string>([...bannedIds].map((id) => SWATCHES[id]));
  const moodWeight = (mood: string) => 0.15
    + styles.filter((s) => (s.moods as string[]).includes(mood)).length * 2
    + wanted.filter((w) => (w.moods as string[]).includes(mood)).length * 5
    + (styles.length === 0 ? ((style.moods as Record<string, number>)[mood] ?? 0) * 0.4 : 0)
    - refused.filter((w) => (w.moods as string[]).includes(mood)).length * 9;
  const answered = (ids: readonly SwatchId[]) => asked.filter((c) => c.want.some((id) => ids.includes(id))).length;
  // The first of the colours a word stands for is the one people mean.
  const likeness = (ids: readonly SwatchId[]) => asked.reduce((sum, c) => {
    const at = c.want.findIndex((id) => ids.includes(id));
    return at < 0 ? sum : sum * (at === 0 ? 5 : 2);
  }, 1);

  const collect = (pairs: typeof PAIRS, isOpen: boolean) => {
    const all: { ground: SwatchId; ink: SwatchId; weight: number }[] = pairs.map(({ ground, ink, mood }) => ({ ground, ink, weight: Math.max(0.05, moodWeight(mood)) }));
    const mine = asked.flatMap((c) => c.want);
    for (const a of new Set(mine)) {
      for (const b of new Set([...mine, ...NEUTRALS])) {
        if (a !== b) all.push({ ground: a, ink: b, weight: 0.8 }, { ground: b, ink: a, weight: 0.8 });
      }
    }
    const isFine = ({ ground, ink }: (typeof all)[number]) => {
      if (bannedIds.has(ground) || bannedIds.has(ink)) return false;
      const [g, i] = [SWATCHES[ground], SWATCHES[ink]];
      return isOpen
        ? GAME_BACKGROUNDS.every((b) => contrast(g, b) >= MIN_CONTRAST && contrast(i, b) >= MIN_CONTRAST)
        : contrast(g, i) >= GOOD_CONTRAST;
    };
    const fine = all.filter(isFine);
    const most = Math.max(0, ...fine.map((p) => answered([p.ground, p.ink])));
    const need = Math.min(most, 1);
    return fine
      .filter((p) => answered([p.ground, p.ink]) >= need)
      .map((p): Entry<{ ground: string; ink: string }> => {
        const both = answered([p.ground, p.ink]) >= 2 ? 14 : 1;
        return [{ ground: SWATCHES[p.ground], ink: SWATCHES[p.ink] }, p.weight * likeness([p.ground, p.ink]) * both];
      });
  };
  const closed = collect(PAIRS, false);
  // A dark colour that was asked for cannot be seen without a shape behind it.
  const open = collect(OPEN_PAIRS, true).filter(([p]) => asked.length === 0 || asked.some((c) => c.want.some((id) => SWATCHES[id] === p.ground || SWATCHES[id] === p.ink)));
  if (pictureColours.length > 0) {
    const isSeen = (c: string) => GAME_BACKGROUNDS.every((b) => contrast(c, b) >= MIN_CONTRAST);
    for (const [list, pairs] of [[closed, pictureColours], [open, pictureColours.filter((p) => isSeen(p.ground) && isSeen(p.ink))]] as const) {
      // Alone they take the place of all the others; beside colours that were named, half of it.
      const others = list.reduce((sum, [, weight]) => sum + weight, 0);
      if (asked.length === 0) list.splice(0);
      list.push(...pairs.map((pair): Entry<{ ground: string; ink: string }> => [pair, asked.length === 0 ? 1 : others / pairs.length]));
    }
  }

  const key = hash01(...[...`${name}|${sector}|${wishes.map((w) => w.id).join()}`].map((c) => c.codePointAt(0)!));
  return {
    symbols, shapes, closed, open, layouts, banned, asksColours: asked.length > 0, key, text: textsOf(name),
    faces: weigh<FaceId>(style.faces, (s) => s.faces), isInitials: showing.includes('initials'),
  };
}

/** Which symbol each place gets: the ones that answer best more often, but never all the same. */
function plan(symbols: Entry<SymbolId>[], places: number): SymbolId[] {
  const given = new Map<SymbolId, number>();
  return Array.from({ length: places }, (_, i) => {
    // Two places of each page go to something else, if there is anything.
    const most = Math.ceil(((i + 1) * 6) / PER_PAGE);
    const free = symbols.filter(([id]) => (given.get(id) ?? 0) < most);
    const [id] = (free.length > 0 ? free : symbols).reduce((a, b) => (b[1] / (1 + (given.get(b[0]) ?? 0)) > a[1] / (1 + (given.get(a[0]) ?? 0)) ? b : a));
    given.set(id, (given.get(id) ?? 0) + 1);
    return id;
  });
}

/** The name where there is room for it, initials elsewhere. */
function textFor(layout: LayoutId, { text, isInitials }: Pick<Brief, 'text' | 'isInitials'>, at: number): string {
  const isNamed = !isInitials && ['above', 'band', 'letters'].includes(layout);
  return isNamed ? text.full : text.initials[Math.floor(at * text.initials.length)]!;
}

/** How many of the things seen first differ. */
function differences(a: Logo, b: Logo): number {
  return [
    showsSymbol(a.layout) !== showsSymbol(b.layout) || (showsSymbol(a.layout) && a.symbol !== b.symbol),
    a.shape !== b.shape, hueOf(a.ground) !== hueOf(b.ground), a.layout !== b.layout,
  ].filter(Boolean).length;
}

const ATTEMPTS = 160;

function drawPage(brief: Brief, page: number, before: Logo[], avoided: Set<string>): Logo[] {
  const logos: Logo[] = [];
  const asksColours = brief.asksColours;
  const symbols = plan(brief.symbols, (page + 1) * PER_PAGE).slice(page * PER_PAGE);
  for (let place = 0; place < PER_PAGE; place++) {
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      const draw = (i: number) => hash01(brief.key, page, place, attempt, i);
      const isLate = attempt > ATTEMPTS / 2;
      const fresh = brief.shapes.filter(([id]) => !logos.some((l) => l.shape === id));
      const shape = choose(attempt > ATTEMPTS * 0.75 ? SHAPE_IDS.map((id): Entry<ShapeId> => [id, 1]) : fresh.length > 0 && !isLate ? fresh : brief.shapes, draw(0)) ?? 'circle';
      const open = SHAPES[shape].open === true;
      // Each time a layout is used it becomes less likely.
      const layouts = brief.layouts.filter(([id]) => fitsShape(id, shape))
        .map(([id, weight]): Entry<LayoutId> => [id, weight / 2.5 ** logos.filter((l) => l.layout === id).length]);
      const layout = choose(layouts, draw(1));
      const pairs = (open ? brief.open : brief.closed)
        .map(([pair, weight]): Entry<typeof pair> => [pair, weight / (asksColours ? 2.5 : 6) ** logos.filter((l) => l.ground === pair.ground).length]);
      const pair = choose(pairs, draw(2));
      if (layout === undefined || pair === undefined) continue;
      const logo: Logo = {
        shape, layout,
        // Where one symbol recalls somebody in all its colours, the next takes its place.
        symbol: attempt < ATTEMPTS * 0.6 ? symbols[place]! : brief.symbols[attempt % brief.symbols.length]![0], face: choose(brief.faces, draw(3)) ?? 'linear',
        text: textFor(layout, brief, layout === 'symbol' ? 0 : draw(4)), ...pair,
      };
      if (readLogo(logo) === null || brief.banned.has(logo.ground) || brief.banned.has(logo.ink)) continue;
      const recalled = resemblance(logo);
      if (recalled !== null) {
        if (showsSymbol(layout)) avoided.add(recalled);
        continue;
      }
      if (logos.some((l) => alikeAtAGlance(l, logo) || differences(l, logo) < (isLate ? 1 : 2))) continue;
      if (!isLate && before.some((l) => differences(l, logo) < 1)) continue;
      logos.push(logo);
      break;
    }
  }
  return logos;
}

/** The proposals of a page, from 0. Fewer than eight only where hardly anything is left to choose. */
export function proposeLogos(request: Request, page: number): Proposals {
  const brief = briefOf(request);
  const before: Logo[] = [];
  let avoided = new Set<string>();
  let logos: Logo[] = [];
  for (let p = 0; p <= page; p++) {
    before.push(...logos);
    avoided = new Set();
    logos = drawPage(brief, p, before, avoided);
  }
  return { logos, avoided: [...avoided] };
}

/** Eight variations on a logo: its symbol stays, and one or two of the other parts change. */
export function varyLogo(logo: Logo, request: Request, page: number): Proposals {
  const brief = briefOf(request);
  const avoided = new Set<string>();
  const logos: Logo[] = [];
  const open = (shape: ShapeId) => SHAPES[shape].open === true;
  const pairs = (shape: ShapeId) => (open(shape) ? brief.open : brief.closed).map(([p]) => p);
  const text = (layout: LayoutId) => (logo.text.length > 3 && textMaxOf(layout) >= logo.text.length && layout !== 'backdrop' ? logo.text : textFor(layout, brief, 0));
  const CHANGES: ((at: number) => Partial<Logo>)[] = [
    () => ({ ground: logo.ink, ink: logo.ground }),
    (at) => ({ shape: SHAPE_IDS[Math.floor(at * SHAPE_IDS.length)]! }),
    (at) => pairs(logo.shape)[Math.floor(at * pairs(logo.shape).length)] ?? {},
    (at) => {
      const layout = (['symbol', 'above', 'band', 'beside', 'backdrop'] as const)[Math.floor(at * 5)]!;
      return { layout, text: text(layout) };
    },
    (at) => ({ face: FACE_IDS[Math.floor(at * FACE_IDS.length)]!, ...(showsLetters(logo.layout) ? {} : { layout: 'above', text: text('above') }) }),
    (at) => ({ ...(pairs(logo.shape)[Math.floor(at * pairs(logo.shape).length)] ?? {}), shape: SHAPE_IDS[Math.floor(((at * 97) % 1) * SHAPE_IDS.length)]! }),
    (at) => ({ shape: SHAPE_IDS[Math.floor(at * SHAPE_IDS.length)]!, face: FACE_IDS[Math.floor(((at * 97) % 1) * FACE_IDS.length)]! }),
    (at) => pairs(logo.shape).filter((p) => p.ground === logo.ground || p.ink === logo.ink).at(Math.floor(at * 5)) ?? {},
  ];
  const allowed = new Set(brief.layouts.map(([id]) => id));
  const keys = [logo.symbol, logo.shape, logo.ground, logo.ink, logo.layout, logo.face].join();
  const key = hash01(brief.key, ...[...keys].map((c) => c.codePointAt(0)!));
  for (let place = 0; place < PER_PAGE; place++) {
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      // Where one kind of change has nothing left to give, another takes its place.
      const change = CHANGES[(place + (attempt > 24 ? attempt : 0) + (place === 0 ? page : 0)) % CHANGES.length]!;
      const next = settleLogo({ ...logo, ...change(hash01(key, page, place, attempt)) });
      if (readLogo(next) === null || !allowed.has(next.layout) || brief.banned.has(next.ground) || brief.banned.has(next.ink)) continue;
      const recalled = resemblance(next);
      if (recalled !== null) avoided.add(recalled);
      else if (![logo, ...logos].some((l) => JSON.stringify(l) === JSON.stringify(next) || (l !== logo && differences(l, next) < 1))) {
        logos.push(next);
        break;
      }
    }
  }
  return { logos, avoided: [...avoided] };
}

/** The symbols that were wished for, best first; empty where the sector alone chose. */
export function symbolsWished(wishes: readonly Wish[]): SymbolId[] {
  return [...new Set(wishes.filter((w) => !w.refused).flatMap((w) => Object.keys(w.symbols)))].filter(isSymbolId);
}
