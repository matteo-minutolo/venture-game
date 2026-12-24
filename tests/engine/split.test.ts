/** Dear shares are split on 1 January: nobody is richer or poorer, nor owns more or less. */
import { describe, expect, it } from 'vitest';
import { addMonths } from '../../src/engine/calendar';
import { issueShares, stake } from '../../src/engine/captable';
import { openMotion } from '../../src/engine/governance';
import { checkInvariants } from '../../src/engine/invariants';
import { splitDearShares, tradableToday, tradeListed } from '../../src/engine/listed';
import { transfer } from '../../src/engine/ledger';
import { createPerson } from '../../src/engine/people';
import { applyCommand } from '../../src/engine/player';
import { netWorth } from '../../src/engine/rankings';
import { openRound } from '../../src/engine/rounds';
import { advanceDays } from '../../src/engine/tick';
import { PUBLIC, WORLD } from '../../src/engine/types';
import { companyView, portfolioView } from '../../src/engine/views';
import { mkCompany, withPlayer } from './helpers';

/** A listed company at € 23,456.78 a share, of which the player has bought a tenth on the market. */
function dear() {
  const w = withPlayer('large');
  const player = w.playerId!;
  transfer(w, WORLD, player, 100_000_000_00, 'seed');
  const founder = createPerson(w).id;
  const c = mkCompany(w, { ceoId: founder, stage: 'mature', listed: true, price: 23_456_78 });
  issueShares(w, c.id, founder, 7_000);
  issueShares(w, c.id, PUBLIC, 3_000);
  w.pack.params.listedDailyVolumeCap = 0.1;
  expect(applyCommand(w, { c: 'tradeListed', companyId: c.id, side: 'buy', shares: 1_000 })).toEqual({ ok: true });
  c.history = Array.from({ length: 24 }, (_, i) => (
    { day: addMonths(w.day, i - 23), revenue: 100_00, profit: 10_00, cash: 0, valuation: 10_000 * 20_000_00 + i * 1_00 }));
  return { w, c, player, founder };
}

describe('a share beyond € 1,000', () => {
  it('becomes ten, or a hundred, and everything that counts shares with it', () => {
    const { w, c, player, founder } = dear();
    c.board!.investorRights = [{ holderId: founder, roundId: 1, shares: 700, sinceDay: w.day }];
    c.grants = [{ day: w.day, shares: 5 }];
    const holders = [player, founder, PUBLIC];
    const before = {
      parts: holders.map((id) => stake(w, c.id, id)), worth: holders.map((id) => netWorth(w, id)),
      view: companyView(w, player, c.id), row: portfolioView(w, player)[0]!, tradable: tradableToday(w, player, c),
      seats: structuredClone(c.board!.seats), heldSince: structuredClone(w.heldSince), rng: { ...w.rng }, nextId: w.nextId,
    };
    splitDearShares(w);
    // € 23,456.78 -> € 234.57
    expect(c.price).toBe(234_57);
    expect(c.shares).toEqual({ [player]: 100_000, [founder]: 700_000, [PUBLIC]: 200_000 });
    expect([c.board!.investorRights[0]!.shares, c.grants[0]!.shares]).toEqual([70_000, 500]);
    expect(holders.map((id) => stake(w, c.id, id))).toEqual(before.parts);
    // To a cent a share, the most a rounded price can move.
    holders.forEach((id, i) => expect(Math.abs(netWorth(w, id) - before.worth[i]!)).toBeLessThanOrEqual(c.shares[id]!));

    const [view, row] = [companyView(w, player, c.id), portfolioView(w, player)[0]!];
    // The chart is of the whole company: it has no step in it, neither before nor after.
    expect(view.history).toEqual(before.view.history);
    // What was paid is the same sum, for a hundred times the shares.
    expect(row.cost).toBe(before.row.cost);
    expect(row.shares).toBe(100 * before.row.shares);
    expect(row.cost / row.shares).toBeCloseTo(before.row.cost / before.row.shares / 100, 6);
    expect(row.gainPct.low).toBeCloseTo(before.row.gainPct.low, 4);
    expect([row.heldSinceIso, row.costDays]).toEqual([before.row.heldSinceIso, before.row.costDays]);
    // The day's volume was all used up, and still is.
    expect([before.tradable, tradableToday(w, player, c)]).toEqual([0, 0]);
    expect(c.board!.seats).toEqual(before.seats);
    expect(w.heldSince).toEqual(before.heldSince);
    expect([w.rng, w.nextId]).toEqual([before.rng, before.nextId]);
    expect(w.news.at(-1)).toMatchObject({ kind: 'split', companyId: c.id, concernsPlayer: true, data: { ratio: 100 } });
    expect(checkInvariants(w)).toEqual([]);
    // Nothing is left to split.
    const once = JSON.stringify(w);
    splitDearShares(w);
    expect(JSON.stringify(w)).toBe(once);
  });

  it('is sold afterwards at the gain it would have had', () => {
    const [whole, split] = [dear(), dear()];
    for (const { w } of [whole, split]) w.pack.params.model.stockMarket.dealingCost = 0;
    splitDearShares(split.w);
    for (const { w, c } of [whole, split]) {
      w.tradedToday = {};
      c.price = c.price! * 2;
    }
    expect(tradeListed(whole.w, whole.player, whole.c.id, 'sell', 500)).toBe('ok');
    expect(tradeListed(split.w, split.player, split.c.id, 'sell', 50_000)).toBe('ok');
    const [a, b] = [whole.w.player!, split.w.player!];
    expect(b.costBasis[split.c.id]).toBe(a.costBasis[whole.c.id]);
    expect(Math.abs(b.taxPaidTotal / a.taxPaidTotal - 1)).toBeLessThan(0.001);
  });

  it('waits for another year while the shareholders vote, or while new shares are being sold', () => {
    const voting = dear();
    openMotion(voting.w, voting.c.id, 'liquidation', null);
    const raising = dear();
    openRound(raising.w, raising.c.id, 1_000_000_00);
    const cheap = dear();
    cheap.c.price = 1_000_00;
    for (const { w, c } of [voting, raising, cheap]) {
      const shares = c.sharesOutstanding;
      splitDearShares(w);
      expect(c.sharesOutstanding).toBe(shares);
    }
  });

  it('never makes more shares than can be counted', () => {
    const { w, c, founder } = dear();
    issueShares(w, c.id, founder, 2 ** 47);
    splitDearShares(w);
    expect(c.sharesOutstanding).toBeLessThanOrEqual(2 ** 50);
    expect(c.sharesOutstanding).toBeGreaterThan(2 ** 47);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('is split by the world itself, on 1 January and on no other day', () => {
    const { w, c } = dear();
    // Profitable and with cash to spare: it asks its shareholders for nothing.
    transfer(w, WORLD, c.id, 50_000_000_00, 'seed');
    c.revenueM = 5_000_000_00;
    for (const p of c.history) Object.assign(p, { revenue: 5_000_000_00, profit: 1_000_000_00 });
    w.day += 300;
    advanceDays(w, 64);
    expect(c.sharesOutstanding).toBe(10_000);
    c.price = 23_456_78;
    advanceDays(w, 1);
    expect(c.sharesOutstanding).toBeGreaterThanOrEqual(100_000);
    expect(checkInvariants(w)).toEqual([]);
  });
});
