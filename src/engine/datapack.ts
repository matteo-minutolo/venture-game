/**
 * The world content (sectors, names, tunable parameters), kept outside the
 * engine and validated here. The engine never imports a specific pack: the
 * caller passes the raw data to `loadDataPack`.
 */
import { z } from 'zod';
import { creationSchema, readyProblems, studySchema, traitParamsSchema, traitsSchema, traitTextsSchema } from './characterPack';
import type { CreationParams, StudyParams, TraitDef, TraitParams, TraitTexts } from './characterPack';
import { bondParamsSchema, lifeCardsSchema, lifeParamsSchema, lifeProblems } from './lifeCatalogue';
import type { BondParams, LifeCardDef, LifeParams } from './lifeCatalogue';
import { familyLifeSchemas } from './familyPack';
import type { FamilyLifeParams } from './familyPack';
import { estateSchema } from './estatePack';
import { housesSchema } from './housePack';
import type { HouseParams } from './housePack';
import { publicProblems, publicSchema } from './publicPack';
import type { PublicParams } from './publicPack';
import type { EstateParams } from './estatePack';
import { bargainSchema } from './bargainPack';
import type { BargainParams } from './bargainPack';
import { holdingSchema } from './holdingPack';
import type { HoldingParams } from './holdingPack';
import { DataPackError } from './packError';
import { ABILITIES, SCHOOL_LEVELS } from './types';
import type { Ability, Cents, Course, ExecArea, Fund, InvestorProfile, RoleKind, SchoolLevel, Schooling, SectorPhase, Stage, TraitId } from './types';

export { DataPackError };

export interface Sector {
  id: string;
  /** Shown to the player. */
  name: string;
  /** Yearly revenue of the whole market. */
  marketSize: Cents;
  /** Yearly, as a fraction. */
  growth: number;
  /** 0..1, sensitivity to the economic cycle. */
  cyclicality: number;
  /** 0..1, how much capital it takes to grow. */
  capitalIntensity: number;
  /** 0..1, typical profit on revenue. */
  margin: number;
  /** New companies per year. */
  foundingRate: number;
  revenueMultiple: number;
  ebitdaMultiple: number;
}

export interface Start {
  cash: Cents;
  /** Monthly. */
  salary: Cents;
  /** Index into `Params.lifestyles`. */
  lifestyle: 0 | 1 | 2;
}

/** Minimum size and age a company needs to enter a stage. */
export interface StageGate {
  /** Yearly revenue. */
  minRevenueY: Cents;
  /** Months since foundation. */
  minAgeMonths: number;
}

/** Probability of dying within a year, from this age until the next band. */
export interface MortalityBand {
  fromAge: number;
  probability: number;
}

/** The investors of one kind present when a world is created. */
export interface WorldgenInvestors {
  /** Share of all initial investors, relative to the other kinds. */
  weight: number;
  /** [min, max] cash. */
  cash: [Cents, Cents];
  /** [min, max] smallest ticket. */
  ticketMin: [Cents, Cents];
  /** [min, max] largest ticket. */
  ticketMax: [Cents, Cents];
  /** Stages in order; each investor follows some consecutive ones. */
  stages: Stage[];
  /** Chance of investing in any sector. */
  anySectorProbability: number;
  /** [min, max] sectors followed by the others. */
  sectors: [number, number];
}

/** The world as first created, before the warm-up; money and revenue are spread evenly by order of magnitude. */
export interface WorldgenParams {
  /** Share of each stage among the companies, relative to the others. */
  stageMix: Record<Stage, number>;
  /** [min, max] completed months since foundation, by stage. */
  ageMonths: Record<Stage, [number, number]>;
  /** [min, max] yearly revenue, by stage; small companies are the most common. */
  revenueY: Record<Stage, [Cents, Cents]>;
  /** [min, max] cash, in months of costs, by stage. */
  cashMonths: Record<Stage, [number, number]>;
  /** [min, max] funding rounds already closed, by stage. */
  pastRounds: Record<Stage, [number, number]>;
  /** [min, max] part of the company sold in each of them. */
  roundDilution: [number, number];
  /** [min, max] investors in each of them. */
  roundInvestors: [number, number];
  /** Chance that a mature company with enough revenue is already listed. */
  listedProbability: number;
  /** Months of accounts written for companies old enough. */
  historyMonths: number;
  /** [min, max] age of the founders when they founded. */
  founderAge: [number, number];
  /** [min, max] cash of a person. */
  personCash: [Cents, Cents];
  /** Chance that a person who founded nothing belongs to an existing family. */
  relativeProbability: number;
  investors: Record<InvestorProfile['kind'], WorldgenInvestors>;
}

/**
 * Coefficients of the model (macro.ts, financials.ts, valuation.ts, people.ts, investors.ts,
 * lifecycle.ts, mna.ts, listed.ts, worldgen.ts).
 * All growth figures are monthly fractions; quality and skill count as their
 * distance from the average, 0.5.
 */
