import { describe, expect, it } from 'vitest';
import {
  addMonths, dayFromIso, isMonthStart, isoFromDay, isQuarterStart, isYearStart, monthsBetween,
  yearsBetween, ymd,
} from '../../src/engine/calendar';

describe('calendar', () => {
  it('calendar round-trips incl. leap years', () => {
    expect(isoFromDay(dayFromIso('2027-01-01'))).toBe('2027-01-01');
    expect(dayFromIso('2028-03-01') - dayFromIso('2028-02-28')).toBe(2);
    expect(isQuarterStart(dayFromIso('2027-04-01'))).toBe(true);
  });

  it('counts days from 2000-01-01, also backwards', () => {
    expect(dayFromIso('2000-01-01')).toBe(0);
    expect(dayFromIso('1999-12-31')).toBe(-1);
    expect(isoFromDay(-1)).toBe('1999-12-31');
    expect(ymd(dayFromIso('1965-07-09'))).toEqual({ y: 1965, m: 7, d: 9 });
  });

  it('rejects strings that are not real dates', () => {
    expect(() => dayFromIso('2027-02-29')).toThrow();
    expect(() => dayFromIso('2027-13-01')).toThrow();
    expect(() => dayFromIso('01/01/2027')).toThrow();
  });

  it('recognises month, quarter and year starts', () => {
    expect(isMonthStart(dayFromIso('2027-02-01'))).toBe(true);
    expect(isMonthStart(dayFromIso('2027-02-02'))).toBe(false);
    expect(isQuarterStart(dayFromIso('2027-02-01'))).toBe(false);
    expect(isQuarterStart(dayFromIso('2027-10-01'))).toBe(true);
    expect(isYearStart(dayFromIso('2028-01-01'))).toBe(true);
    expect(isYearStart(dayFromIso('2028-04-01'))).toBe(false);
  });

  it('counts completed years between two days', () => {
    const born = dayFromIso('2000-06-15');
    expect(yearsBetween(born, dayFromIso('2027-06-14'))).toBe(26);
    expect(yearsBetween(born, dayFromIso('2027-06-15'))).toBe(27);
    expect(yearsBetween(dayFromIso('2027-06-15'), born)).toBe(-27);
    expect(yearsBetween(born, born)).toBe(0);
    const leap = dayFromIso('2028-02-29');
    expect(yearsBetween(leap, dayFromIso('2029-02-28'))).toBe(0);
    expect(yearsBetween(leap, dayFromIso('2029-03-01'))).toBe(1);
  });

  it('counts completed months between two days', () => {
    const from = dayFromIso('2027-01-15');
    expect(monthsBetween(from, from)).toBe(0);
    expect(monthsBetween(from, dayFromIso('2027-02-14'))).toBe(0);
    expect(monthsBetween(from, dayFromIso('2027-02-15'))).toBe(1);
    expect(monthsBetween(from, dayFromIso('2029-03-20'))).toBe(26);
    expect(monthsBetween(dayFromIso('2027-02-15'), from)).toBe(-1);
  });

  it('adds and takes away months, keeping the day where it exists', () => {
    const later = (iso: string, n: number) => isoFromDay(addMonths(dayFromIso(iso), n));
    expect(later('2027-01-01', -24)).toBe('2025-01-01');
    expect(later('2027-11-15', 3)).toBe('2028-02-15');
    expect(later('2027-03-31', -1)).toBe('2027-02-28');
    expect(later('2028-01-31', 1)).toBe('2028-02-29');
    expect(later('2001-05-10', -480)).toBe('1961-05-10');
    expect(later('2027-05-31', 0)).toBe('2027-05-31');
  });
});

it('says of every day of eight centuries what a date does', () => {
  for (let day = -150_000; day <= 150_000; day++) {
    const date = new Date(Date.UTC(2000, 0, 1) + day * 86_400_000);
    const { y, m, d } = ymd(day);
    if (y !== date.getUTCFullYear() || m !== date.getUTCMonth() + 1 || d !== date.getUTCDate()) throw new Error(`day ${day}: ${y}-${m}-${d}`);
  }
});
