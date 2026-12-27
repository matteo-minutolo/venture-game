/** Who decides through a chain of holdings: votes, seats, limits, own hands, and deals with oneself (Task H4). */
import { describe, expect, it } from 'vitest';
import { blocOf, companiesDecidedBy, decidedBy, isTheirs, voiceOf, waysOf } from '../../src/engine/blocs';
import { directorsOf, grantInvestorRight, hasOutsideHolder, majorityOf, seatsOf, syncBoard } from '../../src/engine/board';
import { previewBoard } from '../../src/engine/boardPreview';
import { nextQuarterStart, quarterStart } from '../../src/engine/calendar';
import { isFounder, issueShares, transferShares } from '../../src/engine/captable';
import {
  asksPlayer, awaitsPlayer, canPropose, castVote, companiesWithAVote, countVotes, decisiveVote, isWithWhoDecides, openMotion, outcomeWithout, refreshAttention, votersOf, weightOf,
} from '../../src/engine/governance';
import { isHoldingId } from '../../src/engine/holdingIds';
import { everyCompany, moneyPart } from '../../src/engine/holdings';
import { mayTrade, mostToSubscribe } from '../../src/engine/inside';
import { checkInvariants } from '../../src/engine/invariants';
import { balance, transfer } from '../../src/engine/ledger';
import { endCompany } from '../../src/engine/lifecycle';
import { aiBoardVote, stepBoardsQuarter } from '../../src/engine/meetings';
import { letGoOfDead, rememberThoseWhoDied } from '../../src/engine/memory';
import { proposeMotion, voteOnMotion } from '../../src/engine/proposals';
import { isPlayersCare, mineIs, stepRedDay } from '../../src/engine/red';
import { termsOf } from '../../src/engine/reshape';
import { hash01 } from '../../src/engine/rng';
import { openRound, proRataOf } from '../../src/engine/rounds';
import { seatOf } from '../../src/engine/roles';
import { deserialize, serialize } from '../../src/engine/save';
import { isInOwnHands, onRealisedGain } from '../../src/engine/success';
import { appointCeo } from '../../src/engine/team';
import { advanceDay, buryDead } from '../../src/engine/tick';
import { PUBLIC, RESHAPES, WORLD } from '../../src/engine/types';
import type { Company, Id, Motion, World } from '../../src/engine/types';
import { trueValuation } from '../../src/engine/valuation';
import { addGroups, mkBoard, mkCompany, mkFund, mkHolding, mkPerson, smallWorld, withPlayer } from './helpers';

const me = (w: World) => w.playerId!;

/** A company that works, 51% of which is the player's through as many holdings as asked, each of which has 51% of the next; the rest of each is somebody else's. */
function tower(levels: number, top = 51): { w: World; c: Company; line: Id[]; others: Id[]; boss: Id } {
  const w = withPlayer('large');
  const boss = mkPerson(w).id;
  const c = mkCompany(w, { stage: 'growth', ceoId: boss, foundedDay: w.day - 4_000 });
  const outsider = mkPerson(w).id;
  issueShares(w, c.id, outsider, 100);
  const line: Id[] = [], others: Id[] = [];
  for (let level = 0; level < levels; level++) {
    const other = mkPerson(w).id;
    others.unshift(other);
    const isTop = level === levels - 1;
    line.unshift(mkHolding(w, {
      ceoId: isTop ? me(w) : mkPerson(w).id, holders: isTop ? (top < 100 ? [[me(w), top], [other, 100 - top]] : [[me(w), 100]]) : [[other, 100]], owns: [[line[0] ?? c.id, 0.51]], cash: 1_000_00,
    }).id);
  }
  // Each one's boards follow who decides at the top, known only now.
  for (const id of line) syncBoard(w, w.companies[id]!);
  refreshAttention(w);
  return { w, c, line, others: [outsider, ...others], boss };
}
/** What the shareholders would be asked, without asking them. */
const openMotionOf = (w: World, c: Company): Motion => ({ id: 0, companyId: c.id, kind: 'liquidation', body: 'assembly', status: 'open', votes: {}, payload: {}, proposerId: null, votingFromDay: w.day }) as unknown as Motion;
const vote = (m: Motion, w: World, who: Id, how: 'yes' | 'no') => { if (m.status === 'open') castVote(w, m.id, who, how); };

