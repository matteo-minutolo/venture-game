/**
 * Every cash movement goes through `transfer()`, so the sum of all balances
 * is always exactly zero.
 */
import type { Cents, Id, World } from './types';

export type Reason =
  | 'revenue' | 'costs' | 'investment' | 'refund' | 'purchase' | 'dividend' | 'tax' | 'living'
  | 'salary' | 'acquisition' | 'liquidation' | 'fundInflow' | 'fundDistribution' | 'inheritance'
  | 'seed';

/** `_reason` documents the movement at the call site; it is not stored. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function transfer(w: World, from: Id, to: Id, amount: Cents, _reason: Reason): void {
  if (!Number.isSafeInteger(amount) || amount < 0) {
    throw new RangeError(`transfer: invalid amount ${amount}`);
  }
  if (amount === 0 || from === to) return;
  w.cash[from] = balance(w, from) - amount;
  w.cash[to] = balance(w, to) + amount;
}

export function balance(w: World, id: Id): Cents {
  return w.cash[id] ?? 0;
}

/** Sum of all balances: must be 0. */
export function totalCash(w: World): Cents {
  return Object.values(w.cash).reduce((sum, amount) => sum + amount, 0);
}

export function newId(w: World): Id {
  return w.nextId++;
}
