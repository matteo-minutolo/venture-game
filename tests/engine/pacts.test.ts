/** Relatives who vote as one: who may, who leads and who leaves, what they come to decide together, and what stays of each. */
import { describe, expect, it } from 'vitest';
import { blocOf, decidedBy, heldBy, voiceIn, voiceOf, waysOf } from '../../src/engine/blocs';
import { controllerOf, seatClaims, seatsOf, syncBoard } from '../../src/engine/board';
import { note } from '../../src/engine/bonds';
import { addMonths, isoFromDay } from '../../src/engine/calendar';
import { meet } from '../../src/engine/careers';
import { issueShares, transferShares } from '../../src/engine/captable';
import { setExtra } from '../../src/engine/columns';
import { canPropose, castVote, openMotion, votersOf, weightOf } from '../../src/engine/governance';
import { mayDissolveAlone } from '../../src/engine/holdings';
import { checkInvariants } from '../../src/engine/invariants';
import { transfer } from '../../src/engine/ledger';
import { letGoOfDead } from '../../src/engine/memory';
import { tidyPacts, leavePactsOf, pactBlock, stepPactsMonth } from '../../src/engine/pacts';
import { bringKin } from '../../src/engine/people';
import { applyCommand } from '../../src/engine/player';
import { hash01 } from '../../src/engine/rng';
import { deserialize, serialize } from '../../src/engine/save';
import { advanceDay, buryDead } from '../../src/engine/tick';
import { PUBLIC, WORLD } from '../../src/engine/types';
import type { Company, Id, World } from '../../src/engine/types';
import { pactView } from '../../src/engine/views';
import { mkCompany, mkFund, mkHolding, mkPerson, smallWorld, withPlayer } from './helpers';

const TOTAL = 10_000;
const world = (seed = 921) => withPlayer('large', { world: smallWorld(seed, 0.02) });

/** Brothers of the player, of those ages, who think well enough of them. */
function siblings(w: World, ages: number[]): Id[] {
  const me = w.persons[w.playerId!]!, born = (age: number) => w.day - Math.ceil(age * 365.2425) - 3;
  const bring = (firstName: string, age: number, parents: Id[]) => bringKin(w, { firstName, lastName: me.lastName, sex: 'm', birthDay: born(age), familyId: me.familyId, kin: { parents, partners: [], children: [] } }).id;
  const parent = me.kin?.parents[0] ?? bring('Ida', 70, []);
  const all = ages.map((age, i) => bring(['Dino', 'Elio', 'Furio', 'Gino', 'Ivo'][i]!, age, [parent]));
  setExtra(me, 'kin', { partners: [], children: [], ...me.kin, parents: [parent] });
  setExtra(w.persons[parent]!, 'kin', { parents: [], partners: [], children: [me.id, ...all] });
  for (const id of all) {
    meet(w, id);
    note(w, id, me.id, 'event', undefined, { weight: 25, cardId: 'festa' });
  }
  return all;
}

function owned(w: World, shares: [Id, number][], over: Partial<Company> = {}): Company {
  const c = mkCompany(w, { stage: 'growth', ceoId: mkPerson(w).id, foundedDay: w.day - 3_000, ...over });
  for (const [id, n] of shares) issueShares(w, c.id, id, n);
  const left = TOTAL - shares.reduce((sum, [, n]) => sum + n, 0);
  if (left > 0) issueShares(w, c.id, mkFund(w).id, left);
  syncBoard(w, c, { direct: true });
  return c;
}
const ruler = (w: World, c: Company) => controllerOf(blocOf(w, c), c.sharesOutstanding);
const offer = (w: World, companyId: Id, memberIds: Id[]) => applyCommand(w, { c: 'offerPact', companyId, memberIds });
const told = (w: World, kind: string) => w.news.filter((one) => one.kind === kind);

