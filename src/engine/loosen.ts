/**
 * Keeps the engine from being compiled anew in the middle of a game, which made the two years after cost a fifth more (scale 1, in Node), and changes nothing in the world itself.
 *
 * Browsers and Node write down, for all the records made with the same fields, what each field has held so far. One that has held only small whole numbers, and then in a single
 * company holds a fraction (or a whole number read from a list where there are fractions: `[c.ceoId, day] = [id, w.day]`), changes that for every company there is: all the code
 * that reads companies is thrown away, and compiled again as it is needed. A field that has held something which is no number takes anything from then on, and never changes again.
 */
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
