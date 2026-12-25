/** What the player may do on a board: stand for Chair, put items off and in order, name people, and leave. */
import { describe, expect, it } from 'vitest';
import { abilityOf } from '../../src/engine/abilities';
import { leaveSeat, seatOf, setChair, syncBoard } from '../../src/engine/board';
import { nextQuarterStart } from '../../src/engine/calendar';
import { issueShares, transferShares } from '../../src/engine/captable';
import { deferralOf, standingBlock } from '../../src/engine/chair';
import { leadFame } from '../../src/engine/fame';
import { openMotion, unseat } from '../../src/engine/governance';
import { checkInvariants } from '../../src/engine/invariants';
import { abilityStars } from '../../src/engine/knowledge';
import { transfer } from '../../src/engine/ledger';
import { endCompany } from '../../src/engine/lifecycle';
import { aiBoardVote } from '../../src/engine/meetings';
import { executeAcquisition } from '../../src/engine/mna';
import { applyCommand } from '../../src/engine/player';
import { successorBlock } from '../../src/engine/proposals';
import { stepExperienceYear } from '../../src/engine/roles';
import { deserialize, serialize } from '../../src/engine/save';
import { stepSuccessYear } from '../../src/engine/success';
import { appointCeo, candidatesFor, hireExec, wouldLead } from '../../src/engine/team';
import { advanceDay, advanceDays, buryDead } from '../../src/engine/tick';
import { ABILITIES, PUBLIC, WORLD } from '../../src/engine/types';
import type { Command, Company, Id, Motion, World } from '../../src/engine/types';
import { insertAscending } from '../../src/engine/util';
import { mkBoard, mkCompany, mkFund, mkPerson, setSkill, withPlayer } from './helpers';

const TOTAL = 100_000;
const OK = { ok: true };
const refused = (error: string) => ({ ok: false, error });
const fame = (w: World, id: Id, value: number) => Object.assign(w.persons[id]!, { repIndustry: value, repPublic: value });

/** The player, rich and living on nothing, in a world where nobody leaves a post or dies unless told to. */
function world(): { w: World; player: Id } {
  const w = withPlayer('large');
  // Whoever sits on a board could otherwise found a company, and leave it.
  for (const sector of w.pack.sectors) sector.foundingRate = 0;
  const { params } = w.pack;
  params.lifestyles = [0, 0, 0];
  Object.assign(params.team, { quitYearly: 0, ceoQuitYearly: 0, talentPerCompany: 0 });
  transfer(w, WORLD, w.playerId!, 100_000_000_00, 'seed');
  return { w, player: w.playerId! };
}

/**
 * A healthy company of nobody's: its founder leads it with a tenth, the public has the rest. The
 * board is the player and `others` new people, by nobody's right; `chair` is a place among them all.
 */
function boarded(w: World, others: number, chair?: number, over: Partial<Company> = {}) {
  const founder = mkPerson(w, { skill: 0.5 }).id;
  const c = mkCompany(w, { ceoId: founder, stage: 'growth', revenueM: 100_000_00, ...over });
  issueShares(w, c.id, founder, TOTAL / 10);
  issueShares(w, c.id, PUBLIC, TOTAL - TOTAL / 10);
  transfer(w, WORLD, c.id, 1_000_000_000_00, 'seed');
  const directors = [w.playerId!, ...Array.from({ length: others }, () => mkPerson(w).id)];
  mkBoard(w, c, directors, chair === undefined ? undefined : directors[chair]);
  return { c, founder, others: directors.slice(1) };
}

/** Somebody new, open to a post. */
function free(w: World, skill = 0.5): Id {
  const { id } = mkPerson(w, { skill });
  insertAscending(w.talent, id);
  return id;
}

const only = (w: World, c: Company, kind: Motion['kind']): Motion => {
  const found = w.motionIds.map((id) => w.motions[id]!).filter((m) => m.companyId === c.id && m.kind === kind);
  expect(found).toHaveLength(1);
  return found[0]!;
};

/** Lets the days go by to the next meeting, and to the end of its votes; the player says `vote` to everything they are asked. */
function meet(w: World, vote: 'yes' | 'no' | null = null): void {
  const meeting = nextQuarterStart(w.day);
  while (w.day < meeting) advanceDay(w);
  if (vote !== null) for (const motionId of [...w.attention.motionIds]) applyCommand(w, { c: 'castVote', motionId, vote });
  advanceDays(w, w.pack.params.motionDays);
  expect(checkInvariants(w)).toEqual([]);
}

