/** How a company's revenue is going, as far as the observer can tell, and the news of one that doubles it. */
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { addMonths, dayFromIso } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { loadDataPack } from '../../src/engine/datapack';
import { reportDoubling } from '../../src/engine/financials';
import { growthTrend } from '../../src/engine/knowledge';
import { endCompany } from '../../src/engine/lifecycle';
import { addPlayer } from '../../src/engine/player';
import { deserialize, SAVE_VERSION, serialize } from '../../src/engine/save';
import { advanceDays } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Company, MonthPoint, World } from '../../src/engine/types';
import { companiesView, companyView, newsView } from '../../src/engine/views';
import { createWorld } from '../../src/engine/worldgen';
import { mkCompany, mkPerson, mkWorld, PLAYER, withoutGroups, withoutTeams } from './helpers';

/** `months` month points up to this month, with a revenue that is `ratio` times that of a year before. */
function grown(w: World, ratio: number, months = 24, monthly = 100_000_00): MonthPoint[] {
  return Array.from({ length: months }, (_, i) => {
    const age = months - 1 - i;
    return {
      day: addMonths(w.day, -age),
      revenue: Math.round(age < 12 ? monthly * ratio : monthly),
      profit: 0, cash: 0, valuation: 0,
    };
  });
}

/** 1 July 2027, a quarter start: a private company with a holder and an outsider, both of the game. */
function setup(ratio: number, over: Partial<Company> = {}, seed = 1) {
  const w = mkWorld(seed);
  w.day = dayFromIso('2027-07-01');
  const c = mkCompany(w, { stage: 'growth', ceoId: mkPerson(w).id, history: grown(w, ratio), ...over });
  const holder = mkPerson(w).id;
  const outsider = mkPerson(w).id;
  issueShares(w, c.id, holder, 1_000_000);
  return { w, c, holder, outsider };
}

