/** Monthly life of a company: revenue, staff, costs, cash, stage and history. */
import { averageAbility } from './abilities';
import { areaSkill, growthPush, leadSkill, productPush } from './atWork';
import { monthsBetween } from './calendar';
import { stepChallengeMonth } from './challenges';
import { sectorPush } from './cycles';
import { sectorById } from './datapack';
import type { Sector } from './datapack';
import { fameSalesM, leadFame } from './fame';
import { endLean, duePayM } from './founded';
import { isByIdea, noteGrown, noteWork, valueOf } from './ideaWorth';
import { isHolding } from './holdings';
import { stepMarketView, stepNameFactor } from './knowledge';
import { seatFeeM, seatFeesM } from './jobs';
import { balance, transfer } from './ledger';
import { customersLost, productAgeing, roomPush } from './longRun';
import { agreedPayM } from './mandate';
import { count, inStars, movedBy } from './marks';
import { addNews } from './news';
import { onGrown } from './prestige';
import { EXEC_AREAS, payFacesMonth, payTeamMonth, salaryFor } from './pay';
import { publicSalesM } from './publicLife';
import { lasting } from './setbacks';
import { recordStory } from './story';
import { hash01, randNormal } from './rng';
import { hasDirectors } from './roles';
import { isInOwnHands } from './success';
import { WORLD } from './types';
import type { Cents, Company, Id, MonthPoint, World } from './types';
import { annualRevenue, costFactors, facesPayM, noteYear, revenueByYear, teamPayM } from './valuation';

export const HISTORY_MONTHS = 120;
export const BURN_MONTHS = 3;
/** Quality of an average company; the ability of average people is `averageAbility`. */
const AVERAGE_QUALITY = 0.5;
/** Quality never leaves these, as when a company is founded. */
export const QUALITY_RANGE = [0.02, 0.98] as const;

const NEXT_STAGE = {
  idea: 'seed',
  seed: 'early',
  early: 'growth',
  growth: 'mature',
} as const;

/** Of the expected growth of a month. */
export interface GrowthParts {
  quality: number;
  ceo: number;
  commercial: number;
  fame: number;
  course: number;
}

/**
 * The parts of this month's expected growth that come from the company and its
 * people: the product, who leads it, who sells, how well known its leaders are, and
 * the course it holds. As they are before the halving for giants, the boom edge, the
 * weight of the stage, the sector, the cycle and the damping.
 */
export function growthParts(w: World, c: Company): GrowthParts {
  return growthPartsFrom(w, c, {
    quality: c.quality,
    lead: leadSkill(w, c) + growthPush(w, c),
    commercial: areaSkill(w, c, 'commercial'),
    fame: leadFame(w, c),
  });
}

/** The same from what somebody makes of the company and its people, who may not know the truth. */
export function growthPartsFrom(
  w: World, c: Company, seen: { quality: number; lead: number; commercial: number; fame: number },
): GrowthParts {
  const p = w.pack.params.model;
  const { effects, course } = w.pack.params.team;
  const average = averageAbility(w);
  // A course pushes sales, or holds them back: where there are none, or people do not count, it has nothing to act on.
  const steers = p.traitWeight[c.stage] > 0 && c.revenueM > 0;
  return {
    quality: p.qualityGrowth * (seen.quality - AVERAGE_QUALITY),
    ceo: p.ceoGrowth * (seen.lead - average),
    commercial: effects.commercialGrowth * (seen.commercial - average),
    // Being known brings customers: more or less than somebody of average fame would.
    fame: fameSalesM(w, seen.fame) - fameSalesM(w, w.pack.params.fame.centre) + publicSalesM(w, c, seen.fame),
    course: steers ? course[c.course].growthM : 0,
  };
}

/**
 * How much more it sells in a year, as a part of what it sells, for each hundredth a month that something adds to the growth of its sales beside those of who leads it: less in a grown company, and in one that has much of its market.
 * As everybody could count it: without what the moment of its sector does to it.
 */
export function yearOfGrowth(w: World, c: Company): number {
  const p = w.pack.params.model, less = p.edgeHalvedAtRevenueY === null ? 1 : 1 + annualRevenue(c) / p.edgeHalvedAtRevenueY;
  return c.revenueM === 0 ? 0 : (12 * p.traitWeight[c.stage] * (1 - c.marketShare) ** p.shareDamping) / less;
}

/** Whether the player leads the company, or one of its areas: what they are like tells on its accounts. */
const isRunByPlayer = (w: World, c: Company): boolean =>
  w.playerId !== null && (c.ceoId === w.playerId || EXEC_AREAS.some((area) => c.execs[area]?.personId === w.playerId));

