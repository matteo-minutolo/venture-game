/**
 * The books of whoever has some, the player and each holding: what their shares cost, what is taxed when they are paid, and what becomes of what a company owns when it
 * ends. Whoever pays a holder calls in here, whoever they are; for the player it is `playerBooks.ts` that answers, for a holding this module. Nobody else has books; but of a relative of the player it may be
 * known what their shares had cost who gave or left them (`Person.basis`, gifts.ts): that goes with the shares into a holding, out of it and from one to another, and is taxed the day it is gained (R225).
 */
import { voiceOf } from './blocs';
import { syncBoard } from './board';
import { companiesOf, holdersOf, returnShares, stake, transferShares } from './captable';
import { worthForTax } from './estateTax';
import { basisOf, lowerBasis } from './basis';
import { addBasis } from './gifts';
import { isHoldingId } from './holdingIds';
import { keptOf, sellPrivateOf } from './holdingMoney';
import { isHolding } from './holdings';
import { estimate, middle, throughEstimate } from './knowledge';
import { balance, transfer } from './ledger';
import { endCompany } from './lifecycle';
import { onPlayerProceeds, onPlayerPurchase, payTax, reportDividend, taxOn } from './playerBooks';
import { onRealisedGain } from './success';
import { PUBLIC, WORLD } from './types';
import type { Books, Cents, Company, Day, Holding, Id, World } from './types';
import { companyOf, mulDiv } from './util';
import { addWorkNews } from './workIds';

/** The books of that holder; null if they keep none. */
export function booksOf(w: World, holderId: Id): Books | null {
  if (holderId === w.playerId) return w.player;
  return w.companies[holderId]?.holding?.books ?? null;
}

/**
 * The one guard of what goes into the books as a cost (R213): nobody has one for a company of which they have no shares themself, nor are about to have (`comes`). What somebody
 * pays for one that they only decide on through another is a cost of that other, or of nobody.
 */
const hasPart = (w: World, holderId: Id, companyId: Id, comes: number): boolean => comes > 0 || (companyOf(w, companyId).shares[holderId] ?? 0) > 0;

/** To be told of whatever is paid for shares, by whoever: it adds to what theirs have cost, if they keep books. `comes`: how many shares they are about to have for it. */
export function onPurchase(w: World, holderId: Id, companyId: Id, paid: Cents, comes: number): void {
  if (!hasPart(w, holderId, companyId, comes)) return;
  if (isHoldingId(holderId)) addCost(w, holderId, companyId, paid, w.day, comes);
  else if (holderId === w.playerId) onPlayerPurchase(w, holderId, companyId, paid);
  // Added to what is known, if anything is.
  else if (basisOf(w, holderId, companyId) !== null) addBasis(w, holderId, companyId, paid, () => paid);
}

/** To be told of money that comes into a company for new shares of it, from whoever: of a holding, it may come back untaxed one day. */
export function onMoneyIn(w: World, companyId: Id, amount: Cents): void {
  const holding = w.companies[companyId]?.holding;
  if (holding !== undefined) holding.paidIn += amount;
}

type Paid = 'sale' | 'acquisition' | 'liquidation';

/**
 * To be told when a holder has been paid for shares of the company, before these leave them, or has had a dividend (`shares` is then 0): it takes the tax there is, from
 * the player, from holdings, and from a relative on what they gain by shares they were given or left. `buyerId`: who bought them; null for what nobody buys.
 */
export function onProceeds(w: World, holderId: Id, companyId: Id, kind: Paid | 'dividend', amount: Cents, shares: number, buyerId: Id | null = null): void {
  if (holderId === w.playerId) onPlayerProceeds(w, companyId, kind, amount, shares, buyerId);
  else if (!isHoldingId(holderId)) taxRelative(w, holderId, companyId, amount, shares);
  else if (kind === 'dividend') settlePayOut(w, holderId, companyId, amount, 0);
  else settleSale(w, holderId, companyId, amount, shares, buyerId);
}

/**
 * The same of what a holding pays its holders: `profit`, what it had earned, is a dividend; `capital`, what had been put in it, is not, and lowers what their shares have cost
 * them. Beyond that cost it is a gain of theirs as any other: what one had put in never comes back untaxed to somebody else.
 */