describe('two with thirty each', () => {
  it('hold the company while they agree: the seats of a majority, and the votes of both', () => {
    const w = world(), me = w.playerId!, [brother] = siblings(w, [40]) as [Id];
    const c = owned(w, [[me, 3_000], [brother, 3_000]]);
    expect([ruler(w, c), seatsOf(c, me), seatsOf(c, brother)]).toEqual([null, 1, 1]);
    expect(offer(w, c.id, [brother])).toEqual({ ok: true });
    expect([ruler(w, c), seatsOf(c, me), seatsOf(c, brother), voiceIn(w, c, brother)]).toEqual([me, 3, 0, me]);
    const m = openMotion(w, c.id, 'seekSale', null);
    expect([weightOf(w, m, me), weightOf(w, m, brother), canPropose(w, c.id, brother)]).toEqual([6_000, 0, false]);
    expect(votersOf(w, m).map(({ voterId }) => voterId)).not.toContain(brother);
    expect(() => castVote(w, m.id, brother, 'no')).toThrowError(/no shares/);
    expect(checkInvariants(w)).toEqual([]);
    expect(told(w, 'pactMade')).toMatchObject([{ personId: brother, companyId: c.id }]);
    const [pact] = Object.values(w.pacts);
    // Written before it is told: each has the number it always had, by which later answers are drawn.
    expect(told(w, 'pactMade')[0]!.id).toBe(-(2 ** 52 + 2 ** 51 + 2 ** 50 + pact!.id + 1));
    expect(pact).toMatchObject({ leadId: me, since: w.day, until: addMonths(w.day, 60) });
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));

    expect(applyCommand(w, { c: 'leavePact', pactId: pact!.id })).toEqual({ ok: true });
    expect([w.pacts, ruler(w, c), seatsOf(c, me), seatsOf(c, brother)]).toEqual([{}, null, 1, 1]);
    expect(told(w, 'pactOver')).toHaveLength(1);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('while the board votes its seats stay as they were, and follow when it has', () => {
    const w = world(922), me = w.playerId!, [brother] = siblings(w, [40]) as [Id];
    const c = owned(w, [[me, 3_000], [brother, 3_000]]);
    openMotion(w, c.id, 'course', null, { course: 0 });
    offer(w, c.id, [brother]);
    expect([seatsOf(c, me), seatsOf(c, brother)]).toEqual([1, 1]);
    for (let day = 0; day < 40; day++) advanceDay(w);
    expect([seatsOf(c, me), seatsOf(c, brother)]).toEqual([3, 0]);
    expect(checkInvariants(w)).toEqual([]);
  });
});

it('a pact gives no more than the same shares in one hand: the same seats, the same majority, the same weight', () => {
  const w = world(923), me = w.playerId!, all = siblings(w, [40, 35, 30]), others = [mkFund(w).id, mkFund(w).id, PUBLIC];
  const c = mkCompany(w, { stage: 'growth', ceoId: mkPerson(w).id });
  w.pacts = { ...w.pacts, [1]: { id: 1, companyId: c.id, leadId: me, memberIds: [me, ...all].sort((a, b) => a - b), since: w.day, until: w.day + 1_000 } };
  const u = (...key: number[]) => hash01(923, ...key);
  for (let n = 0; n < 5_000; n++) {
    const people = [me, ...all].filter((id, i) => id === me || u(n, i, 1) < 0.7);
    c.shares = Object.fromEntries([...people, ...others].map((id, i) => [id, 1 + Math.floor(3_000 * u(n, i, 2) ** 2)]));
    c.sharesOutstanding = Object.values(c.shares).reduce((sum, one) => sum + one, 0);
    c.stage = (['seed', 'growth', 'mature'] as const)[n % 3]!;
    const together = people.reduce((sum, id) => sum + c.shares[id]!, 0);
    const alone: Company = { ...c, id: -1, shares: { ...Object.fromEntries(others.map((id) => [id, c.shares[id]!])), [me]: together } };
    expect(seatClaims(w, c)).toEqual(seatClaims(w, alone));
    expect(ruler(w, c)).toBe(ruler(w, alone));
    expect(decidedBy(w, c, me)).toBe(together);
  }
});