export interface ModelParams {
  /** Expected revenue growth of an average company, by stage, before the sector's own. */
  baseGrowth: Record<Stage, number>;
  /** Growth gained per point of company quality. */
  qualityGrowth: number;
  /** Growth gained per point of CEO skill. */
  ceoGrowth: number;
  /** How much of the quality and CEO terms applies, by stage: large companies react less. */
  traitWeight: Record<Stage, number>;
  /**
   * Yearly revenue at which competition halves the growth gained from good quality and a
   * good CEO; null if only the size of its market limits a company.
   */
  edgeHalvedAtRevenueY: Cents | null;
  /** Standard deviation of the random part of growth, by stage. */
  noiseSd: Record<Stage, number>;
  /** Expected growth is multiplied by (1 - marketShare) ^ shareDamping. */
  shareDamping: number;
  /** [min, max] revenue change allowed in one month. */
  monthlyGrowthBand: [number, number];
  /** Monthly revenue from which a company with no sales starts. */
  firstRevenueM: Cents;
  /** What it takes to advance to each stage. */
  stageGates: Record<'seed' | 'early' | 'growth' | 'mature', StageGate>;
  /** A year is bad when its revenue is this fraction below the year before; two in a row mean decline. */
  declineYoYThreshold: number;
  /** Monthly fixed costs other than staff, by stage. */
  overheadM: Record<Stage, Cents>;
  /** Overhead is multiplied by 1 + this x the sector's capital intensity. */
  capitalOverhead: number;
  /** Monthly cost of one employee. */
  employeeCostM: Cents;
  /** Share of a company's ordinary running costs that is staff; the rest varies with revenue. */
  payrollShare: number;
  /** Staff wanted relative to what revenue justifies, by stage: above 1 means hiring ahead of growth. */
  staffing: Record<Stage, number>;
  /** Smallest staff wanted, by stage. */
  minStaff: Record<Stage, number>;
  /** Fraction of the missing staff hired each month. */
  hireRate: number;
  /** Fraction of the excess staff that leaves each month. */
  fireRate: number;
  /** Value of the business (cash and debt aside) below which a young company is not priced, at neutral sentiment. */
  valuationFloor: Record<'idea' | 'seed' | 'early' | 'growth', Cents>;
  /**
   * Least value of the business of a mature company, as a part of what its revenue would be
   * worth if it were growing: a large company that breaks even is not worth nothing.
   */
  matureFloor: number;
  /** Months over which the price of a company that has become mature goes from one way of reckoning to the other. */
  maturingMonths: number;
  /** Whether the least value of a young company grows with its revenue up to that of the next stage; false in games begun when it jumped. */
  floorsMeet: boolean;
  /** Premium paid on the revenue multiple for growing companies. */
  growthFactor: {
    /** Months compared with the same number of months before them. */
    windowMonths: number;
    /** Factor gained per 100% of yearly growth; 1 when flat. */
    slope: number;
    /** Lowest factor. */
    min: number;
    /** Highest factor. */
    max: number;
  };
  /** Swing of revenue-based valuations at full sentiment. */
  sentimentOnRevenue: number;
  /** Swing of EBITDA-based valuations at full sentiment. */
  sentimentOnEbitda: number;
  /** Economic cycle: each value drifts monthly towards its target, plus noise. */
  macro: {
    /** Fraction of the distance from 0 that sentiment recovers each month. */
    sentimentReversion: number;
    /** Monthly volatility of sentiment. */
    sentimentSd: number;
    /** Growth contribution towards which full sentiment pulls. */
    growthPerSentiment: number;
    /** Fraction of the distance from its target that growth recovers each month. */
    growthReversion: number;
    /** Monthly volatility of growth. */
    growthSd: number;
    /** Largest growth contribution, in either direction. */
    growthLimit: number;
    /** Yearly interest rate at neutral sentiment. */
    rateMean: number;
    /** Interest rate added at full sentiment. */
    ratePerSentiment: number;
    /** Fraction of the distance from its target that the rate recovers each month. */
    rateReversion: number;
    /** Monthly volatility of the rate. */
    rateSd: number;
  };
  /** Growth of the markets of the sectors, which starts from `Sector.growth`. */
  market: {
    /** Yearly growth every market tends to. */
    longRunGrowth: number;
    /** Fraction of the distance from it covered each month. */
    reversion: number;
  };
  /** The phases of the sectors and what they do (cycles.ts). */
  cycle: {
    /** False in games begun before there were cycles: nothing of the rest applies. */
    on: boolean;
    phases: Record<SectorPhase, {
      /** Towards which the heat of the sector goes, -1..1. */
      heat: number;
      /** How long it lasts on average. */
      months: number;
      /** Relative chance of each phase that may follow. */
      next: Partial<Record<SectorPhase, number>>;
    }>;
    /** No phase ends before. */
    leastMonths: number;
    /** How much the mood of the whole market tilts what follows. */
    macroTilt: number;
    /** Fraction of the distance from the phase that the heat covers each month. */
    heatReversion: number;
    /** The same for the mood of investors, from the heat. */
    moodReversion: number;
    /** Monthly growth of revenue lost at full crisis and gained in full boom, by stage. */
    growth: Record<Stage, [down: number, up: number]>;
    /** Relative strength of a boom per point of yearly growth of the sector. */
    boomPerGrowth: number;
    /** Relative strength of a crisis per point of cyclicality above the middle. */
    crisisPerCyclicality: number;
    /** Relative gain of what quality and CEO bring, in full boom. */
    edgeInBoom: number;
    /** Monthly growth of the whole market gained or lost. */
    marketSwing: number;
    /** Relative change of what a private business goes for, at full mood of investors. */
    multiple: number;
    /** The same for a listed one in full boom or crisis: at once, and less, since the market looks past the phase. */
    listedMultiple: number;
    /** Relative change, at full mood, of the appraisal of investors, of the money funds receive, and of foundings. */
    appraisal: number;
    inflow: number;
    founding: number;
    /** Relative change at full crisis of the chance of an offer from a larger company, and of its premium. */
    crisisOffers: number;
    crisisPremium: number;
    /** How much the mood of the sector counts next to that of the whole market in opening the way to listings. */
    listings: number;
  };
  /** The stock market. */
  stockMarket: {
    /**
     * Days in which a price closes half its distance from the true value, on average: few,
     * or whoever knows what has changed would always be in time to buy.
     */
    halfLifeDays: number;
    /** What a trade costs each side, as a part of its amount. */
    dealingCost: number;
    /** What the market thinks of a company beyond its accounts. */
    view: {
      /** Per public star, of company and CEO together, above the middle of the scale. */
      perStar: number;
      /** Fraction of the distance from that covered each month. */
      reversion: number;
      /** Standard deviation of its monthly change. */
      sd: number;
    };
  };
  /** How investors run by the game judge a funding round. */
  investing: {
    /** How far above the price their own appraisal must be, as a fraction. */
    margin: number;
    /** Open rounds for each investor at which the margin is the one above; it grows in proportion. */
    roundsPerInvestor: number;
    /** [min, max] factor on the margin when open rounds are few or many. */
    choosiness: [number, number];
    /** Relative change of the appraisal per star of company and CEO above the middle of the scale. */
    perStar: number;
    /** Relative change of the appraisal at full sentiment. */
    sentimentOnAppraisal: number;
  };
  /** By ascending age, the first band from 0. */
  mortality: MortalityBand[];
  /** New money that funds receive from their backers every year. */
  funds: {
    /** Per fund, at neutral sentiment. */
    inflowY: Record<Fund['kind'], Cents>;
    /** Relative change of the inflow at full sentiment. */
    sentimentOnInflow: number;
  };
  /** New companies. */
  founding: {
    /** [min, max] capital the founders aim to put in a new company, all together. */
    seedCapital: [Cents, Cents];
    /** [min, max] savings of a person who appears in order to found. */
    founderCash: [Cents, Cents];
    /** Chance that a founder is someone already in the world. */
    existingFounderProbability: number;
    /** Relative change of the founding rate at full sentiment. */
    sentimentOnFounding: number;
  };
  /**
   * A round is priced at a negotiated valuation: the true one times
   * (1 + roundPriceNoise) ^ u, with u in -1..1 drawn once for the round.
   */
  roundPriceNoise: number;
  /** Swing of the negotiated valuation at full sentiment. */
  roundPriceSentiment: number;
  /** What everybody sees of a company, and how what its business goes for follows it. */
  reputation: {
    /** Relative change of the price per star of the company above the middle of the scale. */
    perQualityStar: number;
    /** The same for its CEO. */
    perCeoStar: number;
    /** [min, max] factor on the price, whatever the stars. */
    band: [number, number];
    /**
     * Yearly revenue from which the accounts begin to count more than the name, which
     * counts for nothing at `ipoMinRevenueY`.
     */
    fadesFromRevenueY: Cents;
    /** Largest relative change in a month, as a logarithm, of what the market makes of a name. */
    monthlyStep: number;
    /** How much of the target newcomers may ask for beyond the whole of it, per unit of factor above 1. */
    crowding: number;
  };
  /** Investors who look each week at what the player has for sale of a company. */
  listingViewersPerWeek: number;
  /** Most they pay for it, relative to their own estimate: such shares are hard to sell again. */
  listingBuyerDiscount: number;
  /** Unasked bids of investors for the player's shares of private companies. */
  bids: {
    /** Bids expected in a year for each private company held, when its public stars are average. */
    perYear: number;
    /** Relative change of that per public star, of company and CEO together, above the middle of the scale. */
    perStar: number;
    /** [min, max] price, relative to what the buyer thinks such shares go for. */
    price: [number, number];
    /** Days for which a bid stands. */
    days: number;
  };
  /** The news of a company whose revenue doubles in a year. */
  growthNews: {
    /** Yearly revenue, once doubled, from which it is worth telling, for a middling company. */
    minRevenueY: Cents;
    /** That is multiplied or divided by up to this, once and for all for each company. */
    sizeSpread: number;
  };
  long: LongParams;
  /** Share of a yearly profit that a mature company proposes to pay as dividend. */
  dividendPayout: number;
  /** Months of its costs that a dividend must leave in the company. */
  dividendReserveMonths: number;
  /** Acquisitions and the stock market. */
  mna: {
    /** Monthly chance of receiving an offer at neutral sentiment, by stage of the target. */
    offerProbabilityM: Record<Exclude<Stage, 'idea'>, number>;
    /** The chance is multiplied by this while the company seeks a sale. */
    seekingSaleMultiplier: number;
    /** Cash an acquirer needs, as a multiple of the price plus the target's negative balance. */
    cashCoverage: number;
    /** Quarterly chance that a company meeting every requirement proposes to be listed. */
    ipoQuarterlyProbability: number;
    /** Standard deviation of the daily change of listed prices. */
    priceDailyVol: number;
  };
  worldgen: WorldgenParams;
}

/** What keeps a world within bounds for centuries (see longRun.ts). Years are counted from the start of the game. */
export interface LongParams {
  /** In a game begun before these rules, the day they begin to come in: years are counted from then. Null in one born with them. */
  fromDay: number | null;
  /** [from, to] years over which all of it comes in, from nothing to the whole; the fading of the markets apart. */
  ramp: [number, number];
  /** [from, to] years over which the long-run growth of the markets goes to nothing. */
  marketsFade: [number, number];
  /** How the companies of a sector share the room there is. */
  room: {
    /** Part of the market they sell for, all together, beyond which each grows less and below which those grown up grow more. */
    from: number;
    /** By how much a month, for each unit of difference. */
    push: number;
    /** At most this much a month, either way. */
    max: number;
    /** Part of the market below which a sector is nearly empty. */
    thinBelow: number;
    /** Added to the monthly growth of everybody who sells there, once nothing is sold. */
    thinPush: number;
    /** How many times the usual births more, then. */
    thinBirths: number;
    /** Whoever sells more than this part of all that its sector sells holds it up: its shareholders do not close it for a loss. Absent in a game begun before: they do. */
    holdsUpFrom?: number;
    /** Months of what the room adds or takes that are already in the price of a company. */
    foreseen: number;
  };
  /** Part of what an established product has above the average that it loses each month. */
  ageingM: number;
  /** How those long at the top are overtaken. */
  overtaken: {
    /** Not before a company is this old. */
    afterYears: number;
    /** Chance a year. */
    hazardY: number;
    /** More of it for each unit of the market the company holds... */
    perShare: number;
    /** ...up to this. */
    hazardMax: number;
    /** [min, max] months between the first signs and the fall. */
    warningMonths: [number, number];
    /** [min, max] part of the product that is left. */
    keep: [number, number];
    /** [min, max] months for which customers then leave. */
    months: [number, number];
    /** Part of them that leaves each month. */
    lossM: number;
    /** Part of that loss which the price discounts as soon as the signs are there. */
    foreseen: number;
    /** What a company may do between the signs and the fall: something, or all it can. */
    answer: {
      /** All its costs grow by this part, with the smaller effort and with the greater... */
      costs: [number, number];
      /** ...and this much is added each month to how well it has answered, with an average head of product. */
      perMonth: [number, number];
      /** The effort of who is run by the game... */
      gameEffort: 0 | 1 | 2;
      /** ...with at least this many months of cash. */
      gameRunwayMonths: number;
    };
  };
  /** What makes idle money go round. */
  money: {
    /** Months of its costs in cash beyond which an established company has more than it can use. */
    cashMonths: number;
    /** Part of what is beyond that it proposes to pay out each year, on top of the usual dividend. */
    cashPart: number;
    /** Cash of a person beyond which they spend, or leave in taxes... */
    spendFrom: Cents;
    /** ...this part of it a year; never the player. */
    spendY: number;
    /** Years of new money that a fund may hold; of what is beyond... */
    fundYears: number;
    /** ...it gives this part back a year. */
    fundReturnY: number;
  };
}

/** [age, value] by ascending age: straight lines in between, and the end values beyond. */
export type ByAge = [age: number, value: number][];

