/** What somebody still has to pay of the taxes on what they were left. */
import { isoFromDay } from '../calendar';
import type { Id, World } from '../types';
import type { TaxDueView } from '../viewTypes';
import { lifePerson } from './news';

export const duesView = (w: World, personId: Id): TaxDueView[] => w.taxDue.filter((due) => due.personId === personId).map(({ fromId, left, parts, nextDay }) => ({ fromId, from: lifePerson(w, fromId), left, parts, nextIso: isoFromDay(nextDay) }));
