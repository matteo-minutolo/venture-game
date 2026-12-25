import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { averageAbility } from '../../src/engine/abilities';
import { dayFromIso } from '../../src/engine/calendar';
import { issueShares, transferShares } from '../../src/engine/captable';
import { balance, transfer } from '../../src/engine/ledger';
import { accessOf, averagePersonStars, employeesSeen, estimate, nameTarget, stars, stepNameFactor } from '../../src/engine/knowledge';
import { loadDataPack, sectorById } from '../../src/engine/datapack';
import { monthlyCosts } from '../../src/engine/financials';
import { WORLD } from '../../src/engine/types';
import type { Company, Field, Id, MonthPoint, World } from '../../src/engine/types';
import { addRole } from '../../src/engine/roles';
import { advanceDay } from '../../src/engine/tick';
import { annualProfit, annualRevenue, staffFromOutside, teamPayM, trueValuation } from '../../src/engine/valuation';
import { createWorld } from '../../src/engine/worldgen';
import { mkCompany, mkPerson, mkWorld, payTeam } from './helpers';

const FIELDS: Field[] = ['revenueY', 'profitY', 'cash', 'valuation'];

/** Month points from the first of `year`-01, each different from the others. */
function points(year: number, n: number): MonthPoint[] {
  return Array.from({ length: n }, (_, i) => {
    const month = `${year + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}-01`;
    return {
      day: dayFromIso(month),
      revenue: 100_000_00 + i * 1_000_00,
      profit: 10_000_00 + i * 100_00,
      cash: 500_000_00 + i * 10_000_00,
      valuation: 0,
    };
  });
}

/** 15 May 2027: a company with history up to May, one holder and one outsider. */
function setup(overrides: Partial<Company> = {}, seed = 1) {
  const w = mkWorld(seed);
  w.day = dayFromIso('2027-05-15');
  // Any shareholder sees from within, at most a star off; the rules of the data pack have tests of their own.
  Object.assign(w.pack.params.knowledge, { holderStarsHalfWidth: 1, holderStarsMinStake: 0 });
  const ceo = mkPerson(w, { skill: 0.75 }).id;
  const c = mkCompany(w, {
    stage: 'growth', quality: 0.6, ceoId: ceo, history: points(2025, 29), ...overrides,
  });
  transfer(w, WORLD, c.id, 777_000_00, 'seed');
  const holder = mkPerson(w).id;
  const outsider = mkPerson(w).id;
  issueShares(w, c.id, holder, 1_000_000);
  return { w, c, holder, outsider };
}

const truths = (w: World, c: Company): Record<Field, number> => ({
  revenueY: annualRevenue(c),
  profitY: annualProfit(c),
  cash: balance(w, c.id),
  valuation: trueValuation(w, c),
});

const exact = (value: number) => ({ low: value, high: value, exact: true });

describe('accessOf', () => {
  it('puts holding before listing', () => {
    const { w, c, holder, outsider } = setup();
    expect([accessOf(w, holder, c), accessOf(w, outsider, c)]).toEqual(['holder', 'outsider']);
    c.listed = true;
    c.price = 5_00;
    expect([accessOf(w, holder, c), accessOf(w, outsider, c)]).toEqual(['holder', 'listed']);
  });
});

describe('estimate', () => {
  it('never consumes world rng and is stable within a quarter', () => {
    const { w, c, outsider } = setup();
    const before = JSON.stringify(w.rng);
    const a = estimate(w, outsider, c, 'revenueY');
    w.day = dayFromIso('2027-06-30');
    expect(estimate(w, outsider, c, 'revenueY')).toEqual(a);
    expect(JSON.stringify(w.rng)).toBe(before);
    w.day += 1;
    expect(estimate(w, outsider, c, 'revenueY')).not.toEqual(a);
  });

  it('gives outsiders a range that strictly contains the truth', () => {
    const { w, c } = setup();
    const e = w.pack.params.knowledge.outsiderFinancialError;
    const truth = truths(w, c);
    for (const field of FIELDS) {
      const centres: number[] = [];
      for (let observer = 1000; observer < 1300; observer++) {
        const got = estimate(w, observer, c, field);
        expect(got.exact).toBe(false);
        expect(Number.isSafeInteger(got.low) && Number.isSafeInteger(got.high)).toBe(true);
        expect(got.low).toBeLessThan(truth[field]);
        expect(got.high).toBeGreaterThan(truth[field]);
        centres.push(Math.sqrt(got.low * got.high) / truth[field]);
      }
      const reach = (1 + e) ** 0.9;
      expect(Math.min(...centres)).toBeGreaterThanOrEqual(1 / reach - 1e-6);
      expect(Math.min(...centres)).toBeLessThan(1 / reach + 0.02);
      expect(Math.max(...centres)).toBeLessThanOrEqual(reach + 1e-6);
      expect(Math.max(...centres)).toBeGreaterThan(reach - 0.02);
    }
  });

  it('does not let the truth be computed from the ends of a range', () => {
    const e = mkWorld(1).pack.params.knowledge.outsiderFinancialError;
    const centres = new Set<string>();
    for (let seed = 1; seed <= 100; seed++) {
      const small = setup({}, seed);
      const large = setup(
        { history: points(2025, 29).map((p) => ({ ...p, revenue: p.revenue * 7 })) }, seed,
      );
      expect(annualRevenue(large.c)).toBe(7 * annualRevenue(small.c));
      for (const { w, c, outsider } of [small, large]) {
        for (const observer of [outsider, outsider + 500]) {
          const { low, high } = estimate(w, observer, c, 'revenueY');
          // The width says nothing beyond the centre, which is off by an unknown factor.
          expect(high / low).toBeCloseTo((1 + e) ** 2, 5);
          centres.add((Math.sqrt(low * high) / annualRevenue(c)).toFixed(3));
        }
      }
    }
    // 200 independent draws (the two companies share theirs), told apart to three decimals.
    expect(centres.size).toBeGreaterThan(100);
  });

  it('contains a negative truth', () => {
    const losing = points(2025, 29).map((p) => ({ ...p, profit: -p.profit }));
    const { w, c, outsider } = setup({ history: losing });
    transfer(w, c.id, WORLD, 2_000_000_00, 'costs');
    for (const field of ['profitY', 'cash'] as const) {
      const got = estimate(w, outsider, c, field);
      expect(got.low).toBeLessThan(truths(w, c)[field]);
      expect(got.high).toBeGreaterThan(truths(w, c)[field]);
      expect(got.high).toBeLessThan(0);
      const e = w.pack.params.knowledge.outsiderFinancialError;
      expect(got.low / got.high).toBeCloseTo((1 + e) ** 2, 5);
    }
  });

  it('gives outsiders nothing but zero, not exact, when the truth is zero', () => {
    const { w, c, outsider } = setup({ history: [] });
    transfer(w, c.id, WORLD, balance(w, c.id), 'costs');
    for (const field of ['revenueY', 'profitY', 'cash'] as const) {
      expect(estimate(w, outsider, c, field)).toEqual({ low: 0, high: 0, exact: false });
    }
  });

  it('never goes below zero for revenue and valuation', () => {
    const { w, c, outsider } = setup();
    w.pack.params.knowledge.outsiderFinancialError = 1;
    for (let observer = outsider; observer < outsider + 100; observer++) {
      expect(estimate(w, observer, c, 'revenueY').low).toBeGreaterThanOrEqual(0);
      expect(estimate(w, observer, c, 'valuation').low).toBeGreaterThanOrEqual(0);
    }
  });

  it('gives two observers different ranges', () => {
    const { w, c, outsider } = setup();
    for (const field of FIELDS) {
      expect(estimate(w, outsider, c, field)).not.toEqual(estimate(w, outsider + 500, c, field));
    }
  });

  it('shows holders the current financials exactly', () => {
    const { w, c, holder } = setup();
    for (const field of ['revenueY', 'profitY', 'cash'] as const) {
      expect(estimate(w, holder, c, field)).toEqual(exact(truths(w, c)[field]));
    }
  });

  it('shows holders of a private company the valuation within 10%', () => {
    const { w, c } = setup();
    const truth = trueValuation(w, c);
    const centres: number[] = [];
    for (let observer = 1000; observer < 1300; observer++) {
      issueShares(w, c.id, observer, 1);
      const value = trueValuation(w, c);
      const got = estimate(w, observer, c, 'valuation');
      expect(got.exact).toBe(false);
      expect(got.low).toBeLessThan(value);
      expect(got.high).toBeGreaterThan(value);
      expect(got.high / got.low).toBeCloseTo(1.1 ** 2, 5);
      centres.push(Math.sqrt(got.low * got.high) / truth);
    }
    const reach = 1.1 ** 0.9;
    expect(Math.min(...centres)).toBeLessThan(0.93);
    expect(Math.max(...centres)).toBeGreaterThan(1.07);
    expect(Math.min(...centres)).toBeGreaterThanOrEqual(1 / reach - 1e-6);
    expect(Math.max(...centres)).toBeLessThanOrEqual(reach + 1e-6);
  });

  it('draws afresh for holders, so that two ranges do not give the truth away', () => {
    const e = mkWorld(1).pack.params.knowledge.outsiderFinancialError;
    let unrelated = 0;
    for (let seed = 1; seed <= 100; seed++) {
      const { w, c, outsider } = setup({}, seed);
      const uOf = ({ low, high }: { low: number; high: number }, value: number, error: number) =>
        Math.log(Math.sqrt(low * high) / value) / (0.9 * Math.log(1 + error));
      const before = uOf(estimate(w, outsider, c, 'valuation'), trueValuation(w, c), e);
      issueShares(w, c.id, outsider, 1);
      const after = uOf(estimate(w, outsider, c, 'valuation'), trueValuation(w, c), 0.1);
      if (Math.abs(before - after) > 0.05) unrelated++;
    }
    // Two independent draws in -1..1 fall within 0.05 of each other one time in twenty.
    expect(unrelated).toBeGreaterThan(85);
  });

  it('shows everyone a listed company exactly, the market value at today\'s price', () => {
    const { w, c, holder, outsider } = setup({ listed: true, price: 7_00 });
    for (const observer of [holder, outsider]) {
      for (const field of FIELDS) expect(estimate(w, observer, c, field).exact).toBe(true);
      expect(estimate(w, observer, c, 'valuation')).toEqual(exact(7_00 * c.sharesOutstanding));
    }
  });

  it('shows non-holders of a listed company the figures of the last quarter start', () => {
    const { w, c, outsider } = setup({ listed: true, price: 7_00 });
    const published = c.history.slice(16, 28); // May 2026 .. April 2027
    const sum = (key: 'revenue' | 'profit') => published.reduce((total, p) => total + p[key], 0);
    expect(estimate(w, outsider, c, 'revenueY')).toEqual(exact(sum('revenue')));
    expect(estimate(w, outsider, c, 'profitY')).toEqual(exact(sum('profit')));
    expect(estimate(w, outsider, c, 'cash')).toEqual(exact(published.at(-1)!.cash));
  });

  it('annualises a short published history', () => {
    const { w, c, outsider } = setup({ listed: true, price: 7_00, history: points(2027, 5) });
    const sum = c.history.slice(0, 4).reduce((total, p) => total + p.revenue, 0);
    expect(estimate(w, outsider, c, 'revenueY')).toEqual(exact(sum * 3));
  });

  it('falls back to the current truth when nothing was published yet', () => {
    const { w, c, outsider } = setup({
      listed: true, price: 7_00, history: points(2027, 5).slice(4),
    });
    for (const field of ['revenueY', 'profitY', 'cash'] as const) {
      expect(estimate(w, outsider, c, field)).toEqual(exact(truths(w, c)[field]));
    }
  });
});

