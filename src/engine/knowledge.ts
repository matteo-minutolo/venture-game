/**
 * What an observer knows about a company: ranges for outsiders, exact figures
 * for shareholders and, a quarter late, for everyone once it is listed. Looking
 * changes nothing: the errors come from `hash01`, never from `world.rng`.
 */
import { dayFromIso, yearsBetween, ymd } from './calendar';
import { balance } from './ledger';
import { hash01 } from './rng';
import type { Access, Cents, Company, Day, Estimate, Field, Id, World } from './types';
import { annualProfit, annualRevenue, trueValuation } from './valuation';

/** Position of each field in the hash behind its error. */
const FIELD_INDEX: Record<Field, number> = { revenueY: 0, profitY: 1, cash: 2, valuation: 3 };
const WHAT_INDEX = { quality: 0, ceo: 1 } as const;
/** How far the centre of an outsider's range strays, as a part of its half-width. */
const OUTSIDER_SHIFT = 0.8;
/** Half-width, and largest shift of the centre, of a holder's valuation of a private company. */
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

/** The figure as of the last quarter start, or today's if nothing had been recorded by then. */
function published(w: World, c: Company, f: Exclude<Field, 'valuation'>): Cents {
  const { y, m } = ymd(w.day);
  const month = String(m - ((m - 1) % 3)).padStart(2, '0');
  const quarterStart: Day = dayFromIso(`${y}-${month}-01`);
  const past = { ...c, history: c.history.filter((p) => p.day <= quarterStart) };
  const last = past.history.at(-1);
  if (last === undefined) return truthOf(w, c, f);
  return f === 'cash' ? last.cash : truthOf(w, past, f);
}

/**
 * A range of `halfWidth` around the truth moved by a stable error of at most
 * `maxShift`, both as fractions of the truth. It always contains the truth.
 */
function blurred(
  w: World,
  observerId: Id,
  c: Company,
  f: Field,
  maxShift: number,
  halfWidth: number,
): Estimate {
  const truth = truthOf(w, c, f);
  if (truth === 0) return { low: 0, high: 0, exact: false };

  const { y, m } = ymd(w.day);
  const quarterIndex = y * 4 + Math.floor((m - 1) / 3);
  const u = 2 * hash01(w.seed, observerId, c.id, FIELD_INDEX[f], quarterIndex) - 1;
  const centre = truth * (1 + maxShift * u);
  const half = halfWidth * Math.abs(truth);

  let low = Math.min(truth, Math.floor(centre - half));
  if (f === 'revenueY' || f === 'valuation') low = Math.max(0, low);
  // Adding 0 turns the -0 that rounding up can give into 0.
  const high = Math.max(truth, Math.ceil(centre + half)) + 0;
  return { low, high, exact: false };
}

/** What the observer can tell about one figure of the company, in cents. */
export function estimate(w: World, observerId: Id, c: Company, f: Field): Estimate {
  const access = accessOf(w, observerId, c);
  if (access === 'outsider') {
    const error = w.pack.params.knowledge.outsiderFinancialError;
    return blurred(w, observerId, c, f, OUTSIDER_SHIFT * error, error);
  }
  if (f === 'valuation') {
    // The market tells everyone what a listed company is worth.
    if (c.listed && c.price !== null) return exactly(c.price * c.sharesOutstanding);
    return blurred(w, observerId, c, f, HOLDER_VALUATION_ERROR, HOLDER_VALUATION_ERROR);
  }
  return exactly(access === 'holder' ? truthOf(w, c, f) : published(w, c, f));
}

function starsHalfWidth(w: World, observerId: Id, c: Company): number {
  const { holderStarsHalfWidth, outsiderStarsHalfWidth } = w.pack.params.knowledge;
  let half = outsiderStarsHalfWidth;
  if (accessOf(w, observerId, c) === 'holder') {
    half = holderStarsHalfWidth;
    const since = w.heldSince[`${observerId}:${c.id}`];
    if (since !== undefined && yearsBetween(since, w.day) >= SENIORITY_YEARS) {
      half -= SENIORITY_GAIN;
    }
  }
  return Math.max(MIN_STARS_HALF_WIDTH, half);
}

const toHalfStars = (x: number) => Math.round(x * 2) / 2;
const onScale = (x: number) => Math.min(5, Math.max(1, x));

/** The company's quality or its CEO's skill as a range of 1 to 5 stars, at least one star wide. */
export function stars(
  w: World,
  observerId: Id,
  c: Company,
  what: 'quality' | 'ceo',
): { low: number; high: number } {
  const value = what === 'quality' ? c.quality : (w.persons[c.ceoId]?.skill ?? AVERAGE_SKILL);
  const half = starsHalfWidth(w, observerId, c);
  const u = 2 * hash01(w.seed, observerId, c.id, WHAT_INDEX[what], ymd(w.day).y) - 1;
  const centre = 1 + 4 * value + u * (half - STARS_MARGIN);

  // Rounding moves an end by 0.25 at most, so the truth stays inside.
  let low = onScale(toHalfStars(centre - half));
  const high = onScale(Math.max(toHalfStars(centre + half), low + 1));
  low = Math.min(low, high - 1);
  return { low, high };
}