/** The change of revenue to be expected this month, before what nobody can expect. */
function expectedGrowth(w: World, c: Company, sector: Sector): number {
  const p = w.pack.params.model;
  const parts = growthParts(w, c);
  // Those at the top count like the product: most in a boom, less and less for a giant.
  let traits = parts.quality + parts.ceo + parts.commercial + parts.fame;
  if (traits > 0 && p.edgeHalvedAtRevenueY !== null) traits /= 1 + annualRevenue(c) / p.edgeHalvedAtRevenueY;
  const { growth, heat } = w.markets[sector.id]!;
  // Being good counts most when there is much to win.
  if (traits > 0) traits *= 1 + p.cycle.edgeInBoom * Math.max(0, heat);
  let expected =
    p.baseGrowth[c.stage] +
    growth / 12 +
    sectorPush(w, sector, c.stage, heat) +
    p.traitWeight[c.stage] * traits +
    w.macro.growth * sector.cyclicality +
    parts.course;
  // A large share makes growing harder, not shrinking: the only limit to a success is its market.
  if (expected > 0) expected *= (1 - c.marketShare) ** p.shareDamping;
  // Nothing at all in the first decades of a game.
  expected += roomPush(w, c) - customersLost(w, c) + lasting(w, c).growthM;
  return expected;
}

/** Relative change of revenue this month, within the allowed band. */
function revenueGrowth(w: World, c: Company, sector: Sector): number {
  const p = w.pack.params.model;
  const expected = expectedGrowth(w, c, sector);
  const [min, max] = p.monthlyGrowthBand;
  const sd = p.noiseSd[c.stage] * w.pack.params.team.course[c.course].noise;
  return Math.min(max, Math.max(min, expected + randNormal(w, 0, sd)));
}

function nextRevenue(w: World, c: Company, sector: Sector): Cents {
  if (c.stage === 'idea') return 0;
  const from = c.revenueM > 0 ? c.revenueM : w.pack.params.model.firstRevenueM;
  if (isRunByPlayer(w, c)) count(w, 'sales', movedBy(w, () => from * expectedGrowth(w, c, sector)));
  const revenue = Math.round(from * (1 + revenueGrowth(w, c, sector)));
  return Math.min(revenue, Math.floor(w.markets[sector.id]!.size / 12));
}

/**
 * Of each euro more that the company comes to sell in a year, how much it is left with, 0..1: what is paid by how much is sold is gone, staff and the rest; what it pays however much it sells, and those at the top, it has paid
 * already. As its costs are today (`monthlyCosts`). Not what is left of all that it sells, which for a small company is less, or nothing.
 */
export function leftOfSales(w: World, c: Company): number {
  const p = w.pack.params.model, sector = sectorById(w.pack, c.sectorId), staff = wantedStaff(w, c, sector) > p.minStaff[c.stage] ? p.payrollShare * p.staffing[c.stage] : 0;
  return Math.min(1, Math.max(0, 1 - (1 - sector.margin) * (1 - p.payrollShare + staff) * costFactors(w, c).onAll));
}

/** The staff that this month's revenue calls for. */
export function wantedStaff(w: World, c: Company, sector: Sector): number {
  const p = w.pack.params.model;
  const payroll = c.revenueM * (1 - sector.margin) * p.payrollShare;
  return Math.max(
    p.minStaff[c.stage],
    Math.round((p.staffing[c.stage] * payroll) / p.employeeCostM),
  );
}

/** Staff follows revenue with a delay, always by at least one person. */
function nextEmployees(w: World, c: Company, sector: Sector): number {
  const p = w.pack.params.model;
  const gap = wantedStaff(w, c, sector) - c.employees;
  return gap >= 0
    ? c.employees + Math.ceil(gap * p.hireRate)
    : c.employees - Math.ceil(-gap * p.fireRate);
}

/**
 * Overhead, staff and what varies with revenue; not the pay of those at the top, which
 * `stepCompanyMonth` adds. Good finance saves on the overhead, good operations and a
 * course for profit on everything (`costFactors`). `part`: of all that, for who asks about a company that is not there.
 */
export function monthlyCosts(w: World, c: Company, sector: Sector, part = 1): Cents {
  const p = w.pack.params.model;
  const { onOverhead, onAll } = costFactors(w, c);
  const overhead = p.overheadM[c.stage] * (1 + p.capitalOverhead * sector.capitalIntensity);
  const staff = c.employees * p.employeeCostM;
  const variable = c.revenueM * (1 - sector.margin) * (1 - p.payrollShare);
  return Math.round((overhead * onOverhead + staff + variable) * onAll * part);
}

