/**
 * Logos made on request: the eight that answer a description, and the examples of the editor. All of it is worked out
 * here from words, tastes and measures; the same request always gives the same logos, and no drawing has to be loaded.
 */
import { hash01 } from '../../engine/rng';
import { hueOf, SWATCHES, type Hue, type SwatchId } from '../colours';
import { wantsLettersAlone, type Wish } from '../understand';
import type { StyleId as TasteWord } from '../vocabulary';
import { STYLES_ON, type StyleId } from './catalogue';
import { choose, inksIn, inManner, isSeen, layoutsFor, OWN_COLOURS, seedOf, standsIn, TRUE_COLOURS, type Entry } from './generate';
import { LOGO_GENERATOR } from './born';
import { asOrnament, canHold, compose, GROUNDS, suits, type Brief, type Layout } from './layouts';
import { canBeWritten } from './latin';
import { glance, likeness } from './likeness';
import { boxOf, isDrawing, subjectOf } from './library';
import { HOLE, type DrawingElement, type LayeredLogo } from './model';
import { MANNERS, type Manner } from './manners';
import { NAMES } from './names';
import { tasteOf } from './sectors';
import { TASTE_STYLES } from './styleWords';
import { COMPANIONS, SUBJECT_IDS } from './subjects';
import { isPlain, schemeOf, shadeOf, type Scheme } from './tint';

export const PER_PAGE = 8;
/** What a drawing shows, in words, in small letters. */
const nameIn = (id: string) => (NAMES[id]?.split('|')[0] ?? '').toLocaleLowerCase('it');

/** The second figure in a style: drawn in it, or an ornament that says the same. */
function secondIn(subject: string | undefined, style: StyleId): Brief['second'] {
  if (subject === undefined) return undefined;
  const id = `${subject}.${style}`;
  if (style !== 'scritta' && isDrawing('symbol', id)) return { kind: 'symbol', id };
  // Next to solids and to soft light a flat ornament would look pasted on.
  return ['isometrico', 'sfumato', 'mascotte', 'linea', 'scritta'].includes(style) ? undefined : asOrnament(subject);
}

/** Compositions in one style, for the trade of a company: the examples the editor offers. */
export function inStyle(style: StyleId, name: string, sector: string, count: number): LayeredLogo[] {
  const taste = tasteOf(sector);
  const subjects = Object.entries(taste.subjects).filter(([id]) => isDrawing('symbol', `${id}.${style}`)).sort((a, b) => b[1] - a[1]);
  const key = seedOf(`${name}/${sector}/${style}`);
  const logos: LayeredLogo[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < count * 4 && logos.length < count; i++) {
    const draw = (k: number) => hash01(key, i, k);
    const subject = style === 'monogramma' ? null : subjects[i % Math.max(1, subjects.length)]?.[0] ?? null;
    const layouts = layoutsFor(style, 'name', subject, false).map(([id, w]): Entry<Layout> => [id, w / (1 + logos.length % 3)]);
    const layout = choose(layouts, draw(0));
    if (layout === undefined) continue;
    const scheme = schemeOf(taste.colours[Math.floor(draw(1) * taste.colours.length)]!, draw(2));
    const logo = compose(layout, { style, symbol: subject === null ? null : `${subject}.${style}`, name, trade: '', text: 'name', inks: inksIn(style, scheme, draw(3) < (OWN_COLOURS[style] ?? 0)), scheme, at: (k) => draw(10 + k) });
    if (logo === null || !isSeen(logo) || likeness(logo) !== null || seen.has(glance(logo))) continue;
    seen.add(glance(logo));
    logos.push(logo);
  }
  return logos;
}

export interface Request {
  name: string;
  sector: string;
  /** The sector in words, for signs that say it. */
  trade?: string;
  wishes: readonly Wish[];
  /** Subjects that would recall a brand that was named. */
  avoid: readonly string[];
  /** Colours taken from a picture, tried before any other. */
  pictureColours: readonly string[];
}
export interface Proposals {
  logos: LayeredLogo[];
  /** What the ones that were thrown away recalled. */
  avoided: string[];
}

const emptyWish = (id: string, label: string): Wish => ({ id, label, refused: false, symbols: {}, colours: [], shapes: [], styles: [], moods: [], showing: null, drawn: [], figures: [], manners: [], joined: false });
/** The wish that one of the quick choices of taste stands for. */
export const styleWish = (style: TasteWord, label: string): Wish => ({ ...emptyWish(`stile ${style}`, label), styles: [style] });
/** The same for a way of drawing. */
export const drawnWish = (style: StyleId, label: string): Wish => ({ ...emptyWish(`disegno ${style}`, label), drawn: [style] });
/** The same for a colour. */
export const colourWish = (colour: SwatchId, label: string): Wish => ({ ...emptyWish(`colore ${colour}`, label), colours: [{ want: [colour], ban: [colour] }] });

/** Grounds that a shape said in words can be, in the styles that have one like it. */
const SHAPES_SAID: Record<string, string> = {
  circle: 'disco anelli moneta rondella velo tondoTagliato cerchioAperto', badge: 'rondella moneta disco distintivo', ring: 'anelli cerchioAperto moneta', square: 'quadrato morbido piastrella quadroTagliato etichetta scalini riquadroAperto',
  shield: 'scudo scudoFrancese distintivo scudoOvale', crest: 'scudo scudoFrancese scudoOvale', hexagon: 'esagono', octagon: 'ottagono', diamond: 'rombo losanga', seal: 'rondella corona smerlo tondoTagliato', plaque: 'etichetta quadroTagliato', pennant: 'stendardo',
  arch: 'finestra portale arcoDeco', frame: 'riquadroAperto scalini etichetta', leaf: 'quarto',
};
/** Colours for a mood that was asked for, instead of those of the sector. */
const MOOD_COLOURS: Record<string, string[]> = {
  pale: ['#a8d8f0', '#f6c6d0', '#c9e8c0', '#f7ddb0', '#d5c8f2'], deep: ['#24468f', '#6b2f52', '#1f5a4a', '#4a3a86', '#8a2f3f'], vivid: ['#ff4f5e', '#ffb400', '#12b5cb', '#7a4dff', '#2fbf5b'], warm: ['#f28433', '#e2433f', '#f5c33b', '#c9562c'],
  cool: ['#2f6fed', '#4aaef2', '#1aa39a', '#7f9fc4'], earth: ['#a56a3c', '#94993a', '#c9562c', '#dcc08c', '#2c7a4e'], fresh: ['#35a85a', '#a3cf3f', '#45cdc0', '#4aaef2'], luxe: ['#dba53a', '#c3ced6', '#a8324f', '#f2f2ee'],
};

interface Plan {
  subjects: Entry<string>[];
  /** Two things asked for in one picture. */
  pair: [string, string] | null;
  /** The pair was said with a "con", not only named side by side. */
  isPairSaid: boolean;
  styles: Entry<StyleId>[];
  /** Named by the player: most of the answers are drawn so. */
  named: StyleId[];
  text: Brief['text'];
  isAlone: boolean;
  shapes: string[];
  isShapeAsked: boolean;
  /** Colours were said, or shown in a picture. */
  isColourSaid: boolean;
  /** Something to draw was named, not only a taste that recalls some figures. */
  isThingSaid: boolean;
  noShape: boolean;
  colours: string[];
  asked: string[];
  banned: Set<Hue>;
  /** Drawings that show what was refused inside something else, as the leaf in a drop. */
  kept: (id: string) => boolean;
  /** The things that answer best, shown first and most. */
  first: string[];
  /** What the sector would choose, when all else has been shown. */
  spare: Entry<string>[];
  /** Signs of a trade that the answers should look like. */
  manners: Manner[];
  key: number;
}

function planOf({ name, sector, wishes, avoid, pictureColours }: Request): Plan {
  const taste = tasteOf(sector);
  const wanted = wishes.filter((w) => !w.refused);
  const refused = wishes.filter((w) => w.refused);
  const without = new Set([...avoid, ...refused.flatMap((w) => Object.keys(w.symbols))]);
  const affinity = (id: string) => taste.subjects[id] ?? 0;

  const scores = new Map<string, number>();
  for (const { symbols } of wanted) for (const [id, value] of Object.entries(symbols)) if (!without.has(id)) scores.set(id, (scores.get(id) ?? 0) + value);
  // A word that goes with many things calls first for those of the sector.
  for (const [id, score] of scores) scores.set(id, score * (0.75 + affinity(id) * 0.25) + affinity(id) * 0.6);
  let subjects = [...scores].sort((a, b) => b[1] - a[1]);
  const best = subjects[0]?.[1] ?? 0;
  subjects = subjects.filter(([id, score]) => score >= best * (affinity(id) > 0 ? 0.14 : 0.27)).slice(0, 10);
  if (subjects.length === 0) subjects = Object.entries(taste.subjects).filter(([id]) => !without.has(id)).sort((a, b) => b[1] - a[1]).slice(0, 16);
  if (subjects.length === 0) subjects = [['mark', 1]];

  const things = wanted.filter((w) => w.figures.some((id) => !without.has(id)));
  const said = things.findIndex((w, i) => i > 0 && w.joined);
  const at = said > 0 ? said : things.length === 2 ? 1 : -1;
  const [a, b] = at > 0 ? [things[at - 1]!.figures.find((id) => !without.has(id)), things[at]!.figures.find((id) => !without.has(id) && id !== things[at - 1]!.figures[0])] : [];
  // The figure that goes on, under or behind the other is always the second.
  const pair: Plan['pair'] = a === undefined || b === undefined || a === b ? null : COMPANIONS[a] !== undefined && COMPANIONS[b] === undefined ? [b, a] : [a, b];

  const named = [...new Set(wanted.flatMap((w) => w.drawn))].filter((id) => STYLES_ON.includes(id));
  const hated = new Set(refused.flatMap((w) => w.drawn));
  const tastes = wanted.flatMap((w) => w.styles);
  const disliked = refused.flatMap((w) => w.styles);
  const weights = STYLES_ON.filter((id) => !hated.has(id)).map((id): [StyleId, number] => {
    const own = taste.styles[id] ?? 0.4;
    const liked = tastes.reduce((sum, w) => sum + (TASTE_STYLES[w][id] ?? 0), 0);
    const bad = disliked.reduce((sum, w) => sum + (TASTE_STYLES[w][id] ?? 0), 0);
    // Where a taste was asked for, the habits of the sector only break ties.
    return [id, Math.max(0.02, (tastes.length > 0 ? liked === 0 ? 0.06 : liked * 1.4 + own * 0.25 : own) - bad * 2)];
  });

  const showing = wanted.flatMap((w) => (w.showing === null ? [] : [w.showing]));
  const isAlone = wantsLettersAlone([...wishes]);
  const noText = refused.some((w) => w.showing === 'name' || w.showing === 'initials');
  const text: Brief['text'] = showing.includes('symbol') || (noText && !isAlone) || !canBeWritten(name === '' ? 'a' : name) ? 'none' : showing.includes('initials') ? 'initials' : 'name';

  const shapes = [...new Set(wanted.flatMap((w) => w.shapes).flatMap((id) => (SHAPES_SAID[id] ?? '').split(' ')).filter((id) => id !== ''))];
  const asked = wanted.flatMap((w) => w.colours).map((c) => SWATCHES[c.want[0]!]);
  const others = wanted.flatMap((w) => w.colours).flatMap((c) => c.want.slice(1)).map((id) => SWATCHES[id]);
  const banned = new Set<Hue>(refused.flatMap((w) => w.colours).flatMap((c) => c.want).map((id) => hueOf(SWATCHES[id])));
  const hidden = [...without].flatMap((id) => { const name = STYLES_ON.map((s) => `${id}.${s}`).find((k) => isDrawing('symbol', k)); return name === undefined ? [] : [nameIn(name).split(' ')[0]!]; });
  const moods = wanted.flatMap((w) => w.moods);
  const fromPicture = pictureColours.filter((c) => shadeOf(c).l > 0.1);
  const usual = moods.length > 0 ? moods.flatMap((m) => MOOD_COLOURS[m] ?? []) : taste.colours;
  return {
    subjects, pair, isPairSaid: said > 0, styles: weights, named, text, isAlone, shapes, isShapeAsked: shapes.length > 0, isColourSaid: asked.length + fromPicture.length > 0, isThingSaid: things.length > 0, noShape: wanted.some((w) => w.shapes.includes('none')) || refused.some((w) => w.shapes.length > 0),
    asked: [...asked, ...(asked.length === 0 ? fromPicture : [])],
    colours: [...asked, ...asked, ...others, ...fromPicture, ...(asked.length + fromPicture.length === 0 ? usual : [])].filter((c) => !banned.has(hueOf(c))),
    banned, first: subjects.filter(([, w]) => scores.size > 0 && w >= (subjects[0]?.[1] ?? 0) * 0.55).map(([id]) => id), spare: Object.entries(taste.subjects).filter(([id]) => !without.has(id)),
    manners: [...new Set(wanted.flatMap((w) => w.manners))].flatMap((id) => (MANNERS[id] === undefined ? [] : [MANNERS[id]])),
    kept: (id) => !hidden.some((w) => nameIn(id).includes(w)), key: seedOf(`${name}|${sector}|${wishes.map((w) => w.id).join()}`),
  };
}

const isGrey = (c: string) => isPlain(shadeOf(c));

/** The colours of one answer, with all of those that were asked for where there are several. */
function schemeFor(plan: Plan, at: (i: number) => number): Scheme {
  const { asked } = plan;
  const bright = asked.filter((c) => !isGrey(c));
  const base = asked.length > 1 && bright.length > 0 ? bright[Math.floor(at(1) * bright.length)]! : plan.colours[Math.floor(at(0) * plan.colours.length)] ?? '#4aaef2';
  const scheme = schemeOf(base, at(2));
  const second = bright.find((c) => c !== base);
  if (second !== undefined) scheme.accent = schemeOf(second, 0).main;
  if (asked.includes(SWATCHES.white)) scheme.light = '#ffffff';
  if (asked.includes(SWATCHES.black)) scheme.field = '#1b1d22';
  if (asked.includes(SWATCHES.gold)) scheme.metal = '#e6c884';
  if (asked.includes(SWATCHES.silver)) scheme.metal = '#dfe6ea';
  return scheme;
}

/** Rust and brick are red to who does not want red. */
const isReddish = (c: string) => { const { h, s, l } = shadeOf(c); return (h < 24 || h > 338) && s > 0.35 && l > 0.15 && l < 0.75; };
/** Colours that fill enough of a logo to be what it is said to be. */
function showsBanned(logo: LayeredLogo, banned: Set<Hue>): boolean {
  if (banned.size === 0) return false;
  return logo.elements.flatMap((e) => [...e.colours, ...(e.outline === undefined ? [] : [e.outline.colour])]).some((c) => c !== HOLE && (banned.has(hueOf(c)) || (banned.has('red') && isReddish(c))));
}

const figuresIn = (logo: LayeredLogo) => logo.elements.filter((e): e is DrawingElement => e.kind === 'symbol');
/** The figure a logo is about: the first subject of the brief comes before what goes with it. */
export function mainFigure(logo: LayeredLogo): string | null {
  const area = (e: DrawingElement) => { const [, , w, h] = boxOf(e.id); return w * h * e.size ** 2; };
  return figuresIn(logo).reduce<DrawingElement | null>((a, b) => (a === null || area(b) > area(a) ? b : a), null)?.id ?? null;
}

/** What a logo is made of, whatever its colours in detail. */
const form = (logo: LayeredLogo) => JSON.stringify([logo.style, glance(logo), logo.elements.map((e) => (e.kind === 'text' ? e.face : e.id))]);

/** What sets a logo apart on a page: where all of them write the same name, letters and colours do. */
function look(logo: LayeredLogo): string {
  const text = logo.elements.find((e) => e.kind === 'text');
  if (text?.kind !== 'text' || figuresIn(logo).length > 0) return glance(logo);
  const ground = logo.elements.find((e) => e.kind === 'shape' && e.colours[0] !== HOLE);
  return `${glance(logo)}/${text.face}/${hueOf(ground?.colours[0] ?? text.colours.at(-1)!)}`;
}

const TRIES = 60;
/** How many of a page look like the trade that was named; the first of its manners more than the others. */
const LIKE_THE_TRADE = [0, 1, 0, 2, 1, 0];

/** The manner of one place of the page; none where what was asked for in other words does not go with it. */
function mannerFor(plan: Plan, place: number): Manner | undefined {
  if (plan.manners.length === 0 || plan.pair !== null || plan.isShapeAsked || plan.isAlone || plan.named.length > 0) return undefined;
  // A figure that was asked for has to be there.
  const able = plan.isThingSaid ? plan.manners.filter((m) => m.subjects !== null) : plan.manners;
  const at = LIKE_THE_TRADE[place];
  return at === undefined || able.length === 0 ? undefined : able[at % able.length];
}

function drawPage(request: Request, plan: Plan, page: number, before: Set<string>, avoided: Set<string>): LayeredLogo[] {
  const { name, trade = '' } = request;
  const logos: LayeredLogo[] = [];
  const usedStyles = new Map<string, number>();
  const usedSubjects = new Map<string, number>();
  const usedHues = new Map<string, number>();
  /** Whether it answers what was asked and is unlike those already there; if so, it is one of the page. */
  const accept = (logo: LayeredLogo, attempt: number, style: StyleId, subject: string | null): boolean => {
    const isLate = attempt > TRIES;
    if (showsBanned(logo, plan.banned) || !isSeen(logo)) return false;
    // What was asked for has to be seen: metals and papers can cover all there is on some signs.
    if (plan.asked.length > 0 && !isLate && !logo.elements.some((e) => e.colours.some((c) => c !== HOLE && plan.asked.some((a) => hueOf(a) === hueOf(c))))) return false;
    const recalled = likeness(logo);
    if (recalled !== null) { avoided.add(recalled); return false; }
    const seen = look(logo);
    const isLast = attempt > TRIES * 2;
    if (logos.some((l) => (isLast ? form(l) === form(logo) : look(l) === seen)) || (!isLate && before.has(JSON.stringify([logo.style, seen])))) return false;
    // Without a colour in the words, colours are part of the choice.
    const hue = seen.split('/').at(-1)!;
    if (plan.asked.length === 0 && !isLate && (usedHues.get(hue) ?? 0) >= 2) return false;
    logos.push(logo);
    usedStyles.set(style, (usedStyles.get(style) ?? 0) + 1);
    if (subject !== null) usedSubjects.set(subject, (usedSubjects.get(subject) ?? 0) + 1);
    usedHues.set(hue, (usedHues.get(hue) ?? 0) + 1);
    return true;
  };
  for (let place = 0; place < PER_PAGE; place++) {
    for (let attempt = 0; attempt < TRIES * 3; attempt++) {
      const draw = (i: number) => hash01(plan.key, page, place, attempt, i);
      const isLate = attempt > TRIES;
      const manner = isLate ? undefined : mannerFor(plan, place);
      if (manner !== undefined) {
        const logo = inManner(manner, {
          name, sector: request.sector, text: plan.text, version: LOGO_GENERATOR, subjects: plan.isThingSaid ? plan.subjects.filter(([id]) => plan.first.includes(id)) : undefined,
          scheme: plan.isColourSaid ? schemeFor(plan, (i) => draw(5 + i)) : undefined, isFree: false,
        }, (i) => draw(20 + i));
        if (logo === null) continue;
        const figure = mainFigure(logo);
        if (accept(logo, attempt, logo.style as StyleId, figure === null ? null : subjectOf(figure))) break;
        continue;
      }
      const wantsPair = plan.pair !== null && place % 8 < (plan.isPairSaid ? 5 : 3) && attempt < TRIES * 2;
      // The things asked for first, each less the more it has been shown.
      const list = attempt > TRIES * 2.4 ? [...plan.subjects, ...plan.spare] : plan.subjects;
      const isFirst = place < 5 && attempt < TRIES && plan.first.length > 0;
      const subject = plan.isAlone ? null : wantsPair ? plan.pair![0]
        : choose((isFirst ? list.filter(([id]) => plan.first.includes(id)) : list).map(([id, w]): Entry<string> => [id, w / (1 + (usedSubjects.get(id) ?? 0) * (plan.subjects.length > 3 ? 0.9 : 0.4))]), draw(0)) ?? null;
      const second = wantsPair ? plan.pair![1] : undefined;
      const isNamed = plan.named.length > 0 && place < 5 && !isLate;
      const can = plan.styles.filter(([id]) => {
        if (isNamed && !plan.named.includes(id)) return false;
        if (subject === null && plan.text === 'initials') return ['monogramma', 'deco', 'linea', 'geometrico', 'vintage', 'intaglio', 'incisione', 'araldico', 'scritta'].includes(id);
        if (subject === null) return ['monogramma', 'deco', 'linea', 'geometrico', 'araldico', 'vintage', 'negativo', 'sfumato', 'mascotte', 'intaglio', 'isometrico'].includes(id);
        if (id === 'monogramma') return plan.text !== 'none' && !wantsPair && (plan.text === 'initials' || plan.named.includes(id));
        if (id === 'scritta') return plan.text === 'name' && !wantsPair && !plan.isShapeAsked && standsIn(name, `${subject}.scritta`);
        if (!isDrawing('symbol', `${subject}.${id}`)) return false;
        if (plan.isShapeAsked && !isLate && !(GROUNDS[id] ?? []).concat(id === 'vintage' ? ['rondella', 'corona'] : []).some((g) => plan.shapes.includes(g))) return false;
        if (!plan.kept(`${subject}.${id}`)) return false;
        return !wantsPair || secondIn(second, id) !== undefined;
      }).map(([id, w]): Entry<StyleId> => [id, Math.max(0.05, w) / (isNamed ? 2 : 14) ** (usedStyles.get(id) ?? 0)]);
      const style = choose(can, draw(1));
      if (style === undefined) continue;
      const pairIn = secondIn(second, style);
      const text: Brief['text'] = style === 'monogramma' && plan.text === 'initials' ? 'initials' : plan.text;
      let layouts = layoutsFor(style, text, style === 'monogramma' ? null : subject, pairIn !== undefined, second === 'crown');
      const ground = plan.shapes.filter((g) => canHold(g) && ((GROUNDS[style] ?? []).includes(g) || (style === 'vintage' && (g === 'rondella' || g === 'corona'))));
      const shape = ground.length > 0 ? ground[Math.floor(draw(4) * ground.length)] : undefined;
      if (shape !== undefined && plan.isShapeAsked) {
        const holding: Layout[] = shape === 'rondella' || shape === 'corona' ? ['seal'] : style === 'monogramma' ? ['monogram'] : shape.startsWith('scudo') && style === 'araldico' && second !== 'crown' ? ['crest', 'badge'] : shape === 'losanga' ? ['lozenge', 'badge'] : ['badge', 'badgeName'];
        const kept = holding.filter((id) => suits(id, text));
        if (kept.length === 0) continue;
        layouts = kept.map((id) => [id, 1]);
      } else if (plan.noShape) layouts = layouts.filter(([id]) => ['mark', 'stack', 'side', 'word', 'name', 'initial'].includes(id));
      const layout = choose(layouts, draw(2));
      if (layout === undefined) continue;
      const scheme = schemeFor(plan, (i) => draw(5 + i));
      const own = plan.asked.length === 0 && draw(9) < (subject !== null && TRUE_COLOURS.has(subject) ? 0.8 : OWN_COLOURS[style] ?? 0);
      const logo = compose(layout, {
        style, symbol: subject === null || style === 'monogramma' ? null : `${subject}.${style}`, second: pairIn, name, trade, text, inks: inksIn(style, scheme, own), scheme, shape, at: (i) => draw(12 + i),
      });
      if (logo !== null && accept(logo, attempt, style, subject)) break;
    }
  }
  return logos;
}

/** The proposals of a page, from 0. Fewer than eight only where hardly anything is left to choose. */
export function proposeLogos(request: Request, page: number): Proposals {
  const plan = planOf(request);
  const before = new Set<string>();
  let avoided = new Set<string>();
  let logos: LayeredLogo[] = [];
  for (let p = 0; p <= page; p++) {
    for (const l of logos) before.add(JSON.stringify([l.style, look(l)]));
    avoided = new Set();
    logos = drawPage(request, plan, p, before, avoided);
  }
  return { logos, avoided: [...avoided] };
}

/** Eight variations on a logo: figure and style stay, colours, ground and place of the name change. */
export function varyLogo(logo: LayeredLogo, request: Request, page: number): Proposals {
  const plan = planOf(request);
  const style = logo.style as StyleId;
  const figure = mainFigure(logo);
  const other = figuresIn(logo).find((e) => e.id !== figure)?.id;
  const crown = logo.elements.find((e) => e.kind === 'ornament' && ['corona', 'onde', 'stelle'].includes(e.id));
  const hadCrown = plan.pair !== null && crown !== undefined && crown.kind === 'ornament' ? { kind: 'ornament' as const, id: crown.id } : undefined;
  const second: Brief['second'] = other !== undefined ? { kind: 'symbol', id: other } : hadCrown;
  const key = seedOf(JSON.stringify(logo));
  const avoided = new Set<string>();
  const logos: LayeredLogo[] = [];
  const same = new Set([JSON.stringify(logo)]);
  for (let place = 0; place < PER_PAGE; place++) {
    for (let attempt = 0; attempt < TRIES * 2; attempt++) {
      const draw = (i: number) => hash01(key, page, place, attempt, i);
      // Where one figure can go in one place only, the last ones may be drawn in another style.
      const isAway = attempt > TRIES && figure !== null;
      const styles = STYLES_ON.filter((id) => id !== 'scritta' && id !== 'monogramma' && isDrawing('symbol', `${subjectOf(figure ?? '')}.${id}`));
      const next = isAway && styles.length > 0 ? styles[Math.floor(draw(0) * styles.length)]! : style;
      const id = figure === null ? null : `${subjectOf(figure)}.${next}`;
      const layout = choose(layoutsFor(next, plan.text, id === null ? null : subjectOf(id), second !== undefined, second !== undefined && (second.id === 'corona' || subjectOf(second.id) === 'crown')), draw(1));
      if (layout === undefined) continue;
      const scheme = schemeFor(plan, (i) => draw(2 + i));
      const own = plan.asked.length === 0 && draw(6) < (OWN_COLOURS[next] ?? 0);
      const made = compose(layout, {
        style: next, symbol: id, second: second === undefined || next === style ? second : secondIn(plan.pair?.[1], next), name: request.name, trade: request.trade ?? '', text: plan.text,
        inks: inksIn(next, scheme, own), scheme, shape: undefined, at: (i) => draw(12 + i),
      });
      if (made === null || showsBanned(made, plan.banned) || !isSeen(made)) continue;
      const recalled = likeness(made);
      if (recalled !== null) { avoided.add(recalled); continue; }
      const text = JSON.stringify(made);
      if (same.has(text) || (attempt < TRIES / 2 && logos.some((l) => glance(l) === glance(made)))) continue;
      same.add(text);
      logos.push(made);
      break;
    }
  }
  return { logos, avoided: [...avoided] };
}

/** The subjects that were wished for; empty where the sector alone chose. */
export const subjectsWished = (wishes: readonly Wish[]): string[] => [...new Set(wishes.filter((w) => !w.refused).flatMap((w) => Object.keys(w.symbols)))].filter((id) => SUBJECT_IDS.includes(id));
/** The styles a logo of this subject can be drawn in. */
export const stylesOf = (subject: string): StyleId[] => STYLES_ON.filter((id) => isDrawing('symbol', `${subject}.${id}`));
