/**
 * Creates the world of a new game: people, investors and companies with a past,
 * placed some months before the start date and then left to live until it.
 */
import { syncBoards } from './board';
import { addMonths, dayFromIso, monthsBetween, ymd } from './calendar';
import { issueShares } from './captable';
import { sectorById } from './datapack';
import { bumpFame } from './fame';
import type { DataPack, WorldgenInvestors } from './datapack';
import { monthlyCosts, wantedStaff } from './financials';
import { foundGroups } from './groups';
import { HOLDING_FROM } from './holdingIds';
import { byTaste } from './investors';
import { marketViewTarget, nameTarget } from './knowledge';
import { balance, newId, transfer } from './ledger';
import { foundCompany, MAX_FOUNDERS } from './lifecycle';
import { INDEX_MONTHS, liveThroughCycles, sectorPush } from './cycles';
import type { PastHeat } from './cycles';
import { initialMarkets } from './macro';
import { createPerson, randomBirthDay } from './people';
import { chance, pick, rand, randInt, randNormal, seedRng } from './rng';
import { roundLabel } from './rounds';
import { overlayIdentities } from './overlay';
import { recordStory } from './story';
import { hireBest, refillTalent, salaryFor, setCourse, wantedCourse } from './team';
import { advanceDays } from './tick';
import { foundHouses } from './houses';
import { beginPopularity } from './publicLife';
import { GREAT_FROM } from './kinIds';
import { DEFAULT_PAUSE_THRESHOLD, MAX_SCALE, PUBLIC, SAVE_VERSION, WORLD } from './types';
import type {
  Cents, Company, Day, Fund, Id, InvestorProfile, MonthPoint, Person, Stage, World,
} from './types';
import { annualRevenue, trueValuation, trueValuePerShare } from './valuation';
import { identitiesOf } from './worldSource';
import type { WorldSource } from './worldSource';

const DEFAULT_START = '2027-01-01';
/** The youngest age at which a person can have invested. */
const INVESTOR_MIN_AGE_DAYS = 22 * 366;
const STAGES = ['idea', 'seed', 'early', 'growth', 'mature', 'decline'] as const;
const INVESTOR_KINDS = ['angel', 'vc', 'pe', 'familyHolding'] as const;

export interface NewGameOptions {
  seed: number;
  /** `YYYY-MM-DD`; 1 January 2027 if missing. */
  startIso?: string;
  /** Size of the world relative to the one in the data pack; 1 if missing. */
  scale?: number;
  /** Invented if missing. */
  source?: WorldSource;
}

function emptyWorld(pack: DataPack, seed: number, scale: number, day: Day, startDay: Day): World {
  return {
    version: SAVE_VERSION,
    seed,
    scale,
    pack,
    day,
    startDay,
    rng: seedRng(seed),
    nextId: 10,
    cash: {},
    persons: {},
    families: {},
    past: {},
    careers: {},
    roles: {},
    talent: [],
    companies: {},
    companyIds: [],
    tombstones: {},
    holdings: {},
    playerId: null,
    player: null,
    motions: {},
    motionIds: [],
    funds: {},
    investorProfiles: {},
    rounds: {},
    roundIds: [],
    news: [],
    stories: {},
    playerNewsCount: 0,
    heldSince: {},
    tradedToday: {},
    macro: { sentiment: 0, growth: 0, rate: pack.params.model.macro.rateMean },
    markets: initialMarkets(pack, day),
    settings: { autoPauseOnDecision: true, pauseThreshold: DEFAULT_PAUSE_THRESHOLD },
    attention: { motionIds: [], bidIds: [] },
    nextWorkId: 1,
    setbacks: {},
    bonds: {},
    dynasty: null,
    holdingIds: [],
    nextHoldingId: HOLDING_FROM,
    wills: {},
    gifts: [],
    taxDue: [],
    pacts: {},
    passing: null,
    houses: {},
    houseTies: [],
    houseNews: [],
    nextHouseKinId: GREAT_FROM,
    holdingCash: {},
  };
}

/** An integer between the two, every order of magnitude equally likely; `skew` above 1 favours the low end. */
function randMagnitude(w: World, [min, max]: readonly [number, number], skew = 1): number {
  if (min <= 0) return randInt(w, min, max);
  return Math.min(max, Math.round(min * (max / min) ** (rand(w) ** skew)));
}

function between(w: World, [min, max]: readonly [number, number]): number {
  return min + rand(w) * (max - min);
}

/** One of the options at random, in proportion to its weight. */
function pickWeighted<T>(w: World, options: readonly T[], weight: (option: T) => number): T {
  let left = rand(w) * options.reduce((sum, option) => sum + weight(option), 0);
  for (const option of options) {
    left -= weight(option);
    if (left < 0) return option;
  }
  return options.filter((option) => weight(option) > 0).at(-1)!; // only reached through rounding
}

/** Some of the elements, all different, in their original order. */
function pickSome<T>(w: World, xs: readonly T[], n: number): T[] {
  const left = xs.map((_, i) => i);
  const chosen = Array.from({ length: Math.min(n, xs.length) }, () =>
    left.splice(randInt(w, 0, left.length - 1), 1)[0]!);
  return chosen.sort((a, b) => a - b).map((i) => xs[i]!);
}

function give(w: World, id: Id, amount: Cents): void {
  transfer(w, WORLD, id, amount, 'seed');
}

/** A new person with some savings. */
function settledPerson(w: World, opts: Parameters<typeof createPerson>[1] = {}): Person {
  const person = createPerson(w, opts);
  give(w, person.id, randMagnitude(w, w.pack.params.model.worldgen.personCash));
  return person;
}

/** Two or more consecutive stages of those the kind follows, where it has as many. */
function preferredStages(w: World, stages: Stage[]): Stage[] {
  const length = randInt(w, Math.min(2, stages.length), stages.length);
  const from = randInt(w, 0, stages.length - length);
  return stages.slice(from, from + length);
}

function createFund(w: World, kind: Fund['kind']): Fund {
  const { names, country, currency } = w.pack;
  const family = kind === 'familyHolding' ? pick(w, Object.values(w.families)) : null;
  const fund: Fund = {
    id: newId(w),
    name: `${family?.name ?? pick(w, names.companyPrefix)} ${pick(w, names.fund[kind])}`,
    kind,
    familyId: family?.id ?? null,
    country,
    currency,
  };
  w.funds[fund.id] = fund;
  return fund;
}

function createInvestor(w: World, kind: InvestorProfile['kind'], p: WorldgenInvestors): void {
  const holderId = kind === 'angel' ? createPerson(w).id : createFund(w, kind).id;
  const sectors = w.pack.sectors.map((s) => s.id);
  const ticketMin = randMagnitude(w, p.ticketMin);
  give(w, holderId, randMagnitude(w, p.cash));
  w.investorProfiles[holderId] = {
    holderId,
    kind,
    stages: preferredStages(w, p.stages),
    sectors: chance(w, p.anySectorProbability) ? null : pickSome(w, sectors, randInt(w, ...p.sectors)),
    ticketMin,
    ticketMax: Math.max(ticketMin, randMagnitude(w, p.ticketMax)),
  };
}

/** Investors of every kind in proportion to their weights, at least one of each. */
function createInvestors(w: World, total: number): void {
  const { investors } = w.pack.params.model.worldgen;
  const weights = INVESTOR_KINDS.reduce((sum, kind) => sum + investors[kind].weight, 0);
  // Angels come first: family holdings need a family.
  for (const kind of INVESTOR_KINDS) {
    const wanted = Math.max(1, Math.round((total * investors[kind].weight) / weights));
    for (let i = 0; i < wanted; i++) createInvestor(w, kind, investors[kind]);
  }
}

interface Plan {
  stage: Stage;
  sectorId: string;
  foundedDay: Day;
}

/** The companies to create, oldest first. */
function planCompanies(w: World, total: number): Plan[] {
  const { stageMix, ageMonths } = w.pack.params.model.worldgen;
  const plans = Array.from({ length: total }, (): Plan => {
    const stage = pickWeighted(w, STAGES, (s) => stageMix[s]);
    const sector = pickWeighted(w, w.pack.sectors, (s) => s.foundingRate);
    const months = randInt(w, ...ageMonths[stage]);
    const latest = addMonths(w.day, -months);
    // Within a month of the date, so that the completed months are exactly `months`.
    const earliest = addMonths(w.day, -months - 1) + 1;
    return { stage, sectorId: sector.id, foundedDay: randInt(w, earliest, latest) };
  });
  return plans.sort((a, b) => a.foundedDay - b.foundedDay);
}

/** Finds the investors who look for a stage and a sector, by ascending holder id. */
type InvestorFinder = (stage: Stage, sectorId: string) => readonly InvestorProfile[];

/** Investors who could have joined a round of the company at that stage, on that day. */
function possibleBackers(w: World, investors: InvestorFinder, c: Company, stage: Stage, day: Day): Id[] {
  return investors(stage, c.sectorId)
    .filter(({ holderId }) => {
      const born = w.persons[holderId]?.birthDay;
      return born === undefined || day - born >= INVESTOR_MIN_AGE_DAYS;
    })
    .map(({ holderId }) => holderId);
}

/** Shares to issue so that they make up `part` of the company afterwards. */
function sharesForPart(c: Company, part: number): number {
  return Math.max(1, Math.round((part * c.sharesOutstanding) / (1 - part)));
}

/** Issues the shares sold in past funding rounds; the money has long been spent. */
function addPastRounds(w: World, investors: InvestorFinder, c: Company): void {
  const { pastRounds, roundDilution, roundInvestors } = w.pack.params.model.worldgen;
  const today = w.day;
  const days = Array.from({ length: randInt(w, ...pastRounds[c.stage]) }, () =>
    randInt(w, c.foundedDay, today)).sort((a, b) => a - b);
  days.forEach((day, i) => {
    const reached = c.stage === 'decline' ? 'mature' : c.stage;
    const stage = STAGES[Math.min(i, STAGES.indexOf(reached))]!;
    const backers = pickSome(w, possibleBackers(w, investors, c, stage, day), randInt(w, ...roundInvestors));
    if (backers.length === 0) return;
    const shares = sharesForPart(c, between(w, roundDilution));
    const each = Math.max(1, Math.floor(shares / backers.length));
    w.day = day; // the day their holdings start
    for (const backer of backers) issueShares(w, c.id, backer, each);
    recordStory(w, c.id, 'round', { label: roundLabel(c.roundsClosed) });
    c.roundsClosed += 1;
  });
  w.day = today;
}

/** First days of the last months the company has lived through, oldest first. */
function accountedMonths(w: World, c: Company): Day[] {
  const days: Day[] = [];
  let day = w.day - ymd(w.day).d + 1;
  while (day > c.foundedDay && days.length < w.pack.params.model.worldgen.historyMonths) {
    days.push(day);
    day = addMonths(day, -1);
  }
  return days.reverse();
}

/** Monthly revenue that grew as the stage and the cycle of the sector usually make it, up to the given yearly amount. */
function pastRevenue(w: World, c: Company, days: Day[], revenueY: Cents, pastHeat: PastHeat): Cents[] {
  const { baseGrowth, noiseSd, monthlyGrowthBand, stageGates } = w.pack.params.model;
  const sector = sectorById(w.pack, c.sectorId);
  const growth = baseGrowth[c.stage] + sector.growth / 12;
  const heats = [...pastHeat[c.sectorId]!].reverse();
  const [min, max] = monthlyGrowthBand;
  // Backwards from 1 in the last month; a new company sells nothing at first.
  let level = 1;
  const levels = [...days].reverse().map((day, ago) => {
    const selling = monthsBetween(c.foundedDay, day) >= stageGates.seed.minAgeMonths;
    const now = selling ? level : 0;
    const push = sectorPush(w, sector, c.stage, heats[ago] ?? 0);
    level /= 1 + Math.min(max, Math.max(min, growth + push + randNormal(w, 0, noiseSd[c.stage])));
    return now;
  });
  const lastYear = levels.slice(0, 12);
  const mean = lastYear.reduce((sum, x) => sum + x, 0) / lastYear.length;
  const scale = mean > 0 ? revenueY / 12 / mean : 0;
  return levels.reverse().map((x) => Math.round(x * scale));
}