const does = (w: World, cmd: Command) => {
  const result = applyCommand(w, cmd);
  expect(checkInvariants(w)).toEqual([]);
  return result;
};

describe('standing for Chair', () => {
  it.each([[0.9, 'passed'], [0.1, 'rejected']] as const)('with a fame of %s against 0.5 it is %s', (known, outcome) => {
    const { w, player } = world();
    const { c, others } = boarded(w, 4, 1);
    others.forEach((id) => fame(w, id, 0.5));
    fame(w, player, known);
    expect(standingBlock(w, c, player)).toBeNull();
    expect(does(w, { c: 'standForChair', companyId: c.id })).toEqual(OK);
    const m = only(w, c, 'electChair');
    expect(m).toMatchObject({ proposerId: player, payload: { personId: player }, votingFromDay: nextQuarterStart(w.day), votes: {} });
    expect(standingBlock(w, c, player)).toBe('alreadyOpen');
    expect(does(w, { c: 'standForChair', companyId: c.id })).toEqual(refused('alreadyOpen'));
    meet(w, 'yes');
    expect(m.status).toBe(outcome);
    expect(c.board!.chairId).toBe(outcome === 'passed' ? player : others[0]);
    expect(standingBlock(w, c, player)).toBe(outcome === 'passed' ? undefined : 'cooldown');
    if (outcome === 'passed') {
      expect(c.board!.chairSinceDay).toBe(m.result!.day);
      expect(leadFame(w, c)).toBeGreaterThan(w.persons[c.ceoId]!.repIndustry);
    }
  });

  it('for an empty chair is weighed against who the game would put there', () => {
    const { w, player } = world();
    const { c, others } = boarded(w, 2);
    fame(w, player, 0.1);
    does(w, { c: 'standForChair', companyId: c.id });
    expect(others.map((id) => aiBoardVote(w, only(w, c, 'electChair'), id))).toEqual(['no', 'no']);
  });

  it('is for who sits there in person and does not chair', () => {
    const { w, player } = world();
    const { c } = boarded(w, 2, 0);
    expect(standingBlock(w, c, player)).toBeUndefined();
    expect(does(w, { c: 'standForChair', companyId: c.id })).toEqual(refused('notAllowed'));
    expect(does(w, { c: 'standForChair', companyId: boarded(w, 2).c.id + 1_000_000 })).toEqual(refused('notFound'));
    const { c: left } = boarded(w, 2, 1);
    leaveSeat(w, left, player);
    expect(does(w, { c: 'standForChair', companyId: left.id })).toEqual(refused('notAllowed'));
  });

  it('once refused waits askCooldownDays from the refusal, however long the item had waited for its meeting', () => {
    const { w, player } = world();
    w.pack.params.team.board.askCooldownDays = 360;
    const { c } = boarded(w, 4, 1);
    fame(w, player, 0);
    w.day += 1;
    does(w, { c: 'standForChair', companyId: c.id });
    meet(w, 'no');
    const m = only(w, c, 'electChair');
    expect(m.status).toBe('rejected');
    while (w.day < m.result!.day + 359) advanceDay(w);
    expect(standingBlock(w, c, player)).toBe('cooldown');
    expect(does(w, { c: 'standForChair', companyId: c.id })).toEqual(refused('notAllowed'));
    advanceDay(w);
    expect(standingBlock(w, c, player)).toBeNull();
  });

  it('who has most of the shares elects themself, with the delegates who vote as they do', () => {
    const { w, player } = world();
    const boss = mkPerson(w).id;
    const c = mkCompany(w, { ceoId: boss, stage: 'growth' });
    issueShares(w, c.id, boss, 0.4 * TOTAL);
    // Who comes the day after has founded nothing.
    w.day += 1;
    issueShares(w, c.id, player, 0.6 * TOTAL);
    syncBoard(w, c, { direct: true });
    transfer(w, WORLD, c.id, 1_000_000_000_00, 'seed');
    fame(w, player, 0);
    expect(c.board!.chairId).not.toBeNull();
    does(w, { c: 'standForChair', companyId: c.id });
    meet(w, 'yes');
    expect(c.board!.chairId).toBe(player);
  });

  it('comes to nothing if the seat is lost, or the company sold or closed, before the vote', () => {
    const { w, player } = world();
    const { c } = boarded(w, 4, 1);
    const { c: closing } = boarded(w, 4, 1);
    const { c: sold } = boarded(w, 4, 1);
    for (const { id } of [c, closing, sold]) does(w, { c: 'standForChair', companyId: id });
    const third = only(w, sold, 'electChair');
    const buyer = mkFund(w).id;
    transfer(w, WORLD, buyer, 1_000_000_000_00, 'seed');
    expect(executeAcquisition(w, sold.id, buyer, 1_00)).toBe(true);
    expect(third).toMatchObject({ status: 'void', voidWhy: 'companyEnded' });
    const [m, other] = [only(w, c, 'electChair'), only(w, closing, 'electChair')];
    leaveSeat(w, c, player);
    expect(m).toMatchObject({ status: 'void', voidWhy: 'candidateGone' });
    endCompany(w, closing.id, 'liquidated');
    expect(other).toMatchObject({ status: 'void', voidWhy: 'companyEnded' });
    expect(checkInvariants(w)).toEqual([]);
    meet(w);
  });
});

