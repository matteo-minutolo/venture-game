/**
 * The story of each company: what everybody could see happen to it, kept for its
 * page to tell years later, when the log has long dropped the news. Nothing in the
 * world reads it, and writing it takes neither a random number nor an id, so that
 * all the rest goes as it would without.
 */
import type { Id, Round, StoryEvent, StoryKind, World } from './types';

/** The most a story holds: beyond it, the oldest of the least that happened is forgotten. */
export const MAX_STORY = 24;

/** What is forgotten last. */
const WEIGHT: Record<StoryKind, number> = {
  roundFailed: 0, doubled: 1, ceo: 2, round: 3, bought: 4, takenOver: 5, ipo: 5,
  challenged: 1, heldOff: 2, overtaken: 4,
};

/** Adds what happened today to the story of the company. */
export function recordStory(
  w: World,
  companyId: Id,
  kind: StoryKind,
  { ref = null, label = null }: { ref?: Id | null; label?: Round['label'] | null } = {},
): void {
  const story = (w.stories[companyId] ??= []);
  const event: StoryEvent = { day: w.day, kind, ref, label };
  // The world is made with its past rounds first and its listing after: kept in order of time.
  let at = story.length;
  while (at > 0 && story[at - 1]!.day > event.day) at--;
  story.splice(at, 0, event);
  if (story.length <= MAX_STORY) return;
  const least = Math.min(...story.map((e) => WEIGHT[e.kind]));
  story.splice(story.findIndex((e) => WEIGHT[e.kind] === least), 1);
}

/** Drops the story of a company that is no more: its tombstone says how it ended. */
export function forgetStory(w: World, companyId: Id): void {
  delete w.stories[companyId];
}