/** The five abilities of people: where they start from, how they grow and how they fade (see abilities.ts, success.ts). */
export interface AbilityParams {
  /** Off in a game begun before abilities were five: everybody keeps the one value they had, for ever. */
  grows: boolean;
  /** The ability that neither helps nor holds back a company: that of the average adult. */
  centre: number;
  /** The potential people are born with, 0..1: a sum of the parts below, kept within `range`. */
  birth: {
    mean: number;
    /** Spread of the part that a whole family has in common. */
    sdFamily: number;
    /** Spread of the part of each ability of each person. */
    sdEach: number;
    range: [number, number];
    /** How many people reach each level of schooling, as parts of 1. */
    levels: Record<SchoolLevel, number>;
    /** How much a gifted family counts for the level, beside a draw of the person's own that counts 1. */
    familyOnLevel: number;
    /** What schooling adds to every ability... */
    general: Record<SchoolLevel, number>;
    /** ...and more to the one they studied for. */
    field: Record<SchoolLevel, number>;
    /** What it adds to the ability they are inclined to. */
    inclination: number;
    /** Chance that they studied what they are inclined to. */
    sameAsField: number;
  };
  /** The part of their potential that people without a career have reached at each age. */
  byAge: ByAge;
  /** The part of what is still missing that schooling gives at once, until the ages in `schoolAheadUntil`: all of it, then nothing. */
  schoolAhead: Record<SchoolLevel, number>;
  schoolAheadUntil: [number, number];
  /** The same, more, in what they studied. */
  fieldAhead: number;
  /** Who the player is, until they can choose: their schooling, and what they have more than others in every ability. */
  player: Schooling & { talent: number };
  /** Without a post: the part of the distance closed in a year by people run by the game, until each age, once they have had one... */
  elsewhereY: ByAge;
  /** ...and by the player. */
  playerYoungY: ByAge;
  /** The part of the distance closed by a year in a post. */
  experienceY: {
    ceo: number;
    /** In each area left empty, which the CEO covers. */
    ceoVacantArea: number;
    /** In the area of an executive, and in leading. */
    cLevel: number;
    cLevelLead: number;
    chair: number;
    director: number;
    /** Times as much in a young company or one in trouble. */
    hard: number;
  };
  /** From this age the distance left narrows by this part of itself a year. */
  narrowFromAge: number;
  narrowY: number;
  /** From this one what they can do falls by this part of itself a year. */
  fallFromAge: number;
  fallY: number;
  /** What counts as a success, and what it is worth. */
  success: {
    /** Potential gained at most by one, how many in a life, and the years between two. */
    raise: number;
    most: number;
    restYears: number;
    /** The part of the distance closed by a success, and by a failure. */
    learn: number;
    failureLearn: number;
    /** Of who leads a company: sales so many times those of two years before, no less than this, after these months in the post. */
    growthTimes: number;
    minRevenueY: Cents;
    minTenureMonths: number;
    /** Of an investor: so many times the cost, after these days, for no less than this and than this part of their wealth. */
    gainTimes: number;
    minHeldDays: number;
    minGain: Cents;
    minGainOfWorth: number;
  };
}

/**
 * What a company must have, or be, for a setback to fit it: somebody in the post of its area; a profit;
 * little cash, or much; a shareholder who is not a founder; not to be listed; a sector in boom, or in
 * crisis; at least two executives.
 */
export type SetbackNeed = 'exec' | 'profit' | 'shortCash' | 'richCash' | 'outsider' | 'private' | 'boom' | 'crisis' | 'exec2';
/** In the order above. */
export const SETBACK_NEEDS: readonly SetbackNeed[] = [
  'exec', 'profit', 'shortCash', 'richCash', 'outsider', 'private', 'boom', 'crisis', 'exec2',
];

/** What an option does to the company. The bounds of each figure are in the schema below. */
export type SetbackEffect =
  /** Added to the monthly growth of sales, for so many months. */
  | { k: 'growth'; monthly: number; months: number }
  /** All costs times this, for so many months. */
  | { k: 'costs'; factor: number; months: number }
  /** Cash gained or spent at once, in months of costs. */
  | { k: 'cash'; monthsOfCosts: number }
  | { k: 'quality'; delta: number }
  /** Of whoever decides. */
  | { k: 'fame'; delta: number }
  /** The executive of the area goes, or their pay is multiplied. */
  | { k: 'execLeaves' }
  | { k: 'execPay'; factor: number }
  /** The shareholders are asked to look for a buyer. */
  | { k: 'seekSale' };

export interface SetbackOption {
  /** Open only to a player with this trait; for everybody without it. */
  trait?: TraitId;
  /** The chance that it ends well for somebody average, 0..1. Hidden. */
  base: number;
  /** What it does in any case, and what else it does if it ends well, or badly. */
  always: SetbackEffect[];
  good: SetbackEffect[];
  bad: SetbackEffect[];
}

/** Something that happens to companies and asks for a choice (see setbacks.ts); its words are not here. */
export interface SetbackDef {
  id: string;
  /** Whose matter it is, and which ability counts. */
  area: Ability;
  stages: Stage[];
  needs: SetbackNeed[];
  /** How often it comes, relative to the others that fit. */
  weight: number;
  /**
   * Those for everybody, then those only for who has a certain trait: at most one for each trait, from the one that says most of who takes it,
   * for a player with more of these traits is shown the first alone.
   */
  options: SetbackOption[];
  /** Which option is taken for who does not answer, from 0. */
  prudent: number;
}

/**
 * The words of the setbacks, by id: apart from the world, which is saved without them. `{azienda}` and
 * `{dirigente}` stand for the company and for the executive it is about.
 */
export type SetbackTexts = Record<string, {
  title: string;
  situation: string;
  /** In the order of `SetbackDef.options`: the choice, and how it ends, well or badly. */
  options: { label: string; good: string; bad: string }[];
}>;

/** Who works in a company and who sits on its board (see roles.ts, team.ts, board.ts). */
export interface TeamParams {
  /** Points of attention a post takes from whoever holds it. */
  attention: Record<RoleKind, number>;
  /** More points for the CEO, for each first-level post left empty. */
  attentionPerVacantPost: number;
  /** Beyond these points the operative posts of a person are worth less, in proportion. */
  attentionLimit: number;
  /** An empty post is covered at this part of the CEO's skill. */
  vacantEffect: number;
  /** How many first-level posts a company of the world wants filled. */
  postsByStage: Record<Stage, number>;
  /** The order in which it fills them. */
  fillOrder: ExecArea[];
  /** Months of cash it needs before it hires. */
  hireMinRunwayMonths: number;
  /** People of the pool it looks at for a post. */
  candidatesPerSearch: number;
  /** How attractive a company is to a candidate, who accepts only one attractive enough for their fame. */
  appeal: { byStage: Record<Stage, number>; perRunwayYear: number; perFame: number; slack: number };
  /** Monthly pay of an executive of three public stars. */
  execSalaryM: Record<Stage, Cents>;
  /** The same for the CEO. */
  ceoPayM: Record<Stage, Cents>;
  /** More pay, as a fraction, per public star above three. */
  salaryPerStar: number;
  /** Part of a salary spent at once. */
  livingShare: number;
  /** Chance that an executive hired by a private company gets shares. */
  grantProbability: number;
  /** [min, max] part of the company, after the issue, that they get. */
  grantPart: [number, number];
  /** The most of a company, after the issues, that its executives may be given in any twelve months. */
  grantYearlyCap: number;
  /** An executive who seems worse than this many stars is dismissed... */
  fireBelowStars: number;
  /** ...once in the post for this many months. */
  fireAfterMonths: number;
  /** With fewer months of cash a company lets executives go. */
  layoffRunwayMonths: number;
  /** Chance a year that an executive leaves. */
  quitYearly: number;
  /** Part of those who leave that another company takes. */
  poachShare: number;
  /** Chance a year that a CEO leaves. */
  ceoQuitYearly: number;
  /** Age at which people leave their operative posts. */
  retireAge: number;
  /**
   * In a game begun before that age existed, the day it was opened with it: whoever is
   * past the age leaves within the twelve months that follow, each in a month of their
   * own, and not all together on the first 1 January. Null in a game born with the rule.
   * The same day tells for how long nobody run by the game asks for a CEO to go, for a
   * sale or for a closure in such a game (meetings.ts).
   */
  retireSpreadFromDay: number | null;
  /** Size of the pool of people open to a post, per live company. */
  talentPerCompany: number;
  /** Chance that a post wanted when a world is created is filled. */
  worldgenFilled: number;
  effects: {
    /** Monthly growth per point of commercial skill. */
    commercialGrowth: number;
    /**
     * Sales a young company makes more in a year for being led by somebody of 1, 2, 3, 4
     * and 5 stars of fame, against one led by somebody of one star; in between, in between.
     * Only the differences count: what a leader of average fame brings (`fame.centre`) is
     * part of the growth of every company already.
     */
    fameSalesY: [number, number, number, number, number];
    /** Part of costs saved per point of operations skill. */
    operationsCosts: number;
    /** Part of overhead saved per point of finance skill. */
    financeOverhead: number;
    /** Part of the valuation negotiated in a round per point of finance skill. */
    financeRoundPrice: number;
    /** Quality gained a month per point of product skill. */
    productDriftM: number;
    /**
     * Part of what the work on the product has added, or lost, that fades each month: a
     * product falls behind unless somebody keeps at it. So that work comes to at most
     * `productDriftM / productFadeM` per point of skill, reached over the years. 0: it never fades.
     */
    productFadeM: number;
    /** Added to an investor's conviction per point of lead fame. */
    fameConviction: number;
    /** Weight of the Chair in lead fame; the rest is the CEO. */
    chairFameWeight: number;
  };
  /** What each course adds to monthly growth, and multiplies costs and the noise of growth by. */
  course: Record<Course, { growthM: number; costs: number; noise: number }>;
  /** The course a company of the world takes at each stage. */
  courseByStage: Record<Stage, Course>;
  /** With fewer months of cash it steers for profit. */
  courseCashMonths: number;
  /**
   * Quarters a company keeps a course before it may take another: counting the one in
   * which it took it, so 2 means at most one change every two quarters.
   */
  courseCooldownQuarters: number;
  board: {
    sizeByStage: Record<Stage, number>;
    /** Seats by right may enlarge a board up to this size. */
    maxSize: number;
    /**
     * Boards somebody run by the game may sit on, chairs included, before they are no longer
     * sent to another as a delegate or an independent. Attention alone would allow twenty.
     * It does not bind a holder who sits in their own right, nor the player.
     */
    maxSeats: number;
    /** The part of a company that gives the right to one seat. */
    stakePerSeat: number;
    /** Part of the shares issued by a round that whoever leads it must take to win its seat. */
    seatRoundMinPart: number;
    /**
     * Whether the funds run by the game ask for the seat of a round whenever they commit to
     * it (angels never do). Off: only the player asks, and a world without a player has no
     * seat won in a round.
     */
    fundsAskSeat: boolean;
    /** The part of the company a fund must come out of the round with, if it took all it asks for, to ask for the seat. */
    fundSeatMinStake: number;
    /** The least fame of an independent director. */
    independentMinFame: number;
    /** A CEO who seems worse than this many stars should go, if the company is in trouble too. */
    poorCeoStars: number;
    /** By how many stars a candidate must seem better than a CEO who is not poor, to be voted in their place. */
    betterCeoStars: number;
    /**
     * Days after the shareholders or the board have said no to something before the same thing
     * may be asked again in that company, by anybody; and before whoever asked a board for a
     * course it refused may ask it for another. Under a year: votes are remembered that long.
     */
    askCooldownDays: number;
    /** After this many years in a company a fund wants its money back, and asks to look for a buyer. */
    fundExitYears: number;
  };
}

