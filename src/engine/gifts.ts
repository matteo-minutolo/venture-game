/** What who is played gives to relatives while alive: taxed as if it were inherited, and never given back but for debts. And what the shares that relatives were given had cost, for the day they sell them. */
import { setExtra } from './columns';
import { worthForTax } from './estateTax';
import { onPlayerGrant, onPlayerPurchase } from './playerBooks';
import type { Cents, CommandResult, GiftCommand, Id, World } from './types';
import { mulDiv } from './util';

/** STUB of Task 15. Not shares that are locked, for sale or of an idea; no more than leaves them able to live; the tax is that of `estateTax.ts`, asked with `cmd.tax`. */
export function carryOutGift(w: World, playerId: Id, cmd: GiftCommand): CommandResult {
  void [w, playerId, cmd];
  return { ok: false, error: 'notAllowed' };
}

/** STUB of Task 15: forgets the gifts that count no more (`EstateParams.gifts.countYears`). */
export function stepGiftsMonth(w: World): void {
  void w;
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
