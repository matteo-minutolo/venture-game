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

export function ymd(d: Day): { y: number; m: number; d: number } {
  const date = new Date(EPOCH_MS + d * DAY_MS);
  return { y: date.getUTCFullYear(), m: date.getUTCMonth() + 1, d: date.getUTCDate() };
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
