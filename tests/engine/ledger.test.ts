import { describe, expect, it } from 'vitest';
import { balance, newId, totalCash, transfer } from '../../src/engine/ledger';
import { ESCROW, PUBLIC, WORLD } from '../../src/engine/types';
import { mkWorld } from './helpers';

describe('ledger', () => {
  it('transfer conserves money and rejects bad amounts', () => {
    const w = mkWorld(1);
    transfer(w, WORLD, 10, 5_000_00, 'seed');
    expect(balance(w, 10)).toBe(5_000_00);
    expect(totalCash(w)).toBe(0);
    expect(() => transfer(w, 10, 11, -1, 'purchase')).toThrow();
    expect(() => transfer(w, 10, 11, 1.5, 'purchase')).toThrow();
  });

  it('rejects non-finite amounts and leaves balances alone', () => {
    const w = mkWorld(1);
    for (const bad of [NaN, Infinity, -Infinity, 2 ** 53]) {
      expect(() => transfer(w, WORLD, 10, bad, 'seed')).toThrow();
    }
    expect(w.cash).toEqual({});
  });

  it('moving zero or moving to oneself changes nothing', () => {
    const w = mkWorld(1);
    transfer(w, WORLD, 10, 0, 'seed');
    transfer(w, 10, 10, 100, 'purchase');
    expect(w.cash).toEqual({});
  });

  it('untouched accounts are empty and special accounts are distinct', () => {
    const w = mkWorld(1);
    expect(balance(w, 999)).toBe(0);
    expect([WORLD, PUBLIC, ESCROW]).toEqual([0, 1, 2]);
  });

  /** Accounts of nobody, which do nothing with what they hold. */
  const [A, B, C] = [3, 4, 5];
  const MOST = Number.MAX_SAFE_INTEGER;

  it('counts on when the world has paid out more than a number holds to the cent', () => {
    const w = mkWorld(1);
    // After a century and a half all the money there is passes 90,000 billion.
    for (const id of [A, B, C]) transfer(w, WORLD, id, 4e15, 'seed');
    transfer(w, PUBLIC, A, 1, 'purchase');
    expect(Object.values(w.cash).every(Number.isSafeInteger)).toBe(true);
    expect(totalCash(w)).toBe(0);
    expect(balance(w, A)).toBe(4e15 + 1);
    // An odd cent would be lost at once by a number that large.
    transfer(w, A, WORLD, 1, 'tax');
    transfer(w, B, WORLD, 3, 'tax');
    expect(totalCash(w)).toBe(0);
    transfer(w, A, PUBLIC, 1, 'purchase');
    for (const id of [A, B, C]) transfer(w, id, WORLD, balance(w, id), 'tax');
    expect(w.cash).toEqual({ [WORLD]: 0, [PUBLIC]: 0, [A]: 0, [B]: 0, [C]: 0 });
  });

  it('still sees a cent gone missing in a world that rich', () => {
    const w = mkWorld(1);
    for (const id of [A, B, C]) transfer(w, WORLD, id, 4e15, 'seed');
    w.cash[A]! += 1;
    expect(totalCash(w)).not.toBe(0);
    w.cash[A]! -= 2;
    expect(totalCash(w)).not.toBe(0);
  });

  it('goes on from a game saved just before that', () => {
    const w = mkWorld(1);
    // As the versions before kept it: the whole of it, as large as a number can be.
    w.cash = { [WORLD]: -MOST, [A]: MOST };
    expect(totalCash(w)).toBe(0);
    transfer(w, WORLD, B, MOST, 'seed');
    transfer(w, WORLD, C, 7, 'seed');
    expect(Number.isSafeInteger(balance(w, WORLD))).toBe(true);
    expect(totalCash(w)).toBe(0);
    expect([A, B, C].map((id) => balance(w, id))).toEqual([MOST, MOST, 7]);
  });

  it('keeps small sums as they always were', () => {
    const w = mkWorld(1);
    transfer(w, WORLD, A, 5, 'seed');
    transfer(w, A, PUBLIC, 2, 'purchase');
    expect(w.cash).toEqual({ [WORLD]: -5, [PUBLIC]: 2, [A]: 3 });
    transfer(w, PUBLIC, A, 2, 'purchase');
    transfer(w, A, WORLD, 5, 'tax');
    expect(Object.values(w.cash).every((x) => Object.is(x, 0))).toBe(true);
  });

  it('newId hands out consecutive ids', () => {
    const w = mkWorld(1);
    expect(newId(w)).toBe(10);
    expect(newId(w)).toBe(11);
    expect(w.nextId).toBe(12);
  });
});
