/** Votes of a board: one head one vote, the Chair, meetings, and waiting for the player who sits there. */
import { describe, expect, it } from 'vitest';
import { grantInvestorRight, leaveSeat, seatIndependent, seatOf, setChair, syncBoard } from '../../src/engine/board';
import { dayFromIso, isoFromDay, nextQuarterStart } from '../../src/engine/calendar';
import { issueShares, transferShares } from '../../src/engine/captable';
import {
  addBacker, asksPlayer, awaitsPlayer, BOARD_KINDS, bodyOf, castVote, countVotes, decisiveVote, deferItem,
  openMotion, outcomeWithout, refreshAttention, votersOf, weightOf,
} from '../../src/engine/governance';
import { checkInvariants } from '../../src/engine/invariants';
import { transfer } from '../../src/engine/ledger';
import { endCompany } from '../../src/engine/lifecycle';
import { applyCommand } from '../../src/engine/player';
import { appointCeo, leaveAllPosts } from '../../src/engine/team';
import { advanceDay } from '../../src/engine/tick';
import { PUBLIC, WORLD } from '../../src/engine/types';
import type { Company, Id, Motion, MotionKind, World } from '../../src/engine/types';
import { companyView, decisionsView } from '../../src/engine/views';
import { mkBoard, mkCompany, mkFund, mkPerson, mkWorld, runDays, withPlayer } from './helpers';

const TOTAL = 100_000;
const yes = () => 'yes' as const;

/**
 * A company that is nobody's by a fifth (the founder who leads it has a tenth, the public
 * the rest), with a board of `n` new people who sit by nobody's right; `chair` is the
 * position of who chairs it.
 */
function boarded(w: World, n: number, o: { chair?: number; with?: Id[]; over?: Partial<Company> } = {}) {
  const founder = mkPerson(w).id;
  const c = mkCompany(w, { ceoId: founder, stage: 'growth', ...o.over });
  issueShares(w, c.id, founder, TOTAL / 10);
  issueShares(w, c.id, PUBLIC, TOTAL - TOTAL / 10);
  const directors = [...(o.with ?? []), ...Array.from({ length: n - (o.with?.length ?? 0) }, () => mkPerson(w).id)];
  mkBoard(w, c, directors, o.chair === undefined ? undefined : directors[o.chair]);
  return { c, founder, directors };
}

const item = (w: World, c: Company, kind: MotionKind = 'course', payload: Record<string, number> = { course: 0 }) =>
  openMotion(w, c.id, kind, null, payload);

