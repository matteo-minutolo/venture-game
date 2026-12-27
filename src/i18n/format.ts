/** Numbers, money and dates the Italian way: dots for thousands, a comma for decimals. */
import type { Cents, Estimate } from '../engine/types';
import { it } from './it';

const { currency, units, months } = it.format;
/** Holds an amount together at the end of a line. */
const NBSP = '\u00a0';
const EUR = `${currency}${NBSP}`;
/** Between two amounts that are whole each on its own: a line may end after it. */
const DASH = `${NBSP}– `;

interface Unit {
  /** In cents. */
  size: number;
  name: string;
}

const EURO = 100;
/** Not written. */
const ONE: Unit = { size: EURO, name: '' };
const THOUSAND: Unit = { size: 1e3 * EURO, name: units.thousand };
const MILLION: Unit = { size: 1e6 * EURO, name: units.million };
const BILLION: Unit = { size: 1e9 * EURO, name: units.billion };

/** From here on, single amounts are written in millions or billions. */
const COMPACT_FROM = 10 * MILLION.size;
/** Below this, amounts keep their cents. */
const WITH_CENTS_BELOW = 1000 * EURO;

/** The size of a number; its sign is put by the caller. */
function digits(x: number, decimals: number): string {
  const [whole, fraction] = Math.abs(x).toFixed(decimals).split('.') as [string, string?];
  const grouped = whole.replace(/\B(?=(\d{3})+$)/g, '.');
  return fraction === undefined ? grouped : `${grouped},${fraction}`;
}

const sign = (x: number) => (x < 0 ? '−' : '');

export function fmtNumber(x: number): string {
  const rounded = Math.round(x);
  return sign(rounded) + digits(rounded, 0);
}

/** The largest unit the amount fills, or null if below one thousand. */
function unitOf(c: Cents): Unit | null {
  const size = Math.abs(c);
  // 999,96 mln would round to 1.000,0 mln.
  if (size >= 0.99995 * BILLION.size) return BILLION;
  if (size >= 0.9995 * MILLION.size) return MILLION;
  return size >= THOUSAND.size ? THOUSAND : null;
}

export function fmtMoney(c: Cents): string {
  const size = Math.abs(c);
  if (size >= COMPACT_FROM) {
    const unit = unitOf(c)!;
    return `${sign(c)}${EUR}${digits(c / unit.size, 1)}${NBSP}${unit.name}`;
  }
  const decimals = size < WITH_CENTS_BELOW && size % EURO !== 0 ? 2 : 0;
  return `${sign(c)}${EUR}${digits(c / EURO, decimals)}`;
}

/** An amount in as few letters as say it, without the currency, where the head of the column has it: 4,3 mln. */
export function fmtShortMoney(c: Cents): string {
  const unit = unitOf(c) ?? ONE, size = Math.abs(c) / unit.size;
  const text = digits(size, unit === THOUSAND || unit === ONE || size >= 99.95 ? 0 : 1);
  return `${sign(c)}${text}${unit === ONE ? '' : `${NBSP}${unit.name}`}`;
}

/** To the cent, whatever the size: for amounts the player is about to agree to. */
export function fmtExactMoney(c: Cents): string {
  return `${sign(c)}${EUR}${digits(c / EURO, c % EURO === 0 ? 0 : 2)}`;
}

/** What somebody is paid, or what something costs, a month: to the euro, for its cents come from a percentage and say nothing. */
export const fmtPay = (c: Cents): string => fmtExactMoney(Math.round(c / 100) * 100);

/** Without the currency, for the axis of a chart. */
export function fmtAxisMoney(c: Cents): string {
  const unit = unitOf(c);
  const value = c / (unit?.size ?? EURO);
  const decimals = Number.isInteger(Number(value.toFixed(1))) ? 0 : 1;
  return `${sign(c)}${digits(value, decimals)}${unit === null ? '' : ` ${unit.name}`}`;
}

const MAX_DECIMALS = 2;
/** Rounding may move the end of a range by this much of itself; more would mislead. */
const MAX_SHIFT = 0.1;

/** The amount in the unit with as few decimals as say it faithfully. */
function faithful(size: Cents, unit: Unit, from: number): { decimals: number; ok: boolean } {
  const value = size / unit.size;
  for (let decimals = from; decimals <= MAX_DECIMALS; decimals++) {
    if (Math.abs(Number(value.toFixed(decimals)) - value) <= MAX_SHIFT * value) {
      return { decimals, ok: true };
    }
  }
  return { decimals: MAX_DECIMALS, ok: false };
}

/** Sizes of 100 units and more, and all thousands, need no decimals; a few euros need their cents. */
function fewestDecimals(size: Cents, unit: Unit): number {
  if (size >= 100 * unit.size || unit === THOUSAND) return 0;
  return unit === ONE ? 2 : 1;
}

/** How an end of a range is written. */
interface Precision {
  unit: Unit;
  decimals: number;
}

/**
 * Two sizes, the first no larger, in the unit of the second unless that would mislead.
 * With `extra`, so many decimals more than needed. `ends` is null where one figure is written.
 */
function sizeRange(small: Cents, large: Cents, extra = 0): { text: string; ends: [Precision, Precision] | null } {
  const unit = unitOf(large) ?? ONE;
  const smallUnit = unitOf(small) ?? ONE;
  const write = (size: Cents, u: Unit, decimals: number) =>
    size === 0 ? '0' : digits(size / u.size, decimals);
  const named = (text: string, u: Unit) => (u === ONE ? text : `${text}${NBSP}${u.name}`);

  const fewest = fewestDecimals(large, unit);
  if (smallUnit !== unit && faithful(small, unit, fewest).decimals > fewest) {
    const own = (size: Cents, u: Unit): Precision =>
      ({ unit: u, decimals: faithful(size, u, fewestDecimals(size, u)).decimals + extra });
    const ends: [Precision, Precision] = [own(small, smallUnit), own(large, unit)];
    const [from, to] = [small, large].map((size, i) => named(write(size, ends[i]!.unit, ends[i]!.decimals), ends[i]!.unit));
    return { text: `${EUR}${from}${DASH}${to}`, ends };
  }
  const start = Math.max(
    faithful(small, unit, fewest).decimals,
    faithful(large, unit, fewest).decimals,
  );
  for (let decimals = start; decimals <= MAX_DECIMALS; decimals++) {
    if (write(small, unit, decimals) !== write(large, unit, decimals)) {
      const end = { unit, decimals: decimals + extra };
      const [from, to] = [write(small, unit, end.decimals), write(large, unit, end.decimals)];
      return { text: `${EUR}${named(`${from}–${to}`, unit)}`, ends: [end, end] };
    }
  }
  return { text: `${it.format.about}${fmtMoney(large)}`, ends: null };
}

/** An exact figure as a value, any other as a range, or as "about" where its ends look the same. */
export function fmtEstimate(e: Estimate, kind: 'money' | 'number'): string {
  const one = kind === 'money' ? fmtMoney : fmtNumber;
  if (e.exact || (e.low === 0 && e.high === 0)) return one(e.low);
  const [low, high] = [one(e.low), one(e.high)];
  if (e.low === e.high || (kind === 'number' && low === high)) return `${it.format.about}${low}`;
  if (kind === 'number') return `${low}–${high}`;
  if (e.low < 0 && e.high > 0) return `${low}${DASH}${high}`;
  // A loss is written by its size: from the smallest to the largest.
  return e.low < 0 ? withMinus(sizeRange(-e.high, -e.low).text) : sizeRange(e.low, e.high).text;
}

/** As many more decimals as can ever be needed to tell two amounts apart. */
const MAX_EXTRA = 4;

/**
 * The estimate next to the price it judges. Where rounding would show the price on or inside
 * a range that the verdict says it is out of, the range has one more decimal, or as many as it takes.
 */
export function fmtEstimateOfOffer(e: Estimate, offer: { agreed: Cents; verdict: 'below' | 'within' | 'above' }): string {
  const { agreed, verdict } = offer;
  if (verdict === 'within' || e.exact || e.low < 0 || e.low === e.high) return fmtEstimate(e, 'money');
  const rounded = (size: Cents, { unit, decimals }: Precision) => Number((size / unit.size).toFixed(decimals));
  const looksWrong = ([low, high]: [Precision, Precision]) =>
    verdict === 'below' ? rounded(agreed, low) >= rounded(e.low, low) : rounded(agreed, high) <= rounded(e.high, high);
  let range = sizeRange(e.low, e.high);
  for (let extra = 1; extra <= MAX_EXTRA && range.ends !== null && looksWrong(range.ends); extra++) {
    range = sizeRange(e.low, e.high, extra);
  }
  return range.text;
}

