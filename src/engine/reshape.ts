/**
 * Founding a holding, and changing a group: a company moved down or up a level, two holdings made one, one dissolved, and a branch that leaves with who had a part of the whole.
 * Nothing is sold: what changes hands is counted by one measure for both sides (`publicWorth`), what shares had cost goes along with them (books.ts), and there is no tax but
 * on cash. Where a holding has others in it these vote first, and on the day every condition is asked again, before anything moves (R156, R205).
 */
import { voiceOf, waysOf } from './blocs';
import { syncBoard } from './board';
import { booksOf, carryIn, carryOut, onMoneyIn, onProceeds, onPurchase } from './books';
import { companiesOf, holdersOf, issueShares, returnShares, transferShares } from './captable';
import { isBarred, WAIT_DAYS } from './dealDay';
import type { Bar } from './dealDay';
import { worthForTax } from './estateTax';
import { FAIR_WITHIN, publicWorth } from './fairPrice';
import { addMoney, addMoneyTerms, nameProblem } from './founding';
import { basisOf } from './basis';
import { addBasis } from './gifts';
import { isDecidingExit, isSideOf, openMotion, pendingMotions, voidMotion } from './governance';
import { isHoldingId } from './holdingIds';
import { fillHole, holeOf, payerOf, reserveOf } from './holdingMoney';
import { isHolding, levelsOver, levelsUnder, mayOwn } from './holdings';
import { isByIdea } from './ideaWorth';
import { balance, transfer } from './ledger';
import { bornHolding, endCompany } from './lifecycle';
import { isLogoShape } from './logoShape';
import { addNews, concernsPlayer } from './news';
import { wouldBringIn } from './partners';
import { cancelPendingOf } from './pending';
import { saleBlock } from './playerBooks';
import { rejectedLately } from './proposals';
import { isRaising, voidRoundsOf } from './rounds';
import { leaveTalent } from './team';
import { settleThrough } from './through';
import { PUBLIC, RESHAPES, WORLD } from './types';
import type { Cents, CommandResult, Company, Day, ErrorCode, Holding, Id, Motion, Reshape, ReshapeCommand, ReshapeWhat, VoidWhy, World } from './types';
import { companyOf, mulDiv } from './util';

type HoldingCompany = Company & { holding: Holding };

const OK: CommandResult = { ok: true };
const refuse = (error: ErrorCode): CommandResult => ({ ok: false, error });
const isPositiveInteger = (n: number) => Number.isSafeInteger(n) && n > 0;

/** The shares a holding is founded with. */
const FIRST_SHARES = 1_000_000;
/** For how long shares that have gone between a holding and who decides for it do not go back: with the estimate of one year and that of another it would pay (R211, R223). */
const DEALT_DAYS = 730;

/** What so many shares of it are worth, by the same measure. */
const worthOf = (w: World, c: Company, shares: number): Cents => (c.sharesOutstanding === 0 ? 0 : mulDiv(publicWorth(w, c), shares, c.sharesOutstanding).quotient);

/** What a holding is worth as the measure of its new shares: one with nothing in it has them at a cent each. */
const measureOf = (w: World, c: Company): Cents => Math.max(publicWorth(w, c), 0) || c.sharesOutstanding;

/** The new shares of the holding for something worth that: at the same measure for both sides, rounded down. */
const newSharesFor = (w: World, c: Company, worth: Cents): number => mulDiv(worth, c.sharesOutstanding, measureOf(w, c)).quotient;

/**
 * How many new shares of the holding who brings in so many of that company would be given today: the terms to be sent with the command. For who has all of it already it is the
 * same how many they are: no more than there were, or one with little in it would end up with hundreds of millions of shares, each worth a cent or two.
 */
export function termsOf(w: World, holdingId: Id, companyId: Id, shares: number, giverId: Id): number {
  const into = companyOf(w, holdingId), fair = newSharesFor(w, into, worthOf(w, companyOf(w, companyId), shares));
  return into.shares[giverId] === into.sharesOutstanding ? Math.min(fair, into.sharesOutstanding) : fair;
}

/** The least cash to found a holding with, with so many companies under it: what it costs in its first year, or it would be below zero before anybody had paid it anything. */
export function leastCapital(w: World, companies: number): Cents {
  const { costY, perCompanyY } = w.pack.params.holding;
  return costY + perCompanyY * companies;
}

/** Whether all of the holding is theirs, by themself or through others that are: nobody else has a part of it, and there is nobody to ask. */
export function isAllTheirs(w: World, personId: Id, holdingId: Id): boolean {
  // Each once, however many ways there are up.
  const seen = new Set([holdingId]);
  for (const one of seen) {
    for (const key in companyOf(w, one).shares) {
      const id = Number(key);
      if (id === personId) continue;
      if (w.companies[id]?.holding === undefined) return false;
      seen.add(id);
    }
  }
  return true;
}

/** Why the player may not act for that holding; null if they may. */
export function chargeBlock(w: World, playerId: Id, holdingId: Id): ErrorCode | null {
  const c = w.companies[holdingId];
  if (c === undefined) return 'notFound';
  if (!isHolding(c)) return 'notAHolding';
  if (c.holding.blockedSince !== null) return 'groupBlocked';
  return voiceOf(w, holdingId) === playerId ? null : 'notInCharge';
}

/** Why nobody may change now what there is in the company, or who has it: new shares are being sold, or its holders are deciding whether it goes on. */
const busyBlock = (w: World, companyId: Id): ErrorCode | null => (isRaising(w, companyId) ? 'raising' : isDecidingExit(w, companyId) ? 'notAllowed' : null);

/** Why the holder may not give that many shares of the company today; null if they may. */
export function giveBlock(w: World, holderId: Id, companyId: Id, shares: number): ErrorCode | null {
  if (!isPositiveInteger(shares)) return 'invalidAmount';
  const c = w.companies[companyId];
  if (c === undefined) return 'notFound';
  return saleBlock(w, c, shares, holderId) ?? busyBlock(w, companyId);
}

/** Whether somebody would come to have shares that may not be theirs: the public those of a private company, a company those of `mayOwn`. */
function takersBlock(w: World, takers: Id[], companyId: Id): ErrorCode | null {
  if (takers.includes(PUBLIC) && !companyOf(w, companyId).listed) return 'hasPrivate';
  for (const id of takers) {
    const block = mayOwn(w, id, companyId);
    if (block !== null) return block;
  }
  return null;
}

/** Whether there is anybody in the holding besides who decides for whoever deals with it. */
const isWithOthers = (w: World, holdingId: Id, dealerId: Id): boolean => !isAllTheirs(w, voiceOf(w, dealerId) ?? dealerId, holdingId);

/**
 * Whose knowledge counts, and of which companies, in a change by which shares change hands (R211): whoever knows what others do not neither brings a company in, nor takes it out,
 * nor has it handed about, where there are others in the holding. It is of those who deal and of who decides for them.
 */
const barOn = (w: World, dealers: Id[], companies: Id[]): Bar => ({ people: [...new Set(dealers.map((id) => voiceOf(w, id) ?? id))], companies });
/** Of those companies, the ones on the market. */
const listedOf = (w: World, companyIds: Id[]): Id[] => companyIds.filter((id) => w.companies[id]?.listed === true);

/** Whether the holding owes more than all that it has: whoever put anything in it would pay its debts. */
const owesMore = (w: World, c: Company): boolean => isShort(w, c.id) && publicWorth(w, c) === 0;

const holderIds = (w: World, companyId: Id): Id[] => holdersOf(w, companyId).map(({ holderId }) => holderId);
const isShort = (w: World, holdingId: Id) => balance(w, holdingId) < 0;

/** The cash that a holding may give to whoever leaves it, or to who decides for it: what it does not need for the months ahead (R205); also one on which nobody decides, for that is a way out of it. */
export const spareOf = (w: World, c: Company): Cents => Math.max(0, balance(w, c.id) - reserveOf(w, c));

/** Whether shares of the company went the other way lately between that holding and who decides for it. */
export const dealtLately = (w: World, holdingId: Id, companyId: Id, way: 'in' | 'out'): boolean => backFrom(w, holdingId, companyId, way) !== null;

/** The first day on which they may go that way, if they went the other lately; null if they may today. */
export function backFrom(w: World, holdingId: Id, companyId: Id, way: 'in' | 'out'): Day | null {
  const day = w.companies[holdingId]?.holding?.dealt?.[companyId]?.[way === 'in' ? 'out' : 'in'];
  return day !== undefined && w.day - day < DEALT_DAYS ? day + DEALT_DAYS : null;
}

/** Notes that shares of the company have gone into the holding from who decides for it, or out of it to them; what is of more than two years ago, or of a company that is no more, is forgotten.
 * `dealerId` is who was on the other side, and `value` what those shares were counted for: where others are in it, and it was who decides for it, or one of their side, they keep it in mind (`lostByLast`). */
export function noteDealt(w: World, holdingId: Id, companyId: Id, way: 'in' | 'out', dealerId: Id, shares: number, value: Cents): void {
  const holding = w.companies[holdingId]?.holding;
  if (holding === undefined) return;
  const kept = Object.entries(holding.dealt ?? {}).filter(([id, { in: into, out }]) => w.companies[Number(id)] !== undefined && w.day - Math.max(into ?? 0, out ?? 0) < DEALT_DAYS);
  const all: NonNullable<Holding['dealt']> = Object.fromEntries(kept);
  holding.dealt = { ...all, [companyId]: { ...all[companyId], [way]: w.day } };
  const withId = voiceOf(w, holdingId), byId = voiceOf(w, dealerId);
  if (withId === null || byId === null || !isSideOf(w, withId, dealerId) || !isWithOthers(w, holdingId, dealerId)) return;
  holding.lastDeal = { companyId, way, shares, value, day: w.day, withId, ...(byId !== withId && { byId }) };
}

/** What a change comes to today: what is to be written in the motion, if there is one, or why it cannot be done. */
export type Terms = { ok: true; newShares: number; cash?: Cents } | { ok: false; error: ErrorCode };
const no = (error: ErrorCode): Terms => ({ ok: false, error });

/** Each of the changes: whether it can be done today and on what terms, who must agree besides who asks for it, and how it is done. */
interface Way {
  terms: (w: World, d: Reshape) => Terms;
  /** Who may keep it from being done today by what they know (`Bar`); null where there is nobody else in it. Of holdings that are there. */
  bar: (w: World, d: Reshape) => Bar | null;
  /** The holdings whose holders are asked, wherever there are others among them. */
  asks: (w: World, d: Reshape) => Id[];
  /** Does it, with no more than those new shares. */
  does: (w: World, d: Reshape, newShares: number) => void;
}

/** `Reshape.companyId` goes under `otherId`, from `fromId`. */
const contribute: Way = {
  terms(w, { companyId, otherId, fromId = 0, shares }) {
    const [c, into] = [w.companies[companyId], w.companies[otherId]];
    if (c === undefined || into === undefined) return no('notFound');
    const block = (companyId === otherId ? 'ownShares' : null) ?? giveBlock(w, fromId, companyId, shares) ?? mayOwn(w, otherId, companyId)
      ?? (isByIdea(w, c) ? 'stillAnIdea' : null) ?? mayOwn(w, fromId, otherId) ?? busyBlock(w, otherId)
      ?? (isWithOthers(w, otherId, fromId) && dealtLately(w, otherId, companyId, 'in') ? 'dealtLately' : null)
      // Nor is what others have brought to the one that gives lost in the debts of the one that has it.
      ?? (owesMore(w, into) && isHoldingId(fromId) && isWithOthers(w, fromId, fromId) ? 'insufficientCash' : null);
    if (block !== null) return no(block);
    const newShares = termsOf(w, otherId, companyId, shares, fromId);
    // Worth less than a share of the holding, or more than there may be shares.
    return newShares < 1 || !Number.isSafeInteger(into.sharesOutstanding + newShares) ? no('invalidAmount') : { ok: true, newShares };
  },
  bar: (w, { companyId, otherId, fromId = 0 }) => (isWithOthers(w, otherId, fromId) || (w.companies[fromId] !== undefined && isWithOthers(w, fromId, fromId))
    ? barOn(w, [fromId, otherId], [companyId, ...listedOf(w, [otherId])]) : null),
  asks: (w, { otherId, fromId = 0 }) => (w.companies[fromId] === undefined ? [otherId] : [fromId, otherId]),
  does(w, { companyId, otherId, fromId = 0, shares }, newShares) {
    const worth = worthOf(w, companyOf(w, companyId), shares);
    carryIn(w, fromId, otherId, companyId, shares, worth, newShares);
    transferShares(w, companyId, fromId, otherId, shares);
    issueShares(w, otherId, fromId, newShares);
    noteDealt(w, otherId, companyId, 'in', fromId, shares, worth);
    forgetGone(w, fromId, companyId);
  },
};

/** The holding gives `companyId` to its holders, to each their part in whole shares, and what is left over to the largest. */
const handUp: Way = {
  terms(w, { companyId, shares, fromId = 0 }) {
    if (w.companies[companyId] === undefined) return no('notFound');
    const block = (isShort(w, fromId) ? 'insufficientCash' : null) ?? giveBlock(w, fromId, companyId, shares) ?? takersBlock(w, holderIds(w, fromId), companyId) ?? busyBlock(w, fromId);
    return block === null ? { ok: true, newShares: 0 } : no(block);
  },
  bar: (w, { companyId, fromId = 0 }) => (isWithOthers(w, fromId, fromId) ? barOn(w, [fromId], listedOf(w, [companyId])) : null),
  asks: (_, { fromId = 0 }) => [fromId],
  does(w, { companyId, shares, fromId = 0 }) {
    const holders = holdersOf(w, fromId), { sharesOutstanding } = companyOf(w, fromId);
    // The part of what the holding is worth that leaves it, and so of what its shares have cost.
    const den = Math.max(1, publicWorth(w, companyOf(w, fromId))), num = Math.min(den, worthOf(w, companyOf(w, companyId), shares));
    const parts = holders.map(({ holderId, shares: held }) => ({ holderId, part: mulDiv(shares, held, sharesOutstanding).quotient }));
    parts[0]!.part += shares - parts.reduce((sum, { part }) => sum + part, 0);
    for (const { holderId, part } of parts) {
      if (part === 0) continue;
      carryOut(w, fromId, holderId, companyId, part, num, den);
      transferShares(w, companyId, fromId, holderId, part);
    }
  },
};

/** `companyId`, which is no more, goes into `otherId`: all it has, for new shares of the other to its holders. */
const merge: Way = {
  terms(w, { companyId, otherId }) {
    const [from, into] = [w.companies[companyId], w.companies[otherId]];
    if (from === undefined || into === undefined) return no('notFound');
    if (!isHolding(from) || !isHolding(into)) return no('notAHolding');
    if (from === into) return no('ownShares');
    const takers = holderIds(w, companyId).filter((id) => id !== otherId);
    const block = (isShort(w, companyId) ? 'insufficientCash' : null) ?? busyBlock(w, companyId) ?? busyBlock(w, otherId)
      ?? (takers.length === 0 ? null : takersBlock(w, takers, otherId))
      ?? companiesOf(w, companyId).filter((id) => id !== otherId).map((id) => mayOwn(w, otherId, id)).find((one) => one !== null)
      ?? (owesMore(w, into) ? 'insufficientCash' : null);
    if (block !== null) return no(block);
    const newShares = newSharesFor(w, into, publicWorth(w, from));
    return Number.isSafeInteger(into.sharesOutstanding + newShares) ? { ok: true, newShares } : no('invalidAmount');
  },
  bar: (w, { companyId, otherId }) => (isWithOthers(w, companyId, companyId) || isWithOthers(w, otherId, otherId)
    ? barOn(w, [companyId, otherId], listedOf(w, [companyId, otherId, ...companiesOf(w, companyId)])) : null),
  asks: (_, { companyId, otherId }) => [companyId, otherId],
  does(w, { companyId, otherId }, newShares) {
    const [from, into] = [companyOf(w, companyId) as HoldingCompany, companyOf(w, otherId) as HoldingCompany];
    // First what it has open with others: money and shares come back to it, and go along.
    cancelPendingOf(w, companyId);
    voidRoundsOf(w, companyId);
    const { sharesOutstanding } = from;
    // Cash that one of the two had put in the other was put in once.
    const [fromInto, intoFrom] = [part(into, companyId), part(from, otherId)];
    for (const { holderId, shares } of holdersOf(w, companyId)) {
      if (holderId === otherId) continue;
      const theirs = mulDiv(newShares, shares, sharesOutstanding).quotient;
      const books = booksOf(w, holderId);
      // What the shares of a relative had cost is known of the new ones as it was of these.
      if (books === null && theirs > 0) addBasis(w, holderId, otherId, basisOf(w, holderId, companyId), () => worthForTax(w, companyId, shares));
      if (theirs > 0) issueShares(w, otherId, holderId, theirs);
      if (books === null) continue;
      const [cost, day] = [books.costBasis[companyId], books.costDay[companyId]];
      delete books.costBasis[companyId];
      delete books.costDay[companyId];
      if (theirs > 0 && cost !== undefined) addCost(books, otherId, cost, day ?? w.day);
    }
    // Nobody has shares of themself: those that the one had of the other are no more, on either side.
    if ((into.shares[companyId] ?? 0) > 0) returnShares(w, otherId, companyId, into.shares[companyId]!);
    for (const id of [companyId, otherId]) for (const one of [from, into]) {
      delete one.holding.books.costBasis[id];
      delete one.holding.books.costDay[id];
    }
    for (const id of companiesOf(w, companyId)) {
      transferShares(w, id, companyId, otherId, companyOf(w, id).shares[companyId]!);
      const cost = from.holding.books.costBasis[id];
      if (cost !== undefined) addCost(into.holding.books, id, cost, from.holding.books.costDay[id] ?? w.day);
    }
    from.holding.books = { costBasis: {}, costDay: {}, lossCarry: 0 };
    transfer(w, companyId, otherId, balance(w, companyId), 'acquisition');
    into.holding.paidIn = Math.round(into.holding.paidIn * (1 - fromInto) + from.holding.paidIn * (1 - intoFrom));
    from.holding.paidIn = 0;
    if (from.holding.dealt !== undefined) into.holding.dealt = { ...from.holding.dealt, ...into.holding.dealt };
    into.holding.lastPaidOut = later(into.holding.lastPaidOut, from.holding.lastPaidOut);
    into.holding.lastReceived = later(into.holding.lastReceived, from.holding.lastReceived);
    const under = companiesOf(w, otherId).filter((id) => id !== companyId);
    endCompany(w, companyId, 'acquired', otherId);
    for (const id of under) syncBoard(w, companyOf(w, id));
  },
};

/**
 * To close a holding below zero, whoever has it through another pays by that one, which is right above. If none of those has enough, how much the player is to put first in the
 * one that has most of it (`addMoney`), in whole shares; null if they may not, or have not so much either (R213).
 */
export function topUpOf(w: World, askerId: Id, c: Company): { holdingId: Id; amount: Cents } | null {
  if (askerId !== w.playerId) return null;
  const [above] = waysOf(w, c, askerId).filter(({ holderId }) => isHoldingId(holderId)).sort((a, b) => b.shares - a.shares || a.holderId - b.holderId);
  if (above === undefined) return null;
  const terms = addMoneyTerms(w, askerId, companyOf(w, above.holderId));
  if (terms === null || terms.block !== null) return null;
  const amount = Math.ceil((holeOf(w, c) - balance(w, above.holderId)) / terms.pricePerShare) * terms.pricePerShare;
  return Number.isSafeInteger(amount) && amount <= balance(w, askerId) ? { holdingId: above.holderId, amount } : null;
}

/** The holding ends, and its holders have what it had. Below zero only if who asks for it (`fromId`), or what they have it through, pays what is missing: its debts are not left to nobody (R211, R213). */
const dissolve: Way = {
  terms(w, { companyId, fromId = 0 }) {
    const c = w.companies[companyId];
    if (c === undefined) return no('notFound');
    const takers = holderIds(w, companyId);
    const topUp = holeOf(w, c) > 0 && payerOf(w, fromId, c) === null ? topUpOf(w, fromId, c) ?? 'insufficientCash' : null;
    const block = (topUp === 'insufficientCash' ? topUp : null) ?? busyBlock(w, companyId)
      ?? companiesOf(w, companyId).map((id) => takersBlock(w, takers, id)).find((one) => one !== null) ?? null;
    return block === null ? { ok: true, newShares: 0, cash: topUp === null || topUp === 'insufficientCash' ? 0 : topUp.amount } : no(block);
  },
  bar: (w, { companyId, fromId = 0 }) => (isWithOthers(w, companyId, fromId) ? barOn(w, [fromId], listedOf(w, companiesOf(w, companyId))) : null),
  asks: (_, { companyId }) => [companyId],
  does(w, { companyId, fromId = 0 }) {
    const c = companyOf(w, companyId);
    const topUp = holeOf(w, c) > 0 && payerOf(w, fromId, c) === null ? topUpOf(w, fromId, c) : null;
    if (topUp !== null) addMoney(w, fromId, companyOf(w, topUp.holdingId), topUp.amount);
    fillHole(w, fromId, c);
    endCompany(w, companyId, 'liquidated');
  },
};

/**
 * Whoever leaves (`otherId`) gives back `shares` of the holding (`fromId`) and has as much of `companyId`, by the same measure: in whole shares of it, as many as there are, and
 * what is missing in cash.
 */
const branch: Way = {
  terms(w, { companyId, otherId, shares, fromId = 0 }) {
    const [sub, c] = [w.companies[companyId], w.companies[fromId]];
    if (sub === undefined || c === undefined || (sub.shares[fromId] ?? 0) === 0) return no('notFound');
    const { value, newShares, cash } = branchTerms(w, sub, c, shares);
    const block = giveBlock(w, otherId, fromId, shares) ?? (shares === c.sharesOutstanding ? 'nobodyElse' : null) ?? busyBlock(w, companyId) ?? mayOwn(w, otherId, companyId)
      ?? (voiceOf(w, fromId) === otherId && isWithOthers(w, fromId, otherId) && dealtLately(w, fromId, companyId, 'out') ? 'dealtLately' : null)
      ?? (cash > spareOf(w, c) || isShort(w, fromId) ? 'insufficientCash' : null)
      // Not those that the holding has promised to others.
      ?? (newShares === 0 ? null : saleBlock(w, sub, newShares, fromId));
    if (block !== null) return no(block);
    return value === 0 || newShares === 0 ? no('invalidAmount') : { ok: true, newShares, cash };
  },
  bar: (w, { companyId, otherId, fromId = 0 }) => (isWithOthers(w, fromId, otherId) ? barOn(w, [otherId], [companyId, ...listedOf(w, [fromId])]) : null),
  asks: (_, { fromId = 0 }) => [fromId],
  does(w, { companyId, otherId, shares, fromId = 0, cash: voted = Infinity }, most) {
    const [sub, c] = [companyOf(w, companyId), companyOf(w, fromId)];
    const { value, newShares, cash: rest } = branchTerms(w, sub, c, shares, most);
    // No more cash than was agreed on, also where it is less than all: it is within what a price may be off.
    const cash = Math.min(rest, spareOf(w, c), voted);
    // Paid for with cash are as many of the shares given back as it is worth: a sale, and taxed.
    const sold = mulDiv(cash, shares, value).quotient;
    if (cash > 0) {
      transfer(w, fromId, otherId, cash, 'purchase');
      onProceeds(w, otherId, fromId, 'sale', cash, sold);
      if (sold > 0) returnShares(w, fromId, otherId, sold);
    }
    const left = c.shares[otherId] ?? 0;
    carryOut(w, fromId, otherId, companyId, newShares, shares - sold, left, { leave: true });
    transferShares(w, companyId, fromId, otherId, newShares);
    returnShares(w, fromId, otherId, shares - sold);
    noteDealt(w, fromId, companyId, 'out', otherId, newShares, worthOf(w, sub, newShares));
    forgetGone(w, otherId, fromId);
  },
};

/** What those shares of the holding are worth, and how it is made up: whole shares of the branch, no more than `most`, and cash for the rest. */
function branchTerms(w: World, sub: Company, c: Company, shares: number, most = Infinity): { value: Cents; newShares: number; cash: Cents } {
  if (!isPositiveInteger(shares) || shares > c.sharesOutstanding) return { value: 0, newShares: 0, cash: 0 };
  const value = worthOf(w, c, shares), all = Math.max(1, publicWorth(w, sub));
  const newShares = Math.min(sub.shares[c.id] ?? 0, most, mulDiv(value, sub.sharesOutstanding, all).quotient);
  const cash = value - worthOf(w, sub, newShares);
  // Less than a share of the branch is paid only if there is the money: nobody is kept in for that.
  const isRest = cash <= Math.ceil(all / sub.sharesOutstanding);
  return { value, newShares, cash: isRest ? Math.min(cash, spareOf(w, c)) : cash };
}

const WAYS: Record<ReshapeWhat, Way> = { contribute, handUp, merge, dissolve, branch };

/** The part of the company that the holder has, 0..1. */
const part = (c: Company, holderId: Id): number => (c.shares[holderId] ?? 0) / c.sharesOutstanding;
const later = (a: Day | null, b: Day | null): Day | null => (a === null || b === null ? a ?? b : Math.max(a, b));

/** Adds a cost to those books, since that day: the day is the average by amount. */
function addCost({ costBasis, costDay }: HoldingCompany['holding']['books'], companyId: Id, cost: Cents, day: Day): void {
  const before = costBasis[companyId] ?? 0;
  if (cost === 0) return;
  costDay[companyId] = before === 0 ? day : Math.round(((costDay[companyId] ?? day) * before + day * cost) / (before + cost));
  costBasis[companyId] = before + cost;
}

/** Of a company of which the player has nothing left there is nothing to remember of what it paid them. */
function forgetGone(w: World, holderId: Id, companyId: Id): void {
  if (holderId === w.playerId && (w.companies[companyId]?.shares[holderId] ?? 0) === 0) delete w.player!.received[companyId];
}

/** Which holding a change is about: the one whose holders have more or less after it, or are asked first. */
const subjectOf = (d: Reshape): Id => (RESHAPES[d.what] === 'contribute' ? d.otherId : RESHAPES[d.what] === 'merge' || RESHAPES[d.what] === 'dissolve' ? d.companyId : d.fromId ?? 0);

/** The holdings that have others in them than who asks, and have not yet agreed: `agreed` has a bit for each of those that are asked. */
function stillToAsk(w: World, personId: Id, d: Reshape): { id: Id; bit: number }[] {
  return WAYS[RESHAPES[d.what]!].asks(w, d).map((id, i) => ({ id, bit: 1 << i }))
    .filter(({ id, bit }) => ((d.agreed ?? 0) & bit) === 0 && !isAllTheirs(w, personId, id));
}

/** Does it if it can be done and nobody is left to ask, or asks the next; says why not otherwise. */
function advance(w: World, personId: Id, d: Reshape, newShares: number, cash = 0): ErrorCode | null {
  const [next] = stillToAsk(w, personId, d);
  if (next !== undefined) {
    if (pendingMotions(w, next.id).some(({ kind, status }) => (kind === 'reshape' || kind === 'related') && status !== 'rejected')) return 'alreadyOpen';
    if (hasRefused(w, next.id, d)) return 'cooldown';
    openMotion(w, next.id, 'reshape', personId, { ...d, newShares, ...(cash > 0 && { cash }) });
    return null;
  }
  doIt(w, personId, { ...d, cash }, newShares);
  return null;
}

/** Carries it out, with the boards that follow and what is told of it. */
function doIt(w: World, askerId: Id, d: Reshape, newShares: number): void {
  const what = RESHAPES[d.what]!;
  const touched = touchedBy(w, d);
  const { name } = companyOf(w, subjectOf(d));
  // Asked before: a holding that ends has no more holders.
  const isPlayers = askerId === w.playerId || touched.some((id) => concernsPlayer(w, id, null));
  WAYS[what].does(w, d, newShares);
  for (const id of touched) if (w.companies[id] !== undefined) syncBoard(w, companyOf(w, id));
  tell(w, d, what, name, isPlayers);
}

/** Whether they have said no to that very change too lately to be asked again. */
const hasRefused = (w: World, holdingId: Id, d: Reshape): boolean => rejectedLately(w, holdingId, 'reshape') && w.motionIds.some((id) => {
  const { companyId, kind, status, payload } = w.motions[id]!;
  return companyId === holdingId && kind === 'reshape' && status === 'rejected' && payload.what === d.what && payload.companyId === d.companyId && payload.otherId === d.otherId;
});

/** Whose shares change hands, the highest first: their boards follow the same day. */
const touchedBy = (w: World, d: Reshape): Id[] =>
  [...new Set([d.fromId ?? 0, d.otherId, d.companyId])].filter((id) => w.companies[id] !== undefined).sort((a, b) => levelsUnder(w, b) - levelsUnder(w, a) || a - b);

function tell(w: World, d: Reshape, what: ReshapeWhat, name: string, isPlayers: boolean): void {
  const intoId = what === 'merge' ? d.otherId : null;
  if (what === 'merge' || what === 'dissolve') {
    addNews(w, { kind: 'holdingEnded', companyId: subjectOf(d), personId: null, data: { name, how: what, ...(intoId !== null && { intoId }) } }, isPlayers);
    return;
  }
  const { companyId, shares, fromId = 0, otherId } = d;
  addNews(w, { kind: 'groupChanged', companyId, personId: null, data: { name: companyOf(w, companyId).name, what, fromId, toId: what === 'handUp' ? 0 : otherId, shares } }, isPlayers);
}

/** Why the player may not ask for that change at all, whatever its terms; null if they may. */
function askBlock(w: World, playerId: Id, cmd: Exclude<ReshapeCommand, { c: 'foundHolding' }>): ErrorCode | null {
  switch (cmd.c) {
    case 'contribute':
      return chargeBlock(w, playerId, cmd.holdingId) ?? (cmd.via === undefined ? null : chargeBlock(w, playerId, cmd.via));
    case 'handUp':
      return chargeBlock(w, playerId, cmd.holdingId);
    case 'mergeHoldings':
      return chargeBlock(w, playerId, cmd.fromId) ?? chargeBlock(w, playerId, cmd.intoId);
    // A way out of a holding on which nobody decides: whoever has a part of it may ask.
    case 'dissolveHolding':
    case 'takeBranch': {
      const c = w.companies[cmd.holdingId];
      if (c === undefined) return 'notFound';
      if (!isHolding(c)) return 'notAHolding';
      return (c.shares[playerId] ?? 0) > 0 || voiceOf(w, c.id) === playerId ? null : 'notInCharge';
    }
  }
}

/** The change that the command asks for, as a motion has it. */
export function changeOf(playerId: Id, cmd: Exclude<ReshapeCommand, { c: 'foundHolding' }>): Reshape {
  const what = (one: ReshapeWhat) => RESHAPES.indexOf(one);
  switch (cmd.c) {
    case 'contribute':
      return newContribution({ ...cmd, fromId: cmd.via ?? playerId });
    case 'handUp':
      return { what: what('handUp'), companyId: cmd.companyId, otherId: 0, shares: cmd.shares, newShares: 0, fromId: cmd.holdingId };
    case 'mergeHoldings':
      return { what: what('merge'), companyId: cmd.fromId, otherId: cmd.intoId, shares: 0, newShares: 0, fromId: cmd.fromId };
    case 'dissolveHolding':
      return newDissolution(cmd.holdingId, playerId);
    case 'takeBranch':
      return { what: what('branch'), companyId: cmd.subId, otherId: playerId, shares: cmd.shares, newShares: 0, fromId: cmd.holdingId };
  }
}

/** The change by which somebody brings shares of a company into a holding. */
export const newContribution = ({ companyId, holdingId, shares, newShares, fromId }: { companyId: Id; holdingId: Id; shares: number; newShares: number; fromId: Id }): Reshape =>
  ({ what: RESHAPES.indexOf('contribute'), companyId, otherId: holdingId, shares, newShares, fromId });

/** The change by which a holding ends, if somebody who has a part of it asks for it. */
export const newDissolution = (holdingId: Id, askerId: Id): Reshape => ({ what: RESHAPES.indexOf('dissolve'), companyId: holdingId, otherId: 0, shares: 0, newShares: 0, fromId: askerId });

/** Who may keep that change from being done today by what they know; null if nobody. */
export function barOfChange(w: World, d: Reshape): Bar | null {
  const what = RESHAPES[d.what];
  if (what === undefined) return null;
  const { companyId, otherId, fromId = 0 } = d;
  const holdings = { contribute: [otherId], handUp: [fromId], merge: [companyId, otherId], dissolve: [companyId], branch: [fromId] }[what];
  // What it is about may be no more, or may never have been.
  return holdings.some((id) => w.companies[id]?.holding === undefined) ? null : WAYS[what].bar(w, d);
}

/** What that change comes to today, or why it cannot be asked for. */
export function termsToday(w: World, d: Reshape): Terms {
  const terms = WAYS[RESHAPES[d.what]!].terms(w, d);
  return terms.ok && isBarred(w, barOfChange(w, d)) ? no('insiderPeriod') : terms;
}

/** Does the change, or puts it to the vote of the others where there are some; says why not otherwise. `mayBe`: what else is asked of its terms of today. */
export function proposeChange(w: World, playerId: Id, d: Reshape, mayBe: (newShares: number, cash: Cents) => ErrorCode | null = () => null): ErrorCode | null {
  const terms = termsToday(w, d);
  return terms.ok ? mayBe(terms.newShares, terms.cash ?? 0) ?? advance(w, playerId, d, terms.newShares, terms.cash) : terms.error;
}

/** What a command comes to today, whoever must agree besides (groupPreview.ts): the change as a motion would have it, null for founding; or why it cannot be done. */
export function changeTerms(w: World, playerId: Id, cmd: ReshapeCommand): { block: ErrorCode } | { block: null; change: Reshape | null; newShares: number; cash: Cents } {
  if (cmd.c === 'foundHolding') {
    const block = foundingBlock(w, playerId, cmd);
    return block === null ? { block, change: null, newShares: FIRST_SHARES, cash: 0 } : { block };
  }
  const block = askBlock(w, playerId, cmd);
  if (block !== null) return { block };
  const change = changeOf(playerId, cmd), terms = termsToday(w, change);
  return terms.ok ? { block: null, change, newShares: terms.newShares, cash: terms.cash ?? 0 } : { block: terms.error };
}

/** The holdings whose others would be asked for that change, in order. */
export const holdingsAsked = (w: World, playerId: Id, d: Reshape): Id[] => stillToAsk(w, playerId, d).map(({ id }) => id);

/** Does the change as if whoever must agree had: on a copy of the world that is to be thrown away, or for who has agreed on it among themselves (groups.ts). */
export function changeAtOnce(copy: World, playerId: Id, d: Reshape | Founding, newShares: number, cash: Cents): void {
  if ('c' in d) found(copy, playerId, d);
  else doIt(copy, playerId, { ...d, cash }, newShares);
}

/** Founds a holding, or changes a group; where a holding has others in it, puts it to their vote. */
export function carryOutReshape(w: World, playerId: Id, cmd: ReshapeCommand): CommandResult {
  if (cmd.c === 'foundHolding') return found(w, playerId, cmd);
  const block = askBlock(w, playerId, cmd);
  if (block !== null) return refuse(block);
  const d = changeOf(playerId, cmd);
  const error = proposeChange(w, playerId, d, (today, cash) => {
    if (cmd.c === 'contribute' && today !== cmd.newShares) return 'termsChanged';
    // More money of theirs than they were shown is not taken; nor any, if they were shown none.
    if (cmd.c !== 'dissolveHolding' || cash <= (cmd.topUp ?? 0)) return null;
    return cmd.topUp === undefined ? 'insufficientCash' : 'termsChanged';
  });
  return error === null ? OK : refuse(error);
}

/** Whether what a deal comes to today is still what was agreed on, but for the little by which any estimate moves; beyond that whoever said yes would have to be asked again. */
export const stillHolds = (agreed: number, today: number): boolean => Math.abs(today - agreed) <= 1 + FAIR_WITHIN * agreed;

/** Has the vote count for nothing, for that reason. */
function lapse(w: World, m: Motion, why: VoidWhy): false {
  voidMotion(w, m, why);
  return false;
}

/** Has a deal that has passed wait for the day on which it may be done, if that is not too far; whether it waits. */
function waitFor(w: World, m: Motion): boolean {
  m.waitsSince ??= w.day;
  return w.day - m.waitsSince < WAIT_DAYS || lapse(w, m, 'notInTime');
}

/** Who may keep a holding from being closed today by a vote of its holders (`liquidation`): the shares it has are handed to them as when it is dissolved (R216). */
export const barOfClosing = (w: World, { companyId, proposerId }: Pick<Motion, 'companyId' | 'proposerId'>): Bar | null =>
  barOfChange(w, newDissolution(companyId, proposerId ?? w.companies[companyId]?.ceoId ?? 0));

/** Whether the vote that closes a holding has to wait for the day on which those shares may be traded, or has waited too long and counts for nothing; null if neither. */
export function closingWaits(w: World, m: Motion): 'waits' | 'lapsed' | null {
  if (!isBarred(w, barOfClosing(w, m))) return null;
  return waitFor(w, m) ? 'waits' : 'lapsed';
}

/**
 * Carries out a change of the group (`Reshape`) or a deal of the holding (`RelatedDeal`) that has passed, if it still can be: every condition is asked again, and what they agreed
 * to give is the most that is given. Otherwise nothing of it is done, and the vote counts for nothing. True if it has to wait, for who deals may not trade today what would change
 * hands: then it is to come up again tomorrow (R214), and until it may be done nothing else is asked of it.
 */
export function settleReshape(w: World, m: Motion): boolean {
  if (m.status !== 'passed') return false;
  if (m.kind === 'related') {
    const error = settleThrough(w, m);
    if (error === 'insiderPeriod' || error === 'purchaseKnown') return waitFor(w, m);
    return error !== null && lapse(w, m, error === 'unfairPrice' ? 'priceChanged' : 'termsChanged');
  }
  const agreed = m.payload as unknown as Reshape;
  const personId = m.proposerId;
  const what = RESHAPES[agreed.what];
  if (personId === null || what === undefined) return lapse(w, m, 'termsChanged');
  const asked = WAYS[what].asks(w, agreed).indexOf(m.companyId);
  const d: Reshape = { ...agreed, agreed: (agreed.agreed ?? 0) | (1 << Math.max(0, asked)) };
  // Where others are still to be asked they are at once: it is what is done that waits.
  if (isBarred(w, barOfChange(w, d)) && stillToAsk(w, personId, d).length === 0) return waitFor(w, m);
  const terms = WAYS[what].terms(w, d);
  if (!terms.ok) return lapse(w, m, 'termsChanged');
  // Of a branch the holding may have no more as many shares: that is not the price.
  const isGone = what === 'branch' && (w.companies[d.companyId]?.shares[d.fromId ?? 0] ?? 0) < agreed.newShares;
  if (!stillHolds(agreed.newShares, terms.newShares)) return lapse(w, m, isGone ? 'termsChanged' : 'priceChanged');
  // Whoever was asked to join says yes for themself, today as they did then.
  const { fromId = 0, otherId, companyId, shares } = d;
  const isGuest = what === 'contribute' && fromId !== personId && w.persons[fromId] !== undefined;
  const newShares = Math.min(agreed.newShares, terms.newShares);
  if (isGuest && !wouldBringIn(w, fromId, companyOf(w, otherId), companyId, shares, newShares)) return lapse(w, m, 'termsChanged');
  // What a dissolution costs who asked for it may have grown a little; what is paid to who leaves may not.
  const most = agreed.cash ?? 0, needed = terms.cash ?? 0;
  if (what === 'dissolve' && !stillHolds(most, Math.max(most, needed))) return lapse(w, m, 'termsChanged');
  return advance(w, personId, d, newShares, what === 'branch' ? Math.min(most, needed) : needed) !== null && lapse(w, m, 'termsChanged');
}

type Founding = Extract<ReshapeCommand, { c: 'foundHolding' }>;

/** Why the player may not found that holding today; null if they may. */
function foundingBlock(w: World, playerId: Id, { name, capital, shares, logo, under }: Founding): ErrorCode | null {
  const named = nameProblem(w, name);
  if (named !== null) return named;
  if (!Number.isSafeInteger(capital) || !Array.isArray(shares)) return 'invalidAmount';
  if (logo !== null && !isLogoShape(logo)) return 'invalidLogo';
  if (new Set(shares.map(([companyId]) => companyId)).size !== shares.length) return 'notAllowed';
  if (capital < leastCapital(w, shares.length)) return 'belowMinCapital';
  if (under !== undefined) {
    // Where there are others in it they would have to be asked for each step: they are, one at a time (`contribute`).
    const block = chargeBlock(w, playerId, under) ?? (isAllTheirs(w, playerId, under) ? null : 'notAllowed') ?? busyBlock(w, under);
    if (block !== null) return block;
  }
  // Those over it count too, and it is one itself.
  const over = under === undefined ? 0 : levelsOver(w, under);
  if (over + 1 > w.pack.params.holding.maxLevels) return 'tooManyLevels';
  for (const [companyId, count] of shares) {
    const block = giveBlock(w, under ?? playerId, companyId, count);
    if (block !== null) return block;
    if (isByIdea(w, companyOf(w, companyId))) return 'stillAnIdea';
    if (over + 1 + levelsUnder(w, companyId) > w.pack.params.holding.maxLevels) return 'tooManyLevels';
  }
  return capital + w.pack.params.holding.foundingCost > balance(w, playerId) ? 'insufficientCash' : null;
}

/** The player puts in money, and shares of theirs if they will, and has all of the holding; of one that is born under another, that one has it, for as much of its own. */
function found(w: World, playerId: Id, cmd: Founding): CommandResult {
  const block = foundingBlock(w, playerId, cmd);
  if (block !== null) return refuse(block);
  leaveTalent(w, playerId);
  const c = bornHolding(w, { name: cmd.name.trim(), ceoId: playerId, ...(cmd.logo !== null && { logo: structuredClone(cmd.logo) }) });
  transfer(w, playerId, WORLD, w.pack.params.holding.foundingCost, 'costs');
  transfer(w, playerId, c.id, cmd.capital, 'investment');
  onMoneyIn(w, c.id, cmd.capital);
  // What founding costs is lost, and is no part of what the shares were paid.
  onPurchase(w, playerId, c.id, cmd.capital, FIRST_SHARES);
  issueShares(w, c.id, playerId, FIRST_SHARES);
  if (cmd.under !== undefined) {
    bringUnder(w, playerId, c, cmd.under, cmd.shares);
    addNews(w, { kind: 'holdingFounded', companyId: c.id, personId: null, data: { name: c.name } }, true);
    return { ok: true, companyId: c.id };
  }
  for (const [companyId, shares] of [...cmd.shares].sort(([a], [b]) => a - b)) {
    carryIn(w, playerId, c.id, companyId, shares, worthOf(w, companyOf(w, companyId), shares), 0);
    transferShares(w, companyId, playerId, c.id, shares);
    forgetGone(w, playerId, companyId);
  }
  syncBoard(w, c);
  for (const [companyId] of cmd.shares) syncBoard(w, companyOf(w, companyId));
  addNews(w, { kind: 'holdingFounded', companyId: c.id, personId: null, data: { name: c.name } }, playerId === w.playerId);
  return { ok: true, companyId: c.id };
}

/** Puts a holding that is all theirs, and has nothing but its cash, under another that is too; and then in it those shares of what that one has. */
function bringUnder(w: World, playerId: Id, c: Company, underId: Id, shares: Founding['shares']): void {
  const bring = (fromId: Id, companyId: Id, holdingId: Id, count: number): void =>
    contribute.does(w, newContribution({ companyId, holdingId, shares: count, newShares: 0, fromId }), termsOf(w, holdingId, companyId, count, fromId));
  bring(playerId, c.id, underId, FIRST_SHARES);
  for (const [companyId, count] of [...shares].sort(([a], [b]) => a - b)) bring(underId, companyId, c.id, count);
  for (const id of [underId, c.id, ...shares.map(([companyId]) => companyId)]) syncBoard(w, companyOf(w, id));
}
