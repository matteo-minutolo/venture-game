/** What somebody still has to pay of the taxes on what they were left. */
import { isoFromDay } from '../calendar';
import type { Id, World } from '../types';
import type { TaxDueView } from '../viewTypes';
import { lifePerson } from './news';

/** One for each whom it is for: who comes after two who both owed of the same person owes for that one twice, and pays it together (`payTaxDue`). */
export function duesView(w: World, personId: Id): TaxDueView[] {
  const all = new Map<Id, TaxDueView>();
  for (const { fromId, left, parts, nextDay } of w.taxDue.filter((due) => due.personId === personId)) {
    const before = all.get(fromId), nextIso = isoFromDay(nextDay);
    all.set(fromId, before === undefined ? { fromId, from: lifePerson(w, fromId), left, parts, nextIso } : { ...before, left: before.left + left, parts: Math.max(before.parts, parts), nextIso: nextIso < before.nextIso ? nextIso : before.nextIso });
  }
  return [...all.values()];
}
