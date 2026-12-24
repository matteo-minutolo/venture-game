import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { addMonths } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { cycleOnPrice, SECTOR_PHASES, sectorPush, stepCycles } from '../../src/engine/cycles';
import { loadDataPack } from '../../src/engine/datapack';
import { checkInvariants } from '../../src/engine/invariants';
import { marketViewTarget, stepMarketView } from '../../src/engine/knowledge';
import { balance, transfer } from '../../src/engine/ledger';
import { tradeListed } from '../../src/engine/listed';
import { applyCommand } from '../../src/engine/player';
import { deserialize, serialize } from '../../src/engine/save';
import { PUBLIC, WORLD } from '../../src/engine/types';
import type { World } from '../../src/engine/types';
import { stepCompanyMonth } from '../../src/engine/financials';
import { trueValuation } from '../../src/engine/valuation';
import { companiesView, sectorsView } from '../../src/engine/views';
import { createWorld } from '../../src/engine/worldgen';
import { mkCompany, mkPerson, mkTeam, mkWorld, withPlayer } from './helpers';

const PACK = () => loadDataPack(rawFittizioIt);

/** An empty world with cycles and a stock market with opinions of its own. */
function lively(seed: number, world = mkWorld(seed)): World {
  const { cycle, stockMarket } = PACK().params.model;
  Object.assign(world.pack.params.model, { cycle, stockMarket });
  return world;
}

function months(w: World, n: number, each: () => void = () => {}): void {
  for (let i = 0; i < n; i++) {
    w.day = addMonths(w.day, 1);
    stepCycles(w);
    each();
  }
}

const SECTOR = PACK().sectors[0]!;

describe('the cycle of a sector', () => {
  it('goes through every phase, each for years rather than months, and by the paths allowed', () => {
    const w = lively(3);
    const { phases, leastMonths } = w.pack.params.model.cycle;
    const lasted: Record<string, number[]> = {};
    let before = structuredClone(w.markets);
    const since = Object.fromEntries(Object.keys(w.markets).map((id) => [id, 0]));
    for (let month = 1; month <= 2_400; month++) {
      months(w, 1);
      for (const [id, m] of Object.entries(w.markets)) {
        if (m.phase === before[id]!.phase) continue;
        const from = before[id]!.phase;
        expect(phases[from].next[m.phase]).toBeGreaterThan(0);
        expect(m.phaseSince).toBe(w.day);
        (lasted[from] ??= []).push(month - since[id]!);
        since[id] = month;
      }
      before = structuredClone(w.markets);
    }
    for (const phase of SECTOR_PHASES) {
      const all = lasted[phase]!;
      expect(Math.min(...all), phase).toBeGreaterThanOrEqual(leastMonths);
      const mean = all.reduce((sum, x) => sum + x, 0) / all.length;
      expect(Math.abs(mean / phases[phase].months - 1), phase).toBeLessThan(0.25);
    }
    expect(checkInvariants(w)).toEqual([]);
  });

  it('tells the news of each change, and nothing of when the next will be', () => {
    const w = lively(4);
    months(w, 60);
    const news = w.news.filter((n) => n.kind === 'sectorPhase');
    expect(news.length).toBeGreaterThan(5);
    for (const n of news) expect(SECTOR_PHASES).toContain(n.data.phase);
    const view = sectorsView(w).find(({ id }) => id === SECTOR.id)!;
    expect(Object.keys(view).sort()).toEqual(['companies', 'id', 'index', 'phase', 'sinceIso']);
    expect(view.index).toHaveLength(60);
  });

  it('moves business in months and investors only later', () => {
    const w = lively(5);
    w.pack.params.model.cycle.leastMonths = 1_000;
    for (const phase of Object.values(w.pack.params.model.cycle.phases)) phase.months = 2_000;
    const m = w.markets[SECTOR.id]!;
    m.phase = 'boom';
    months(w, 6);
    expect(m.heat).toBeGreaterThan(0.8);
    expect(m.mood).toBeLessThan(0.4);
    months(w, 36);
    expect(m.mood).toBeGreaterThan(0.9);
  });

  it('never moves the price of a private company at once, whatever the phase', () => {
    const w = lively(6);
    const c = mkCompany(w, { sectorId: SECTOR.id, stage: 'growth' });
    for (let i = 11; i >= 0; i--) c.history.push({ day: w.day - 30 * i, revenue: 900_000_00, profit: 0, cash: 0, valuation: 0 });
    let last = trueValuation(w, c);
    for (const phase of [...SECTOR_PHASES, ...SECTOR_PHASES]) {
      w.markets[SECTOR.id]!.phase = phase;
      expect(trueValuation(w, c)).toBe(last);
      months(w, 1, () => (w.markets[SECTOR.id]!.phase = phase));
      expect(Math.abs(Math.log(trueValuation(w, c) / last))).toBeLessThan(0.05);
      last = trueValuation(w, c);
    }
    Object.assign(w.markets[SECTOR.id]!, { heat: 1, mood: 0 });
    expect(cycleOnPrice(w, c)).toBe(1);
  });

  it('is in the price of listed shares the day it is news, and leaves nothing to come', () => {
    const w = lively(12);
    const { listedMultiple, phases } = w.pack.params.model.cycle;
    const c = mkCompany(w, { sectorId: SECTOR.id, stage: 'mature', listed: true, price: 1_000_00 });
    const other = mkCompany(w, { sectorId: w.pack.sectors[1]!.id, stage: 'mature', listed: true, price: 1_000_00 });
    let changes = 0;
    for (let i = 0; i < 240; i++) {
      const [before, phase, elsewhere] = [c.price!, w.markets[SECTOR.id]!.phase, w.markets[w.pack.sectors[1]!.id]!.phase];
      const [otherBefore, valueBefore] = [other.price!, cycleOnPrice(w, c)];
      months(w, 1);
      const now = w.markets[SECTOR.id]!.phase;
      expect(cycleOnPrice(w, c)).toBeCloseTo(1 + listedMultiple * phases[now].heat, 12);
      expect(c.price! / before).toBeCloseTo(cycleOnPrice(w, c) / valueBefore, 3);
      if (now !== phase) changes += 1;
      if (w.markets[w.pack.sectors[1]!.id]!.phase === elsewhere) expect(other.price).toBe(otherBefore);
    }
    expect(changes).toBeGreaterThan(5);
  });

  it('hits small companies far more than large ones, both ways', () => {
    const w = lively(7);
    for (const s of w.pack.sectors) {
      for (const heat of [-1, 1]) {
        expect(sectorPush(w, s, 'early', heat) * heat).toBeGreaterThan(4 * sectorPush(w, s, 'mature', heat) * heat);
      }
    }
    const push = (id: string, heat: number) => sectorPush(w, w.pack.sectors.find((s) => s.id === id)!, 'early', heat);
    // A young market booms harder, a cyclical one falls harder.
    expect(push('fintech', 1)).toBeGreaterThan(push('industria', 1));
    expect(push('turismo', -1)).toBeLessThan(push('salute', -1));
  });

  it('has already lived for ten years when the game starts', () => {
    const w = createWorld(PACK(), { seed: 8, scale: 0.02 });
    const views = sectorsView(w);
    expect(views).toHaveLength(w.pack.sectors.length);
    for (const { index } of views) expect(index).toHaveLength(120);
    expect(new Set(views.map(({ phase }) => phase)).size).toBeGreaterThan(1);
  });

  it('is what the list of companies can be filtered by', () => {
    const w = createWorld(PACK(), { seed: 8, scale: 0.05 });
    const { rows } = companiesView(w, WORLD, { sectorPhases: ['boom', 'crisis'] }, { by: 'name', dir: 'asc' }, 0, Infinity);
    for (const { sectorId, sectorPhase } of rows) {
      expect(sectorPhase).toBe(w.markets[sectorId]!.phase);
      expect(['boom', 'crisis']).toContain(sectorPhase);
    }
  });

  it('does not exist in games begun before it, which draw no chance for it', () => {
    const w = mkWorld(9);
    const before = JSON.stringify(w);
    stepCycles(w);
    expect(JSON.stringify(w)).toBe(before);
    expect(sectorsView(w)).toEqual([]);
  });

  it('goes on the same from a saved game', () => {
    const a = createWorld(PACK(), { seed: 10, scale: 0.02 });
    const b = deserialize(serialize(a));
    months(a, 48);
    months(b, 48);
    expect(b.markets).toEqual(a.markets);
  });
});

describe('the view of the stock market', () => {
  it('moves slowly around what the public stars deserve, and stays at 1 for private companies', () => {
    const w = lively(11);
    const c = mkCompany(w, { listed: true, price: 1_00, quality: 0.9, ceoId: mkPerson(w, { skill: 0.9 }).id });
    const other = mkCompany(w, { quality: 0.9 });
    const target = marketViewTarget(w, c);
    expect(target).toBeGreaterThan(1);
    const seen: number[] = [];
    for (let i = 0; i < 2_400; i++) {
      const before = c.marketView;
      stepMarketView(w, c);
      stepMarketView(w, other);
      expect(Math.abs(Math.log(c.marketView / before))).toBeLessThan(0.25);
      seen.push(Math.log(c.marketView));
    }
    const mean = seen.reduce((sum, x) => sum + x, 0) / seen.length;
    const sd = Math.sqrt(seen.reduce((sum, x) => sum + (x - mean) ** 2, 0) / seen.length);
    expect(Math.abs(mean - Math.log(target))).toBeLessThan(0.15);
    // Shares are often a fifth dearer or cheaper than their accounts say.
    expect(sd).toBeGreaterThan(0.12);
    expect(sd).toBeLessThan(0.3);
    expect(other.marketView).toBe(1);
  });
});

describe('the cost of a trade', () => {
  it('is paid by whoever trades with the public, on both sides', () => {
    const w = withPlayer('large');
    w.pack.params.model.stockMarket.dealingCost = 0.005;
    const player = w.playerId!;
    const c = mkCompany(w, { listed: true, price: 10_00, ceoId: mkPerson(w).id });
    issueShares(w, c.id, PUBLIC, 1_000_000);
    const cash = balance(w, player);
    expect(applyCommand(w, { c: 'tradeListed', companyId: c.id, side: 'buy', shares: 1_000 }).ok).toBe(true);
    expect(balance(w, player)).toBe(cash - 10_000_00 - 50_00);
    expect(w.player!.costBasis[c.id]).toBe(10_050_00);
    expect(applyCommand(w, { c: 'tradeListed', companyId: c.id, side: 'sell', shares: 1_000 }).ok).toBe(true);
    // Sold for what they were bought, they have lost the two costs: there is no tax to pay.
    expect(balance(w, player)).toBe(cash - 100_00);
    expect(checkInvariants(w)).toEqual([]);

    transfer(w, player, WORLD, balance(w, player) - 10_000_00, 'costs');
    expect(tradeListed(w, player, c.id, 'buy', 1_000)).toBe('insufficientCash');
    expect(tradeListed(w, player, c.id, 'buy', 995)).toBe('ok');
  });
});

describe('the price of a company that passes to the next stage', () => {
  const YEAR = 365;
  /** A company about to pass, whose sales go on as they are; its value month by month, and the month in which it passed. */
  function passage(stage: 'seed' | 'early' | 'growth', revenueM: number, months: number, team = true) {
    const w = mkWorld(1);
    const { model } = PACK().params;
    Object.assign(w.pack.params.model, {
      floorsMeet: model.floorsMeet, matureFloor: model.matureFloor, qualityGrowth: 0, ceoGrowth: 0,
      baseGrowth: Object.fromEntries(Object.keys(model.baseGrowth).map((s) => [s, 0.004])),
      noiseSd: Object.fromEntries(Object.keys(model.noiseSd).map((s) => [s, 0])),
    });
    const sector = w.pack.sectors.find(({ id }) => id === 'distribuzione')!;
    w.markets[sector.id]!.growth = 0;
    // Neither do its people move its sales or its costs: average ones in every post, known as most are.
    // (Or, with no team, a CEO who covers every post alone and is better known than most: four stars.)
    const ceoId = mkPerson(w, { repIndustry: team ? w.pack.params.fame.centre : 0.75 }).id;
    const c = mkCompany(w, {
      sectorId: sector.id, stage, revenueM, employees: 20, foundedDay: w.day - 20 * YEAR, ceoId,
    });
    if (team) mkTeam(w, c);
    for (let i = 23; i >= 0; i--) {
      const revenue = Math.round(revenueM * 0.996 ** i);
      c.history.push({ day: addMonths(w.day, -i), revenue, profit: 0, cash: 0, valuation: 0 });
    }
    const business = () => trueValuation(w, c) - balance(w, c.id);
    const values = [business()];
    let passed = 0;
    for (let i = 1; i <= months; i++) {
      w.day = addMonths(w.day, 1);
      stepCompanyMonth(w, c);
      values.push(business());
      if (passed === 0 && c.stage !== stage) passed = i;
    }
    return { w, c, values, passed };
  }
  const largestMove = (values: number[]) =>
    Math.max(...values.slice(1).map((v, i) => Math.abs(Math.log(v / values[i]!))));

  it('goes from sales to profits over the months given, without a step at either end', () => {
    const { w, c, values, passed } = passage('growth', 400_000_000, 60);
    expect(passed).toBeGreaterThan(0);
    expect(c.stage).toBe('mature');
    // It does lose much of its price, but no month takes more than a tenth.
    const { maturingMonths } = w.pack.params.model;
    expect(values[passed + maturingMonths]! / values[passed - 1]!).toBeLessThan(0.7);
    expect(Math.exp(largestMove(values))).toBeLessThan(1.15);
    expect(c.maturity).toBe(1);
  });

  it('with every post empty and a CEO of some fame the largest month is larger, and still under a fifth', () => {
    const { c, values, passed } = passage('growth', 400_000_000, 60, false);
    expect(Object.values(c.execs)).toEqual([null, null, null, null]);
    expect(passed).toBeGreaterThan(0);
    expect(c.stage).toBe('mature');
    // Empty posts cost more and fame sells more: profits weigh otherwise in the price as it matures.
    // Measured 1.19 with today's numbers; the bound of a whole team is 1.15 (above).
    const largest = Math.exp(largestMove(values));
    expect(largest).toBeGreaterThan(1.15);
    expect(largest).toBeLessThan(1.2);
    expect(c.maturity).toBe(1);
  });

  it('does not jump at the earlier gates either, where the least value of a company rises', () => {
    for (const [stage, revenueM] of [['seed', 2_400_000], ['early', 16_000_000]] as const) {
      const { values, passed } = passage(stage, revenueM, 24);
      expect(passed, stage).toBeGreaterThan(0);
      expect(Math.exp(largestMove(values)), stage).toBeLessThan(1.1);
    }
  });

  it('is that of its profits from the start for a company mature when the world was made', () => {
    const w = createWorld(PACK(), { seed: 9, scale: 0.05 });
    const old = w.companyIds.map((id) => w.companies[id]!).filter((c) => c.stage === 'mature' && c.maturity === 1);
    expect(old.length).toBeGreaterThan(2);
    expect(checkInvariants(w)).toEqual([]);
  });
});