/**
 * The yearly check of an established company, once every 12 months of age:
 * two bad years in a row turn mature into decline, a year of growth turns it back.
 */
function checkYear(w: World, c: Company): void {
  if (monthsBetween(c.foundedDay, w.day) % 12 !== 0 || c.history.length < 24) return;
  const revenue = (months: MonthPoint[]) => months.reduce((sum, m) => sum + m.revenue, 0);
  const before = revenue(c.history.slice(-24, -12));
  const last = revenue(c.history.slice(-12));
  const fallen = last < before * (1 - w.pack.params.model.declineYoYThreshold);
  c.badYears = fallen ? c.badYears + 1 : 0;
  if (c.stage === 'mature' && c.badYears >= 2) {
    c.stage = 'decline';
  } else if (c.stage === 'decline' && last > before) {
    c.stage = 'mature';
    c.badYears = 0;
  }
}

/** At most one step a month towards maturity; after that, only the yearly check moves it. */
function updateStage(w: World, c: Company): void {
  if (c.stage === 'mature' || c.stage === 'decline') {
    checkYear(w, c);
    return;
  }
  const next = NEXT_STAGE[c.stage];
  const gate = w.pack.params.model.stageGates[next];
  const ready =
    annualRevenue(c) >= gate.minRevenueY && monthsBetween(c.foundedDay, w.day) >= gate.minAgeMonths;
  if (!ready) return;
  if (c.stage === 'idea') endLean(w, c.id);
  if (c.stage === 'seed') noteGrown(w, c.id);
  c.stage = next;
  if (next === 'mature' && !c.listed) onGrown(w, c);
}

/**
 * Whoever looks after the product makes it a little better each month, or lets it
 * slip. What they have done fades a little each month too, so that it builds up over a
 * couple of years to what they are worth and no further, and goes the same way once
 * they have left: the idea the company was founded on stays under it. It reaches the
 * price only through what the market comes to think of the product.
 */
function improveProduct(w: World, c: Company): void {
  const { productDriftM, productFadeM } = w.pack.params.team.effects;
  const changeOf = () => productDriftM * (areaSkill(w, c, 'product') + productPush(w, c) - averageAbility(w)) - productFadeM * c.polish;
  if (isRunByPlayer(w, c)) count(w, 'product', movedBy(w, () => inStars(changeOf())));
  const change = changeOf();
  // Age wears the idea itself, not the work done on it.
  const age = productAgeing(w, c);
  if (age > 0) c.quality -= age;
  if (change === 0) return;
  const [min, max] = QUALITY_RANGE;
  const quality = Math.min(max, Math.max(min, c.quality + change));
  // What does not fit between the ends of the scale is not added: it would not be there to fade.
  c.polish += quality - c.quality;
  c.quality = quality;
}

/** Of the pay of those at the top, what goes to the player or to theirs. */
function payOfTheirs(w: World, c: Company): Cents {
  const player = w.playerId!;
  const own = (personId: Id) => isInOwnHands(w, player, personId);
  let pay = own(c.ceoId) ? c.ceoPayM : 0;
  for (const exec of Object.values(c.execs)) if (exec !== null && own(exec.personId)) pay += exec.salaryM;
  for (const { personId } of c.board?.seats ?? []) if (own(personId)) pay += seatFeeM(w, c, personId);
  return pay;
}

/**
 * What the company would lose this month if its sales fell by that part, by the count of `stepCompanyMonth` with nothing drawn: the people
 * it is about to hire and what its stage spends are in it, as they are not in the months behind it. 0 if nothing.
 */
export function lossAhead(w: World, c: Company, fall: number): Cents {
  // A holding has no sales to lose.
  if (isHolding(c)) return c.costsM;
  const sector = sectorById(w.pack, c.sectorId);
  const next = { ...c, revenueM: Math.round(c.revenueM * (1 - fall)) };
  next.employees = nextEmployees(w, next, sector);
  if (!hasDirectors(c)) next.ceoPayM = agreedPayM(w, c) ?? duePayM(w, c, salaryFor(w, c, c.ceoId, 'ceo'));
  return Math.max(0, monthlyCosts(w, next, sector) + teamPayM(w, next) + facesPayM(next) - next.revenueM);
}

