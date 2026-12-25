/**
 * The step to version 9, in which the player is offered posts and asks for them, leads a company or
 * leaves it to itself, and is asked to choose when something happens there. A game begun before gets
 * all of it for the player, and nothing for the others: no Chair begins to be paid, nothing happens to
 * companies where the player does not work, and whoever is overtaken still does nothing about it unless
 * the player leads it. Its companies go on exactly as they would have. Frozen once released: it
 * imports nothing, and the numbers it gives old games are written out here.
 */

/** What these numbers were when this step was written, but for the pay of who sits on a board. */
export const JOBS_FOR_OLD_GAMES = {
  offersPerYear: 2,
  perFameStar: 1,
  maxOpen: 3,
  offerDays: 14,
  answerDays: [7, 21],
  fee: { chair: 0, independent: 0 },
  feeStages: ['growth', 'mature'],
  paidSeats: 5,
  payBand: [0.5, 1.25],
  earlyLeaveDays: 365,
  roundPrice: [0.8, 1.6],
};

/** The same, but for the companies where the player does not work. */
export const SETBACK_RULES_FOR_OLD_GAMES = {
  perYear: 3, worldPerYear: 0, byAbility: 0.35, byArea: 0.25, range: [0.05, 0.95], words: [0.4, 0.65], days: 14,
};
export const ANSWER_FOR_OLD_GAMES = { costs: [0.03, 0.08], perMonth: [0.015, 0.035], gameEffort: 0, gameRunwayMonths: 12 };
export const LEFT_EARLY_FOR_OLD_GAMES = -0.02;

/**
 * What may happen, as it was when this step was released.
 * STUB Task 16: a copy of `src/datapacks/fittizio-it/setbacks.json`, to be put here before version 9 is
 * published. Until then nothing happens in a game begun before.
 */
export const SETBACKS_FOR_OLD_GAMES: unknown[] = [];

/* eslint-disable @typescript-eslint/no-explicit-any -- old shapes have no type */
export function toJobs(raw: any): any {
  const { params } = raw.pack;
  const { fame, model } = params;
  const { long } = model;
  return {
    ...raw,
    nextWorkId: 1,
    setbacks: {},
    player: raw.player === null ? null : { ...raw.player, jobOffers: {}, applications: {}, delegated: {}, seenSetbacks: {} },
    pack: {
      ...raw.pack,
      params: {
        ...params,
        model: { ...model, long: { ...long, overtaken: { ...long.overtaken, answer: structuredClone(ANSWER_FOR_OLD_GAMES) } } },
        fame: { ...fame, events: { ...fame.events, leftEarly: LEFT_EARLY_FOR_OLD_GAMES } },
        jobs: structuredClone(JOBS_FOR_OLD_GAMES),
        setbacks: structuredClone(SETBACK_RULES_FOR_OLD_GAMES),
      },
      setbacks: structuredClone(SETBACKS_FOR_OLD_GAMES),
    },
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */
