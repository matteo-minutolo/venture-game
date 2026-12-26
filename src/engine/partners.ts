/** Whoever is in a holding with others: relatives, investors, the market; what they want of it, and what happens when they disagree. */
import type { Company, ListBlock, World } from './types';

/** Why the holding may not be listed today; null if it may. STUB of Task H6: it is always too young. */
export function mayList(w: World, c: Company): ListBlock | null {
  void [w, c];
  return 'tooYoung';
}

/** Each day, after the prices of the companies that work: that of each listed holding goes towards what it goes for, and never above what is under it. It draws nothing from the generator of the world. STUB of Task H6: nothing. */
export function stepHoldingPricesDay(w: World): void {
  void w;
}

/** Each quarter: dividends that go up a level, what partners ask for, holders who disagree. STUB of Tasks H3 and H6: nothing. */
export function stepHoldingsQuarter(w: World): void {
  void w;
}
