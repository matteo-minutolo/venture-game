import { describe, expect, it } from 'vitest';
import { assertCapTableConsistent, issueShares, stake } from '../../src/engine/captable';
import { openMotion } from '../../src/engine/governance';
import { balance, totalCash, transfer } from '../../src/engine/ledger';
import {
  executeIpo, maybeProposeIpo, resetDailyTrading, stepPricesDay, tradeListed,
} from '../../src/engine/listed';
import { commit, openRound } from '../../src/engine/rounds';
import { ESCROW, PUBLIC, WORLD } from '../../src/engine/types';
import type { Cents, Company, Id, World } from '../../src/engine/types';
import { trueValuePerShare } from '../../src/engine/valuation';
import { mkCompany, mkPerson, mkWorld } from './helpers';

function give(w: World, holderId: Id, cash: Cents): void {
  transfer(w, WORLD, holderId, cash, 'seed');
}

/** A year of flat monthly revenue. */
function year(w: World, revenue: Cents) {
  return Array.from({ length: 12 }, () => ({
    day: w.day, revenue, profit: 0, cash: 0, valuation: 0,
  }));
}

/** A growth company just large enough to be listed, owned by one person. */
function setup(seed = 1, overrides: Partial<Company> = {}) {
  const w = mkWorld(seed);
  const history = year(w, Math.ceil(w.pack.params.ipoMinRevenueY / 12));
  const c = mkCompany(w, { stage: 'growth', history, ...overrides });
  const owner = mkPerson(w).id;
  issueShares(w, c.id, owner, 1_000_000);
  give(w, c.id, 10_000_000_00);
  return { w, c, owner };
}

describe('trueValuePerShare', () => {
  it('rounds down, to one cent at least', () => {
    const w = mkWorld(1);
    const c = mkCompany(w, { stage: 'mature' });
    issueShares(w, c.id, mkPerson(w).id, 1_000);
    expect(trueValuePerShare(w, c)).toBe(1);
    give(w, c.id, 2_999);
    expect(trueValuePerShare(w, c)).toBe(2);
  });
});

describe('maybeProposeIpo', () => {
  const ready = (overrides: Partial<Company> = {}) => {
    const s = setup(1, overrides);
    s.w.macro.sentiment = 0.1;
    s.w.pack.params.model.mna.ipoQuarterlyProbability = 1;
    return s;
  };

  it('opens a motion for a large private company in good times', () => {
    for (const stage of ['growth', 'mature'] as const) {
      const { w, c } = ready({ stage });
      const motion = maybeProposeIpo(w, c);
      expect(motion).toMatchObject({ companyId: c.id, kind: 'ipo', proposerId: null });
      expect(w.motions[motion!.id]).toBe(motion);
      expect(maybeProposeIpo(w, c)).toBeNull();
    }
  });

  it('proposes nothing when a condition is missing', () => {
    const cases: ((w: World, c: Company) => void)[] = [
      (_w, c) => (c.listed = true),
      (_w, c) => (c.stage = 'early'),
      (_w, c) => (c.stage = 'decline'),
      (w, c) => (c.history = year(w, Math.floor(w.pack.params.ipoMinRevenueY / 12) - 1)),
      (w) => (w.macro.sentiment = 0),
      (w, c) => openRound(w, c.id, 1_000_000_00),
      (w, c) => openMotion(w, c.id, 'acquisition', null, { acquirerId: 1, pricePerShare: 1 }),
      (w) => (w.pack.params.model.mna.ipoQuarterlyProbability = 0),
    ];
    cases.forEach((prepare, i) => {
      const { w, c } = ready();
      prepare(w, c);
      expect(maybeProposeIpo(w, c), `case ${i}`).toBeNull();
    });
  });
});

describe('executeIpo', () => {
  it('sells 15-25% of the company to the public at true value', () => {
    const [min, max] = mkWorld(1).pack.params.ipoFloat;
    const floats = new Set<number>();
    for (let seed = 1; seed <= 50; seed++) {
      const { w, c, owner } = setup(seed);
      const price = trueValuePerShare(w, c);
      const before = balance(w, c.id);
      executeIpo(w, c.id);
      const sold = c.shares[PUBLIC]!;
      expect(c).toMatchObject({ listed: true, price, sharesOutstanding: 1_000_000 + sold });
      expect(stake(w, c.id, PUBLIC)).toBeGreaterThan(min - 1e-6);
      expect(stake(w, c.id, PUBLIC)).toBeLessThan(max + 1e-6);
      expect(c.shares[owner]).toBe(1_000_000);
      expect(balance(w, c.id)).toBe(before + sold * price);
      expect(balance(w, PUBLIC)).toBe(-sold * price);
      expect(totalCash(w)).toBe(0);
      assertCapTableConsistent(w, c.id);
      expect(w.news).toMatchObject([
        { kind: 'ipo', companyId: c.id, data: { price, shares: sold, raised: sold * price } },
      ]);
      floats.add(sold);
    }
    expect(floats.size).toBeGreaterThan(40);
  });

  it('voids the open round and gives the commitments back before listing', () => {
    const { w, c } = setup();
    const investor = mkPerson(w).id;
    give(w, investor, 1_000_000_00);
    const round = openRound(w, c.id, 1_000_000_00);
    expect(commit(w, round.id, investor, 123_456_78)).toBe('ok');
    executeIpo(w, c.id);
    expect(round.status).toBe('void');
    expect(balance(w, investor)).toBe(1_000_000_00);
    expect(balance(w, ESCROW)).toBe(0);
    expect(totalCash(w)).toBe(0);
  });

  it('throws if the company is already listed, without side effects', () => {
    const { w, c } = setup();
    executeIpo(w, c.id);
    const before = JSON.stringify(w);
    expect(() => executeIpo(w, c.id)).toThrow(/listed/);
    expect(JSON.stringify(w)).toBe(before);
  });
});

describe('stepPricesDay', () => {
  it('stays around the true value over 2,000 days', () => {
    for (const seed of [1, 2, 3]) {
      const { w, c } = setup(seed);
      executeIpo(w, c.id);
      let sum = 0;
      for (let i = 0; i < 2_000; i++) {
        w.day++;
        stepPricesDay(w);
        expect(Number.isSafeInteger(c.price)).toBe(true);
        expect(c.price).toBeGreaterThan(0);
        sum += c.price! / trueValuePerShare(w, c);
      }
      expect(sum / 2_000).toBeGreaterThan(0.7);
      expect(sum / 2_000).toBeLessThan(1.3);
    }
  });

  it('closes half the gap, in logarithms, in 60 days', () => {
    const { w, c } = setup();
    w.pack.params.model.mna.priceDailyVol = 0;
    executeIpo(w, c.id);
    const fair = trueValuePerShare(w, c);
    c.price = fair * 4;
    for (let i = 0; i < 60; i++) stepPricesDay(w);
    expect(c.price / fair).toBeCloseTo(2, 1);
  });

  it('moves with the daily volatility and never below one cent', () => {
    const { w, c } = setup();
    executeIpo(w, c.id);
    const fair = trueValuePerShare(w, c);
    let squares = 0;
    for (let i = 0; i < 2_000; i++) {
      c.price = fair;
      stepPricesDay(w);
      squares += Math.log(c.price / fair) ** 2;
    }
    expect(Math.sqrt(squares / 2_000)).toBeCloseTo(w.pack.params.model.mna.priceDailyVol, 3);

    // Worth nothing: the price sinks towards one cent.
    c.stage = 'mature';
    transfer(w, c.id, WORLD, balance(w, c.id), 'costs');
    w.pack.params.model.mna.priceDailyVol = 0.5;
    c.price = 1;
    for (let i = 0; i < 200; i++) {
      stepPricesDay(w);
      expect(c.price).toBeGreaterThanOrEqual(1);
    }
  });

  it('lets a price of one cent recover with the company', () => {
    for (const seed of [1, 2, 3]) {
      const w = mkWorld(seed);
      const c = mkCompany(w, { stage: 'mature', listed: true, price: 1 });
      issueShares(w, c.id, mkPerson(w).id, 1_000_000);
      give(w, c.id, 5_000 * 1_000_000);
      expect(trueValuePerShare(w, c)).toBe(5_000);
      for (let i = 0; i < 720; i++) stepPricesDay(w);
      expect(c.price).toBeGreaterThan(1_000);
    }
  });

  it('leaves private companies alone and does not depend on insertion order', () => {
    const run = (ids: Id[]) => {
      const w = mkWorld(1);
      for (const id of ids) {
        const c = mkCompany(w, { id, listed: id !== 30, price: id === 30 ? null : 5_000 });
        issueShares(w, id, 900 + id, 10_000);
        expect(c.listed).toBe(id !== 30);
      }
      stepPricesDay(w);
      return [10, 20, 30].map((id) => w.companies[id]!.price);
    };
    expect(run([10, 20, 30])[2]).toBeNull();
    expect(run([30, 20, 10])).toEqual(run([10, 20, 30]));
  });
});

