/** A will as it is being written: what of each thing goes to whom, in thousandths. What is not said follows the rest, and the rest the rule. */
import type { Id, Will } from '../../../engine/types';
import type { EstateView } from '../../../engine/viewTypes';

export type RowKey = 'cash' | 'rest' | Id;
export type Parts = ReadonlyMap<Id, number>;
export interface WillDraft { heirId: Id | null; rows: ReadonlyMap<RowKey, Parts> }
export const WHOLE = 1000;

export const draftOf = (will: EstateView['will']): WillDraft => ({
  heirId: will?.heirId ?? null,
  rows: new Map<RowKey, Parts>(will === null ? [] : [
    ...Object.entries(will.shares).map(([id, parts]): [RowKey, Parts] => [Number(id), new Map(parts)]),
    ...(will.cash.length > 0 ? [['cash', new Map(will.cash)] as const] : []), ...(will.rest.length > 0 ? [['rest', new Map(will.rest)] as const] : []),
  ]),
});

const listOf = (parts: Parts | undefined): [Id, number][] => [...(parts ?? [])].filter(([, n]) => n > 0);
/** As the engine takes it; null for one that says nothing. */
export function willOf({ heirId, rows }: WillDraft): Omit<Will, 'day'> | null {
  if (heirId === null && rows.size === 0) return null;
  const companies = [...rows].filter((row): row is [Id, Parts] => typeof row[0] === 'number').sort(([a], [b]) => a - b);
  return { heirId, shares: Object.fromEntries(companies.map(([id, parts]) => [id, listOf(parts)])), cash: listOf(rows.get('cash')), rest: listOf(rows.get('rest')) };
}
export const isSame = (a: WillDraft, b: WillDraft): boolean => {
  const sorted = (draft: WillDraft) => JSON.stringify([draft.heirId, [...draft.rows].map(([key, parts]) => [String(key), listOf(parts).sort(([x], [y]) => x - y)]).sort(([x], [y]) => (x! < y! ? -1 : 1))]);
  return sorted(a) === sorted(b);
};

/** That whole among those, in proportion to what each has; what no thousandth can divide goes to who loses most by it, the first of them. */
export function shareOut(whole: number, weights: readonly [Id, number][]): Map<Id, number> {
  const sum = weights.reduce((total, [, n]) => total + n, 0);
  if (sum === 0) return new Map();
  const exact = weights.map(([id, n]) => ({ id, exact: (whole * n) / sum })), given = new Map(exact.map(({ id, exact: x }) => [id, Math.floor(x + 1e-9)]));
  let left = whole - [...given.values()].reduce((total, n) => total + n, 0);
  for (const { id } of [...exact].sort((a, b) => (b.exact % 1) - (a.exact % 1))) if (left-- > 0) given.set(id, given.get(id)! + 1);
  return given;
}
export const equally = (ids: readonly Id[]): Map<Id, number> => shareOut(WHOLE, ids.map((id) => [id, 1]));

/** That person is among those who have it, or no more; whoever has it has as much as the others. The last of them cannot be taken away. */
export function toggled(parts: Parts, id: Id): Parts {
  const those = listOf(parts).map(([one]) => one);
  const next = those.includes(id) ? those.filter((one) => one !== id) : [...those, id];
  return next.length === 0 ? parts : equally(next);
}

/** So much goes to that person, and the rest to the others who have it, in the same proportion as before; to `other` if nobody else has. */
export function withPart(parts: Parts, id: Id, part: number, other: Id | null): Parts {
  const mine = Math.max(0, Math.min(WHOLE, Math.round(part))), others = listOf(parts).filter(([one]) => one !== id);
  if (others.length === 0) return mine === WHOLE || other === null || other === id ? new Map([[id, WHOLE]]) : new Map([[id, mine], [other, WHOLE - mine]]);
  return new Map([[id, mine], ...shareOut(WHOLE - mine, others)]);
}

/** What the company, or the cash, would come to for each as things are: by what the engine says that each of them has. */
export function partsByRule(view: EstateView, key: Exclude<RowKey, 'rest'>): Parts {
  const has = view.heirs.map((heir): [Id, number] => [heir.person.id, key === 'cash' ? heir.cash : heir.shares.find(({ id }) => id === key)?.shares ?? 0]);
  return shareOut(WHOLE, has.filter(([, n]) => n > 0));
}

/** The parts of a row in whole hundredths that come to a hundred: what is lost in rounding goes to who loses most by it. None for a part under one. */
export const shownParts = (parts: Parts): Map<Id, number> => shareOut(100, [...parts].filter(([, n]) => n > 0));

/** The first more than half of it, and what is left to the others as before. */
export const MORE_THAN_HALF = 510;
