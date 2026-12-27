/** Votes, seats and the lead of companies on the day somebody dies, or leaves everything: what they had said stands, who inherits sits the same day, and nobody votes less for it. */
import { describe, expect, it } from 'vitest';
import { grantInvestorRight, seatOf, seatsOf, setChair, syncBoard } from '../../src/engine/board';
import { voiceOf } from '../../src/engine/blocs';
import { issueShares } from '../../src/engine/captable';
import { setExtra } from '../../src/engine/columns';
import { BOARD_KINDS, castVote, closeMotionsOf, countVotes, isBoardVoting, openMotion, votersOf, weightOf } from '../../src/engine/governance';
import { checkInvariants } from '../../src/engine/invariants';
import { bringKin } from '../../src/engine/people';
import { applyCommand } from '../../src/engine/player';
import { hash01 } from '../../src/engine/rng';
import { rolesOf } from '../../src/engine/roles';
import * as succession from '../../src/engine/succession';
import { advanceDay, buryDead } from '../../src/engine/tick';
import { PUBLIC } from '../../src/engine/types';
import type { Bequest, Company, Id, Motion, MotionKind, World } from '../../src/engine/types';
import { mkCompany, mkFund, mkHolding, mkPerson, smallWorld, withPlayer } from './helpers';

const TOTAL = 10_000;

/** A brother of the player, with two grown children and one of nine; nobody of them has anything yet. */
function relatives(w: World) {
  const me = w.persons[w.playerId!]!, born = (age: number) => w.day - Math.ceil(age * 365.2425) - 3;
  const parent = me.kin?.parents[0] ?? bringKin(w, { firstName: 'Ida', lastName: me.lastName, sex: 'f', birthDay: born(70), familyId: me.familyId, kin: { parents: [], partners: [], children: [me.id] } }).id;
  setExtra(me, 'kin', { partners: [], children: [], ...me.kin, parents: [parent] });
  const one = (firstName: string, age: number, parents: Id[]) => bringKin(w, { firstName, lastName: me.lastName, sex: 'm', birthDay: born(age), familyId: me.familyId, kin: { parents, partners: [], children: [] } }).id;
  const brother = one('Dino', 50, [parent]);
  const [first, second, child] = [one('Aldo', 28, [brother]), one('Berto', 26, [brother]), one('Ciro', 9, [brother])];
  setExtra(w.persons[brother]!, 'kin', { parents: [parent], partners: [], children: [first, second, child] });
  setExtra(w.persons[parent]!, 'kin', { ...w.persons[parent]!.kin!, children: [me.id, brother] });
  return { me: me.id, brother, first, second, child };
}

/** A company led by somebody of the world, with those shares of ten thousand, and the rest of a fund; its board follows. */
function owned(w: World, shares: [Id, number][], over: Partial<Company> = {}): Company {
  const c = mkCompany(w, { stage: 'growth', ceoId: mkPerson(w).id, foundedDay: w.day - 3_000, ...over });
  for (const [id, n] of shares) issueShares(w, c.id, id, n);
  const left = TOTAL - shares.reduce((sum, [, n]) => sum + n, 0);
  if (left > 0) issueShares(w, c.id, mkFund(w).id, left);
  syncBoard(w, c, { direct: true });
  return c;
}

const leaves = (w: World, from: Id, companyId: Id, shares: Bequest[]) => void (w.wills[from] = { day: w.day, heirId: shares[0]![0], shares: { [companyId]: shares }, cash: [], rest: [] });
function die(w: World, id: Id): void {
  w.persons[id]!.deathDay = w.day;
  buryDead(w, id);
  expect(checkInvariants(w)).toEqual([]);
}
const world = (seed = 901) => withPlayer('large', { world: smallWorld(seed, 0.02) });
const PAYLOAD: Partial<Record<MotionKind, (w: World, c: Company) => Record<string, number>>> = {
  course: () => ({ course: 0 }), ceoPay: () => ({ payM: 5_000_00 }), electChair: (_, c) => ({ personId: c.board!.seats.at(-1)!.personId }), dividend: () => ({ total: 100_00 }),
  capitalIncrease: () => ({ targetAmount: 1_000_00, pricePerShare: 100 }), appointIndependent: (w) => ({ personId: mkPerson(w).id }), revokeIndependent: (_, c) => ({ personId: c.board!.seats.at(-1)!.personId }),
  acquire: (w) => ({ targetId: mkCompany(w, { ceoId: mkPerson(w).id }).id, premiumPermille: 100 }), acquisition: () => ({ pricePerShare: 100 }),
};
const KINDS: MotionKind[] = [...BOARD_KINDS, 'acquisition', 'ipo', 'liquidation', 'seekSale', 'appointIndependent', 'revokeIndependent'];

