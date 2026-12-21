import { describe, expect, it } from 'vitest';
import {
  assertCapTableConsistent,
  cancelAllShares,
  companiesOf,
  holdersOf,
  issueShares,
  stake,
  transferShares,
} from '../../src/engine/captable';
import { mkCompany, mkWorld } from './helpers';

const A = 100;
const B = 101;
const C = 102;

/** A company split 600k to A and 400k to B. */
function setup() {
  const w = mkWorld(1);
  const id = mkCompany(w).id;
  issueShares(w, id, A, 600_000);
  issueShares(w, id, B, 400_000);
  assertCapTableConsistent(w, id);
  return { w, id };
}

describe('issueShares', () => {
  it('adds shares to the holder and to the outstanding total', () => {
    const { w, id } = setup();
    expect(stake(w, id, A)).toBe(0.6);
    expect(stake(w, id, B)).toBe(0.4);
    expect(w.companies[id]!.sharesOutstanding).toBe(1_000_000);
    expect(w.holdings[A]).toEqual([id]);
  });

  it('accumulates on an existing holder without duplicating the index', () => {
    const { w, id } = setup();
    issueShares(w, id, A, 1);
    assertCapTableConsistent(w, id);
    expect(w.companies[id]!.shares[A]).toBe(600_001);
    expect(w.holdings[A]).toEqual([id]);
  });

  it('refuses a total beyond the safe integers, leaving the table unchanged', () => {
    const { w, id } = setup();
    const before = JSON.stringify(w);
    expect(() => issueShares(w, id, C, Number.MAX_SAFE_INTEGER)).toThrow();
    expect(JSON.stringify(w)).toBe(before);
  });
});

describe('transferShares', () => {
  it('moves part of a holding', () => {
    const { w, id } = setup();
    transferShares(w, id, A, C, 100_000);
    assertCapTableConsistent(w, id);
    expect(w.companies[id]!.shares).toEqual({ [A]: 500_000, [B]: 400_000, [C]: 100_000 });
    expect(w.companies[id]!.sharesOutstanding).toBe(1_000_000);
    expect(w.holdings[C]).toEqual([id]);
  });

  it('removes a holder that sells everything', () => {
    const { w, id } = setup();
    transferShares(w, id, B, C, 400_000);
    assertCapTableConsistent(w, id);
    expect(holdersOf(w, id).map((h) => h.holderId)).toEqual([A, C]);
    expect(B in w.companies[id]!.shares).toBe(false);
    expect(B in w.holdings).toBe(false);
    expect(stake(w, id, B)).toBe(0);
  });

  it.each([
    ['more than held', B, C, 400_001],
    ['from a non-holder', C, A, 1],
    ['to self', A, A, 1],
  ])('refuses a transfer %s, changing nothing', (_name, from, to, n) => {
    const { w, id } = setup();
    const before = JSON.stringify(w);
    expect(() => transferShares(w, id, from, to, n)).toThrow();
    expect(JSON.stringify(w)).toBe(before);
  });
});

describe('share counts', () => {
  it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1])(
    'refuses %s',
    (n) => {
      const { w, id } = setup();
      const before = JSON.stringify(w);
      expect(() => issueShares(w, id, A, n)).toThrow();
      expect(() => transferShares(w, id, A, C, n)).toThrow();
      expect(JSON.stringify(w)).toBe(before);
    },
  );
});

describe('cancelAllShares', () => {
  it('empties the table and drops the company from every holder', () => {
    const { w, id } = setup();
    const other = mkCompany(w).id;
    issueShares(w, other, A, 10);
    cancelAllShares(w, id);
    assertCapTableConsistent(w, id);
    assertCapTableConsistent(w, other);
    expect(w.companies[id]!.shares).toEqual({});
    expect(w.companies[id]!.sharesOutstanding).toBe(0);
    expect(holdersOf(w, id)).toEqual([]);
    expect(companiesOf(w, A)).toEqual([other]);
    expect(B in w.holdings).toBe(false);
    expect(stake(w, id, A)).toBe(0);
  });
});

describe('holdersOf', () => {
  it('sorts by shares descending, then holder id ascending', () => {
    const w = mkWorld(1);
    const id = mkCompany(w).id;
    issueShares(w, id, C, 5);
    issueShares(w, id, B, 9);
    issueShares(w, id, A, 5);
    expect(holdersOf(w, id)).toEqual([
      { holderId: B, shares: 9 },
      { holderId: A, shares: 5 },
      { holderId: C, shares: 5 },
    ]);
  });
});

describe('companiesOf', () => {
  it('lists company ids in ascending order whatever the order of issue', () => {
    const w = mkWorld(1);
    const first = mkCompany(w).id;
    const second = mkCompany(w).id;
    const third = mkCompany(w).id;
    for (const id of [third, first, second]) issueShares(w, id, A, 1);
    expect(companiesOf(w, A)).toEqual([first, second, third]);
    expect(w.holdings[A]).toEqual([first, second, third]);
    expect(companiesOf(w, B)).toEqual([]);
  });

  it('returns a copy of the index', () => {
    const { w, id } = setup();
    companiesOf(w, A).push(999);
    expect(w.holdings[A]).toEqual([id]);
  });
});

describe('unknown company', () => {
  it('is refused by every function', () => {
    const w = mkWorld(1);
    expect(() => issueShares(w, 999, A, 1)).toThrow();
    expect(() => transferShares(w, 999, A, B, 1)).toThrow();
    expect(() => cancelAllShares(w, 999)).toThrow();
    expect(() => stake(w, 999, A)).toThrow();
    expect(() => holdersOf(w, 999)).toThrow();
    expect(() => assertCapTableConsistent(w, 999)).toThrow();
  });
});

describe('assertCapTableConsistent', () => {
  it('detects shares that do not add up', () => {
    const { w, id } = setup();
    w.companies[id]!.sharesOutstanding += 1;
    expect(() => assertCapTableConsistent(w, id)).toThrow();
  });

  it('detects a holder missing from the index', () => {
    const { w, id } = setup();
    delete w.holdings[A];
    expect(() => assertCapTableConsistent(w, id)).toThrow();
  });

  it('detects an index entry without shares', () => {
    const { w, id } = setup();
    w.holdings[C] = [id];
    expect(() => assertCapTableConsistent(w, id)).toThrow();
  });
});
