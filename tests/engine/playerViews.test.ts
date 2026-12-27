import { beforeAll, describe, expect, it, vi } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { issueShares, transferShares } from '../../src/engine/captable';
import { loadDataPack } from '../../src/engine/datapack';
import { estimate } from '../../src/engine/knowledge';
import { addPlayer, applyCommand } from '../../src/engine/player';
import { openRound } from '../../src/engine/rounds';
import { WORLD } from '../../src/engine/types';
import type { Id, World } from '../../src/engine/types';
import { companiesView, companyView, dealsView, newsView, rankingsView, rulesView } from '../../src/engine/views';
import { createWorld } from '../../src/engine/worldgen';
import type { PackedWorld } from '../../src/storage/saves';
import { createSimHandler } from '../../src/worker/handler';
import type { FromWorker } from '../../src/worker/protocol';
import { mkCompany, mkPerson, PLAYER, withPlayer } from './helpers';

let world: World;
let player: Id;
beforeAll(() => {
  world = createWorld(loadDataPack(rawFittizioIt), { seed: 3, scale: 0.1 });
  player = addPlayer(world, { ...PLAYER, start: 'modest' });
});

describe('the rank of the player', () => {
  it('is told even from outside the list, by the rule of the list', () => {
    const { rows, me, total } = rankingsView(world, player, 'persons', 5);
    expect(rows).toHaveLength(5);
    expect(rows.some((r) => r.isPlayer)).toBe(false);
    const all = rankingsView(world, player, 'persons', 1e6);
    expect(total).toBe(all.rows.length);
    expect(me!.rank).toBeGreaterThan(5);
    expect(me).toEqual(all.rows.find((r) => r.isPlayer));
    expect(all.rows[me!.rank - 1]).toEqual(me);
    expect(me!.value.exact).toBe(false);
  });

  it('is nobody’s for whoever only watches, nor among companies', () => {
    expect(rankingsView(world, WORLD, 'persons', 5).me).toBeNull();
    expect(rankingsView(world, player, 'companies', 5)).toMatchObject({ me: null, total: world.companyIds.length });
  });
});

describe('founders', () => {
  it('are the persons who have held shares since the company was founded', () => {
    const w = withPlayer('large');
    const [ann, bob, cid] = [0, 1, 2].map((i) => mkPerson(w, { firstName: ['Ada', 'Bea', 'Cia'][i]! }).id) as [Id, Id, Id];
    const c = mkCompany(w, { ceoId: ann });
    issueShares(w, c.id, ann, 100);
    issueShares(w, c.id, bob, 200);
    w.news.push({ id: 999, day: w.day, kind: 'founded', companyId: c.id, personId: null, data: { name: c.name }, concernsPlayer: false });
    w.day += 1;
    transferShares(w, c.id, bob, cid, 50);
    const names = [{ id: bob, name: `Bea Surname ${bob}`, kind: 'person' }, { id: ann, name: `Ada Surname ${ann}`, kind: 'person' }];
    expect(companyView(w, w.playerId!, c.id).founders).toEqual(names);
    expect(newsView(w, w.playerId!, 0, 1, false).rows[0]!.founders).toEqual(names);
    transferShares(w, c.id, bob, cid, 150);
    expect(companyView(w, WORLD, c.id).founders).toEqual([names[1]]);
  });

  it('are known for the companies of a real world', () => {
    const named = world.companyIds.filter((id) => companyView(world, WORLD, id).founders.length > 0);
    expect(named.length).toBeGreaterThan(world.companyIds.length / 2);
  });
});

describe('the price of an open round', () => {
  it('stands next to what the player thinks the company is worth, in the deals and in the market', () => {
    const { openRounds } = dealsView(world, player);
    expect(openRounds.length).toBeGreaterThan(3);
    for (const r of openRounds) {
      const { agreed, estimate: mine, verdict } = r.offer;
      expect(agreed).toBe(r.pricePerShare * r.sharesOutstanding);
      expect(mine).toEqual(companyView(world, player, r.companyId).row!.valuation);
      expect(verdict).toBe(agreed < mine.low ? 'below' : agreed > mine.high ? 'above' : 'within');
    }
    const market = companiesView(world, player, { openRound: true }, { by: 'offer', dir: 'asc' }, 0, 1000).rows;
    expect(market.map((c) => c.id).sort()).toEqual(openRounds.map((r) => r.companyId).sort());
    const order = { below: 0, within: 1, above: 2 };
    const verdicts = market.map((c) => order[c.offer!.verdict]);
    expect(verdicts).toEqual([...verdicts].sort());
    const agreed = companiesView(world, player, { openRound: true }, { by: 'agreed', dir: 'desc' }, 0, 1000).rows
      .map((c) => c.offer!.agreed);
    expect(agreed).toEqual([...agreed].sort((a, b) => b - a));
    // Sorting everything by it does not break on the companies without a round.
    const all = companiesView(world, player, {}, { by: 'offer', dir: 'asc' }, 0, 1000).rows;
    expect(all.findIndex((c) => c.offer === null)).toBe(openRounds.length);
  });

  it('is below, within or above by its place in the range', () => {
    const w = withPlayer('large');
    const c = mkCompany(w, {
      ceoId: mkPerson(w).id, stage: 'mature', revenueM: 100_000_00, costsM: 50_000_00,
      history: [{ day: w.day, revenue: 100_000_00, profit: 50_000_00, cash: 0, valuation: 0 }],
    });
    issueShares(w, c.id, c.ceoId, 1_000);
    const round = openRound(w, c.id, 1_000_000_00);
    const { low, high } = estimate(w, WORLD, c, 'valuation');
    const at = (total: number) => {
      round.pricePerShare = Math.round(total / 1_000);
      const { verdict, dearness } = dealsView(w, w.playerId!).openRounds[0]!.offer;
      return { verdict, dearness };
    };
    const seen = [low * 0.5, low * 0.9, low * 1.1, high * 0.9, high * 1.1, high * 3].map(at);
    expect(seen.map((s) => s.verdict)).toEqual(['below', 'below', 'within', 'within', 'above', 'above']);
    const dear = seen.map((s) => s.dearness);
    expect(dear).toEqual([...dear].sort((a, b) => a - b));
  });
});

it('tells which shares for sale ask too much, or have waited for over a year', () => {
  const w = withPlayer('large');
  const boss = mkPerson(w).id;
  const c = mkCompany(w, {
    ceoId: boss, stage: 'mature', revenueM: 100_000_00, costsM: 50_000_00,
    history: [{ day: w.day, revenue: 100_000_00, profit: 50_000_00, cash: 0, valuation: 0 }],
  });
  issueShares(w, c.id, boss, 900);
  issueShares(w, c.id, w.playerId!, 100);
  const top = Math.floor(estimate(w, w.playerId!, c, 'valuation').high / 1_000);
  for (const pricePerShare of [top, top + 1]) {
    expect(applyCommand(w, { c: 'listForSale', companyId: c.id, shares: 1, pricePerShare })).toEqual({ ok: true });
  }
  const flags = () => dealsView(w, w.playerId!).myListings.map((l) => [l.isAboveEstimate, l.isOld]);
  expect(flags()).toEqual([[false, false], [true, false]]);
  w.day += 365;
  expect(flags().map(([, isOld]) => isOld)).toEqual([false, false]);
  w.day += 1;
  expect(flags().map(([, isOld]) => isOld)).toEqual([true, true]);
});

it('gives the number of the world, also to whoever stores the game with its worth as it is known', async () => {
  expect(rulesView(world).seed).toBe(3);
  const sent: FromWorker[] = [];
  const handler = createSimHandler((m) => sent.push(m));
  handler.handle({ t: 'load', world });
  handler.handle({ t: 'pack', rid: 1 });
  await vi.waitFor(() => expect(sent.at(-1)!.t).toBe('reply'));
  const { value } = sent.at(-1) as { value: PackedWorld };
  const { cash } = value;
  expect(value).toMatchObject({ seed: 3, worth: { low: cash, high: cash, exact: true } });
});