describe('the Chair and the items', () => {
  const item = (w: World, c: Company, kind: Motion['kind'], payload: Record<string, number> = {}, by: Id | null = null) =>
    openMotion(w, c.id, kind, by, payload, { atNextMeeting: true });

  it('a board split in two goes the way of the player who chairs it', () => {
    for (const vote of ['yes', 'no'] as const) {
      const { w } = world();
      const { c, others } = boarded(w, 3, 0);
      const m = item(w, c, 'ceoPay', { payM: 7 });
      advanceDays(w, m.votingFromDay - w.day);
      const against = vote === 'yes' ? 'no' : 'yes';
      m.votes = { [others[0]!]: vote, [others[1]!]: against, [others[2]!]: against };
      does(w, { c: 'castVote', motionId: m.id, vote });
      advanceDay(w);
      expect(m.status).toBe(vote === 'yes' ? 'passed' : 'rejected');
    }
  });

  it('cannot put off what most directors ask for, a change of CEO, an election, the money the company needs', () => {
    const { w, player } = world();
    const { c, others } = boarded(w, 4, 0);
    const items = [
      item(w, c, 'ceoPay', { payM: 7 }), item(w, c, 'replaceCeo'), item(w, c, 'electChair', { personId: others[0]! }),
      item(w, c, 'capitalIncrease', { targetAmount: 1 }),
    ];
    for (const m of items) {
      expect(deferralOf(w, m, player)).toEqual({ available: false, reason: 'protected' });
      const before = JSON.stringify(w);
      expect(does(w, { c: 'deferItem', motionId: m.id })).toEqual(refused('protected'));
      // Refused: not even who asked for it is noted.
      expect(JSON.stringify(w)).toBe(before);
    }
  });

  it('an item put off once is not put off again', () => {
    const { w, player } = world();
    const { c } = boarded(w, 4, 0);
    // The course the company has already: nobody else on the board wants it.
    const m = item(w, c, 'course', { course: 2 });
    expect(deferralOf(w, m, player)).toEqual({ available: true, reason: null });
    const meeting = m.votingFromDay;
    expect(does(w, { c: 'deferItem', motionId: m.id })).toEqual(OK);
    expect(m).toMatchObject({ votingFromDay: nextQuarterStart(meeting), deferredOnce: true });
    expect(deferralOf(w, m, player)).toEqual({ available: false, reason: 'alreadyDeferred' });
    expect(does(w, { c: 'deferItem', motionId: m.id })).toEqual(refused('alreadyDeferred'));
    const late = item(w, c, 'dividend', { total: 1 });
    late.votingFromDay = w.day - 1;
    late.openedDay = w.day - 1;
    expect(applyCommand(w, { c: 'deferItem', motionId: late.id })).toEqual(refused('tooLate'));
  });

  it('only the Chair puts off and orders, only items of their board that are open', () => {
    const { w, player } = world();
    const { c } = boarded(w, 4, 1);
    const m = item(w, c, 'course', { course: 2 });
    expect(deferralOf(w, m, player)).toBeNull();
    expect(does(w, { c: 'deferItem', motionId: m.id })).toEqual(refused('notAllowed'));
    expect(does(w, { c: 'orderItems', companyId: c.id, motionIds: [m.id] })).toEqual(refused('notAllowed'));
    setChair(w, c, player);
    const assembly = item(w, c, 'seekSale');
    expect(deferralOf(w, assembly, player)).toBeNull();
    expect(does(w, { c: 'deferItem', motionId: assembly.id })).toEqual(refused('notAllowed'));
    expect(does(w, { c: 'deferItem', motionId: 999_999 })).toEqual(refused('notFound'));
    const pay = item(w, c, 'ceoPay', { payM: 7 });
    for (const motionIds of [[], [m.id], [m.id, m.id], [m.id, assembly.id], [m.id, pay.id, assembly.id]]) {
      expect(does(w, { c: 'orderItems', companyId: c.id, motionIds })).toEqual(refused('notAllowed'));
    }
    expect(does(w, { c: 'orderItems', companyId: 999_999, motionIds: [] })).toEqual(refused('notFound'));
    expect(does(w, { c: 'orderItems', companyId: c.id, motionIds: [pay.id, m.id] })).toEqual(OK);
    expect(pay.order).toBeLessThan(m.order);
  });

  it.each([true, false])('the order holds on the day: the CEO replaced before the pay of the CEO is voted for, or after (%s)', (first) => {
    const { w } = world();
    const { c } = boarded(w, 0, 0);
    w.persons[c.ceoId]!.birthDay = w.day - 40 * 365;
    const pay = item(w, c, 'ceoPay', { payM: 7 });
    const replace = item(w, c, 'replaceCeo');
    does(w, { c: 'orderItems', companyId: c.id, motionIds: first ? [replace.id, pay.id] : [pay.id, replace.id] });
    meet(w, 'yes');
    expect(replace.status).toBe('passed');
    // The pay was for who has just gone: it only counts if it came first.
    expect(pay.status).toBe(first ? 'void' : 'passed');
  });

  it('the powers end with the chair: removed by the shareholders, or by their own choice', () => {
    const { w, player } = world();
    const { c } = boarded(w, 4, 0);
    const m = item(w, c, 'course', { course: 2 });
    const revoke = openMotion(w, c.id, 'revokeIndependent', null, { personId: player });
    revoke.votes = { [PUBLIC]: 'yes' };
    advanceDays(w, 2);
    expect(seatOf(c, player)).toBeNull();
    expect(c.board!.chairId).toBeNull();
    expect(does(w, { c: 'deferItem', motionId: m.id })).toEqual(refused('notAllowed'));
    expect(does(w, { c: 'orderItems', companyId: c.id, motionIds: [m.id] })).toEqual(refused('notAllowed'));
  });
});

it('a new owner of the majority takes the seats, and the chair with them; what the Chair had begun goes on without them', () => {
  const { w, player } = world();
  // On a board so small that nine tenths of the shares leave no room for anybody else.
  const { c } = boarded(w, 2, 0, { stage: 'seed' });
  const pay = openMotion(w, c.id, 'ceoPay', null, { payM: 7 }, { atNextMeeting: true });
  does(w, { c: 'orderItems', companyId: c.id, motionIds: [pay.id] });
  transferShares(w, c.id, PUBLIC, mkFund(w).id, 0.9 * TOTAL);
  syncBoard(w, c);
  expect(seatOf(c, player)).toBeNull();
  expect(c.board!.chairId).not.toBe(player);
  expect(checkInvariants(w)).toEqual([]);
  expect(deferralOf(w, pay, player)).toBeNull();
  for (const cmd of [
    { c: 'deferItem', motionId: pay.id }, { c: 'orderItems', companyId: c.id, motionIds: [pay.id] },
    { c: 'leaveSeat', companyId: c.id, what: 'chair' }, { c: 'standForChair', companyId: c.id },
  ] as const) expect(does(w, cmd as Command)).toEqual(refused('notAllowed'));
  meet(w);
  expect(pay.status).toBe('passed');
});

describe('leaving', () => {
  it('the chair keeps the seat, and the game does not give it back unasked', () => {
    const { w, player } = world();
    const { c } = boarded(w, 2, 0);
    expect(does(w, { c: 'leaveSeat', companyId: c.id, what: 'chair' })).toEqual(OK);
    expect(c.board).toMatchObject({ chairId: null, chairSinceDay: null });
    expect(seatOf(c, player)).not.toBeNull();
    expect(does(w, { c: 'leaveSeat', companyId: c.id, what: 'chair' })).toEqual(refused('notAllowed'));
    meet(w, 'yes');
    expect(c.board!.chairId).not.toBeNull();
    expect(c.board!.chairId).not.toBe(player);
  });

  it('the seat of an independent stays vacant, and the chair goes with it', () => {
    const { w, player } = world();
    const { c } = boarded(w, 2, 0);
    expect(does(w, { c: 'leaveSeat', companyId: c.id, what: 'seat' })).toEqual(OK);
    expect(c.board!.seats).toHaveLength(2);
    expect(c.board!.chairId).toBeNull();
    expect(w.roles[player]).toBeUndefined();
    expect(does(w, { c: 'leaveSeat', companyId: c.id, what: 'seat' })).toEqual(refused('notAllowed'));
    expect(does(w, { c: 'leaveSeat', companyId: 999_999, what: 'seat' })).toEqual(refused('notFound'));
    expect(does(w, { c: 'leaveSeat', companyId: c.id, what: 'both' } as unknown as Command)).toEqual(refused('notAllowed'));
  });

  /** The player has 30% beside a fund with 30%: a seat each, by right. */
  function held() {
    const { w, player } = world();
    const boss = mkPerson(w).id;
    const c = mkCompany(w, { ceoId: boss, stage: 'growth' });
    issueShares(w, c.id, boss, 0.1 * TOTAL);
    issueShares(w, c.id, player, 0.3 * TOTAL);
    issueShares(w, c.id, mkFund(w).id, 0.3 * TOTAL);
    issueShares(w, c.id, PUBLIC, 0.3 * TOTAL);
    syncBoard(w, c, { direct: true });
    return { w, player, c };
  }

  it('a seat held by a stake goes to a delegate, who stays and votes with a mind of their own', () => {
    const { w, player, c } = held();
    const news = w.news.length;
    const size = c.board!.seats.length;
    expect(does(w, { c: 'leaveSeat', companyId: c.id, what: 'seat' })).toEqual(OK);
    expect(seatOf(c, player)).toBeNull();
    const delegate = c.board!.seats.find((seat) => seat.holderId === player)!;
    expect(delegate.kind).toBe('stake');
    expect(c.board!.seats).toHaveLength(size);
    // As many seats as before: nothing to tell.
    expect(w.news.slice(news).filter((n) => n.kind === 'seatChanged')).toEqual([]);
    advanceDays(w, 40);
    expect(seatOf(c, player)).toBeNull();
    const m = openMotion(w, c.id, 'ceoPay', null, { payM: 7 });
    advanceDay(w);
    expect(m.votes[delegate.personId]).toBe('yes');
  });

  it('during a vote the delegate says what the player had said, or else what they think themself', () => {
    for (const said of [true, false]) {
      const { w, player, c } = held();
      const m = openMotion(w, c.id, 'ceoPay', null, { payM: 7 });
      if (said) does(w, { c: 'castVote', motionId: m.id, vote: 'no' });
      // The votes of the others have been collected, and the player is still being asked.
      advanceDays(w, 2);
      if (m.status === 'open') {
        expect(does(w, { c: 'leaveSeat', companyId: c.id, what: 'seat' })).toEqual(OK);
        expect(m.votes[c.board!.seats.find((seat) => seat.holderId === player)!.personId]).toBe(said ? 'no' : 'yes');
        advanceDay(w);
        expect(m.status).not.toBe('open');
      } else expect(said).toBe(true);
    }
  });
});

describe('who would come', () => {
  it('asking for candidates ten times shows the same people and moves nothing', () => {
    const { w, player } = world();
    const { c } = boarded(w, 2, 0);
    for (let i = 0; i < 40; i++) free(w, i / 80);
    for (const post of ['ceo', 'finance', 'director'] as const) {
      const before = JSON.stringify(w);
      const found = candidatesFor(w, c, post, player);
      expect(found.length).toBeGreaterThan(0);
      expect(found.length).toBeLessThanOrEqual(w.pack.params.team.candidatesPerSearch);
      for (let i = 0; i < 10; i++) expect(candidatesFor(w, c, post, player)).toEqual(found);
      expect([...candidatesFor(w, c, post, WORLD)].sort()).toEqual([...found].sort());
      expect(JSON.stringify(w)).toBe(before);
      w.day += 1;
      expect(candidatesFor(w, c, post, player)).toEqual(found);
      w.day += 31;
      expect(candidatesFor(w, c, post, player)).not.toEqual(found);
      w.day -= 32;
    }
  });

  it('for the CEO, the executives of the company too; never who leads it, the player, the dead or who sits already', () => {
    const { w, player } = world();
    const { c, founder, others } = boarded(w, 2, 0);
    const [exec, dead] = [free(w), free(w)];
    hireExec(w, c, 'finance', exec, false);
    w.persons[dead]!.deathDay = w.day;
    insertAscending(w.talent, others[0]!);
    expect(candidatesFor(w, c, 'ceo', player)).toContain(exec);
    const all = [...candidatesFor(w, c, 'ceo', player), ...candidatesFor(w, c, 'director', player)];
    for (const id of [founder, player, dead]) expect(all).not.toContain(id);
    expect(candidatesFor(w, c, 'director', player)).toEqual([]);
  });

  it('the Chair names who has the free seat, in the name of the company; nobody else does', () => {
    const { w, player } = world();
    const { c } = boarded(w, 1, 0);
    const [known, stranger] = [free(w), mkPerson(w).id];
    const name = (personId: Id): Command => ({ c: 'proposeMotion', companyId: c.id, kind: 'appointIndependent', personId });
    expect(does(w, name(stranger))).toEqual(refused('notAllowed'));
    setChair(w, c, c.board!.seats[1]!.personId);
    expect(does(w, name(known))).toEqual(refused('notAllowed'));
    setChair(w, c, player);
    expect(does(w, name(known))).toEqual(OK);
    expect(only(w, c, 'appointIndependent')).toMatchObject({ proposerId: null, body: 'assembly', payload: { personId: known } });
    expect(does(w, name(known))).toEqual(refused('alreadyOpen'));
    advanceDays(w, w.pack.params.motionDays);
    expect(seatOf(c, known)).toMatchObject({ kind: 'independent' });
    expect(does(w, name(free(w)))).toEqual(refused('notAllowed'));
  });
});

