/**
 * The step to version 16, in which there are great families: in a game begun before, that of who is played, and no other.
 * Frozen once released: it imports nothing, and the numbers it gives old games are written out here.
 */

/** A copy of `src/datapacks/fittizio-it/houses.json` as it was when this step was released, but for whom it is for: the world of such a game has none, and goes on as it did. */
export const HOUSES_FOR_OLD_GAMES = {
  reach: 'player',
  perScale: 20,
  most: 40,
  rise: { votes: 0.2, weight: 0.0025, richest: 500, stars: 3 },
  fall: { years: 10, weight: 0 },
  members: 8,
  rememberedYears: 60,
  ways: { among: 0.08, ours: 0.33, wills: 0.5, early: 0.25, pacts: 0.6, quarrelY: 0.05, marriedOut: 0, marriedOutMoney: 0.5 },
  ties: { lean: 0.25, ownMind: 40, allianceYears: 15, feudYears: 15, partnersYears: 10, partnersPart: 0.05, partnersY: 0.1, most: 2, mostOurs: 4, peacePart: 0.01, peaceLeast: 10000000, thaw: 0.5, restMonths: 12 },
  market: { weight: 0.005, years: 3, lost: 0.25, chance: 0.3, wear: 5 },
  prestige: {
    start: { unknown: 0, comfortable: 0.05, business: 0.15, famous: 0.5 },
    ledY: 0.016, mostLed: 4, heldPart: 0.3, half: 0.7, founder: 0.05, bankrupt: 0.08, quarrel: 0.03, fadeY: 0.045, fadeStars: 3, childPart: 0.5, childStars: 3,
  },
  news: { aYear: 6, first: 10, keptYears: 40 },
};

/** The first of the ids of who comes into the world for the great families of the world. */
const FIRST_HOUSE_KIN_ID = 1_000_000_000;

/* eslint-disable @typescript-eslint/no-explicit-any -- old shapes have no type */
export function toHouses(raw: any): any {
  const { dynasty } = raw;
  const goesOn = dynasty !== null && dynasty.ended === undefined;
  const { start }: { start: Record<string, number> } = HOUSES_FOR_OLD_GAMES.prestige;
  return {
    ...raw,
    pack: { ...raw.pack, params: { ...raw.pack.params, houses: structuredClone(HOUSES_FOR_OLD_GAMES) } },
    // As much of a name as the first of them came from, where the game knows it: what they have done since is told by their fame.
    houses: goesOn ? { [dynasty.familyId]: { headId: raw.playerId, since: dynasty.heads[0].from, prestige: start[raw.persons[dynasty.founderId]?.origin?.family ?? raw.past[dynasty.founderId]?.origin?.family ?? 'unknown'] } } : {},
    houseTies: [],
    houseNews: [],
    nextHouseKinId: FIRST_HOUSE_KIN_ID,
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */
