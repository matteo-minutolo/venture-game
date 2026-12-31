import { describe, expect, it } from 'vitest';
import { averageAbility } from '../../src/engine/abilities';
import { ymd, dayFromIso } from '../../src/engine/calendar';
import { runwayMonths, stepCompanyMonth } from '../../src/engine/financials';
import { balance, totalCash, transfer } from '../../src/engine/ledger';
import { stepMacro, stepMarkets } from '../../src/engine/macro';
import { WORLD } from '../../src/engine/types';
import type { Cents, Company, MonthPoint, Stage, World } from '../../src/engine/types';
import { annualProfit, annualRevenue, trueValuation } from '../../src/engine/valuation';
import { asWritten, mkCompany, mkPerson, mkTeam, mkWorld, withoutPublicLife } from './helpers';

const COHORT = 200;
const STAGES: Stage[] = ['idea', 'seed', 'early', 'growth', 'mature', 'decline'];

function nextMonth(w: World): void {
  const { y, m } = ymd(w.day);
  const [year, month] = m === 12 ? [y + 1, 1] : [y, m + 1];
  w.day = dayFromIso(`${year}-${String(month).padStart(2, '0')}-01`);
}

function run(w: World, months: number, onMonth: () => void = () => {}): void {
  for (let i = 0; i < months; i++) {
    nextMonth(w);
    for (const c of Object.values(w.companies)) stepCompanyMonth(w, c);
    onMonth();
  }
}

/** 200 companies spread over all sectors. */
function cohort(w: World, overrides: () => Partial<Company>): Company[] {
  return Array.from({ length: COHORT }, (_, i) =>
    mkCompany(w, { sectorId: w.pack.sectors[i % w.pack.sectors.length]!.id, ...overrides() }),
  );
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const meanRevenue = (cs: Company[]) => mean(cs.map((c) => c.revenueM));

function points(revenues: Cents[], profit: (revenue: Cents) => Cents = () => 0): MonthPoint[] {
  return revenues.map((revenue, i) => ({
    day: i * 30, revenue, profit: profit(revenue), cash: 0, valuation: 0,
  }));
}
const flat = (n: number, revenue: Cents, profit: Cents = 0) =>
  points(Array<Cents>(n).fill(revenue), () => profit);

describe('stepMarkets', () => {
  it('grows every market by its own rate, which nears that of the whole economy', () => {
    const w = mkWorld(1);
    const { market } = w.pack.params.model;
    const { id, marketSize, growth } = w.pack.sectors[0]!;
    expect(w.markets[id]).toMatchObject({ size: marketSize, growth, phase: 'normal', heat: 0 });
    stepMarkets(w);
    expect(w.markets[id]!.size).toBe(Math.round(marketSize * (1 + growth / 12)));
    expect(w.markets[id]!.growth).toBeCloseTo(
      growth + market.reversion * (market.longRunGrowth - growth), 12,
    );
    for (let month = 1; month < 12 * 200; month++) stepMarkets(w);
    for (const s of w.pack.sectors) {
      expect(w.markets[s.id]!.growth).toBeCloseTo(market.longRunGrowth, 4);
      expect(Number.isSafeInteger(w.markets[s.id]!.size)).toBe(true);
      expect(w.markets[s.id]!.size).toBeGreaterThan(s.marketSize);
    }
    expect(w.pack.sectors[0]!.marketSize).toBe(marketSize);
  });

  it('makes room for companies that had reached the size of their market', () => {
    const w = mkWorld(2);
    w.pack.params.model.baseGrowth.mature = 0.3;
    w.pack.params.model.shareDamping = 0;
    const { id, marketSize } = w.pack.sectors[0]!;
    const c = mkCompany(w, { sectorId: id, stage: 'mature', revenueM: marketSize / 20 });
    run(w, 24, () => stepMarkets(w));
    expect(annualRevenue(c)).toBeGreaterThan(marketSize);
    expect(c.marketShare).toBeLessThanOrEqual(1);
  });
});

describe('stepMacro', () => {
  it('stays in range and keeps cycling over 600 months', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const w = mkWorld(seed);
      const growths: number[] = [];
      let crossings = 0;
      for (let i = 0; i < 600; i++) {
        const before = w.macro.sentiment;
        stepMacro(w);
        const { sentiment, growth, rate } = w.macro;
        expect(sentiment >= -1 && sentiment <= 1).toBe(true);
        expect(rate >= 0 && rate <= 0.12).toBe(true);
        if (before * sentiment < 0) crossings++;
        growths.push(growth);
      }
      expect(crossings).toBeGreaterThanOrEqual(6);
      expect(Math.abs(mean(growths))).toBeLessThan(0.005);
      expect(Math.max(...growths.map(Math.abs))).toBeLessThanOrEqual(
        w.pack.params.model.macro.growthLimit,
      );
    }
  });

  it('keeps its bounds under extreme volatility', () => {
    const w = mkWorld(1);
    Object.assign(w.pack.params.model.macro, { sentimentSd: 5, growthSd: 5, rateSd: 5 });
    for (let i = 0; i < 200; i++) {
      stepMacro(w);
      expect(Math.abs(w.macro.sentiment)).toBeLessThanOrEqual(1);
      expect(Math.abs(w.macro.growth)).toBeLessThanOrEqual(w.pack.params.model.macro.growthLimit);
      expect(w.macro.rate >= 0 && w.macro.rate <= 0.12).toBe(true);
    }
  });
});

describe('stepCompanyMonth', () => {
  it('rewards quality', () => {
    const w = mkWorld(1);
    const good = cohort(w, () => ({ quality: 0.9 }));
    const bad = cohort(w, () => ({ quality: 0.1 }));
    run(w, 36);
    expect(meanRevenue(good)).toBeGreaterThan(1.5 * meanRevenue(bad));
  });

  it('rewards a skilled CEO, and counts a missing one as average', () => {
    const w = mkWorld(2);
    const good = cohort(w, () => ({ ceoId: mkPerson(w, { skill: 0.9 }).id }));
    const missing = cohort(w, () => ({ ceoId: 0 }));
    const bad = cohort(w, () => ({ ceoId: mkPerson(w, { skill: 0.1 }).id }));
    run(w, 36);
    expect(meanRevenue(good)).toBeGreaterThan(1.3 * meanRevenue(bad));
    expect(meanRevenue(missing)).toBeGreaterThan(meanRevenue(bad));
    expect(meanRevenue(missing)).toBeLessThan(meanRevenue(good));
  });

  it('follows the economic cycle in proportion to sector cyclicality', () => {
    const revenueAfterAYear = (sectorId: string, growth: number) => {
      const w = mkWorld(3);
      w.macro.growth = growth;
      const c = mkCompany(w, { sectorId, stage: 'mature', revenueM: 1_000_000_00 });
      run(w, 12);
      return c.revenueM;
    };
    const boost = (sectorId: string) =>
      revenueAfterAYear(sectorId, 0.02) / revenueAfterAYear(sectorId, -0.02);
    expect(boost('salute')).toBeGreaterThan(1);
    expect(boost('turismo')).toBeGreaterThan(boost('salute'));
  });

  it('grows slower as the market share rises', () => {
    const grown = (marketShare: number) => {
      const w = mkWorld(4);
      w.pack.params.model.baseGrowth.growth = 0.02;
      const c = mkCompany(w, { stage: 'growth', revenueM: 1_000_000_00, marketShare });
      run(w, 1);
      return c.revenueM;
    };
    expect(grown(0.5)).toBeLessThan(grown(0.05));
    expect(grown(0.05)).toBeLessThan(grown(0));
  });

  it('loses the edge of being good, but not the burden of being bad, as it grows large', () => {
    const lastingEffect = (quality: number, revenueM: Cents) => {
      const revenueAfterAMonth = (q: number) => {
        const w = withoutPublicLife(mkWorld(4));
        const { model } = w.pack.params;
        model.shareDamping = 0;
        model.edgeHalvedAtRevenueY = 12 * 1_000_000_00;
        const c = mkCompany(w, { stage: 'growth', revenueM, quality: q });
        // Average people in every post: the product is all that tells the two apart.
        mkTeam(w, c, averageAbility(w));
        c.history = flat(12, revenueM);
        run(w, 1);
        return c.revenueM;
      };
      return (revenueAfterAMonth(quality) - revenueAfterAMonth(0.5)) / revenueM;
    };
    const small = lastingEffect(0.9, 1_000_00);
    expect(small).toBeGreaterThan(0);
    expect(lastingEffect(0.9, 1_000_000_00) / small).toBeCloseTo(0.5, 2);
    expect(lastingEffect(0.9, 9_000_000_00) / small).toBeCloseTo(0.1, 2);
    expect(lastingEffect(0.1, 9_000_000_00)).toBeCloseTo(lastingEffect(0.1, 1_000_00), 4);
  });

  it('moves cash by exactly revenue minus costs, through the ledger', () => {
    const w = mkWorld(5);
    cohort(w, () => ({ employees: 5 })).forEach((c, i) => {
      c.stage = STAGES[i % STAGES.length]!;
      if (c.stage !== 'idea') c.revenueM = 1_234_567 * (i + 1);
      transfer(w, WORLD, c.id, 50_000_000, 'seed');
    });
    for (let month = 0; month < 36; month++) {
      const before = Object.values(w.companies).map((c) => balance(w, c.id));
      run(w, 1);
      Object.values(w.companies).forEach((c, i) => {
        expect(balance(w, c.id)).toBe(before[i]! + c.revenueM - c.costsM);
        const last = c.history.at(-1)!;
        expect(last).toStrictEqual({
          day: w.day,
          revenue: c.revenueM,
          profit: c.revenueM - c.costsM,
          cash: balance(w, c.id),
          valuation: trueValuation(w, c),
        });
      });
      expect(totalCash(w)).toBe(0);
    }
  });

  it('earns nothing at the idea stage, then starts selling', () => {
    const w = mkWorld(6);
    const c = mkCompany(w, { stage: 'idea' });
    const { minAgeMonths } = w.pack.params.model.stageGates.seed;
    run(w, minAgeMonths);
    expect(c.history.every((p) => p.revenue === 0 && p.profit < 0)).toBe(true);
    expect(c.stage).toBe('seed');
    run(w, 1);
    expect(c.revenueM).toBeGreaterThan(0);
  });

  it('advances a stage only with both the revenue and the age', () => {
    const w = mkWorld(7);
    const old = dayFromIso('2010-01-01');
    const { early } = w.pack.params.model.stageGates;
    const big = early.minRevenueY; // per month: far above the yearly threshold
    const ready = mkCompany(w, { foundedDay: old, revenueM: big });
    const young = mkCompany(w, { revenueM: big });
    const small = mkCompany(w, { foundedDay: old, revenueM: 1_000_00 });
    run(w, 1);
    expect([ready.stage, young.stage, small.stage]).toEqual(['early', 'seed', 'seed']);
    run(w, 2);
    expect(ready.stage).toBe('growth');
  });

  it('declines after the second bad year in a row, despite the noise', () => {
    const w = mkWorld(8);
    w.pack.params.model.baseGrowth.mature = -0.025;
    for (const market of Object.values(w.markets)) market.growth = 0; // or fast-growing sectors soften the fall
    const cs = cohort(w, () => ({ stage: 'mature', revenueM: 1_000_000_00 }));
    // The first check with two years of history to compare is the first bad year.
    run(w, 35);
    expect(cs.every((c) => c.stage === 'mature' && c.badYears === 1)).toBe(true);
    run(w, 1);
    expect(cs.every((c) => c.stage === 'decline' && c.badYears === 2)).toBe(true);
  });

  it('stays mature while revenue grows, despite the noise', () => {
    const w = mkWorld(8);
    w.pack.params.model.baseGrowth.mature = 0.01;
    const cs = cohort(w, () => ({ stage: 'mature', revenueM: 1_000_000_00 }));
    run(w, 120);
    expect(cs.every((c) => c.stage === 'mature')).toBe(true);
  });

  it('stays mature while revenue is flat', () => {
    const w = mkWorld(8);
    w.pack.params.model.noiseSd.mature = 0;
    w.pack.params.model.baseGrowth.mature = 0;
    for (const market of Object.values(w.markets)) market.growth = 0;
    const c = mkCompany(w, { stage: 'mature', revenueM: 1_000_000_00 });
    run(w, 60);
    expect(c.stage).toBe('mature');
  });

  /** A world where revenue only changes when a test sets it. */
  const stillWorld = () => {
    const w = mkWorld(8);
    w.pack.params.model.noiseSd.mature = w.pack.params.model.noiseSd.decline = 0;
    w.pack.params.model.baseGrowth.mature = w.pack.params.model.baseGrowth.decline = 0;
    for (const market of Object.values(w.markets)) market.growth = 0;
    return w;
  };
  const BEFORE = 1_000_000_00;
  /** A company one month short of its yearly check, a year at `BEFORE` then one at `after`. */
  const beforeCheck = (w: World, after: Cents, overrides: Partial<Company> = {}) => {
    const c = mkCompany(w, {
      stage: 'mature',
      foundedDay: dayFromIso('2025-02-01'),
      revenueM: after,
      history: flat(12, BEFORE).concat(flat(11, after)),
      ...overrides,
    });
    // With average people in every post, revenue stays where it is.
    mkTeam(w, c, averageAbility(w));
    return c;
  };

  it('counts a bad year only past the year-on-year threshold', () => {
    const badYearsAfter = (after: Cents) => {
      const w = stillWorld();
      const c = beforeCheck(w, after);
      run(w, 1);
      return c.badYears;
    };
    expect(badYearsAfter(930_000_00)).toBe(0); // -7%
    expect(badYearsAfter(910_000_00)).toBe(1); // -9%
  });

  it('checks once every 12 months of age, not every month', () => {
    const w = stillWorld();
    const c = beforeCheck(w, 500_000_00, { foundedDay: dayFromIso('2025-04-01') });
    run(w, 2);
    expect([c.stage, c.badYears]).toEqual(['mature', 0]);
    run(w, 1);
    expect([c.stage, c.badYears]).toEqual(['mature', 1]);
    run(w, 11);
    expect([c.stage, c.badYears]).toEqual(['mature', 1]);
  });

  it('forgets a bad year when the next one is flat', () => {
    const w = stillWorld();
    const c = beforeCheck(w, 500_000_00);
    run(w, 1);
    expect([c.stage, c.badYears]).toEqual(['mature', 1]);
    run(w, 12);
    expect([c.stage, c.badYears]).toEqual(['mature', 0]);
    c.revenueM = 400_000_00;
    run(w, 12);
    expect([c.stage, c.badYears]).toEqual(['mature', 1]);
  });

  it('returns a declining company to mature after a year of growth', () => {
    const w = stillWorld();
    const grown = beforeCheck(w, BEFORE + 100, { stage: 'decline', badYears: 2 });
    const same = beforeCheck(w, BEFORE, { stage: 'decline', badYears: 2 });
    run(w, 1);
    expect([grown.stage, grown.badYears]).toEqual(['mature', 0]);
    expect(same.stage).toBe('decline');
    run(w, 12);
    expect([grown.stage, same.stage]).toEqual(['mature', 'decline']);
  });

  it('counts no bad years before maturity', () => {
    const w = stillWorld();
    w.pack.params.model.noiseSd.growth = 0;
    const c = beforeCheck(w, 500_000_00, { stage: 'growth' });
    run(w, 1);
    expect([c.stage, c.badYears]).toEqual(['growth', 0]);
  });

  it('hires as revenue grows and shrinks in decline', () => {
    const w = mkWorld(9);
    const { noiseSd, baseGrowth } = w.pack.params.model;
    noiseSd.growth = noiseSd.decline = 0;
    // Whatever the pack gives the ordinary company of each stage: here one grows and one shrinks.
    baseGrowth.growth = 0.01;
    baseGrowth.decline = -0.05;
    const up = mkCompany(w, { stage: 'growth', revenueM: 500_000_00, employees: 30 });
    const down = mkCompany(w, { stage: 'decline', revenueM: 500_000_00, employees: 60 });
    mkTeam(w, up);
    mkTeam(w, down);
    run(w, 36);
    expect(up.employees).toBeGreaterThan(30);
    expect(down.employees).toBeLessThan(60);
  });

  it('brings a large mature company close to its sector margin', () => {
    const w = mkWorld(10);
    w.pack.params.model.noiseSd.mature = 0;
    // Seventy years go by here: the rules of the long run would push whoever is alone in a sector.
    w.pack.params.model.long.ramp = [900, 1000];
    for (const s of w.pack.sectors) {
      const c = mkCompany(w, { sectorId: s.id, stage: 'mature', revenueM: 50_000_000_00 });
      mkTeam(w, c, averageAbility(w));
      run(w, 60);
      expect(Math.abs(annualProfit(c) / annualRevenue(c) - s.margin), s.id).toBeLessThan(0.02);
      delete w.companies[c.id];
    }
  });

  it('keeps at most 120 months of history, the latest ones', () => {
    const w = mkWorld(11);
    const c = mkCompany(w);
    run(w, 130, () => expect(c.history.length).toBeLessThanOrEqual(120));
    expect(c.history).toHaveLength(120);
    expect(c.history.at(-1)!.day).toBe(w.day);
  });

  it('keeps every monthly change inside the growth band, whatever the noise', () => {
    const w = mkWorld(12);
    const { noiseSd, monthlyGrowthBand: [lo, hi] } = w.pack.params.model;
    for (const stage of STAGES) noiseSd[stage] = 3;
    const cs = cohort(w, () => ({ stage: 'growth', revenueM: 1_000_000_00 }));
    for (let i = 0; i < 24; i++) {
      const before = cs.map((c) => c.revenueM);
      run(w, 1);
      cs.forEach((c, j) => {
        expect(c.revenueM).toBeGreaterThanOrEqual(before[j]! * (1 + lo) - 1);
        expect(c.revenueM).toBeLessThanOrEqual(before[j]! * (1 + hi) + 1);
      });
    }
  });

  it('never outgrows its market', () => {
    const w = mkWorld(13);
    w.pack.params.model.baseGrowth.mature = 5;
    w.pack.params.model.shareDamping = 0;
    const cs = w.pack.sectors.map((s) =>
      mkCompany(w, { sectorId: s.id, stage: 'mature', revenueM: s.marketSize / 20 }),
    );
    run(w, 24, () => {
      cs.forEach((c, i) => {
        expect(annualRevenue(c)).toBeLessThanOrEqual(w.pack.sectors[i]!.marketSize);
        expect(c.marketShare).toBeLessThanOrEqual(1);
      });
    });
    expect(cs[0]!.marketShare).toBeGreaterThan(0.99);
  });

  it('stays finite and plain over 50 years with a moving economy', () => {
    const w = mkWorld(14);
    cohort(w, () => ({ stage: 'idea', ceoId: mkPerson(w, { skill: (w.nextId % 11) / 10 }).id }))
      .forEach((c, i) => (c.quality = (i % 21) / 20));
    for (let i = 0; i < 600; i++) {
      stepMacro(w);
      run(w, 1);
      const sane = Object.values(w.companies).every((c) =>
        [c.revenueM, c.costsM, c.employees, c.history.at(-1)!.valuation]
          .every((x) => Number.isSafeInteger(x) && x >= 0)
        && c.marketShare >= 0 && c.marketShare <= 1);
      expect(sane).toBe(true);
    }
    expect(totalCash(w)).toBe(0);
    expect(JSON.parse(JSON.stringify(w))).toStrictEqual(asWritten(w));
  }, 30_000);

  it('is deterministic', () => {
    const play = () => {
      const w = mkWorld(15);
      cohort(w, () => ({ stage: 'idea' }));
      run(w, 24, () => stepMacro(w));
      return JSON.stringify(w);
    };
    expect(play()).toBe(play());
  });

  it('rejects a company of an unknown sector', () => {
    const w = mkWorld(16);
    const c = mkCompany(w, { sectorId: 'nope' });
    expect(() => stepCompanyMonth(w, c)).toThrowError(/nope/);
  });
});

describe('annual figures and runway', () => {
  it('sum the last 12 months, annualising a shorter history', () => {
    const w = mkWorld(1);
    const long = mkCompany(w, { history: [...flat(12, 999, 9), ...flat(12, 100, -10)] });
    expect([annualRevenue(long), annualProfit(long)]).toEqual([1200, -120]);
    const short = mkCompany(w, { history: flat(5, 100, -10) });
    expect([annualRevenue(short), annualProfit(short)]).toEqual([1200, -120]);
    const none = mkCompany(w);
    expect([annualRevenue(none), annualProfit(none)]).toEqual([0, 0]);
  });

  it('measures the runway on the burn of the last 3 months', () => {
    const w = mkWorld(1);
    const c = mkCompany(w, { history: [...flat(6, 0, -9999), ...flat(3, 0, -100)] });
    transfer(w, WORLD, c.id, 1000, 'seed');
    expect(runwayMonths(w, c)).toBe(10);
    transfer(w, c.id, WORLD, 1500, 'costs');
    expect(runwayMonths(w, c)).toBe(0);
    c.history = flat(3, 100, 0);
    expect(runwayMonths(w, c)).toBe(Infinity);
    c.history = [];
    expect(runwayMonths(w, c)).toBe(Infinity);
  });
});

describe('trueValuation', () => {
  it('rises with market sentiment, at every stage', () => {
    const w = mkWorld(1);
    const cs = cohort(w, () => ({ employees: 5 }));
    cs.forEach((c, i) => {
      c.stage = STAGES[i % STAGES.length]!;
      c.history = flat(24, c.stage === 'idea' ? 0 : 1_000_000_00, 100_000_00);
    });
    const at = (sentiment: number) => {
      w.macro.sentiment = sentiment;
      return cs.map((c) => trueValuation(w, c));
    };
    const [high, low] = [at(1), at(-1)];
    high.forEach((value, i) => expect(value).toBeGreaterThan(low[i]!));
  });

  it('follows the formulas of the brief', () => {
    const w = mkWorld(1);
    const s = w.pack.sectors[0]!;
    w.macro.sentiment = 0.5;
    const growth = mkCompany(w, { stage: 'growth', debt: 300, history: flat(12, 1_000_000_00) });
    const mature = mkCompany(w, { stage: 'mature', debt: 300, history: flat(12, 1, 100_000_00) });
    for (const c of [growth, mature]) transfer(w, WORLD, c.id, 5_000, 'seed');
    expect(trueValuation(w, growth)).toBe(
      Math.round(12_000_000_00 * s.revenueMultiple * 1.1) + 5_000 - 300);
    expect(trueValuation(w, mature)).toBe(
      Math.round(1_200_000_00 * s.ebitdaMultiple * 1.075) + 5_000 - 300);
  });

  it('pays more for growth, within limits', () => {
    const w = mkWorld(1);
    const valued = (monthly: number) => trueValuation(w, mkCompany(w, {
      stage: 'growth',
      // Same revenue over the last 12 months, different slope.
      history: points(Array.from({ length: 12 }, (_, i) =>
        Math.round(1_000_000_00 * (1 + monthly * (i - 5.5))))),
    }));
    expect(valued(0.05)).toBeGreaterThan(valued(0));
    expect(valued(0)).toBeGreaterThan(valued(-0.05));
    const { max } = w.pack.params.model.growthFactor;
    expect(valued(0.18)).toBeLessThanOrEqual(valued(0) * max * 1.001);
  });

  it('is an integer >= 0 for any company', () => {
    const w = mkWorld(1);
    const histories = [
      [], flat(1, 0, -1), flat(12, 0, -5_000_000), flat(24, 333, -1_000_000_00),
      points([0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 7]),
      flat(120, 1_000_000_00, 77),
      points([...Array<Cents>(8).fill(1_000_000_00), 0, 0, 0, 0], (r) => r - 500),
    ];
    for (const stage of STAGES) for (const history of histories) {
      for (const cash of [0, 12_345, -900_000_000_00]) for (const debt of [0, 1_000_000_000_00]) {
        const c = mkCompany(w, { stage, history, debt });
        if (cash > 0) transfer(w, WORLD, c.id, cash, 'seed');
        else transfer(w, c.id, WORLD, -cash, 'costs');
        for (const sentiment of [-1, 0.37, 1]) {
          w.macro.sentiment = sentiment;
          const value = trueValuation(w, c);
          expect(Number.isSafeInteger(value) && value >= 0).toBe(true);
        }
      }
    }
  });

  it('gives young companies a floor but loss-making mature ones only their cash', () => {
    const w = mkWorld(1);
    const idea = mkCompany(w, { stage: 'idea' });
    expect(trueValuation(w, idea)).toBe(w.pack.params.model.valuationFloor.idea);
    const loser = mkCompany(w, { stage: 'mature', history: flat(12, 1000, -500) });
    transfer(w, WORLD, loser.id, 700, 'seed');
    expect(trueValuation(w, loser)).toBe(700);
  });
});