describe('through whose eyes a company chooses its CEO', () => {
  it('never the player\'s: what they know of its executives changes nothing', () => {
    let differs = 0;
    for (let i = 0; i < 30; i++) {
      const { w, player } = world();
      w.seed = 1 + i;
      const { c } = boarded(w, 2, i % 2 === 0 ? 0 : undefined);
      transferShares(w, c.id, PUBLIC, player, 0.15 * TOTAL);
      for (const area of ['finance', 'operations', 'commercial', 'product'] as const) hireExec(w, c, area, free(w, 0.56), false);
      const looks = (eyes: Id) => {
        const execs = Object.values(c.execs).map((exec) => exec!.personId);
        const mid = (id: Id) => abilityStars(w, eyes, id, 'lead').low + abilityStars(w, eyes, id, 'lead').high;
        return execs.reduce((best, id) => (mid(id) > mid(best) || (mid(id) === mid(best) && id < best) ? id : best));
      };
      const directors = c.board!.seats.map((seat) => seat.personId).filter((id) => id !== player);
      const chosen = looks(directors[0]!);
      if (looks(player) !== chosen) differs += 1;
      expect(appointCeo(w, c, null, 'resigned').id, `seed ${w.seed}`).toBe(chosen);
    }
    // The player would have chosen otherwise more than once.
    expect(differs).toBeGreaterThan(5);
  });

  it('those of its largest shareholder run by the game, where nobody else sits on the board', () => {
    const { w, player } = world();
    const { c, founder } = boarded(w, 0, 0);
    transferShares(w, c.id, PUBLIC, player, 0.15 * TOTAL);
    const other = mkPerson(w).id;
    const [a, b] = [free(w, 0.56), free(w, 0.56)];
    hireExec(w, c, 'finance', a, false);
    hireExec(w, c, 'product', b, false);
    transferShares(w, c.id, founder, other, 0.09 * TOTAL);
    const look = (id: Id) => abilityStars(w, other, id, 'lead').low;
    expect(appointCeo(w, c, null, 'resigned').id).toBe(look(b) > look(a) ? b : a);
  });
});

