import { beforeAll, describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { dayFromIso, isoFromDay } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { estimate } from '../../src/engine/knowledge';
import { loadDataPack } from '../../src/engine/datapack';
import { openMotion } from '../../src/engine/governance';
import { transfer } from '../../src/engine/ledger';
import { endCompany } from '../../src/engine/lifecycle';
import { addNews } from '../../src/engine/news';
import { netWorth } from '../../src/engine/people';
import { openRound } from '../../src/engine/rounds';
import { PUBLIC, WORLD } from '../../src/engine/types';
import type { MonthPoint, World } from '../../src/engine/types';
import { trueValuation } from '../../src/engine/valuation';
import { companiesView, companyView, headerView, newsView, rankingsView } from '../../src/engine/views';
import { createWorld } from '../../src/engine/worldgen';
import { mkCompany, mkPerson, mkWorld } from './helpers';

const BY_NAME = { by: 'name', dir: 'asc' } as const;

/** Month points from January 2026 to May 2027, each different from the others. */
function points(): MonthPoint[] {
  return Array.from({ length: 17 }, (_, i) => ({
    day: dayFromIso(`${2026 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}-01`),
    revenue: 100_000_00 + i * 1_000_00,
    profit: 10_000_00 + i * 100_00,
    cash: 500_000_00,
    valuation: 1_000_000_00 + i * 10_000_00,
  }));
}

/** 15 May 2027: a private and a listed company with a holder, and an outsider. */
function setup() {
  const w = mkWorld(7);
  w.day = dayFromIso('2027-05-15');
  const holder = mkPerson(w).id;
  const outsider = mkPerson(w).id;
  const ceo = mkPerson(w, { skill: 0.9 }).id;
  const priv = mkCompany(w, { name: 'Alfa', stage: 'growth', ceoId: ceo, history: points() });
  const listed = mkCompany(w, {
    name: 'Beta', stage: 'mature', ceoId: ceo, history: points(), listed: true, price: 1234,
  });
  for (const c of [priv, listed]) {
    transfer(w, WORLD, c.id, 500_000_00, 'seed');
    issueShares(w, c.id, holder, 600_000);
  }
  issueShares(w, listed.id, PUBLIC, 400_000);
  return { w, holder, outsider, priv, listed };
}

let world: World;
beforeAll(() => {
  world = createWorld(loadDataPack(rawFittizioIt), { seed: 3, scale: 0.1 });
});

describe('views', () => {
  it('views never leak hidden truth', () => {
    const { w, outsider, priv } = setup();
    const v = companyView(w, outsider, priv.id);
    const json = JSON.stringify(v);
    expect(json).not.toContain('"quality":');
    expect(json).not.toContain('"skill":');
    expect(json).not.toContain(String(trueValuation(w, priv)));
    expect(v.history).toBeNull();
    expect(v.price).toBeNull();
    expect(v.row!.revenueY.exact).toBe(false);
    expect(v.openMotions).toEqual([]);
  });

  it('observer mode never returns exact private financials', () => {
    for (const id of world.companyIds) {
      const v = companyView(world, WORLD, id);
      if (v.row!.listed) continue;
      expect([v.row!.revenueY.exact, v.row!.valuation.exact, v.profitY!.exact, v.cash!.exact])
        .toEqual([false, false, false, false]);
      expect(v.history).toBeNull();
    }
  });

  it('shows a holder exact accounts but not the true valuation of a private company', () => {
    const { w, holder, priv } = setup();
    const v = companyView(w, holder, priv.id);
    expect(v.access).toBe('holder');
    expect(v.row!.revenueY.exact).toBe(true);
    expect(v.row!.myStake).toBe(1);
    expect(v.history).toHaveLength(17);
    expect(v.history!.map((p) => p.valuation)).not.toEqual(priv.history.map((p) => p.valuation));
    expect(v.history!.at(-1)!.revenue).toBe(priv.history.at(-1)!.revenue);
  });

  it('cuts the history of a listed company at the last quarter start for non-holders', () => {
    const { w, holder, outsider, listed } = setup();
    const v = companyView(w, outsider, listed.id);
    expect(v.price).toBe(1234);
    expect(v.history!.at(-1)!.dateIso).toBe('2027-04-01');
    expect(companyView(w, holder, listed.id).history!.at(-1)!.dateIso).toBe('2027-05-01');
  });

  it('names the holders, the public by a key', () => {
    const { w, holder, listed } = setup();
    const p = w.persons[holder]!;
    expect(companyView(w, WORLD, listed.id).holders).toEqual([
      { holderId: holder, name: `${p.firstName} ${p.lastName}`, kind: 'person', stake: 0.6 },
      { holderId: PUBLIC, name: 'public', kind: 'public', stake: 0.4 },
    ]);
  });

  it('shows the open round and, to holders, the open motions', () => {
    const { w, holder, outsider, priv } = setup();
    const round = openRound(w, priv.id, 100_000_00);
    const motion = openMotion(w, priv.id, 'dividend', null, { total: 5_000_00 });
    const v = companyView(w, holder, priv.id);
    expect(v.openRound).toMatchObject({
      id: round.id, companyName: 'Alfa', daysLeft: round.closesDay - w.day,
      closesIso: isoFromDay(round.closesDay), myCommitment: 0, myPreemption: 100_000_00,
    });
    expect(v.openRound).not.toHaveProperty('commitments');
    expect(v.openMotions).toEqual([{
      id: motion.id, companyId: priv.id, companyName: 'Alfa', kind: 'dividend', proposer: null,
      deadlineIso: isoFromDay(motion.deadlineDay), daysLeft: motion.deadlineDay - w.day,
      threshold: 'simple', myStake: 1, myVote: null, yesShare: 0, noShare: 0,
      summary: { total: 5_000_00 }, status: 'open',
    }]);
    expect(companyView(w, outsider, priv.id).openRound!.myPreemption).toBe(0);
    expect(headerView(w, holder).pendingDecisions).toBe(1);
  });

  it('filters, sorts and pages companies', () => {
    const r = companiesView(world, WORLD, { stages: ['seed'], text: 'a' }, BY_NAME, 0, 50);
    expect(r.rows.length).toBeGreaterThan(0);
    expect(r.rows.length).toBeLessThanOrEqual(50);
    expect(r.rows.every((x) => x.stage === 'seed' && x.name.toLowerCase().includes('a'))).toBe(true);
    expect(r.rows.map((x) => x.name))
      .toEqual([...r.rows.map((x) => x.name)].sort((a, b) => a.localeCompare(b, 'it')));
  });

  it('counts every filtered company whatever the page', () => {
    const all = companiesView(world, WORLD, {}, BY_NAME, 0, 10_000);
    expect(all.total).toBe(world.companyIds.length);
    const page = companiesView(world, WORLD, {}, BY_NAME, 10, 5);
    expect(page.total).toBe(all.total);
    expect(page.rows).toEqual(all.rows.slice(10, 15));
  });

  it('sorts by the middle of the estimates, ties by id', () => {
    for (const by of ['revenueY', 'valuation'] as const) {
      const { rows } = companiesView(world, WORLD, {}, { by, dir: 'desc' }, 0, 10_000);
      for (let i = 1; i < rows.length; i++) {
        const a = rows[i - 1]!;
        const b = rows[i]!;
        const gap = a[by].low + a[by].high - (b[by].low + b[by].high);
        expect(gap > 0 || (gap === 0 && a.id < b.id)).toBe(true);
      }
    }
  });

  it('filters by listing, sector, holding and open round', () => {
    const { w, holder, priv, listed } = setup();
    openRound(w, priv.id, 100_000_00);
    const ids = (f: Parameters<typeof companiesView>[2], obs = holder) =>
      companiesView(w, obs, f, BY_NAME, 0, 10).rows.map((r) => r.id);
    expect(ids({ listed: true })).toEqual([listed.id]);
    expect(ids({ openRound: true })).toEqual([priv.id]);
    expect(ids({ onlyMine: true })).toEqual([priv.id, listed.id]);
    expect(ids({ onlyMine: true }, WORLD)).toEqual([]);
    expect(ids({ sectorIds: ['nope'] })).toEqual([]);
    expect(ids({ text: 'ALF' })).toEqual([priv.id]);
  });

  it('returns a final-state view for an ended company', () => {
    const { w, priv } = setup();
    endCompany(w, priv.id, 'bankrupt');
    const v = companyView(w, WORLD, priv.id);
    expect(v.status).toBe('ended');
    expect(v.tombstone!.fate).toBe('bankrupt');
    expect(v.row).toBeNull();
    expect(v.history).toBeNull();
    expect(v.news[0]).toMatchObject({ kind: 'bankrupt', companyName: 'Alfa' });
  });

  it('refuses a company that never was', () => {
    expect(() => companyView(world, WORLD, 999_999_999)).toThrow();
  });

  it('lists news newest first and, if asked, only the player’s', () => {
    const { w, holder, priv, listed } = setup();
    addNews(w, { kind: 'founded', companyId: priv.id, personId: null, data: {} });
    w.playerId = holder;
    addNews(w, { kind: 'ipo', companyId: listed.id, personId: null, data: {} });
    expect(newsView(w, WORLD, 0, 10, false).rows.map((n) => n.kind)).toEqual(['ipo', 'founded']);
    expect(newsView(w, WORLD, 1, 10, false)).toMatchObject({ total: 2, rows: [{ kind: 'founded' }] });
    expect(newsView(w, holder, 0, 10, true)).toMatchObject({ total: 1, rows: [{ kind: 'ipo' }] });
  });

  it('gives an empty header in observer mode and estimated wealth to a holder', () => {
    const { w, holder, priv } = setup();
    expect(headerView(w, WORLD)).toEqual({
      dateIso: '2027-05-15', day: w.day, cash: 0, netWorth: { low: 0, high: 0, exact: true },
      pendingDecisions: 0, gameOver: false,
    });
    const h = headerView(w, holder);
    expect(h.netWorth.exact).toBe(false);
    expect(h.netWorth.low).toBeLessThanOrEqual(netWorth(w, holder));
    expect(h.netWorth.high).toBeGreaterThanOrEqual(netWorth(w, holder));
    expect(priv.shares[holder]).toBeGreaterThan(0);
  });

  it('ranks private companies on public estimates that never give the truth away', () => {
    const rows = rankingsView(world, WORLD, 'companies', 10_000);
    expect(rows.map((r) => r.rank)).toEqual(rows.map((_, i) => i + 1));
    let far = 0;
    let privates = 0;
    for (const { id, value } of rows) {
      const c = world.companies[id]!;
      if (c.listed) continue;
      expect(value).toEqual(estimate(world, WORLD, c, 'valuation'));
      expect(value.exact).toBe(false);
      const truth = trueValuation(world, c);
      if (truth === 0) continue;
      const middle = Math.sqrt(value.low * value.high);
      expect([value.low, value.high, Math.round(middle)]).not.toContain(truth);
      privates++;
      if (Math.abs(middle / truth - 1) > 0.05) far++;
    }
    expect(privates).toBeGreaterThan(100);
    expect(far / privates).toBeGreaterThan(0.6);
  });

  it('orders companies by the middle of the public value, listed ones exact', () => {
    const rows = rankingsView(world, WORLD, 'companies', 10_000);
    expect(rows).toHaveLength(world.companyIds.length);
    const middles = rows.map((r) => Math.sqrt(r.value.low * r.value.high));
    expect(middles).toEqual([...middles].sort((a, b) => b - a));
    const listed = rows.filter((r) => world.companies[r.id]!.listed);
    expect(listed.length).toBeGreaterThan(0);
    for (const { id, value } of listed) {
      const c = world.companies[id]!;
      const cap = c.price! * c.sharesOutstanding;
      expect(value).toEqual({ low: cap, high: cap, exact: true });
    }
  });

  it('ranks people on cash plus their stakes at public values', () => {
    const { w, holder, outsider, priv, listed } = setup();
    transfer(w, WORLD, outsider, 1_00, 'seed');
    const seen = estimate(w, WORLD, priv, 'valuation');
    const cap = listed.price! * listed.sharesOutstanding;
    const [first, second] = rankingsView(w, WORLD, 'persons', 2);
    expect(first).toMatchObject({ rank: 1, id: holder, isPlayer: false });
    expect(first!.value).toEqual({
      low: seen.low + Math.round(0.6 * cap),
      high: seen.high + Math.round(0.6 * cap),
      exact: false,
    });
    expect(second).toMatchObject({ rank: 2, id: outsider, value: { low: 1_00, high: 1_00, exact: false } });
    w.playerId = outsider;
    expect(rankingsView(w, WORLD, 'persons', 2).map((r) => r.isPlayer)).toEqual([false, true]);
  });
});