describe('growthTrend', () => {
  it('is the true class for a shareholder, by the thresholds of the data pack', () => {
    const cases: [number, string][] = [
      [2.6, 'boom'], [2, 'boom'], [1.99, 'growing'], [1.15, 'growing'], [1.14, 'flat'], [1, 'flat'],
      [0.91, 'flat'], [0.9, 'shrinking'], [0.4, 'shrinking'],
    ];
    for (const [ratio, expected] of cases) {
      const { w, c, holder } = setup(ratio);
      expect(growthTrend(w, holder, c), String(ratio)).toBe(expected);
    }
    const { w, c, holder } = setup(1.5);
    w.pack.params.knowledge.trend = { boom: 0.4, growing: 0.2, shrinking: -0.3, outsiderError: 0 };
    expect(growthTrend(w, holder, c)).toBe('boom');
  });

  it('is unknown for a company without two years of accounts, or that sold nothing the year before', () => {
    const young = setup(1.5);
    young.c.history = young.c.history.slice(1);
    expect(growthTrend(young.w, young.holder, young.c)).toBeNull();
    expect(growthTrend(young.w, young.outsider, young.c)).toBeNull();
    const fresh = setup(1.5);
    for (const point of fresh.c.history.slice(0, 12)) point.revenue = 0;
    expect(growthTrend(fresh.w, fresh.holder, fresh.c)).toBeNull();
  });

  it('follows the accounts published at the last quarter start for a listed company seen from outside', () => {
    const { w, c, holder, outsider } = setup(1);
    w.day = dayFromIso('2027-06-01');
    c.history = grown(w, 1, 30);
    Object.assign(c, { listed: true, price: 10_00 });
    // June is not published yet: it alone makes the year a boom.
    c.history.at(-1)!.revenue *= 30;
    expect(growthTrend(w, holder, c)).toBe('boom');
    expect(growthTrend(w, outsider, c)).toBe('flat');
    expect(growthTrend(w, WORLD, c)).toBe('flat');
    w.day = dayFromIso('2027-07-01');
    c.history.push({ ...c.history.at(-1)!, day: w.day, revenue: 100_000_00 });
    expect(growthTrend(w, outsider, c)).toBe('boom');
  });

  it('is an impression from outside: right for clear cases, often wrong near a threshold', () => {
    const seen = (ratio: number) => {
      const counts: Record<string, number> = {};
      for (let seed = 1; seed <= 400; seed++) {
        const { w, c } = setup(ratio, {}, seed);
        const trend = growthTrend(w, WORLD, c)!;
        counts[trend] = (counts[trend] ?? 0) + 1;
      }
      return counts;
    };
    expect(seen(4)).toEqual({ boom: 400 });
    expect(seen(0.5)).toEqual({ shrinking: 400 });
    expect(seen(1.5)).toMatchObject({ growing: expect.any(Number) });
    expect(seen(1.5).growing).toBeGreaterThan(240);
    const flat = seen(1);
    expect(flat.flat).toBeGreaterThan(100);
    expect(flat.growing).toBeGreaterThan(60);
    expect(flat.shrinking).toBeGreaterThan(60);
    expect(flat.boom).toBeUndefined();
    // Just past the threshold of a boom it is a coin toss.
    const edge = seen(2.02);
    expect(edge.boom).toBeGreaterThan(120);
    expect(edge.growing).toBeGreaterThan(120);
    // Thousands of worlds: with room to spare on a busy machine.
  }, 30_000);

  it('from outside a private company too, waits for the quarter start', () => {
    const { w, c, holder } = setup(4, { history: [] });
    c.history = grown(w, 1);
    expect(growthTrend(w, WORLD, c)).not.toBe('boom');
    const before = growthTrend(w, WORLD, c);
    for (const iso of ['2027-08-01', '2027-09-01']) {
      w.day = dayFromIso(iso);
      c.history.push({ ...c.history.at(-1)!, day: w.day, revenue: 9_000_000_00 });
      expect(growthTrend(w, holder, c)).toBe('boom');
      expect(growthTrend(w, WORLD, c)).toBe(before);
    }
    w.day = dayFromIso('2027-10-01');
    expect(growthTrend(w, WORLD, c)).toBe('boom');
  });

  it('is one impression for everybody outside, the player included, and lasts the year', () => {
    let differs = 0;
    // A tenth more every year, month by month, so that only the impression can change.
    const steady = (w: World, n: number) => Array.from({ length: n }, (_, i): MonthPoint => ({
      day: addMonths(w.day, i + 1 - n), revenue: Math.round(100_000_00 * 1.1 ** ((i + 1 - n) / 12)), profit: 0, cash: 0, valuation: 0,
    }));
    for (let seed = 1; seed <= 60; seed++) {
      const { w, c } = setup(1.1, {}, seed);
      w.day = dayFromIso('2027-01-01');
      c.history = steady(w, 24);
      const player = addPlayer(w, PLAYER);
      const first = growthTrend(w, WORLD, c);
      expect(growthTrend(w, player, c)).toBe(first);
      // Looking again changes nothing, and neither do the months of the same year.
      expect(growthTrend(w, WORLD, c)).toBe(first);
      for (let month = 1; month < 12; month++) {
        w.day = addMonths(w.day, 1);
        const last = c.history.at(-1)!;
        c.history.push({ ...last, day: w.day, revenue: Math.round(last.revenue * 1.1 ** (1 / 12)) });
        expect(growthTrend(w, WORLD, c)).toBe(first);
      }
      w.day = dayFromIso('2028-01-01');
      differs += Number(growthTrend(w, WORLD, c) !== first);
    }
    expect(differs).toBeGreaterThan(5);
    expect(differs).toBeLessThan(55);
  });

  it('draws nothing from the generator of the world', () => {
    const { w, c, holder } = setup(1.3);
    const rng = JSON.stringify(w.rng);
    growthTrend(w, WORLD, c);
    growthTrend(w, holder, c);
    expect(JSON.stringify(w.rng)).toBe(rng);
  });
});

describe('views of the trend', () => {
  it('show the class, never the figure, on the page and in the list; nothing for a company that has ended', () => {
    const { w, c, holder, outsider } = setup(2.6);
    expect(companyView(w, holder, c.id).growthTrend).toBe('boom');
    expect(companyView(w, outsider, c.id).growthTrend).toBe(growthTrend(w, WORLD, c));
    const list = companiesView(w, outsider, {}, { by: 'name', dir: 'asc' }, 0, 10);
    expect(list.rows[0]!.growthTrend).toBe(growthTrend(w, WORLD, c));
    endCompany(w, c.id, 'bankrupt');
    expect(companyView(w, holder, c.id)).toMatchObject({ status: 'ended', growthTrend: null, row: null });
  });

  it('filter and sort the list by it, as the observer sees it', () => {
    const w = mkWorld(1);
    w.day = dayFromIso('2027-06-01');
    const holder = mkPerson(w).id;
    const ratios = [0.5, 2.6, 1, 1.5];
    const companies = ratios.map((ratio) => {
      const c = mkCompany(w, { stage: 'growth', ceoId: holder, history: grown(w, ratio) });
      issueShares(w, c.id, holder, 1_000);
      return c;
    });
    const young = mkCompany(w, { ceoId: holder });
    issueShares(w, young.id, holder, 1_000);
    const ids = (filter: object, dir: 'asc' | 'desc' = 'asc') =>
      companiesView(w, holder, filter, { by: 'trend', dir }, 0, 10).rows.map((r) => r.id);
    const [shrinking, boom, flat, growing] = companies.map((c) => c.id);
    expect(ids({})).toEqual([shrinking, flat, growing, boom, young.id]);
    expect(ids({}, 'desc')).toEqual([boom, growing, flat, shrinking, young.id]);
    expect(ids({ trends: ['boom', 'growing'] })).toEqual([growing, boom]);
    expect(ids({ trends: [] })).toHaveLength(5);
  });
});

describe('the news of a company that doubles its revenue', () => {
  const doubled = (w: World) => w.news.filter((n) => n.kind === 'doubled');
  /** Adds the month that has just ended, with the revenue given. */
  function month(w: World, c: Company, revenue: number): void {
    w.day = addMonths(w.day, 1);
    c.history.push({ day: w.day, revenue, profit: 0, cash: 0, valuation: 0 });
    reportDoubling(w, c);
  }

  it('is told once, when it happens, without amounts and without touching ids or the generator', () => {
    const { w, c } = setup(1);
    const [nextId, rng] = [w.nextId, JSON.stringify(w.rng)];
    reportDoubling(w, c);
    expect(doubled(w)).toEqual([]);
    // Thirteen months at 2.5 times as much: the year doubles in the eighth.
    for (let i = 0; i < 13; i++) month(w, c, 250_000_00);
    expect(doubled(w)).toHaveLength(1);
    const [news] = doubled(w);
    expect(news).toMatchObject({ companyId: c.id, personId: null, data: { name: c.name }, concernsPlayer: false });
    expect(news!.day).toBe(addMonths(dayFromIso('2027-07-01'), 8));
    expect([w.nextId, JSON.stringify(w.rng)]).toEqual([nextId, rng]);
    expect(newsView(w, WORLD, 0, 10, false).rows[0]).toMatchObject({ kind: 'doubled', data: { name: c.name } });
    expect(JSON.stringify(newsView(w, WORLD, 0, 10, false))).not.toMatch(/250000|revenue/);
  });

  it('is not told again within a year, however revenue swings, but may be later', () => {
    const { w, c } = setup(1);
    for (let i = 0; i < 12; i++) month(w, c, 250_000_00);
    expect(doubled(w)).toHaveLength(1);
    // Up and down around the double for a year: nothing more.
    for (let i = 0; i < 11; i++) month(w, c, i % 2 === 0 ? 10_000_00 : 2_000_000_00);
    expect(doubled(w)).toHaveLength(1);
    // Two flat years, then it doubles again.
    for (let i = 0; i < 24; i++) month(w, c, 300_000_00);
    for (let i = 0; i < 12; i++) month(w, c, 900_000_00);
    expect(doubled(w)).toHaveLength(2);
    const [first, second] = doubled(w);
    expect(second!.day - first!.day).toBeGreaterThan(365);
    expect(new Set(doubled(w).map((n) => n.id)).size).toBe(2);
    for (const { id } of doubled(w)) expect(id).toBeLessThan(0);
  });

  it('is not told of a company too small to matter', () => {
    const { w, c } = setup(1, {});
    c.history = grown(w, 1, 24, 1_000_00);
    for (let i = 0; i < 13; i++) month(w, c, 3_000_00);
    expect(doubled(w)).toEqual([]);
    w.pack.params.model.growthNews.minRevenueY = 15_000_00;
    c.history = grown(w, 1, 24, 1_000_00);
    for (let i = 0; i < 13; i++) month(w, c, 3_000_00);
    expect(doubled(w)).toHaveLength(1);
  });

  it('asks the size of the year it grew from, not the same for all, so that it does not give revenue away', () => {
    const told = (yearly: number, seed: number) => {
      const { w, c } = setup(1, {}, seed);
      w.pack.params.model.growthNews = { minRevenueY: 600_000_00, sizeSpread: 1.5 };
      c.history = grown(w, 1, 24, Math.round(yearly / 12));
      for (let i = 0; i < 12; i++) month(w, c, Math.round((yearly * 2.2) / 12));
      return doubled(w).length === 1;
    };
    const seeds = Array.from({ length: 60 }, (_, i) => i + 1);
    // Around the middling size some are told and some are not; far from it all or none.
    const share = (yearly: number) => seeds.filter((seed) => told(yearly, seed)).length / seeds.length;
    expect(share(300_000_00)).toBeGreaterThan(0.3);
    expect(share(300_000_00)).toBeLessThan(0.7);
    expect(share(190_000_00)).toBe(0);
    expect(share(460_000_00)).toBe(1);
  }, 30_000);

  it('is not told when a company that had doubled already reaches the size', () => {
    const { w, c } = setup(1);
    w.pack.params.model.growthNews = { minRevenueY: 600_000_00, sizeSpread: 1 };
    // From 250 to 550 thousand a year, and on to 700 with the double long gone by.
    c.history = grown(w, 1, 24, Math.round(250_000_00 / 12));
    for (let i = 0; i < 12; i++) month(w, c, Math.round(550_000_00 / 12));
    for (let i = 0; i < 6; i++) month(w, c, Math.round(900_000_00 / 12));
    expect(doubled(w)).toEqual([]);
  });

  it('appears in a living world, which is otherwise the same as without it', () => {
    const pack = () => loadDataPack(rawFittizioIt);
    const a = createWorld(pack(), { seed: 9, scale: 0.2 });
    const silent = pack();
    silent.params.model.growthNews.minRevenueY = Number.MAX_SAFE_INTEGER;
    const b = createWorld(silent, { seed: 9, scale: 0.2 });
    // The log forgets: what it tells is counted as it goes.
    const told = new Set<number>();
    for (let month = 0; month < 36; month++) {
      advanceDays(a, 30);
      advanceDays(b, 30);
      for (const n of doubled(a)) {
        told.add(n.id);
        expect(Object.keys(n.data)).toEqual(['name']);
      }
    }
    expect(told.size).toBeGreaterThan(2);
    expect(doubled(b)).toEqual([]);
    // Nothing but the log and the stories of the companies know of it: not an id, not a random number.
    const rest = (w: World) => JSON.stringify({ ...w, pack: null, news: null, stories: undefined });
    expect(rest(a)).toBe(rest(b));
    const inStories = (w: World) => Object.values(w.stories).flat().filter((e) => e.kind === 'doubled').length;
    // Of those still alive: the story of a company ends with it.
    expect(inStories(a)).toBeGreaterThan(0);
    expect(inStories(b)).toBe(0);
    // And the stories differ in nothing else.
    const others = (w: World) => JSON.stringify(
      Object.entries(w.stories)
        .map(([id, story]) => ({ id, rest: story.filter((e) => e.kind !== 'doubled') }))
        .filter(({ rest }) => rest.length > 0),
    );
    expect(others(a)).toBe(others(b));
  }, 60_000);
});

describe('a save from before the trend', () => {
  it('opens with the usual thresholds', () => {
    const raw = withoutTeams(JSON.parse(serialize(createWorld(withoutGroups(loadDataPack(rawFittizioIt)), { seed: 2, scale: 0.02 }))));
    raw.version = 3;
    delete raw.pack.params.knowledge.trend;
    delete raw.pack.params.model.growthNews;
    const w = deserialize(JSON.stringify(raw));
    expect(w.version).toBe(SAVE_VERSION);
    expect(w.pack.params.knowledge.trend).toEqual({ boom: 1, growing: 0.15, shrinking: -0.1, outsiderError: 0.5 });
    expect(w.pack.params.model.growthNews).toEqual({ minRevenueY: 60_000_000, sizeSpread: 1.5 });
  });
});
