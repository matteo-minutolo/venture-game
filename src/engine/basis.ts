/**
 * What the shares of a relative had cost who gave or left them (`Person.basis`): the ledger alone, told by captable.ts of every share that goes. It loads next to nothing, for all the rest stands on that; what is
 * worth how much, and who gives what to whom, is for gifts.ts.
 */
import { setExtra } from './columns';
import type { Cents, Id, World } from './types';
import { mulDiv } from './util';

/**
 * What the shares of the company that somebody has have cost, for the tax on what they gain: of the player, what is in their books; of a relative, what is known of it (`Person.basis`); null where nothing is,
 * for who has bought theirs by themself was never asked.
 */
export function basisOf(w: World, holderId: Id, companyId: Id): Cents | null {
  if (holderId === w.playerId) return w.player!.costBasis[companyId] ?? 0;
  return w.persons[holderId]?.basis?.[companyId] ?? null;
}

export const setBasis = (w: World, personId: Id, companyId: Id, cost: Cents): void => setExtra(w.persons[personId]!, 'basis', { ...w.persons[personId]!.basis, [companyId]: cost });

/** Takes so much off what their shares of the company have cost, if it is known: as far as it goes. */
export function lowerBasis(w: World, personId: Id, companyId: Id, by: Cents): void {
  const before = w.persons[personId]?.basis?.[companyId];
  if (before !== undefined && by > 0) setBasis(w, personId, companyId, Math.max(0, before - by));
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
