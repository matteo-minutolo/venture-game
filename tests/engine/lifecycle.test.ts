import { describe, expect, it } from 'vitest';
import { assertCapTableConsistent, companiesOf, issueShares } from '../../src/engine/captable';
import { castVote, openMotion, stepMotionsDay } from '../../src/engine/governance';
import { balance, totalCash, transfer } from '../../src/engine/ledger';
import {
  endCompany, foundCompany, maybeProposeDividend, payDividend, stepDistressMonth,
  stepFoundingMonth,
} from '../../src/engine/lifecycle';
import { addNews } from '../../src/engine/news';
import { commit, openRound } from '../../src/engine/rounds';
import { addRole } from '../../src/engine/roles';
import { ESCROW, WORLD } from '../../src/engine/types';
import type { Cents, Company, Id, MonthPoint, World } from '../../src/engine/types';
import { mkCompany, mkPerson, mkWorld } from './helpers';

function give(w: World, holderId: Id, cash: Cents): void {
  transfer(w, WORLD, holderId, cash, 'seed');
}

function person(w: World, cash: Cents = 0): Id {
  const { id } = mkPerson(w);
  give(w, id, cash);
  return id;
}

/** A company with one new holder per number of shares, and the given cash. */
function setup(shares: number[] = [600_000, 400_000], cash: Cents = 0,
  overrides: Partial<Company> = {}) {
  const w = mkWorld(1);
  const c = mkCompany(w, overrides);
  const holders = shares.map((n) => {
    const id = person(w);
    issueShares(w, c.id, id, n);
    return id;
  });
  if (cash >= 0) give(w, c.id, cash);
  else transfer(w, c.id, WORLD, -cash, 'costs');
  return { w, c, holders };
}

const sector = (w: World) => w.pack.sectors[0]!.id;
const news = (w: World, kind: string) => w.news.filter((n) => n.kind === kind);

describe('addNews', () => {
  const entry = { kind: 'ceoChanged', companyId: null, personId: null, data: {} } as const;

  it('stamps id and day, and marks what concerns the player', () => {
    const { w, c, holders } = setup();
    const [player, other] = holders as [Id, Id];
    addNews(w, { ...entry, companyId: c.id });
    w.playerId = player;
    addNews(w, { ...entry, companyId: c.id });
    addNews(w, { ...entry, personId: player });
    addNews(w, { ...entry, personId: other });
    addNews(w, { ...entry, companyId: 9999 });
    addNews(w, entry, true);
    expect(w.news.map((n) => n.concernsPlayer)).toEqual([false, true, true, false, false, true]);
    expect(w.news.every((n) => n.day === w.day)).toBe(true);
    expect(new Set(w.news.map((n) => n.id)).size).toBe(6);
  });

  it('keeps the latest 5,000 other entries and every one about the player', () => {
    const w = mkWorld(1);
    w.playerId = person(w);
    addNews(w, { ...entry, personId: w.playerId });
    const first = w.news[0]!.id;
    for (let i = 0; i < 5_010; i++) addNews(w, entry);
    addNews(w, { ...entry, personId: w.playerId });
    const others = w.news.filter((n) => !n.concernsPlayer);
    expect(others).toHaveLength(5_000);
    expect(others[0]!.id).toBe(first + 11);
    expect(w.news).toHaveLength(5_002);
    expect(w.news[0]!.id).toBe(first);
    expect(w.news.every((n, i) => i === 0 || n.id > w.news[i - 1]!.id)).toBe(true);
  });
});