export function onPayOut(w: World, holderId: Id, holdingId: Id, profit: Cents, capital: Cents, more: { forced?: 1 } = {}): void {
  if (holderId === w.playerId) reportDividend(w, holdingId, profit + capital, payTax(w, profit) + payTax(w, afterLosses(w.player!, beyondCost(w.player!, holdingId, capital))), more);
  else if (isHoldingId(holderId)) settlePayOut(w, holderId, holdingId, profit, capital);
  else if (basisOf(w, holderId, holdingId) !== null) {
    // Or what they had put in it of what they were given would come back to them untaxed.
    const cost = basisOf(w, holderId, holdingId)!;
    lowerBasis(w, holderId, holdingId, capital);
    transfer(w, holderId, WORLD, taxOn(w, profit + Math.max(0, capital - cost)), 'tax');
  }
}

/** A relative of the player sells shares, or has something for them, whose cost is known: the tax on the gain is that of the player, and no loss is kept. The cost itself goes with the shares (`trimBasis`). */
function taxRelative(w: World, holderId: Id, companyId: Id, amount: Cents, shares: number): void {
  const cost = basisOf(w, holderId, companyId);
  if (cost === null || shares === 0) return;
  transfer(w, holderId, WORLD, taxOn(w, Math.max(0, amount - mulDiv(cost, shares, companyOf(w, companyId).shares[holderId]!).quotient)), 'tax');
}

/** Takes that much off what the shares of the company have cost; says how much of it there was no cost for. */
function beyondCost(books: Books, companyId: Id, amount: Cents): Cents {
  const cost = books.costBasis[companyId] ?? 0;
  if (cost > 0) books.costBasis[companyId] = Math.max(0, cost - amount);
  return Math.max(0, amount - cost);
}

/** What is left to tax of a gain once losses of before are set against it. */
function afterLosses(books: Books, gain: Cents): Cents {
  const offset = Math.min(gain, books.lossCarry);
  books.lossCarry -= offset;
  return gain - offset;
}

/** The part of the company that the holding has makes it an owner, and not a trader, if it is large enough and has been for long enough. */
function isLasting(w: World, holdingId: Id, companyId: Id): boolean {
  const { leastPart, leastDays } = w.pack.params.holding.tax;
  return stake(w, companyId, holdingId) >= leastPart && w.day - sinceOf(w, holdingId, companyId) >= leastDays;
}

/** Since when it has what it has of the company, on average by what it was paid. */
const sinceOf = (w: World, holdingId: Id, companyId: Id): Day => booksOf(w, holdingId)!.costDay[companyId] ?? w.heldSince[`${holdingId}:${companyId}`] ?? w.day;

/** The part of a gain that is taken from a holding that sells shares of that company today. */
export const saleRate = (w: World, holdingId: Id, companyId: Id): number => (isLasting(w, holdingId, companyId) ? w.pack.params.holding.tax.sale : w.pack.params.taxRate);

/** Why that part is taken of a gain on them today: they are an owner's (`lasting`); they are few (`small`); or they will be an owner's from that day, if the holding buys no more of them meanwhile (`young`). */
export function saleTaxOf(w: World, holdingId: Id, companyId: Id): { why: 'lasting' | 'small' | 'young'; fromDay: Day | null } {
  if (isLasting(w, holdingId, companyId)) return { why: 'lasting', fromDay: null };
  const { leastPart, leastDays } = w.pack.params.holding.tax;
  if (stake(w, companyId, holdingId) < leastPart) return { why: 'small', fromDay: null };
  return { why: 'young', fromDay: sinceOf(w, holdingId, companyId) + leastDays };
}

/** Takes that part of an amount from a holding, to the nearest cent. */
function payHoldingTax(w: World, c: Company & { holding: Holding }, taxable: Cents, rate: number): Cents {
  const { quotient, remainder } = mulDiv(taxable, Math.round(rate * 1_000_000), 1_000_000);
  const tax = quotient + (remainder >= 500_000 ? 1 : 0);
  if (tax > 0) transfer(w, c.id, WORLD, tax, 'tax');
  c.holding.taxPaid += tax;
  return tax;
}

const holdingOf = (w: World, id: Id) => w.companies[id] as Company & { holding: Holding };

/** A holding has had a dividend: little is taken at each level, and the whole when it comes to a person. */
function settlePayOut(w: World, holdingId: Id, fromId: Id, profit: Cents, capital: Cents): void {
  const c = holdingOf(w, holdingId), { holding } = c, { tax: rates } = w.pack.params.holding;
  const gain = afterLosses(holding.books, beyondCost(holding.books, fromId, capital));
  const tax = payHoldingTax(w, c, profit, rates.dividend) + payHoldingTax(w, c, gain, isLasting(w, holdingId, fromId) ? rates.sale : w.pack.params.taxRate);
  holding.earnedM += profit + gain - tax;
  holding.lastReceived = w.day;
  if (w.playerId === null || voiceOf(w, holdingId) !== w.playerId) return;
  addWorkNews(w, { kind: 'holdingDividend', companyId: holdingId, personId: null, data: { gross: profit + capital, tax, net: profit + capital - tax, fromId } }, true);
}

/**
 * A holding has been paid for shares it is about to give: their part of the cost goes, a loss is kept for later, and a gain is taxed once past losses are used up: very little
 * for what it had as an owner, as much as a person for what it had for a trade. If the player decides for it, a great sale teaches them as one of their own (R203).
 */
export function settleSale(w: World, holdingId: Id, companyId: Id, amount: Cents, shares: number, buyerId: Id | null): void {
  const c = holdingOf(w, holdingId), { books } = c.holding;
  const held = companyOf(w, companyId).shares[holdingId]!;
  if (shares === 0) return;
  const rate = saleRate(w, holdingId, companyId);
  const since = books.costDay[companyId];
  const { cost } = takeCost(w, holdingId, companyId, shares, held, { leave: true })!;
  const { playerId } = w;
  if (buyerId !== null && playerId !== null && voiceOf(w, holdingId) === playerId) {
    onRealisedGain(w, { personId: playerId, companyId, buyerId, cost, proceeds: amount, heldDays: since === undefined ? null : w.day - since });
  }
  const gain = amount - cost;
  if (gain <= 0) {
    books.lossCarry -= gain;
    c.holding.earnedM += gain;
    return;
  }
  c.holding.earnedM += gain - payHoldingTax(w, c, afterLosses(books, gain), rate);
}

/**
 * The part of what those shares of the holder have cost that so many of them carry, and since when; it is taken off what is left to them. Null for who keeps no books and of whose shares nothing is known.
 * `leave`: the shares that carry it are about to go themselves, and that of a relative goes with them then. `spared`: so much of it stays with them.
 */
function takeCost(w: World, holderId: Id, companyId: Id, num: number, den: number, { leave = false, spared = 0 }: { leave?: boolean; spared?: Cents } = {}): { cost: Cents; day: Day } | null {
  const books = booksOf(w, holderId);
  if (books === null) {
    const known = basisOf(w, holderId, companyId);
    if (known === null) return null;
    const cost = mulDiv(Math.max(0, known - spared), num, den).quotient;
    if (!leave) lowerBasis(w, holderId, companyId, cost);
    return { cost, day: w.day };
  }
  const all = books.costBasis[companyId] ?? 0, cost = mulDiv(Math.max(0, all - spared), num, den).quotient, day = books.costDay[companyId] ?? w.day;
  if (num === den && spared === 0) {
    delete books.costBasis[companyId];
    delete books.costDay[companyId];
  } else if (books.costBasis[companyId] !== undefined) books.costBasis[companyId] = all - cost;
  return { cost, day };
}

/** Adds to what those shares have cost the holder, who keeps books: the day moves towards the new one by the part of the money that is new. */
function addCost(w: World, holderId: Id, companyId: Id, cost: Cents, day: Day, comes: number): void {
  const books = booksOf(w, holderId);
  if (books === null && comes > 0) addBasis(w, holderId, companyId, cost, () => cost);
  if (books === null || cost === 0 || !hasPart(w, holderId, companyId, comes)) return;
  const before = books.costBasis[companyId] ?? 0, since = books.costDay[companyId];
  if (before === 0) books.costDay[companyId] = day;
  else if (since !== undefined) books.costDay[companyId] = since + Math.round(((day - since) * cost) / (before + cost));
  books.costBasis[companyId] = before + cost;
}

/**
 * Shares go into a holding for new shares of it, and nothing is sold: what they had cost the giver is now what their shares of the holding have. `worth`: what they were counted
 * for; `comes`: how many shares of the holding the giver has for them. To be called before they move. The holding writes that same cost, or `worth` if it is less: a loss stays with the giver alone, and is not there again at every level. Of
 * who keeps no books, and of whose shares nothing is known, it writes `worth`: what they had gained was never taxed.
 */
export function carryIn(w: World, giverId: Id, holdingId: Id, companyId: Id, shares: number, worth: Cents, comes: number): void {
  const had = takeCost(w, giverId, companyId, shares, companyOf(w, companyId).shares[giverId]!, { leave: true });
  if (had !== null) addCost(w, giverId, holdingId, had.cost, had.day, comes);
  else addBasis(w, giverId, holdingId, null, () => worth);
  const cost = Math.min(worth, had?.cost ?? worth);
  addCost(w, holdingId, companyId, cost, had?.day ?? w.day, shares);
  // As money put in: what has been paid for it once is no profit of the holding when it is sold.
  onMoneyIn(w, holdingId, cost);
}

