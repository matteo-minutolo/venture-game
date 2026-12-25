/** What protects the game from who founds: pay, shares given, votes, offers, rounds. */
import { describe, expect, it } from 'vitest';
import { notePaid } from '../../src/engine/founded';
import { issueShares, multiplyShares } from '../../src/engine/captable';
import { stepCompanyMonth } from '../../src/engine/financials';
import { stepFoundingDay } from '../../src/engine/founding';
import { checkInvariants } from '../../src/engine/invariants';
import { transfer } from '../../src/engine/ledger';
import { endCompany } from '../../src/engine/lifecycle';
import { stepBoardsQuarter } from '../../src/engine/meetings';
import { salaryFor } from '../../src/engine/pay';
import { applyCommand } from '../../src/engine/player';
import { decisiveVote, openMotion } from '../../src/engine/governance';
import { lockedShares } from '../../src/engine/playerBooks';
import { proposalBlock } from '../../src/engine/proposals';
import { powerBlock } from '../../src/engine/mandate';
import { advanceDay } from '../../src/engine/tick';
import { addMonths } from '../../src/engine/calendar';
import { directorsOf, syncBoard } from '../../src/engine/board';
import { appeal, appointCeo, hireExec } from '../../src/engine/team';
import { PUBLIC, WORLD } from '../../src/engine/types';
import type { Company, FoundedCompany, Id, World } from '../../src/engine/types';
import { addFounded, mkCompany, mkFund, mkPerson, runDays, withPlayer } from './helpers';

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

/** Company led by nobody in particular, whose shares are these; the player proposes to close it and says yes. */
function closing(shares: (w: World) => [Id, number, number?][], changes: (w: World, c: Company) => void = () => {}) {
  const { w, c } = game();
  const held = c.shares[me(w)]!;
  delete kept(w, c).pool;
  const gone = c.shares[c.ceoId]!;
  // In a round, unless said otherwise, at more than what is left will ever give them back.
  for (const [id, n, paid = 1_000_00] of shares(w)) {
    issueShares(w, c.id, id, n);
    notePaid(w, c.id, id, n, n * paid);
  }
  // Sold and lost a lot: not worth its cash to anybody.
  kept(w, c).worked = 0;
  changes(w, c);
  expect(applyCommand(w, { c: 'proposeMotion', companyId: c.id, kind: 'liquidation' })).toEqual({ ok: true });
  const motion = Object.values(w.motions).at(-1)!;
  return { w, c, motion, held, gone };
}

describe('closing a company where others have a part', () => {
  /** The others think it is worth more than its cash, and it is not in decline: they say no. */
  const dear = (w: World, c: Company) => { c.quality = 0.98; kept(w, c).worked = 30_000_00; };

  it('with nine tenths of the shares nobody closes against the investors', () => {
    const { w, c, motion, held, gone } = closing((x) => [[person(x), 100]], dear);
    expect(held / (held + gone + 100)).toBeGreaterThan(0.9);
    // Their yes does not pass it; their no would end it.
    expect(decisiveVote(w, motion, me(w))).toBe('no');
    applyCommand(w, { c: 'castVote', motionId: motion.id, vote: 'yes' });
    expect(motion.status).toBe('open');
    for (let i = 0; i < 40 && motion.status === 'open'; i++) advanceDay(w);
    expect(motion.status).toBe('rejected');
    expect(w.companies[c.id]).toBeDefined();
  });

  it('it is closed if the others have back what they paid', () => {
    const { w, c, motion } = closing((x) => [[person(x), 1_000, 1]]);
    applyCommand(w, { c: 'castVote', motionId: motion.id, vote: 'yes' });
    for (let i = 0; i < 40 && w.companies[c.id] !== undefined; i++) advanceDay(w);
    expect(motion.status).toBe('passed');
    expect(w.companies[c.id]).toBeUndefined();
  });

  it('the votes of relatives and of the family fund do not close a company against the investors', () => {
    const { w, c, motion } = closing((x) => {
      const { familyId } = x.persons[me(x)]!;
      const mine = addFounded(x).id;
      return [[mkPerson(x, { familyId }).id, 5_000], [mkFund(x, { kind: 'familyHolding', familyId }).id, 5_000], [mine, 5_000], [person(x), 600]];
    }, dear);
    for (const id of Object.keys(c.shares).map(Number)) if (id !== c.ceoId && c.shares[id] !== 600) motion.votes[id] = 'yes';
    runDays(w, w.pack.params.motionDays);
    expect(motion.status).toBe('rejected');
  });

  it('nobody asks the public, unless it is the player who would close', () => {
    const { w, c } = game();
    issueShares(w, c.id, PUBLIC, 5_000);
    const other = person(w);
    issueShares(w, c.id, other, 40_000);
    const theirs = openMotion(w, c.id, 'liquidation', other);
    for (const id of [other, c.ceoId, me(w)]) theirs.votes[id] = 'yes';
    runDays(w, w.pack.params.motionDays);
    expect(theirs.status).toBe('passed');
    const mine = game();
    delete mine.w.player!.founded![mine.c.id];
    issueShares(mine.w, mine.c.id, PUBLIC, 5_000);
    const asked = openMotion(mine.w, mine.c.id, 'liquidation', me(mine.w));
    for (const id of [mine.c.ceoId, me(mine.w)]) asked.votes[id] = 'yes';
    runDays(mine.w, 1);
    expect(asked.status).toBe('rejected');
  });
});

