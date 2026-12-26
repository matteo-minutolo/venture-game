/**
 * The books of whoever has some, the player and each holding: what their shares cost, what is taxed when they are paid, and what becomes of what a company owns when it
 * ends. Whoever pays a holder calls in here, whoever they are; for the player it is `playerBooks.ts` that answers, for a holding this module, and nobody else has books.
 */
import { syncBoard } from './board';
import { companiesOf, holdersOf, transferShares } from './captable';
import { isHoldingId } from './holdingIds';
import { onPlayerProceeds, onPlayerPurchase } from './playerBooks';
import type { Books, Cents, Day, Id, World } from './types';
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

/** The part of what those shares of the holder have cost that so many of them carry, and since when; it is taken off what is left to them. Null for who keeps no books. */
function takeCost(w: World, holderId: Id, companyId: Id, num: number, den: number): { cost: Cents; day: Day } | null {
  const books = booksOf(w, holderId);
  if (books === null) return null;
  const all = books.costBasis[companyId] ?? 0, cost = mulDiv(all, num, den).quotient, day = books.costDay[companyId] ?? w.day;
  if (num === den) {
    delete books.costBasis[companyId];
    delete books.costDay[companyId];
  } else if (books.costBasis[companyId] !== undefined) books.costBasis[companyId] = all - cost;
  return { cost, day };
}

/** Adds to what those shares have cost the holder, who keeps books: the day moves towards the new one by the part of the money that is new. */
function addCost(w: World, holderId: Id, companyId: Id, cost: Cents, day: Day): void {
  const books = booksOf(w, holderId);
  if (books === null || cost === 0) return;
  const before = books.costBasis[companyId] ?? 0, since = books.costDay[companyId];
  if (before === 0) books.costDay[companyId] = day;
  else if (since !== undefined) books.costDay[companyId] = since + Math.round(((day - since) * cost) / (before + cost));
  books.costBasis[companyId] = before + cost;
}

/**
 * Shares go into a holding for new shares of it, and nothing is sold: what they had cost the giver is now what their shares of the holding have. `worth`: what they were counted
 * for. To be called before they move. The holding writes that same cost, or `worth` if it is less: a loss stays with the giver alone, and is not there again at every level. Of
 * who keeps no books it writes `worth`: what they had gained was never taxed.
 */
export function carryIn(w: World, giverId: Id, holdingId: Id, companyId: Id, shares: number, worth: Cents): void {
  const had = takeCost(w, giverId, companyId, shares, companyOf(w, companyId).shares[giverId]!);
  if (had !== null) addCost(w, giverId, holdingId, had.cost, had.day);
  addCost(w, holdingId, companyId, Math.min(worth, had?.cost ?? worth), had?.day ?? w.day);
}

/**
 * A holding hands shares to one of its holders, and nobody pays for them. To be called before they move. They cost the holder a part, `num` out of `den`, of what their shares of
 * the holding have, and never what they had cost the holding, which is nobody's any more: the cost of somebody grows by their own money alone (R204), so that tax is put off
 * and never disappears.
 */
export function carryOut(w: World, holdingId: Id, holderId: Id, companyId: Id, shares: number, num: number, den: number): void {
  takeCost(w, holdingId, companyId, shares, companyOf(w, companyId).shares[holdingId]!);
  const part = takeCost(w, holderId, holdingId, num, den);
  if (part !== null) addCost(w, holderId, companyId, part.cost, part.day);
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