describe('tradeListed', () => {
  /** 1,000,000 shares, 200,000 of them public, at 50.00; a trader with 100 shares. */
  function market() {
    const w = mkWorld(1);
    const c = mkCompany(w, { listed: true, price: 50_00 });
    const trader = mkPerson(w).id;
    issueShares(w, c.id, mkPerson(w).id, 799_900);
    issueShares(w, c.id, PUBLIC, 200_000);
    issueShares(w, c.id, trader, 100);
    give(w, trader, 1_000_000_00);
    return { w, c, trader, cap: 10_000 };
  }
  const state = (w: World, c: Company, id: Id) =>
    [balance(w, id), balance(w, PUBLIC), c.shares[id] ?? 0, c.shares[PUBLIC] ?? 0];

  it('moves cash and shares exactly, both ways', () => {
    const { w, c, trader } = market();
    expect(tradeListed(w, trader, c.id, 'buy', 300)).toBe('ok');
    expect(state(w, c, trader)).toEqual([985_000_00, 15_000_00, 400, 199_700]);
    expect(tradeListed(w, trader, c.id, 'sell', 400)).toBe('ok');
    expect(state(w, c, trader)).toEqual([1_005_000_00, -5_000_00, 0, 200_100]);
    expect(c.sharesOutstanding).toBe(1_000_000);
    expect(totalCash(w)).toBe(0);
    assertCapTableConsistent(w, c.id);
  });

  it('caps what each holder trades in a day, buying and selling together', () => {
    const { w, c, trader, cap } = market();
    const other = mkPerson(w).id;
    give(w, trader, 1_000_000_00);
    give(w, other, 1_000_000_00);
    expect(tradeListed(w, trader, c.id, 'buy', cap + 1)).toBe('volumeCap');
    expect(w.tradedToday).toEqual({});
    expect(tradeListed(w, trader, c.id, 'buy', cap - 100)).toBe('ok');
    expect(tradeListed(w, trader, c.id, 'sell', 100)).toBe('ok');
    expect(w.tradedToday).toEqual({ [`${trader}:${c.id}`]: cap });
    expect(tradeListed(w, trader, c.id, 'sell', 1)).toBe('volumeCap');
    expect(tradeListed(w, other, c.id, 'buy', cap)).toBe('ok');
    resetDailyTrading(w);
    expect(w.tradedToday).toEqual({});
    expect(tradeListed(w, trader, c.id, 'sell', 1)).toBe('ok');
  });

  it('refuses what cannot be paid or delivered, without side effects', () => {
    const { w, c, trader, cap } = market();
    const poor = mkPerson(w).id;
    give(w, poor, 3 * 50_00 - 1);
    const refused = (result: string, id: Id, side: 'buy' | 'sell', shares: number) => {
      const before = JSON.stringify(w);
      expect(tradeListed(w, id, c.id, side, shares)).toBe(result);
      expect(JSON.stringify(w)).toBe(before);
    };
    refused('insufficientCash', poor, 'buy', 3);
    refused('insufficientShares', trader, 'sell', 101);
    refused('insufficientShares', poor, 'sell', 1);
    // The cap is checked first.
    refused('volumeCap', poor, 'buy', cap + 1);
    c.shares[PUBLIC] = 5;
    refused('insufficientShares', trader, 'buy', 6);
    c.listed = false;
    refused('notListed', trader, 'buy', 1);
    refused('notListed', trader, 'buy', -1);
  });

  it('throws on an invalid number of shares', () => {
    const { w, c, trader } = market();
    for (const n of [0, -1, 1.5, NaN]) {
      expect(() => tradeListed(w, trader, c.id, 'buy', n)).toThrow(/shares/);
    }
  });
});