/** Gives the company the size, cash and accounts of its stage. */
function addPast(w: World, c: Company, pastHeat: PastHeat): void {
  const { revenueY, cashMonths } = w.pack.params.model.worldgen;
  const sector = sectorById(w.pack, c.sectorId);
  const days = accountedMonths(w, c);
  const largest = Math.floor(sector.marketSize / 4);
  const yearly = Math.min(largest, randMagnitude(w, revenueY[c.stage], 2));
  const revenues = pastRevenue(w, c, days, yearly, pastHeat);
  const points = days.map((day, i): MonthPoint => {
    c.revenueM = revenues[i]!;
    c.employees = wantedStaff(w, c, sector);
    c.costsM = monthlyCosts(w, c, sector);
    return { day, revenue: c.revenueM, profit: c.revenueM - c.costsM, cash: 0, valuation: 0 };
  });

  // With what those at the top will cost once the company has them: they are hired later, and paid from this cash.
  const { ceoPayM, execSalaryM, postsByStage, worldgenFilled } = w.pack.params.team;
  const teamPay = ceoPayM[c.stage] + worldgenFilled * postsByStage[c.stage] * execSalaryM[c.stage];
  const wanted = Math.round(between(w, cashMonths[c.stage]) * (c.costsM + teamPay));
  give(w, c.id, Math.max(0, wanted - balance(w, c.id)));
  let cash = balance(w, c.id);
  for (const point of [...points].reverse()) {
    point.cash = cash;
    // Where the profits do not explain the cash, dividends or investors do.
    cash = Math.max(0, cash - point.profit);
  }
  // The market has long made up its mind.
  c.history = points;
  c.nameFactor = nameTarget(w, c);
  c.history = [];
  for (const point of points) {
    c.history.push(point);
    point.valuation = trueValuation(w, c, point.cash);
  }
  if (sector.marketSize > 0) c.marketShare = Math.min(1, annualRevenue(c) / sector.marketSize);
  if (c.stage === 'decline') c.badYears = 2;
}

/** Puts some of the large companies on the stock market, as if listed some time ago. */
function maybeList(w: World, c: Company): void {
  const { ipoMinRevenueY, ipoFloat, model } = w.pack.params;
  if (c.stage !== 'mature' || annualRevenue(c) < ipoMinRevenueY) return;
  if (!chance(w, model.worldgen.listedProbability)) return;
  const today = w.day;
  w.day = randInt(w, Math.floor((c.foundedDay + today) / 2), today);
  issueShares(w, c.id, PUBLIC, sharesForPart(c, between(w, ipoFloat)));
  recordStory(w, c.id, 'ipo');
  w.day = today;
  c.listed = true;
  const { reversion, sd } = model.stockMarket.view;
  // As far from what its stars deserve as if it had been listed for ever.
  if (reversion > 0) c.marketView = marketViewTarget(w, c) * Math.exp(randNormal(w, 0, sd / Math.sqrt(2 * reversion)));
  c.price = trueValuePerShare(w, c);
  // The past is told as the market sees the company today.
  const last = c.history.at(-1)!;
  const change = last.valuation > 0 ? trueValuation(w, c) / last.valuation : 1;
  for (const p of c.history) p.valuation = Math.round(p.valuation * change);
}

/** Creates the companies in order of foundation, together with their founders. */
function createCompanies(w: World, total: number, pastHeat: PastHeat): void {
  const { founding, worldgen } = w.pack.params.model;
  const today = w.day;
  // Keys that are ids are read in ascending order.
  const investors = byTaste(w, Object.values(w.investorProfiles), (profile) => profile);
  /** Founders not running a company, who may found others. */
  const available: Id[] = [];
  const cofounder = (): Id => {
    if (available.length > 0 && chance(w, founding.existingFounderProbability)) {
      return available.splice(randInt(w, 0, available.length - 1), 1)[0]!;
    }
    return settledPerson(w, { birthDay: randomBirthDay(w, worldgen.founderAge) }).id;
  };

  for (const { stage, sectorId, foundedDay } of planCompanies(w, total)) {
    w.day = foundedDay;
    const founders = Array.from({ length: randInt(w, 1, MAX_FOUNDERS) }, cofounder);
    const c = foundCompany(w, sectorId, founders);
    available.push(...founders.slice(1));
    w.day = today;
    c.stage = stage;
    // Those already mature have been for long.
    c.maturity = stage === 'mature' || stage === 'decline' ? 1 : 0;
    addPastRounds(w, investors, c);
    addPast(w, c, pastHeat);
    maybeList(w, c);
  }
}

/** Whoever leads a company with a past is known for it: more, the further it has come. */
function makeLeadersKnown(w: World): void {
  const { worldgenByStage, worldgenListed } = w.pack.params.fame;
  for (const id of w.companyIds) {
    const c = w.companies[id]!;
    bumpFame(w, c.ceoId, worldgenByStage[c.stage] + (c.listed ? worldgenListed : 0));
  }
}

/** Gives the companies the people at their top that they would have by now, as far as the pool goes. */
function staffCompanies(w: World): void {
  const { postsByStage, fillOrder, worldgenFilled } = w.pack.params.team;
  refillTalent(w);
  for (const id of w.companyIds) {
    const c = w.companies[id]!;
    for (const area of fillOrder.slice(0, postsByStage[c.stage])) {
      // Shares for those who came years ago are already in the past rounds.
      if (chance(w, worldgenFilled)) hireBest(w, c, area, false);
    }
  }
}

/**
 * Gives every company with a shareholder who is not a founder the board it would have
 * by now, with nobody's vote; and, since from now on its board decides them, the pay
 * of its CEO and its course as they would be today.
 */
function formBoards(w: World): void {
  // The companies have just hired from those open to a post: directors are chosen among as many again.
  refillTalent(w);
  syncBoards(w, { direct: true });
  for (const id of w.companyIds) {
    const c = w.companies[id]!;
    if (c.board === null) continue;
    c.ceoPayM = salaryFor(w, c, c.ceoId, 'ceo');
    setCourse(w, c, wantedCourse(w, c));
  }
}

/** Adds people who founded nothing until there are `total`, most of them relatives of others. */
function fillPopulation(w: World, total: number): void {
  const { relativeProbability } = w.pack.params.model.worldgen;
  const families = Object.keys(w.families).map(Number);
  for (let n = Object.keys(w.persons).length; n < total; n++) {
    if (chance(w, relativeProbability)) settledPerson(w, { familyId: pick(w, families) });
    else families.push(settledPerson(w).familyId);
  }
}

/** A world with companies, people and a past all made by the game, on its start date after `warmupMonths` of life. */
function inventWorld(pack: DataPack, o: NewGameOptions): World {
  const scale = o.scale ?? 1;
  if (!(scale > 0 && scale <= MAX_SCALE)) throw new RangeError(`invalid scale ${scale}`);
  const { initialCompanies, initialPersons, initialInvestors, warmupMonths } = pack.params;
  const sized = (n: number) => Math.max(1, Math.round(n * scale));

  const startDay = dayFromIso(o.startIso ?? DEFAULT_START);
  const w = emptyWorld(pack, o.seed, scale, addMonths(startDay, -warmupMonths), startDay);
  const pastHeat = liveThroughCycles(w, INDEX_MONTHS);
  createInvestors(w, sized(initialInvestors));
  createCompanies(w, sized(initialCompanies), pastHeat);
  makeLeadersKnown(w);
  staffCompanies(w);
  fillPopulation(w, sized(initialPersons));
  formBoards(w);
  // The log starts with the warm-up: foundations of decades ago are not news.
  w.news = [];

  advanceDays(w, startDay - w.day);
  // Seats that fell vacant meanwhile are filled as at the beginning: the game starts with whole boards.
  syncBoards(w, { direct: true });
  return w;
}

/**
 * A new world, still without a player. The one place where its source shapes it: for
 * now a file only says who the companies and people of an invented world are. Whatever
 * is to be made from the values of the file is made here, in place of `inventWorld`.
 */
export function createWorld(pack: DataPack, o: NewGameOptions): World {
  const w = inventWorld(pack, o);
  if (o.source?.kind === 'pack') overlayIdentities(w, identitiesOf(o.source.pack));
  // Once it is known who is real: of them nothing is made up.
  foundGroups(w);
  foundHouses(w);
  beginPopularity(w);
  return w;
}