describe('the heir of a majority', () => {
  it.each(KINDS)('sits the same day, with as many seats, and who had voted has: %s', (kind) => {
    const w = world(), { brother, first } = relatives(w);
    const c = owned(w, [[brother, 6_000]]);
    leaves(w, brother, c.id, [[first, 1000]]);
    const m = openMotion(w, c.id, kind, null, PAYLOAD[kind]?.(w, c) ?? {});
    const seats = c.board!.seats.length, before = seatsOf(c, brother), voters = votersOf(w, m).length;
    expect([before, seatOf(c, brother)]).toEqual([3, expect.objectContaining({ holderId: brother })]);
    die(w, brother);
    expect([seatsOf(c, first), seatsOf(c, brother), seatOf(c, first)?.holderId, c.board!.seats.length]).toEqual([3, 0, first, seats]);
    // Members, quorum, and what it takes are what they were; and all of it is still to be said.
    expect(votersOf(w, m)).toHaveLength(voters);
    expect(m).toMatchObject({ status: 'open', votes: {} });
    expect(weightOf(w, m, first)).toBe(m.body === 'board' ? 1 : 6_000);
  });

  it.each(['yes', 'no', null] as const)('what the dead had voted stands, and what they had not the heir may say: %s', (vote) => {
    for (const kind of ['course', 'seekSale'] as const) {
      const w = world(), { brother, first } = relatives(w);
      // With less than a third of the shares, and one seat of five, it is open still whatever they say.
      const c = owned(w, [[brother, 3_300]]);
      leaves(w, brother, c.id, [[first, 1000]]);
      const m = openMotion(w, c.id, kind, null, PAYLOAD[kind]?.(w, c) ?? {}), seats = c.board!.seats.length;
      if (vote !== null) castVote(w, m.id, brother, vote);
      const { yes, no, outstanding } = countVotes(w, m, brother);
      expect([m.status, yes + no > 0]).toEqual(['open', vote !== null]);
      die(w, brother);
      expect(m.votes[first]).toBe(vote ?? undefined);
      expect(countVotes(w, m, first)).toMatchObject({ yes, no, outstanding });
      expect(c.board!.seats).toHaveLength(seats);
      if (vote !== null) continue;
      castVote(w, m.id, first, 'yes');
      expect(countVotes(w, m, first).yes).toBe(kind === 'course' ? seatsOf(c, first) : 3_300);
    }
  });

  it('who had voted already with more of their own has said what they think; who comes to vote mostly with those of the dead says what these had', () => {
    for (const [own, says] of [[2_000, 'yes'], [500, 'no']] as const) {
      const w = world(), { brother, first } = relatives(w);
      const c = owned(w, [[brother, 1_500], [first, own]]);
      leaves(w, brother, c.id, [[first, 1000]]);
      const m = openMotion(w, c.id, 'seekSale', null);
      castVote(w, m.id, brother, 'no');
      if (own > 1_500) castVote(w, m.id, first, 'yes');
      die(w, brother);
      expect([m.votes[first], weightOf(w, m, first)]).toEqual([says, own + 1_500]);
    }
    const w = world(), { brother, first } = relatives(w);
    const c = owned(w, [[brother, 1_500], [first, 2_000]]);
    leaves(w, brother, c.id, [[first, 1000]]);
    const m = openMotion(w, c.id, 'seekSale', null);
    castVote(w, m.id, brother, 'no');
    die(w, brother);
    // Theirs are more, and they have not been asked yet.
    expect(m.votes[first]).toBeUndefined();
  });

  it('one who comes after everybody has been asked is asked too', () => {
    const w = world(), { brother, first } = relatives(w);
    const c = owned(w, [[brother, 4_500]]);
    leaves(w, brother, c.id, [[first, 1000]]);
    const [m, item] = [openMotion(w, c.id, 'ipo', null), openMotion(w, c.id, 'course', null, { course: 0 })];
    w.day += 3;
    die(w, brother);
    expect(m.votes[first]).toBe('yes');
    expect(item.votes[first]).toMatch(/yes|no/);
  });

  it('who is not of age owns, votes, and has somebody sit for them', () => {
    const w = world(), { brother, child } = relatives(w);
    const c = owned(w, [[brother, 6_000]]);
    leaves(w, brother, c.id, [[child, 1000]]);
    const m = openMotion(w, c.id, 'course', null, { course: 0 });
    castVote(w, m.id, c.board!.seats.find(({ holderId }) => holderId !== brother)!.personId, 'no');
    die(w, brother);
    expect([seatOf(c, child), seatsOf(c, child)]).toEqual([null, 3]);
    expect(rolesOf(w, child)).toEqual([]);
    expect(weightOf(w, openMotion(w, c.id, 'seekSale', null), child)).toBe(6_000);
  });
});

