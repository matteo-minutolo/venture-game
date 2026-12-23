/** When the player's money was spent, for the yearly return of a sale: kept with what the shares cost. */
import { describe, expect, it } from 'vitest';
import { stepBidsMonth } from '../../src/engine/bids';
import { issueShares } from '../../src/engine/captable';
import { isoFromDay } from '../../src/engine/calendar';
import { checkInvariants } from '../../src/engine/invariants';
import { transfer } from '../../src/engine/ledger';
import { applyCommand } from '../../src/engine/player';
import { onPlayerPurchase } from '../../src/engine/playerBooks';
import { PUBLIC, WORLD } from '../../src/engine/types';
import { payDividend } from '../../src/engine/lifecycle';
import { companyView, dealsView, portfolioView } from '../../src/engine/views';
import { ignoreReputation, mkCompany, mkFund, mkInvestor, mkPerson, withPlayer } from './helpers';

/** The player in a world with a listed company at € 10 a share, of which they hold nothing yet. */
function withListed() {
  const w = withPlayer('large');
  const player = w.playerId!;
  const boss = mkPerson(w).id;
  const c = mkCompany(w, { ceoId: boss, listed: true, price: 10_00 });
  issueShares(w, c.id, PUBLIC, 500_000);
  issueShares(w, c.id, boss, 500_000);
  return { w, player, c };
}

const buy = (w: ReturnType<typeof withListed>['w'], companyId: number, shares: number) =>
  expect(applyCommand(w, { c: 'tradeListed', companyId, side: 'buy', shares })).toEqual({ ok: true });

describe('the day the player paid for their shares', () => {
  it('is the day of the first purchase', () => {
    const { w, c } = withListed();
    buy(w, c.id, 1_000);
    expect(w.player!.costDay).toEqual({ [c.id]: w.day });
  });

  it('moves towards a later purchase by the part of the money spent then', () => {
    const { w, c } = withListed();
    const first = w.day;
    buy(w, c.id, 1_000);
    w.day += 400;
    w.tradedToday = {};
    // Three times as much money, 400 days later: three quarters of the way.
    buy(w, c.id, 3_000);
    expect(w.player!.costDay[c.id]).toBe(first + 300);
    expect(w.player!.costBasis[c.id]).toBe(40_000_00);
  });

  it('stays where it is when some shares are sold, and goes with the last of them', () => {
    const { w, c } = withListed();
    const first = w.day;
    buy(w, c.id, 1_000);
    w.day += 100;
    w.tradedToday = {};
    applyCommand(w, { c: 'tradeListed', companyId: c.id, side: 'sell', shares: 400 });
    expect(w.player!.costDay[c.id]).toBe(first);
    w.tradedToday = {};
    applyCommand(w, { c: 'tradeListed', companyId: c.id, side: 'sell', shares: 600 });
    expect(w.player!.costDay).toEqual({});
    expect(checkInvariants(w).filter((problem) => problem.startsWith('player'))).toEqual([]);
  });

  it('is never made up for shares whose day is not known, even if more are bought', () => {
    const { w, player, c } = withListed();
    // As in a game begun before the day was kept.
    issueShares(w, c.id, player, 1_000);
    w.player!.costBasis[c.id] = 9_000_00;
    w.day += 50;
    buy(w, c.id, 1_000);
    expect(w.player!.costDay).toEqual({});
    onPlayerPurchase(w, player, c.id, 5_00);
    expect(w.player!.costDay).toEqual({});
  });
});

describe('what the player is told to judge a sale', () => {
  it('says on the page of the company since when they hold it and how long ago, on average, they paid', () => {
    const { w, player, c } = withListed();
    const first = w.day;
    buy(w, c.id, 1_000);
    w.day += 400;
    w.tradedToday = {};
    buy(w, c.id, 3_000);
    w.day += 65;
    expect(companyView(w, player, c.id).position).toMatchObject({
      shares: 4_000, cost: 40_000_00, heldSinceIso: isoFromDay(first), heldDays: 465, costDays: 165,
    });
  });

  it('says nothing of days for whoever holds no shares, and no average for shares of an older game', () => {
    const { w, player, c } = withListed();
    expect(companyView(w, player, c.id).position).toMatchObject({ heldSinceIso: null, heldDays: null, costDays: null });
    issueShares(w, c.id, player, 10);
    w.player!.costBasis[c.id] = 100_00;
    w.day += 30;
    expect(companyView(w, player, c.id).position).toMatchObject({
      heldSinceIso: isoFromDay(w.day - 30), heldDays: 30, costDays: null,
    });
  });

  it('says what the shares have paid in dividends since they are held, after tax, apart from any gain', () => {
    const { w, player, c } = withListed();
    transfer(w, WORLD, c.id, 10_000_000_00, 'seed');
    // Paid before the player held any: none of theirs.
    payDividend(w, c.id, 1_000_000_00);
    buy(w, c.id, 1_000);
    expect(companyView(w, player, c.id).position!.dividends).toBe(0);
    w.day += 200;
    payDividend(w, c.id, 2_000_000_00);
    w.day += 200;
    payDividend(w, c.id, 1_000_000_00);
    // € 2 and then € 1 a share on 1,000 shares, less 26%.
    expect(companyView(w, player, c.id).position!.dividends).toBe(2_220_00);
    expect(portfolioView(w, player)[0]).toMatchObject({ dividends: 2_220_00, cost: 10_000_00 });
    // A holding that starts again starts from nothing.
    w.tradedToday = {};
    applyCommand(w, { c: 'tradeListed', companyId: c.id, side: 'sell', shares: 1_000 });
    w.day += 1;
    w.tradedToday = {};
    buy(w, c.id, 10);
    expect(companyView(w, player, c.id).position!.dividends).toBe(0);
  });

  it('says the same of a bid received, with all the shares of the company', () => {
    const w = withPlayer('large');
    ignoreReputation(w);
    w.pack.params.model.bids = { perYear: 12, perStar: 0, price: [0.8, 0.95], days: 14 };
    const player = w.playerId!;
    const boss = mkPerson(w).id;
    const c = mkCompany(w, { ceoId: boss, foundedDay: w.day - 3000 });
    issueShares(w, c.id, boss, 800_000);
    transfer(w, WORLD, c.id, 100_000_000_00, 'seed');
    issueShares(w, c.id, player, 200_000);
    onPlayerPurchase(w, player, c.id, 20_000_000_00);
    const fund = mkFund(w).id;
    mkInvestor(w, fund, { ticketMin: 100_000_00, ticketMax: 2_000_000_00 });
    transfer(w, WORLD, fund, 50_000_000_00, 'seed');
    w.day += 730;
    stepBidsMonth(w);
    const [bid] = dealsView(w, player).bids;
    expect(bid).toMatchObject({
      held: 200_000, cost: 20_000_000_00, sharesOutstanding: 1_000_000,
      heldSinceIso: isoFromDay(w.day - 730), heldDays: 730, dividends: 0, costDays: 730,
    });
  });
});
