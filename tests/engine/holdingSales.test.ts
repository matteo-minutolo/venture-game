/** Who comes to buy a holding, or what one has: bids for shares, and offers for the whole of it, with all there is under it. */
import { describe, expect, it } from 'vitest';
import { syncBoards } from '../../src/engine/board';
import { issueShares } from '../../src/engine/captable';
import { pendingMotions, refreshAttention } from '../../src/engine/governance';
import { throughValue } from '../../src/engine/holdings';
import { checkInvariants } from '../../src/engine/invariants';
import { aiEstimateValue, matchingInvestors } from '../../src/engine/investors';
import { balance, transfer } from '../../src/engine/ledger';
import { executeAcquisition, stepAcquisitionsMonth } from '../../src/engine/mna';
import { stepBidsMonth } from '../../src/engine/bids';
import { applyCommand } from '../../src/engine/player';
import { WORLD } from '../../src/engine/types';
import type { Id, World } from '../../src/engine/types';
import { mkEarning, mkFund, mkHolding, mkInvestor, withPlayer } from './helpers';

/** A group of the player's: a holding over another, which has two companies; and those who might buy. */
function group({ listed = false } = {}) {
  const w = withPlayer('large');
  const me = w.playerId!;
  const works = [1, 2].map((n) => {
    const c = mkEarning(w, n * 300_000_00, { stage: 'mature', ...(listed && { listed, price: n * 3_000_00 }) });
    issueShares(w, c.id, me, 10_000);
    return c.id;
  });
  const sub = mkHolding(w, { ceoId: me, holders: [[me, 10_000]], owns: works.map((id) => [id, 1]), cash: 100_000_00 }).id;
  const top = mkHolding(w, { ceoId: me, holders: [[me, 10_000]], owns: [[sub, 1]], cash: 100_000_00 }).id;
  const fund = (kind: 'pe' | 'vc', stages: ('seed' | 'early' | 'growth' | 'mature')[], sectors: string[] | null = null) => {
    const id = mkFund(w, { kind }).id;
    transfer(w, WORLD, id, 10_000_000_000_00, 'seed');
    mkInvestor(w, id, { stages, sectors, ticketMax: 1_000_000_00 });
    return id;
  };
  const buyout = fund('pe', ['growth', 'mature']), young = fund('vc', ['seed', 'early']), elsewhere = fund('pe', ['mature'], [w.pack.sectors[1]!.id]);
  syncBoards(w);
  return { w, me, works, sub, top, buyout, young, elsewhere };
}
const month = (w: World) => (w.day += 30);

describe('bids for what a holding has', () => {
  it('come from who buys grown companies, to be answered with its shares; and move nothing of the world', () => {
    const { w, top, sub, works, buyout, young } = group();
    expect(matchingInvestors(w, w.companies[sub]!).map(({ holderId }) => holderId)).toEqual([buyout]);
    const rng = JSON.stringify(w.rng);
    const seen = new Map<Id, Id | undefined>();
    for (let n = 0; n < 400 && seen.size < 4; n++) {
      month(w);
      for (const id of Object.keys(w.player!.bids)) delete w.player!.bids[Number(id)];
      stepBidsMonth(w);
      for (const bid of Object.values(w.player!.bids)) {
        expect(bid.buyerId).not.toBe(young);
        expect(bid.pricePerShare * w.companies[bid.companyId]!.sharesOutstanding).toBeLessThanOrEqual(aiEstimateValue(w, bid.buyerId, bid.companyId));
        seen.set(bid.companyId, bid.via);
      }
      refreshAttention(w);
      expect(checkInvariants(w)).toEqual([]);
    }
    expect(seen).toEqual(new Map<Id, Id | undefined>([[top, undefined], [sub, top], ...works.map((id) => [id, sub] as [Id, Id])]));
    expect(JSON.stringify(w.rng)).toBe(rng);
    // One of the holding is not taken for one of the player's own shares.
    const bid = { id: w.nextId++, companyId: sub, buyerId: buyout, via: top, shares: 5, pricePerShare: 100, openedDay: w.day, expiresDay: w.day + 9 };
    w.player!.bids[bid.id] = bid;
    expect(applyCommand(w, { c: 'acceptBid', bidId: bid.id, shares: 1 })).toEqual({ ok: false, error: 'notFound' });
  });
});

it('a holding that buys a company whole writes what it has paid, as for any purchase', () => {
  const { w, me, buyout } = group();
  const c = mkEarning(w, 100_000_00);
  issueShares(w, c.id, buyout, 1_000);
  const h = mkHolding(w, { ceoId: me, holders: [[me, 100]], cash: 100_000_000_00 }).id;
  syncBoards(w);
  expect(executeAcquisition(w, c.id, h, 10_000_00)).toBe(true);
  expect(w.companies[h]!.holding!.books).toMatchObject({ costBasis: { [c.id]: 10_000_000_00 }, costDay: { [c.id]: w.day } });
  expect(checkInvariants(w)).toEqual([]);
});

describe('an offer for all of it', () => {
  it('comes sooner to who looks for a buyer, from a fund after companies as all of those, for no more than there is under it; and they live on', () => {
    const { w, top, sub, works, buyout } = group({ listed: true });
    const rng = JSON.stringify(w.rng);
    const monthsTo = (seeking: boolean): number => {
      for (let n = 1; n < 5_000; n++) {
        month(w);
        w.companies[sub]!.seekingSaleUntil = seeking ? w.day + 100 : null;
        stepAcquisitionsMonth(w);
        const asked = pendingMotions(w, sub);
        // As if those for the one above had not come.
        w.companies[top]!.pendingMotionIds = [];
        if (asked.length === 0) continue;
        const { acquirerId, pricePerShare } = asked[0]!.payload as { acquirerId: Id; pricePerShare: number };
        expect(acquirerId).toBe(buyout);
        expect(pricePerShare * w.companies[sub]!.sharesOutstanding).toBeLessThanOrEqual(throughValue(w, sub, (c) => aiEstimateValue(w, buyout, c.id)));
        w.motions = {};
        w.motionIds = [];
        w.companies[sub]!.pendingMotionIds = [];
        w.attention.motionIds = [];
        return n;
      }
      return Infinity;
    };
    const average = (seeking: boolean) => Array.from({ length: 12 }, () => monthsTo(seeking)).reduce((sum, n) => sum + n, 0) / 12;
    expect(average(true)).toBeLessThan(average(false) / 2);
    expect(JSON.stringify(w.rng)).toBe(rng);
    const cash = balance(w, top);
    expect(executeAcquisition(w, sub, buyout, 1_000)).toBe(true);
    expect(w.companies[sub]!.shares).toEqual({ [buyout]: 10_000 });
    expect(works.map((id) => w.companies[id]!.shares)).toEqual(works.map(() => ({ [sub]: 10_000 })));
    expect(balance(w, top) + w.companies[top]!.holding!.taxPaid).toBe(cash + 10_000_000);
    expect(checkInvariants(w)).toEqual([]);
  }, 60_000);
});