/** The sign goes before the currency, after "about", and on both ends if each has its own unit. */
const withMinus = (range: string) =>
  range.replace(currency, `−${currency}`).replace(DASH, `${DASH}−${EUR}`);

/** `x` is a fraction: 0.042 is 4,2%. */
export function fmtPct(x: number): string {
  if (x > 0 && x < 0.0005) return '<0,1%';
  return `${sign(x)}${digits(x * 100, 1)}%`;
}

/** A number of stars, by halves: «3», «2,5». */
export const fmtStars = (stars: number): string => String(stars).replace('.', ',');

/** A percentage already written, with its article: «il 26%», «l’1,2%», «l’80%», «lo 0,5%», «meno dello 0,1%». */
export const withArticle = (text: string): string =>
  (text.startsWith('<') ? `meno dello ${text.slice(1)}` : text.startsWith('0') ? `lo ${text}` : `${/^(1[,%]|8|11[,%])/.test(text) ? 'l’' : 'il '}${text}`);

/** A percentage with its article: «l’1%», «il 10%», «l’80%», «lo 0,25%». */
export function fmtPctWithArticle(x: number): string {
  if (x < 0.01) return `lo ${fmtStake(x)}`;
  const n = Math.round(x * 100);
  return `${[1, 8, 11].includes(n) || (n >= 80 && n < 90) ? 'l’' : 'il '}${n}%`;
}

/**
 * A part of a company; small ones, common for the player, with two decimals. The lines
 * that count for a shareholder are whole numbers (10% to propose, 20% for a seat, 50% for
 * the majority): a stake just below one is never rounded up to it, so 19,95% reads
 * 19,9% and not 20,0%.
 */
export function fmtStake(x: number): string {
  if (x === 0) return '0%';
  if (x < 0.0001) return '<0,01%';
  const decimals = x < 0.01 ? 2 : 1;
  const [pct, unit] = [x * 100, 10 ** decimals];
  const rounded = Math.round(pct * unit) / unit;
  // The tiny margin keeps a stake that is exactly on the line there, whatever the division made of it.
  const below = Number.isInteger(rounded) && pct < rounded - 1e-9;
  return `${digits(below ? Math.floor(pct * unit) / unit : rounded, decimals)}%`;
}

/** A number of shares, in words that agree with it. */
export function fmtShares(n: number): string {
  return n === 1 ? it.format.shareOne : it.format.shareMany.replace('{n}', fmtNumber(n));
}

/** A gain or loss as a fraction of the cost, always with its sign. */
export function fmtGain(e: Estimate): string {
  const one = (x: number) => {
    const text = digits(x * 100, e.exact ? 1 : 0);
    if (Number(text.replace(/\D/g, '')) === 0) return `${text}%`;
    return `${x < 0 ? '−' : '+'}${text}%`;
  };
  const [low, high] = [one(e.low), one(e.high)];
  return low === high ? low : `${low} – ${high}`;
}

/** A fraction as a percentage that always says which way it goes: +20,0%. */
export function fmtSignedPct(x: number): string {
  const text = digits(x * 100, Math.abs(x) >= 10 ? 0 : 1);
  if (Number(text.replace(/\D/g, '')) === 0) return `${text}%`;
  return `${x < 0 ? '−' : '+'}${text}%`;
}

/** Average days in a month. */
const MONTH_DAYS = 30.44;

/** How long something has lasted, from its days: 2 anni e 3 mesi. */
export function fmtHeld(days: number): string {
  const f = it.format;
  const count = (n: number, one: string, many: string) => (n === 1 ? one : many.replace('{n}', fmtNumber(n)));
  const months = Math.floor(days / MONTH_DAYS);
  if (days <= 0) return f.heldToday;
  if (months === 0) return count(days, f.daysOne, f.days);
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const monthsText = count(rest, f.monthsOne, f.monthsMany);
  if (years === 0) return monthsText;
  const yearsText = count(years, f.yearsOne, f.yearsMany);
  return rest === 0 ? yearsText : f.yearsAndMonths.replace('{years}', yearsText).replace('{months}', monthsText);
}

/** A number of months in words: 1 mese, 2 mesi, 1,5 mesi. */
export function fmtMonths(n: number): string {
  const f = it.format;
  if (n === 1) return f.monthsOne;
  return f.monthsMany.replace('{n}', Number.isInteger(n) ? fmtNumber(n) : sign(n) + digits(n, 1));
}

const inWords = new Intl.ListFormat('it', { type: 'conjunction' });

/** Names in a sentence: Ada, Bea e Ugo; «ed» before a name that begins with an e, as in Ada ed Elio. */
export function fmtNames(names: string[]): string {
  const last = names.at(-1);
  const text = inWords.format(names);
  if (names.length < 2 || last === undefined || !/^e/i.test(last)) return text;
  return `${text.slice(0, text.length - last.length - 2)}ed ${last}`;
}

/** Takes `YYYY-MM-DD`. */
export function fmtDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${Number(d)} ${months[Number(m) - 1]} ${y}`;
}

/** The month of a date `YYYY-MM-DD`: mar 2031. */
export function fmtMonth(iso: string): string {
  const [y, m] = iso.split('-');
  return `${months[Number(m) - 1]} ${y}`;
}

/** The size of a file: 6,5 MB. */
export function fmtBytes(bytes: number): string {
  const { bytes: names } = it.format;
  let size = bytes;
  let unit = 0;
  // 999,6 kB would round to 1.000 kB.
  while (unit < names.length - 1 && size >= 999.5) {
    size /= 1000;
    unit++;
  }
  const decimals = unit >= 2 && size < 9.95 && size.toFixed(1).endsWith('0') === false ? 1 : 0;
  return `${digits(size, decimals)} ${names[unit]}`;
}

/** When something happened on the player's own clock: today, yesterday, or the date. Takes milliseconds. */
export function fmtAgo(then: number, now: number): string {
  const [date, today] = [new Date(then), new Date(now)];
  const isOn = (daysAgo: number) =>
    date.toDateString() === new Date(today.getFullYear(), today.getMonth(), today.getDate() - daysAgo).toDateString();
  const time = `${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}`;
  if (isOn(0)) return it.format.today.replace('{time}', time);
  if (isOn(1)) return it.format.yesterday.replace('{time}', time);
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

/** How long, in one unit: 5 minuti. Takes milliseconds. */
export function fmtDuration(ms: number): string {
  const f = it.format;
  const minutes = Math.floor(ms / 60_000);
  const count = (n: number, one: string, many: string) => (n === 1 ? one : many.replace('{n}', fmtNumber(n)));
  if (minutes < 1) return f.underMinute;
  if (minutes < 60) return count(minutes, f.minutesOne, f.minutes);
  if (minutes < 24 * 60) return count(Math.floor(minutes / 60), f.hoursOne, f.hours);
  return count(Math.floor(minutes / (24 * 60)), f.daysOne, f.days);
}

const AMOUNT = /^(\d+|\d{1,3}(?:\.\d{3})+)(?:,(\d{1,2}))?\s*([a-z]+)?$/;
const PARSED_UNITS = new Map([THOUSAND, MILLION, BILLION].map((u) => [u.name, u.size]));

/** Reads a positive amount typed the Italian way; null if it is anything else. */
export function parseAmount(s: string): Cents | null {
  const match = AMOUNT.exec(s.replace(currency, '').trim().toLowerCase());
  if (match === null) return null;
  const [, whole, fraction = '0', unitName] = match;
  const unit = unitName === undefined ? EURO : PARSED_UNITS.get(unitName);
  if (unit === undefined) return null;
  const cents = Math.round(Number(`${whole!.replaceAll('.', '')}.${fraction}`) * unit);
  return cents > 0 && Number.isSafeInteger(cents) ? cents : null;
}

/** Reads a positive whole number, with or without dots; null if it is anything else. */
export function parseCount(s: string): number | null {
  const text = s.trim();
  if (!/^(\d+|\d{1,3}(?:\.\d{3})+)$/.test(text)) return null;
  const n = Number(text.replaceAll('.', ''));
  return n > 0 && Number.isSafeInteger(n) ? n : null;
}
