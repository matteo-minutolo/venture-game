/**
 * What the engine of today does once to a world that a migration has just brought up
 * from an older version: what cannot be a frozen transform of data, because it is
 * decided by rules that live on (who sits on a board, who is open to a post).
 */
import { syncBoards } from './board';
import { refillTalent } from './team';
import type { World } from './types';

/** The first version whose worlds were born with teams. */
export const TEAM_VERSION = 6;

/**
 * Called once on loading, after the migrations and before the invariants, for a save
 * older than today's; `fromVersion` is the version the save had. It may draw from `w.rng`.
 */
export function upgradeLoaded(w: World, fromVersion: number): void {
  if (fromVersion >= TEAM_VERSION) return;
  // People open to a post, for the companies to hire from in the months that follow.
  refillTalent(w);
  // Every company with a shareholder who is not a founder gets its board, filled without a vote.
  syncBoards(w, { direct: true });
  // Nobody retired in this game so far: those past the age go over a year from today, not in one day.
  w.pack.params.team.retireSpreadFromDay = w.day;
}