/** How fame is born and moves (see fame.ts); every change is in points of 0..1. */
export interface FameParams {
  /** [min, max] of somebody new to the world. */
  initial: [number, number];
  /** Where it drifts back to... */
  centre: number;
  /** ...by this part of the distance, a year. */
  driftY: number;
  /** More for the CEO of a company created with a past, by its stage... */
  worldgenByStage: Record<Stage, number>;
  /** ...and if it is listed. */
  worldgenListed: number;
  /** What the CEO gains or loses when it happens. */
  events: {
    ipo: number; soldWell: number; bankrupt: number; liquidated: number;
    dismissedCeo: number; dismissedExec: number; resignedInCrisis: number;
    /** Leaving a post by one's own choice too soon (`JobParams.earlyLeaveDays`). */
    leftEarly: number;
  };
  /** What a year brings: at the head of a healthy company, of one that doubled, among the richest. */
  yearly: { healthyCeo: number; doubled: number; richList: number };
  /** Above this fame each gain adds less and less, down to `gainAtTop` of it at five stars; losses never shrink. */
  gainsShrinkAbove: number;
  /** The part of a gain that still counts at the very top; 1: gains never shrink. */
  gainAtTop: number;
  /** The richest who gain fame each year: this many for each live company, one person at least. */
  richListPerCompany: number;
  /** Part of what an event changes for the CEO that goes to the Chair... */
  chairShare: number;
  /** ...and to each executive. */
  execShare: number;
}

/** How the player comes by a post, and what whoever sits on a board is paid (see jobs.ts). */
export interface JobParams {
  /** Offers a year to somebody of one star of fame, and how many more for each star above. */
  offersPerYear: number;
  perFameStar: number;
  /** Companies that may think of the player in a month. */
  companiesAMonth: number;
  /**
   * How readily a sound company whose head goes thinks of them: the chance is this, times their offers a year, over the
   * companies there are. Few of the heads that go leave a sound company, so this is far more than the offers it brings.
   */
  leadsOffered: number;
  /** Offers open at the same time. */
  maxOpen: number;
  /** For how many days an offer stands. */
  offerDays: number;
  /** [min, max] days in which a company answers an application. */
  answerDays: [number, number];
  /** What the Chair and an independent director earn, as a part of the pay of the CEO; the same for everybody. */
  fee: { chair: number; independent: number };
  /** The stages in which a company pays them. */
  feeStages: Stage[];
  /** Seats, chairs included, for which one person is paid; the others bring nothing. */
  paidSeats: number;
  /** [min, max] of what a CEO may ask to be paid, as a multiple of the usual pay. */
  payBand: [number, number];
  /** Leaving a post by one's own choice within so many days costs fame. */
  earlyLeaveDays: number;
  /** [min, max] of the price per share a CEO may ask for, as a multiple of what they think a share is worth. */
  roundPrice: [number, number];
}

/** How often something happens that asks for a choice, and how it ends (see setbacks.ts). */
export interface SetbackParams {
  /** A year, in each company where the player has an operative post, and in each of the others. */
  perYear: number;
  worldPerYear: number;
  /** How much the chance moves between nobody and the best, for the ability of who decides and for how well the area is led. */
  byAbility: number;
  byArea: number;
  /** [min, max] of the chance. */
  range: [number, number];
  /** Chances from which a choice is open, and likely; below it is risky. */
  words: [number, number];
  /** Days to answer. */
  days: number;
  /** What a company loses, added to the monthly growth of its sales, when whoever should have chosen let the days go by. */
  silence: { growthM: number; months: number };
}

/** From how far people come to whoever looks for them by name, and what they ask to leave a post (see sought.ts). Reach is in points of 0..1, as `team.appeal`. */
export interface SearchParams {
  reach: {
    /** What the best opinion of the player adds, and being their friend; and each star of fame that the player has more than they, up to so many. */
    opinion: number; friend: number; fame: number; fameStarsMost: number;
    /** The most that a month adds for no reason, to each person and each post. */
    mood: number;
    /** How much worse a company an executive goes to if it is to lead it, and how much better it has to be for who leads one to be an executive there. */
    stepUp: number; stepDown: number;
    /**
     * What a player who is a star adds by themself, beyond those stars and up to so much at five: slowly at first (`curve`, a power). To whoever has a good place, also for a company still to
     * be founded, but never to who is too good to come: with it come great names, and not the best there are.
     */
    star: { from: number; most: number; curve: number };
  };
  /** How much more than they are paid they ask, as a part of it: who thinks the best of the player, and a stranger. */
  over: [number, number];
  /** What more they ask who think badly of the player, for the worst opinion, as a part of what they are paid; and the opinion, -1..0, from which they do not come at all. */
  dislike: { over: number; never: number };
  /** For how many years who has founded a company does not leave it, however little of it is theirs; and what more they ask who leave one of which they have shares, for all of it, as a part of their pay. */
  theirs: { founderYears: number; over: number };
  /**
   * How much a company of each stage is one that has all still to be made, 0..1, as one to be founded is whole. As much as it is, a great name brings people to it from less far
   * (`fameForYoung`: the part of what fame adds that counts where it is wholly so), for only friends come from far to an idea; and who is to lead it asks for a part of it (`shares`).
   */
  young: Record<Stage, number>;
  fameForYoung: number;
  /**
   * What somebody sought by name to lead a new company asks of it beside what the month's few do, in thousandths: at least, and for a whole point of reach that they come from beyond them; up to so
   * much in all. `friendly`: the part of that which who thinks the best of the player does without.
   */
  shares: { least: number; perReach: number; most: number; friendly: number; /** For how many years an executive who came from a better company still asks what they would from there. */ cameYears: number };
}

/** What it takes to found a company, and what its founder may not do yet (see founding.ts). */
export interface FounderParams {
  /** The least a founder puts in: `base` × (1 + `perIntensity` × the capital intensity of the sector), to the nearest `roundTo`. */
  minCapital: { base: Cents; perIntensity: number; roundTo: Cents };
  /** The part of what they put in that founding costs: it is lost, and the company gets the rest. */
  cost: number;
  /** What an idea spends while its founder leads it and nobody else has put money in it, of what it usually would: see `leanPart`. */
  leanCosts: number;
  /** The shares a founded company is born with: few, so that one of an idea is worth more than some cents. */
  shares: number;
  /** How good the idea is, 0..1. */
  quality: {
    mean: number;
    /** For each point of what the founder can do, leading and with a product, above the centre of abilities. */
    byAbility: number;
    /** For each year of posts in companies of the sector, and the most years that count. */
    perSectorYear: number;
    sectorYearsMost: number;
    /** The most that luck adds or takes; it is one for all that is founded within so many calendar years. */
    luck: number;
    luckYears: number;
    /** Less for each company they have founded that is still an idea or a seed. */
    perYoung: number;
    range: [number, number];
  };
  /** [min, max] of what somebody asks to lead it: monthly pay, and thousandths of the company. */
  leaders: { payM: [Cents, Cents]; sharesPermille: [number, number] };
  /** The most that may be kept for executives, in thousandths of the company. */
  poolMostPermille: number;
  /** A founder does not sell while the company is at one of these stages, for so many months at most; 0: they may at once. */
  lock: { stages: Stage[]; monthsMost: number };
  /** What others make of the company while it is an idea or a seed (see ideaWorth.ts). Stars go from 1 to 5; 3 is the middle. */
  idea: {
    /** The most by which others take the idea for better or worse than it is, in stars. */
    opinionError: number;
    /** Stars more for each star the founder is seen to be abler than the middle, for a whole point of fame, and of the mood of the sector. */
    byAbility: number;
    byFame: number;
    byMood: number;
    /** Stars less for each company they founded in the `leftYears` years before that has not grown: still young, sold or not, or no more. */
    perLeft: number;
    leftYears: number;
    /** What each euro spent is worth to them, at 1, 2, 3, 4 and 5 stars. */
    worth: FiveStars;
    /** Above cost only so much of what has been spent counts, in all that the founder has not made grow together: beyond it a euro is worth a euro. */
    premiumOn: Cents;
    /** How many ask for shares in a year, at 1, 2, 3, 4 and 5 stars; of all the player has founded together. */
    askersPerYear: FiveStars;
    /** As many as they are when it is about to be valued as any other. */
    askersGrown: number;
    /** The most that each of them puts in while it is only an idea. */
    askerMost: Cents;
    /** Buyers want the founder to stay in: from all that they have not made grow, they give back what the founder put in and a gain, counted once: up to so many times what was put in one. At least 1. */
    takeMost: number;
    /** [min, max] of the part by which each stays below what the company is worth. */
    offerBelow: [number, number];
    /** How late its sales make it be valued as any other company: the higher, the later. Above 1. */
    fadeCurve: number;
    /** New capital: how likely investors are to be found in half a year, for how many months of costs, at 1 to 5 stars; the largest part of the company it may take; and for how many months its money must last less, or nobody is asked. */
    rounds: { chance: FiveStars; months: FiveStars; partMost: number; askBelowMonths: number };
  };
}

