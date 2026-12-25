/**
 * The step that brings a save from before companies had a team to the shape they have
 * with one. Frozen once released: it imports nothing from the engine but `hash01` and
 * types, and the numbers it gives old games are written out here, so that changing the
 * engine or the pack never changes what an old save becomes.
 */
import type { FameParams, TeamParams } from '../datapack';
import { hash01 } from '../rng';

const NOTHING = { idea: 0, seed: 0, early: 0, growth: 0, mature: 0, decline: 0 };
const NO_COURSE = { growthM: 0, costs: 1, noise: 1 };

/** As they were in version 6; what was added later is given by the steps that follow. */
type TeamThen = Omit<TeamParams, 'board'> & { board: Omit<TeamParams['board'], 'betterCeoStars'> };

/** The same. */
type FameThen = Omit<FameParams, 'events'> & { events: Omit<FameParams['events'], 'leftEarly'> };

/**
 * The team numbers of a game begun before teams existed: the structures work, the
 * accounts do not move. Who sits where is as shipped with this version; whatever moves
 * money or growth is neutral (no pay, no grants, an empty post covered in full, no
 * effect of anybody's skill or fame, a course that changes nothing).
 */
export const TEAM_FOR_OLD_GAMES: TeamThen = {
  attention: { shareholder: 0, director: 5, chair: 10, cLevel: 50, ceo: 60 },
  attentionPerVacantPost: 10,
  attentionLimit: 100,
  vacantEffect: 1,
  postsByStage: { idea: 0, seed: 1, early: 2, growth: 4, mature: 4, decline: 2 },
  fillOrder: ['commercial', 'product', 'operations', 'finance'],
  hireMinRunwayMonths: 9,
  candidatesPerSearch: 5,
  appeal: {
    byStage: { idea: 0.25, seed: 0.35, early: 0.45, growth: 0.6, mature: 0.7, decline: 0.3 },
    perRunwayYear: 0.05,
    perFame: 0.5,
    slack: 0.25,
  },
  execSalaryM: { ...NOTHING },
  ceoPayM: { ...NOTHING },
  salaryPerStar: 0,
  livingShare: 0.7,
  grantProbability: 0,
  grantPart: [0.002, 0.01],
  grantYearlyCap: 0.02,
  fireBelowStars: 2,
  fireAfterMonths: 12,
  layoffRunwayMonths: 3,
  quitYearly: 0.14,
  poachShare: 0.5,
  ceoQuitYearly: 0.02,
  retireAge: 72,
  // The day of opening, once the engine has noted it (upgrade.ts).
  retireSpreadFromDay: null,
  talentPerCompany: 0.5,
  worldgenFilled: 0.7,
  effects: {
    commercialGrowth: 0,
    fameSalesY: [0, 0, 0, 0, 0],
    operationsCosts: 0,
    financeOverhead: 0,
    financeRoundPrice: 0,
    productDriftM: 0,
    // With no work there is nothing to fade.
    productFadeM: 0,
    fameConviction: 0,
    // A weight, not an effect.
    chairFameWeight: 0.3,
  },
  course: { growth: { ...NO_COURSE }, balance: { ...NO_COURSE }, profit: { ...NO_COURSE } },
  courseByStage: {
    idea: 'growth', seed: 'growth', early: 'growth', growth: 'balance', mature: 'profit', decline: 'profit',
  },
  courseCashMonths: 6,
  courseCooldownQuarters: 2,
  board: {
    sizeByStage: { idea: 3, seed: 3, early: 3, growth: 5, mature: 7, decline: 5 },
    maxSize: 7,
    maxSeats: 5,
    stakePerSeat: 0.2,
    seatRoundMinPart: 0.25,
    fundsAskSeat: true,
    fundSeatMinStake: 0.25,
    independentMinFame: 0.35,
    poorCeoStars: 2.25,
    askCooldownDays: 360,
    fundExitYears: 10,
  },
};

/**
 * The fame numbers of such a game, as shipped with this version. Not neutral: fame is
 * information, and what it does to money is in the effects above.
 */
export const FAME_FOR_OLD_GAMES: FameThen = {
  initial: [0.1, 0.35],
  centre: 0.3,
  driftY: 0.03,
  worldgenByStage: { idea: 0, seed: 0.02, early: 0.08, growth: 0.2, mature: 0.3, decline: 0.1 },
  worldgenListed: 0.15,
  events: {
    ipo: 0.1, soldWell: 0.06, bankrupt: -0.15, liquidated: -0.08,
    dismissedCeo: -0.08, dismissedExec: -0.03, resignedInCrisis: -0.05,
  },
  yearly: { healthyCeo: 0.02, doubled: 0.04, richList: 0.02 },
  gainsShrinkAbove: 0.6,
  // Here gains never shrink.
  gainAtTop: 1,
  richListPerCompany: 0.05,
  chairShare: 0.5,
  execShare: 0.25,
};

