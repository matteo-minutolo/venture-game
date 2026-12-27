/**
 * What somebody would have once they had sold all and paid all they owe: what dynasties.ts asks of the estates. ONLY UNTIL the players of 4C are merged here (`strato-4c-prove`): their estates.ts has these three and
 * much more, and takes the place of this one whole.
 */
import { balance, companiesOf, marketValue } from '../../src/engine';
import type { Cents, Id, World } from '../../src/engine';
import { basisOf } from '../../src/engine/basis';
import { duesOf } from '../../src/engine/estateTax';
import { taxOn } from '../../src/engine/playerBooks';
import { familyOf } from './dynasties';

/** The tax on gains nobody has taken yet included, or to put it off would look like having more. */
export const netOf = (w: World, id: Id): Cents => balance(w, id) - duesOf(w, id) + companiesOf(w, id).reduce((sum, companyId) => {
  const c = w.companies[companyId]!, worth = Math.round(((c.shares[id] ?? 0) / c.sharesOutstanding) * marketValue(w, c)), cost = basisOf(w, id, companyId);
  return sum + worth - (cost === null ? 0 : taxOn(w, Math.max(0, worth - cost)));
}, 0);
export const netOfFamily = (w: World): Cents => familyOf(w).reduce((sum, id) => sum + netOf(w, id), 0);
/** Whoever is played does not die by themself from now on, as in the first years of an old game: for what is measured not to end with them. */
export const promiseYears = (w: World): void => { w.dynasty!.grace = { until: Number.MAX_SAFE_INTEGER, came: true }; };