describe('fifty-one per cent five times over', () => {
  it('decides: with three and a half per cent of the money, the votes and most of the seats at the bottom', () => {
    const { w, c, line } = tower(5);
    expect(moneyPart(w, me(w), c.id)).toBeCloseTo(0.51 ** 6, 10);
    for (const id of line) expect([voiceOf(w, id), isTheirs(w, me(w), id)]).toEqual([me(w), true]);
    expect(decidedBy(w, c, me(w))).toBe(51);
    expect(waysOf(w, c, me(w))).toEqual([{ holderId: line[4], shares: 51 }]);
    expect(seatsOf(c, me(w))).toBeGreaterThanOrEqual(majorityOf(c.board!.size));
    expect(directorsOf(c)).toContain(me(w));
    expect(checkInvariants(w)).toEqual([]);
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
  });

  it('makes one majority of one\'s own shares and of those of several holdings, and one question of them', () => {
    const { w, c, line } = tower(1);
    const outsider = Number(Object.keys(c.shares)[0]);
    // 20% of their own, 16% and 15% through two holdings.
    transferShares(w, c.id, line[0]!, outsider, 35);
    transferShares(w, c.id, outsider, me(w), 20);
    const second = mkHolding(w, { ceoId: me(w), holders: [[me(w), 60], [mkPerson(w).id, 40]], owns: [[c.id, 0.15]] }).id;
    syncBoard(w, c);
    expect(c.shares).toEqual({ [me(w)]: 20, [outsider]: 49, [line[0]!]: 16, [second]: 15 });
    expect(blocOf(w, c)).toEqual({ [me(w)]: 51, [outsider]: 49 });
    expect(waysOf(w, c, me(w)).map(({ shares }) => shares)).toEqual([20, 16, 15]);
    expect(seatsOf(c, me(w))).toBeGreaterThanOrEqual(majorityOf(c.board!.size));
    const m = openMotion(w, c.id, 'liquidation', null);
    expect(votersOf(w, m)).toEqual([{ voterId: me(w), weight: 51 }, { voterId: outsider, weight: 49 }]);
    expect(w.attention.motionIds).toEqual([m.id]);
    vote(m, w, me(w), 'yes');
    // Every share once.
    expect(countVotes(w, m, me(w))).toEqual({ yes: 51, no: 0, outstanding: 100, playerShares: 51 });
    refreshAttention(w);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('lets them ask, and asks them, with no share of their own', () => {
    const { w, c } = tower(3);
    expect(c.shares[me(w)]).toBeUndefined();
    expect(canPropose(w, c.id, me(w))).toBe(true);
    expect(companiesWithAVote(w, me(w))).toContain(c.id);
    expect(proposeMotion(w, me(w), c.id, 'liquidation')).toEqual({ ok: true });
    const m = w.motions[c.pendingMotionIds[0]!]!;
    expect([asksPlayer(w, m), awaitsPlayer(w, m), weightOf(w, m, me(w))]).toEqual([true, true, 51]);
    expect(voteOnMotion(w, me(w), m.id, 'no')).toEqual({ ok: true });
    expect(m.status).toBe('rejected');
    expect(m.votes).toEqual({ [me(w)]: 'no' });
  });
});

it('in a world with twenty groups every share votes once, or is of a holding on which nobody decides', () => {
  const w = withPlayer('large', { world: smallWorld(791, 0.05) });
  const { halved } = addGroups(w);
  w.companies[halved]!.holding!.blockedSince = w.day;
  syncBoard(w, w.companies[halved]!);
  refreshAttention(w);
  expect(checkInvariants(w)).toEqual([]);
  for (const c of everyCompany(w)) {
    const m = { ...openMotionOf(w, c), companyId: c.id };
    const voters = votersOf(w, m);
    const mute = Object.keys(c.shares).map(Number).filter((id) => voiceOf(w, id) === null).reduce((sum, id) => sum + c.shares[id]!, 0);
    expect(voters.reduce((sum, { weight }) => sum + weight, 0) + mute, c.name).toBe(c.sharesOutstanding);
    for (const { voterId, weight } of voters) {
      expect([isHoldingId(voterId), weightOf(w, m, voterId)]).toEqual([false, weight]);
      expect(decidedBy(w, c, voterId)).toBe(weight);
    }
  }
});

it('a seat won in a round by my holding is mine', () => {
  const { w, c, line } = tower(1);
  const outsider = Number(Object.keys(c.shares)[0]);
  transferShares(w, c.id, line[0]!, outsider, 41);
  issueShares(w, c.id, line[0]!, 5);
  grantInvestorRight(w, c, line[0]!, 1, 5);
  syncBoard(w, c);
  expect(c.board!.seats.filter(({ holderId }) => holderId === me(w))).toMatchObject([{ kind: 'investor', personId: me(w) }]);
  expect(checkInvariants(w)).toEqual([]);
});

describe('the voice', () => {
  it('changes on the day a link is sold: seats, questions and the vote under way', () => {
    const { w, c, line } = tower(3);
    const outsider = Number(Object.keys(c.shares)[0]);
    const m = openMotion(w, c.id, 'liquidation', outsider);
    vote(m, w, me(w), 'yes');
    expect(countVotes(w, m, me(w)).yes).toBe(51);
    const buyer = mkPerson(w).id;
    transferShares(w, line[1]!, line[0]!, buyer, 51);
    syncBoard(w, w.companies[line[1]!]!);
    refreshAttention(w);
    expect(line.map((id) => voiceOf(w, id))).toEqual([me(w), buyer, buyer]);
    expect([seatsOf(c, me(w)), seatsOf(c, buyer) >= majorityOf(c.board!.size)]).toEqual([0, true]);
    // They have voted for shares on which they decide no more: they count for nobody until who does has spoken.
    expect(countVotes(w, m, me(w))).toMatchObject({ yes: 0, playerShares: 0 });
    vote(m, w, buyer, 'no');
    expect(m.status).toBe('rejected');
    expect(w.attention.motionIds).toEqual([]);
    expect([companiesDecidedBy(w, me(w)), isInOwnHands(w, me(w), line[2]!)]).toEqual([[line[0]], false]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('is of who leads it where nobody has more than half, and changes with them', () => {
    const { w, c, line } = tower(2, 50);
    const other = Object.keys(w.companies[line[0]!]!.shares).map(Number).find((id) => id !== me(w))!;
    expect(line.map((id) => voiceOf(w, id))).toEqual([me(w), me(w)]);
    appointCeo(w, w.companies[line[0]!]!, other, 'dismissed');
    expect(line.map((id) => voiceOf(w, id))).toEqual([other, other]);
    expect([seatsOf(c, me(w)), seatsOf(c, other) > 0]).toEqual([0, true]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('is nobody\'s while the holders disagree: no vote is cast beneath, and the others decide', () => {
    const { w, c, line } = tower(3, 50);
    w.companies[line[0]!]!.holding!.blockedSince = w.day;
    syncBoard(w, w.companies[line[0]!]!);
    refreshAttention(w);
    expect(line.map((id) => voiceOf(w, id))).toEqual([null, null, null]);
    const outsider = Number(Object.keys(c.shares)[0]);
    const m = openMotion(w, c.id, 'liquidation', outsider);
    expect(votersOf(w, m)).toEqual([{ voterId: outsider, weight: 49 }]);
    expect(weightOf(w, m, line[2]!)).toBe(0);
    expect(w.attention.motionIds).toEqual([]);
    // Who sits in its right has nobody to speak for.
    const item = openMotion(w, c.id, 'dividend', null, { total: 100 });
    const theirs = c.board!.seats.filter(({ holderId }) => holderId === line[2]);
    expect(theirs.length).toBeGreaterThan(0);
    for (const { personId } of theirs) expect(aiBoardVote(w, item, personId)).toBeNull();
    w.companies[line[0]!]!.holding!.blockedSince = null;
    syncBoard(w, w.companies[line[0]!]!);
    expect(voiceOf(w, line[2]!)).toBe(me(w));
    expect(checkInvariants(w)).toEqual([]);
  });

  it('is walked once and kept, and never wrong for it: whatever moves, it is as if asked for the first time', () => {
    const { w, line } = tower(5, 60);
    const people = [me(w), mkPerson(w).id, mkPerson(w).id];
    const u = (...key: number[]) => hash01(4, ...key);
    for (let i = 0; i < 400; i++) {
      const h = w.companies[line[Math.floor(u(i, 1) * 5)]!]!;
      const holders = Object.keys(h.shares).map(Number).filter((id) => !line.includes(id));
      const from = holders[Math.floor(u(i, 2) * holders.length)]!, to = people[Math.floor(u(i, 3) * 3)]!;
      const kind = Math.floor(u(i, 4) * 5);
      if (kind === 0 && from !== to && from !== undefined) transferShares(w, h.id, from, to, Math.ceil(u(i, 5) * h.shares[from]!));
      if (kind === 1) issueShares(w, h.id, to, 1 + Math.floor(u(i, 5) * 40));
      if (kind === 2) h.ceoId = to;
      if (kind === 3) h.holding!.blockedSince = u(i, 5) < 0.5 ? w.day : null;
      // A copy has nothing kept.
      const copy = structuredClone(w);
      for (const id of line) expect(voiceOf(w, id), `${i}`).toBe(voiceOf(copy, id));
    }
  });

  it('of a holding of others is told as that of any holder: two that differ in who is behind look the same', () => {
    const told = (skill: number) => {
      const w = withPlayer('large');
      const [a, b] = [mkPerson(w, { skill }).id, mkPerson(w, { skill: 0.5 }).id];
      const c = mkCompany(w, { stage: 'growth', ceoId: b });
      issueShares(w, c.id, me(w), 40);
      issueShares(w, c.id, b, 60);
      mkHolding(w, { ceoId: a, holders: [[a, 100]], owns: [[c.id, 0.5]] });
      const m = openMotion(w, c.id, 'liquidation', me(w));
      return [outcomeWithout(w, m, me(w)), decisiveVote(w, m, me(w)), m.votes, countVotes(w, m, me(w))];
    };
    expect(told(0.1)).toEqual(told(0.9));
  });
});

describe('a ban is not dodged through a holding', () => {
  it.each([1, 2, 3, 4, 5])('of a listed company, by however many levels: %i', (levels) => {
    const { w, c, line } = tower(levels, 100);
    const other = mkCompany(w, { stage: 'mature', listed: true, price: 10_00, ceoId: mkPerson(w).id });
    issueShares(w, other.id, PUBLIC, 1_000);
    const low = line.at(-1)!;
    w.day = quarterStart(w.day) + 10;
    expect([mayTrade(w, me(w), other).ok, mayTrade(w, low, other).ok]).toEqual([true, true]);
    mkBoard(w, other, [me(w)]);
    // In the window, and out of it.
    expect(mayTrade(w, low, other)).toEqual(mayTrade(w, me(w), other));
    w.day = quarterStart(w.day) + 60;
    expect(mayTrade(w, low, other)).toEqual({ ok: false, why: 'quarter', left: false, day: nextQuarterStart(w.day), dayIs: 'earliest' });
    // An item on the table that they know of; a sign that it may be overtaken.
    w.day = nextQuarterStart(w.day);
    openMotion(w, other.id, 'dividend', null, { total: 100 });
    expect(mayTrade(w, low, other)).toMatchObject({ ok: false, why: 'item' });
    other.challenge = { sinceDay: w.day, fallsOn: w.day + 900, endsOn: w.day + 1_500, keep: 0.5, answer: 0, fallen: false };
    expect(mayTrade(w, low, other)).toMatchObject({ ok: false, why: 'atRisk' });
    // Of who has nothing to do with it, nothing.
    expect(mayTrade(w, mkFund(w).id, other)).toEqual({ ok: true });
    expect(w.companies[c.id]).toBeDefined();
  });

  it('nor the part of a round that is theirs taken once for each way', () => {
    const { w, c, line } = tower(1);
    Object.assign(c, { listed: true, price: 10_00 });
    const outsider = Number(Object.keys(c.shares)[0]);
    transferShares(w, c.id, outsider, me(w), 9);
    w.day = quarterStart(w.day) + 60;
    transfer(w, WORLD, line[0]!, 1_000_000_00, 'seed');
    transfer(w, WORLD, me(w), 1_000_000_00, 'seed');
    const round = openRound(w, c.id, 100_000_00, 10_00);
    expect(mayTrade(w, me(w), c).ok).toBe(false);
    const [own, through] = [proRataOf(w, round, me(w)), proRataOf(w, round, line[0]!)];
    expect([mostToSubscribe(w, round, me(w)), mostToSubscribe(w, round, line[0]!)]).toEqual([own + through, own + through]);
    round.commitments[line[0]!] = through;
    expect([mostToSubscribe(w, round, me(w)), mostToSubscribe(w, round, line[0]!)]).toEqual([own, own + through]);
  });
});

describe('a holding never makes a stranger of me', () => {
  it('in sales between holdings of mine there is no success, by however many levels', () => {
    const { w, line } = tower(5);
    const other = mkHolding(w, { ceoId: mkPerson(w).id, holders: [[me(w), 60], [mkPerson(w).id, 40]] }).id;
    const works = mkCompany(w, { stage: 'mature' }).id;
    const before = JSON.stringify(w.persons[me(w)]);
    for (const buyerId of [...line, other]) {
      onRealisedGain(w, { personId: me(w), companyId: works, buyerId, cost: 1_000_00, proceeds: 100_000_000_00, heldDays: 4_000 });
      expect(isInOwnHands(w, me(w), buyerId)).toBe(true);
    }
    expect(JSON.stringify(w.persons[me(w)])).toBe(before);
    onRealisedGain(w, { personId: me(w), companyId: works, buyerId: mkFund(w).id, cost: 1_000_00, proceeds: 100_000_000_00, heldDays: 4_000 });
    expect(JSON.stringify(w.persons[me(w)])).not.toBe(before);
  });

  /** A company the player has founded and has alone, and a holding of theirs. */
  function own() {
    const w = withPlayer('large');
    const c = mkCompany(w, { stage: 'growth', ceoId: me(w) });
    issueShares(w, c.id, me(w), 1_000);
    w.day += 1_000;
    const [a, b] = [1, 2].map(() => mkHolding(w, { ceoId: me(w), holders: [[me(w), 100]] }).id) as [Id, Id];
    return { w, c, a, b };
  }

  it('what I have founded gets no board for going into it, from one to another, and out again', () => {
    const { w, c, a, b } = own();
    const move = (from: Id, to: Id) => {
      transferShares(w, c.id, from, to, 1_000);
      syncBoard(w, c);
      expect([hasOutsideHolder(w, c), c.board, isFounder(w, c, me(w))]).toEqual([false, null, true]);
      expect(checkInvariants(w)).toEqual([]);
    };
    expect(previewBoard(w, c, { holderId: a, sharesDelta: 1_000, issued: 0, investorSeat: false, otherId: me(w) }).after).toBeNull();
    move(me(w), a);
    transferShares(w, b, me(w), a, 100);
    move(a, b);
    // The holding ends, and what it had goes back to who had it.
    endCompany(w, b, 'liquidated');
    expect(c.shares).toEqual({ [a]: 1_000 });
    endCompany(w, a, 'liquidated');
    syncBoard(w, c);
    expect([c.shares, c.board, isFounder(w, c, me(w))]).toEqual([{ [me(w)]: 1_000 }, null, true]);
  });

  it('and does the day somebody else comes to have a part of it, or of what is above it', () => {
    for (const level of [0, 1]) {
      const { w, c, a, b } = own();
      transferShares(w, c.id, me(w), a, 1_000);
      transferShares(w, a, me(w), b, 100);
      const entered = [a, b][level]!;
      issueShares(w, entered, mkPerson(w).id, 5);
      syncBoard(w, w.companies[entered]!);
      expect(hasOutsideHolder(w, c)).toBe(true);
      expect(seatsOf(c, me(w))).toBeGreaterThanOrEqual(majorityOf(c.board!.size));
      expect(checkInvariants(w)).toEqual([]);
    }
  });

  it('who buys the holding whole has not founded what is under it', () => {
    const { w, c, a } = own();
    transferShares(w, c.id, me(w), a, 1_000);
    const buyer = mkPerson(w).id;
    transferShares(w, a, me(w), buyer, 100);
    syncBoard(w, w.companies[a]!);
    expect([isFounder(w, c, buyer), isFounder(w, c, me(w)), c.board === null]).toEqual([false, false, false]);
  });
});

describe('the others stop a bargain to myself', () => {
  /** A holding on which the player decides with 60%, and somebody else has 40%; a company of the player's to sell to it. */
  function deal(times: number, others: [Id | 'new', number][] = [['new', 40]]) {
    const w = withPlayer('large');
    const c = mkCompany(w, { stage: 'growth', ceoId: mkPerson(w).id });
    issueShares(w, c.id, me(w), 1_000);
    transfer(w, WORLD, c.id, 10_000_000_00, 'seed');
    const h = mkHolding(w, { ceoId: me(w), holders: [[me(w), 60], ...others.map(([id, n]): [Id, number] => [id === 'new' ? mkPerson(w).id : id, n])], cash: 100_000_000_00 });
    const pricePerShare = Math.round((times * trueValuation(w, c)) / 1_000);
    const m = openMotion(w, h.id, 'related', me(w), { companyId: c.id, fromId: me(w), toId: h.id, shares: 500, pricePerShare });
    return { w, c, h, m };
  }
  const settle = (w: World, m: Motion) => { for (let i = 0; i < 40 && m.status === 'open'; i++) advanceDay(w); return m.status; };

  it('refused well above what it goes for, passed at a fair price, and not mine to vote', () => {
    const dear = deal(3), fair = deal(1);
    expect(isWithWhoDecides(fair.w, fair.m)).toBe(true);
    expect([weightOf(fair.w, fair.m, me(fair.w)), awaitsPlayer(fair.w, fair.m)]).toEqual([0, false]);
    expect(voteOnMotion(fair.w, me(fair.w), fair.m.id, 'yes')).toEqual({ ok: false, error: 'conflict' });
    expect([settle(dear.w, dear.m), settle(fair.w, fair.m)]).toEqual(['rejected', 'passed']);
  });

  it('what is in my hands does not speak for the others: a relative, a holding of mine', () => {
    const { w, h, m } = deal(3);
    const mine = mkHolding(w, { ceoId: me(w), holders: [[me(w), 100]] }).id;
    const relative = mkPerson(w, { familyId: w.persons[me(w)]!.familyId }).id;
    issueShares(w, h.id, mine, 500);
    issueShares(w, h.id, relative, 500);
    expect(votersOf(w, m).map(({ weight }) => weight)).toEqual([40]);
    expect(settle(w, m)).toBe('rejected');
  });

  it('with nobody else there is nobody to ask', () => {
    const { w, c, h, m } = deal(1, []);
    expect(votersOf(w, m)).toEqual([]);
    advanceDay(w);
    expect(m.status).toBe('passed');
    expect([h.shares, c.shares]).toEqual([{ [me(w)]: 60 }, { [me(w)]: 500, [h.id]: 500 }]);
  });

  it('the public speaks by what everybody can tell', () => {
    expect([3, 1].map((times) => { const { w, m } = deal(times, [[PUBLIC, 40]]); return settle(w, m); })).toEqual(['rejected', 'passed']);
  });

  it('with a stranger all vote, but the stranger', () => {
    const { w, c, h } = deal(1);
    const seller = Object.keys(h.shares).map(Number).find((id) => id !== me(w))!;
    const m = openMotion(w, mkHolding(w, { ceoId: me(w), holders: [[me(w), 60], [seller, 10], [mkPerson(w, { familyId: 77 }).id, 30]] }).id, 'related', me(w), { companyId: c.id, fromId: seller, toId: 0, shares: 1, pricePerShare: 1 });
    expect(isWithWhoDecides(w, m)).toBe(false);
    expect(votersOf(w, m).map(({ weight }) => weight)).toEqual([60, 30]);
    vote(m, w, me(w), 'yes');
    expect(m.status).toBe('passed');
  });

  it('a change of the group with who decides takes two thirds, and more than half of the others', () => {
    for (const [value, status] of [[3, 'rejected'], [1, 'passed']] as const) {
      const { w, c, h, m: old } = deal(1);
      old.status = 'rejected';
      const newShares = value * termsOf(w, h.id, c.id, 1_000, me(w));
      const partner = Object.keys(h.shares).map(Number).find((id) => id !== me(w))!;
      transferShares(w, h.id, partner, me(w), 20);
      const m = openMotion(w, h.id, 'reshape', me(w), { what: RESHAPES.indexOf('contribute'), companyId: c.id, otherId: h.id, shares: 1_000, newShares, fromId: me(w) });
      vote(m, w, me(w), 'yes');
      // Eighty of a hundred are not enough by themselves.
      expect(m.status).toBe('open');
      expect(settle(w, m), `${value}`).toBe(status);
    }
  });
});

describe('what is mine through a holding', () => {
  it('matters as if it were mine: a company under it that is below zero is told', () => {
    const { w, c } = tower(3);
    expect([mineIs(w, c), isPlayersCare(w, c)]).toEqual(['most', true]);
    transfer(w, c.id, WORLD, balance(w, c.id) + 5_000_00, 'costs');
    stepRedDay(w);
    expect(w.news.filter(({ kind, companyId }) => kind === 'shortOfCash' && companyId === c.id)).toHaveLength(1);
  });

  it('a preview of what my holding buys shows my seats', () => {
    const w = withPlayer('large');
    const owner = mkPerson(w).id;
    const c = mkCompany(w, { stage: 'growth', ceoId: owner, foundedDay: w.day - 4_000 });
    issueShares(w, c.id, owner, 100);
    const h = mkHolding(w, { ceoId: me(w), holders: [[me(w), 60], [mkPerson(w).id, 40]] }).id;
    syncBoard(w, c);
    const shown = previewBoard(w, c, { holderId: h, sharesDelta: 51, issued: 0, investorSeat: false, otherId: owner });
    transferShares(w, c.id, owner, h, 51);
    syncBoard(w, c);
    expect(shown.sits).toBe(true);
    expect(shown.after!.mine).toBe(seatsOf(c, me(w)));
    expect(shown.after!.size).toBe(c.board!.size);
  });
});

describe('who leads a holding', () => {
  it('when its leader dies is who has more than half of it, and nothing is drawn', () => {
    const { w, line } = tower(2);
    const top = w.companies[line[0]!]!, low = w.companies[line[1]!]!;
    const rng = JSON.stringify(w.rng), people = Object.keys(w.persons).length;
    w.persons[low.ceoId]!.deathDay = w.day;
    const dead = low.ceoId;
    rememberThoseWhoDied(w, [dead]);
    buryDead(w, dead);
    letGoOfDead(w, [dead]);
    expect(low.ceoId).toBe(me(w));
    expect([JSON.stringify(w.rng), Object.keys(w.persons).length]).toEqual([rng, people - 1]);
    // With nobody who has more than half, one of those who have it or sit there.
    transferShares(w, top.id, me(w), mkPerson(w).id, 20);
    syncBoard(w, top);
    appointCeo(w, top, null, 'resigned');
    expect(top.ceoId).not.toBe(me(w));
    expect(Object.keys(top.shares).map(Number).includes(top.ceoId) || seatOf(top, top.ceoId) !== null).toBe(true);
    advanceDay(w);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('never the player unasked, if they have not more than half', () => {
    const { w, line } = tower(1, 45);
    const h = w.companies[line[0]!]!;
    const other = Object.keys(h.shares).map(Number).find((id) => id !== me(w))!;
    issueShares(w, h.id, mkPerson(w).id, 30);
    appointCeo(w, h, other, 'resigned');
    appointCeo(w, h, null, 'resigned');
    expect([me(w), other]).not.toContain(h.ceoId);
  });

  it('its board sees to its chair and to a vacant seat each quarter', () => {
    const { w, line } = tower(1);
    const h = w.companies[line[0]!]!;
    // Who has it since the first day are its founders: a board comes with the first who has not.
    expect(h.board).toBeNull();
    w.day = nextQuarterStart(w.day);
    issueShares(w, h.id, mkPerson(w).id, 1);
    const rng = JSON.stringify(w.rng);
    syncBoard(w, h);
    stepBoardsQuarter(w);
    const kinds = h.pendingMotionIds.map((id) => w.motions[id]!.kind);
    expect(kinds).toEqual(['electChair']);
    expect(JSON.stringify(w.rng)).toBe(rng);
    expect(checkInvariants(w)).toEqual([]);
  });
});