/** A figure for each number of stars, 1 to 5. */
export type FiveStars = [number, number, number, number, number];

export interface Params {
  initialCompanies: number;
  initialPersons: number;
  initialInvestors: number;
  warmupMonths: number;
  founderShares: number;
  roundRunwayTriggerMonths: number;
  roundTargetMonths: number;
  roundOpenDays: number;
  roundMinFill: number;
  minTicketFloor: Cents;
  motionDays: number;
  agendaThreshold: number;
  distressGraceMonths: number;
  /** [min, max] fraction over true valuation. */
  acquisitionPremium: [number, number];
  ipoMinRevenueY: Cents;
  /** [min, max] fraction of new shares sold to the public. */
  ipoFloat: [number, number];
  listedDailyVolumeCap: number;
  taxRate: number;
  fundDistributionRate: number;
  /** Monthly living cost, one per lifestyle level. */
  lifestyles: [Cents, Cents, Cents];
  /**
   * Months of living costs beyond the salary that a forced sale raises on top of
   * what the player lacks, so that they are not in the red again the month after.
   */
  forcedSaleBufferMonths: number;
  starts: { modest: Start; medium: Start; large: Start };
  knowledge: {
    outsiderFinancialError: number;
    outsiderStarsHalfWidth: number;
    holderStarsHalfWidth: number;
    /** Smallest part of a company that lets a shareholder see its stars better than an outsider. */
    holderStarsMinStake: number;
    /** Who sees from within a company where they hold a post: only the player in games begun before anybody did. */
    postsSeeWithin: 'all' | 'player';
    /** Half the width of a range of stars for who holds a post there. */
    postStarsHalfWidth: number;
    /** How much wider, on each side, a range of potential is than that of the ability. */
    potentialExtraHalfWidth: number;
    /**
     * How the revenue of the last 12 months compares with that of the 12 before,
     * told as a class and never as a figure. Growth is a fraction: 1 is twice as much.
     */
    trend: {
      /** Growth from which it is a boom. */
      boom: number;
      /** Growth from which the company is growing. */
      growing: number;
      /** Growth, below zero, down from which it is shrinking. */
      shrinking: number;
      /**
       * How far off an outsider's impression of a private company may be: the ratio
       * of the two years is seen up to this much larger or smaller, as a fraction of it.
       */
      outsiderError: number;
    };
  };
  model: ModelParams;
  team: TeamParams;
  fame: FameParams;
  abilities: AbilityParams;
  jobs: JobParams;
  setbacks: SetbackParams;
  founder: FounderParams;
  traits: TraitParams;
  creation: CreationParams;
  study: StudyParams;
  bonds: BondParams;
  lifeEvents: LifeParams;
  // Of families: see familyPack.ts.
  dynasty: FamilyLifeParams['dynasty'];
  marriage: FamilyLifeParams['marriage'];
  children: FamilyLifeParams['children'];
  upbringing: FamilyLifeParams['upbringing'];
  placing: FamilyLifeParams['placing'];
  health: FamilyLifeParams['health'];
  holding: HoldingParams;
  estate: EstateParams;
  houses: HouseParams;
  publicLife: PublicParams;
  /** Absent in games begun before there was a search: see `searchRules`. */
  search?: SearchParams;
  /** Absent in games begun before there was any bargaining: see `bargainRules`. */
  bargain?: BargainParams;
}

export interface DataPack {
  id: string;
  country: string;
  currency: string;
  sectors: Sector[];
  names: {
    male: string[];
    female: string[];
    last: string[];
    companyPrefix: string[];
    companySuffix: string[];
    /** What follows the name of a fund, by kind. */
    fund: Record<Fund['kind'], string[]>;
  };
  params: Params;
  /** What may happen in a company and ask for a choice; none: nothing ever does. */
  setbacks: SetbackDef[];
  /** The traits a character may have: what the save of a world means by the ids in it. */
  traits: TraitDef[];
  /** What may happen in the life of the player and ask for a choice (see lifeCatalogue.ts); its words are apart. */
  lifeEvents: LifeCardDef[];
}

/**
 * What a company of a sector may do for a living, in words for its page. Each part
 * fits the sentences of the interface: `does` and `did` follow the name of the
 * company («… produce valvole»), in the present and in the imperfect; `clients`
 * is a plural without its article («grossisti e installatori»); `from` says where
 * the money comes from, starting with its preposition («dalla vendita a catalogo»).
 */
export interface BusinessLine {
  does: string;
  did: string;
  clients: string;
  from: string;
  /** Where such a company can have its seat, if not anywhere: ferries need a port, ski lifts a mountain. */
  towns?: string[];
  /** It takes plants, fleets or buildings: a handful of people can only be setting it up. */
  heavy?: boolean;
}

/**
 * The words about companies that come with a data pack. They are not part of
 * `DataPack`, and so of no saved game: they tell of a world without changing it,
 * and a game begun before they were written reads them all the same.
 */
export interface ProfileContent {
  /** Where a company may have its seat. */
  towns: string[];
  /** By sector id. */
  lines: Record<string, BusinessLine[]>;
}

const text = z.string().min(1);
const money = z.int().nonnegative();
const count = z.int().nonnegative();
const positiveCount = z.int().positive();
const fraction = z.number().min(0).max(1);
const range = z
  .tuple([fraction, fraction])
  .refine(([min, max]) => min <= max, { error: 'range minimum is above its maximum' });
// Below 1: selling all of a company as new shares would take infinitely many.
const floatRange = z
  .tuple([fraction, z.number().min(0).lt(1)])
  .refine(([min, max]) => min <= max, { error: 'range minimum is above its maximum' });
const names = z.array(text).min(1);
const moneyRange = z
  .tuple([money, money])
  .refine(([min, max]) => min <= max, { error: 'range minimum is above its maximum' });

const sectorSchema: z.ZodType<Sector> = z.strictObject({
  id: text,
  name: text,
  marketSize: money,
  growth: z.number().min(-1).max(1),
  cyclicality: fraction,
  capitalIntensity: fraction,
  margin: fraction,
  foundingRate: z.number().nonnegative(),
  revenueMultiple: z.number().positive(),
  ebitdaMultiple: z.number().positive(),
});

const startSchema: z.ZodType<Start> = z.strictObject({
  cash: money,
  salary: money,
  lifestyle: z.literal([0, 1, 2]),
});

const byStage = <T extends z.ZodType>(value: T) =>
  z.strictObject({
    idea: value, seed: value, early: value, growth: value, mature: value, decline: value,
  });
const nonNegative = z.number().nonnegative();
/** [from, to] years, the second later: something comes in, or fades, between them. */
const years = z.tuple([z.int().nonnegative(), z.int().nonnegative()]).refine(([from, to]) => from < to, 'the second must come later');
const monthlyRate = z.number().min(-1).max(1);
const stageGate = z.strictObject({ minRevenueY: money, minAgeMonths: count });

const ordered = (value: z.ZodType<number>) =>
  z
    .tuple([value, value])
    .refine(([min, max]) => min <= max, { error: 'range minimum is above its maximum' });
/** Amounts spread by order of magnitude cannot start from 0. */
const positiveMoneyRange = ordered(positiveCount);
const countRange = ordered(count);

const stage = z.enum(['idea', 'seed', 'early', 'growth', 'mature', 'decline']);

const worldgenInvestors = z.strictObject({
  weight: nonNegative,
  cash: positiveMoneyRange,
  ticketMin: positiveMoneyRange,
  ticketMax: positiveMoneyRange,
  stages: z.array(stage).min(1),
  anySectorProbability: fraction,
  sectors: ordered(positiveCount),
});