describe('which body decides', () => {
  const OLD: MotionKind[] = ['acquisition', 'capitalIncrease', 'ipo', 'liquidation', 'seekSale', 'dividend', 'replaceCeo'];

  it('the board decides what moved to it, the assembly the rest', () => {
    const w = mkWorld(1);
    const { c } = boarded(w, 3);
    for (const kind of ['replaceCeo', 'dividend', 'capitalIncrease', 'course', 'ceoPay', 'electChair', 'acquire'] as const) {
      expect(bodyOf(w, c.id, kind), kind).toBe('board');
      expect(BOARD_KINDS).toContain(kind);
    }
    for (const kind of ['acquisition', 'ipo', 'liquidation', 'seekSale', 'appointIndependent', 'revokeIndependent'] as const) {
      expect(bodyOf(w, c.id, kind), kind).toBe('assembly');
    }
    const alone = mkCompany(w);
    for (const kind of OLD) expect(bodyOf(w, alone.id, kind), kind).toBe('assembly');
    for (const kind of ['course', 'ceoPay', 'electChair', 'acquire'] as const) {
      expect(() => openMotion(w, alone.id, kind, null, { course: 0 }), kind).toThrowError(/no board/);
    }
    expect(openMotion(w, alone.id, 'replaceCeo', null).body).toBe('assembly');
  });

  it('a board item needs a plain majority of heads, whatever the assembly would need', () => {
    const w = mkWorld(1);
    const { c } = boarded(w, 3);
    expect(item(w, c, 'capitalIncrease', { targetAmount: 1 })).toMatchObject({ body: 'board', threshold: 'simple' });
    expect(item(w, c, 'ipo', {})).toMatchObject({ body: 'assembly', threshold: 'twoThirds', order: 0 });
    expect(openMotion(w, mkCompany(w).id, 'capitalIncrease', null).threshold).toBe('twoThirds');
  });

  it('gives each kind its place in the order of the day', () => {
    const w = mkWorld(1);
    const { c } = boarded(w, 3);
    const order = (kind: MotionKind) => item(w, c, kind, {}).order;
    expect((['replaceCeo', 'electChair', 'capitalIncrease', 'acquire', 'course', 'ceoPay', 'dividend'] as const).map(order))
      .toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
});

describe('counting heads', () => {
  it('one head, one vote', () => {
    const w = mkWorld(1);
    const { c, directors } = boarded(w, 5);
    const [big, a, b, d] = directors as [Id, Id, Id, Id];
    issueShares(w, c.id, big, 9 * TOTAL);
    const m = item(w, c);
    expect(votersOf(w, m)).toEqual(directors.map((voterId) => ({ voterId, weight: 1 })));
    expect(weightOf(w, m, big)).toBe(1);
    castVote(w, m.id, big, 'no');
    castVote(w, m.id, a, 'yes');
    castVote(w, m.id, b, 'yes');
    expect(m.status).toBe('open');
    castVote(w, m.id, d, 'yes');
    expect(m.status).toBe('passed');
  });

  it('shares vote in the assembly as before', () => {
    const w = mkWorld(1);
    const { c, founder, directors } = boarded(w, 3);
    const m = item(w, c, 'seekSale', {});
    expect(votersOf(w, m)).toEqual([{ voterId: PUBLIC, weight: 90_000 }, { voterId: founder, weight: 10_000 }]);
    expect(weightOf(w, m, founder)).toBe(10_000);
    expect(weightOf(w, m, directors[0]!)).toBe(0);
    expect(() => castVote(w, m.id, directors[0]!, 'yes')).toThrowError(/no shares/);
  });

  it('only who sits may vote', () => {
    const w = mkWorld(1);
    const { c, founder } = boarded(w, 3);
    const m = item(w, c);
    expect(weightOf(w, m, founder)).toBe(0);
    expect(() => castVote(w, m.id, founder, 'yes')).toThrowError(/no seat/);
  });

  it('is settled by more than half of the seats taken, either way', () => {
    const w = mkWorld(1);
    const { c, directors } = boarded(w, 5);
    const m = item(w, c);
    castVote(w, m.id, directors[0]!, 'no');
    castVote(w, m.id, directors[1]!, 'no');
    expect(m.status).toBe('open');
    castVote(w, m.id, directors[2]!, 'no');
    expect(m.status).toBe('rejected');
  });

  it('the Chair breaks a tie', () => {
    const tie = (chair: number | undefined) => {
      const w = mkWorld(1);
      const { c, directors } = boarded(w, 4, { chair });
      const m = item(w, c);
      directors.forEach((id, i) => castVote(w, m.id, id, i < 2 ? 'yes' : 'no'));
      return { w, m };
    };
    expect(tie(0).m.status).toBe('passed');
    expect(tie(3).m.status).toBe('rejected');
    const { w, m } = tie(undefined);
    expect(m.status).toBe('open');
    expect(runDays(w, 13)).toEqual([]);
    expect(runDays(w, 1)).toEqual([m]);
    expect(m.status).toBe('rejected');
  });

  it('at the deadline the Chair decides a tie among those who voted, and no vote of theirs fails it', () => {
    const end = (chairVote: 'yes' | 'no' | null) => {
      const w = mkWorld(1);
      const { c, directors } = boarded(w, 5, { chair: 0 });
      const m = item(w, c);
      castVote(w, m.id, directors[1]!, 'yes');
      castVote(w, m.id, directors[2]!, 'no');
      if (chairVote !== null) {
        castVote(w, m.id, directors[0]!, chairVote);
        castVote(w, m.id, directors[3]!, chairVote === 'yes' ? 'no' : 'yes');
      }
      runDays(w, 14);
      return m.status;
    };
    expect(end('yes')).toBe('passed');
    expect(end('no')).toBe('rejected');
    expect(end(null)).toBe('rejected');
  });

  it('a majority of those who voted is enough at the deadline', () => {
    const w = mkWorld(1);
    const { c, directors } = boarded(w, 5);
    const m = item(w, c);
    castVote(w, m.id, directors[0]!, 'yes');
    runDays(w, 13);
    expect(m.status).toBe('open');
    runDays(w, 1);
    expect(m.status).toBe('passed');
  });

  // Until Task 9 a board with nobody on it rejected everything at the deadline, capital increases
  // included. Now it decides nothing: its matters are the shareholders', and what it was voting lapses.
  it('a board with nobody on it decides nothing: the shareholders do, and what it was voting lapses', () => {
    const w = mkWorld(1);
    const { c, founder } = boarded(w, 0);
    expect(bodyOf(w, c.id, 'capitalIncrease')).toBe('assembly');
    expect(() => item(w, c)).toThrowError(/no board/);
    const increase = item(w, c, 'capitalIncrease', { targetAmount: 1 });
    expect(increase).toMatchObject({ body: 'assembly', threshold: 'twoThirds' });
    castVote(w, increase.id, founder, 'yes');
    runDays(w, 14);
    expect(increase.status).toBe('passed');

    // The only director leaves while an item is open: it is cancelled, not rejected.
    const other = boarded(w, 1);
    const m = item(w, other.c);
    leaveSeat(w, other.c, other.directors[0]!);
    expect(runDays(w, 1, yes)).toEqual([]);
    expect(m.status).toBe('void');
    expect(other.c.pendingMotionIds).toEqual([]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('says whose vote decides, by heads', () => {
    const w = mkWorld(1);
    const { c, directors } = boarded(w, 5);
    const [a, b, d, e, f] = directors as [Id, Id, Id, Id, Id];
    const m = item(w, c);
    castVote(w, m.id, a, 'yes');
    castVote(w, m.id, b, 'yes');
    expect(decisiveVote(w, m, d)).toBe('yes');
    castVote(w, m.id, d, 'no');
    castVote(w, m.id, e, 'no');
    expect(decisiveVote(w, m, f)).toBe('both');
    expect(outcomeWithout(w, m, f)).toBeNull();
    expect(decisiveVote(w, m, mkPerson(w).id)).toBeNull();
    castVote(w, m.id, d, 'yes');
    expect(m.status).toBe('passed');
    expect(outcomeWithout(w, m, f)).toBeNull();
  });
});

describe('meetings', () => {
  const on = (w: World, iso: string) => (w.day = dayFromIso(iso));

  it('knows when the next quarter starts', () => {
    const next = (iso: string) => isoFromDay(nextQuarterStart(dayFromIso(iso)));
    expect(next('2027-02-10')).toBe('2027-04-01');
    expect(next('2027-03-31')).toBe('2027-04-01');
    expect(next('2027-04-01')).toBe('2027-07-01');
    expect(next('2027-12-15')).toBe('2028-01-01');
  });

  it('waits for the meeting', () => {
    const w = mkWorld(1);
    const { c, directors } = boarded(w, 3);
    on(w, '2027-02-10');
    const m = openMotion(w, c.id, 'course', null, { course: 0 }, { atNextMeeting: true });
    expect(isoFromDay(m.votingFromDay)).toBe('2027-04-01');
    expect(isoFromDay(m.deadlineDay)).toBe('2027-04-15');
    expect(m.openedDay).toBe(w.day);
    expect(() => castVote(w, m.id, directors[0]!, 'yes')).toThrowError(/before/);
    const asked: string[] = [];
    while (m.status === 'open' && w.day < m.deadlineDay) {
      runDays(w, 1, () => {
        asked.push(isoFromDay(w.day));
        return null;
      });
      if (isoFromDay(w.day) === '2027-03-31') expect(() => castVote(w, m.id, directors[0]!, 'yes')).toThrowError(/before/);
      if (isoFromDay(w.day) === '2027-04-01') expect(() => castVote(w, m.id, directors[0]!, 'yes')).not.toThrow();
    }
    // The two who had not voted, on the day after the meeting opens.
    expect(asked).toEqual(['2027-04-02', '2027-04-02']);
    expect(m.status).toBe('passed');
    expect(isoFromDay(w.day)).toBe('2027-04-15');
  });

  it('the shareholders have no meetings to wait for', () => {
    const w = mkWorld(1);
    const { c } = boarded(w, 3);
    on(w, '2027-02-10');
    const m = openMotion(w, c.id, 'seekSale', null, {}, { atNextMeeting: true });
    expect(m).toMatchObject({ body: 'assembly', votingFromDay: w.day, deadlineDay: w.day + 14 });
  });

  it('the Chair may put an item off once, by one meeting', () => {
    const w = mkWorld(1);
    const { c, directors } = boarded(w, 5, { chair: 0 });
    on(w, '2027-02-10');
    const m = openMotion(w, c.id, 'dividend', directors[4]!, { total: 1 }, { atNextMeeting: true });
    on(w, '2027-04-01');
    castVote(w, m.id, directors[1]!, 'yes');
    expect(deferItem(w, m.id, directors[1]!)).toBe('notChair');
    expect(deferItem(w, m.id, mkPerson(w).id)).toBe('notChair');
    expect(m.deferredOnce).toBe(false);
    expect(deferItem(w, m.id, directors[0]!)).toBe('ok');
    expect(m).toMatchObject({ deferredOnce: true, votes: {}, status: 'open' });
    expect(isoFromDay(m.votingFromDay)).toBe('2027-07-01');
    expect(isoFromDay(m.deadlineDay)).toBe('2027-07-15');
    expect(deferItem(w, m.id, directors[0]!)).toBe('alreadyDeferred');
    expect(deferItem(w, m.id, directors[1]!)).toBe('notChair');
    // Nobody is asked, and nothing is decided, until the meeting it was put off to.
    const asked: string[] = [];
    runDays(w, 105, () => {
      asked.push(isoFromDay(w.day));
      return 'yes';
    });
    expect(asked).toEqual(Array.from({ length: 5 }, () => '2027-07-02'));
    expect(m.status).toBe('passed');
    expect(m.result).toBeUndefined();
  });

  it('cannot be put off once the voting has gone on for a day', () => {
    const w = mkWorld(1);
    const { c, directors } = boarded(w, 5, { chair: 0 });
    const m = item(w, c);
    w.day += 1;
    expect(deferItem(w, m.id, directors[0]!)).toBe('tooLate');
    expect(m.deferredOnce).toBe(false);
  });

  it('cannot put off what most directors asked for, nor a change of CEO or of Chair', () => {
    const w = mkWorld(1);
    const { c, directors } = boarded(w, 5, { chair: 0 });
    const chair = directors[0]!;
    const m = item(w, c);
    addBacker(w, m.id, directors[3]!);
    addBacker(w, m.id, directors[1]!);
    addBacker(w, m.id, directors[3]!);
    expect(m.backers).toEqual([directors[1], directors[3]]);
    expect(() => addBacker(w, m.id, mkPerson(w).id)).toThrowError(/no seat/);
    addBacker(w, m.id, directors[2]!);
    expect(deferItem(w, m.id, chair)).toBe('protected');
    expect(m).toMatchObject({ deferredOnce: false, votingFromDay: w.day });
    expect(deferItem(w, item(w, c, 'replaceCeo', {}).id, chair)).toBe('protected');
    expect(deferItem(w, item(w, c, 'electChair', { personId: directors[1]! }).id, chair)).toBe('protected');
    // Nor the money the company itself asks for: it is short of it, and a quarter is long.
    expect(deferItem(w, item(w, c, 'capitalIncrease', { targetAmount: 1 }).id, chair)).toBe('protected');
    // Two of five are not most of them.
    const other = item(w, c, 'dividend', { total: 1 });
    addBacker(w, other.id, directors[1]!);
    addBacker(w, other.id, directors[2]!);
    expect(deferItem(w, other.id, chair)).toBe('ok');
  });

  it('refuses to put off what is not an open item of a board', () => {
    const w = mkWorld(1);
    const { c, directors } = boarded(w, 3, { chair: 0 });
    expect(() => deferItem(w, 999, directors[0]!)).toThrowError(/unknown motion/);
    expect(() => deferItem(w, item(w, c, 'seekSale', {}).id, directors[0]!)).toThrowError(/not an item of a board/);
    const m = item(w, c);
    directors.slice(0, 2).forEach((id) => castVote(w, m.id, id, 'yes'));
    expect(() => deferItem(w, m.id, directors[0]!)).toThrowError(/not open/);
    expect(() => addBacker(w, m.id, directors[0]!)).toThrowError(/not open/);
  });
});

describe('the player and a board', () => {
  /** The player holds half a per cent and the seat won in a round; the founder's four rights fill the rest. */
  function withInvestorSeat() {
    const w = withPlayer('medium');
    const player = w.playerId!;
    const founder = mkPerson(w).id;
    const c = mkCompany(w, { ceoId: founder });
    issueShares(w, c.id, founder, TOTAL - 500);
    w.day += 1;
    issueShares(w, c.id, player, 500);
    grantInvestorRight(w, c, player, 1, 500);
    syncBoard(w, c);
    const others = c.board!.seats.map((seat) => seat.personId).filter((id) => id !== player);
    return { w, player, c, others };
  }
  const othersSayYes = (w: World) => (_: Motion, voterId: Id) => (voterId === w.playerId ? null : 'yes' as const);

  it('waits for the player who sits there, up to the deadline', () => {
    const { w, player, c, others } = withInvestorSeat();
    expect(seatOf(c, player)).toMatchObject({ kind: 'investor', holderId: player });
    expect(others).toHaveLength(4);
    expect(c.shares[player]! / c.sharesOutstanding).toBeLessThan(w.settings.pauseThreshold);
    const m = item(w, c);
    expect(awaitsPlayer(w, m)).toBe(true);
    expect(asksPlayer(w, m)).toBe(true);
    expect(w.attention.motionIds).toEqual([m.id]);
    expect(checkInvariants(w)).toEqual([]);
    runDays(w, 1, othersSayYes(w));
    expect(countVotes(w, m, player)).toEqual({ yes: 4, no: 0, outstanding: 5, playerShares: 1 });
    expect(outcomeWithout(w, m, player)).toBe('passed');
    runDays(w, 12, othersSayYes(w));
    expect(m.status).toBe('open');
    expect(w.attention.motionIds).toEqual([m.id]);
    expect(checkInvariants(w)).toEqual([]);
    expect(runDays(w, 1, othersSayYes(w))).toEqual([m]);
    expect(m.status).toBe('passed');
    expect(m.result).toEqual({ day: w.day, yes: 4, no: 0, outstanding: 5, playerShares: 1 });

    const again = item(w, c);
    runDays(w, 1, othersSayYes(w));
    expect(again.status).toBe('open');
    expect(applyCommand(w, { c: 'castVote', motionId: again.id, vote: 'no' })).toEqual({ ok: true });
    expect(again.status).toBe('passed');
    expect(again.result).toMatchObject({ yes: 4, no: 1, outstanding: 5, playerShares: 1 });
    expect(w.attention.motionIds).toEqual([]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('does not wait for a shareholder who has no seat', () => {
    const w = withPlayer('medium');
    const player = w.playerId!;
    const { c } = boarded(w, 3);
    issueShares(w, c.id, player, 45_000);
    expect(c.shares[player]! / c.sharesOutstanding).toBeGreaterThan(0.3);
    const m = item(w, c);
    expect(awaitsPlayer(w, m)).toBe(false);
    expect(asksPlayer(w, m)).toBe(false);
    expect(w.attention.motionIds).toEqual([]);
    refreshAttention(w);
    expect(w.attention.motionIds).toEqual([]);
    expect(applyCommand(w, { c: 'castVote', motionId: m.id, vote: 'no' })).toEqual({ ok: false, error: 'notAllowed' });
    expect(m.votes).toEqual({});
    // Not theirs to see either: a board is a room.
    expect(companyView(w, player, c.id).openMotions).toEqual([]);
    expect([decisionsView(w, player).open, decisionsView(w, player).board]).toEqual([[], []]);
    runDays(w, 1, yes);
    expect(m.status).toBe('passed');
    // Once decided, a shareholder is told how it ended, and nothing of how it went.
    expect(decisionsView(w, player).recent).toMatchObject([{ id: m.id, status: 'passed', seats: null, heads: null, yesShare: 0, boardVotes: null, summary: {} }]);
    // In the assembly of the same company they are asked as ever.
    const sale = item(w, c, 'seekSale', {});
    expect([awaitsPlayer(w, sale), asksPlayer(w, sale)]).toEqual([true, true]);
    expect(companyView(w, player, c.id).openMotions.map((v) => v.id)).toEqual([sale.id]);
  });

  it('is not waited for before the meeting, nor asked twice', () => {
    const w = withPlayer('medium');
    const player = w.playerId!;
    const { c } = boarded(w, 3, { with: [player] });
    w.day = dayFromIso('2027-02-10');
    const m = openMotion(w, c.id, 'course', null, { course: 0 }, { atNextMeeting: true });
    expect(awaitsPlayer(w, m)).toBe(false);
    expect(w.attention.motionIds).toEqual([]);
    expect(applyCommand(w, { c: 'castVote', motionId: m.id, vote: 'yes' })).toEqual({ ok: false, error: 'notAllowed' });
    w.day = m.votingFromDay;
    refreshAttention(w);
    expect(awaitsPlayer(w, m)).toBe(true);
    expect(w.attention.motionIds).toEqual([m.id]);
    expect(applyCommand(w, { c: 'castVote', motionId: m.id, vote: 'yes' })).toEqual({ ok: true });
    expect(awaitsPlayer(w, m)).toBe(false);
    expect(w.attention.motionIds).toEqual([]);
  });

  it('lists what waits in a company where the player sits without a share', () => {
    const w = withPlayer('medium');
    const player = w.playerId!;
    const { c } = boarded(w, 3, { with: [player] });
    const m = item(w, c);
    const sale = item(w, c, 'seekSale', {});
    refreshAttention(w);
    expect(w.attention.motionIds).toEqual([m.id]);
    expect(awaitsPlayer(w, sale)).toBe(false);
    expect(checkInvariants(w)).toEqual([]);
    // An item of a board is listed apart from the votes of the shareholders; the stake is the part of the shares, none here.
    expect(decisionsView(w, player).open).toEqual([]);
    const view = decisionsView(w, player).board;
    expect(view.map((v) => v.id)).toEqual([m.id]);
    expect(view[0]).toMatchObject({ waitsForMe: true, myStake: 0, myVotes: 1, seats: 3, yesShare: 0, myVoteDecides: null });
  });

  it('a director who leaves mid-vote no longer counts', () => {
    const w = withPlayer('medium');
    const player = w.playerId!;
    const { c, directors } = boarded(w, 5, { with: [player] });
    const [, a, b, d, e] = directors as [Id, Id, Id, Id, Id];
    const m = item(w, c);
    castVote(w, m.id, a, 'yes');
    castVote(w, m.id, b, 'yes');
    castVote(w, m.id, d, 'no');
    castVote(w, m.id, e, 'no');
    expect(m.status).toBe('open');
    leaveAllPosts(w, a, 'died');
    expect(m.votes).toEqual({ [b]: 'yes', [d]: 'no', [e]: 'no' });
    expect(countVotes(w, m, player)).toEqual({ yes: 1, no: 2, outstanding: 4, playerShares: 1 });
    expect(checkInvariants(w)).toEqual([]);
    // Two of four are not more than half: it still waits for the player.
    runDays(w, 13);
    expect(m.status).toBe('open');
    runDays(w, 1);
    expect(m.status).toBe('rejected');
    expect(m.result).toMatchObject({ yes: 1, no: 2, outstanding: 4 });
    refreshAttention(w);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('counts only who sits, whatever the votes say', () => {
    const w = mkWorld(1);
    const { c, directors } = boarded(w, 3);
    const m = item(w, c);
    m.votes[mkPerson(w).id] = 'yes';
    m.votes[mkPerson(w).id] = 'yes';
    castVote(w, m.id, directors[0]!, 'no');
    expect(countVotes(w, m, directors[0]!)).toEqual({ yes: 0, no: 1, outstanding: 3, playerShares: 1 });
    expect(m.status).toBe('open');
  });

  it('who leaves is no longer among those who asked for an item', () => {
    const w = mkWorld(1);
    const { c, directors } = boarded(w, 5, { chair: 0 });
    const m = item(w, c);
    for (const id of directors.slice(1, 4)) addBacker(w, m.id, id);
    leaveSeat(w, c, directors[1]!);
    expect(m.backers).toEqual([directors[2], directors[3]]);
    // Two of the four left are not most of them.
    expect(deferItem(w, m.id, directors[0]!)).toBe('ok');
  });

  it('ends with the company', () => {
    const w = withPlayer('medium');
    const { c } = boarded(w, 3, { with: [w.playerId!] });
    const m = item(w, c);
    expect(w.attention.motionIds).toEqual([m.id]);
    endCompany(w, c.id, 'liquidated');
    refreshAttention(w);
    expect(m.status).toBe('void');
    expect(w.attention.motionIds).toEqual([]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('counts the seats held in somebody\'s right as theirs', () => {
    const w = mkWorld(1);
    const founder = mkPerson(w).id;
    const c = mkCompany(w, { ceoId: founder });
    const fund = mkFund(w).id;
    // Half of the company, which gives no majority.
    issueShares(w, c.id, founder, 50_000);
    w.day += 1;
    issueShares(w, c.id, fund, 45_000);
    issueShares(w, c.id, mkPerson(w).id, 5_000);
    syncBoard(w, c);
    const m = item(w, c);
    expect(countVotes(w, m, fund)).toMatchObject({ outstanding: 4, playerShares: 2 });
    expect(countVotes(w, m, founder)).toMatchObject({ playerShares: 2 });
    expect(weightOf(w, m, fund)).toBe(0);
  });
});

describe('a vote about somebody lapses when they go (R66)', () => {
  it('names the CEO whose pay is voted, and is void once another leads', () => {
    const w = mkWorld(1);
    const { c, founder, directors } = boarded(w, 3);
    const m = item(w, c, 'ceoPay', { payM: 5_000_00 });
    expect(m.payload).toEqual({ ceoId: founder, payM: 5_000_00 });
    castVote(w, m.id, directors[0]!, 'yes');
    appointCeo(w, c, null, 'resigned');
    expect(m.status).toBe('void');
    expect(c.pendingMotionIds).toEqual([]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('is void once who would chair no longer sits', () => {
    const w = mkWorld(1);
    const { c, directors } = boarded(w, 4);
    const m = item(w, c, 'electChair', { personId: directors[1]! });
    const other = item(w, c);
    castVote(w, m.id, directors[0]!, 'yes');
    leaveSeat(w, c, directors[2]!);
    expect(m.status).toBe('open');
    leaveSeat(w, c, directors[1]!);
    expect(m.status).toBe('void');
    expect(other.status).toBe('open');
    expect(c.pendingMotionIds).toEqual([other.id]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('also when it had passed and was not carried out yet', () => {
    const w = mkWorld(1);
    const { c, directors } = boarded(w, 3);
    const m = item(w, c, 'electChair', { personId: directors[1]! });
    castVote(w, m.id, directors[0]!, 'yes');
    castVote(w, m.id, directors[2]!, 'yes');
    expect(m.status).toBe('passed');
    leaveSeat(w, c, directors[1]!);
    expect(m.status).toBe('void');
    expect(runDays(w, 1)).toEqual([]);
  });
});

describe('the day of a world', () => {
  /** A mature company with cash, whose board of three has passed a dividend and then a change of CEO. */
  function meeting(w: World) {
    const { c, founder, directors } = boarded(w, 3, { chair: 0, over: { stage: 'mature' } });
    transfer(w, WORLD, c.id, 10_000_000_00, 'seed');
    const dividend = item(w, c, 'dividend', { total: 1_000_000_00 });
    const sale = item(w, c, 'seekSale', {});
    const ceo = item(w, c, 'replaceCeo', {});
    for (const m of [dividend, ceo]) directors.slice(0, 2).forEach((id) => castVote(w, m.id, id, 'yes'));
    castVote(w, sale.id, PUBLIC, 'yes');
    return { c, founder, dividend, sale, ceo };
  }

  it('applies the items of one meeting in the Chair\'s order', () => {
    const w = mkWorld(1);
    const { c, founder, dividend, sale, ceo } = meeting(w);
    expect([dividend.id, sale.id, ceo.id]).toEqual([...[dividend.id, sale.id, ceo.id]].sort((a, b) => a - b));
    expect([dividend.status, sale.status, ceo.status]).toEqual(['passed', 'passed', 'passed']);
    advanceDay(w);
    expect(c.ceoId).not.toBe(founder);
    expect(c.seekingSaleUntil).not.toBeNull();
    const told = w.news.filter((n) => n.companyId === c.id && (n.kind === 'ceoChanged' || n.kind === 'dividend'));
    expect(told.map((n) => n.kind)).toEqual(['ceoChanged', 'dividend']);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('applies the items of different companies, and those of the shareholders, by age', () => {
    const w = mkWorld(1);
    const first = meeting(w);
    const second = meeting(w);
    advanceDay(w);
    const told = w.news.filter((n) => n.kind === 'ceoChanged' || n.kind === 'dividend').map((n) => [n.companyId, n.kind]);
    expect(told).toEqual([
      [first.c.id, 'ceoChanged'], [first.c.id, 'dividend'], [second.c.id, 'ceoChanged'], [second.c.id, 'dividend'],
    ]);
  });

  it('a seat held in a holder\'s right votes as the holder would, and a delegate of the player waits for them', () => {
    const w = withPlayer('medium');
    const player = w.playerId!;
    const founder = mkPerson(w, { skill: 0.9 }).id;
    const c = mkCompany(w, { ceoId: founder, stage: 'mature' });
    // Half of the company, which gives no majority.
    issueShares(w, c.id, founder, 50_000);
    w.day += 1;
    issueShares(w, c.id, player, 45_000);
    issueShares(w, c.id, mkPerson(w).id, 5_000);
    syncBoard(w, c);
    const mine = c.board!.seats.filter((seat) => seat.holderId === player).map((seat) => seat.personId);
    expect(mine).toHaveLength(2);
    transfer(w, WORLD, c.id, 10_000_000_00, 'seed');
    const m = item(w, c, 'dividend', { total: 1_000_000_00 });
    advanceDay(w);
    // The founder and their delegate have said yes; the player's delegate says nothing before the player.
    expect(Object.keys(m.votes).map(Number).sort((a, b) => a - b))
      .toEqual(c.board!.seats.filter((seat) => seat.holderId === founder).map((seat) => seat.personId).sort((a, b) => a - b));
    expect(Object.values(m.votes)).toEqual(['yes', 'yes']);
    expect(m.status).toBe('open');
    expect(w.attention.motionIds).toEqual([m.id]);
    expect(checkInvariants(w)).toEqual([]);
  });
});

describe('a board that is voting keeps its seats', () => {
  /**
   * A founder with 30%, a fund with a share more and the player with a share less than
   * 40%: one seat each, and two independents, the second of whom chairs. An item is
   * open: the founder and the Chair for it, the fund and the other independent against.
   */
  function splitBoard() {
    const w = withPlayer('medium');
    const player = w.playerId!;
    const founder = mkPerson(w).id;
    const c = mkCompany(w, { ceoId: founder, stage: 'growth' });
    const fund = mkFund(w).id;
    issueShares(w, c.id, founder, 30_000);
    w.day += 1;
    issueShares(w, c.id, fund, 30_001);
    issueShares(w, c.id, player, 39_999);
    syncBoard(w, c);
    const [plain, chair] = [mkPerson(w).id, mkPerson(w).id];
    expect([seatIndependent(w, c, plain), seatIndependent(w, c, chair), setChair(w, c, chair)]).toEqual([true, true, true]);
    const delegate = c.board!.seats.find((seat) => seat.holderId === fund)!.personId;
    const m = item(w, c);
    castVote(w, m.id, founder, 'yes');
    castVote(w, m.id, chair, 'yes');
    castVote(w, m.id, delegate, 'no');
    castVote(w, m.id, plain, 'no');
    const move = (from: Id, to: Id) => {
      transferShares(w, c.id, from, to, 1);
      syncBoard(w, c);
    };
    return { w, player, c, fund, plain, chair, m, move };
  }
  const state = (c: Company, m: Motion) => JSON.stringify([c.board, m.votes]);

  it('crossing a fifth and back during a vote sends nobody away, and leaves the bar where it was', () => {
    const { w, player, c, fund, m, move } = splitBoard();
    const before = state(c, m);
    expect(c.board!.seats).toHaveLength(5);
    move(fund, player);
    expect(c.shares[player]).toBe(40_000);
    expect(state(c, m)).toBe(before);
    move(player, fund);
    expect(state(c, m)).toBe(before);
    for (let i = 0; i < 10; i++) {
      move(fund, player);
      move(player, fund);
    }
    expect(state(c, m)).toBe(before);
    expect(countVotes(w, m, player)).toEqual({ yes: 2, no: 2, outstanding: 5, playerShares: 1 });
    expect(w.news.filter((n) => n.kind === 'seatChanged')).toHaveLength(1);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('gives the second seat once the vote has closed', () => {
    const { w, player, c, fund, plain, chair, m, move } = splitBoard();
    move(fund, player);
    expect(applyCommand(w, { c: 'castVote', motionId: m.id, vote: 'yes' })).toEqual({ ok: true });
    expect(m.status).toBe('passed');
    advanceDay(w);
    expect(c.board!.seats.filter((seat) => seat.holderId === player)).toHaveLength(2);
    expect(c.board!.seats).toHaveLength(5);
    expect([seatOf(c, plain), seatOf(c, chair)].filter((seat) => seat !== null)).toHaveLength(1);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('the player who loses the right to a seat leaves it at once, vote or no vote', () => {
    const { w, player, c, fund, m } = splitBoard();
    transferShares(w, c.id, player, fund, 20_000);
    syncBoard(w, c);
    expect(seatOf(c, player)).toBeNull();
    expect(awaitsPlayer(w, m)).toBe(false);
    // The fund's second right waits for the vote to close, though a seat is vacant now (ruling R70:
    // while a board votes no seat is taken; until then the fund took the seat the player had left).
    expect(c.board!.seats.filter((seat) => seat.holderId === fund)).toHaveLength(1);
    expect(c.board!.seats).toHaveLength(4);
    // A command of the player ends by listing again what waits for them.
    refreshAttention(w);
    expect(w.attention.motionIds).toEqual([]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('an item that waits for its meeting does not hold the board still', () => {
    const { w, player, c, fund, m, move } = splitBoard();
    m.votes = {};
    m.votingFromDay = w.day + 30;
    m.deadlineDay = m.votingFromDay + 14;
    move(fund, player);
    expect(c.board!.seats.filter((seat) => seat.holderId === player)).toHaveLength(2);
  });
});

describe('while a board votes its composition is frozen (ruling R70)', () => {
  it('a share bought on the market takes no seat from who has voted: the seat comes when the vote closes', () => {
    const w = withPlayer('large');
    const player = w.playerId!;
    transfer(w, WORLD, player, 1_000_000_00, 'seed');
    const [a, b] = [mkPerson(w).id, mkPerson(w).id];
    const fund = mkFund(w).id;
    const c = mkCompany(w, { ceoId: a, stage: 'early', listed: true, price: 100 });
    w.pack.params.listedDailyVolumeCap = 1;
    issueShares(w, c.id, a, 35_000);
    issueShares(w, c.id, b, 22_000);
    issueShares(w, c.id, fund, 10_000);
    issueShares(w, c.id, player, 19_999);
    issueShares(w, c.id, PUBLIC, 13_001);
    grantInvestorRight(w, c, fund, 0, 10_000);
    syncBoard(w, c);
    expect(c.board!.seats.map((seat) => seat.holderId)).toEqual([a, b, fund]);
    const delegate = c.board!.seats[2]!.personId;
    const m = item(w, c);
    castVote(w, m.id, a, 'yes');
    castVote(w, m.id, delegate, 'no');
    const before = JSON.stringify([c.board!.seats, m.votes]);

    // One share makes a fifth: a right stronger than the fund's, which before this rule lost its seat and its vote.
    expect(applyCommand(w, { c: 'tradeListed', companyId: c.id, side: 'buy', shares: 1 })).toEqual({ ok: true });
    expect(c.shares[player]).toBe(20_000);
    expect(JSON.stringify([c.board!.seats, m.votes])).toBe(before);
    expect(seatOf(c, player)).toBeNull();
    expect(checkInvariants(w)).toEqual([]);

    castVote(w, m.id, b, 'no');
    expect(m.status).toBe('rejected');
    expect(m.votes[delegate]).toBe('no');
    advanceDay(w);
    // The vote has closed: the board follows the shares, and is one larger for the new right.
    expect(seatOf(c, player)).toMatchObject({ kind: 'stake', holderId: player });
    expect(c.board!.seats.map((seat) => seat.holderId)).toEqual([a, b, fund, player]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('a share bought from a director who voted against does not take their vote away', () => {
    const w = withPlayer('large');
    const player = w.playerId!;
    transfer(w, WORLD, player, 1_000_000_000_00, 'seed');
    const [a, x, i1, i2] = [mkPerson(w).id, mkPerson(w).id, mkPerson(w).id, mkPerson(w).id];
    const c = mkCompany(w, { ceoId: a, stage: 'growth' });
    issueShares(w, c.id, a, 25_000);
    issueShares(w, c.id, x, 20_000);
    issueShares(w, c.id, player, 25_000);
    issueShares(w, c.id, PUBLIC, 30_000);
    syncBoard(w, c);
    expect([seatIndependent(w, c, i1), seatIndependent(w, c, i2), setChair(w, c, i1)]).toEqual([true, true, true]);
    const m = item(w, c);
    castVote(w, m.id, a, 'no');
    castVote(w, m.id, x, 'no');
    castVote(w, m.id, i2, 'no');
    castVote(w, m.id, i1, 'yes');
    // Three against, the Chair for, the player to vote: without X's head it would be two against two,
    // and the Chair's vote would carry it.
    const offer = { c: 'offerBuyPrivate', companyId: c.id, sellerId: x, shares: 1, pricePerShare: 1_000_00 } as const;
    expect(applyCommand(w, offer)).toEqual({ ok: true });
    for (let day = 0; day < 12 && c.shares[x] === 20_000; day++) advanceDay(w);
    expect(c.shares[x]).toBe(19_999);
    expect(m.status).toBe('open');
    expect(seatOf(c, x)).not.toBeNull();
    expect(m.votes[x]).toBe('no');
    expect(c.board!.seats).toHaveLength(5);
    expect(checkInvariants(w)).toEqual([]);
    expect(applyCommand(w, { c: 'castVote', motionId: m.id, vote: 'yes' })).toEqual({ ok: true });
    expect(m.status).toBe('rejected');
    // The vote is closed: the board follows the shares within the same command, so that the
    // game can be saved at once. X, below a fifth, leaves it now.
    expect(checkInvariants(w)).toEqual([]);
    expect(seatOf(c, x)).toBeNull();
    advanceDay(w);
    expect(seatOf(c, x)).toBeNull();
    expect(checkInvariants(w)).toEqual([]);
  });

  it('a holder run by the game who sells keeps the seat until the vote closes; who dies leaves at once', () => {
    const w = mkWorld(1);
    const [a, x, buyer] = [mkPerson(w).id, mkPerson(w).id, mkPerson(w).id];
    const c = mkCompany(w, { ceoId: a, stage: 'early' });
    issueShares(w, c.id, a, 50_000);
    issueShares(w, c.id, x, 30_000);
    issueShares(w, c.id, PUBLIC, 20_000);
    syncBoard(w, c);
    const m = item(w, c);
    castVote(w, m.id, x, 'no');
    transferShares(w, c.id, x, buyer, 25_000);
    syncBoard(w, c);
    expect(seatOf(c, x)).not.toBeNull();
    expect(seatOf(c, buyer)).toBeNull();
    expect(m.votes[x]).toBe('no');
    expect(checkInvariants(w)).toEqual([]);
    leaveAllPosts(w, x, 'died');
    expect(seatOf(c, x)).toBeNull();
    expect(m.votes[x]).toBeUndefined();
    // Nobody takes the seat left vacant while the vote is on.
    expect(seatOf(c, buyer)).toBeNull();
  });

  it('a vote cancelled with the CEO it was about frees the board the same day', () => {
    const w = mkWorld(1);
    const [a, x, buyer] = [mkPerson(w).id, mkPerson(w).id, mkPerson(w).id];
    const c = mkCompany(w, { ceoId: a, stage: 'early' });
    issueShares(w, c.id, a, 50_000);
    issueShares(w, c.id, x, 30_000);
    issueShares(w, c.id, PUBLIC, 20_000);
    syncBoard(w, c);
    const m = item(w, c, 'replaceCeo', {});
    transferShares(w, c.id, x, buyer, 25_000);
    syncBoard(w, c);
    expect(seatOf(c, buyer)).toBeNull();
    appointCeo(w, c, null, 'resigned');
    expect(m).toMatchObject({ status: 'void', voidWhy: 'ceoChanged' });
    expect(seatOf(c, buyer)).not.toBeNull();
    expect(seatOf(c, x)).toBeNull();
    expect(checkInvariants(w)).toEqual([]);
  });

  it('a vote for a Chair cancelled because the candidate left frees the board that day, and says why', () => {
    const w = mkWorld(1);
    const { c, directors } = boarded(w, 3, { over: { stage: 'early' } });
    const buyer = mkPerson(w).id;
    const m = item(w, c, 'electChair', { personId: directors[0]! });
    transferShares(w, c.id, PUBLIC, buyer, 30_000);
    syncBoard(w, c);
    expect(seatOf(c, buyer)).toBeNull();
    leaveAllPosts(w, directors[0]!, 'resigned');
    expect(m).toMatchObject({ status: 'void', voidWhy: 'candidateGone' });
    expect(seatOf(c, buyer)).not.toBeNull();
    expect(checkInvariants(w)).toEqual([]);
  });
});

describe('putting an item off before its meeting (ruling R70)', () => {
  it('still moves it by one meeting from the one it was due at', () => {
    const w = mkWorld(1);
    const { c, directors } = boarded(w, 5, { chair: 0 });
    w.day = dayFromIso('2027-02-10');
    const m = openMotion(w, c.id, 'dividend', directors[4]!, { total: 1 }, { atNextMeeting: true });
    expect(isoFromDay(m.votingFromDay)).toBe('2027-04-01');
    // Until this ruling, the same day gave 1 April again: the deferral was used up and moved nothing.
    expect(deferItem(w, m.id, directors[0]!)).toBe('ok');
    expect(isoFromDay(m.votingFromDay)).toBe('2027-07-01');
    expect(isoFromDay(m.deadlineDay)).toBe('2027-07-15');
    expect(deferItem(w, m.id, directors[0]!)).toBe('alreadyDeferred');
  });
});

describe('what must always hold of a motion', () => {
  it.each<[string, (m: Motion, c: Company, w: World) => void, RegExp]>([
    ['a body there is not', (m) => (m.body = 'senate' as Motion['body']), /is of the body senate/],
    ['voted from before it was opened', (m) => (m.votingFromDay = m.openedDay - 1), /voted from/],
    ['due before it is voted', (m) => (m.deadlineDay = m.votingFromDay - 1), /due on/],
    ['asked for in no order', (m) => (m.backers = [9, 3]), /backers not ascending/],
    ['a larger majority on a board', (m) => (m.threshold = 'twoThirds'), /needs twoThirds/],
    ['an item of a board there is not', (_, c) => (c.board = null), /which has none/],
    ['a vote of somebody without a seat', (m) => (m.votes[4] = 'yes'), /4 has voted and has no seat/],
    ['asked for by somebody without a seat', (m) => (m.backers = [4]), /4 asks for it and has no seat/],
  ])('%s', (_, damage, problem) => {
    const w = mkWorld(1);
    const { c } = boarded(w, 3);
    const m = item(w, c);
    expect(checkInvariants(w)).toEqual([]);
    damage(m, c, w);
    expect(checkInvariants(w).join('\n')).toMatch(problem);
  });
});
