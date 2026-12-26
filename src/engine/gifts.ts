/** What who is played gives to relatives while alive: taxed as if it were inherited, and never given back but for debts. And what the shares that relatives were given had cost, for the day they sell them. */
import { setExtra } from './columns';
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

/**
 * Whoever had `held` shares of the company has `gone` fewer: what they had cost goes with them, in proportion. Told by captable.ts wherever shares leave somebody; whoever taxes a sale reads `basis`
 * before the shares go, as for the player (Task 15: `onProceeds`, books.ts).
 */
export function trimBasis(w: World, holderId: Id, companyId: Id, held: number, gone: number): void {
  const person = w.persons[holderId];
  const cost: Cents | undefined = person?.basis?.[companyId];
  if (cost === undefined) return;
  const left = { ...person!.basis!, [companyId]: cost - mulDiv(cost, gone, held).quotient };
  if (held === gone) delete left[companyId];
  setExtra(person!, 'basis', Object.keys(left).length === 0 ? undefined : left);
}