describe('what is divided among several', () => {
  it('seats go by what each has now; the others stay nobody’s until the vote closes, and then the board follows', () => {
    const w = world(902), { brother, first, second } = relatives(w);
    const c = owned(w, [[brother, 6_000]]);
    leaves(w, brother, c.id, [[first, 700], [second, 300]]);
    const m = openMotion(w, c.id, 'course', null, { course: 0 });
    const others = c.board!.seats.filter(({ holderId }) => holderId !== brother).length;
    castVote(w, m.id, brother, 'yes');
    const open = m.status === 'open';
    die(w, brother);
    // Four thousand two hundred, and one thousand eight hundred, which is less than a fifth.
    expect([seatsOf(c, first), seatsOf(c, second)]).toEqual([2, 0]);
    expect(c.board!.seats).toHaveLength(others + 2);
    if (open) expect(m.votes[first]).toBe('yes');

    const thirds = world(903), all = relatives(thirds);
    const d = owned(thirds, [[all.brother, 5_100]]);
    leaves(thirds, all.brother, d.id, [[all.first, 334], [all.second, 333], [all.child, 333]]);
    const item = openMotion(thirds, d.id, 'course', null, { course: 0 }), size = d.board!.seats.length;
    die(thirds, all.brother);
    expect([d.board!.seats.length, seatsOf(d, all.first), seatsOf(d, all.second)]).toEqual([size, 0, 0]);
    expect(d.board!.seats.filter(({ kind }) => kind === 'independent').length).toBeGreaterThanOrEqual(2);
    expect(votersOf(thirds, item)).toHaveLength(size);
    while (isBoardVoting(thirds, d)) advanceDay(thirds);
    expect(checkInvariants(thirds)).toEqual([]);
  });

  it('whoever the dead had sent to chair the board goes on doing it, for the heir', () => {
    const w = world(904), { brother, first } = relatives(w);
    const c = owned(w, [[brother, 7_000]]);
    leaves(w, brother, c.id, [[first, 1000]]);
    const sent = c.board!.seats.find(({ personId, holderId }) => holderId === brother && personId !== brother)!.personId;
    if (c.board!.chairId !== sent) expect(setChair(w, c, sent)).toBe(true);
    die(w, brother);
    expect([c.board!.chairId, seatOf(c, sent)?.holderId, seatOf(c, first)?.holderId]).toEqual([sent, first, first]);
  });

  it('a right to a seat won in a round is of who has had at least half of those shares, and else is no more', () => {
    for (const [part, keeps] of [[500, true], [499, false]] as const) {
      const w = world(905), { brother, first, second, child } = relatives(w);
      const c = owned(w, [[brother, 1_000]]);
      grantInvestorRight(w, c, brother, 1, 1_000);
      syncBoard(w, c);
      expect(seatsOf(c, brother)).toBe(1);
      leaves(w, brother, c.id, [[first, part], [second, 999 - part], [child, 1]]);
      die(w, brother);
      const right = c.board!.investorRights.map(({ holderId }) => holderId);
      expect([right, seatsOf(c, first) + seatsOf(c, second)]).toEqual([keeps ? [first] : [second], 1]);
    }
    const w = world(905), { brother, first, second, child } = relatives(w);
    const c = owned(w, [[brother, 1_000]]);
    grantInvestorRight(w, c, brother, 1, 1_000);
    syncBoard(w, c);
    leaves(w, brother, c.id, [[first, 400], [second, 300], [child, 300]]);
    die(w, brother);
    expect(c.board!.investorRights).toEqual([]);
  });
});

