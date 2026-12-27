/** Who has to sell private shares gives them at half price, and never to the player's own: a relative would have them for half, and give the player their votes with a pact on one share (R256). */
import { describe, expect, it } from 'vitest';
import { voiceOf } from '../../src/engine/blocs';
import { note } from '../../src/engine/bonds';
import { addMonths } from '../../src/engine/calendar';
import { meet } from '../../src/engine/careers';
import { issueShares } from '../../src/engine/captable';
import { sellForCash } from '../../src/engine/holdingMoney';
import { stepTaxDueMonth } from '../../src/engine/estateTax';
import { settleShortfall } from '../../src/engine/insolvency';
import { checkInvariants } from '../../src/engine/invariants';
import { balance, totalCash, transfer } from '../../src/engine/ledger';
import { applyCommand } from '../../src/engine/player';
import { WORLD } from '../../src/engine/types';
import type { Cents, Company, Id, World } from '../../src/engine/types';
import { addFamily, mkEarning, mkFund, mkPerson, withPlayer } from './helpers';

const M = 1_000_000_00;
const give = (w: World, id: Id, cash: Cents) => transfer(w, WORLD, id, cash, 'seed');

/** Somebody who has six tenths of a private company and nothing else, the player with one share of it, who they are married to with nine and all the money there is, and the rest with somebody without any. */
function firm() {
  const w = withPlayer('medium'), me = w.playerId!, { spouse, son } = addFamily(w);
  w.investorProfiles = {};
  const seller = mkPerson(w).id, poor = mkPerson(w).id, c = mkEarning(w, 5 * M);
  for (const [id, shares] of [[seller, 600], [me, 1], [spouse, 9], [poor, 390]] as const) issueShares(w, c.id, id, shares);
  for (const id of [seller, poor]) if (balance(w, id) > 0) transfer(w, id, WORLD, balance(w, id), 'costs');
  give(w, spouse, 5_000 * M);
  return { w, me, spouse, son, seller, poor, c };
}
const owes = ({ w, seller }: ReturnType<typeof firm>, left: Cents, personId = seller) => void (w.taxDue = [{ personId, fromId: 1, left, parts: 1, nextDay: w.day }]);
const heldBy = (c: Company, ...ids: Id[]) => ids.map((id) => c.shares[id] ?? 0);

describe('what somebody has to sell for a tax', () => {
  it('goes to no relative of the player, whatever they would give: the tax waits', () => {
    const s = firm(), { w, me, spouse, seller, c } = s, before = totalCash(w);
    owes(s, 1 * M);
    stepTaxDueMonth(w);
    expect(heldBy(c, seller, me, spouse)).toEqual([600, 1, 9]);
    expect(w.taxDue).toMatchObject([{ left: 1 * M, nextDay: addMonths(w.day, 1) }]);
    // One share and a pact with them are worth no more than what the two had.
    meet(w, spouse);
    note(w, spouse, me, 'event', undefined, { weight: 25, cardId: 'festa' });
    expect(applyCommand(w, { c: 'offerPact', companyId: c.id, memberIds: [spouse] })).toEqual({ ok: true });
    expect(voiceOf(w, c.id)).not.toBe(me);
    expect(totalCash(w)).toBe(before);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('goes to who has nothing to do with the player, even if a relative has more of the company', () => {
    const s = firm(), { w, spouse, seller, poor, c } = s;
    give(w, poor, 100 * M);
    c.shares[spouse] = 391;
    c.shares[poor] = 8;
    owes(s, 1 * M);
    stepTaxDueMonth(w);
    expect(w.taxDue).toEqual([]);
    expect(heldBy(c, spouse)).toEqual([391]);
    expect(c.shares[poor]).toBeGreaterThan(8);
    expect(c.shares[seller]! + c.shares[poor]!).toBe(608);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('nor to a fund of the family of the player; to one of no family it does', () => {
    for (const isTheirs of [true, false]) {
      const s = firm(), { w, me, c } = s;
      const { id } = mkFund(w, isTheirs ? { familyId: w.persons[me]!.familyId, kind: 'familyHolding' } : {});
      issueShares(w, c.id, id, 50);
      give(w, id, 100 * M);
      owes(s, 1 * M);
      stepTaxDueMonth(w);
      expect([c.shares[id]! > 50, w.taxDue.length], String(isTheirs)).toEqual([!isTheirs, isTheirs ? 1 : 0]);
    }
  });

  it('nor from one relative of the player to another', () => {
    const { w, spouse, son, c } = firm();
    issueShares(w, c.id, son, 100);
    if (balance(w, son) > 0) transfer(w, son, WORLD, balance(w, son), 'costs');
    sellForCash(w, son, 1 * M, () => {});
    expect(heldBy(c, son, spouse)).toEqual([100, 9]);
  });

  it('with no player everybody may be asked, as before', () => {
    const s = firm(), { w, spouse, c } = s;
    w.playerId = null;
    owes(s, 1 * M);
    stepTaxDueMonth(w);
    expect(c.shares[spouse]).toBeGreaterThan(9);
  });
});

describe('what the player has to sell to pay their debts', () => {
  /** The player has four tenths, and is in the red for so much. */
  function red() {
    const s = firm(), { w, me, seller, c } = s;
    c.shares[me] = 401;
    c.shares[seller] = 200;
    transfer(w, me, WORLD, balance(w, me) + 1 * M, 'living');
    w.player!.negativeMonths = 3;
    return s;
  }
  it('goes to no relative of theirs at half price: they would keep the votes and lose nothing', () => {
    const { w, me, spouse, c } = red();
    settleShortfall(w);
    expect(heldBy(c, me, spouse)).toEqual([401, 9]);
    expect([balance(w, me), w.player!.gameOver]).toEqual([-1 * M, false]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('goes to anybody else who has the money, before the game is lost', () => {
    const { w, me, spouse, poor, c } = red();
    give(w, poor, 100 * M);
    settleShortfall(w);
    expect(c.shares[me]).toBeLessThan(401);
    expect(heldBy(c, spouse)).toEqual([9]);
    expect(balance(w, me)).toBeGreaterThanOrEqual(0);
    expect(checkInvariants(w)).toEqual([]);
  });
});