describe('a founder who may not sell yet', () => {
  /** Not in force by the numbers of today: these set 36 months themselves. */
  function locked() {
    const w = withPlayer('large');
    w.pack.params.founder.lock.monthsMost = 36;
    const c = addFounded(w);
    const until = addMonths(w.day, 36);
    w.day += 1;
    stepFoundingDay(w);
    return { w, c, until };
  }

  it('has all their shares locked, whatever came with a post, until the later of the two days', () => {
    const { w, c, until } = locked();
    expect(lockedShares(w, c)).toEqual({ why: 'founder', shares: 9_500, until });
    expect(applyCommand(w, { c: 'listForSale', companyId: c.id, shares: 1, pricePerShare: 100 })).toEqual({ ok: false, error: 'sharesLocked' });
    c.grants.push({ day: until, shares: 10, to: me(w) });
    expect(lockedShares(w, c)!.until).toBe(until + w.pack.params.jobs.earlyLeaveDays);
    w.pack.params.founder.lock.monthsMost = 0;
    c.grants = [];
    expect(lockedShares(w, c)).toBeNull();
  });

  it('may not look for a buyer of the whole company, by either door', () => {
    const { w, c } = locked();
    expect(proposalBlock(w, c.id, me(w), 'seekSale')).toBe('cooldown');
    appointCeo(w, c, me(w), 'dismissed');
    expect(powerBlock(w, me(w), c.id, 'seekSale')).toBe('cooldown');
    c.stage = 'early';
    expect(proposalBlock(w, c.id, me(w), 'seekSale')).toBeNull();
    expect(powerBlock(w, me(w), c.id, 'seekSale')).toBeNull();
  });

  it('shares given to who leads or to an executive stay locked as long as the founder\'s own', () => {
    const { w, c } = locked();
    const [exec, investor] = [person(w), person(w)];
    hireExec(w, c, 'finance', exec);
    issueShares(w, c.id, investor, 500);
    const offer = (sellerId: Id) => applyCommand(w, { c: 'offerBuyPrivate', companyId: c.id, sellerId, shares: 1, pricePerShare: 1_000 });
    expect(offer(c.ceoId)).toEqual({ ok: false, error: 'sharesLocked' });
    expect(offer(exec)).toEqual({ ok: false, error: 'sharesLocked' });
    expect(offer(investor)).toEqual({ ok: true });
    c.stage = 'early';
    expect(offer(c.ceoId)).toEqual({ ok: true });
  });

  it('nor does a company of theirs sell them sooner', () => {
    const { w, c } = locked();
    const own = addFounded(w);
    issueShares(w, c.id, own.id, 500);
    expect(applyCommand(w, { c: 'offerBuyPrivate', companyId: c.id, sellerId: own.id, shares: 1, pricePerShare: 1_000 })).toMatchObject({ ok: false });
  });
});

it('a company the player leads does not buy one they founded', () => {
  const { w, c } = game();
  const other = mkCompany(w, { stage: 'mature', ceoId: person(w) });
  issueShares(w, other.id, person(w), 1_000);
  transfer(w, WORLD, other.id, 1_000_000_00_000, 'investment');
  appointCeo(w, other, me(w), 'dismissed');
  c.stage = 'early';
  expect(applyCommand(w, { c: 'askPurchase', companyId: other.id, targetId: c.id, premiumPermille: 0 })).toEqual({ ok: false, error: 'conflict' });
});

describe('who leads what they founded', () => {
  /** The player leads it, has that part of it, and the others want somebody else. */
  function led(others: number) {
    const { w, c } = game();
    appointCeo(w, c, me(w), 'dismissed');
    const investors = [person(w), person(w)];
    for (const id of investors) issueShares(w, c.id, id, others);
    syncBoard(w, c);
    const motion = openMotion(w, c.id, 'replaceCeo', investors[0]!);
    const byHolder = (id: Id) => c.board?.seats.find((seat) => seat.personId === id)?.holderId ?? id;
    for (const id of directorsOf(c)) motion.votes[id] = byHolder(id) === me(w) ? 'no' : 'yes';
    for (let i = 0; i < 40 && motion.status === 'open'; i++) advanceDay(w);
    return { w, c, motion };
  }

  it('a founder with a third is replaced, keeps shares and seat', () => {
    const { w, c, motion } = led(9_500);
    expect(motion.status).toBe('passed');
    expect(c.ceoId).not.toBe(me(w));
    expect(c.shares[me(w)]).toBeGreaterThan(9_000);
    expect(directorsOf(c)).toContain(me(w));
  });

  it('one with six tenths is not', () => {
    const { w, c, motion } = led(2_500);
    expect(motion.status).toBe('rejected');
    expect(c.ceoId).toBe(me(w));
  });
});
