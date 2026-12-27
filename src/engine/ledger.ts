/**
 * Every cash movement goes through `transfer()`, so the sum of all balances
 * is always exactly zero.
 *
 * The world and the public are nobody: what they hold is never read, it only makes
 * the sum come to zero. And it grows with all the money there is, which after some
 * 130 years of a full world is more than a number holds to the cent (2^53 cents,
 * 90,000 billion): so their balances go round, like a meter, every `ROUND` cents,
 * and the sum is taken the same way. Below `ROUND` nothing differs from before.
 */
import { isHoldingId } from './holdingIds';
import { PUBLIC, WORLD } from './types';
import type { Cents, Id, World } from './types';

/** Two sums below it add up to a number still exact. */
const ROUND = 2 ** 52;

const goesRound = (id: Id) => id === WORLD || id === PUBLIC;

/** The remainder, exact for any integer, and never the negative zero. */
const within = (amount: number) => (amount % ROUND) + 0;

export type Reason =
  | 'revenue' | 'costs' | 'investment' | 'refund' | 'purchase' | 'dividend' | 'tax' | 'living'
  | 'salary' | 'acquisition' | 'liquidation' | 'fundInflow' | 'fundDistribution' | 'inheritance'
  /** What a choice of the player's life costs, and money lent, both ways. */
  | 'life' | 'loan'
  /** What goes to who the player separates from. */
  | 'settlement'
  /** Given to a relative, or asked back for debts. */
  | 'gift'
  | 'seed';

/** `_reason` documents the movement at the call site; it is not stored. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function transfer(w: World, from: Id, to: Id, amount: Cents, _reason: Reason): void {
  if (!Number.isSafeInteger(amount) || amount < 0) {
    throw new RangeError(`transfer: invalid amount ${amount}`);
  }
  if (amount === 0 || from === to) return;
  // A balance kept by a version before may be beyond `ROUND`, though exact: brought within first.
  setBalance(w, from, goesRound(from) ? within(within(balance(w, from)) - within(amount)) : balance(w, from) - amount);
  setBalance(w, to, goesRound(to) ? within(within(balance(w, to)) + within(amount)) : balance(w, to) + amount);
}

function setBalance(w: World, id: Id, cash: Cents): void {
  if (isHoldingId(id)) (w.holdingCash ??= {})[id] = cash;
  else w.cash[id] = cash;
}

export function balance(w: World, id: Id): Cents {
  return (isHoldingId(id) ? w.holdingCash?.[id] : w.cash[id]) ?? 0;
}

/** Of who is no more; they are to have nothing left. */
export function closeAccount(w: World, id: Id): void {
  if (!isHoldingId(id)) delete w.cash[id];
  else if (w.holdingCash !== undefined) {
    delete w.holdingCash[id];
    // Not deleted: see `World.holdingCash`.
    if (Object.keys(w.holdingCash).length === 0) w.holdingCash = undefined;
  }
}

/**
 * Sum of all balances: must be 0. Taken round every `ROUND` cents, as the balances of the
 * world and the public are, and exact however much money there is: adding it up as it
 * is would lose cents beyond 2^53.
 */
export function totalCash(w: World): Cents {
  let sum = 0;
  for (const accounts of [w.cash, w.holdingCash ?? {}]) for (const id in accounts) sum = within(sum + within(accounts[id]!));
  return sum;
}

export function newId(w: World): Id {
  return w.nextId++;
}
