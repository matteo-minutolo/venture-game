/**
 * When what somebody thinks of the player, their awe of them, or what there is between their families, has really moved something: who it was, which way, and which of these. As with the traits of the
 * player (marks.ts), nothing is made up: the rule that decided is asked again as if nobody were inclined either way (`unmoved`), and where it says the same there is
 * nothing to tell. Nor is there where what the player can see of it would say otherwise: that would tell of a trait they have not discovered. Nothing here moves the world.
 */
import { seenTilt, unmoved } from './bonds';
import type { Tilt } from './bonds';
import type { PersonMark } from './marks';
import type { Id, Lean, World } from './types';

/** The least part of a price that is worth telling. */
export const WORTH_TELLING = 0.02;

interface How { least?: number; byAwe?: boolean }

/** Of one vote, as many as are told: the last. */
export const MOST_LEANS = 3;

/** What of an inclination pulls most that way, as far as the player can tell; null if nothing does. Awe never pulls against. */
export function mainReason({ opinion, awe, house }: Tilt, by: number, byAwe = true): Lean['why'] | null {
  const way = Math.sign(by), pull = (x: number) => Math.max(0, way * x);
  const all: [Lean['why'], number][] = [['opinion', pull(opinion)], ['house', pull(house)], ['awe', byAwe ? pull(awe) : 0]];
  const [why, most] = all.reduce((first, one) => (one[1] > first[1] ? one : first));
  return most > 0 ? why : null;
}

/**
 * Whether `measure`, the higher the better for the player, comes out otherwise for how that person, fund or company is inclined, by at least so much (`least`); null if not. It must draw nothing and change nothing. `byAwe`: whether
 * awe counts there at all.
 */
export function leanOf(w: World, who: Id, measure: () => number, { least = 0, byAwe = true }: How = {}): Lean | null {
  if (w.playerId === null || who === w.playerId || w.player?.gameOver !== false) return null;
  const by = measure() - unmoved(measure);
  if (by === 0 || Math.abs(by) < least) return null;
  const why = mainReason(seenTilt(w, who), by, byAwe);
  return why === null ? null : { who, way: by > 0 ? 'helped' : 'hurt', why };
}

/**
 * The same towards somebody else of the world, for whom there is only what joins or parts their families; `measure`, the higher the better for that one. Null where there is no tie between them, which is
 * almost always, and is seen before anything is worked out.
 */
export function leanBetween(w: World, who: Id, towards: Id, measure: () => number): Lean | null {
  if (w.houseTies.length === 0 || towards === w.playerId) return null;
  const by = measure() - unmoved(measure);
  return by === 0 ? null : { who, way: by > 0 ? 'helped' : 'hurt', why: 'house', towards };
}

/** The same as a mark, to be put beside those of the traits (`attach`); none if it has moved nothing. */
export function swayOf(w: World, what: PersonMark['what'], who: Id, measure: () => number, how?: How): PersonMark[] {
  const lean = leanOf(w, who, measure, how);
  return lean === null ? [] : [{ what, ...lean }];
}
