/** The will: who has what of who is played, written while they live and changed as often as they like; carried out by estate.ts, which mends by the rule without a will whatever is no more. And what it would come to today. */
import { controllerOf } from './board';
import { blocOf, companiesDecidedBy, voiceOf } from './blocs';
import { companiesOf } from './captable';
import { slightsOf, whoHasTheRest } from './estate';
import type { Slight } from './estate';
import { taxNeedOf, untaxedOf } from './estateTax';
import type { TaxNeed } from './estateTax';
import { mayInherit } from './gifts';
import { copyToDieIn } from './groupPreview';
import { isHolding } from './holdings';
import { balance } from './ledger';
import { tellEstate, WHOLE } from './legacy';
import { settleDeath } from './people';
import { closeAffairs } from './succession';
import type { Bequest, Cents, CommandResult, ErrorCode, EstatePart, Id, TaxDue, Will, WillCommand, World } from './types';

/** The most that one line of a will may name: nothing in a save is without an end. */
export const MOST_HEIRS = 20;

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** Why a line of a will cannot be; null if it can. An empty one says nothing. */
function lineBlock(w: World, playerId: Id, line: unknown): ErrorCode | null {
  if (!Array.isArray(line) || line.length > MOST_HEIRS || !line.every((one) => Array.isArray(one) && one.length === 2 && Number.isSafeInteger(one[1]) && one[1] > 0)) return 'willParts';
  const all = line as Bequest[];
  if (all.length === 0) return null;
  if (!all.every(([id]) => mayInherit(w, playerId, id))) return 'notAnHeir';
  return new Set(all.map(([id]) => id)).size < all.length || all.reduce((sum, [, part]) => sum + part, 0) !== WHOLE ? 'willParts' : null;
}

/** Why the will could not be written as it is; null if it could. */
export function willBlock(w: World, playerId: Id, will: Omit<Will, 'day'>): ErrorCode | null {
  if (!isRecord(will) || !isRecord(will.shares)) return 'notAllowed';
  if (will.heirId !== null && !mayInherit(w, playerId, will.heirId)) return 'notAnHeir';
  return [...Object.values(will.shares), will.cash, will.rest].map((line) => lineBlock(w, playerId, line)).find((block) => block !== null) ?? null;
}

/** A copy of it with today's date, and without what they have no shares of: it would say nothing. */
function writtenOf(w: World, playerId: Id, { heirId, shares, cash, rest }: Omit<Will, 'day'>): Will {
  const line = (parts: readonly Bequest[]) => parts.map(([id, part]): Bequest => [id, part]);
  const theirs = Object.entries(shares).filter(([id, parts]) => parts.length > 0 && (w.companies[Number(id)]?.shares[playerId] ?? 0) > 0);
  return { day: w.day, heirId, shares: Object.fromEntries(theirs.map(([id, parts]) => [id, line(parts)])), cash: line(cash), rest: line(rest) };
}

export function carryOutWill(w: World, playerId: Id, { will }: WillCommand): CommandResult {
  if (will === null) {
    delete w.wills[playerId];
    return { ok: true };
  }
  const block = willBlock(w, playerId, will);
  if (block !== null) return { ok: false, error: block };
  tellEstate(w, 'willWritten', {}, { how: w.wills[playerId] === undefined ? 'first' : 'changed' });
  w.wills[playerId] = writtenOf(w, playerId, will);
  return { ok: true };
}

/** Who decides in a company or a holding: whoever has more than half of it, by themself, through holdings and with who votes as they say; of a holding also who leads it, where that is enough (`voiceOf`). Null for nobody. */
export function whoDecides(w: World, companyId: Id): Id | null {
  const c = w.companies[companyId];
  if (c === undefined) return null;
  return isHolding(c) ? voiceOf(w, companyId) : controllerOf(blocOf(w, c), c.sharesOutstanding);
}

export interface WillPreview {
  /** What each would have, the first who is offered first to go on as; empty for nobody. */
  parts: EstatePart[];
  /** All of it before the tax; the tax; and up to what sum there would be none. */
  total: Cents;
  tax: Cents;
  untaxed: Cents;
  /** What of the tax, and of other taxes still due, would be paid later, and by whom. */
  due: TaxDue[];
  /** Of each heir with something to pay later: how much, and whether the cash they would have is enough for it (`shortFrom`). */
  needs: ({ personId: Id } & TaxNeed)[];
  /** Of every company or holding on whose shares they decide, or of which they have some: who decides today, and who would. */
  rules: { companyId: Id; now: Id | null; after: Id | null }[];
  /** Who would hold it against whom, by what each would have: how they really are is not in it (`seenOpinion` says what may be told). */
  slights: Slight[];
  /** Who has what the will does not say, where nobody has it by the rule (`whoHasTheRest`); null if there is nothing that it does not say. */
  omitted: Id | null;
  /** The world as it would be, to be looked at and thrown away. */
  after: World;
}

/**
 * What they would leave if it were today, with that will, or with none: worked out by the very functions that would do it, on a copy. The will must be one that could be written (`willBlock`). `bury`: all that is
 * done of it in that copy, and what each has had; what is theirs moves, and no more, unless told.
 */
export function willPreview(w: World, will: Omit<Will, 'day'> | null, bury: (after: World) => EstatePart[] = (after) => settleDeath(after, after.playerId!)): WillPreview {
  const me = w.playerId!, after = copyToDieIn(w);
  if (will === null) delete after.wills[me];
  else after.wills[me] = writtenOf(w, me, will);
  after.persons[me]!.deathDay = w.day;
  closeAffairs(after, me);
  const known = new Set(w.taxDue.filter(({ personId }) => personId !== me).map(({ personId, fromId }) => `${personId}:${fromId}`));
  const written = after.wills[me], has = written !== undefined && written.rest.length === 0 && ((balance(after, me) > 0 && written.cash.length === 0) || companiesOf(after, me).some((id) => (written.shares[id]?.length ?? 0) === 0));
  const omitted = has ? whoHasTheRest(after, me) : null;
  const parts = bury(after);
  const needs = parts.flatMap(({ personId }) => {
    const need = taxNeedOf(after, personId);
    return need === null ? [] : [{ personId, ...need }];
  });
  const ids = [...new Set([...(w.holdings[me] ?? []), ...companiesDecidedBy(w, me)])].sort((a, b) => a - b);
  return {
    parts, total: parts.reduce((sum, { value }) => sum + value, 0), tax: parts.reduce((sum, { tax }) => sum + tax, 0), untaxed: untaxedOf(after, me, parts),
    due: after.taxDue.filter(({ personId, fromId }) => !known.has(`${personId}:${fromId}`)), rules: ids.map((companyId) => ({ companyId, now: whoDecides(w, companyId), after: whoDecides(after, companyId) })),
    omitted, needs, slights: slightsOf(w, me, parts), after,
  };
}
