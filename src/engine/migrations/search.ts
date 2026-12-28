/**
 * The numbers of the search for people (sought.ts), for a game begun before there was one: its pack does not have them, and nothing is added to it. Frozen once released: it imports
 * nothing. A copy of `src/datapacks/fittizio-it/search.json` as it was then.
 */
export const SEARCH_OF_BEFORE = {
  reach: { opinion: 0.35, friend: 0.35, fame: 0.05, fameStarsMost: 3, fameForNew: 0.4, mood: 0.03, stepUp: 0.1, stepDown: 0.15 },
  over: [0.05, 0.3] as [number, number],
  shares: { least: 200, perReach: 600, most: 450, friendly: 0.5 },
};