describe('on a holding', () => {
  /** The player and a brother have half each of a holding that has six tenths of a company, one level under another. */
  function halves(seed: number) {
    const w = world(seed), me = w.playerId!, [brother] = siblings(w, [40]) as [Id];
    const c = owned(w, [[mkPerson(w).id, 9_000]]);
    const under = mkHolding(w, { ceoId: me, holders: [[mkPerson(w).id, 400]], owns: [[c.id, 0.6]] });
    const top = mkHolding(w, { ceoId: me, holders: [[me, 300], [brother, 300], [mkPerson(w).id, 400]] });
    issueShares(w, under.id, top.id, 600);
    for (const one of [top, under]) syncBoard(w, one);
    return { w, me, brother, c, under, top };
  }

  it('it decides all the way down, and without it nobody does from the same day', () => {
    const { w, me, brother, c, under, top } = halves(924);
    expect([voiceOf(w, under.id), seatsOf(c, me)]).toEqual([null, 0]);
    expect(offer(w, top.id, [brother])).toEqual({ ok: true });
    expect([voiceOf(w, top.id), voiceOf(w, under.id), ruler(w, c), seatsOf(c, me)]).toEqual([me, me, me, 3]);
    expect(checkInvariants(w)).toEqual([]);
    // They think too little of the player to go on.
    for (let i = 0; i < 6; i++) note(w, brother, me, 'event', undefined, { weight: -30, cardId: `lite${i}` });
    stepPactsMonth(w);
    expect([w.pacts, voiceOf(w, top.id), voiceOf(w, under.id), ruler(w, c), seatsOf(c, me)]).toEqual([{}, null, null, under.id, 0]);
    expect(told(w, 'pactLeft')).toMatchObject([{ personId: brother, data: { why: 'esteem' } }]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('frees at once one on which its holders disagreed', () => {
    const w = world(925), me = w.playerId!, [brother, third] = siblings(w, [40, 38]) as [Id, Id];
    const top = mkHolding(w, { ceoId: me, holders: [[me, 300], [brother, 300], [third, 400]] });
    top.holding.blockedSince = w.day;
    syncBoard(w, top);
    expect(voiceOf(w, top.id)).toBeNull();
    expect(offer(w, top.id, [brother])).toEqual({ ok: true });
    expect([top.holding.blockedSince, voiceOf(w, top.id)]).toEqual([null, me]);
  });
});

describe('what stays of each', () => {
  it('nobody has in hand what is another’s, nor is anything worth more, nor may it be sold', () => {
    const w = world(926), me = w.playerId!, [brother] = siblings(w, [40]) as [Id];
    const listed = owned(w, [[me, 1_000], [brother, 5_000]], { listed: true, price: 1_000 });
    const top = mkHolding(w, { ceoId: me, holders: [[me, 400], [brother, 400], [mkPerson(w).id, 200]] });
    for (const c of [listed, top]) expect(offer(w, c.id, [brother])).toEqual({ ok: true });
    expect([decidedBy(w, listed, me), heldBy(w, listed, me), waysOf(w, listed, me), heldBy(w, listed, brother)]).toEqual([6_000, 1_000, [{ holderId: me, shares: 1_000 }], 5_000]);
    // Eight tenths of the votes would dissolve it, and to the player it is worth no more for that.
    expect([voiceOf(w, top.id), mayDissolveAlone(w, me, top)]).toEqual([me, false]);
    expect(applyCommand(w, { c: 'tradeListed', companyId: listed.id, side: 'sell', shares: 1_001 })).toMatchObject({ ok: false });
  });

  it('shares that a member has through a holding of theirs vote with the pact too', () => {
    const w = world(927), me = w.playerId!, [brother] = siblings(w, [40]) as [Id];
    const c = owned(w, [[me, 3_000], [brother, 1_000], [mkPerson(w).id, 6_000]]);
    const theirs = mkHolding(w, { ceoId: brother, holders: [[brother, 1_000]], owns: [[c.id, 0.25]] });
    offer(w, c.id, [brother]);
    expect([voiceOf(w, theirs.id), voiceIn(w, c, theirs.id), decidedBy(w, c, me), ruler(w, c)]).toEqual([brother, me, 6_500, me]);
  });
});

describe('who may be in one', () => {
  it('relatives of the player who have shares of it, are in no other there, and think no ill of them', () => {
    const w = world(928), me = w.playerId!, [brother, sour, none, far, child] = siblings(w, [40, 38, 36, 34, 9]) as [Id, Id, Id, Id, Id];
    const stranger = mkPerson(w).id, c = owned(w, [[me, 1_000], [brother, 1_000], [sour, 1_000], [stranger, 1_000], [far, 500], [child, 500]]);
    for (let i = 0; i < 4; i++) note(w, sour, me, 'event', undefined, { weight: -30, cardId: `lite${i}` });
    expect([brother, sour, none, child, stranger, me, 123_456].map((id) => pactBlock(w, me, c.id, id))).toEqual([null, 'wontAgree', 'notAllowed', 'notAllowed', 'notAllowed', 'notAllowed', 'notAllowed']);
    const before = JSON.stringify(w);
    for (const [ids, error] of [[[], 'notAllowed'], [[sour], 'wontAgree'], [[brother, stranger], 'notAllowed'], [[brother, brother], 'notAllowed'], ['no', 'notAllowed']] as [Id[], string][]) {
      expect(offer(w, c.id, ids), String(ids)).toEqual({ ok: false, error });
    }
    expect(offer(w, -5, [brother])).toEqual({ ok: false, error: 'notFound' });
    expect(offer(w, owned(w, [[brother, 5_000]]).id, [brother])).toEqual({ ok: false, error: 'notAllowed' });
    expect(before).toContain('"pacts":{}');
    expect(offer(w, c.id, [brother])).toEqual({ ok: true });
    expect([offer(w, c.id, [far]), pactBlock(w, me, c.id, brother)]).toEqual([{ ok: false, error: 'hasPact' }, 'hasPact']);
    expect(applyCommand(w, { c: 'leavePact', pactId: 999 })).toEqual({ ok: false, error: 'notAllowed' });
  });

  it('whoever sells everything, or is of the family no more, is out of it the same day', () => {
    const w = world(929), me = w.playerId!, [brother, other] = siblings(w, [40, 38]) as [Id, Id];
    const spouse = bringKin(w, { firstName: 'Olga', lastName: 'Serra', sex: 'f', birthDay: w.day - 40 * 366, familyId: null, kin: { parents: [], partners: [brother], children: [] } }).id;
    setExtra(w.persons[brother]!, 'kin', { ...w.persons[brother]!.kin!, partners: [spouse] });
    const c = owned(w, [[me, 1_000], [brother, 1_000], [other, 1_000], [spouse, 1_000]]);
    meet(w, spouse);
    note(w, spouse, me, 'event', undefined, { weight: 25, cardId: 'festa' });
    expect(offer(w, c.id, [brother, other, spouse])).toEqual({ ok: true });
    transferShares(w, c.id, other, brother, 1_000);
    // Counted so from that moment, and written down at the end of the command or of the day.
    expect(decidedBy(w, c, me)).toBe(4_000);
    setExtra(w.persons[spouse]!, 'kin', { ...w.persons[spouse]!.kin!, former: [brother] });
    tidyPacts(w);
    expect(Object.values(w.pacts)).toMatchObject([{ memberIds: [me, brother].sort((a, b) => a - b) }]);
    expect(told(w, 'pactLeft').map(({ personId, data }) => [personId, data.why])).toEqual([[other, 'sold'], [spouse, 'parted']]);
    expect(decidedBy(w, c, me)).toBe(3_000);
  });
});

describe('who has left one, or never met the player', () => {
  it('cannot be in another with the same people for a year, whatever the company: a majority is not borrowed for one vote', () => {
    const w = world(933), me = w.playerId!, [brother, other] = siblings(w, [40, 38]) as [Id, Id];
    const [c, d] = [owned(w, [[me, 3_000], [brother, 3_000], [other, 1_000]]), owned(w, [[me, 3_000], [brother, 3_000]])];
    expect(offer(w, c.id, [brother])).toEqual({ ok: true });
    expect(applyCommand(w, { c: 'leavePact', pactId: Number(Object.keys(w.pacts)[0]) })).toEqual({ ok: true });
    expect([offer(w, c.id, [brother]), offer(w, d.id, [brother]), offer(w, c.id, [other, brother])]).toEqual(Array(3).fill({ ok: false, error: 'pactLately' }));
    // With somebody else they may.
    expect(offer(w, c.id, [other])).toEqual({ ok: true });
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
    expect(pactView(w, me, d.id)).toMatchObject([{ person: { id: brother }, block: 'pactLately', againIso: isoFromDay(addMonths(w.day, 12)) }]);
    w.day = addMonths(w.day, 12) - 1;
    expect(pactBlock(w, me, d.id, brother)).toBe('pactLately');
    w.day += 1;
    expect(offer(w, d.id, [brother])).toEqual({ ok: true });
    expect(checkInvariants(w)).toEqual([]);
  });

  it('nor whoever has gone out of it by themself, by selling or for what they think', () => {
    const w = world(934), me = w.playerId!, [brother, other] = siblings(w, [40, 38]) as [Id, Id];
    const [c, d] = [owned(w, [[me, 3_000], [brother, 1_000], [other, 1_000]]), owned(w, [[me, 1_000], [brother, 1_000], [other, 1_000]])];
    offer(w, c.id, [brother, other]);
    transferShares(w, c.id, brother, PUBLIC, 1_000);
    tidyPacts(w);
    expect([brother, other].map((id) => pactBlock(w, me, d.id, id))).toEqual(['pactLately', null]);
  });

  it('one never met is doubtful, and the page says so; once they have met, what they think decides', () => {
    const w = world(935), me = w.playerId!, [brother] = siblings(w, [40]) as [Id];
    const c = owned(w, [[me, 3_000], [brother, 3_000]]);
    delete w.player!.met[brother];
    delete w.bonds[brother];
    expect([offer(w, c.id, [brother]), pactView(w, me, c.id)]).toMatchObject([{ ok: false, error: 'notMet' }, [{ block: 'notMet' }]]);
    meet(w, brother);
    note(w, brother, me, 'event', undefined, { weight: 25, cardId: 'festa' });
    expect(offer(w, c.id, [brother])).toEqual({ ok: true });
  });
});

describe('as the years go', () => {
  it('goes on for as many again, and the player is told', () => {
    const w = world(930), me = w.playerId!, [brother] = siblings(w, [40]) as [Id];
    const c = owned(w, [[me, 1_000], [brother, 1_000]]);
    offer(w, c.id, [brother]);
    const [pact] = Object.values(w.pacts), { until } = pact!;
    w.day = until - 1;
    stepPactsMonth(w);
    expect(told(w, 'pactRenewed')).toEqual([]);
    w.day = until;
    stepPactsMonth(w);
    expect([pact!.until, told(w, 'pactRenewed').map(({ data }) => data)]).toEqual([addMonths(until, 60), [{ n: 5 }]]);
  });

  it('when who leads it dies who has most of the others does, and what had been said stands', () => {
    const w = world(931), me = w.playerId!, [brother, other, small] = siblings(w, [40, 38, 36]) as [Id, Id, Id];
    const c = owned(w, [[me, 300], [brother, 1_200], [other, 900], [small, 500]]);
    offer(w, c.id, [brother, other, small]);
    const [pact] = Object.values(w.pacts);
    pact!.leadId = brother;
    syncBoard(w, c);
    const m = openMotion(w, c.id, 'ipo', null);
    castVote(w, m.id, brother, 'no');
    // Theirs go to a stranger to the pact.
    const nephew = bringKin(w, { firstName: 'Ivo', lastName: 'Serra', sex: 'm', birthDay: w.day - 30 * 366, familyId: null, kin: { parents: [brother], partners: [], children: [] } }).id;
    setExtra(w.persons[brother]!, 'kin', { ...w.persons[brother]!.kin!, children: [nephew] });
    w.persons[brother]!.deathDay = w.day;
    buryDead(w, brother);
    letGoOfDead(w, [brother]);
    expect(pact).toMatchObject({ leadId: other, memberIds: [me, other, small].sort((a, b) => a - b) });
    expect([told(w, 'pactLeft').at(-1), told(w, 'pactLed').at(-1)]).toMatchObject([{ personId: brother, data: { why: 'died' } }, { personId: other }]);
    expect([m.votes[nephew], m.votes[other], weightOf(w, m, other), weightOf(w, m, nephew)]).toEqual(['no', 'no', 1_700, 1_200]);
    expect(checkInvariants(w)).toEqual([]);
    // One who does not lead may leave, whoever it is.
    expect(applyCommand(w, { c: 'leavePact', pactId: pact!.id })).toEqual({ ok: true });
    expect([pact!.memberIds, decidedBy(w, c, me)]).toEqual([[other, small].sort((a, b) => a - b), 300]);
    leavePactsOf(w, other, 'died');
    expect(w.pacts).toEqual({});
  });

  it('lives a year with everything else, one on a company and one on a holding', () => {
    const w = world(932), me = w.playerId!, [brother, other] = siblings(w, [40, 38]) as [Id, Id];
    const c = owned(w, [[me, 2_000], [brother, 2_000], [other, 2_000]]), top = mkHolding(w, { ceoId: brother, holders: [[me, 300], [brother, 400], [other, 300]], cash: 5_000_000_00, owns: [[w.companyIds[0]!, 0.3]] });
    syncBoard(w, top);
    transfer(w, WORLD, me, 50_000_000_00, 'seed');
    for (const id of [c.id, top.id]) expect(offer(w, id, [brother, other])).toEqual({ ok: true });
    for (let day = 0; day < 366; day++) {
      advanceDay(w);
      expect(checkInvariants(w)).toEqual([]);
    }
  }, 60_000);
});
