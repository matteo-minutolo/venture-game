/**
 * The numbers of bargaining (bargain.ts), for a game begun before there was any: its pack does not have them, and nothing is added to it. Frozen once released: it imports nothing. A copy of `src/datapacks/fittizio-it/bargain.json` as it was then.
 * Of the games begun in its first days, whose pack says less, what is missing.
 */
export const BARGAIN_OF_BEFORE = {
  rounds: 2, days: 30, shutMonths: { advert: 6, hire: 1 }, halfway: 0.5, patience: [0.35, 1.9] as [number, number], room: { advert: 0.35, hire: 0.12 }, named: { advert: 0.5, hire: 0.2 },
  moves: { drawn: 0.4, opinion: 0.2, character: 0.2, others: 0.2, skill: 0.2 },
};
