/**
 * The books of whoever has some, the player and each holding: what their shares cost, what is taxed when they are paid, and what becomes of what a company owns when it
 * ends. Whoever pays a holder calls in here, whoever they are; for the player it is `playerBooks.ts` that answers, for a holding this module, and nobody else has books.
 */
import { syncBoard } from './board';
import { companiesOf, holdersOf, transferShares } from './captable';
import { isHoldingId } from './holdingIds';
import { onPlayerProceeds, onPlayerPurchase } from './playerBooks';
import type { Books, Cents, Id, World } from './types';
import { companyOf, mulDiv } from './util';

/** The books of that holder; null if they keep none. */
export function booksOf(w: World, holderId: Id): Books | null {
  if (holderId === w.playerId) return w.player;
  return w.companies[holderId]?.holding?.books ?? null;
}

/** To be told of whatever is paid for shares, by whoever: it adds to what theirs have cost. For a holding a STUB of Task H3: nothing. */
export function onPurchase(w: World, holderId: Id, companyId: Id, paid: Cents): void {
  if (!isHoldingId(holderId)) onPlayerPurchase(w, holderId, companyId, paid);
}

/**
 * To be told when a holder has been paid for shares of the company, before these leave them, or has had a dividend (`shares` is then 0): it takes the tax there is, from
 * the player and from holdings alone. `buyerId`: who bought them; null for what nobody buys.
 */
export function onProceeds(
  w: World, holderId: Id, companyId: Id, kind: 'sale' | 'acquisition' | 'liquidation' | 'dividend', amount: Cents, shares: number, buyerId: Id | null = null,
): void {
  if (holderId === w.playerId) onPlayerProceeds(w, companyId, kind, amount, shares, buyerId);
  else if (isHoldingId(holderId)) settleSale(w, holderId, companyId, kind, amount, shares);
}

/** The tax of a holding on what it has been paid, and its books after that. STUB of Task H3: no tax, and nothing written. */
export function settleSale(w: World, holdingId: Id, companyId: Id, kind: 'sale' | 'acquisition' | 'liquidation' | 'dividend', amount: Cents, shares: number): void {
  void [w, holdingId, companyId, kind, amount, shares];
}

/**
 * The company is about to end: the shares it has of others go to its own holders in kind, to each their part in whole shares, and what is left over to the largest of them.
 * To be called before its own shares are cancelled. What they had cost goes along with them, which is Task H3's to add.
 */
export function handDown(w: World, companyId: Id): void {
  const owned = companiesOf(w, companyId);
  if (owned.length === 0) return;
  const holders = holdersOf(w, companyId);
  const { sharesOutstanding } = companyOf(w, companyId);
  for (const id of owned) {
    const c = companyOf(w, id);
    const all = c.shares[companyId]!;
    const parts = holders.map(({ holderId, shares }) => ({ holderId, shares: mulDiv(all, shares, sharesOutstanding).quotient }));
    parts[0]!.shares += all - parts.reduce((sum, { shares }) => sum + shares, 0);
    for (const { holderId, shares } of parts) if (shares > 0) transferShares(w, id, companyId, holderId, shares);
    syncBoard(w, c);
  }
}
