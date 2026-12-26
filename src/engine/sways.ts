/**
 * When what somebody thinks of the player, or their awe of them, has really moved something: who it was, which way, and which of the two. As with the traits of the
 * player (marks.ts), nothing is made up: the rule that decided is asked again as if nobody were inclined either way (`unmoved`), and where it says the same there is
 * nothing to tell. Nor is there where what the player can see of it would say otherwise: that would tell of a trait they have not discovered. Nothing here moves the world.
 */
import { seenTilt, unmoved } from './bonds';
import type { PersonMark } from './marks';
import type { Id, Lean, World } from './types';

/** The least part of a price that is worth telling. */
export const WORTH_TELLING = 0.02;

interface How { least?: number; byAwe?: boolean }

/** Of one vote, as many as are told: the last. */
export const MOST_LEANS = 3;

/**
 * Whether `measure`, the higher the better for the player, comes out otherwise for how that person, fund or company is inclined, by at least so much (`least`); null if not. It must draw nothing and change nothing. `byAwe`: whether
 * awe counts there at all.
 */
export function leanOf(w: World, who: Id, measure: () => number, { least = 0, byAwe = true }: How = {}): Lean | null {
  if (w.playerId === null || who === w.playerId || w.player?.gameOver !== false) return null;
  const by = measure() - unmoved(measure);
  if (by === 0 || Math.abs(by) < least) return null;
  const { opinion, awe: all } = seenTilt(w, who);
  const awe = byAwe ? all : 0;
  if (by < 0) return opinion < 0 ? { who, way: 'hurt', why: 'opinion' } : null;
  if (Math.max(opinion, awe) <= 0) return null;
  return { who, way: 'helped', why: opinion >= awe ? 'opinion' : 'awe' };
}

/** The same as a mark, to be put beside those of the traits (`attach`); none if it has moved nothing. */
export function swayOf(w: World, what: PersonMark['what'], who: Id, measure: () => number, how?: How): PersonMark[] {
  const lean = leanOf(w, who, measure, how);
  return lean === null ? [] : [{ what, ...lean }];
}