describe('naming who should lead', () => {
  /** A board of three with the player, who holds no share, and a brilliant candidate for a poor CEO. */
  function named(over: Partial<Company> = {}) {
    const { w, player } = world();
    const { c, founder, others } = boarded(w, 2, undefined, { foundedDay: w.day - 3_000, ...over });
    c.ceoSinceDay = c.foundedDay;
    w.roles[founder]![0]!.sinceDay = c.foundedDay;
    setSkill(w.persons[founder]!, 0);
    const successor = free(w, 0.95);
    // The best would not come to a company like this: here anybody does.
    w.pack.params.team.appeal.slack = 1;
    const propose = () => does(w, { c: 'proposeMotion', companyId: c.id, kind: 'replaceCeo', personId: successor });
    return { w, player, c, founder, others, successor, propose };
  }
  const ceoNews = (w: World, c: Company) => w.news.filter((n) => n.kind === 'ceoChanged' && n.companyId === c.id);

  it('a director without a tenth may, and who does not sit there may not', () => {
    const { w, player, c, successor, propose } = named();
    expect(c.shares[player]).toBeUndefined();
    expect(successorBlock(w, c.id, player)).toBeNull();
    // Without a name it is the request of a shareholder, who needs a tenth.
    expect(does(w, { c: 'proposeMotion', companyId: c.id, kind: 'replaceCeo' })).toEqual(refused('notAllowed'));
    // Nor somebody who leads it already.
    expect(does(w, { c: 'proposeMotion', companyId: c.id, kind: 'replaceCeo', personId: c.ceoId })).toEqual(refused('notAllowed'));
    expect(propose()).toEqual(OK);
    expect(only(w, c, 'replaceCeo')).toMatchObject({ body: 'board', payload: { successorId: successor } });
    expect(propose()).toEqual(refused('alreadyOpen'));
    const { c: other } = boarded(w, 2);
    transferShares(w, other.id, PUBLIC, player, 0.15 * TOTAL);
    leaveSeat(w, other, player);
    expect(successorBlock(w, other.id, player)).toBe('belowThreshold');
    expect(does(w, { c: 'proposeMotion', companyId: other.id, kind: 'replaceCeo', personId: successor })).toEqual(refused('notAllowed'));
  });

  it('directors want somebody a star better even in good times, and not somebody like the one they have', () => {
    const { w, c, others, successor, founder, propose } = named();
    propose();
    const m = only(w, c, 'replaceCeo');
    const mid = (eyes: Id, id: Id) => {
      const { low, high } = abilityStars(w, eyes, id, 'lead');
      return (low + high) / 2;
    };
    for (const id of others) {
      expect(mid(id, successor) - mid(id, founder)).toBeGreaterThanOrEqual(1);
      expect(aiBoardVote(w, m, id)).toBe('yes');
      expect(aiBoardVote(w, { ...m, payload: { ceoId: founder } }, id)).toBe('no');
    }
    w.pack.params.team.board.betterCeoStars = 5;
    expect(others.map((id) => aiBoardVote(w, m, id))).toEqual(['no', 'no']);
  });

  it('is appointed, and nobody is told of a second choice', () => {
    const { w, c, successor, propose } = named();
    propose();
    meet(w, 'yes');
    expect(c.ceoId).toBe(successor);
    expect(ceoNews(w, c).map(({ data }) => data)).toEqual([{ name: expect.any(String), how: 'dismissed' }]);
  });

  it.each(['dead', 'hired elsewhere', 'too old'])('if %s by then, the company chooses as always, and the news says who was named', (what) => {
    const { w, c, founder, successor, propose } = named();
    const name = `${w.persons[successor]!.firstName} ${w.persons[successor]!.lastName}`;
    propose();
    const m = only(w, c, 'replaceCeo');
    advanceDays(w, m.votingFromDay - w.day);
    does(w, { c: 'castVote', motionId: m.id, vote: 'yes' });
    if (what === 'dead') {
      w.persons[successor]!.deathDay = w.day;
      buryDead(w, successor);
    } else if (what === 'too old') w.persons[successor]!.birthDay -= 80 * 365;
    else {
      const other = mkCompany(w, { ceoId: mkPerson(w).id });
      appointCeo(w, other, successor, 'dismissed');
    }
    expect(wouldLead(w, c, successor)).toBe(false);
    // The dead look like nothing any more: who had said yes has said it.
    for (const { personId } of c.board!.seats) m.votes[personId] = 'yes';
    advanceDays(w, 2);
    expect(m.status).toBe('passed');
    expect([founder, successor]).not.toContain(c.ceoId);
    expect(ceoNews(w, c).at(-1)!.data).toMatchObject({ how: 'dismissed', proposed: name });
    expect(checkInvariants(w)).toEqual([]);
  });

  it('comes to nothing if the CEO goes first, the company is closed, or nobody sits on the board any more', () => {
    const gone = named();
    gone.propose();
    appointCeo(gone.w, gone.c, null, 'resigned');
    expect(only(gone.w, gone.c, 'replaceCeo')).toMatchObject({ status: 'void', voidWhy: 'ceoChanged' });

    const closed = named();
    closed.propose();
    endCompany(closed.w, closed.c.id, 'liquidated');
    expect(only(closed.w, closed.c, 'replaceCeo')).toMatchObject({ status: 'void', voidWhy: 'companyEnded' });

    const left = named();
    left.propose();
    for (const { personId } of [...left.c.board!.seats]) leaveSeat(left.w, left.c, personId);
    advanceDay(left.w);
    expect(only(left.w, left.c, 'replaceCeo')).toMatchObject({ status: 'void', voidWhy: 'boardEmpty' });
    for (const { w } of [gone, closed, left]) expect(checkInvariants(w)).toEqual([]);
  });

  it('a save between naming and voting goes on the same', () => {
    const { w, propose, c, player } = named();
    fame(w, player, 0.9);
    does(w, { c: 'standForChair', companyId: c.id });
    propose();
    advanceDays(w, 20);
    const again = deserialize(serialize(w));
    for (const one of [w, again]) meet(one, 'yes');
    expect(serialize(again)).toBe(serialize(w));
    expect(w.companies[c.id]!.board!.chairId).toBe(w.playerId);
  });
});

