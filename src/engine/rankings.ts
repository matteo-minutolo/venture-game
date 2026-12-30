/**
 * Rankings of the living, and what a person is worth: the richest people and the
 * most valuable companies, by their true figures. The engine reads the richest once a
 * year, for their fame (see `stepFameYear`); otherwise they are for measuring worlds
 * and for tests. Never for a view, which has league tables of its own built on what
 * everybody can tell.
 */
import { everyPerson } from './beside';
import { companiesOf, stake } from './captable';
import { isHolding, throughValue, topHoldings, worthTo } from './holdings';
import { valueOf } from './ideaWorth';
import { isMinor } from './kin';
import { balance } from './ledger';
import type { Cents, Company, Id, World } from './types';
import { companiesById } from './util';
import { marketValue } from './valuation';

/** Cash plus holdings: listed shares at market price, private stakes at true value; of a holding what there is under it, for who could dissolve it alone, or what it goes for. */
export function netWorth(w: World, holderId: Id, worthOf: (c: Company) => Cents = (c) => valueOf(w, c)): Cents {
  return companiesOf(w, holderId).reduce((total, companyId) => {
    const c = w.companies[companyId]!;
    const value = isHolding(c) ? Math.round(stake(w, companyId, holderId) * worthTo(w, holderId, c, (one) => marketValue(w, one)))
      : c.listed && c.price !== null
        ? (c.shares[holderId] ?? 0) * c.price
        : Math.round(stake(w, companyId, holderId) * worthOf(c));
    return total + value;
  }, balance(w, holderId));
}

/** The richest living people who are of age, richest first; ties by ascending id. */
export function richestPersons(w: World, n: number): { personId: Id; netWorth: Cents }[] {
  // What a company is worth is worked out once, and not again for each of those who have shares of it.
  const worth = new Map<Id, Cents>();
  const worthOf = (c: Company): Cents => {
    let value = worth.get(c.id);
    if (value === undefined) worth.set(c.id, (value = valueOf(w, c)));
    return value;
  };
  return everyPerson(w)
    .filter((p) => p.deathDay === null && !isMinor(w, p.id))
    .map((p) => ({ personId: p.id, netWorth: netWorth(w, p.id, worthOf) }))
    .sort((a, b) => b.netWorth - a.netWorth || a.personId - b.personId)
    .slice(0, n);
}

/** The largest groups by what there is under the highest holding of each, largest first; ties by ascending id. */
export function largestGroups(w: World, n: number): { holdingId: Id; value: Cents }[] {
  return topHoldings(w)
    .map(({ id }) => ({ holdingId: id, value: Math.round(throughValue(w, id, (one) => marketValue(w, one))) }))
    .sort((a, b) => b.value - a.value || a.holdingId - b.holdingId)
    .slice(0, n);
}

/** The most valuable companies that work, largest first; ties by ascending id. */
export function largestCompanies(w: World, n: number): { companyId: Id; valuation: Cents }[] {
  return companiesById(w)
    .map((c) => ({ companyId: c.id, valuation: c.listed ? marketValue(w, c) : valueOf(w, c) }))
    .sort((a, b) => b.valuation - a.valuation || a.companyId - b.companyId)
    .slice(0, n);
}
