/** Until the division of an estate is there (Task 14): equal parts among the children, or all to the nearest relative, shares and cash, with what the shares had cost, and a tenth of the cash in tax, half of it due in a year. */
import { companiesOf, transferShares } from '../../src/engine/captable';
import { setExtra } from '../../src/engine/columns';
import { kinOf, stepsFrom } from '../../src/engine/kin';
import { balance, transfer } from '../../src/engine/ledger';
import { WORLD } from '../../src/engine/types';
import type { EstatePart, Id, World } from '../../src/engine/types';

export function divideAsDouble(w: World, id: Id, only?: { of: Id; to: Id; shares: number }): EstatePart[] {
  const isThere = (one: Id) => w.persons[one]?.deathDay === null, children = kinOf(w, id).children.filter(isThere);
  const heirs = children.length > 0 ? children : [...stepsFrom(w, id, Infinity).keys()].filter(isThere).slice(0, 1);
  const cash = Math.max(0, balance(w, id));
  return heirs.map((personId, i) => {
    const part = (n: number) => Math.floor(n / heirs.length) + (i < n % heirs.length ? 1 : 0);
    const shares = companiesOf(w, id).map((companyId): [Id, number] => {
      const held = w.companies[companyId]!.shares[id]!;
      return [companyId, only?.of === companyId ? (personId === only.to ? only.shares : held - only.shares) : part(held)];
    });
    return { personId, cash: part(cash), shares: shares.filter(([, n]) => n > 0), value: part(cash), tax: Math.floor(part(cash) / 10) };
  });
}

export function settleAsDouble(w: World, id: Id, parts: EstatePart[]): EstatePart[] {
  for (const { personId, cash, shares, tax } of parts) {
    for (const [companyId, n] of shares) {
      const held = w.companies[companyId]!.shares[id]!, cost = w.player!.costBasis[companyId] ?? 0, moved = Math.floor(cost * n / held);
      w.player!.costBasis[companyId] = cost - moved;
      transferShares(w, companyId, id, personId, n);
      const { basis = {} } = w.persons[personId]!;
      setExtra(w.persons[personId]!, 'basis', { ...basis, [companyId]: (basis[companyId] ?? 0) + moved });
    }
    if (cash > 0) transfer(w, id, personId, cash, 'inheritance');
    const now = Math.ceil(tax / 2);
    if (now > 0) transfer(w, personId, WORLD, now, 'tax');
    if (tax > now) w.taxDue.push({ personId, fromId: id, left: tax - now, parts: 1, nextDay: w.day + 365 });
  }
  // What the dead still owed.
  const [heir] = parts;
  if (heir !== undefined) for (const due of w.taxDue) if (due.personId === id) due.personId = heir.personId;
  const left = balance(w, id);
  if (left < 0) transfer(w, WORLD, id, -left, 'inheritance');
  return parts;
}
