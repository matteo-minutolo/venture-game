/**
 * The numbers of the search for people (sought.ts), for a game begun before there was one: its pack does not have them, and nothing is added to it. Frozen once released: it imports
 * nothing. A copy of `src/datapacks/fittizio-it/search.json` as it was then.
 */
export const SEARCH_OF_BEFORE = {
  reach: { opinion: 0.2, friend: 0.55, fame: 0.05, fameStarsMost: 3, mood: 0.03, stepUp: 0.1, stepDown: 0.15, star: { from: 3.5, most: 0.52, curve: 2 } },
  over: [0.05, 0.3] as [number, number],
  dislike: { over: 0.5, never: -0.3 },
  theirs: { founderYears: 10, over: 0.5 },
  young: { idea: 1, seed: 1, early: 0.5, growth: 0, mature: 0, decline: 0 },
  fameForYoung: 0.4,
  shares: { least: 200, perReach: 600, most: 450, friendly: 0.5, cameYears: 3 },
};

/** How time spent together makes friends (`BondParams.ties.byTime`), for a game begun before it did: a copy of what `relations.json` had when it began to. */
export const FRIENDS_BY_TIME = { opinion: 10, chance: 0.1, cold: 0.35 };