describe('stars', () => {
  /** The ranges seen by 300 observers, shareholders or not. */
  function seen(holding: boolean, what: 'quality' | 'ceo', overrides: Partial<Company> = {}) {
    const { w, c } = setup(overrides);
    return Array.from({ length: 300 }, (_, i) => {
      if (holding) issueShares(w, c.id, 1000 + i, 1);
      return stars(w, 1000 + i, c, what);
    });
  }

  function assertSound(ranges: { low: number; high: number }[], truth: number): void {
    for (const { low, high } of ranges) {
      expect([low * 2, high * 2].every(Number.isInteger)).toBe(true);
      expect(low).toBeGreaterThanOrEqual(1);
      expect(high).toBeLessThanOrEqual(5);
      expect(high - low).toBeGreaterThanOrEqual(1);
      expect(low).toBeLessThanOrEqual(truth);
      expect(high).toBeGreaterThanOrEqual(truth);
    }
  }

  const widest = (ranges: { low: number; high: number }[]) =>
    Math.max(...ranges.map((r) => r.high - r.low));

  it('are a range around the truth, narrower for holders', () => {
    const holders = seen(true, 'quality');
    const others = seen(false, 'quality');
    assertSound(holders, 1 + 4 * 0.6);
    assertSound(others, 1 + 4 * 0.6);
    expect(widest(holders)).toBe(2);
    expect(widest(others)).toBe(3);
    expect(new Set(others.map((r) => r.low)).size).toBeGreaterThan(2);
  });

  it('rate the CEO, taken as average when missing', () => {
    assertSound(seen(false, 'ceo'), 1 + 4 * 0.75);
    assertSound(seen(true, 'ceo', { ceoId: 9999 }), 3);
  });

  it('keep a width of one at the ends of the scale', () => {
    for (const quality of [0, 0.02, 0.98, 1]) {
      assertSound(seen(true, 'quality', { quality }), 1 + 4 * quality);
      assertSound(seen(false, 'quality', { quality }), 1 + 4 * quality);
    }
  });

  it('narrow by half a star after three years as holder', () => {
    // An average company, so that a holder's range never reaches the ends of the scale.
    const { w, c } = setup({ quality: 0.5 });
    const observers = Array.from({ length: 300 }, (_, i) => 1000 + i);
    const widths = () => observers.map((id) => {
      const { low, high } = stars(w, id, c, 'quality');
      return high - low;
    });
    w.day = dayFromIso('2027-05-15');
    const outsiders = widths();
    for (const id of observers) issueShares(w, c.id, id, 1);
    const recent = widths();
    w.day = dayFromIso('2030-05-14');
    expect(new Set(widths())).toEqual(new Set([2]));
    w.day += 1;
    expect(new Set(widths())).toEqual(new Set([1]));
    expect(new Set(recent)).toEqual(new Set([2]));
    expect(Math.min(...outsiders)).toBeGreaterThanOrEqual(2);
    expect(Math.max(...outsiders)).toBe(3);
  });

  it('err independently for outsiders, holders and long-standing holders', () => {
    const middles = (quality: number) => {
      const { w, c } = setup({ quality });
      return Array.from({ length: 300 }, (_, i) => {
        const id = 1000 + i;
        const middle = () => {
          const { low, high } = stars(w, id, c, 'quality');
          return (low + high) / 2;
        };
        w.day = dayFromIso('2027-05-15');
        const outsider = middle();
        issueShares(w, c.id, id, 1);
        const holder = middle();
        // The same year, so that only the seniority differs.
        w.heldSince[`${id}:${c.id}`] = dayFromIso('2024-05-15');
        return { outsider, holder, senior: middle() };
      });
    };
    // With one draw scaled by the width, these pairs could never disagree.
    expect(middles(0.5).some((m) => (m.outsider - 3) * (m.holder - 3) < 0)).toBe(true);
    expect(middles(0.55).some((m) => m.senior > 3.2 && m.holder < 3.2)).toBe(true);
  });

  it('are never sharper than half a star either way', () => {
    const { w, c, holder } = setup({ quality: 0.5 });
    w.pack.params.knowledge.holderStarsHalfWidth = 0.5;
    w.day = dayFromIso('2031-01-01');
    const { low, high } = stars(w, holder, c, 'quality');
    expect(high - low).toBe(1);
  });

  it('stay the same for years, until the CEO changes, and never consume the rng', () => {
    const { w, c, outsider } = setup();
    const before = JSON.stringify(w.rng);
    const observers: Id[] = Array.from({ length: 20 }, (_, i) => outsider + i);
    const all = (what: 'quality' | 'ceo') => observers.map((id) => stars(w, id, c, what));
    const [quality, ceo] = [all('quality'), all('ceo')];
    w.day = dayFromIso('2037-05-15');
    expect([all('quality'), all('ceo')]).toEqual([quality, ceo]);
    expect(JSON.stringify(w.rng)).toBe(before);
    c.ceoId = mkPerson(w, { skill: 0.75 }).id;
    expect(all('quality')).toEqual(quality);
    expect(all('ceo')).not.toEqual(ceo);
  });

  it('are those of an outsider for whoever has less than a meaningful stake', () => {
    const { w, c, holder, outsider } = setup();
    w.pack.params.knowledge.holderStarsMinStake = 0.01;
    const before = stars(w, outsider, c, 'quality');
    issueShares(w, c.id, outsider, 1);
    expect(stars(w, outsider, c, 'quality')).toEqual(before);
    w.day = dayFromIso('2032-05-15'); // not even after years
    expect(stars(w, outsider, c, 'quality')).toEqual(before);
    transferShares(w, c.id, holder, outsider, 11_000);
    const { low, high } = stars(w, outsider, c, 'quality');
    expect(high - low).toBeLessThan(before.high - before.low);
  });

  it('are the public ones for the player outside, with or without a token share', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { w, c, outsider } = setup({}, seed);
      w.pack.params.knowledge.holderStarsMinStake = 0.01;
      w.playerId = outsider;
      for (const shares of [0, 1]) {
        if (shares > 0) issueShares(w, c.id, outsider, shares);
        for (const what of ['quality', 'ceo'] as const) {
          expect(stars(w, outsider, c, what)).toEqual(stars(w, WORLD, c, what));
        }
      }
    }
  });
});

describe('nameTarget', () => {
  /** Months of equal revenue, `yearly` in all. */
  const earning = (yearly: number): Partial<Company> => ({
    history: points(2026, 12).map((p) => ({ ...p, revenue: Math.round(yearly / 12) })),
  });

  it('counts for less and less as a company nears the size of a listing, without a jump', () => {
    const { w, c } = setup({ quality: 0.02 });
    const { ipoMinRevenueY } = w.pack.params;
    w.pack.params.model.reputation.fadesFromRevenueY = 2_000_000_00;
    const at = (yearly: number) => nameTarget(w, Object.assign(c, earning(yearly)));
    const small = at(2_000_000_00);
    expect(small).toBeLessThan(0.8);
    expect(at(100_000_00)).toBeCloseTo(small, 6);
    const steps = Array.from({ length: 101 }, (_, i) => at(2_000_000_00 * 15 ** (i / 100)));
    steps.slice(1).forEach((factor, i) => {
      expect(factor).toBeGreaterThan(steps[i]! - 1e-6); // revenue is in whole cents
      expect(factor - steps[i]!).toBeLessThan(0.02);
    });
    expect(at(0.999 * ipoMinRevenueY)).toBeCloseTo(1, 2);
    expect(at(ipoMinRevenueY)).toBe(1);
  });

  it('counts for nothing once a company is listed, mature or in decline', () => {
    const { w, c } = setup({ quality: 0.02, ...earning(3_000_000_00) });
    expect(nameTarget(w, c)).toBeLessThan(0.9);
    for (const stage of ['mature', 'decline'] as const) {
      expect(nameTarget(w, { ...c, stage })).toBe(1);
    }
    expect(nameTarget(w, { ...c, listed: true, price: 100 })).toBe(1);
  });

  it('starts to fade where the data pack says', () => {
    const { w, c } = setup({ quality: 0.02, ...earning(3_000_000_00) });
    const fading = nameTarget(w, c);
    w.pack.params.model.reputation.fadesFromRevenueY = 5_000_000_00;
    expect(nameTarget(w, c)).toBeLessThan(fading);
  });

  it('follows the public stars, not the truth, within its band', () => {
    const { w, c } = setup(earning(1_000_000_00));
    const model = w.pack.params.model;
    model.reputation = {
      ...model.reputation, perQualityStar: 0.6, perCeoStar: 0.5, band: [0.35, 3.5],
    };
    const middle = (what: 'quality' | 'ceo') => {
      const { low, high } = stars(w, WORLD, c, what);
      return (low + high) / 2;
    };
    expect(nameTarget(w, c)).toBeCloseTo(1 + 0.6 * (middle('quality') - 3) + 0.5 * (middle('ceo') - averagePersonStars(w)));
    model.reputation.band = [1.01, 1.02];
    c.quality = 1;
    expect(nameTarget(w, c)).toBe(1.02);
    c.quality = 0;
    expect(nameTarget(w, c)).toBe(1.01);
  });

  it('is not the same for companies equally good', () => {
    const { w } = setup();
    const factors = Array.from({ length: 50 }, () => nameTarget(w, mkCompany(w, { quality: 0.6 })));
    expect(new Set(factors).size).toBeGreaterThan(5);
  });
});

describe('nameFactor', () => {
  const months = (w: World, c: Company, n: number) => {
    const path = [c.nameFactor];
    for (let i = 0; i < n; i++) {
      stepNameFactor(w, c);
      path.push(c.nameFactor);
    }
    return path;
  };
  const largestStep = (path: number[]) =>
    Math.max(...path.slice(1).map((x, i) => Math.abs(Math.log(x / path[i]!))));

  it('goes from the lowest to neutral in two or three years with the numbers of the data pack', () => {
    const { w, c } = setup({ stage: 'mature' });
    c.nameFactor = w.pack.params.model.reputation.band[0];
    const path = months(w, c, 60);
    const arrival = path.findIndex((x) => x === 1);
    expect(arrival).toBeGreaterThanOrEqual(24);
    expect(arrival).toBeLessThanOrEqual(36);
    expect(path.at(-1)).toBe(1);
  });

  it('moves by one step at most whatever happens to the company', () => {
    const { monthlyStep } = mkWorld(1).pack.params.model.reputation;
    const events: Record<string, (w: World, c: Company) => void> = {
      'a new CEO': (w, c) => (c.ceoId = mkPerson(w, { skill: 0.98 }).id),
      'a poor CEO': (w, c) => (c.ceoId = mkPerson(w, { skill: 0.02 }).id),
      'another stage': (_, c) => (c.stage = 'mature'),
      'a listing': (_, c) => Object.assign(c, { listed: true, price: 10 }),
      'revenue of a company to be listed': (w, c) => {
        for (const p of c.history) p.revenue = w.pack.params.ipoMinRevenueY;
      },
      'another product': (_, c) => (c.quality = 0.98),
    };
    for (const [name, happen] of Object.entries(events)) {
      for (const nameFactor of [0.5, 3]) {
        const { w, c } = setup({ quality: 0.02, nameFactor });
        happen(w, c);
        // Not on the day either: only the month moves it.
        expect(c.nameFactor, name).toBe(nameFactor);
        expect(largestStep(months(w, c, 200)), name).toBeLessThanOrEqual(monthlyStep + 1e-12);
        expect(c.nameFactor, name).toBe(nameTarget(w, c));
      }
    }
  });

  it('draws nothing from the generator', () => {
    const { w, c } = setup();
    const rng = JSON.stringify(w.rng);
    months(w, c, 5);
    expect(JSON.stringify(w.rng)).toBe(rng);
  });
});

