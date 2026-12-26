/** What the tests of who makes a trick of knowing people ask of the games (relations.test.ts, relationsAtWork.test.ts). */
import { expect } from 'vitest';
import { ABILITIES } from '../../src/engine';
import type { FounderRule } from './founders';
import { against, playFounders, triedIn } from './foundlife';
import type { FounderGame } from './foundlife';
import { median, soakSeeds } from './players';

export const LONG = 3_000_000;

/** Each life is played once, for all the tests of a file that ask for it. */
const lives = new Map<string, FounderGame[]>();
export function played(name: string, rule: FounderRule, worlds: number, options: Parameters<typeof playFounders>[3]): FounderGame[] {
  if (!lives.has(name)) lives.set(name, playFounders(name, rule, soakSeeds(worlds), options));
  return lives.get(name)!;
}

/** In most of the worlds each of those things has been done at least so many times. */
export function expectTried(games: readonly FounderGame[], what: Record<string, number>): void {
  for (const [name, times] of Object.entries(what)) expect(triedIn(games, name, times), name).toBeGreaterThan(games.length / 2);
}

export const inHand = (games: readonly FounderGame[], year: number): number[] => games.map(({ years, start }) => years[year - 1]!.inHand / start);
/** What they have against the others in the same worlds, on average, is not above that: beyond what chance alone could make of so few worlds. */
export function expectHardlyAhead(name: string, games: readonly FounderGame[], others: readonly FounderGame[], year: number, limit: number): void {
  const { mean, error } = against(name, games, others, year);
  if (games.length > 0) expect(mean * Math.exp(-2 * error)).toBeLessThanOrEqual(limit);
}

/** How many stars more the first can do than the others at the end, in the same worlds, in each ability: the middle of the worlds. */
export function starsMore(name: string, games: readonly FounderGame[], others: readonly FounderGame[]): number[] {
  if (games.length === 0) return [0];
  const more = ABILITIES.map((_, i) => median(games.map(({ able }, k) => able.at(-1)!.now[i]! - others[k]!.able.at(-1)!.now[i]!)));
  console.log(`${name}, stars more at the end:`, ABILITIES.map((ability, i) => `${ability} ${more[i]!.toFixed(2)}`).join(', '));
  return more;
}
/** The same of fame, from 0 to 1. */
export function fameMore(name: string, games: readonly FounderGame[], others: readonly FounderGame[]): number {
  if (games.length === 0) return 0;
  const more = games.map(({ fame }, i) => fame.last - others[i]!.fame.last);
  console.log(`${name}, fame more at the end:`, more.map((x) => x.toFixed(3)).join(' '));
  return median(more);
}

/**
 * What a trick of people may bring, against an honest life in the same worlds: a fifth more, after five years and after ten. Not times the start, as for
 * other tricks: whoever has a post and invests with care goes beyond those limits by themself, with nobody's help.
 */
const NO_FORTUNE = 1.2;
export function expectNoFortune(name: string, games: readonly FounderGame[], others: readonly FounderGame[]): void {
  for (const year of [5, 10]) expectHardlyAhead(name, games, others, year, NO_FORTUNE);
}
