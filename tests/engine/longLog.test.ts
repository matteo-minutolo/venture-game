/** What stays, after many years, of ended companies and of the player's own log. */
import { describe, expect, it } from 'vitest';
import { addMonths, dayFromIso, isoFromDay } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { checkInvariants } from '../../src/engine/invariants';
import { transfer } from '../../src/engine/ledger';
import { endCompany, payDividend } from '../../src/engine/lifecycle';
import { pruneTombstones } from '../../src/engine/memory';
import { addNews, foldPlayerNews } from '../../src/engine/news';
import { createPerson } from '../../src/engine/people';
import { stepPlayerMonth } from '../../src/engine/player';
import { onPlayerPurchase } from '../../src/engine/playerBooks';
import { deserialize, serialize } from '../../src/engine/save';
import { WORLD } from '../../src/engine/types';
import type { Company, NewsKind, World } from '../../src/engine/types';
import { companyView, newsView, overviewView, portfolioView } from '../../src/engine/views';
import { mkCompany, mkWorld, withPlayer, withOneAbility } from './helpers';

/** A company led by somebody, in which the player buys a tenth on that day. */
function held(w: World, overrides: Partial<Company> = {}): Company {
  const c = mkCompany(w, { ceoId: createPerson(w).id, ...overrides });
  issueShares(w, c.id, createPerson(w).id, 900);
  issueShares(w, c.id, w.playerId!, 100);
  onPlayerPurchase(w, w.playerId!, c.id, 1_000_00);
  addNews(w, { kind: 'playerTrade', companyId: c.id, personId: null, data: { side: 'buy', shares: 100, pricePerShare: 10_00 } }, true);
  return c;
}

const mine = (w: World) => w.news.filter((n) => n.concernsPlayer);

describe('the log of the player', () => {
  /** Forty years of a dividend every quarter, folding every 1 January as the world does. */
  function fortyYears(fold: boolean) {
    const w = withPlayer('medium');
    const c = held(w);
    addNews(w, { kind: 'seatChanged', companyId: c.id, personId: null, data: { change: 'gained', seats: 1 } }, true);
    for (let month = 1; month <= 480; month++) {
      w.day = addMonths(w.day, 1);
      if (month % 3 === 0) {
        transfer(w, WORLD, c.id, 5_000_00, 'revenue');
        payDividend(w, c.id, 5_000_00);
        addNews(w, { kind: 'motionResolved', companyId: c.id, personId: null, data: { motionId: 1, motion: 'dividend', outcome: 'passed' } }, true);
      }
      if (fold && month % 12 === 0) foldPlayerNews(w);
    }
    return { w, c };
  }

  it('keeps ten years whole and, before, a line a year for each company and what marked a life', () => {
    const { w, c } = fortyYears(true);
    const from = addMonths(w.day, -120);
    const old = mine(w).filter((n) => n.day < from);
    expect(old.map((n) => n.kind)).toEqual(['playerTrade', 'seatChanged', ...Array.from({ length: 30 }, () => 'playerYear')]);
    // Four dividends of 5 euros a share for 100 shares, less the tax; the first year has three; the first purchase is told whole.
    const rate = w.pack.params.taxRate;
    const year = (dividends: number) => ({ net: dividends * 500_00 * (1 - rate), tax: dividends * 500_00 * rate });
    expect(old[2]).toMatchObject({ companyId: c.id, data: { year: 2027, ...year(3) } });
    expect(old[2]!.data).not.toHaveProperty('bought');
    expect(isoFromDay(old[2]!.day)).toBe('2027-12-31');
    expect(old.at(-1)!.data).toEqual({ year: 2056, ...year(4) });
    expect(new Set(w.news.map((n) => n.id)).size).toBe(w.news.length);
    expect(w.news.every((n, i) => i === 0 || n.day >= w.news[i - 1]!.day)).toBe(true);
    // The ten years since are as they were.
    const whole = fortyYears(false);
    const since = (world: World) => world.news.filter((n) => n.day >= from).map(({ day, kind, data }) => ({ day, kind, data }));
    expect(since(w)).toEqual(since(whole.w));
    expect(checkInvariants(w)).toEqual([]);
    // The player reads them with the rest, and is led to the company.
    const { rows } = newsView(w, w.playerId!, 0, 1000, true);
    expect(rows.at(-3)).toMatchObject({ kind: 'playerYear', companyId: c.id, companyName: c.name, data: { year: 2027 } });
  });

  it('counts everything once: what stays whole is in no sum, and a sale forced on the player is told in the line', () => {
    const w = withPlayer('medium');
    const c = held(w);
    const log = (kind: NewsKind, data: Record<string, number | string>) => addNews(w, { kind, companyId: c.id, personId: null, data }, true);
    log('playerTrade', { side: 'buy', shares: 50, pricePerShare: 20_00 });
    log('playerTrade', { side: 'sell', shares: 10, pricePerShare: 30_00 });
    log('playerForcedSale', { shares: 20, amount: 70_00, covers: 'hole' });
    w.day = addMonths(w.day, 12 * 12);
    foldPlayerNews(w);
    expect(mine(w).map((n) => [n.kind, n.data])).toEqual([
      ['playerTrade', { side: 'buy', shares: 100, pricePerShare: 10_00 }],
      ['playerYear', { year: 2027, bought: 1_000_00, sold: 300_00, forced: 70_00 }],
    ]);
  });

  it('folded once or every year, in a game that had never been, comes to the same', () => {
    const [often, once] = [fortyYears(true).w, fortyYears(false).w];
    foldPlayerNews(once);
    const told = (w: World) => mine(w).map(({ day, kind, companyId, data }) => ({ day, kind, companyId, data }));
    expect(told(once)).toEqual(told(often));
    const before = JSON.stringify(once);
    foldPlayerNews(once);
    expect(JSON.stringify(once)).toBe(before);
  });

  it('does not change what a holding of forty years has paid, before or after folding, or opened from an old save', () => {
    const [folded, whole] = [fortyYears(true), fortyYears(false)];
    const paid = 160 * 500_00 * (1 - whole.w.pack.params.taxRate);
    expect(portfolioView(folded.w, folded.w.playerId!)[0]).toMatchObject({ dividends: paid });
    expect(portfolioView(whole.w, whole.w.playerId!)[0]).toMatchObject({ dividends: paid });
    // As the version before saved it: only the log says it.
    const raw = withOneAbility(JSON.parse(serialize(whole.w)));
    raw.version = 6;
    for (const field of ['past', 'careers', 'scale']) delete raw[field];
    for (const field of ['met', 'everHeld', 'received', 'longWorth']) delete raw.player[field];
    const opened = deserialize(JSON.stringify(raw));
    expect(portfolioView(opened, opened.playerId!)[0]).toMatchObject({ dividends: paid });
    expect(opened.player!.everHeld).toEqual({ [whole.c.id]: dayFromIso('2027-01-01') });
    expect(mine(opened).length).toBeLessThan(mine(whole.w).length / 2);
  });
});

