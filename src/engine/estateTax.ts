/** The tax on what somebody leaves or gives: what it is worth for it, how much it is, and how it is paid. Everything of it is read through `estateRules`, which one day will ask in which country they lived. */
import type { EstateParams } from './estatePack';
import type { Cents, EstatePart, Id, Person, World } from './types';

export type EstateRules = Pick<EstateParams, 'tax' | 'split' | 'gifts' | 'slighted'>;

/**
 * By which rules what that person leaves is divided and taxed; null for whoever's goes to their nearest relative untaxed, as it always has.
 * STUB of Task 14, which turns it on: who is played, and who is kin of theirs (`isTold`, or an id of the family), where `estate.reach` is `player`; everybody where it is `world` (4D); never who has the
 * name of a real person, nor in a game begun before characters without one (`familyGoesOn`).
 */
export function estateRules(w: World, person: Pick<Person, 'id'>): EstateRules | null {
  void [w, person];
  return null;
}

/**
 * What so many shares of the company are worth for the tax: by what everybody can tell and never the truth, or the tax would say it; a holding, what is under it with no discount (`publicWorth`, fairPrice.ts).
 * STUB of Task 14.
 */
export function worthForTax(w: World, companyId: Id, shares: number): Cents {
  void [w, companyId, shares];
  return 0;
}

/** Works out the tax on each part, and writes it there: on the whole of them and the gifts of the years before, shared in proportion to what each has had. STUB of Task 14. */
export function taxParts(w: World, deadId: Id, parts: EstatePart[]): void {
  void [w, deadId, parts];
}

/** Each first of the month: whoever has a part of a tax due by now pays it; the player who cannot has the roads of insolvency.ts, a relative pays what they can. STUB of Task 14. */
export function stepTaxDueMonth(w: World): void {
  void w;
}
