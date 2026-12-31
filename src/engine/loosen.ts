/**
 * Keeps the engine from being compiled anew in the middle of a game, which made the two years after cost a fifth more (scale 1, in Node), and changes nothing in the world itself.
 *
 * Browsers and Node write down, for all the records made with the same fields, what each field has held so far. One that has held only small whole numbers, and then in a single
 * company holds a fraction (or a whole number read from a list where there are fractions: `[c.ceoId, day] = [id, w.day]`), changes that for every company there is: all the code
 * that reads companies is thrown away, and compiled again as it is needed. A field that has held something which is no number takes anything from then on, and never changes again.
 */
import type { Company } from './types';

/** The same record, whose fields that hold a number may hold anything from now on. */
export function loosen<T extends object>(record: T): T {
  const fields = record as Record<string, unknown>;
  for (const key in fields) {
    const value = fields[key];
    if (typeof value !== 'number') continue;
    fields[key] = null;
    fields[key] = value;
  }
  return record;
}

/** What a company comes to have only in play, if ever. */
const TO_COME = ['effects', 'challenge', 'faces', 'drawn'] as const;
type ToCome = (typeof TO_COME)[number];
export const isToCome = (key: string): boolean => (TO_COME as readonly string[]).includes(key);

/**
 * Gives it a place, with nothing in it, for all that it may come to have: a company that gets a field the others have not is another kind of record, and a few of the largest, asked about more than any, are enough for
 * all the code that reads companies to be compiled anew (a tenth of ten years). In a save there is nothing of it: JSON leaves out what is undefined.
 */
export function withRoom(c: Company): Company {
  for (const key of TO_COME) if (!(key in c)) c[key] = undefined;
  return c;
}

/** `c[key] = value`, for what was not there: in its place, unless something that has come before it stands after it. Then it goes last, as it would with no place kept, for a save to have everything in the order in which it came. */
export function give<K extends ToCome>(c: Company, key: K, value: NonNullable<Company[K]>): void {
  if (c[key] === undefined && hasMoreAfter(c, key)) delete c[key];
  c[key] = value;
}
function hasMoreAfter(c: Company, key: ToCome): boolean {
  let isAfter = false;
  for (const other in c) {
    if (isAfter && c[other as keyof Company] !== undefined) return true;
    if (other === key) isAfter = true;
  }
  return false;
}