describe('what the chair teaches', () => {
  it('counts from the day of the election, not from that of the seat', () => {
    const { w } = world();
    const { c, others } = boarded(w, 3, 1);
    const [first, late, never] = others as [Id, Id, Id];
    for (const id of others) w.persons[id]!.abilities = [...ABILITIES.map(() => 0.4), ...ABILITIES.map(() => 0.8)];
    const start = w.day;
    w.day = start + 358;
    setChair(w, c, late);
    w.day = start + 365;
    stepExperienceYear(w);
    const learnt = (id: Id) => abilityOf(w, id, 'lead').now - 0.4;
    expect(learnt(never)).toBeCloseTo(0.4 * 0.02, 9);
    expect(learnt(late)).toBeCloseTo(0.4 * (0.02 + 0.03 * 7 / 365), 4);
    expect(learnt(late)).toBeLessThan(0.0083);
    // The year of a seat is counted once, when it ends or the year does: by then the first is a plain director.
    expect(learnt(first)).toBeCloseTo(learnt(never), 9);
  });

  it('is counted too when the seat is left with the chair', () => {
    const { w, player } = world();
    const { c } = boarded(w, 2, 0);
    w.persons[player]!.abilities = [...ABILITIES.map(() => 0.4), ...ABILITIES.map(() => 0.8)];
    w.day += 73;
    does(w, { c: 'leaveSeat', companyId: c.id, what: 'seat' });
    expect(abilityOf(w, player, 'lead').now - 0.4).toBeCloseTo(0.4 * 0.05 / 5, 9);
  });

  it('a success is not of who came to the chair at the last minute', () => {
    const { w } = world();
    const { c, others } = boarded(w, 2, 1);
    const [early, late] = others as [Id, Id];
    for (const id of others) w.persons[id]!.abilities = [...ABILITIES.map(() => 0.4), ...ABILITIES.map(() => 0.5)];
    const since = w.day;
    const most = (id: Id) => abilityOf(w, id, 'lead').max;
    w.day += 3 * 365 + 1;
    const month = (i: number) => ({ ...grown, day: since + 30 * i, revenue: Math.round(1_000_000_00 * 1.06 ** i) });
    const grown = { employees: 1, costs: 0, profit: 0, valuation: 0 };
    c.history = Array.from({ length: 36 }, (_, i) => month(i)) as unknown as Company['history'];
    const copy = structuredClone(w);
    stepSuccessYear(copy);
    expect(abilityOf(copy, early, 'lead').max).toBeGreaterThan(0.5);
    setChair(w, c, late);
    stepSuccessYear(w);
    expect(most(late)).toBe(0.5);
  });
});

it('who has left a board has asked for nothing there', () => {
  const { w } = world();
  const { c, others } = boarded(w, 2, 0);
  const m = openMotion(w, c.id, 'course', null, { course: 2 }, { atNextMeeting: true });
  m.backers = [others[0]!];
  unseat(w, c, others[0]!);
  expect(m.backers).toEqual([]);
});
