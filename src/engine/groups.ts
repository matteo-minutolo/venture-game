/** The groups of the world, in games begun with them (`holding.reach` is `world`): none of what they do may be found in a game begun before. */
import { syncBoard } from './board';
import { carryIn, onMoneyIn, onPurchase } from './books';
import { issueShares, transferShares } from './captable';
import { shownNames } from './identities';
import { transfer } from './ledger';
import { bornHolding } from './lifecycle';
import type { Cents, Company, Id, World } from './types';
import { companyOf, mulDiv } from './util';
import { marketValue } from './valuation';

/** Of each holding of the world, all of which are the owner's. */
const SHARES = 1_000_000;

/** A name for the next holding of that family: theirs, and a number if there is one already. */
function nameFor(w: World, ownerId: Id): string {
  const base = `${w.persons[ownerId]!.lastName} Holding`, shown = shownNames(w);
  let n = 1;
  while (shown.has(n === 1 ? base : `${base} ${n}`)) n++;
  return n === 1 ? base : `${base} ${n}`;
}

/**
 * Puts what somebody has of those companies under holdings of theirs, one over the other, `levels` of them: nothing is sold and nobody pays, the shares and what they had cost
 * go along (`carryIn`), and no new share of the holding is made for them, for all of it is the owner's. The companies are shared out among the levels, those of the lowest first. `cash`: what the owner puts in each to keep it. The holdings, the highest first.
 */
export function layGroup(w: World, ownerId: Id, companyIds: readonly Id[], { levels, cash }: { levels: number; cash: Cents }): Id[] {
  const line: Id[] = [];
  const bring = (h: Company, id: Id) => {
    const c = companyOf(w, id), shares = c.shares[ownerId] ?? 0;
    if (shares === 0) return;
    carryIn(w, ownerId, h.id, id, shares, mulDiv(marketValue(w, c), shares, c.sharesOutstanding).quotient, 0);
    transferShares(w, id, ownerId, h.id, shares);
  };
  for (let level = 0; level < levels; level++) {
    const h = bornHolding(w, { name: nameFor(w, ownerId), ceoId: ownerId });
    issueShares(w, h.id, ownerId, SHARES);
    if (cash > 0) {
      transfer(w, ownerId, h.id, cash, 'investment');
      onMoneyIn(w, h.id, cash);
      onPurchase(w, ownerId, h.id, cash, 0);
    }
    if (line[0] !== undefined) bring(h, line[0]);
    companyIds.filter((_, i) => i % levels === level).forEach((id) => bring(h, id));
    line.unshift(h.id);
  }
  if (line[0] !== undefined) syncBoard(w, companyOf(w, line[0]));
  return line;
}

/** At the end of the making of a world, after its last draw: some of who controls several companies, or a large one, has them through a holding. STUB of Task H7: nobody. */
export function foundGroups(w: World): void {
  void w;
}

/** Each year: new ones, purchases, dividends, a listing or a branch sold, falls. STUB of Task H7: nothing. */
export function stepGroupsYear(w: World): void {
  void w;
}
