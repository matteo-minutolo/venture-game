/**
 * The step to version 8, in which people have five abilities and a potential for each, and a board
 * remembers since when it has its Chair. In a game begun before, everybody keeps the one ability they had, for every post and for ever: its
 * companies go on exactly as they would have. Frozen once released: it imports nothing, and
 * the numbers it gives old games are written out here.
 */

/** What these numbers were when this step was written, for an old game: abilities that do not grow, and 0.5 the neutral one. */
export const ABILITIES_FOR_OLD_GAMES = {
  grows: false,
  centre: 0.5,
  birth: {
    mean: 0.47,
    sdFamily: 0.075,
    sdEach: 0.115,
    range: [0.05, 0.98],
    levels: { basic: 0.25, diploma: 0.3, degree: 0.3, top: 0.15 },
    familyOnLevel: 0.4,
    general: { basic: -0.08, diploma: 0, degree: 0.03, top: 0.09 },
    field: { basic: 0.03, diploma: 0.07, degree: 0.11, top: 0.17 },
    inclination: 0.07,
    sameAsField: 0.5,
  },
  byAge: [[18, 0.22], [25, 0.4], [35, 0.74], [45, 0.9], [60, 0.95], [70, 0.96]],
  schoolAhead: { basic: 0, diploma: 0.08, degree: 0.18, top: 0.45 },
  schoolAheadUntil: [25, 40],
  fieldAhead: 0.12,
  player: { level: 'degree', field: 'lead', talent: 0.12 },
  elsewhereY: [[45, 0.08]],
  playerYoungY: [[30, 0.05]],
  experienceY: { ceo: 0.1, ceoVacantArea: 0.05, cLevel: 0.12, cLevelLead: 0.02, chair: 0.05, director: 0.02, hard: 1.5 },
  narrowFromAge: 45,
  narrowY: 0.05,
  fallFromAge: 70,
  fallY: 0.008,
  success: {
    raise: 0.125, most: 3, restYears: 5, learn: 0.2, failureLearn: 0.1,
    growthTimes: 3, minRevenueY: 200_000_000, minTenureMonths: 36,
    gainTimes: 3, minHeldDays: 730, minGain: 25_000_000, minGainOfWorth: 0.25,
  },
};

/** In such a game a post opens the eyes of the player alone: the others go on judging as they did. */
export const KNOWLEDGE_FOR_OLD_GAMES = { postsSeeWithin: 'player', postStarsHalfWidth: 0.5, potentialExtraHalfWidth: 0.5 };
export const BOARD_FOR_OLD_GAMES = { betterCeoStars: 1 };

const HOW_MANY = 5;

/* eslint-disable @typescript-eslint/no-explicit-any -- old shapes have no type */
export function toFiveAbilities(raw: any): any {
  const persons = Object.entries<any>(raw.persons).map(([id, { skill, ...person }]) => [id, { ...person, flat: skill }]);
  const careerHistory = raw.player?.careerHistory
    .map(({ skill, ...point }: any) => ({ ...point, abilities: Array.from({ length: HOW_MANY }, () => skill) }));
  // Nobody wrote down when they became Chair: as far as such a game knows, it was with their seat.
  const companies = Object.entries<any>(raw.companies).map(([id, c]) => {
    if (!c.board) return [id, c];
    const { size, seats, chairId, ...others } = c.board;
    const chairSinceDay = seats.find((seat: any) => seat.personId === chairId)?.sinceDay ?? null;
    return [id, { ...c, board: { size, seats, chairId, chairSinceDay, ...others } }];
  });
  const { params } = raw.pack;
  return {
    ...raw,
    companies: Object.fromEntries(companies),
    persons: Object.fromEntries(persons),
    player: raw.player === null ? null : { ...raw.player, careerHistory },
    pack: {
      ...raw.pack,
      params: {
        ...params,
        knowledge: { ...KNOWLEDGE_FOR_OLD_GAMES, ...params.knowledge },
        team: { ...params.team, board: { ...BOARD_FOR_OLD_GAMES, ...params.team.board } },
        abilities: structuredClone(ABILITIES_FOR_OLD_GAMES),
      },
    },
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */
