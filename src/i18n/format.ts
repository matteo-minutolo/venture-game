/** Numbers, money and dates the Italian way: dots for thousands, a comma for decimals. */
import type { Cents, Estimate } from '../engine/types';
import { it } from './it';

const { currency, units, months } = it.format;

interface Unit {
  /** In cents. */
  size: number;
  name: string;
}

const EURO = 100;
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
    return `${sign(c)}${currency} ${digits(c / unit.size, 1)} ${unit.name}`;
  }
  const decimals = size < WITH_CENTS_BELOW && size % EURO !== 0 ? 2 : 0;
  return `${sign(c)}${currency} ${digits(c / EURO, decimals)}`;
}

/** Without the currency, for the axis of a chart. */
export function fmtAxisMoney(c: Cents): string {
  const unit = unitOf(c);
  const value = c / (unit?.size ?? EURO);
  const decimals = Number.isInteger(Number(value.toFixed(1))) ? 0 : 1;
  return `${sign(c)}${digits(value, decimals)}${unit === null ? '' : ` ${unit.name}`}`;
}

/** Two amounts of the same sign, in the unit of the larger. */
function moneyRange(small: Cents, large: Cents): string {
  const apart = `${fmtMoney(small)} – ${fmtMoney(large)}`;
  const unit = unitOf(large);
  if (unit === null) return apart;
  const decimals = Math.abs(large) < 100 * unit.size && unit !== THOUSAND ? 1 : 0;
  const [from, to] = [digits(small / unit.size, decimals), digits(large / unit.size, decimals)];
  if (small !== 0 && Number(from.replace(',', '.')) === 0) return apart;
  const value = from === to ? to : `${from}–${to}`;
  return `${sign(large)}${currency} ${value} ${unit.name}`;
}

/** An exact figure as a value, any other as a range. */
export function fmtEstimate(e: Estimate, kind: 'money' | 'number'): string {
  const one = kind === 'money' ? fmtMoney : fmtNumber;
  if (e.exact || e.low === e.high) return one(e.low);
  if (kind === 'number') return `${fmtNumber(e.low)}–${fmtNumber(e.high)}`;
  if (e.low < 0 && e.high > 0) return `${fmtMoney(e.low)} – ${fmtMoney(e.high)}`;
  // A loss is written by its size: from the smallest to the largest.
  return e.low < 0 ? moneyRange(e.high, e.low) : moneyRange(e.low, e.high);
}

/** `x` is a fraction: 0.042 is 4,2%. */
export function fmtPct(x: number): string {
  if (x > 0 && x < 0.0005) return '<0,1%';
  return `${sign(x)}${digits(x * 100, 1)}%`;
}

/** Takes `YYYY-MM-DD`. */
export function fmtDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${Number(d)} ${months[Number(m) - 1]} ${y}`;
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
