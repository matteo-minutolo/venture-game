/** What shares cost whoever keeps books, as they go into holdings and come out; and what is taxed when a holder is paid. */
import { describe, expect, it } from 'vitest';
import { carryIn, carryOut } from '../../src/engine/books';
import { issueShares, transferShares } from '../../src/engine/captable';
import { checkInvariants } from '../../src/engine/invariants';
import type { Company, Id, World } from '../../src/engine/types';
import { mkCompany, mkHolding, mkPerson, withPlayer } from './helpers';

/** The player has a company that cost them that much, two years ago, and a holding with nothing in it. */
function start(cost: number): { w: World; me: Id; c: Company; h: ReturnType<typeof mkHolding> } {
  const w = withPlayer('large'), me = w.playerId!;
  const c = mkCompany(w, { stage: 'growth', ceoId: mkPerson(w).id });
  issueShares(w, c.id, me, 1_000);
  Object.assign(w.player!.costBasis, { [c.id]: cost });
  Object.assign(w.player!.costDay, { [c.id]: w.day - 730 });
  return { w, me, c, h: mkHolding(w, { ceoId: me, holders: [[me, 1_000]] }) };
}
const move = (w: World, companyId: Id, from: Id, to: Id, shares: number) => transferShares(w, companyId, from, to, shares);

describe('what goes along with shares that nobody sells', () => {
  it('in and out of a holding, the cost is what it was, to the cent, and so is the day', () => {
    const { w, me, c, h } = start(100_001);
    carryIn(w, me, h.id, c.id, 1_000, 900_000, 1);
    move(w, c.id, me, h.id, 1_000);
    expect(w.player!.costBasis).toEqual({ [h.id]: 100_001 });
    expect(h.holding.books).toEqual({ costBasis: { [c.id]: 100_001 }, costDay: { [c.id]: w.day - 730 }, lossCarry: 0 });
    expect(checkInvariants(w)).toEqual([]);
    carryOut(w, h.id, me, c.id, 1_000, 1, 1);
    move(w, c.id, h.id, me, 1_000);
    expect([w.player!.costBasis, w.player!.costDay]).toEqual([{ [c.id]: 100_001 }, { [c.id]: w.day - 730 }]);
    expect(h.holding.books).toEqual({ costBasis: {}, costDay: {}, lossCarry: 0 });
    expect(checkInvariants(w)).toEqual([]);
  });

  it('a part at a time, no cent is lost or made', () => {
    const { w, me, c, h } = start(100_001);
    for (const shares of [333, 333, 334]) {
      carryIn(w, me, h.id, c.id, shares, 900_000, 1);
      move(w, c.id, me, h.id, shares);
      expect((w.player!.costBasis[c.id] ?? 0) + w.player!.costBasis[h.id]!).toBe(100_001);
      expect(h.holding.books.costBasis[c.id]).toBe(w.player!.costBasis[h.id]);
    }
  });

  it('a loss stays with who has made it, and is not there again at each of five levels', () => {
    const { w, me, c, h } = start(100_000);
    const line = [h, ...Array.from({ length: 4 }, () => mkHolding(w, { ceoId: me, holders: [[me, 1_000]] }))];
    carryIn(w, me, h.id, c.id, 1_000, 10_000, 1);
    move(w, c.id, me, h.id, 1_000);
    for (let i = 1; i < 5; i++) {
      // The holding below goes into the next one up.
      carryIn(w, me, line[i]!.id, line[i - 1]!.id, 1_000, 10_000, 1);
      move(w, line[i - 1]!.id, me, line[i]!.id, 1_000);
    }
    expect(w.player!.costBasis).toEqual({ [line[4]!.id]: 100_000 });
    for (const one of line) expect(Object.values(one.holding.books.costBasis)).toEqual([10_000]);
  });

  it('what the holding has bought dear and hands out costs who has it no more than their own money', () => {
    const { w, me, c, h } = start(0);
    delete w.player!.costBasis[c.id];
    delete w.player!.costDay[c.id];
    w.player!.costBasis[h.id] = 1_000;
    w.player!.costDay[h.id] = w.day - 100;
    move(w, c.id, me, h.id, 1_000);
    h.holding.books.costBasis[c.id] = 10_000_000;
    h.holding.books.costDay[c.id] = w.day;
    carryOut(w, h.id, me, c.id, 400, 1, 2);
    move(w, c.id, h.id, me, 400);
    expect(w.player!.costBasis).toEqual({ [h.id]: 500, [c.id]: 500 });
    expect(h.holding.books.costBasis[c.id]).toBe(6_000_000);
  });

  it('of who keeps no books the holding writes what they were counted for', () => {
    const { w, c, h } = start(100_000);
    const friend = mkPerson(w).id;
    issueShares(w, c.id, friend, 500);
    carryIn(w, friend, h.id, c.id, 500, 70_000, 1);
    move(w, c.id, friend, h.id, 500);
    expect(h.holding.books.costBasis).toEqual({ [c.id]: 70_000 });
    expect(checkInvariants(w)).toEqual([]);
  });
});
