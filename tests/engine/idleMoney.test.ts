/** Once the first decades are over idle money goes round: from companies to their owners, from the rich and the funds to the world. */
import { describe, expect, it } from 'vitest';
import { addMonths } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { stepFundsYear } from '../../src/engine/investors';
import { balance, totalCash, transfer } from '../../src/engine/ledger';
import { dividendOf, maybeProposeDividend } from '../../src/engine/lifecycle';
import { createPerson, stepSpendingYear } from '../../src/engine/people';
import { WORLD } from '../../src/engine/types';
import type { Id, World } from '../../src/engine/types';
import { mkCompany, mkFund, mkWorld, withPlayer } from './helpers';

const COSTS_M = 1_000_000_00;
const USUAL = 480_000_00;
const give = (w: World, id: Id, amount: number) => transfer(w, WORLD, id, amount, 'seed');
const aged = (years: number, w = mkWorld(5)) => {
  w.day = addMonths(w.startDay, 12 * years);
  return w;
};

/** An established company with that many months of its costs in cash. */
function rich(years: number, months: number, overrides = {}) {
  const w = aged(years);
  const c = mkCompany(w, { ceoId: createPerson(w).id, stage: 'mature', costsM: COSTS_M, foundedDay: w.day - 9_000, ...overrides });
  issueShares(w, c.id, c.ceoId, 1_000);
  give(w, c.id, months * COSTS_M);
  c.history = Array.from({ length: 12 }, (_, i) => (
    { day: addMonths(w.day, i - 12), revenue: 1_100_000_00, profit: 100_000_00, cash: 0, valuation: 0 }));
  return { w, c };
}

describe('the cash of an established company', () => {
  it('beyond a year of its costs goes to the shareholders, a third each year, voted like any dividend', () => {
    const { w, c } = rich(100, 24);
    expect(dividendOf(w, c, w.pack.params.model.dividendPayout)).toBe(USUAL);
    const motion = maybeProposeDividend(w, c)!;
    expect(motion).toMatchObject({ kind: 'dividend', status: 'open' });
    expect(motion.payload.total).toBe(USUAL + Math.floor(0.33 * (12 * COSTS_M - USUAL)));
  });

  it('is left alone in the first thirty years, and in who has less than that', () => {
    const early = rich(25, 24);
    expect(maybeProposeDividend(early.w, early.c)!.payload.total).toBe(USUAL);
    const poor = rich(100, 12);
    expect(maybeProposeDividend(poor.w, poor.c)!.payload.total).toBe(USUAL);
    const young = rich(100, 24, { stage: 'growth' });
    expect(maybeProposeDividend(young.w, young.c)).toBeNull();
  });
});

describe('the cash of people', () => {
  it('beyond a million is spent, 4% a year; nobody below pays, and never the player; their grown relatives as anybody', () => {
    const w = aged(100, withPlayer('large'));
    const daughter = createPerson(w, { familyId: w.persons[w.playerId!]!.familyId }).id;
    give(w, daughter, 30_000_000_00);
    const [poor, wealthy] = [createPerson(w).id, createPerson(w).id];
    give(w, poor, 1_000_000_00);
    give(w, wealthy, 11_000_000_00);
    give(w, w.playerId!, 50_000_000_00);
    const mine = balance(w, w.playerId!);
    stepSpendingYear(w);
    expect([poor, wealthy, w.playerId!].map((id) => balance(w, id))).toEqual([1_000_000_00, 10_600_000_00, mine]);
    expect(balance(w, daughter)).toBe(28_840_000_00);
    expect(totalCash(w)).toBe(0);
    // Half way through the years in which it comes in, half of it; at the beginning, nothing.
    stepSpendingYear(aged(45, w));
    expect(balance(w, wealthy) / 10_408_000_00).toBeCloseTo(1, 3);
    const before = balance(w, wealthy);
    stepSpendingYear(aged(30, w));
    expect(balance(w, wealthy)).toBe(before);
  });
});

describe('the cash of a fund', () => {
  it('beyond ten years of new money goes back, 30% a year', () => {
    const after = (years: number) => {
      const w = aged(years);
      const { inflowY } = w.pack.params.model.funds;
      const fund = mkFund(w, { kind: 'vc' }).id;
      give(w, fund, 30 * inflowY.vc);
      stepFundsYear(w);
      expect(totalCash(w)).toBe(0);
      return balance(w, fund) / inflowY.vc;
    };
    expect(after(20)).toBeCloseTo(31, 1);
    expect(after(100)).toBeCloseTo(31 - 0.3 * 21, 1);
  });
});
