/** Whoever is in a holding with others: relatives, investors, the market; what they want of it, and what happens when they disagree. */
import type { CommandResult, Company, Id, ListBlock, PartnerCommand, World } from './types';

/** STUB of Task H6: refused. */
export function carryOutPartner(w: World, playerId: Id, cmd: PartnerCommand): CommandResult {
  void [w, playerId, cmd];
  return { ok: false, error: 'notAllowed' };
}

/** Each day: a price that has waited for its answer long enough is no more. STUB of Task H6: nothing. */
export function stepPartnersDay(w: World): void {
  void w;
}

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
