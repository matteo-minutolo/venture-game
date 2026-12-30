/**
 * What the engine of today does once to a world that a migration has just brought up
 * from an older version: what cannot be a frozen transform of data, because it is
 * decided by rules that live on (who sits on a board, who is open to a post, who is remembered).
 */
import { syncBoards } from './board';
import { meetParents } from './family';
import { recallThePast, tidyMemory } from './memory';
import { beginPopularity } from './publicLife';
import { refillTalent } from './team';
import { countIn } from './traits';
import type { World } from './types';

/** The first version whose worlds were born with teams. */
export const TEAM_VERSION = 6;
/** The first version in which more than half of the shares gives the majority of the board. */
export const CONTROL_VERSION = 7;
/** The first version that keeps only the people who matter. */
export const MEMORY_VERSION = 7;
/** From here on people have an opinion of the player, their parents first of all: they count as met. */
const RELATIONS_VERSION = 12;

/** From here on everybody is more or less known by who is no entrepreneur. */
const PUBLIC_VERSION = 17;

/**
 * Called once on loading, after the migrations and before the invariants, for a save
 * older than today's; `fromVersion` is the version the save had. It may draw from `w.rng`.
 */
export function upgradeLoaded(w: World, fromVersion: number): void {
  if (fromVersion < TEAM_VERSION) bringTeams(w);
  // The boards there are, in line with who has the majority of the shares; a board that is voting
  // waits for its vote to close, as always, and vacant seats wait for the shareholders.
  else if (fromVersion < CONTROL_VERSION) syncBoards(w);
  if (fromVersion < MEMORY_VERSION) {
    // The dead were all kept: a record stays of those who mattered, and the idle are as many as in a game of today.
    recallThePast(w);
    tidyMemory(w);
  }
  if (fromVersion < RELATIONS_VERSION && countIn(w)) meetParents(w);
  if (fromVersion < PUBLIC_VERSION) beginPopularity(w);
}

function bringTeams(w: World): void {
  // People open to a post, for the companies to hire from in the months that follow.
  refillTalent(w);
  // Every company with a shareholder who is not a founder gets its board, filled without a vote.
  syncBoards(w, { direct: true });
  // Nobody retired in this game so far: those past the age go over a year from today, not in one day.
  w.pack.params.team.retireSpreadFromDay = w.day;
}
