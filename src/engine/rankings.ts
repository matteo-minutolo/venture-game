/**
 * Rankings of the living, and what a person is worth: the richest people and the
 * most valuable companies, by their true figures. The engine reads the richest once a
 * year, for their fame (see `stepFameYear`); otherwise they are for measuring worlds
 * and for tests. Never for a view, which has league tables of its own built on what
 * everybody can tell.
 */
import { companiesOf, stake } from './captable';
import { valueOf } from './ideaWorth';
import { isMinor } from './kin';
import { balance } from './ledger';
import type { Cents, Id, World } from './types';
import { companiesById } from './util';
import { marketValue } from './valuation';

/** Cash plus holdings: listed shares at market price, private stakes at true value. */
export function netWorth(w: World, holderId: Id): Cents {
  return companiesOf(w, holderId).reduce((total, companyId) => {
    const c = w.companies[companyId]!;
    const value =
      c.listed && c.price !== null
        ? (c.shares[holderId] ?? 0) * c.price
        : Math.round(stake(w, companyId, holderId) * valueOf(w, c));
    return total + value;
  }, balance(w, holderId));
}

/** The richest living people who are of age, richest first; ties by ascending id. */
export function richestPersons(w: World, n: number): { personId: Id; netWorth: Cents }[] {
  return Object.values(w.persons)
    .filter((p) => p.deathDay === null && !isMinor(w, p.id))
    .map((p) => ({ personId: p.id, netWorth: netWorth(w, p.id) }))
    .sort((a, b) => b.netWorth - a.netWorth || a.personId - b.personId)
    .slice(0, n);
}

/** The most valuable companies, largest first; ties by ascending id. */
export function largestCompanies(w: World, n: number): { companyId: Id; valuation: Cents }[] {
  return companiesById(w)
    .map((c) => ({ companyId: c.id, valuation: c.listed ? marketValue(w, c) : valueOf(w, c) }))
    .sort((a, b) => b.valuation - a.valuation || a.companyId - b.companyId)
    .slice(0, n);
}
