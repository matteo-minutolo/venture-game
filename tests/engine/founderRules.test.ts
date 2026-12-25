/** What protects the game from who founds: pay, shares given, votes, offers, rounds. */
import { describe, expect, it } from 'vitest';
import { issueShares, multiplyShares } from '../../src/engine/captable';
import { stepCompanyMonth } from '../../src/engine/financials';
import { stepFoundingDay } from '../../src/engine/founding';
import { checkInvariants } from '../../src/engine/invariants';
import { transfer } from '../../src/engine/ledger';
import { endCompany } from '../../src/engine/lifecycle';
import { stepBoardsQuarter } from '../../src/engine/meetings';
import { salaryFor } from '../../src/engine/pay';
import { applyCommand } from '../../src/engine/player';
import { appeal, appointCeo, hireExec } from '../../src/engine/team';
import { WORLD } from '../../src/engine/types';
import type { Company, FoundedCompany, Id, World } from '../../src/engine/types';
import { addFounded, mkPerson, withPlayer } from './helpers';

const me = (w: World) => w.playerId!;
const kept = (w: World, c: Company): FoundedCompany => w.player!.founded![c.id]!;
/** A company the player founded some days ago: who leads it has their shares. */
function game(changes: Partial<FoundedCompany> = {}): { w: World; c: Company } {
  const w = withPlayer('large');
  const c = addFounded(w);
  Object.assign(kept(w, c), changes);
  for (const key of ['pool', 'lead'] as const) if (kept(w, c)[key] === undefined) delete kept(w, c)[key];
  transfer(w, WORLD, c.id, 47_500_00, 'investment');
  w.day += 1;
  stepFoundingDay(w);
  return { w, c };
}
const person = (w: World): Id => mkPerson(w).id;

describe('what the leader was promised', () => {
  it('is paid at least, as an idea and as a seed, as long as they lead', () => {
    const { w, c } = game();
    c.board = null;
    for (const stage of ['idea', 'seed'] as const) {
      c.stage = stage;
      stepCompanyMonth(w, c);
      expect(c.ceoPayM).toBe(Math.max(2_000_00, salaryFor(w, c, c.ceoId, 'ceo')));
      expect(c.ceoPayM).toBeGreaterThanOrEqual(2_000_00);
    }
    c.stage = 'idea';
    appointCeo(w, c, person(w), 'dismissed');
    stepCompanyMonth(w, c);
    expect(c.ceoPayM).toBe(0);
  });

  it('is not cut by a board that pays what the post does', () => {
    const { w, c } = game();
    c.ceoPayM = 2_000_00;
    expect(c.board!.seats.length).toBeGreaterThan(0);
    stepBoardsQuarter(w);
    expect(Object.values(w.motions).filter(({ kind }) => kind === 'ceoPay')).toEqual([]);
    c.ceoPayM = 0;
    stepBoardsQuarter(w);
    expect(Object.values(w.motions).find(({ kind }) => kind === 'ceoPay')!.payload.payM).toBe(2_000_00);
  });
});

describe('the shares kept for executives', () => {
  it('go to each who is hired, always, and nobody else has less', () => {
    const { w, c } = game();
    issueShares(w, c.id, person(w), 1_000);
    const before = { ...c.shares };
    const cost = w.player!.costBasis[c.id]!;
    const [first, second] = [person(w), person(w)];
    hireExec(w, c, 'finance', first);
    hireExec(w, c, 'product', second);
    const [min, max] = w.pack.params.team.grantPart;
    for (const id of [first, second]) {
      expect(c.shares[id]).toBeGreaterThanOrEqual(Math.floor(min * c.sharesOutstanding));
      expect(c.shares[id]).toBeLessThanOrEqual(Math.ceil(max * c.sharesOutstanding));
    }
    const given = c.shares[first]! + c.shares[second]!;
    expect(c.sharesOutstanding).toBe(11_000);
    expect(c.shares[me(w)]).toBe(before[me(w)]! - given);
    expect(kept(w, c).pool).toBe(1_000 - given);
    expect(c.grants.map(({ shares }) => shares)).toEqual([c.shares[first], c.shares[second]]);
    // It is no sale: neither a loss nor a gain.
    expect(w.player!.costBasis[c.id]).toBe(cost);
    expect(w.player!.lossCarry).toBe(0);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('a pool share given twice does not exist', () => {
    const { w, c } = game({ pool: 3 });
    hireExec(w, c, 'finance', person(w));
    expect(kept(w, c)).not.toHaveProperty('pool');
    expect(c.shares[me(w)]).toBe(9_497);
    expect(c.sharesOutstanding).toBe(10_000);
  });

  it('are not for the player\'s own posts', () => {
    const { w, c } = game();
    hireExec(w, c, 'finance', me(w), false);
    expect(kept(w, c).pool).toBe(1_000);
  });

  it('wait a day for who is hired on that of the founding, who is no founder', () => {
    const w = withPlayer('large');
    const c = addFounded(w);
    const exec = person(w);
    hireExec(w, c, 'finance', exec);
    expect(c.shares[exec]).toBeUndefined();
    w.day += 1;
    stepFoundingDay(w);
    expect(c.shares[exec]).toBeGreaterThan(0);
    expect(w.heldSince[`${exec}:${c.id}`]).toBe(w.day);
    expect(c.board).not.toBeNull();
  });

  it('make good people come', () => {
    const { w, c } = game();
    const withPool = appeal(w, c);
    delete kept(w, c).pool;
    expect(withPool - appeal(w, c)).toBeCloseTo(0.1);
  });

  it('withdraw what is for sale beyond what is left', () => {
    const { w, c } = game();
    expect(applyCommand(w, { c: 'listForSale', companyId: c.id, shares: 9_500, pricePerShare: 100 })).toEqual({ ok: true });
    hireExec(w, c, 'finance', person(w));
    expect(w.player!.listings).toEqual({});
  });

  it('are as many as before when each share becomes more, and none when the company ends', () => {
    const w = withPlayer('large');
    const c = addFounded(w);
    multiplyShares(w, c.id, 100);
    expect(kept(w, c)).toMatchObject({ pool: 100_000, lead: { sharesDue: 50_000 } });
    endCompany(w, c.id, 'bankrupt');
    expect(kept(w, c)).not.toHaveProperty('pool');
    expect(kept(w, c).lead).not.toHaveProperty('sharesDue');
  });
});

it('the founder who leads pays themself nothing while it is an idea, and afterwards within the band', () => {
  const { w, c } = game({ lead: undefined });
  c.board = null;
  appointCeo(w, c, me(w), 'dismissed');
  expect(applyCommand(w, { c: 'askOwnPay', companyId: c.id, payM: 1_00 })).toEqual({ ok: false, error: 'outOfRange' });
  c.stage = 'seed';
  const [low, high] = w.pack.params.jobs.payBand;
  const usual = salaryFor(w, c, me(w), 'ceo');
  expect(applyCommand(w, { c: 'askOwnPay', companyId: c.id, payM: Math.floor(high * usual) + 1 })).toEqual({ ok: false, error: 'outOfRange' });
  expect(applyCommand(w, { c: 'askOwnPay', companyId: c.id, payM: Math.ceil(low * usual) })).toEqual({ ok: true });
});
