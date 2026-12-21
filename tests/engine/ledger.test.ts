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

  it('newId hands out consecutive ids', () => {
    const w = mkWorld(1);
    expect(newId(w)).toBe(10);
    expect(newId(w)).toBe(11);
    expect(w.nextId).toBe(12);
  });
});