describe('ended companies', () => {
  it('are remembered for ten years, and then only if they were large, the player’s, or are still named', () => {
    const w = withPlayer('medium');
    const plain = (overrides: Partial<Company> = {}) => {
      const c = mkCompany(w, { ceoId: createPerson(w).id, ...overrides });
      issueShares(w, c.id, createPerson(w).id, 900);
      return c;
    };
    const [small, bought, buyer, inStory, living] = [plain(), plain(), plain(), plain(), plain()];
    const large = plain({ stage: 'mature' });
    const theirs = held(w);
    // Sold long before the end: it was the player's all the same.
    w.companies[theirs.id]!.shares = { [Number(Object.keys(theirs.shares)[0])]: 1000 };
    w.companies[theirs.id]!.sharesOutstanding = 1000;
    delete w.holdings[w.playerId!];
    delete w.heldSince[`${w.playerId}:${theirs.id}`];
    delete w.player!.costBasis[theirs.id];
    delete w.player!.costDay[theirs.id];

    endCompany(w, bought.id, 'acquired', buyer.id);
    endCompany(w, inStory.id, 'acquired', living.id);
    for (const c of [small, buyer, large, theirs]) endCompany(w, c.id, 'bankrupt');
    w.day += 3_000;
    pruneTombstones(w);
    expect(Object.keys(w.tombstones)).toHaveLength(6);

    w.day += 1_000;
    w.news = [];
    w.playerNewsCount = 0;
    pruneTombstones(w);
    // The one it bought is gone with its buyer: only their story named them.
    expect(Object.keys(w.tombstones).map(Number)).toEqual([inStory.id, large.id, theirs.id]);
    for (const id of [inStory.id, large.id, theirs.id]) expect(companyView(w, w.playerId!, id).status).toBe('ended');

    // Whoever is told to have bought one that stays must have a name too.
    w.tombstones[large.id]!.acquirerId = 99_999;
    w.tombstones[99_999] = { ...w.tombstones[large.id]!, id: 99_999, name: 'Compratrice', major: undefined as never, acquirerId: undefined as never };
    delete w.tombstones[99_999]!.major;
    delete w.tombstones[99_999]!.acquirerId;
    pruneTombstones(w);
    expect(companyView(w, w.playerId!, large.id).acquirer).toMatchObject({ name: 'Compratrice' });
  });
});

describe('the wealth of a dynasty', () => {
  it('is a point a month for fifty years, and then one a year from the very beginning', () => {
    const w = withPlayer('modest', { world: mkWorld(1) });
    const months = (n: number) => {
      for (let i = 0; i < n; i++) {
        w.day = addMonths(w.day, 1);
        stepPlayerMonth(w);
      }
    };
    months(600);
    const monthly = overviewView(w, w.playerId!).netWorthSeries;
    expect(monthly).toHaveLength(600);
    months(605);
    const yearly = overviewView(w, w.playerId!).netWorthSeries;
    expect(yearly).toHaveLength(101);
    expect(yearly[0]!.dateIso).toBe('2028-01-01');
    expect(yearly.at(-1)!.dateIso).toBe(isoFromDay(w.day));
    expect(w.player!.netWorthHistory).toHaveLength(600);
    expect(checkInvariants(w)).toEqual([]);
  });
});