/** Advances a company by one month; cash may go negative. */
export function stepCompanyMonth(w: World, c: Company): void {
  const sector = sectorById(w.pack, c.sectorId);

  // Without directors the CEO sets their own pay, which is the usual one unless the player has chosen
  // another; where a board sits, only the board changes it.
  if (!hasDirectors(c)) c.ceoPayM = agreedPayM(w, c) ?? duePayM(w, c, salaryFor(w, c, c.ceoId, 'ceo'));
  stepChallengeMonth(w, c);
  c.revenueM = nextRevenue(w, c, sector);
  c.employees = nextEmployees(w, c, sector);
  // The pay of those at the top is a cost like the others: in the accounts, hence in
  // the burn, the runway, the yearly profit and the value of an established company.
  // So is who is paid to be in its advertising.
  const fees = seatFeesM(w, c), pay = teamPayM(w, c, fees) + facesPayM(c);
  if (isRunByPlayer(w, c)) count(w, 'costs', movedBy(w, () => -monthlyCosts(w, c, sector)));
  c.costsM = monthlyCosts(w, c, sector) + pay;
  transfer(w, WORLD, c.id, c.revenueM, 'revenue');
  transfer(w, c.id, WORLD, c.costsM - pay, 'costs');
  if (isByIdea(w, c)) noteWork(w, c.id, c.costsM - payOfTheirs(w, c) - c.revenueM);
  payTeamMonth(w, c, fees);
  payFacesMonth(w, c);
  improveProduct(w, c);

  const point = {
    day: w.day,
    revenue: c.revenueM,
    profit: c.revenueM - c.costsM,
    cash: balance(w, c.id),
    valuation: 0,
  };
  c.history.push(point);
  if (c.history.length > HISTORY_MONTHS) c.history.splice(0, c.history.length - HISTORY_MONTHS);

  noteYear(c);

  // Share, stage and valuation all read the history just updated.
  const { size } = w.markets[sector.id]!;
  c.marketShare = size > 0 ? Math.min(1, annualRevenue(c) / size) : 0;
  // Before the stage: whoever becomes mature today is still priced as yesterday.
  if (c.stage === 'mature' || c.stage === 'decline') {
    c.maturity = Math.min(1, c.maturity + 1 / w.pack.params.model.maturingMonths);
  }
  updateStage(w, c);
  stepNameFactor(w, c);
  stepMarketView(w, c);
  point.valuation = c.listed ? c.price! * c.sharesOutstanding : valueOf(w, c);
  reportDoubling(w, c);
}

/** Keeps the draw behind the size of a company worth news apart from others with `hash01`. */
const NEWS_SALT = 7;

/**
 * Whether the revenue of the 12 months that ended `ago` months ago was at least
 * twice that of the 12 before them, in a company that was already large enough to
 * be worth telling. How large is not the same for all, and it is asked of the year
 * it grew from: the news must not come just when a company reaches a known size.
 */
function hadDoubled(w: World, c: Company, ago: number): boolean {
  const years = revenueByYear(ago === 0 ? c.history : c.history.slice(0, -ago));
  if (years === null || years.last < 2 * years.before) return false;
  const { minRevenueY, sizeSpread } = w.pack.params.model.growthNews;
  return years.before >= (minRevenueY / 2) * sizeSpread ** (2 * hash01(w.seed, c.id, NEWS_SALT) - 1);
}

/** Keeps the ids of this news apart from one day to the next: no company has an id as large. */
const ID_SPAN = 2 ** 31;

/**
 * Tells everybody that the company has doubled its revenue in a year, in the
 * month in which that becomes true, and not again for a year after it last was.
 * No amounts: those of a private company are not public. It takes nothing from
 * the world, neither a random number nor an id, so that all the rest goes as it
 * would without the news; what it had told is read from the accounts, not kept.
 */
export function reportDoubling(w: World, c: Company): void {
  if (!hadDoubled(w, c, 0)) return;
  for (let ago = 1; ago < 12; ago++) {
    if (hadDoubled(w, c, ago)) return;
  }
  recordStory(w, c.id, 'doubled');
  const entry = { kind: 'doubled', companyId: c.id, personId: null, data: { name: c.name } } as const;
  addNews(w, entry, undefined, -(w.day * ID_SPAN + c.id));
}

/** Average monthly loss of the last 3 months, or of the last of the first `months`; 0 if not burning. */
export function monthlyBurn(c: Company, months = c.history.length): number {
  const recent = c.history.slice(Math.max(0, months - BURN_MONTHS), months);
  const lost = -recent.reduce((sum, p) => sum + p.profit, 0);
  return lost > 0 ? lost / recent.length : 0;
}

/** Months of cash left at the average burn of the last 3; Infinity if not burning. */
export function runwayMonths(w: World, c: Company): number {
  const burn = monthlyBurn(c);
  return burn > 0 ? Math.max(0, balance(w, c.id)) / burn : Infinity;
}