const worldgenSchema: z.ZodType<WorldgenParams> = z.strictObject({
  stageMix: byStage(nonNegative).refine((mix) => Object.values(mix).some((share) => share > 0), {
    error: 'every share is 0',
  }),
  ageMonths: byStage(countRange),
  revenueY: byStage(countRange),
  cashMonths: byStage(ordered(nonNegative)),
  pastRounds: byStage(countRange),
  roundDilution: floatRange,
  roundInvestors: ordered(positiveCount),
  listedProbability: fraction,
  historyMonths: count.max(120),
  founderAge: countRange,
  personCash: positiveMoneyRange,
  relativeProbability: fraction,
  investors: z.strictObject({
    angel: worldgenInvestors, vc: worldgenInvestors, pe: worldgenInvestors,
    familyHolding: worldgenInvestors,
  }),
});

const share = z.number().nonnegative().optional();
const phaseSchema = z.strictObject({
  heat: z.number().min(-1).max(1),
  months: z.number().min(1),
  next: z
    .strictObject({ boom: share, expansion: share, normal: share, slowdown: share, crisis: share })
    .refine((next) => Object.values(next).some((x) => x > 0), { error: 'nothing can follow' }),
});

const modelSchema: z.ZodType<ModelParams> = z.strictObject({
  baseGrowth: byStage(monthlyRate),
  qualityGrowth: nonNegative,
  ceoGrowth: nonNegative,
  traitWeight: byStage(nonNegative),
  edgeHalvedAtRevenueY: positiveCount.nullable(),
  noiseSd: byStage(nonNegative),
  shareDamping: nonNegative,
  monthlyGrowthBand: z
    .tuple([monthlyRate, monthlyRate])
    .refine(([min, max]) => min <= max, { error: 'range minimum is above its maximum' }),
  firstRevenueM: money,
  stageGates: z.strictObject({
    seed: stageGate, early: stageGate, growth: stageGate, mature: stageGate,
  }),
  declineYoYThreshold: fraction,
  overheadM: byStage(money),
  capitalOverhead: nonNegative,
  employeeCostM: positiveCount,
  payrollShare: fraction,
  staffing: byStage(nonNegative),
  minStaff: byStage(count),
  hireRate: fraction,
  fireRate: fraction,
  valuationFloor: z.strictObject({ idea: money, seed: money, early: money, growth: money }),
  matureFloor: fraction,
  maturingMonths: positiveCount,
  floorsMeet: z.boolean(),
  growthFactor: z
    .strictObject({
      windowMonths: positiveCount, slope: nonNegative, min: nonNegative, max: nonNegative,
    })
    .refine(({ min, max }) => min <= max, { error: 'min is above max' }),
  sentimentOnRevenue: fraction,
  sentimentOnEbitda: fraction,
  macro: z.strictObject({
    sentimentReversion: fraction,
    sentimentSd: nonNegative,
    growthPerSentiment: nonNegative,
    growthReversion: fraction,
    growthSd: nonNegative,
    growthLimit: fraction,
    rateMean: fraction,
    ratePerSentiment: monthlyRate,
    rateReversion: fraction,
    rateSd: nonNegative,
  }),
  market: z.strictObject({ longRunGrowth: monthlyRate, reversion: fraction }),
  cycle: z.strictObject({
    on: z.boolean(),
    phases: z.strictObject({
      boom: phaseSchema, expansion: phaseSchema, normal: phaseSchema, slowdown: phaseSchema, crisis: phaseSchema,
    }),
    leastMonths: count,
    macroTilt: nonNegative,
    heatReversion: fraction,
    moodReversion: fraction,
    growth: byStage(z.tuple([fraction, fraction])),
    boomPerGrowth: nonNegative,
    crisisPerCyclicality: z.number().min(0).max(2),
    edgeInBoom: nonNegative,
    marketSwing: fraction,
    multiple: z.number().min(0).lt(1),
    listedMultiple: z.number().min(0).lt(1),
    appraisal: z.number().min(0).lt(1),
    inflow: fraction,
    founding: fraction,
    crisisOffers: nonNegative,
    crisisPremium: fraction,
    listings: nonNegative,
  }),
  stockMarket: z.strictObject({
    halfLifeDays: z.number().positive(),
    dealingCost: z.number().min(0).lt(1),
    view: z.strictObject({ perStar: nonNegative, reversion: fraction, sd: nonNegative }),
  }),
  investing: z.strictObject({
    margin: nonNegative, roundsPerInvestor: z.number().positive(),
    choosiness: ordered(nonNegative), perStar: nonNegative, sentimentOnAppraisal: fraction,
  }),
  mortality: z
    .array(z.strictObject({ fromAge: count, probability: fraction }))
    .min(1)
    .refine(
      (bands) => bands.every((b, i) => (i === 0 ? b.fromAge === 0 : b.fromAge > bands[i - 1]!.fromAge)),
      { error: 'ages must start at 0 and ascend' },
    ),
  funds: z.strictObject({
    inflowY: z.strictObject({ vc: money, pe: money, familyHolding: money }),
    sentimentOnInflow: fraction,
  }),
  founding: z.strictObject({
    seedCapital: moneyRange,
    founderCash: moneyRange,
    existingFounderProbability: fraction,
    sentimentOnFounding: fraction,
  }),
  roundPriceNoise: nonNegative,
  roundPriceSentiment: fraction,
  reputation: z.strictObject({
    perQualityStar: nonNegative, perCeoStar: nonNegative, band: ordered(z.number().positive()),
    fadesFromRevenueY: positiveCount, monthlyStep: z.number().positive(), crowding: nonNegative,
  }),
  listingViewersPerWeek: count,
  listingBuyerDiscount: fraction,
  bids: z.strictObject({
    perYear: z.number().nonnegative(),
    perStar: z.number().nonnegative(),
    price: range,
    days: positiveCount,
  }),
  growthNews: z.strictObject({ minRevenueY: money, sizeSpread: z.number().min(1) }),
  long: z.strictObject({
    fromDay: z.int().nullable(),
    ramp: years,
    marketsFade: years,
    room: z.strictObject({
      from: nonNegative, push: nonNegative, max: fraction, thinBelow: fraction, thinPush: fraction, thinBirths: nonNegative,
      foreseen: nonNegative, holdsUpFrom: fraction.optional(),
    }),
    ageingM: fraction,
    overtaken: z.strictObject({
      afterYears: nonNegative, hazardY: fraction, perShare: nonNegative, hazardMax: fraction,
      warningMonths: countRange, keep: range, months: countRange,
      lossM: z.number().min(0).max(0.5), foreseen: fraction,
      answer: z.strictObject({
        costs: range.refine(([, most]) => most <= 0.5, { error: 'costs may not grow by more than half' }), perMonth: range, gameEffort: z.union([z.literal(0), z.literal(1), z.literal(2)]), gameRunwayMonths: nonNegative,
      }),
    }),
    money: z.strictObject({
      cashMonths: nonNegative, cashPart: fraction, spendFrom: money, spendY: fraction, fundYears: nonNegative, fundReturnY: fraction,
    }),
  }),
  dividendPayout: fraction,
  dividendReserveMonths: z.number().nonnegative(),
  mna: z.strictObject({
    offerProbabilityM: z.strictObject({
      seed: fraction, early: fraction, growth: fraction, mature: fraction, decline: fraction,
    }),
    seekingSaleMultiplier: nonNegative,
    cashCoverage: z.number().min(1),
    ipoQuarterlyProbability: fraction,
    priceDailyVol: nonNegative,
  }),
  worldgen: worldgenSchema,
});

const stars = z.number().min(0).max(5);
const change = z.number().min(-1).max(1);
const execArea = z.literal(['finance', 'operations', 'commercial', 'product']);
const course = z.literal(['growth', 'balance', 'profit']);
/** Every stage has a board of at least three, the smallest the game knows. */
const boardSize = z.int().min(3);

const teamSchema: z.ZodType<TeamParams> = z.strictObject({
  attention: z.strictObject({ shareholder: count, director: count, chair: count, cLevel: count, ceo: count }),
  attentionPerVacantPost: count,
  attentionLimit: positiveCount,
  vacantEffect: fraction,
  postsByStage: byStage(z.int().min(0).max(4)),
  fillOrder: z
    .array(execArea)
    .length(4)
    .refine((areas) => new Set(areas).size === areas.length, { error: 'an area is repeated' }),
  hireMinRunwayMonths: nonNegative,
  candidatesPerSearch: positiveCount,
  appeal: z.strictObject({
    byStage: byStage(nonNegative), perRunwayYear: nonNegative, perFame: nonNegative, slack: nonNegative,
  }),
  execSalaryM: byStage(money),
  ceoPayM: byStage(money),
  salaryPerStar: nonNegative,
  livingShare: fraction,
  grantProbability: fraction,
  grantPart: z
    .tuple([fraction, z.number().min(0).lt(1)])
    .refine(([min, max]) => min <= max, { error: 'range minimum is above its maximum' }),
  grantYearlyCap: fraction,
  fireBelowStars: stars,
  fireAfterMonths: count,
  layoffRunwayMonths: nonNegative,
  quitYearly: fraction,
  poachShare: fraction,
  ceoQuitYearly: fraction,
  retireAge: positiveCount,
  retireSpreadFromDay: z.number().int().nullable(),
  talentPerCompany: nonNegative,
  worldgenFilled: fraction,
  effects: z.strictObject({
    commercialGrowth: nonNegative,
    fameSalesY: z.tuple([nonNegative, nonNegative, nonNegative, nonNegative, nonNegative]),
    operationsCosts: fraction,
    financeOverhead: fraction,
    financeRoundPrice: fraction,
    productDriftM: nonNegative,
    productFadeM: fraction,
    fameConviction: nonNegative,
    chairFameWeight: fraction,
  }),
  course: z.strictObject({
    growth: z.strictObject({ growthM: monthlyRate, costs: z.number().positive(), noise: nonNegative }),
    balance: z.strictObject({ growthM: monthlyRate, costs: z.number().positive(), noise: nonNegative }),
    profit: z.strictObject({ growthM: monthlyRate, costs: z.number().positive(), noise: nonNegative }),
  }),
  courseByStage: byStage(course),
  courseCashMonths: nonNegative,
  courseCooldownQuarters: z.int().min(0),
  board: z
    .strictObject({
      sizeByStage: byStage(boardSize),
      maxSize: boardSize,
      maxSeats: positiveCount,
      stakePerSeat: z.number().positive().max(1),
      seatRoundMinPart: fraction,
      fundsAskSeat: z.boolean(),
      fundSeatMinStake: fraction,
      independentMinFame: fraction,
      poorCeoStars: stars,
    betterCeoStars: stars,
      askCooldownDays: z.int().min(0).max(360),
      fundExitYears: z.number().positive(),
    })
    .refine(({ sizeByStage, maxSize }) => Object.values(sizeByStage).every((size) => size <= maxSize), {
      error: 'a stage has a board above the largest',
    }),
});