describe('through holdings', () => {
  /** The brother has six tenths of a holding that has six tenths of another, which has as much of a company. */
  function chain(seed: number) {
    const w = world(seed), all = relatives(w);
    const c = owned(w, [[mkPerson(w).id, 9_000]]);
    const under = mkHolding(w, { ceoId: all.brother, holders: [[mkPerson(w).id, 400]], owns: [[c.id, 0.6]] });
    const top = mkHolding(w, { ceoId: all.brother, holders: [[all.brother, 600], [mkPerson(w).id, 400]] });
    issueShares(w, under.id, top.id, 600);
    for (const one of [top, under]) syncBoard(w, one);
    return { w, ...all, c, under, top };
  }

  it('who inherits the top one decides, sits and votes all the way down from the same day', () => {
    const { w, brother, first, c, under, top } = chain(906);
    expect([voiceOf(w, under.id), seatsOf(c, brother)]).toEqual([brother, 3]);
    leaves(w, brother, top.id, [[first, 1000]]);
    const [m, item] = [openMotion(w, c.id, 'seekSale', null), openMotion(w, c.id, 'course', null, { course: 0 })];
    m.votes[brother] = 'no';
    die(w, brother);
    expect([top, under].map(({ id }) => voiceOf(w, id))).toEqual([first, first]);
    expect([seatsOf(c, first), top.ceoId, under.ceoId]).toEqual([3, first, first]);
    expect([m.votes[first], weightOf(w, m, first), votersOf(w, item).length]).toEqual(['no', 6_000, c.board!.seats.length]);
  });

  it('divided in two, whoever comes to lead it decides if nobody has more', () => {
    const { w, brother, first, second, c, under, top } = chain(907);
    leaves(w, brother, top.id, [[first, 750], [second, 250]]);
    openMotion(w, c.id, 'course', null, { course: 0 });
    const size = c.board!.seats.length;
    die(w, brother);
    // Four hundred and fifty of a thousand: the largest part, and at the head of it.
    expect([top.ceoId, voiceOf(w, under.id), seatsOf(c, first), c.board!.seats.length]).toEqual([first, first, 3, size]);
  });
});

describe('who is played', () => {
  it('takes along what they had asked for: deals with a holding, changes of the group, candidacies; and nobody waits for an answer to them', () => {
    const w = world(908), { me, first } = relatives(w);
    const c = owned(w, [[me, 6_000]]);
    const holding = mkHolding(w, { ceoId: me, holders: [[me, 600], [first, 400]], owns: [] });
    const [chair, sale, deal] = [
      openMotion(w, c.id, 'electChair', me, { personId: me }), openMotion(w, c.id, 'seekSale', me), openMotion(w, holding.id, 'related', me, { companyId: c.id, fromId: me, toId: holding.id, shares: 1, pricePerShare: 1 }),
    ];
    const item = openMotion(w, c.id, 'course', null, { course: 0 });
    Object.assign(item, { asked: { day: w.day }, playerSaw: true });
    closeMotionsOf(w, me);
    expect([chair, deal, sale, item].map(({ status, voidWhy }) => [status, voidWhy])).toEqual([['void', 'candidateGone'], ['void', 'termsChanged'], ['open', undefined], ['open', undefined]]);
    expect(item.asked).toBeUndefined();
    // What they had read on the board who comes after goes on knowing (R225).
    expect(item.playerSaw).toBe(true);
    expect([c, holding].flatMap(({ pendingMotionIds }) => pendingMotionIds)).toEqual([sale.id, item.id]);
  });

  it('dies half way through a vote: the heir has the seat, and what had not been said is theirs to say', () => {
    const w = world(909), { me, first } = relatives(w);
    setExtra(w.persons[me]!, 'kin', { ...w.persons[me]!.kin!, children: [] });
    const c = owned(w, [[me, 4_500]]);
    w.wills[me] = { day: w.day, heirId: first, shares: {}, cash: [], rest: [[first, 1000]] };
    const [m, item] = [openMotion(w, c.id, 'seekSale', null), openMotion(w, c.id, 'course', null, { course: 0 })];
    castVote(w, item.id, me, 'yes');
    w.day += 3;
    w.persons[me]!.deathDay = w.day;
    succession.closeAffairs(w, me);
    closeMotionsOf(w, me);
    succession.openPassing(w, me, buryDead(w, me));
    // Nobody has said it for them meanwhile.
    expect([m.votes[first], item.votes[first]]).toEqual([undefined, 'yes']);
    expect(applyCommand(w, { c: 'chooseHeir', personId: first })).toEqual({ ok: true });
    expect(checkInvariants(w)).toEqual([]);
    expect(w.attention.motionIds).toContain(m.id);
    expect(applyCommand(w, { c: 'castVote', motionId: m.id, vote: 'yes' })).toEqual({ ok: true });
  });
});

