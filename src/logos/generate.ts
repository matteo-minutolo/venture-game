/** The logo of a company nobody has drawn one for. The same world and company always give the same logo. */
import { hash01 } from '../engine/rng';
import { OPEN_PAIRS, PAIRS, SWATCHES } from './colours';
import { resemblance } from './resemblance';
import { cleanText, fitsShape, showsLetters, TEXT_MAX, textMaxOf } from './rules';
import { PLAIN_STYLE, SECTOR_STYLES } from './sectorStyles';
import type { SectorStyle } from './sectorStyles';
import { SHAPES } from './shapes';
import type { LayoutId, Logo } from './types';

/** Tried again this many times when a proposal recalls a known mark. */
const ATTEMPTS = 24;
const DRAWS_PER_ATTEMPT = 16;

/** One of the entries, as often as its weight says; `at` is from 0 to 1. */
function choose<T>(entries: readonly (readonly [T, number])[], at: number): T {
  let left = at * entries.reduce((sum, [, weight]) => sum + weight, 0);
  for (const [item, weight] of entries) {
    left -= weight;
    if (left < 0) return item;
  }
  return entries.at(-1)![0];
}

const entriesOf = <T extends string>(weights: Partial<Record<T, number>>) => Object.entries(weights) as [T, number][];

/** Initials, or the first word where there is room for it. */
function textOf(name: string, layout: LayoutId, at: number): string {
  const words = cleanText(name, 200).split(' ').filter((word) => /[A-Z0-9]/.test(word));
  const [first = 'A', second] = words;
  const one = first[0]!;
  const two = second === undefined ? first.slice(0, 2) : one + second[0]!;
  const word = first.length <= TEXT_MAX ? first : two;
  const [short, pair, whole] = {
    letters: [0.36, 0.42, 0.22], backdrop: [0.5, 0.5, 0], beside: [0.45, 0.55, 0], above: [0, 0.2, 0.8], band: [0, 0.15, 0.85],
    symbol: [0, 1, 0],
  }[layout] as [number, number, number];
  // What is left out at the start and at the end, so that two letters do not end in a sign.
  return cleanText(choose([[one, short], [two, pair], [word, whole]], at), textMaxOf(layout)) || one;
}

function propose(style: SectorStyle, name: string, draw: (i: number) => number): Logo {
  const shape = choose(entriesOf(style.shapes), draw(0));
  const layout = choose(entriesOf(style.layouts).filter(([id]) => fitsShape(id, shape)), draw(1));
  const pairs = (SHAPES[shape].open === true ? OPEN_PAIRS : PAIRS)
    .flatMap((pair) => (style.moods[pair.mood] === undefined ? [] : [[pair, style.moods[pair.mood]!] as const]));
  const { ground, ink } = choose(pairs, draw(2));
  return {
    shape, layout,
    symbol: choose(entriesOf(style.symbols), draw(3)),
    face: choose(entriesOf(style.faces), draw(4)),
    text: textOf(name, showsLetters(layout) ? layout : 'symbol', draw(5)),
    ground: SWATCHES[ground], ink: SWATCHES[ink],
  };
}

/** Same arguments, same logo, whatever happens in the world: it never touches the world's own generator. */
export function generateLogo(seed: number, companyId: number, name: string, sector: string): Logo {
  const style = (Object.hasOwn(SECTOR_STYLES, sector) ? SECTOR_STYLES[sector] : undefined) ?? PLAIN_STYLE;
  // Name and sector count too: changing either is a new start.
  const words = hash01(...[...`${name}/${sector}`].map((c) => c.codePointAt(0)!));
  let logo: Logo;
  let attempt = 0;
  do {
    const base = attempt * DRAWS_PER_ATTEMPT;
    logo = propose(style, name, (i) => hash01(seed, companyId, words, base + i));
    attempt++;
  } while (resemblance(logo) !== null && attempt < ATTEMPTS);
  return logo;
}