describe('foundCompany', () => {
  it('splits the founder shares and puts the founders cash in the company', () => {
    const w = mkWorld(1);
    const founders = [person(w, 100_000_000_00), person(w, 100_000_000_00), person(w, 100_00)];
    const c = foundCompany(w, sector(w), founders);
    const [min, max] = w.pack.params.model.founding.seedCapital;

    expect(w.companies[c.id]).toBe(c);
    expect(c).toMatchObject({
      sectorId: sector(w), country: 'IT', currency: 'EUR', stage: 'idea', foundedDay: w.day,
      employees: 3, ceoId: founders[0], listed: false, price: null, revenueM: 0, costsM: 0,
      debt: 0, marketShare: 0, distressMonths: 0, badYears: 0, roundsClosed: 0,
      seekingSaleUntil: null, history: [],
    });
    expect(c.quality).toBeGreaterThanOrEqual(0.02);
    expect(c.quality).toBeLessThanOrEqual(0.98);
    expect(c.sharesOutstanding).toBe(w.pack.params.founderShares);
    for (const id of founders) expect(c.shares[id]).toBeGreaterThanOrEqual(100_000);
    assertCapTableConsistent(w, c.id);

    const paid = founders.map((id, i) => (i < 2 ? 100_000_000_00 : 100_00) - balance(w, id));
    expect(balance(w, c.id)).toBe(paid.reduce((a, b) => a + b, 0));
    // The poor founder gives half of what they have.
    expect(paid[2]).toBe(50_00);
    expect(paid[0]! + paid[1]!).toBeGreaterThan(0);
    expect(paid[0]! + paid[1]!).toBeLessThanOrEqual(max);
    expect(balance(w, c.id)).toBeLessThanOrEqual(max);
    expect(min).toBeGreaterThan(0);

    expect(w.roles).toEqual({
      [founders[0]!]: [{ personId: founders[0], companyId: c.id, kind: 'ceo', area: null, sinceDay: w.day }],
    });
    expect(news(w, 'founded')).toMatchObject([{ companyId: c.id, data: { name: c.name } }]);
    expect(totalCash(w)).toBe(0);
  });

  it('takes nothing from a founder without cash', () => {
    const w = mkWorld(1);
    const founder = person(w);
    transfer(w, founder, WORLD, 500, 'living');
    const c = foundCompany(w, sector(w), [founder]);
    expect([balance(w, founder), balance(w, c.id)]).toEqual([-500, 0]);
    expect(c.shares).toEqual({ [founder]: w.pack.params.founderShares });
  });

  it('gives live companies different names, even when the lists run out', () => {
    const w = mkWorld(1);
    w.pack.names.companyPrefix = ['Alfa'];
    w.pack.names.companySuffix = ['Lab'];
    const names = [1, 2, 3].map(() => foundCompany(w, sector(w), [person(w)]).name);
    expect(names).toEqual(['Alfa Lab', 'Alfa Lab 2', 'Alfa Lab 3']);
  });

  it('refuses bad founders or sector without side effects', () => {
    const w = mkWorld(1);
    const alive = person(w, 1_000_00);
    const dead = mkPerson(w, { deathDay: w.day }).id;
    const four = [alive, person(w), person(w), person(w)];
    const before = JSON.stringify(w);
    for (const founders of [[], [alive, alive], [9999], [dead], four]) {
      expect(() => foundCompany(w, sector(w), founders)).toThrow();
    }
    expect(() => foundCompany(w, 'none', [alive])).toThrow(/none/);
    expect(JSON.stringify(w)).toBe(before);
  });
});

describe('stepFoundingMonth', () => {
  const founded = (sentiment: number, months: number) => {
    const w = mkWorld(3);
    w.macro.sentiment = sentiment;
    for (let i = 0; i < months; i++) stepFoundingMonth(w);
    return w;
  };
  const count = (w: World) => Object.keys(w.companies).length;

  it('founds about the yearly rate of each sector, more when the mood is good', () => {
    const w = founded(0, 60);
    const yearly = w.pack.sectors.reduce((sum, s) => sum + s.foundingRate, 0);
    expect(count(w)).toBeGreaterThan(5 * yearly * 0.9);
    expect(count(w)).toBeLessThan(5 * yearly * 1.1);
    for (const s of w.pack.sectors) {
      const n = Object.values(w.companies).filter((c) => c.sectorId === s.id).length;
      expect(n).toBeGreaterThanOrEqual(Math.floor(s.foundingRate / 12) * 60);
      expect(n).toBeLessThanOrEqual(Math.ceil(s.foundingRate / 12) * 60);
    }
    expect(count(founded(1, 24))).toBeGreaterThan(count(founded(0, 24)) * 1.3);
    expect(count(founded(-1, 24))).toBeLessThan(count(founded(0, 24)) * 0.7);
  });

  it('gives new founders cash, keeps names unique and is deterministic', () => {
    const w = founded(0, 24);
    const companies = Object.values(w.companies);
    expect(new Set(companies.map((c) => c.name)).size).toBe(companies.length);
    const sizes = new Set(companies.map((c) => Object.keys(c.shares).length));
    expect([...sizes].sort()).toEqual([1, 2, 3]);
    for (const c of companies) {
      expect(balance(w, c.id)).toBeGreaterThan(0);
      assertCapTableConsistent(w, c.id);
    }
    for (const p of Object.values(w.persons)) expect(balance(w, p.id)).toBeGreaterThan(0);
    // Some founders already existed: fewer people than founding seats.
    const seats = companies.reduce((sum, c) => sum + Object.keys(c.shares).length, 0);
    expect(Object.keys(w.persons).length).toBeLessThan(seats);
    expect(totalCash(w)).toBe(0);
    // Nothing undefined in it, but for the cash of holdings, of which there are none.
    const { holdingCash, ...all } = w;
    expect(holdingCash).toBeUndefined();
    expect(JSON.parse(JSON.stringify(w))).toStrictEqual(all);
    expect(JSON.stringify(founded(0, 24))).toBe(JSON.stringify(w));
  });

  it('reuses only living people who are not the player, of their family or already a CEO', () => {
    const w = mkWorld(4);
    w.pack.params.model.founding.existingFounderProbability = 1;
    const player = mkPerson(w, { familyId: 99, isPlayer: true }).id;
    transfer(w, WORLD, player, 1_000_000_00, 'seed');
    const parent = mkPerson(w, { familyId: 99 }).id;
    transfer(w, WORLD, parent, 1_000_000_00, 'seed');
    w.playerId = player;
    const dead = mkPerson(w, { deathDay: w.day }).id;
    const boss = person(w, 1_000_000_00);
    mkCompany(w, { ceoId: boss });
    const free = person(w, 1_000_000_00);
    for (let i = 0; i < 3; i++) stepFoundingMonth(w);
    for (const id of [player, parent, dead, boss]) expect(companiesOf(w, id)).toEqual([]);
    expect(companiesOf(w, free).length).toBeGreaterThan(0);
    const ceos = Object.values(w.companies).map((c) => c.ceoId);
    expect(new Set(ceos).size).toBe(ceos.length);
  });
});