/**
 * What such a game keeps of the rules it was begun with, where the pack of today says
 * otherwise: a dividend leaves six months of costs in the company, as it always did there.
 */
export const MODEL_FOR_OLD_GAMES = { dividendReserveMonths: 6 };

/** The order of the posts of a person within a company, as when this step was written. */
const KINDS = ['shareholder', 'director', 'chair', 'cLevel', 'ceo'];
/** What tells the fame of a person from the other things drawn from the seed and their id. */
const FAME_DRAW = 8;

const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/* eslint-disable @typescript-eslint/no-explicit-any -- old shapes have no type */
/**
 * Everything is worked out from the save itself, so that it opens the same way every
 * time. No price, no belief of the market and nothing of the accounts is touched.
 */
export function toTeamShape(raw: any): any {
  // Posts by person; each list by company, then kind.
  const roles: Record<string, any[]> = {};
  const ceoSince: Record<string, number> = {};
  for (const { personId, companyId, kind, sinceDay } of raw.roles as any[]) {
    (roles[personId] ??= []).push({ personId, companyId, kind, area: null, sinceDay });
    if (kind === 'ceo' && raw.companies[companyId]?.ceoId === personId) ceoSince[companyId] = sinceDay;
  }
  for (const posts of Object.values(roles)) {
    posts.sort((a, b) => a.companyId - b.companyId || KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind));
  }

  const [lo, hi] = FAME_FOR_OLD_GAMES.initial;
  // Whoever leads a company with a past is known for it: the most, if they lead several.
  const known: Record<string, number> = {};
  const companies: Record<string, any> = {};
  for (const [id, c] of Object.entries<any>(raw.companies)) {
    companies[id] = {
      course: 'balance',
      // It has had the same one since it was founded.
      courseSinceDay: c.foundedDay,
      grants: [],
      ceoSinceDay: ceoSince[id] ?? c.foundedDay,
      ceoPayM: 0,
      execs: { finance: null, operations: null, commercial: null, product: null },
      board: null,
      ...c,
    };
    const stage = c.stage as keyof FameParams['worldgenByStage'];
    const bonus = FAME_FOR_OLD_GAMES.worldgenByStage[stage] + (c.listed ? FAME_FOR_OLD_GAMES.worldgenListed : 0);
    known[c.ceoId] = Math.max(known[c.ceoId] ?? 0, bonus);
  }

  const persons: Record<string, any> = {};
  for (const [id, p] of Object.entries<any>(raw.persons)) {
    if (p.deathDay !== null) persons[id] = p;
    else if (p.isPlayer) persons[id] = { ...p, repIndustry: lo };
    else {
      const fame = lo + (hi - lo) * hash01(raw.seed, p.id, FAME_DRAW) + (known[id] ?? 0);
      persons[id] = { ...p, repIndustry: Math.min(1, fame) };
    }
  }

  const motions: Record<string, any> = {};
  for (const [id, m] of Object.entries<any>(raw.motions)) {
    motions[id] = { body: 'assembly', votingFromDay: m.openedDay, deferredOnce: false, backers: [], order: 0, ...m };
    // A vote on the CEO still awaiting its outcome names who leads the company now: nobody else can be meant.
    const ceoId = raw.companies[m.companyId]?.ceoId;
    if (m.kind === 'replaceCeo' && !m.reported && m.status !== 'void' && ceoId !== undefined) {
      motions[id].payload = { ceoId, ...m.payload };
    }
  }
  const rounds: Record<string, any> = {};
  for (const [id, r] of Object.entries<any>(raw.rounds)) {
    rounds[id] = { seatOffered: false, seatRequests: [], ...r };
  }

  return {
    ...raw,
    roles,
    talent: [],
    companies,
    persons,
    motions,
    rounds,
    player: raw.player === null ? null : { careerHistory: [], ...raw.player },
    pack: {
      ...raw.pack,
      params: {
        team: copy(TEAM_FOR_OLD_GAMES),
        fame: copy(FAME_FOR_OLD_GAMES),
        ...raw.pack.params,
        model: { ...MODEL_FOR_OLD_GAMES, ...raw.pack.params.model },
      },
    },
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */
