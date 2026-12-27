/** What who is played gives to relatives while alive: taxed as if it were inherited, and never given back but for debts. And what the shares that relatives were given had cost, for the day they sell them. */
import { setExtra } from './columns';
import { syncBoard } from './board';
import { note } from './bonds';
import { addMonths } from './calendar';
import { payTaxOf, taxOnGift, worthForTax } from './estateTax';
import { sellForCash } from './holdingMoney';
import { livingCostM } from './household';
import { isByIdea } from './ideaWorth';
import { relationOf } from './kin';
import { balance, transfer } from './ledger';
import { tellEstate } from './legacy';
import { handOver, onPlayerGrant, onPlayerPurchase, saleBlock } from './playerBooks';
import type { Cents, CommandResult, ErrorCode, Gift, GiftCommand, Id, World } from './types';
import { mulDiv } from './util';

/** Whom who is played may give something to, or leave it: their relatives, by blood or by marriage, whatever their age; not who they have separated from. */
export function mayInherit(w: World, playerId: Id, personId: Id): boolean {
  if (w.persons[personId]?.deathDay !== null || personId === playerId) return false;
  const relation = relationOf(w, playerId, personId);
  return relation !== null && relation !== 'former';
}

/** Those of the last year, by the day. */
const ofThisYear = (w: World, fromId: Id): Gift[] => w.gifts.filter(({ from, day }) => from === fromId && addMonths(day, 12) > w.day);
const isSame = (w: World, one: Gift, fromId: Id, toId: Id, companyId: Id | null): boolean => one.day === w.day && one.from === fromId && one.to === toId && one.companyId === companyId;

/** What it would come to today, and why it may not be; the tax is on top of what is given, and is the giver's to pay. */
export function giftTerms(w: World, playerId: Id, toId: Id, companyId: Id | null, amount: number): { value: Cents; tax: Cents; block: ErrorCode | null } {
  const no = (block: ErrorCode) => ({ value: 0, tax: 0, block });
  if (!Number.isSafeInteger(amount) || amount <= 0) return no('invalidAmount');
  if (!mayInherit(w, playerId, toId)) return no('notAnHeir');
  const c = companyId === null ? undefined : w.companies[companyId];
  if (companyId !== null && c === undefined) return no('notFound');
  const shut = c === undefined ? null : saleBlock(w, c, amount) ?? (isByIdea(w, c) ? 'stillAnIdea' : null);
  if (shut !== null) return no(shut);
  const value = c === undefined ? amount : worthForTax(w, c.id, amount), tax = taxOnGift(w, playerId, toId, value);
  const { gifts: { aYear }, tax: { keepMonths } } = w.pack.params.estate;
  const isMore = ofThisYear(w, playerId).some((one) => isSame(w, one, playerId, toId, companyId));
  const block = !isMore && ofThisYear(w, playerId).length >= aYear ? 'enoughGifts'
    : balance(w, playerId) - tax - (c === undefined ? amount : 0) < keepMonths * livingCostM(w) ? 'insufficientCash' : null;
  return { value, tax, block };
}

/** Who is thanked for less than they live on in a year is thanked for less. */
const thanksFor = (w: World, value: Cents): number => Math.min(1, value / (12 * w.pack.params.lifestyles[1]));

/** Given away for good, with what it had cost. No more tax than was shown is ever taken. */
export function carryOutGift(w: World, playerId: Id, { to, companyId, amount, tax: shown }: GiftCommand): CommandResult {
  const { value, tax, block } = giftTerms(w, playerId, to, companyId, amount);
  if (block !== null) return { ok: false, error: block };
  if (!(tax <= shown)) return { ok: false, error: 'termsChanged' };
  payTaxOf(w, playerId, tax);
  if (companyId === null) transfer(w, playerId, to, amount, 'gift');
  else {
    handOver(w, companyId, to, amount);
    note(w, to, playerId, 'gaveShares', companyId, undefined, thanksFor(w, value));
    syncBoard(w, w.companies[companyId]!);
  }
  const today = w.gifts.find((one) => isSame(w, one, playerId, to, companyId)), shares = companyId === null ? 0 : amount;
  if (today === undefined) w.gifts.push({ from: playerId, to, day: w.day, companyId, shares, value, tax });
  else Object.assign(today, { shares: today.shares + shares, value: today.value + value, tax: today.tax + tax });
  tellEstate(w, 'giftMade', { personId: to, companyId }, { ...(companyId === null ? { cash: amount } : { companies: 1 }), ...(tax > 0 && { tax }) });
  return { ok: true };
}

/** Each month: those of so long ago count no more. */
export function stepGiftsMonth(w: World): void {
  const lasting = (gift: Gift) => addMonths(gift.day, 12 * w.pack.params.estate.gifts.countYears) > w.day;
  if (!w.gifts.every(lasting)) w.gifts = w.gifts.filter(lasting);
}

/**
 * Who gave has nothing left and still owes: what they gave in the last years answers for it, the last first, and only as far as it takes. Whoever had it pays what it was worth that day, selling for it what they
 * have to; what they have not, or have no more, is not asked. It is the only way by which money comes back from a relative while they live.
 */
export function callBackGifts(w: World, giverId: Id, missing: () => Cents): void {
  const { answerYears } = w.pack.params.estate.gifts;
  for (const gift of w.gifts.filter(({ from, day }) => from === giverId && addMonths(day, 12 * answerYears) > w.day).reverse()) {
    const asked = Math.min(gift.value, missing());
    if (asked <= 0 || w.persons[gift.to]?.deathDay !== null) continue;
    if (balance(w, gift.to) < asked) sellForCash(w, gift.to, asked, () => {});
    const cash = Math.min(asked, Math.max(0, balance(w, gift.to)));
    if (cash === 0) continue;
    transfer(w, gift.to, giverId, cash, 'gift');
    gift.value -= cash;
    tellEstate(w, 'giftAnswers', { personId: gift.to }, { cash });
  }
  w.gifts = w.gifts.filter(({ value }) => value > 0);
}

// ---- What the shares of a relative had cost

/**
 * What the shares of the company that somebody has have cost, for the tax on what they gain: of the player, what is in their books; of a relative, what is known of it (`Person.basis`); null where nothing is,
 * for who has bought theirs by themself was never asked.
 */
export function basisOf(w: World, holderId: Id, companyId: Id): Cents | null {
  if (holderId === w.playerId) return w.player!.costBasis[companyId] ?? 0;
  return w.persons[holderId]?.basis?.[companyId] ?? null;
}

const setBasis = (w: World, personId: Id, companyId: Id, cost: Cents): void => setExtra(w.persons[personId]!, 'basis', { ...w.persons[personId]!.basis, [companyId]: cost });

/**
 * A relative is about to have more shares of the company, that have cost so much, or nobody knows what (null): then they count for what they are worth, `worth`. Nothing is written as long as of none of theirs
 * it is known; and as soon as it is of some, the others they had count for what they are worth today.
 */
export function addBasis(w: World, personId: Id, companyId: Id, cost: Cents | null, worth: () => Cents): void {
  const before = w.persons[personId]?.basis?.[companyId];
  if (w.persons[personId] === undefined || (cost === null && before === undefined)) return;
  setBasis(w, personId, companyId, (before ?? worthForTax(w, companyId, w.companies[companyId]!.shares[personId] ?? 0)) + (cost ?? worth()));
}

/** Takes so much off what their shares of the company have cost, if it is known: as far as it goes. */
export function lowerBasis(w: World, personId: Id, companyId: Id, by: Cents): void {
  const before = w.persons[personId]?.basis?.[companyId];
  if (before !== undefined && by > 0) setBasis(w, personId, companyId, Math.max(0, before - by));
}

/** Somebody is about to have so many shares of the company for nothing, from who had paid `cost` for them, or null: it goes on being what they have cost. Nobody has less to pay on a gain because they were given. */
export function takeWithCost(w: World, personId: Id, companyId: Id, shares: number, cost: Cents | null): void {
  const worth = () => worthForTax(w, companyId, shares);
  if (personId !== w.playerId) return addBasis(w, personId, companyId, cost, worth);
  const paid = cost ?? worth();
  if (paid > 0) onPlayerPurchase(w, personId, companyId, paid);
  else onPlayerGrant(w, personId, companyId);
}

/**
 * Whoever had `held` shares of the company has `gone` fewer: what they had cost goes with them, in proportion. Told by captable.ts wherever shares leave somebody; whoever taxes a sale reads `basis`
 * before the shares go, as for the player (`onProceeds`, books.ts).
 */
export function trimBasis(w: World, holderId: Id, companyId: Id, held: number, gone: number): void {
  const person = w.persons[holderId];
  const cost: Cents | undefined = person?.basis?.[companyId];
  if (cost === undefined) return;
  const left = { ...person!.basis!, [companyId]: cost - mulDiv(cost, gone, held).quotient };
  if (held === gone) delete left[companyId];
  setExtra(person!, 'basis', Object.keys(left).length === 0 ? undefined : left);
}
