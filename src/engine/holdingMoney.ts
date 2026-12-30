/**
 * What leaves a holding, and what happens when it has none: how much it may pay its holders and when, dividends that go up a level at a time, what it sells when it is short, and
 * what it does for a player who is about to lose the game. Nobody strips one: whatever leaves it leaves enough for what it owes and for some months of its costs (R205).
 */
import { syncBoard } from './board';
import { voiceOf, waysOf } from './blocs';
import { onMoneyIn, onProceeds, onPurchase } from './books';
import { quarterStart } from './calendar';
import { companiesOf, holdersOf, transferShares } from './captable';
import { founderLock, notePaid } from './founded';
import { openMotion, pendingMotions } from './governance';
import { holdingCostsM, holdingsById, isHolding, mayOwn } from './holdings';
import { aiEstimateValue, matchingInvestors } from './investors';
import { balance, transfer } from './ledger';
import { trimListings } from './pending';
import { payDividend } from './lifecycle';
import { tradableToday, tradeListed } from './listed';
import { hadDividendThisYear, lateDividends } from './proposals';
import { isInOwnHands } from './success';
import { PUBLIC, WORLD } from './types';
import type { Cents, Company, Holding, Id, World } from './types';
import { companyOf } from './util';
import { addWorkNews } from './workIds';

/** The part of what the buyer thinks they would sell for that is paid for private shares by who has to sell, as in the forced sale of a player. */
const FORCED_PRICE = 0.5;

/** What it must keep for the months ahead. */
export const reserveOf = (w: World, c: Company): Cents =>
  Math.ceil(w.pack.params.holding.reserveMonths * Math.max(c.costsM, holdingCostsM(w, companiesOf(w, c.id).length)));

/** The most that may leave the holding today, for whoever: nothing if it is short, or if its holders disagree. */
export const mostToPayOut = (w: World, c: Company): Cents =>
  (c.holding?.blockedSince != null ? 0 : Math.max(0, balance(w, c.id) - reserveOf(w, c)));

/**
 * Why the holding may not pay a dividend now; null if it may: once in each calendar year, and not in the quarter in which one of its companies has paid it. What comes from five levels below
 * takes more than a year to come to a person. `hadOne`: whether it has had its own; for the groups of the world, in the last twelve months, from who has asked for all of them (`lateDividends`).
 */
export function payOutBlock(w: World, c: Company, hadOne = hadDividendThisYear(w, c.id)): 'paidLately' | 'noCash' | null {
  const last = c.holding?.lastReceived ?? null;
  if ((last !== null && last >= quarterStart(w.day)) || hadOne) return 'paidLately';
  return mostToPayOut(w, c) < Math.max(1, c.sharesOutstanding) ? 'noCash' : null;
}

/** What it lacks to owe nothing. */
export const holeOf = (w: World, c: Company): Cents => Math.max(0, -balance(w, c.id));

/**
 * Who pays what the holding lacks if somebody asks to close it (R213): the holder right above it, themself or a holding they decide for, whichever has the most of it among those
 * with enough cash; null if none has. Nobody pays for one of which they have no shares: whoever decides for it through another puts their money in that one first.
 */
export function payerOf(w: World, askerId: Id | null, c: Company): Id | null {
  if (askerId === null) return null;
  return waysOf(w, c, askerId).filter(({ holderId }) => balance(w, holderId) >= holeOf(w, c)).sort((a, b) => b.shares - a.shares || a.holderId - b.holderId)[0]?.holderId ?? null;
}

/** Has what the holding lacks paid by that holder of it (`payerOf`), before it is closed; whether it owes nothing now. It is money put in: their shares cost them that much more. */
export function fillHole(w: World, askerId: Id | null, c: Company): boolean {
  const hole = holeOf(w, c);
  if (hole === 0) return true;
  const payerId = payerOf(w, askerId, c);
  if (payerId === null) return false;
  transfer(w, payerId, c.id, hole, 'investment');
  onPurchase(w, payerId, c.id, hole, 0);
  onMoneyIn(w, c.id, hole);
  return true;
}

/** What it has earned and not paid out: what it has, at cost, beyond what was put in it. */
export const keptOf = (w: World, c: Company & { holding: Holding }): Cents =>
  balance(w, c.id) + Object.values(c.holding.books.costBasis).reduce((sum, cost) => sum + cost, 0) - c.holding.paidIn;

/** Each quarter: the holdings of others pay out a part of what they have earned. One for which the player decides pays when they ask for it, and not before: until then the tax is put off. */
export function stepHoldingDividends(w: World): void {
  const { dividendPayout } = w.pack.params.model;
  const had = lateDividends(w);
  for (const c of holdingsById(w)) {
    const voice = voiceOf(w, c.id);
    if (voice === null || voice === w.playerId) continue;
    const total = Math.min(mostToPayOut(w, c), Math.floor(dividendPayout * keptOf(w, c)));
    if (total < c.sharesOutstanding || payOutBlock(w, c, had.has(c.id)) !== null || pendingMotions(w, c.id).some(({ kind, status }) => kind === 'dividend' && status === 'open')) continue;
    openMotion(w, c.id, 'dividend', null, { total });
  }
}

// ---- Selling because it must

/**
 * Who may be asked to take private shares that somebody has to sell: the other holders, largest first, then investors after such companies. Nobody who is in the hands of who decides for the seller, for they would have
 * them at half price; nor, whoever sells, the player or who is in theirs: with one share and a pact the votes of a relative are the player's (R256).
 */
function buyersOf(w: World, sellerId: Id, c: Company): Id[] {
  const deciders = new Set([voiceOf(w, sellerId), w.playerId]);
  const isTheirs = (id: Id) => [...deciders].some((decider) => decider !== null && isInOwnHands(w, decider, id));
  const all = new Set([...holdersOf(w, c.id).map(({ holderId }) => holderId), ...matchingInvestors(w, c).map(({ holderId }) => holderId)]);
  // A person or a fund: a company of others is not made to spend its cash.
  return [...all].filter((id) => id !== PUBLIC && (w.persons[id]?.deathDay === null || w.funds[id] !== undefined) && !isTheirs(id) && mayOwn(w, id, c.id) === null);
}

/** What that buyer pays for a private share of who has to sell it. */
const forcedPrice = (w: World, buyerId: Id, c: Company): Cents => Math.max(1, Math.floor((FORCED_PRICE * aiEstimateValue(w, buyerId, c.id)) / c.sharesOutstanding));

/** So many shares change hands at that price. The board is for the caller. */
function passFor(w: World, c: Company, sellerId: Id, buyerId: Id, shares: number, amount: Cents): void {
  transfer(w, buyerId, sellerId, amount, 'purchase');
  onPurchase(w, buyerId, c.id, amount, shares);
  onProceeds(w, sellerId, c.id, 'sale', amount, shares, buyerId);
  transferShares(w, c.id, sellerId, buyerId, shares);
  notePaid(w, c.id, buyerId, shares, amount);
}

/** As many private shares of the company as bring that much go to whoever has the cash; says how many. */
function offerRound(w: World, sellerId: Id, c: Company, needed: Cents): number {
  let [sold, missing] = [0, needed];
  for (const buyerId of buyersOf(w, sellerId, c)) {
    const held = c.shares[sellerId] ?? 0;
    if (missing <= 0 || held === 0) break;
    const price = forcedPrice(w, buyerId, c);
    const shares = Math.min(held, Math.ceil(missing / price), Math.floor(Math.max(0, balance(w, buyerId)) / price));
    if (shares <= 0) continue;
    passFor(w, c, sellerId, buyerId, shares, shares * price);
    sold += shares;
    missing -= shares * price;
  }
  return sold;
}
function sellPrivately(w: World, sellerId: Id, c: Company, needed: Cents): number {
  const sold = offerRound(w, sellerId, c, needed);
  if (sold > 0) {
    trimListings(w, c, sellerId);
    syncBoard(w, c);
  }
  return sold;
}

/** Sells listed shares on the market, within what may be sold in a day. */
function sellListed(w: World, sellerId: Id, c: Company, needed: Cents): number {
  const net = c.price! * (1 - w.pack.params.model.stockMarket.dealingCost);
  const shares = Math.min(Math.ceil(needed / net), c.shares[sellerId] ?? 0, tradableToday(w, sellerId, c));
  return shares > 0 && tradeListed(w, sellerId, c.id, 'sell', shares) === 'ok' ? shares : 0;
}

/** Tells who decides for a holding, if it is the player, that it has had to sell. */
function tellSold(w: World, c: Pick<Company, 'id'>, soldId: Id, name: string, shares: number): void {
  if (shares > 0 && w.playerId !== null && voiceOf(w, c.id) === w.playerId) {
    addWorkNews(w, { kind: 'groupChanged', companyId: soldId, personId: null, data: { name, fromId: c.id, what: 'forced', shares } }, true);
  }
}

/**
 * Has the holder find so much cash, if they can: listed shares first, then private ones to whoever would take them. These go at half price: only for the `hole` itself, as long as
 * there are listed ones to sell tomorrow for the rest. `told`: what each sale has brought.
 */
function sellFor(w: World, sellerId: Id, owned: readonly Company[], needed: () => Cents, hole: () => Cents, told: (one: Company, shares: number, sum: Cents) => void): void {
  const sellAll = (isListed: boolean, missing: () => Cents, sell: typeof sellListed) => {
    for (const one of owned.filter(({ listed }) => listed === isListed)) {
      const before = balance(w, sellerId);
      let sold = 0;
      // Once more, for the tax on what has just been sold.
      for (let now = 1; missing() > 0 && now > 0; sold += now) now = sell(w, sellerId, one, missing());
      if (sold > 0) told(one, sold, balance(w, sellerId) - before);
    }
  };
  sellAll(true, needed, sellListed);
  sellAll(false, companiesOf(w, sellerId).some((id) => companyOf(w, id).listed) ? hole : needed, sellPrivately);
}
const ownedBy = (w: World, id: Id): Company[] => companiesOf(w, id).map((one) => companyOf(w, one));
const sellForHolding = (w: World, c: Company, needed: () => Cents, hole: () => Cents): void =>
  sellFor(w, c.id, ownedBy(w, c.id), needed, hole, (one, shares) => tellSold(w, c, one.id, one.name, shares));

/** Somebody sells what they have to for that much cash in hand, on the terms of everybody: private shares only once there are no listed ones, for these can wait; and none of an idea that is still locked. */
export const sellForCash = (w: World, personId: Id, cash: Cents, told: (companyId: Id, sum: Cents) => void): void =>
  sellFor(w, personId, ownedBy(w, personId).filter((c) => founderLock(w, c) === null), () => cash - balance(w, personId), () => 0, (one, _, sum) => told(one.id, sum));

/** What a holding below zero does at the end of its month: it sells, up to what it needs for some months more. */
export function sellToStay(w: World, c: Company): void {
  if (balance(w, c.id) >= 0) return;
  const ahead = w.pack.params.forcedSaleBufferMonths * holdingCostsM(w, companiesOf(w, c.id).length);
  sellForHolding(w, c, () => ahead - balance(w, c.id), () => -balance(w, c.id));
}

/** Sells all its private shares for what they would bring at once: of a listed holding that ends, whose public cannot have them (R204). What nobody buys stays where it is. */
export function sellPrivateOf(w: World, c: Company): void {
  for (const id of companiesOf(w, c.id)) {
    const one = companyOf(w, id);
    if (!one.listed) sellPrivately(w, c.id, one, Number.MAX_SAFE_INTEGER);
  }
}

/**
 * Whoever has died leaves shares and nobody to have them (R231): the listed ones go to the public, the private ones to who would take them from anybody that has to sell; and what nobody in the world has the
 * cash for, to `newcomer`, who comes with the money. Of how many companies there were. The boards follow when the dead is buried (`buryDead`).
 */
export function sellEstate(w: World, deadId: Id, newcomer: () => Id): number {
  const theirs = ownedBy(w, deadId);
  let lastId: Id | null = null;
  for (const c of theirs) {
    if (c.listed) {
      const shares = c.shares[deadId]!, amount = shares * c.price!;
      transfer(w, PUBLIC, deadId, amount, 'purchase');
      onProceeds(w, deadId, c.id, 'sale', amount, shares, PUBLIC);
      transferShares(w, c.id, deadId, PUBLIC, shares);
      continue;
    }
    offerRound(w, deadId, c, Number.MAX_SAFE_INTEGER);
    const rest = c.shares[deadId] ?? 0;
    if (rest === 0) continue;
    lastId ??= newcomer();
    const amount = rest * forcedPrice(w, lastId, c);
    transfer(w, WORLD, lastId, amount, 'seed');
    passFor(w, c, deadId, lastId, rest, amount);
  }
  return theirs.length;
}

// ---- For a player short of cash

/** Whether all of it is that holder's: nobody else is asked, or loses by it. */
const isWhollyOf = (c: Company, holderId: Id): boolean => c.sharesOutstanding > 0 && c.shares[holderId] === c.sharesOutstanding;

/** Has a holding that is wholly somebody's come to have that much to pay out: from those that are wholly its own, then by selling what is listed, and at last whatever anybody buys. */
function gather(w: World, c: Company, needed: Cents, sellsAll: boolean): void {
  for (const id of companiesOf(w, c.id)) {
    const one = companyOf(w, id), missing = needed - mostToPayOut(w, c);
    if (missing <= 0) return;
    if (isHolding(one) && isWhollyOf(one, c.id)) payUp(w, one, missing, w.pack.params.holding.tax.dividend, sellsAll);
  }
  const missing = () => needed - mostToPayOut(w, c);
  sellForHolding(w, c, missing, sellsAll ? missing : () => 0);
}

/** Has the holding pay who has all of it enough for that much to be left to them once they are taxed. */
function payUp(w: World, c: Company, net: Cents, tax: number, sellsAll: boolean): void {
  const gross = Math.ceil(net / (1 - tax)) + c.sharesOutstanding;
  gather(w, c, gross, sellsAll);
  payDividend(w, c.id, Math.min(gross, mostToPayOut(w, c)), { isForced: true });
}

/**
 * Before a player who is short of cash has to sell what they have, and again before they lose the game, the holdings that are wholly theirs pay them what they lack, taxed as any
 * dividend, out of what they may pay (R203). `sellsAll`: the second time, whatever is in them is sold for it.
 */
export function payTheirOwner(w: World, missing: () => Cents, sellsAll: boolean): void {
  const me = w.playerId!;
  for (const id of companiesOf(w, me)) {
    const c = companyOf(w, id);
    if (missing() <= 0) return;
    if (isHolding(c) && isWhollyOf(c, me)) payUp(w, c, missing(), w.pack.params.taxRate, sellsAll);
  }
}
