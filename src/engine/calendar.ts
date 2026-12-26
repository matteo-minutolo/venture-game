/** Day index <-> Gregorian date. Day 0 = 2000-01-01. */
import type { Day } from './types';

const DAY_MS = 86_400_000;
const EPOCH_MS = Date.UTC(2000, 0, 1);

export function isoFromDay(d: Day): string {
  return new Date(EPOCH_MS + d * DAY_MS).toISOString().slice(0, 10);
}

/** Parses `YYYY-MM-DD`; throws if it is not a real date. */
export function dayFromIso(iso: string): Day {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (match) {
    const day = (Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) - EPOCH_MS) / DAY_MS;
    // Date.UTC rolls 30 February over into March: reject what does not round-trip.
    if (isoFromDay(day) === iso) return day;
  }
  throw new RangeError(`Invalid date: ${iso}`);
}

/** From 1 March of the year 0 to the first day of the game's calendar. */
const DAYS_BEFORE = 730_425;
/** In 400 years, after which the calendar begins again; in 100, in 4 and in 1, without the leap day that may end them. */
const [IN_400, IN_100, IN_4, IN_1] = [146_097, 36_524, 1_460, 365];

/**
 * Asked for some millions of times while a world is made: worked out in whole numbers, as `Date` would and without making one. Years are
 * counted from March, so that a leap day is the last of its year.
 */
export function ymd(d: Day): { y: number; m: number; d: number } {
  const days = d + DAYS_BEFORE;
  const cycle = Math.floor(days / IN_400);
  const left = days - cycle * IN_400;
  const year = Math.floor((left - Math.floor(left / IN_4) + Math.floor(left / IN_100) - Math.floor(left / (IN_400 - 1))) / IN_1);
  const ofYear = left - (IN_1 * year + Math.floor(year / 4) - Math.floor(year / 100));
  const fromMarch = Math.floor((5 * ofYear + 2) / 153);
  const m = fromMarch < 10 ? fromMarch + 3 : fromMarch - 9;
  return { y: 400 * cycle + year + (m <= 2 ? 1 : 0), m, d: ofYear - Math.floor((153 * fromMarch + 2) / 5) + 1 };
}

export function isMonthStart(d: Day): boolean {
  return ymd(d).d === 1;
}

export function isQuarterStart(d: Day): boolean {
  const date = ymd(d);
  return date.d === 1 && date.m % 3 === 1;
}

export function isYearStart(d: Day): boolean {
  const date = ymd(d);
  return date.d === 1 && date.m === 1;
}

/** The first day of the quarter `d` falls in. */
export function quarterStart(d: Day): Day {
  const { y, m } = ymd(d);
  return (Date.UTC(y, m - 1 - ((m - 1) % 3), 1) - EPOCH_MS) / DAY_MS;
}

/** The first day of the first quarter that starts after `d`. */
export function nextQuarterStart(d: Day): Day {
  const { y, m } = ymd(d);
  return (Date.UTC(y, m + 2 - ((m - 1) % 3), 1) - EPOCH_MS) / DAY_MS;
}

/** The same day of the month `n` months later (or earlier); the last day where that month is too short. */
export function addMonths(day: Day, n: number): Day {
  const { y, m, d } = ymd(day);
  const lastOfMonth = new Date(Date.UTC(y, m + n, 0)).getUTCDate();
  return (Date.UTC(y, m - 1 + n, Math.min(d, lastOfMonth)) - EPOCH_MS) / DAY_MS;
}

/** Completed years from a to b (an age); negative if b is before a. */
export function yearsBetween(a: Day, b: Day): number {
  if (b < a) return 0 - yearsBetween(b, a);
  const from = ymd(a);
  const to = ymd(b);
  const beforeAnniversary = to.m < from.m || (to.m === from.m && to.d < from.d);
  return to.y - from.y - (beforeAnniversary ? 1 : 0);
}

/** Completed months from a to b; negative if b is before a. */
export function monthsBetween(a: Day, b: Day): number {
  if (b < a) return 0 - monthsBetween(b, a);
  const from = ymd(a);
  const to = ymd(b);
  return (to.y - from.y) * 12 + to.m - from.m - (to.d < from.d ? 1 : 0);
}
