/** What a company really earns and is worth; observers only see estimates of it. */
import { cycleOnPrice } from './cycles';
import { sectorById } from './datapack';
import { leanPart } from './founded';
import { isHolding, priceOfHolding } from './holdings';
import { seatFeesM } from './jobs';
import { balance } from './ledger';
import { challengeOnPrice, roomOnPrice } from './longRun';
import { averageAbility } from './abilities';
import { areaSkill, spendingPush } from './atWork';
import { lasting } from './setbacks';
import type { Cents, Company, ExecArea, MonthPoint, World } from './types';

/** Sum over `months` months of history, the last of which is `skipped` months ago. */
function sumOf(c: Company, field: 'revenue' | 'profit', skipped: number, months: number): Cents {
  const end = c.history.length - skipped;
  let sum = 0;
  for (let i = end - months; i < end; i++) sum += c.history[i]![field];
  return sum;
}

/**
 * Revenue of the last 12 of these months and of the 12 before them; null with
 * fewer than 24, or if there was none the year before, when nothing can be compared.
 */
export function revenueByYear(history: Company['history']): { last: Cents; before: Cents } | null {
  const n = history.length;
  if (n < 24) return null;
  let [last, before] = [0, 0];
  for (let i = n - 12; i < n; i++) last += history[i]!.revenue;
  for (let i = n - 24; i < n - 12; i++) before += history[i]!.revenue;
  return before > 0 ? { last, before } : null;
}

/** A year from the sum of so many months, 12 at most: fewer are scaled to it. */
const aYearOf = (sum: Cents, months: number): Cents => (months === 0 ? 0 : Math.round((sum * 12) / months));

/** Sum of the last 12 months, or of the last 12 of the first `known`; a shorter history is scaled to a year. */
function yearOf(c: Company, field: 'revenue' | 'profit', known = c.history.length): Cents {
  const months = Math.min(12, known);
  return aYearOf(sumOf(c, field, c.history.length - known, months), months);
}

/** The year of a company, and the first and last month it was added up from, as they were. */
interface YearlyAccounts {
  revenue: Cents;
  profit: Cents;
  months: number;
  ends: [MonthPoint, MonthPoint];
  figures: [Cents, Cents, Cents, Cents];
  /** The months of the year added up as they are, for the next to be made from them: one more, and the first less. */
  sums: [revenue: Cents, profit: Cents];
  /** What its growth makes of its price (`growthFactor`), once somebody has asked, and by which rules. */
  growth?: { by: World['pack']['params']['model']['growthFactor']; factor: number };
}

/** Kept beside the world and never saved: the figures of a year are asked for every day, and written once a month. */
const yearly = new WeakMap<Company, YearlyAccounts>();

const endsOf = ({ history }: Company): [MonthPoint, MonthPoint] => [history[Math.max(0, history.length - 12)]!, history[history.length - 1]!];

/** To be called by whoever writes a month in the accounts of the company: adds up its year once for all. */
export function noteYear(c: Company): void {
  const { history } = c, ends = endsOf(c), [first, last] = ends, before = yearly.get(c);
  // The month that is no more of the year, if the one before this was the last of a whole year added up here.
  const gone = before !== undefined && before.months >= 12 && before.ends[1] === history[history.length - 2] && before.ends[0] === history[history.length - 13] ? before.ends[0] : undefined;
  const months = Math.min(12, history.length);
  const sums: YearlyAccounts['sums'] = gone === undefined ? [sumOf(c, 'revenue', 0, months), sumOf(c, 'profit', 0, months)]
    : [before!.sums[0] + last.revenue - gone.revenue, before!.sums[1] + last.profit - gone.profit];
  yearly.set(c, {
    revenue: aYearOf(sums[0], months), profit: aYearOf(sums[1], months), months: history.length, ends,
    figures: [first.revenue, first.profit, last.revenue, last.profit], sums,
  });
}

/** The year of the company added up when its last month was written; undefined if the accounts are not those it was made from. */
function yearKnown(c: Company): YearlyAccounts | undefined {
  const known = yearly.get(c), { history } = c, months = history.length;
  if (known === undefined || known.months !== months) return undefined;
  const first = history[Math.max(0, months - 12)]!, last = history[months - 1]!, { ends, figures } = known;
  return ends[0] === first && ends[1] === last && figures[0] === first.revenue && figures[1] === first.profit && figures[2] === last.revenue && figures[3] === last.profit ? known : undefined;
}