it('a thousand deaths with everything open: nobody votes less, nobody sits twice, and no seat is of who is no more', () => {
  const w = world(910), all = relatives(w), { lastName, birthDay, familyId, kin } = w.persons[all.brother]!;
  const u = (...key: number[]) => hash01(910, ...key);
  let voted = 0, copy = w;
  for (let n = 0; n < 1_000; n++) {
    if (n % 50 === 0) copy = structuredClone(w);
    // Another brother each time, with the same children.
    const born = bringKin(copy, { firstName: 'Enzo', lastName, sex: 'm', birthDay, familyId, kin: { parents: [...kin!.parents], partners: [], children: [all.first, all.second, all.child] } }).id;
    const heirs = [all.first, all.second, all.child];
    const c = owned(copy, [[born, 500 + Math.floor(7_000 * u(n, 1))], [all.first, Math.floor(1_500 * u(n, 2)) + 1], [PUBLIC, 1]], { listed: true, price: 100 });
    if (u(n, 3) < 0.3) grantInvestorRight(copy, c, born, 1, c.shares[born]!);
    const cut = Math.floor(1_000 * u(n, 4));
    leaves(copy, born, c.id, cut === 0 ? [[heirs[n % 3]!, 1000]] : [[heirs[n % 3]!, cut], [heirs[(n + 1) % 3]!, 1000 - cut]]);
    const items = KINDS.filter((kind, i) => PAYLOAD[kind] !== undefined && u(n, 10 + i) < 0.5).flatMap((kind): Motion[] => {
      if (kind === 'electChair' && c.board!.seats.length === 0) return [];
      return [openMotion(copy, c.id, kind, u(n, 5) < 0.2 ? born : null, PAYLOAD[kind]!(copy, c))];
    });
    for (const m of items) for (const { voterId } of votersOf(copy, m)) if (m.status === 'open' && voterId !== PUBLIC && u(n, m.id, voterId) < 0.4) castVote(copy, m.id, voterId, u(n, m.id, voterId, 1) < 0.5 ? 'yes' : 'no');
    copy.day += Math.floor(4 * u(n, 6));
    const isVoting = isBoardVoting(copy, c), seats = c.board!.seats.length, said = items.filter((m) => m.status === 'open' && m.body === 'board').map((m) => [m, m.votes[born]] as const);
    const hadSeat = seatOf(c, born) !== null;
    copy.persons[born]!.deathDay = copy.day;
    buryDead(copy, born);
    if (isVoting) expect(c.board!.seats.length).toBe(seats);
    expect(c.board!.seats.some(({ personId, holderId }) => personId === born || holderId === born)).toBe(false);
    if (hadSeat && isVoting) for (const [m, vote] of said) {
      if (vote === undefined || m.status !== 'open') continue;
      voted += 1;
      expect(c.board!.seats.some(({ personId, sinceDay }) => sinceDay === copy.day && m.votes[personId] === vote)).toBe(true);
    }
    const problems = checkInvariants(copy).filter((problem) => problem.includes(`company ${c.id}`) || problem.includes('motion') || problem.includes('seat'));
    expect(problems, String(n)).toEqual([]);
  }
  expect(voted).toBeGreaterThan(100);
}, 120_000);
