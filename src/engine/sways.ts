/**
 * When what somebody thinks of the player, or their awe of them, has really moved something: who it was, which way, and which of the two. Nothing is made up:
 * the rule that decided is asked again as if nobody were inclined either way (`unmoved`), and where it says the same there is nothing to tell. Nor is
 * there where what the player can see of it would say otherwise: that would tell of a trait they have not discovered. Kept in the log beside what it is
 * about. Nothing here moves the world.
 */
import { seenTilt, unmoved } from './bonds';
import type { Id, Lean, News, NewsKind, World } from './types';

/**
 * What it has moved: a vote; the price of a deal, or whether there was one; somebody who comes to work for the player, or goes; a post that is offered
 * to the player, or the answer to their asking for one.
 */
export const SWAY_WHATS = ['vote', 'price', 'comes', 'goes', 'offer', 'answer'] as const;
export type SwayWhat = (typeof SWAY_WHATS)[number];

export interface Sway extends Lean { what: SwayWhat }

/** Of one thing, as many as are told: the last. */
export const MOST_LEANS = 3;

/** Whether `measure`, the higher the better for the player, comes out otherwise for how that person, fund or company is inclined, by at least so much; null if not. It must draw nothing and change nothing. */
export function leanOf(w: World, who: Id, measure: () => number, least = 0): Lean | null {
  if (w.playerId === null || who === w.playerId || w.player?.gameOver !== false) return null;
  const by = measure() - unmoved(measure);
  if (by === 0 || Math.abs(by) < least) return null;
  const { opinion, awe } = seenTilt(w, who);
  if (by < 0) return opinion < 0 ? { who, way: 'hurt', why: 'opinion' } : null;
  if (Math.max(opinion, awe) <= 0) return null;
  return { who, way: 'helped', why: opinion >= awe ? 'opinion' : 'awe' };
}

export function swayOf(w: World, what: SwayWhat, who: Id, measure: () => number, least = 0): Sway[] {
  const lean = leanOf(w, who, measure, least);
  return lean === null ? [] : [{ what, ...lean }];
}

/** As an entry of the log keeps them, which has only numbers and words; nothing for none. */
export function swaysIn(sways: readonly Sway[]): { sways?: string } {
  return sways.length === 0 ? {} : { sways: sways.slice(-MOST_LEANS).map(({ what, who, way, why }) => [what, who, way, why].join(' ')).join(',') };
}

/** Those an entry of the log has, if any. */
export function readSways({ data: { sways } }: Pick<News, 'data'>): Sway[] {
  if (typeof sways !== 'string') return [];
  return sways.split(',').map((sway) => {
    const [what, who, way, why] = sway.split(' ');
    return { what, who: Number(who), way, why } as Sway;
  });
}

/** Puts them beside the last thing of that kind the player was told today of that company. */
export function addSways(w: World, kind: NewsKind, companyId: Id, sways: readonly Sway[]): void {
  if (sways.length === 0) return;
  for (let i = w.news.length - 1; i >= 0 && w.news[i]!.day === w.day; i--) {
    const entry = w.news[i]!;
    if (entry.kind !== kind || entry.companyId !== companyId) continue;
    if (entry.concernsPlayer) Object.assign(entry.data, swaysIn(sways));
    return;
  }
}