function annual(c: Company, field: 'revenue' | 'profit'): Cents {
  return yearKnown(c)?.[field] ?? yearOf(c, field);
}

export function annualRevenue(c: Company): Cents {
  return annual(c, 'revenue');
}

/** `known`: of how many of its months, the first, if not of all. */
export function annualProfit(c: Company, known = c.history.length): Cents {
  return known === c.history.length ? annual(c, 'profit') : yearOf(c, 'profit', known);
}

/** What those at the top cost the company a month, as they are paid today: the CEO, the executives, and who is paid to sit on its board. */
export function teamPayM(w: World, c: Company, fees = seatFeesM(w, c)): Cents {
  let pay = c.ceoPayM + fees;
  for (const area in c.execs) pay += c.execs[area as ExecArea]?.salaryM ?? 0;
  return pay;
}

/** And whoever lends their face to it (faces.ts). */
export const facesPayM = ({ faces }: Pick<Company, 'faces'>): Cents => (faces === undefined ? 0 : faces.reduce((sum, { feeM, nowM = feeM }) => sum + nowM, 0));

/**
 * What the month's costs are multiplied by: the overhead for how good finance is, and
 * all of them for the course the company holds and for how good operations are. Both
 * are 1 with average people and a course of balance, when nothing has happened that is still felt and no founder saves on them.
 * Who leads it, and who looks after its product, may spend more or less by character.
 */
export function costFactors(w: World, c: Company): { onOverhead: number; onAll: number } {
  const { effects, course } = w.pack.params.team;
  const average = averageAbility(w);
  return {
    onOverhead: 1 - effects.financeOverhead * (areaSkill(w, c, 'finance') - average),
    onAll: course[c.course].costs * (1 - effects.operationsCosts * (areaSkill(w, c, 'operations') - average)) * lasting(w, c).costs * leanPart(w, c)
      * (1 + spendingPush(w, c)),
  };
}

/** The staff that the costs of a month pay for, given the pay of those at the top and what multiplied the costs. */
function staffFor(
  w: World, c: Company, { revenue, profit }: MonthPoint, pay: Cents, { onOverhead, onAll }: { onOverhead: number; onAll: number },
): number {
  const p = w.pack.params.model;
  const sector = sectorById(w.pack, c.sectorId);
  const overhead = p.overheadM[c.stage] * (1 + p.capitalOverhead * sector.capitalIntensity);
  const variable = revenue * (1 - sector.margin) * (1 - p.payrollShare);
  const beforeFactors = (revenue - profit - pay) / onAll;
  return Math.max(1, Math.round((beforeFactors - overhead * onOverhead - variable) / p.employeeCostM));
}

/**
 * The staff that month, worked back from its costs (see `monthlyCosts`); at least one
 * person. The pay of those at the top, the course and the skill of the executives are
 * taken as they are today: what they were that month is not kept, and the count is a
 * rough one. Hidden things go into it: it is for who may know them (see `staffFromOutside`).
 */
export function staffIn(w: World, c: Company, point: MonthPoint): number {
  return staffFor(w, c, point, teamPayM(w, c) + facesPayM(c), costFactors(w, c));
}

/**
 * The same count as somebody outside can make it: from the accounts of that month and
 * the stage alone, as if the company were the ordinary one of its stage: led and run
 * by average people, with the posts a company of that stage fills, each paid what the
 * stage pays, on the course such companies hold. The skill of its executives, who
 * they are, how many, what they earn and its own course never enter it, so the count
 * neither tells them nor moves on the day one of them changes. What its own team and
 * course did to the costs beyond the ordinary is read as staff: an error within the
 * one an outsider's figures already have.
 */
export function staffFromOutside(w: World, c: Company, point: MonthPoint): number {
  const { ceoPayM, execSalaryM, postsByStage, course, courseByStage } = w.pack.params.team;
  const pay = ceoPayM[c.stage] + postsByStage[c.stage] * execSalaryM[c.stage];
  return staffFor(w, c, point, pay, { onOverhead: 1, onAll: course[courseByStage[c.stage]].costs });
}

/** Multiplier on the revenue multiple; 1 when growth is nil or cannot be measured. */
function growthFactor(w: World, c: Company): number {
  const p = w.pack.params.model.growthFactor;
  // It moves once a month, and is asked for every day: of the same months as the year, it is kept with it.
  const known = 2 * p.windowMonths <= 12 ? yearKnown(c) : undefined;
  if (known === undefined) return growthNow(c, p);
  if (known.growth?.by !== p) known.growth = { by: p, factor: growthNow(c, p) };
  return known.growth.factor;
}
function growthNow(c: Company, p: World['pack']['params']['model']['growthFactor']): number {
  const n = p.windowMonths;
  if (c.history.length < 2 * n) return 1;
  const before = sumOf(c, 'revenue', n, n);
  if (before <= 0) return 1;
  const yearlyGrowth = (sumOf(c, 'revenue', 0, n) / before) ** (12 / n) - 1;
  return Math.min(p.max, Math.max(p.min, 1 + p.slope * yearlyGrowth));
}

type Young = 'idea' | 'seed' | 'early' | 'growth';
const NEXT = { idea: 'seed', seed: 'early', early: 'growth' } as const;

/**
 * Least value of the business of a young company. It rises with revenue towards that
 * of the next stage, so that nothing jumps on the day the company gets there.
 */
function floorOf(w: World, stage: Young, revenue: number): number {
  const { valuationFloor, stageGates, floorsMeet } = w.pack.params.model;
  const own = valuationFloor[stage];
  if (!floorsMeet || stage === 'growth') return own;
  const from = stage === 'early' ? stageGates.early.minRevenueY : 0;
  const to = stageGates[NEXT[stage]].minRevenueY;
  const way = to > from ? Math.min(1, Math.max(0, (revenue - from) / (to - from))) : 0;
  return own + way * (valuationFloor[NEXT[stage]] - own);
}

/** What the business goes for as one that grows: a multiple of its sales. */
function valueForSales(w: World, c: Company): number {
  const { model } = w.pack.params;
  const revenue = annualRevenue(c);
  // Only a mature company can be in decline: its floor is that of the stage it came from.
  const stage = c.stage === 'mature' || c.stage === 'decline' ? 'growth' : c.stage;
  const value = revenue * sectorById(w.pack, c.sectorId).revenueMultiple * growthFactor(w, c);
  return Math.max(value, floorOf(w, stage, revenue)) * (1 + model.sentimentOnRevenue * w.macro.sentiment);
}

/** What it goes for as an established one: a multiple of its profits. */
function valueForProfits(w: World, c: Company): number {
  const { model } = w.pack.params;
  const { revenueMultiple, ebitdaMultiple } = sectorById(w.pack, c.sectorId);
  // A loss is not worth a multiple of the loss: customers and assets are still there.
  const least = model.matureFloor * annualRevenue(c) * revenueMultiple;
  return Math.max(least, annualProfit(c) * ebitdaMultiple) * (1 + model.sentimentOnEbitda * w.macro.sentiment);
}

/**
 * Value of the business itself, before cash and debt. Who becomes mature is priced
 * for its profits little by little, not from one day to the next.
 */
function businessValue(w: World, c: Company): number {
  const { maturity } = c;
  const value =
    (maturity < 1 ? (1 - maturity) * valueForSales(w, c) : 0) +
    (maturity > 0 ? maturity * valueForProfits(w, c) : 0);
  return value * cycleOnPrice(w, c) * challengeOnPrice(w, c) * roomOnPrice(w, c);
}

/**
 * What the whole company goes for: the business, dearer or cheaper by the name it
 * has made for itself (`nameFactor`) and, once listed, by what the stock market
 * thinks of it (`marketView`), plus cash (today's, unless given) minus debt,
 * never below 0. Money in the company is worth what it is, whatever the name. This
 * is the one figure behind every price: rounds, offers, private sales, listings.
 * Of a holding, what there is under it, less its discount (`priceOfHolding`).
 */
export function trueValuation(w: World, c: Company, cash: Cents = balance(w, c.id)): Cents {
  if (isHolding(c)) return priceOfHolding(w, c, (one) => marketValue(w, one));
  return Math.max(0, Math.round(businessValue(w, c) * c.nameFactor * c.marketView) + cash - c.debt);
}

/** What one share goes for, estimates aside, rounded down, at least 1 cent. */
export function trueValuePerShare(w: World, c: Company): Cents {
  return Math.max(1, Math.floor(trueValuation(w, c) / c.sharesOutstanding));
}

/** What the whole company goes for: the market price if listed, or else the true value. */
export function marketValue(w: World, c: Company): Cents {
  return c.listed && c.price !== null ? c.price * c.sharesOutstanding : trueValuation(w, c);
}
