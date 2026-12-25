/**
 * The logo of every company nobody has drawn one for. Worked out from the seed of the world, the company, its name and its
 * sector, with measures alone: no drawing has to be loaded. What is not saved must never change: see `LOGO_GENERATOR`.
 */
import { hash01 } from '../../engine/rng';
import { contrast, GAME_BACKGROUNDS, hueOf } from '../colours';
import { isBornBy, LOGO_GENERATOR } from './born';
import type { StyleId } from './catalogue';
import { compose, letterFor, HABITS, LETTERS_ONLY, suits, type Brief, type Layout } from './layouts';
import { canBeWritten } from './latin';
import { likeness } from './likeness';
import { inksOf, isDrawing } from './library';
import { HOLE, type LayeredLogo } from './model';
import { tasteOf } from './sectors';
import { hexOf, reinked, schemeOf, shadeOf, tinted, varied, type Scheme } from './tint';

export type Entry<T> = readonly [item: T, weight: number];

export function choose<T>(entries: readonly Entry<T>[], at: number): T | undefined {
  let left = at * entries.reduce((sum, [, weight]) => sum + weight, 0);
  for (const [item, weight] of entries) {
    left -= weight;
    if (left < 0) return item;
  }
  return entries.at(-1)?.[0];
}

/** Things whose colour is part of what they are. */
export const TRUE_COLOURS = new Set('apple lemon grapes olive chilli pizza cheese loaf wheat beer wine sunflower tree flame cow bee ladybird sun strawberry citrus tomato cherries carrot pineapple croissant burger egg noodles honey coffeeBean mushroom acorn pine palm cactus openHand hands'.split(' '));
/** How often a style keeps the colours a drawing was made with. */
export const OWN_COLOURS: Partial<Record<StyleId, number>> = { geometrico: 0.55, mascotte: 0.75, isometrico: 0.6, vintage: 0.35, scritta: 0.75, sfumato: 0.5, araldico: 0.45, intaglio: 0.4, deco: 0.35 };

/** The colours of a drawing in this logo: its own, or turned towards those of the scheme. */
export function inksIn(style: StyleId, scheme: Scheme, own: boolean) {
  return (id: string): string[] => {
    const inks = inksOf(id);
    switch (style) {
      case 'linea': case 'negativo': return inks.map(() => scheme.main);
      case 'incisione': return [scheme.light, scheme.deep];
      case 'intaglio': return ['#f6ead2', own ? inks[1] ?? scheme.main : scheme.main];
      case 'deco': return [scheme.metal, own ? inks[1] ?? scheme.main : scheme.main];
      // The third colour is the one that stands out on these signs; the rest are paper and shadow.
      case 'vintage': return own ? inks : [inks[0]!, inks[1] ?? scheme.light, scheme.main, hexOf({ ...shadeOf(scheme.field), l: 0.4 })].slice(0, inks.length);
      case 'araldico': return own ? inks : inks.map((c, i) => (i === 0 ? scheme.metal : c));
      default: return own ? inks : tinted(inks, scheme.main);
    }
  };
}

/** Beasts that can stand on both sides of a shield. */
const HOLDERS = new Set(['lion', 'horse', 'bull', 'wolf', 'deer', 'eagle', 'bird']);

export function layoutsFor(style: StyleId, text: Brief['text'], subject: string | null, hasSecond: boolean, isCrowned = false): Entry<Layout>[] {
  const all = (Object.entries(HABITS[style]) as [Layout, number][]).filter(([id]) => suits(id, text)
    && (id !== 'supporters' || (subject !== null && HOLDERS.has(subject) && !hasSecond)) && (subject !== null || LETTERS_ONLY.includes(id)) && !(hasSecond && ['seal', 'lozenge', 'initial'].includes(id))
    // One crown is enough.
    && !(isCrowned && id === 'crest'));
  if (all.length > 0) return all;
  return subject === null ? (text === 'none' ? [] : [[style === 'monogramma' ? 'monogram' : 'name', 1]]) : text === 'none' ? [['mark', 1]] : text === 'initials' ? [['initial', 1]] : [['stack', 1]];
}

const DARK = GAME_BACKGROUNDS[0];
/** Whether the ground, or the figure where there is none, stands out from the game. */
export function isSeen(logo: LayeredLogo): boolean {
  const ground = logo.elements.find((e) => e.kind === 'shape');
  const first = ground ?? logo.elements.find((e) => e.kind === 'symbol') ?? logo.elements[0];
  return first === undefined || Math.max(...first.colours.slice(0, 3).filter((c) => c !== HOLE).map((c) => contrast(c, DARK))) >= 2.2;
}

export const seedOf = (text: string) => hash01(...[...text].map((c) => c.codePointAt(0)!));

const ATTEMPTS = 24;
/** With fewer fitting figures than this a style is chosen less, or the same ones would come back too often. */
const ENOUGH = 40;

interface Choices { drawings: Record<string, Entry<string>[]>; colours: Entry<string>[] }
const choices = new Map<string, Choices>();

