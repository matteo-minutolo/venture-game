/**
 * Rankings of the living: the richest people and the most valuable companies. By
 * their true figures: for measuring worlds and for tests, never for a view, which
 * has league tables of its own built on what everybody can tell.
 */
import { netWorth } from './people';
import type { Cents, Id, World } from './types';
import { companiesById } from './util';
import { marketValue } from './valuation';

/** The richest living people, richest first; ties by ascending id. */
export function richestPersons(w: World, n: number): { personId: Id; netWorth: Cents }[] {
  return Object.values(w.persons)
    .filter((p) => p.deathDay === null)
    .map((p) => ({ personId: p.id, netWorth: netWorth(w, p.id) }))
    .sort((a, b) => b.netWorth - a.netWorth || a.personId - b.personId)
    .slice(0, n);
}

/** The most valuable companies, largest first; ties by ascending id. */
export function largestCompanies(w: World, n: number): { companyId: Id; valuation: Cents }[] {
  return companiesById(w)
    .map((c) => ({ companyId: c.id, valuation: marketValue(w, c) }))
    .sort((a, b) => b.valuation - a.valuation || a.companyId - b.companyId)
    .slice(0, n);
}