/** Twelve months of the given profit. */
const year = (profit: Cents): MonthPoint[] =>
  Array.from({ length: 12 }, () => ({ day: 0, revenue: 0, profit, cash: 0, valuation: 0 }));

describe('maybeProposeDividend', () => {
  const mature = (cash: Cents, overrides: Partial<Company> = {}) =>
    setup([1_000_000], cash, {
      stage: 'mature', costsM: 100_000_00, history: year(50_000_00), ...overrides,
    });

  it('proposes a part of the yearly profit', () => {
    const { w, c } = mature(10_000_000_00);
    expect(maybeProposeDividend(w, c)).toMatchObject({
      kind: 'dividend', proposerId: null, status: 'open', payload: { total: 240_000_00 },
    });
    expect(maybeProposeDividend(w, c)).toBeNull();
  });

  it('keeps in the company the months of costs that the pack says', () => {
    const { w, c } = mature(700_000_00);
    const { model } = w.pack.params;
    expect(model.dividendReserveMonths).toBe(2);
    // Two months of costs leave room for all of it; with six, for what is beyond them.
    expect(maybeProposeDividend(w, c)!.payload.total).toBe(Math.floor(model.dividendPayout * 12 * 50_000_00));
    const old = mature(700_000_00);
    old.w.pack.params.model.dividendReserveMonths = 6;
    expect(maybeProposeDividend(old.w, old.c)!.payload.total).toBe(700_000_00 - 6 * 100_000_00);
  });

  it('proposes nothing without maturity, profit or spare cash', () => {
    for (const s of [
      mature(10_000_000_00, { stage: 'growth' }),
      mature(10_000_000_00, { history: year(0) }),
      mature(2 * 100_000_00),
    ]) {
      expect(maybeProposeDividend(s.w, s.c)).toBeNull();
      expect(s.w.motions).toEqual({});
    }
  });
});

describe('payDividend', () => {
  it('pays each holder by their shares', () => {
    const { w, c, holders } = setup([600_000, 400_000], 500_000_00);
    payDividend(w, c.id, 100_000_00);
    expect(holders.map((id) => balance(w, id))).toEqual([60_000_00, 40_000_00]);
    expect(balance(w, c.id)).toBe(400_000_00);
    expect(news(w, 'dividend')).toMatchObject([
      { companyId: c.id, data: { total: 100_000_00, perShare: 10 } },
    ]);
    expect(totalCash(w)).toBe(0);
  });

  it('leaves the rounding remainder in the company', () => {
    const { w, c, holders } = setup([2, 1], 100);
    payDividend(w, c.id, 100);
    expect([...holders, c.id].map((id) => balance(w, id))).toEqual([66, 33, 1]);
  });

  it('pays nothing below a cent per share, and never more than the company has', () => {
    const tiny = setup([600_000, 400_000], 500_000_00);
    payDividend(tiny.w, tiny.c.id, 999_999);
    expect(balance(tiny.w, tiny.c.id)).toBe(500_000_00);
    expect(tiny.w.news).toEqual([]);
    const short = setup([600_000, 400_000], 30_000_00);
    payDividend(short.w, short.c.id, 100_000_00);
    expect(balance(short.w, short.c.id)).toBe(0);
  });
});

describe('endCompany', () => {
  it('pays the cash left to the holders, the remainder to the world', () => {
    const { w, c, holders } = setup([2, 1], 100);
    c.ceoId = holders[0]!;
    addRole(w, { personId: c.ceoId, companyId: c.id, kind: 'ceo', area: null, sinceDay: 0 });
    const world = balance(w, WORLD);
    endCompany(w, c.id, 'liquidated');
    expect(holders.map((id) => balance(w, id))).toEqual([66, 33]);
    expect(balance(w, WORLD)).toBe(world + 1);
    expect(c.id in w.cash).toBe(false);
    expect(c.id in w.companies).toBe(false);
    expect(holders.flatMap((id) => companiesOf(w, id))).toEqual([]);
    expect(w.roles).toEqual({});
    expect(w.tombstones[c.id]).toStrictEqual({
      id: c.id, name: c.name, sectorId: c.sectorId, foundedDay: c.foundedDay, endedDay: w.day,
      fate: 'liquidated',
    });
    expect(news(w, 'liquidated')).toMatchObject([{ companyId: c.id, data: { name: c.name } }]);
    expect(totalCash(w)).toBe(0);
  });

  it('records the acquirer', () => {
    const { w, c } = setup();
    endCompany(w, c.id, 'acquired', 77);
    expect(w.tombstones[c.id]).toMatchObject({ fate: 'acquired', acquirerId: 77 });
    expect(news(w, 'acquired')).toHaveLength(1);
  });

  it('gives back the money committed and closes what is pending', () => {
    const { w, c, holders } = setup([600_000, 400_000], 1_000_00);
    const investor = person(w, 1_000_000_00);
    w.playerId = holders[1]!;
    const round = openRound(w, c.id, 100_000_00);
    expect(commit(w, round.id, investor, 50_000_00)).toBe('ok');
    const motion = openMotion(w, c.id, 'ipo', null);
    const passed = openMotion(w, c.id, 'seekSale', null);
    castVote(w, passed.id, holders[0]!, 'yes');
    castVote(w, passed.id, holders[1]!, 'yes');
    endCompany(w, c.id, 'liquidated');
    expect([round.status, motion.status, passed.status]).toEqual(['void', 'void', 'void']);
    expect([balance(w, investor), balance(w, ESCROW)]).toEqual([1_000_000_00, 0]);
    expect(news(w, 'liquidated')[0]!.concernsPlayer).toBe(true);
    expect(totalCash(w)).toBe(0);
  });

  it('refuses an unknown company', () => {
    const w = mkWorld(1);
    expect(() => endCompany(w, 9999, 'bankrupt')).toThrow(/9999/);
  });
});

describe('stepDistressMonth', () => {
  it('ends the company after three months of negative cash', () => {
    const { w, c, holders } = setup([600_000, 400_000], -5_000_00);
    const motion = openMotion(w, c.id, 'seekSale', null);
    stepDistressMonth(w, c);
    stepDistressMonth(w, c);
    expect([c.distressMonths, c.id in w.companies]).toEqual([2, true]);
    stepDistressMonth(w, c);
    expect(c.id in w.companies).toBe(false);
    expect(motion.status).toBe('void');
    expect(holders.flatMap((id) => companiesOf(w, id))).toEqual([]);
    expect(holders.map((id) => balance(w, id))).toEqual([0, 0]);
    expect(Object.values(w.rounds).filter((r) => r.status === 'open')).toEqual([]);
    expect(w.tombstones[c.id]).toMatchObject({ fate: 'bankrupt' });
    expect(news(w, 'bankrupt')).toHaveLength(1);
    expect(c.id in w.cash).toBe(false);
    expect(totalCash(w)).toBe(0);
  });

  it('starts again from zero once cash is back', () => {
    const { w, c } = setup([1], -100);
    stepDistressMonth(w, c);
    stepDistressMonth(w, c);
    give(w, c.id, 100);
    stepDistressMonth(w, c);
    expect(c.distressMonths).toBe(0);
  });

  it('waits while a round or a capital increase is pending', () => {
    const { w, c, holders } = setup([1_000_000], -100);
    const motion = openMotion(w, c.id, 'capitalIncrease', null);
    for (let i = 0; i < 4; i++) stepDistressMonth(w, c);
    castVote(w, motion.id, holders[0]!, 'yes');
    stepDistressMonth(w, c);
    expect(stepMotionsDay(w, () => null)).toEqual([motion]);
    const round = openRound(w, c.id, 100_000_00);
    stepDistressMonth(w, c);
    expect([c.distressMonths, c.id in w.companies]).toEqual([6, true]);
    round.status = 'failed';
    stepDistressMonth(w, c);
    expect(c.id in w.companies).toBe(false);
  });
});