const fameSchema: z.ZodType<FameParams> = z.strictObject({
  initial: range,
  centre: fraction,
  driftY: fraction,
  worldgenByStage: byStage(fraction),
  worldgenListed: fraction,
  events: z.strictObject({
    ipo: change, soldWell: change, bankrupt: change, liquidated: change,
    dismissedCeo: change, dismissedExec: change, resignedInCrisis: change, leftEarly: change,
  }),
  yearly: z.strictObject({ healthyCeo: change, doubled: change, richList: change }),
  gainsShrinkAbove: z.number().min(0).lt(1),
  gainAtTop: z.number().positive().max(1),
  richListPerCompany: z.number().positive(),
  chairShare: fraction,
  execShare: fraction,
});

const ability = z.enum(ABILITIES);
const byLevel = <T extends z.ZodType>(of: T) => z.strictObject({ basic: of, diploma: of, degree: of, top: of });
const byAge = z
  .array(z.tuple([count, fraction]))
  .min(1)
  .refine((points) => points.every(([age], i) => i === 0 || age > points[i - 1]![0]), { error: 'ages are not ascending' });

const abilitySchema: z.ZodType<AbilityParams> = z.strictObject({
  grows: z.boolean(),
  centre: fraction,
  birth: z.strictObject({
    mean: fraction,
    sdFamily: fraction,
    sdEach: fraction,
    range,
    levels: byLevel(fraction).refine(
      ({ basic, diploma, degree, top }) => Math.abs(basic + diploma + degree + top - 1) < 1e-9, { error: 'the levels do not add up to 1' },
    ),
    familyOnLevel: nonNegative,
    general: byLevel(change),
    field: byLevel(change),
    inclination: fraction,
    sameAsField: fraction,
  }),
  byAge,
  schoolAhead: byLevel(fraction),
  schoolAheadUntil: z.tuple([count, count]).refine(([full, none]) => full < none, { error: 'range minimum is not below its maximum' }),
  fieldAhead: fraction,
  player: z.strictObject({ level: z.enum(SCHOOL_LEVELS), field: ability, talent: fraction }),
  elsewhereY: byAge,
  playerYoungY: byAge,
  experienceY: z.strictObject({
    ceo: fraction, ceoVacantArea: fraction, cLevel: fraction, cLevelLead: fraction, chair: fraction, director: fraction,
    hard: z.number().min(1),
  }),
  narrowFromAge: count,
  narrowY: fraction,
  fallFromAge: count,
  fallY: fraction,
  success: z.strictObject({
    raise: fraction, most: count, restYears: nonNegative, learn: fraction, failureLearn: fraction,
    growthTimes: z.number().min(1), minRevenueY: money, minTenureMonths: count,
    gainTimes: z.number().min(1), minHeldDays: count, minGain: money, minGainOfWorth: fraction,
  }),
});

/** Around 1, which is allowed: what a figure may be, as a multiple of the usual one. */
const around1 = z.tuple([z.number().positive().max(1), z.number().min(1)]);

const jobSchema: z.ZodType<JobParams> = z.strictObject({
  offersPerYear: nonNegative,
  perFameStar: nonNegative,
  companiesAMonth: count,
  leadsOffered: nonNegative,
  maxOpen: count,
  offerDays: positiveCount,
  answerDays: countRange,
  fee: z.strictObject({ chair: fraction, independent: fraction }),
  feeStages: z.array(stage),
  paidSeats: count,
  payBand: around1,
  earlyLeaveDays: count,
  roundPrice: around1,
});

/** No more than a quarter: what waits any longer nobody remembers. */
const MOST_DAYS_TO_ANSWER = 90;

const setbackParamsSchema: z.ZodType<SetbackParams> = z.strictObject({
  // More than one a month there cannot be.
  perYear: z.number().min(0).max(12),
  worldPerYear: z.number().min(0).max(12),
  byAbility: fraction,
  byArea: fraction,
  range,
  words: range,
  days: z.int().min(1).max(MOST_DAYS_TO_ANSWER),
  silence: z.strictObject({ growthM: z.number().min(-0.03).max(0), months: z.int().min(1).max(12) }),
});

/** The bounds within which nothing that happens can shake a company, or make it. */
const upToAYear = z.int().min(1).max(12);
/** For the checks of a save too: what is left behind in a company is the same figure. */
export const EFFECT_BOUNDS = { growthM: [-0.03, 0.03], costs: [0.95, 1.1], months: 12 } as const;
const setbackEffect: z.ZodType<SetbackEffect> = z.discriminatedUnion('k', [
  z.strictObject({ k: z.literal('growth'), monthly: z.number().min(EFFECT_BOUNDS.growthM[0]).max(EFFECT_BOUNDS.growthM[1]), months: upToAYear }),
  z.strictObject({ k: z.literal('costs'), factor: z.number().min(EFFECT_BOUNDS.costs[0]).max(EFFECT_BOUNDS.costs[1]), months: upToAYear }),
  z.strictObject({ k: z.literal('cash'), monthsOfCosts: z.number().min(-3).max(1) }),
  z.strictObject({ k: z.literal('quality'), delta: z.number().min(-0.05).max(0.05) }),
  z.strictObject({ k: z.literal('fame'), delta: z.number().min(-0.03).max(0.03) }),
  z.strictObject({ k: z.literal('execLeaves') }),
  z.strictObject({ k: z.literal('execPay'), factor: z.number().min(1).max(2) }),
  z.strictObject({ k: z.literal('seekSale') }),
]);

const setbackSchema: z.ZodType<SetbackDef> = z
  .strictObject({
    id: text,
    area: ability,
    stages: z.array(stage).min(1),
    needs: z.array(z.enum(SETBACK_NEEDS)),
    weight: z.number().positive(),
    options: z.array(z.strictObject({
      trait: text.optional(), base: fraction, always: z.array(setbackEffect), good: z.array(setbackEffect), bad: z.array(setbackEffect),
    })),
    prudent: count,
  })
  .superRefine(({ options, prudent }, context) => {
    const report = (field: string, message: string) => context.addIssue({ code: 'custom', path: [field], message });
    const some = options.flatMap(({ trait }) => (trait === undefined ? [] : [trait]));
    const forAll = options.length - some.length;
    if (forAll < 2 || forAll > 3) report('options', `${forAll} for everybody, and there must be two or three`);
    if (options.slice(0, forAll).some(({ trait }) => trait !== undefined)) report('options', 'those only for who has a trait must be the last');
    if (new Set(some).size !== some.length) report('options', 'two are for the same trait');
    if (prudent >= forAll) report('prudent', 'the prudent option is none of those for everybody');
  });

const permille = z.int().min(0).max(1_000);

const searchSchema: z.ZodType<SearchParams> = z.strictObject({
  reach: z.strictObject({
    opinion: fraction, friend: fraction, fame: fraction, fameStarsMost: z.number().min(0).max(4), mood: fraction, stepUp: fraction, stepDown: fraction,
    star: z.strictObject({ from: z.number().min(1).lt(5), most: fraction, curve: z.number().min(1) }),
  }),
  over: z.tuple([nonNegative, nonNegative]).refine(([least, most]) => least <= most, { error: 'who thinks well of the player asks for more than a stranger' }),
  young: byStage(fraction),
  fameForYoung: fraction,
  shares: z.strictObject({ least: permille, perReach: nonNegative, most: permille, friendly: fraction, cameYears: nonNegative }),
  dislike: z.strictObject({ over: nonNegative, never: z.number().min(-1).max(0) }),
  theirs: z.strictObject({ founderYears: nonNegative, over: nonNegative }),
});

const fiveStars = z
  .tuple([nonNegative, nonNegative, nonNegative, nonNegative, nonNegative])
  .refine((table) => table.every((x, i) => i === 0 || x >= table[i - 1]!), { error: 'more stars must not bring less' });

