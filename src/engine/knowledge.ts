/**
 * What an observer knows about a company: ranges for outsiders, exact figures
 * for shareholders and, a quarter late, for everyone once it is listed. Looking
 * changes nothing: the errors come from `hash01`, never from `world.rng`.
 */
import { quarterStart, yearsBetween, ymd } from './calendar';
import { stake } from './captable';
import { balance } from './ledger';
import { hash01 } from './rng';
import { WORLD } from './types';
import type { Access, Cents, Company, Day, Estimate, Field, Id, Trend, World } from './types';
import { annualProfit, annualRevenue, revenueByYear, trueValuation } from './valuation';

/** Position of each field in the hash behind its error. */
const FIELD_INDEX: Record<Field, number> = { revenueY: 0, profitY: 1, cash: 2, valuation: 3 };
const WHAT_INDEX = { quality: 0, ceo: 1 } as const;
/** In the place of a field in the hash behind the error of a trend, apart from all of them. */
const TREND_INDEX = 4;
/**
 * How close an observer looks. Each level draws its own errors: were they shared,
 * comparing the ranges of two levels would give the truth away.
 */
const LEVEL = { outsider: 0, holder: 1, seniorHolder: 2 } as const;
/** How far the centre of a range strays, as a part of its error; below 1, so the truth stays in. */
const CENTRE_REACH = 0.9;
/** Error of a holder's valuation of a private company. */
const HOLDER_VALUATION_ERROR = 0.1;
/** Skill of a CEO nobody knows about. */
const AVERAGE_SKILL = 0.5;
/** Years as holder after which stars get sharper, and by how much. */
const SENIORITY_YEARS = 3;
const SENIORITY_GAIN = 0.5;
/** Stars are never sharper than this. */
const MIN_STARS_HALF_WIDTH = 0.5;
/** The centre of a star range strays at most its half-width minus this, so the truth stays in. */
const STARS_MARGIN = 0.25;

export function accessOf(_w: World, observerId: Id, c: Company): Access {
  if ((c.shares[observerId] ?? 0) > 0) return 'holder';
  return c.listed ? 'listed' : 'outsider';
}

function exactly(value: Cents): Estimate {
  return { low: value, high: value, exact: true };
}

function truthOf(w: World, c: Company, f: Field): Cents {
  switch (f) {
    case 'revenueY':
      return annualRevenue(c);
    case 'profitY':
      return annualProfit(c);
    case 'cash':
      return balance(w, c.id);
    case 'valuation':
      return trueValuation(w, c);
  }
}

/** Counts quarters: year × 4, plus 0 for January to March up to 3 for October to December. */
function quarterIndex(d: Day): number {
  const { y, m } = ymd(d);
  return y * 4 + Math.floor((m - 1) / 3);
}

/** The figure as of the last quarter start, or today's if nothing had been recorded by then. */
function published(w: World, c: Company, f: Exclude<Field, 'valuation'>): Cents {
  const cutoff = quarterStart(w.day);
  const past = { ...c, history: c.history.filter((p) => p.day <= cutoff) };
  const last = past.history.at(-1);
  if (last === undefined) return truthOf(w, c, f);
  return f === 'cash' ? last.cash : truthOf(w, past, f);
}

/**
 * A range from centre / (1 + error) to centre × (1 + error), where the centre is
 * the truth's magnitude times (1 + error) raised to a stable power within
 * ±`CENTRE_REACH`. It always contains the truth, and its width depends on the
 * centre alone, so the truth cannot be worked out from its ends.
 */
function blurred(
  w: World,
  observerId: Id,
  c: Company,
  f: Field,
  level: number,
  error: number,
  known?: Cents,
): Estimate {
  const truth = known ?? truthOf(w, c, f);
  if (truth === 0) return { low: 0, high: 0, exact: false };

  const draw = hash01(w.seed, observerId, c.id, FIELD_INDEX[f], quarterIndex(w.day), level);
  const u = 2 * draw - 1;
  const spread = 1 + error;
  const centre = Math.abs(truth) * spread ** (CENTRE_REACH * u);
  const near = centre / spread;
  const far = centre * spread;

  // Rounded outwards. Adding 0 turns the -0 that rounding up can give into 0.
  const [low, high] = truth > 0 ? [near, far] : [-far, -near];
  return { low: Math.floor(low), high: Math.ceil(high) + 0, exact: false };
}

/**
 * What the observer can tell about one figure of the company, in cents. `truth`
 * is the figure itself, for who has just worked it out and asks for many
 * observers in a row: it saves working it out again, and changes nothing.
 */
export function estimate(w: World, observerId: Id, c: Company, f: Field, truth?: Cents): Estimate {
  const access = accessOf(w, observerId, c);
  if (access === 'outsider') {
    const error = w.pack.params.knowledge.outsiderFinancialError;
    return blurred(w, observerId, c, f, LEVEL.outsider, error, truth);
  }
  if (f === 'valuation') {
    // The market tells everyone what a listed company is worth.
    if (c.listed && c.price !== null) return exactly(c.price * c.sharesOutstanding);
    return blurred(w, observerId, c, f, LEVEL.holder, HOLDER_VALUATION_ERROR, truth);
  }
  return exactly(access === 'holder' ? truthOf(w, c, f) : published(w, c, f));
}

/**
 * How the company's revenue is going, year on year, as a class and never as a
 * figure; null for a company without two years of sales to compare. Shareholders
 * read it in the accounts of today, everybody else in those of the last quarter
 * start. Of a private company an outsider has only an impression of them, which may
 * be off by `outsiderError` either way: it is drawn once a year for each company,
 * apart from every other draw, and is the same for the player and everybody else
 * outside, so that asking again, or comparing two views, sharpens nothing.
 */
export function growthTrend(w: World, observerId: Id, c: Company): Trend | null {
  const access = accessOf(w, observerId, c);
  const cutoff = quarterStart(w.day);
  const years = revenueByYear(access === 'holder' ? c.history : c.history.filter((p) => p.day <= cutoff));
  if (years === null) return null;
  const { boom, growing, shrinking, outsiderError } = w.pack.params.knowledge.trend;
  let seen = years.last / years.before;
  if (access === 'outsider') {
    const eyes = observerId === w.playerId ? WORLD : observerId;
    const u = 2 * hash01(w.seed, eyes, c.id, TREND_INDEX, ymd(w.day).y, LEVEL.outsider) - 1;
    seen *= (1 + outsiderError) ** u;
  }
  if (seen >= 1 + boom) return 'boom';
  if (seen >= 1 + growing) return 'growing';
  return seen <= 1 + shrinking ? 'shrinking' : 'flat';
}

/** Whether the holder's stake is enough to see the company's stars from within. */
export function seesFromWithin(w: World, holderId: Id, companyId: Id): boolean {
  const held = stake(w, companyId, holderId);
  return held > 0 && held >= w.pack.params.knowledge.holderStarsMinStake;
}

/** The day from which the holder has seen the company from within; of others than the player, since they hold shares. */
function insiderSince(w: World, holderId: Id, companyId: Id): Day | undefined {
  return holderId === w.playerId
    ? w.player?.insiderSince[companyId]
    : w.heldSince[`${holderId}:${companyId}`];
}

/** How sharply the observer sees stars: a token holding is not enough to see them from within. */
function starsSight(w: World, observerId: Id, c: Company): { level: number; half: number } {
  const { holderStarsHalfWidth, outsiderStarsHalfWidth } = w.pack.params.knowledge;
  let level: number = LEVEL.outsider;
  let half = outsiderStarsHalfWidth;
  if (seesFromWithin(w, observerId, c.id)) {
    level = LEVEL.holder;
    half = holderStarsHalfWidth;
    const since = insiderSince(w, observerId, c.id);
    if (since !== undefined && yearsBetween(since, w.day) >= SENIORITY_YEARS) {
      level = LEVEL.seniorHolder;
      half -= SENIORITY_GAIN;
    }
  }
  return { level, half: Math.max(MIN_STARS_HALF_WIDTH, half) };
}

const toHalfStars = (x: number) => Math.round(x * 2) / 2;
const onScale = (x: number) => Math.min(5, Math.max(1, x));

/** The middle of the scale of stars. */
export const AVERAGE_STARS = 3;

/** Yearly revenue of a company entering the growth stage, for packs that do not say otherwise. */
const REPUTATION_FADES_FROM = 2_000_000_00;

/**
 * How much the reputation still counts, from 1 for a small company to 0 for one
 * large enough to be listed: by then the accounts speak for themselves, and shares
 * go for the same before and after the listing. It falls evenly with the order of
 * magnitude of revenue, so that there is no day on which the price jumps.
 */
function reputationWeight(w: World, c: Company): number {
  if (c.listed || c.stage === 'mature' || c.stage === 'decline') return 0;
  const { ipoMinRevenueY, model } = w.pack.params;
  const revenue = annualRevenue(c);
  if (revenue >= ipoMinRevenueY) return 0;
  const from = model.reputation.fadesFromRevenueY ?? REPUTATION_FADES_FROM;
  if (revenue <= from) return 1;
  return Math.log(ipoMinRevenueY / revenue) / Math.log(ipoMinRevenueY / from);
}

/**
 * How dear private shares of the company are for what everybody sees of it: 1 for
 * average stars, more for a good reputation, always 1 for a listed company or one
 * large enough to be. It follows the public stars, never the truth, so the market
 * pays too much for some companies and too little for others.
 */
export function reputationFactor(w: World, c: Company): number {
  const weight = reputationWeight(w, c);
  if (weight === 0) return 1;
  const { perQualityStar, perCeoStar, band: [min, max] } = w.pack.params.model.reputation;
  const above = (what: 'quality' | 'ceo') => {
    const { low, high } = stars(w, WORLD, c, what);
    return (low + high) / 2 - AVERAGE_STARS;
  };
  const factor = 1 + perQualityStar * above('quality') + perCeoStar * above('ceo');
  return 1 + weight * (Math.min(max, Math.max(min, factor)) - 1);
}

/** Whether the stars everybody sees still change what the company's shares go for. */
export function nameCounts(w: World, c: Company): boolean {
  const { perQualityStar, perCeoStar } = w.pack.params.model.reputation;
  return perQualityStar + perCeoStar > 0 && reputationWeight(w, c) > 0;
}

/**
 * What the observer can tell the whole company would go for: its market price if
 * listed, or else their estimate of the business, dearer or cheaper by its
 * reputation. This is what buyers and sellers of private shares go by.
 */
export function estimateMarketValue(w: World, observerId: Id, c: Company): Estimate {
  const { low, high, exact } = estimate(w, observerId, c, 'valuation');
  const factor = reputationFactor(w, c);
  if (factor === 1) return { low, high, exact };
  return { low: Math.floor(low * factor), high: Math.ceil(high * factor), exact };
}

/** The company's quality or its CEO's skill as a range of 1 to 5 stars, at least one star wide. */
export function stars(
  w: World,
  observerId: Id,
  c: Company,
  what: 'quality' | 'ceo',
): { low: number; high: number } {
  const value = what === 'quality' ? c.quality : (w.persons[c.ceoId]?.skill ?? AVERAGE_SKILL);
  const { level, half } = starsSight(w, observerId, c);
  // What the player sees from outside is what everybody sees: a second draw would sharpen it.
  const eyes = level === LEVEL.outsider && observerId === w.playerId ? WORLD : observerId;
  // An opinion lasts: drawn again from time to time, it would give the truth away
  // to whoever remembers, and prices that follow it would jump for no reason.
  const subject = what === 'quality' ? c.id : c.ceoId;
  const u = 2 * hash01(w.seed, eyes, c.id, WHAT_INDEX[what], subject, level) - 1;
  const centre = 1 + 4 * value + u * (half - STARS_MARGIN);

  // Rounding moves an end by 0.25 at most, so the truth stays inside.
  let low = onScale(toHalfStars(centre - half));
  const high = onScale(Math.max(toHalfStars(centre + half), low + 1));
  low = Math.min(low, high - 1);
  return { low, high };
}