/** What the companies of a sector choose among, the same for all of them. */
function choicesOf(sector: string, version: number): Choices {
  const key = `${version}/${sector}`;
  let made = choices.get(key);
  if (made === undefined) {
    const taste = tasteOf(sector, version);
    // Greens and oranges have many names: by hue, not by name, or half of a trade would wear them.
    const all = [...taste.colours, ...taste.others];
    made = {
      drawings: Object.fromEntries(Object.keys(taste.styles).map((style) => [style, Object.entries(taste.subjects).filter(([id]) => isDrawing('symbol', `${id}.${style}`) && isBornBy(`${id}.${style}`, version))])),
      colours: all.map((c, i): Entry<string> => [c, (i < taste.colours.length ? 1.7 : 1) / all.filter((other) => hueOf(other) === hueOf(c)).length ** 0.8]),
    };
    choices.set(key, made);
  }
  return made;
}

/**
 * Same arguments, same logo, whatever happens in the world: it never touches the world's own generator. `version` is the
 * one kept with the game, so that drawings and tastes added later change nothing in games already under way.
 */
export function generateLogo(seed: number, companyId: number, name: string, sector: string, version: number = LOGO_GENERATOR): LayeredLogo {
  if (!Number.isInteger(version) || version < 1 || version > LOGO_GENERATOR) throw new RangeError(`no logo generator ${version}`);
  const taste = tasteOf(sector, version);
  // A name in letters nobody here can draw is not written in others' stead: the figure stands alone.
  const text = canBeWritten(name) ? 'name' : 'none';
  const words = seedOf(`${name}/${sector}`);
  const { drawings, colours } = choicesOf(sector, version);
  const styles = (Object.entries(taste.styles) as [StyleId, number][]).map(([id, w]) => {
    const drawn = id === 'monogramma' || (id === 'scritta' && text === 'none') ? [] : id === 'scritta' ? drawings[id]!.filter(([subject]) => standsIn(name, `${subject}.scritta`)) : drawings[id]!;
    // By weight, not by number: a crowd of figures that hardly ever suit is no choice.
    const choice = drawn.reduce((sum, [, weight]) => sum + Math.min(1, weight), 0);
    return { id, drawn, weight: id === 'monogramma' ? (text === 'none' ? 0 : w * 0.4) : w ** 0.75 * Math.min(1, choice / ENOUGH) };
  });
  let last: LayeredLogo | null = null;
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const draw = (i: number) => hash01(seed, companyId, words, attempt * 50 + i);
    const chosen = choose(styles.map((s): Entry<typeof s> => [s, s.weight]), draw(0));
    if (chosen === undefined) break;
    const style = chosen.id;
    const subject = choose(chosen.drawn, draw(1)) ?? null;
    if (subject === null && style !== 'monogramma') continue;
    const layout = choose(layoutsFor(style, text, subject, false), draw(2));
    if (layout === undefined) continue;
    const scheme = schemeOf(varied(choose(colours, draw(3))!, (i) => draw(30 + i)), draw(4));
    // A green fox or a pink mountain looks like a mistake where the figure is drawn as it is in nature.
    const own = draw(5) < (subject !== null && TRUE_COLOURS.has(subject) ? 0.8 : (OWN_COLOURS[style] ?? 0) * (style === 'mascotte' ? 0.8 : 0.4));
    const inks = inksIn(style, scheme, own);
    const logo = compose(layout, {
      style, symbol: subject === null ? null : `${subject}.${style}`, name, trade: '', text, inks: own ? (id) => reinked(inks(id), (i) => draw(35 + i)) : inks, scheme, at: (i) => draw(10 + i),
    });
    if (logo === null) continue;
    last = logo;
    if (likeness(logo) === null && isSeen(logo)) return logo;
  }
  return last ?? compose('monogram', { style: 'monogramma', symbol: null, name, trade: '', text: 'name', inks: () => [], scheme: schemeOf(taste.colours[0]!, 0.3), at: () => 0.3 })!;
}

/** Whether a figure of the figured words can take the place of a letter of this name. */
export function standsIn(name: string, id: string): boolean {
  return letterFor(name, id) !== null;
}

type Company = Parameters<typeof generateLogo>;
const known = new Map<string, LayeredLogo>();
/** More than the companies of a world; beyond it, it starts again. */
const KNOWN_MAX = 5000;
const keyOf = (company: Company) => company.join('\n');

/** The logo of a company if it has been worked out already, or null. */
export const knownLogo = (...company: Company): LayeredLogo | null => known.get(keyOf(company)) ?? null;

/** The same as `generateLogo`, worked out once for each company and always the same object. */
export function companyLogo(...company: Company): LayeredLogo {
  const key = keyOf(company);
  let logo = known.get(key);
  if (logo === undefined) {
    if (known.size >= KNOWN_MAX) known.clear();
    known.set(key, logo = generateLogo(...company));
  }
  return logo;
}