const founderSchema: z.ZodType<FounderParams> = z
  .strictObject({
    minCapital: z.strictObject({ base: money, perIntensity: nonNegative, roundTo: positiveCount }),
    cost: fraction,
    leanCosts: z.number().gt(0).max(1),
    shares: positiveCount,
    quality: z.strictObject({
      mean: fraction, byAbility: nonNegative, perSectorYear: nonNegative, sectorYearsMost: count,
      luck: fraction, luckYears: positiveCount, perYoung: nonNegative, range,
    }),
    leaders: z.strictObject({
      payM: moneyRange,
      sharesPermille: z.tuple([permille, permille]).refine(([min, max]) => min <= max, { error: 'range minimum is above its maximum' }),
    }),
    poolMostPermille: permille,
    lock: z.strictObject({ stages: z.array(stage), monthsMost: count }),
    idea: z.strictObject({
      opinionError: nonNegative, byAbility: nonNegative, byFame: nonNegative, byMood: nonNegative,
      perLeft: nonNegative, leftYears: count,
      worth: fiveStars, premiumOn: money, askersPerYear: fiveStars, askersGrown: nonNegative, askerMost: positiveCount, takeMost: z.number().min(1), offerBelow: range,
      fadeCurve: z.number().gt(1),
      rounds: z.strictObject({ chance: fiveStars, months: fiveStars, partMost: z.number().gt(0).lt(1), askBelowMonths: z.number().positive() }),
    }),
  })
  .refine(({ leaders, poolMostPermille }) => leaders.sharesPermille[1] + poolMostPermille < 1_000, {
    error: 'who leads it and the executives may be given all of the company',
  });

const paramsSchema: z.ZodType<Params> = z.strictObject({
  initialCompanies: positiveCount,
  initialPersons: positiveCount,
  initialInvestors: positiveCount,
  warmupMonths: count,
  founderShares: positiveCount,
  roundRunwayTriggerMonths: count,
  roundTargetMonths: positiveCount,
  roundOpenDays: positiveCount,
  roundMinFill: fraction,
  minTicketFloor: money,
  motionDays: positiveCount,
  agendaThreshold: fraction,
  distressGraceMonths: count,
  acquisitionPremium: range,
  ipoMinRevenueY: money,
  ipoFloat: floatRange,
  listedDailyVolumeCap: fraction,
  taxRate: fraction,
  fundDistributionRate: fraction,
  lifestyles: z.tuple([money, money, money]),
  forcedSaleBufferMonths: z.number().nonnegative(),
  starts: z.strictObject({ modest: startSchema, medium: startSchema, large: startSchema }),
  knowledge: z.strictObject({
    outsiderFinancialError: fraction,
    outsiderStarsHalfWidth: z.number().nonnegative(),
    holderStarsHalfWidth: z.number().nonnegative(),
    holderStarsMinStake: fraction,
    postsSeeWithin: z.enum(['all', 'player']),
    postStarsHalfWidth: nonNegative,
    potentialExtraHalfWidth: nonNegative,
    trend: z
      .strictObject({
        boom: z.number().positive(),
        growing: z.number().positive(),
        shrinking: z.number().negative().gt(-1),
        outsiderError: z.number().nonnegative(),
      })
      .refine(({ boom, growing }) => growing <= boom, { error: 'growing is above boom' }),
  }),
  model: modelSchema,
  team: teamSchema,
  fame: fameSchema,
  abilities: abilitySchema,
  jobs: jobSchema,
  setbacks: setbackParamsSchema,
  founder: founderSchema,
  traits: traitParamsSchema,
  creation: creationSchema,
  study: studySchema,
  bonds: bondParamsSchema,
  lifeEvents: lifeParamsSchema,
  ...familyLifeSchemas,
  holding: holdingSchema,
  estate: estateSchema,
  houses: housesSchema,
  publicLife: publicSchema,
  search: searchSchema.optional(),
  bargain: bargainSchema.optional(),
});

const packSchema: z.ZodType<DataPack> = z.strictObject({
  id: text,
  country: text,
  currency: text,
  sectors: z.array(sectorSchema).min(1),
  names: z.strictObject({
    male: names,
    female: names,
    last: names,
    companyPrefix: names,
    companySuffix: names,
    fund: z.strictObject({ vc: names, pe: names, familyHolding: names }),
  }),
  params: paramsSchema,
  setbacks: z.array(setbackSchema).refine((defs) => new Set(defs.map(({ id }) => id)).size === defs.length, { error: 'two setbacks have the same id' }),
  traits: traitsSchema,
  lifeEvents: lifeCardsSchema,
});

/** Begins in lower case and does not end the sentence: it goes inside one. */
const phrase = z.string().regex(/^[a-zàèéìòù].*[^.\s]$/u, { error: 'not a phrase to go inside a sentence' });
const lineSchema: z.ZodType<BusinessLine> = z.strictObject({
  does: phrase,
  did: phrase,
  clients: phrase,
  from: phrase.regex(/^(da |dal |dallo |dalla |dai |dagli |dalle |dall’)/u, { error: 'does not begin with «da»' }),
  towns: z.array(text).min(1).optional(),
  heavy: z.boolean().optional(),
});
const profileSchema: z.ZodType<ProfileContent> = z.strictObject({
  towns: z.array(text).min(1),
  lines: z.record(text, z.array(lineSchema).min(1)),
});

/** Validates the words about companies of a pack; throws `DataPackError` listing every problem. */
export function loadProfileContent(raw: unknown, pack: DataPack): ProfileContent {
  const result = profileSchema.safeParse(raw);
  const problems = (result.error?.issues ?? []).map(
    (issue) => `profiles.${issue.path.join('.') || '(root)'}: ${issue.message}`,
  );
  if (result.success) {
    for (const { id } of pack.sectors) {
      if (result.data.lines[id] === undefined) problems.push(`profiles.lines: nothing for sector "${id}"`);
    }
  }
  if (!result.success || problems.length > 0) throw new DataPackError(problems);
  return result.data;
}

/** Something to read, where nothing else is to be filled in. */
const setbackLine = text.refine((line) => (line.match(/\{\w*\}/g) ?? []).every((word) => word === '{azienda}' || word === '{dirigente}'), {
  error: ({ input }) => `nobody knows what to fill in here: ${String(input)}`,
});
const setbackTextsSchema: z.ZodType<SetbackTexts> = z.record(text, z.strictObject({
  title: setbackLine,
  situation: setbackLine,
  options: z.array(z.strictObject({ label: setbackLine, good: setbackLine, bad: setbackLine })),
}));

/** Validates the words of the setbacks of a pack; throws `DataPackError` listing every problem. */
export function loadSetbackTexts(raw: unknown, pack: Pick<DataPack, 'setbacks'>): SetbackTexts {
  const result = setbackTextsSchema.safeParse(raw);
  const problems = (result.error?.issues ?? []).map((issue) => `setbackTexts.${issue.path.join('.') || '(root)'}: ${issue.message}`);
  if (result.success) {
    for (const { id, options } of pack.setbacks) {
      const words = result.data[id];
      if (words === undefined) problems.push(`setbackTexts: nothing for setback "${id}"`);
      else if (words.options.length !== options.length) problems.push(`setbackTexts.${id}.options: ${words.options.length}, and there are ${options.length}`);
    }
    for (const id in result.data) if (!pack.setbacks.some((def) => def.id === id)) problems.push(`setbackTexts.${id}: no such setback`);
  }
  if (!result.success || problems.length > 0) throw new DataPackError(problems);
  return result.data;
}

/** Validates the words of the traits of a pack; throws `DataPackError` listing every problem. */
export function loadTraitTexts(raw: unknown, pack: Pick<DataPack, 'traits'>): TraitTexts {
  const result = traitTextsSchema.safeParse(raw);
  const problems = (result.error?.issues ?? []).map((issue) => `traitTexts.${issue.path.join('.') || '(root)'}: ${issue.message}`);
  if (result.success) {
    for (const { id } of pack.traits) if (result.data[id] === undefined) problems.push(`traitTexts: nothing for trait "${id}"`);
    for (const id in result.data) if (!pack.traits.some((def) => def.id === id)) problems.push(`traitTexts.${id}: no such trait`);
  }
  if (!result.success || problems.length > 0) throw new DataPackError(problems);
  return result.data;
}

/**
 * Checked on the raw input, so that it is reported even when some sector is
 * malformed (zod would skip a refinement on the whole array).
 */
function duplicateSectorIds(raw: unknown): string[] {
  const sectors = (raw as { sectors?: unknown } | null | undefined)?.sectors;
  if (!Array.isArray(sectors)) return [];
  const seen = new Set<string>();
  const problems: string[] = [];
  sectors.forEach((sector: unknown, i) => {
    const id = (sector as { id?: unknown } | null | undefined)?.id;
    if (typeof id !== 'string') return;
    if (seen.has(id)) problems.push(`sectors.${i}.id: duplicate sector id "${id}"`);
    seen.add(id);
  });
  return problems;
}

/** The choices of the setbacks that ask for a trait of another catalogue: nobody could ever take them. */
const strayChoices = ({ setbacks, traits }: DataPack): string[] => setbacks.flatMap(({ options }, i) =>
  options.flatMap(({ trait }, j) => (trait === undefined || traits.some(({ id }) => id === trait) ? [] : [`setbacks.${i}.options.${j}: no such trait as "${trait}"`])));

/** Validates raw pack data; throws `DataPackError` listing every problem. */
export function loadDataPack(raw: unknown): DataPack {
  const result = packSchema.safeParse(raw);
  const problems = [
    ...(result.error?.issues ?? []).map(
      (issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`,
    ),
    ...duplicateSectorIds(raw),
    ...(result.success ? [...readyProblems(result.data), ...strayChoices(result.data), ...lifeProblems(result.data), ...publicProblems(result.data.params.publicLife, result.data.sectors, result.data.traits)] : []),
  ];
  if (!result.success || problems.length > 0) throw new DataPackError(problems);
  return result.data;
}

export function sectorById(pack: DataPack, id: string): Sector {
  const sector = pack.sectors.find((s) => s.id === id);
  if (!sector) throw new RangeError(`Unknown sector: ${id}`);
  return sector;
}