describe('employeesSeen', () => {
  it('is exact for shareholders and for listed companies', () => {
    const { w, c, holder, outsider } = setup({ employees: 137 });
    expect(employeesSeen(w, holder, c)).toEqual({ count: 137, exact: true });
    Object.assign(c, { listed: true, price: 100 });
    expect(employeesSeen(w, outsider, c)).toEqual({ count: 137, exact: true });
  });

  it('is a rough count from outside, the same for all and for the whole quarter', () => {
    let far = 0;
    for (let seed = 1; seed <= 100; seed++) {
      const { w, c, outsider } = setup({ employees: 137 }, seed);
      // Its own people at the top, of mixed skill, each paid by what everybody thinks of them:
      // not the ordinary team at the ordinary pay that somebody outside takes for granted.
      (['operations', 'commercial', 'finance'] as const).forEach((area, i) => {
        const person = mkPerson(w, { skill: averageAbility(w) - 0.2 + 0.2 * i });
        c.execs[area] = { personId: person.id, sinceDay: w.day, salaryM: 0 };
        addRole(w, { personId: person.id, companyId: c.id, kind: 'cLevel', area, sinceDay: w.day });
      });
      payTeam(w, c);
      expect(teamPayM(w, c)).not.toBe(w.pack.params.team.ceoPayM.growth + 4 * w.pack.params.team.execSalaryM.growth);
      // 1 April: what the accounts of that day paid for.
      const p = c.history.find((x) => x.day === dayFromIso('2027-04-01'))!;
      p.profit = p.revenue - monthlyCosts(w, { ...c, revenueM: p.revenue }, sectorById(w.pack, c.sectorId)) - teamPayM(w, c);
      const seen = employeesSeen(w, WORLD, c);
      expect(seen.exact).toBe(false);
      expect(seen.count / 137).toBeGreaterThan(0.75);
      expect(seen.count / 137).toBeLessThan(1.33);
      if (Math.abs(seen.count / 137 - 1) > 0.05) far++;
      w.playerId = outsider;
      expect(employeesSeen(w, outsider, c)).toEqual(seen);
      // Hiring in the quarter does not show.
      c.employees = 400;
      c.history.at(-1)!.profit -= 999_999_00;
      w.day = dayFromIso('2027-06-30');
      expect(employeesSeen(w, WORLD, c)).toEqual(seen);
    }
    expect(far).toBeGreaterThan(60);
  });

  it('in a world, from outside, is about right at every stage: not high for the pay of the executives', () => {
    // Large enough to have a dozen companies in decline: there are fewer of them since shareholders
    // run by the game ask to close those that lose money (five at scale 0.3, too few for a median).
    const w = createWorld(loadDataPack(rawFittizioIt), { seed: 12, scale: 0.5 });
    // Boards vote the pay of their CEO at their quarterly meeting: nothing is set by hand here.
    for (let day = 0; day < 100; day++) advanceDay(w);
    const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;
    const raw: Record<string, number[]> = {};
    const shown = { large: [] as number[], small: [] as number[] };
    for (const c of Object.values(w.companies)) {
      const seen = employeesSeen(w, WORLD, c);
      if (seen.exact) continue;
      // Before the blur: the count that the accounts of the last month give, against the staff they paid for.
      (raw[c.stage] ??= []).push(staffFromOutside(w, c, c.history.at(-1)!) / c.employees);
      if (c.employees >= 10) shown.large.push(seen.count / c.employees);
      else shown.small.push(Math.abs(seen.count - c.employees));
    }
    for (const stage of ['idea', 'seed', 'early', 'growth', 'mature', 'decline']) {
      expect(raw[stage]!.length, stage).toBeGreaterThanOrEqual(8);
      expect(median(raw[stage]!), stage).toBeGreaterThan(0.85);
      expect(median(raw[stage]!), stage).toBeLessThan(1.15);
    }
    // What is shown, a quarter old and blurred by up to 30%, is seldom further than that from today's staff;
    // of a handful of people, where one more or less is a quarter of them, seldom more than two off.
    const spread = 1 + w.pack.params.knowledge.outsiderFinancialError;
    expect(shown.large.length).toBeGreaterThan(50);
    expect(shown.large.filter((r) => r > spread || r < 1 / spread).length / shown.large.length).toBeLessThan(0.25);
    expect(shown.small.length).toBeGreaterThan(100);
    expect(shown.small.filter((off) => off > 2).length / shown.small.length).toBeLessThan(0.1);
  }, 60_000);
});

describe('looking', () => {
  it('never changes the world', () => {
    for (const listed of [false, true]) {
      const { w, c, holder, outsider } = setup({ listed, price: listed ? 3_00 : null });
      const before = JSON.stringify(w);
      for (const observer of [holder, outsider]) {
        accessOf(w, observer, c);
        for (const field of FIELDS) estimate(w, observer, c, field);
        for (const what of ['quality', 'ceo'] as const) stars(w, observer, c, what);
      }
      expect(JSON.stringify(w)).toBe(before);
    }
  });
});
