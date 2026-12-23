/** Investors who come to the player for shares of a private company. */
import { describe, expect, it } from 'vitest';
import { stepBidsDay, stepBidsMonth } from '../../src/engine/bids';
import { issueShares, transferShares } from '../../src/engine/captable';
import { openMotion, refreshAttention } from '../../src/engine/governance';
import { checkInvariants } from '../../src/engine/invariants';
import { aiEstimateValue } from '../../src/engine/investors';
import { balance, transfer } from '../../src/engine/ledger';
import { endCompany } from '../../src/engine/lifecycle';
import { executeIpo } from '../../src/engine/listed';
import { applyCommand, cancelPendingOn } from '../../src/engine/player';
import { deserialize, SAVE_VERSION, serialize } from '../../src/engine/save';
import { advanceDay } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Bid, Company, World } from '../../src/engine/types';
import { dealsView, headerView } from '../../src/engine/views';
import { alertsOf } from '../../src/worker/alerts';
import { ignoreReputation, mkCompany, mkFund, mkInvestor, mkPerson, withPlayer } from './helpers';

const TOTAL = 1_000_000;
const OK = { ok: true };
const refused = (error: string) => ({ ok: false, error });
const newsOf = (w: World, kind: string) => w.news.filter((n) => n.kind === kind);
const bidsOf = (w: World): Bid[] => Object.values(w.player!.bids);

/**
 * The player holds a fifth of a private company worth about € 100 a share, and a
 * fund with plenty of cash looks for such companies. A bid is certain every month.
 */
function setup(over: Partial<Company> = {}) {
  const w = withPlayer('large');
  ignoreReputation(w);
  w.pack.params.lifestyles = [0, 0, 0];
  w.pack.params.model.bids = { perYear: 12, perStar: 0, price: [0.8, 0.95], days: 14 };
  const player = w.playerId!;
  const boss = mkPerson(w).id;
  const c = mkCompany(w, { ceoId: boss, foundedDay: w.day - 3000, ...over });
  issueShares(w, c.id, boss, TOTAL * 0.8);
  issueShares(w, c.id, player, TOTAL * 0.2);
  w.player!.costBasis[c.id] = 100_00 * TOTAL * 0.2;
  transfer(w, WORLD, c.id, 100_00 * TOTAL, 'seed');
  const fund = mkFund(w).id;
  mkInvestor(w, fund, { ticketMin: 100_000_00, ticketMax: 2_000_000_00 });
  transfer(w, WORLD, fund, 50_000_000_00, 'seed');
  return { w, player, boss, c, fund };
}

/** The same, with the bid of the first month already there. */
function withBid(over: Partial<Company> = {}) {
  const s = setup(over);
  stepBidsMonth(s.w);
  const [bid] = bidsOf(s.w);
  if (bid === undefined) throw new Error('no bid');
  return { ...s, bid };
}

function runDays(w: World, n: number): void {
  for (let i = 0; i < n; i++) {
    w.day += 1;
    stepBidsDay(w);
  }
}

describe('a bid for shares of the player', () => {
  it('comes from an investor who looks for such companies, below what they think the shares go for', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const { w, c, fund, player } = setup();
      w.rng = { a: seed, b: 2, c: 3, d: 4 };
      stepBidsMonth(w);
      const bids = bidsOf(w);
      expect(bids).toHaveLength(1);
      const bid = bids[0]!;
      expect(bid).toMatchObject({ companyId: c.id, buyerId: fund, openedDay: w.day, expiresDay: w.day + 14 });
      const going = aiEstimateValue(w, fund, c.id) / TOTAL;
      expect(bid.pricePerShare).toBeGreaterThanOrEqual(Math.floor(0.8 * going));
      expect(bid.pricePerShare).toBeLessThanOrEqual(0.95 * going);
      // Within the buyer's tickets, and never for more than the player has.
      expect(bid.shares).toBeGreaterThanOrEqual(1);
      expect(bid.shares).toBeLessThanOrEqual(c.shares[player]!);
      expect(bid.shares * bid.pricePerShare).toBeLessThanOrEqual(2_000_000_00);
      expect(newsOf(w, 'bidReceived')).toMatchObject([{
        companyId: c.id, concernsPlayer: true,
        data: { bidId: bid.id, buyerId: fund, shares: bid.shares, pricePerShare: bid.pricePerShare },
      }]);
      refreshAttention(w);
      expect(checkInvariants(w)).toEqual([]);
    }
  });

  it('is for no more than the buyer can pay', () => {
    const { w, fund } = setup();
    transfer(w, fund, WORLD, balance(w, fund) - 150_000_00, 'seed');
    stepBidsMonth(w);
    const [bid] = bidsOf(w);
    expect(bid!.shares * bid!.pricePerShare).toBeLessThanOrEqual(150_000_00);
    expect(bid!.shares * bid!.pricePerShare).toBeGreaterThan(90_000_00);
  });

  it('does not come while another for the same company stands, nor from who cannot afford a ticket', () => {
    const { w, fund, bid } = withBid();
    stepBidsMonth(w);
    expect(bidsOf(w)).toEqual([bid]);
    applyCommand(w, { c: 'refuseBid', bidId: bid.id });
    transfer(w, fund, WORLD, balance(w, fund) - 99_999_99, 'seed');
    stepBidsMonth(w);
    expect(bidsOf(w)).toEqual([]);
  });

  it('never comes for listed shares, in a world without a player, or after the game is over', () => {
    const listed = setup({ listed: true, price: 100_00 });
    const none = setup();
    none.w.playerId = null;
    none.w.player = null;
    const over = setup();
    over.w.player!.gameOver = true;
    const empty = setup();
    transferShares(empty.w, empty.c.id, empty.player, empty.boss, TOTAL * 0.2);
    delete empty.w.player!.costBasis[empty.c.id];
    for (const { w } of [listed, none, over, empty]) {
      const before = JSON.stringify(w);
      stepBidsMonth(w);
      // Not even a draw.
      expect(JSON.stringify(w)).toBe(before);
    }
  });

  it('comes about as often as the data pack says, more often to companies that look good', () => {
    const count = (quality: number) => {
      const { w, c, boss } = setup({ quality });
      w.persons[boss]!.skill = quality;
      w.pack.params.model.bids = { perYear: 0.6, perStar: 0.4, price: [0.8, 0.95], days: 14 };
      let bids = 0;
      for (let month = 0; month < 12 * 400; month++) {
        stepBidsMonth(w);
        for (const bid of bidsOf(w)) {
          expect(bid.companyId).toBe(c.id);
          bids += 1;
          delete w.player!.bids[bid.id];
        }
      }
      return bids / 400;
    };
    const [poor, average, good] = [0.05, 0.5, 0.95].map(count) as [number, number, number];
    expect(average).toBeGreaterThan(0.4);
    expect(average).toBeLessThan(0.8);
    expect(poor).toBeLessThan(0.75 * average);
    expect(good).toBeGreaterThan(1.25 * average);
  });

  it('awaits the player, who is told of it', () => {
    const { w, bid, player, c } = withBid();
    refreshAttention(w);
    expect(w.attention.bidIds).toEqual([bid.id]);
    expect(headerView(w, player)).toMatchObject({ pendingBidIds: [bid.id], pendingDecisions: 0 });
    expect(headerView(w, WORLD).pendingBidIds).toEqual([]);
    expect(alertsOf(w)).toEqual({
      stops: true, notices: [{ kind: 'bid', bids: [{ bidId: bid.id, companyId: c.id, companyName: c.name }] }],
    });
    // However small the stake, since it does not last long; but not the day after.
    w.settings.pauseThreshold = 0.5;
    expect(alertsOf(w).stops).toBe(true);
    w.settings.autoPauseOnDecision = false;
    expect(alertsOf(w).stops).toBe(false);
    w.settings.autoPauseOnDecision = true;
    w.day += 1;
    expect(alertsOf(w)).toEqual({ stops: false, notices: [] });
    expect(checkInvariants(w)).toEqual([]);
    delete w.player!.bids[bid.id];
    expect(checkInvariants(w).join()).toMatch(/attention: bid/);
  });

  it('is shown with what the player needs to answer', () => {
    const { w, bid, player, c, fund } = withBid();
    applyCommand(w, { c: 'listForSale', companyId: c.id, shares: TOTAL * 0.2 - 10, pricePerShare: 500_00 });
    w.day += 3;
    const [view, ...others] = dealsView(w, player).bids;
    expect(others).toEqual([]);
    expect(view).toMatchObject({
      id: bid.id, companyId: c.id, companyName: c.name, buyerId: fund, buyerName: w.funds[fund]!.name,
      shares: bid.shares, pricePerShare: bid.pricePerShare, free: 10, daysLeft: 11,
      held: TOTAL * 0.2, cost: 100_00 * TOTAL * 0.2, lossCarry: 0,
    });
    const { low, high } = view!.estimate;
    expect(view!.verdict).toBe(bid.pricePerShare < low ? 'below' : bid.pricePerShare > high ? 'above' : 'within');
    expect(dealsView({ ...w, player: { ...w.player!, bids: { 1: { ...bid, pricePerShare: 1 } } } }, player).bids[0])
      .toMatchObject({ verdict: 'below' });
    // The player's own guess of a share, the same they see on the company's page.
    expect(view!.estimate.low).toBeLessThan(100_00);
    expect(view!.estimate.high).toBeGreaterThan(100_00);
    expect(view!.estimate.exact).toBe(false);
    expect(dealsView(w, WORLD).bids).toEqual([]);
  });
});

describe('accepting a bid', () => {
  it('sells the shares at its price, all of them or fewer, and pays the tax', () => {
    for (const part of [1, 0.25]) {
      const { w, player, c, fund, bid } = withBid();
      w.player!.costBasis[c.id] = 0;
      const shares = Math.ceil(bid.shares * part);
      const amount = shares * bid.pricePerShare;
      const [cash, fundCash] = [balance(w, player), balance(w, fund)];
      expect(applyCommand(w, { c: 'acceptBid', bidId: bid.id, shares })).toEqual(OK);
      expect(c.shares[player]).toBe(TOTAL * 0.2 - shares);
      expect(c.shares[fund]).toBe(shares);
      expect(balance(w, fund)).toBe(fundCash - amount);
      expect(balance(w, player)).toBe(cash + amount - Math.round(0.26 * amount));
      expect(bidsOf(w)).toEqual([]);
      expect(w.attention.bidIds).toEqual([]);
      expect(newsOf(w, 'playerTrade')).toMatchObject([
        { companyId: c.id, data: { side: 'sell', shares, pricePerShare: bid.pricePerShare } },
      ]);
      expect(checkInvariants(w)).toEqual([]);
    }
  });

  it('is refused for more than was asked, for shares up for sale, or when the buyer has spent the money', () => {
    const { w, player, c, fund, bid } = withBid();
    const accept = (shares: number, bidId = bid.id) => applyCommand(w, { c: 'acceptBid', bidId, shares });
    const before = JSON.stringify(w);
    expect(accept(bid.shares + 1)).toEqual(refused('invalidAmount'));
    expect(accept(0)).toEqual(refused('invalidAmount'));
    expect(accept(1.5)).toEqual(refused('invalidAmount'));
    expect(accept(1, 999_999)).toEqual(refused('notFound'));
    expect(applyCommand(w, { c: 'refuseBid', bidId: 999_999 })).toEqual(refused('notFound'));
    expect(JSON.stringify(w)).toBe(before);

    const free = 5;
    applyCommand(w, { c: 'listForSale', companyId: c.id, shares: c.shares[player]! - free, pricePerShare: 1 });
    expect(accept(free + 1)).toEqual(refused('insufficientShares'));
    transfer(w, fund, WORLD, balance(w, fund) - free * bid.pricePerShare + 1, 'seed');
    expect(accept(free)).toEqual(refused('buyerShort'));
    transfer(w, WORLD, fund, 1, 'seed');
    expect(accept(free)).toEqual(OK);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('is refused while the shareholders decide on a sale or a listing', () => {
    const { w, c, fund, bid } = withBid();
    openMotion(w, c.id, 'acquisition', null, { acquirerId: fund, pricePerShare: 200_00 });
    expect(applyCommand(w, { c: 'acceptBid', bidId: bid.id, shares: 1 })).toEqual(refused('notAllowed'));
  });
});

describe('who bids', () => {
  it('is never somebody who already has shares, and so sees more than the player should learn', () => {
    const { w, c, player, fund } = setup();
    transferShares(w, c.id, player, fund, 1);
    for (let month = 0; month < 6; month++) stepBidsMonth(w);
    expect(bidsOf(w)).toEqual([]);
  });
});

describe('a bid ends', () => {
  it('when the player says no, without a trace', () => {
    const { w, bid } = withBid();
    const news = w.news.length;
    expect(applyCommand(w, { c: 'refuseBid', bidId: bid.id })).toEqual(OK);
    expect(bidsOf(w)).toEqual([]);
    expect(w.news).toHaveLength(news);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('after 14 days, and the player is told', () => {
    const { w, bid, c } = withBid();
    runDays(w, 13);
    expect(bidsOf(w)).toEqual([bid]);
    runDays(w, 1);
    expect(bidsOf(w)).toEqual([]);
    expect(newsOf(w, 'pendingCancelled')).toMatchObject([
      { companyId: c.id, concernsPlayer: true, data: { what: 'bid', reason: 'expired', shares: bid.shares } },
    ]);
  });

  it('when the buyer can no longer pay for a single share, or the player has none left', () => {
    const poor = withBid();
    transfer(poor.w, poor.fund, WORLD, balance(poor.w, poor.fund) - poor.bid.pricePerShare + 1, 'seed');
    const sold = withBid();
    transferShares(sold.w, sold.c.id, sold.player, sold.boss, TOTAL * 0.2);
    delete sold.w.player!.costBasis[sold.c.id];
    for (const { w, bid } of [poor, sold]) {
      runDays(w, 1);
      expect(bidsOf(w)).toEqual([]);
      expect(newsOf(w, 'pendingCancelled')).toMatchObject([
        { data: { what: 'bid', reason: 'withdrawn', shares: bid.shares } },
      ]);
      expect(checkInvariants(w)).toEqual([]);
    }
  });

  it('when the shareholders are asked to sell or list the company, and none comes meanwhile', () => {
    for (const kind of ['acquisition', 'ipo'] as const) {
      const { w, c, fund, bid } = withBid();
      openMotion(w, c.id, kind, null, kind === 'ipo' ? {} : { acquirerId: fund, pricePerShare: 200_00 });
      cancelPendingOn(w, c.id);
      expect(bidsOf(w)).toEqual([]);
      expect(newsOf(w, 'pendingCancelled')).toMatchObject([
        { companyId: c.id, data: { what: 'bid', reason: 'company', shares: bid.shares } },
      ]);
      const before = JSON.stringify(w);
      stepBidsMonth(w);
      expect(JSON.stringify(w)).toBe(before);
    }
    // Even if nobody had called it off.
    const { w, c, fund } = withBid();
    openMotion(w, c.id, 'acquisition', null, { acquirerId: fund, pricePerShare: 200_00 });
    runDays(w, 1);
    expect(bidsOf(w)).toEqual([]);
  });

  it('when the company ends or is listed, or the game is over', () => {
    const ended = withBid();
    endCompany(ended.w, ended.c.id, 'bankrupt');
    const listed = withBid({ stage: 'mature' });
    executeIpo(listed.w, listed.c.id);
    for (const { w } of [ended, listed]) {
      expect(bidsOf(w)).toEqual([]);
      expect(newsOf(w, 'pendingCancelled')).toMatchObject([{ data: { what: 'bid', reason: 'company' } }]);
      expect(checkInvariants(w)).toEqual([]);
    }
  });
});

describe('bids in a whole world', () => {
  it('reach a player who holds private shares, and the world stays sound', () => {
    const { w: world, player, c } = setup();
    world.pack.params.model.bids.perYear = 6;
    let seen = 0;
    let sold = 0;
    for (let day = 0; day < 400; day++) {
      advanceDay(world);
      for (const id of world.attention.bidIds) {
        seen += 1;
        const { shares } = world.player!.bids[id]!;
        if (seen % 2 === 0) sold += Number(applyCommand(world, { c: 'acceptBid', bidId: id, shares }).ok);
      }
      expect(checkInvariants(world)).toEqual([]);
    }
    expect(sold).toBeGreaterThan(0);
    expect(world.companies[c.id]?.shares[player] ?? 0).toBeLessThan(TOTAL * 0.2);
    const copy = deserialize(serialize(world));
    expect(copy.player!.bids).toEqual(world.player!.bids);
  });
});

describe('a save from before bids', () => {
  // Suspended until old saves open again: the migration is plan Task 2 of delivery 2A.
  it.skip('opens with none, with or without a player', () => {
    for (const hasPlayer of [true, false]) {
      const { w } = setup();
      if (!hasPlayer) {
        w.player = null;
        w.playerId = null;
        w.companies = {};
        w.companyIds = [];
        w.holdings = {};
        w.heldSince = {};
        w.cash = {};
        w.persons = {};
        w.families = {};
        w.funds = {};
        w.investorProfiles = {};
      }
      const raw = JSON.parse(serialize(w));
      raw.version = 3;
      delete raw.attention.bidIds;
      delete raw.pack.params.model.bids;
      if (hasPlayer) delete raw.player.bids;
      const loaded = deserialize(JSON.stringify(raw));
      expect(loaded.version).toBe(SAVE_VERSION);
      expect(loaded.attention.bidIds).toEqual([]);
      expect(loaded.player?.bids).toEqual(hasPlayer ? {} : undefined);
      expect(loaded.pack.params.model.bids).toEqual({ perYear: 0.6, perStar: 0.4, price: [0.8, 0.95], days: 14 });
    }
  });
});