/**
 * A holding hands shares to one of its holders, and nobody pays for them. To be called before they move. They cost the holder a part, `num` out of `den`, of what their shares of
 * the holding have, and never what they had cost the holding, which is nobody's any more: the cost of somebody grows by their own money alone (R204), so that tax is put off
 * and never disappears. `leave`: the holder gives those shares of the holding back for it. `spared`: how much of it is for the cash that they are to have too.
 */
export function carryOut(w: World, holdingId: Id, holderId: Id, companyId: Id, shares: number, num: number, den: number, how: { leave?: boolean; spared?: Cents } = {}): void {
  const c = holdingOf(w, holdingId);
  const kept = Math.max(0, keptOf(w, c));
  const { cost } = takeCost(w, holdingId, companyId, shares, companyOf(w, companyId).shares[holdingId]!, { leave: true })!;
  // As money paid out: first of what it had earned, then of what was put in.
  c.holding.paidIn = Math.max(0, c.holding.paidIn - Math.max(0, cost - kept));
  const part = takeCost(w, holderId, holdingId, num, den, how);
  if (part !== null) addCost(w, holderId, companyId, part.cost, part.day, shares);
  else addBasis(w, holderId, companyId, null, () => worthForTax(w, companyId, shares));
}

/** What all of the company goes for by what anybody can tell; of a holding what is under it, for it is about to be divided. */
const publicValue = (w: World, c: Company): number => middle(isHolding(c) ? throughEstimate(w, WORLD, c) : estimate(w, WORLD, c, 'valuation'));

/**
 * Shares that nobody would buy, of a holding that is all the public's, are nobody's: not of who leads it, who has none of it. They are no more, and the other holders of that
 * company have all of it; or, if there are none, it ends too, and its cash comes up to be divided with the rest.
 */
function leaveToOthers(w: World, holdingId: Id, one: Company): void {
  const shares = one.shares[holdingId]!;
  takeCost(w, holdingId, one.id, shares, shares, { leave: true });
  if (shares === one.sharesOutstanding) endCompany(w, one.id, 'liquidated');
  else {
    returnShares(w, one.id, holdingId, shares);
    syncBoard(w, one);
  }
}

/**
 * The company is about to end: the shares it has of others go to its own holders in kind, to each their part in whole shares, and what is left over to the largest of them.
 * To be called before its own shares are cancelled, and before its cash is divided: what their shares had cost them goes first to the cash they are to have, for it
 * is their own money that comes back (R217), and the rest is split over the shares they are given, by what these are worth.
 * The public of a listed holding is given no shares that are not listed: those are sold, for whatever they bring at once, and what nobody buys goes to the others (R204).
 */
export function handDown(w: World, companyId: Id): void {
  if (companiesOf(w, companyId).length === 0) return;
  const c = companyOf(w, companyId), hasPublic = (c.shares[PUBLIC] ?? 0) > 0;
  if (hasPublic) sellPrivateOf(w, c);
  const all = holdersOf(w, companyId), others = all.filter(({ holderId }) => holderId !== PUBLIC);
  const owned = companiesOf(w, companyId).map((id) => ({ one: companyOf(w, id), worth: Math.max(1, Math.round(stake(w, id, companyId) * publicValue(w, companyOf(w, id)))) }));
  let left = owned.reduce((sum, { worth }) => sum + worth, 0);
  const cashFor = (shares: number) => mulDiv(Math.max(0, balance(w, companyId)), shares, c.sharesOutstanding).quotient;
  for (const { one, worth } of owned) {
    const holders = !hasPublic || one.listed ? all : others;
    if (holders.length === 0) {
      leaveToOthers(w, companyId, one);
      left -= worth;
      continue;
    }
    const outOf = holders.reduce((sum, { shares }) => sum + shares, 0), given = one.shares[companyId]!;
    const parts = holders.map(({ holderId, shares }) => ({ holderId, shares: mulDiv(given, shares, outOf).quotient }));
    parts[0]!.shares += given - parts.reduce((sum, { shares }) => sum + shares, 0);
    for (const { holderId, shares } of parts) {
      if (shares === 0) continue;
      if (isHolding(c)) carryOut(w, companyId, holderId, one.id, shares, worth, left, { spared: cashFor(c.shares[holderId]!) });
      transferShares(w, one.id, companyId, holderId, shares);
    }
    left -= worth;
    syncBoard(w, one);
  }
}
