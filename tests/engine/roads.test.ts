/**
 * The roads by which somebody else comes to be played: a death or a retirement, to a child, a husband, a parent, a cousin or who has only married into the family; with what a long life leaves open. After each
 * the game is saved and opened again, on the day and for some time after, and goes on as it would have; and whoever was played before is a person as any other.
 */
import { describe, expect, it } from 'vitest';
import { issueShares } from '../../src/engine/captable';
import { syncBoard } from '../../src/engine/board';
import { setExtra } from '../../src/engine/columns';
import { beginWedding, endWedding } from '../../src/engine/household';
import { isBoardVoting, openMotion } from '../../src/engine/governance';
import { checkInvariants } from '../../src/engine/invariants';
import { kinOf, relationOf, spouseOf } from '../../src/engine/kin';
import { transfer } from '../../src/engine/ledger';
import { letGoOfDead, rememberThoseWhoDied } from '../../src/engine/memory';
import { bringKin } from '../../src/engine/people';
import { applyCommand } from '../../src/engine/player';
import { attentionOf } from '../../src/engine/roles';
import { deserialize, serialize } from '../../src/engine/save';
import { advanceDay, advanceDays, buryDead } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Id, World } from '../../src/engine/types';
import { marketValue } from '../../src/engine/valuation';
import { heirDayView, newsView, retirementView } from '../../src/engine/views';
import { holdingMovesOf, playOn } from './playOn';
import { addFamily, addFounded, addGroups, addLife, addWork, smallWorld, withPlayer } from './helpers';

const M = 1_000_000_00, YEAR = 365.2425;
/** Sound, and the same once opened again. */
function reopened(w: World, where: string): World {
  expect(checkInvariants(w), where).toEqual([]);
  const text = serialize(w), again = deserialize(text);
  expect(checkInvariants(again), where).toEqual([]);
  expect(serialize(again) === text, where).toBe(true);
  return again;
}
const aged = (w: World, id: Id, years: number): void => void (w.persons[id]!.birthDay = w.day - Math.ceil(years * YEAR) - 3);
type How = 'dies' | 'retires';
/** Who is played goes that way, and `heirId` goes on; null if they may not. */
function pass(w: World, how: How, heirId: Id, where: string): World | null {
  const me = w.playerId!;
  if (how === 'retires') {
    aged(w, me, Math.max(70, (w.day - w.persons[me]!.birthDay) / YEAR));
    const terms = retirementView(w, me, heirId);
    if (terms === null || !terms.heirs.includes(heirId)) return null;
    expect(applyCommand(w, { c: 'retire', heirId, tax: terms.tax }), where).toEqual({ ok: true });
    return reopened(w, `${where}, retired`);
  }
  w.persons[me]!.deathDay = w.day + 1;
  advanceDay(w);
  const waiting = reopened(w, `${where}, dead`);
  if (waiting.passing?.playable.includes(heirId) !== true) return null;
  expect(applyCommand(waiting, { c: 'chooseHeir', personId: heirId }), where).toEqual({ ok: true });
  return reopened(waiting, `${where}, chosen`);
}
/** Of age and on their own, with both parents, and nobody else; somebody who has what is worth leaving. */
function alone(seed = 31, scale = 0.05): { w: World; me: Id; parents: [Id, Id] } {
  const w = withPlayer('large', { world: smallWorld(seed, scale) }), me = w.playerId!;
  transfer(w, WORLD, me, 50 * M, 'seed');
  const parents = kinOf(w, me).parents as [Id, Id];
  expect(parents.map((id) => w.persons[id]?.deathDay)).toEqual([null, null]);
  return { w, me, parents };
}
/** A majority of so many companies, and so a seat on each board: far more than anybody of the world may keep. */
function manySeats(w: World, companies = 40): void {
  const me = w.playerId!;
  for (const id of w.companyIds.filter((one) => w.companies[one]!.stage !== 'idea').slice(0, companies)) {
    const c = w.companies[id]!;
    issueShares(w, id, me, 2 * c.sharesOutstanding);
    w.player!.costBasis[id] = M;
    w.player!.everHeld[id] ??= w.day;
    syncBoard(w, c);
  }
}

describe('the parents of who began the game', () => {
  it('are married to each other, like any other two: by what is asked of them, and by what they leave', () => {
    const { w, parents: [mother, father] } = alone();
    expect([spouseOf(w, mother), spouseOf(w, father), relationOf(w, mother, father)]).toEqual([father, mother, 'spouse']);
    // But not once one of them is no more, or they have parted.
    const parted = structuredClone(w);
    beginWedding(parted, mother, father);
    endWedding(parted, mother, 'parted');
    expect([spouseOf(parted, mother), spouseOf(parted, father)]).toEqual([null, null]);
    const wed = structuredClone(w);
    wed.persons[father]!.deathDay = wed.day;
    // Nor is there anybody who is still married to who has died, by either of the two.
    expect([spouseOf(wed, mother), spouseOf(wed, father)]).toEqual([null, null]);
  }, 60_000);

  it.each(['dies', 'retires'] as const)('go on after a child who had nobody else, and the one leaves what there is to the other (%s)', (how) => {
    const { w: began, parents: [mother, father] } = alone();
    let w = pass(began, 'dies', mother, 'the child')!;
    expect(w.persons[mother]!.wed).toMatchObject({ to: father, warmth: expect.any(Number) as number });
    const had = w.cash[mother]!;
    expect(had).toBeGreaterThan(5 * M);
    advanceDays(w, 30);
    w = pass(reopened(w, 'a month later'), how, father, `the mother ${how}`)!;
    expect(w.playerId).toBe(father);
    expect(w.cash[father]!).toBeGreaterThan(had);
    advanceDays(w, 60);
    reopened(w, 'two months later');
  }, 120_000);
});

describe('with a long life behind them', () => {
  const RELATIVES = ['child', 'spouse', 'parent', 'cousin', 'parentInLaw'] as const;
  function scene(seed: number) {
    const { w, me, parents: [mother, father] } = alone(seed);
    aged(w, mother, 88);
    aged(w, father, 90);
    const { spouse, son } = addFamily(w);
    aged(w, son, 30);
    setExtra(w.persons[son]!, 'upbringing', undefined);
    const bring = (firstName: string, years: number, parents: Id[], partners: Id[] = []) => {
      const { id } = bringKin(w, { firstName, lastName: 'Riva', sex: 'f', birthDay: w.day - Math.ceil(years * YEAR), familyId: null, kin: { parents, partners, children: [] } });
      for (const parent of parents) setExtra(w.persons[parent]!, 'kin', { ...kinOf(w, parent), children: [...kinOf(w, parent).children, id] });
      return id;
    };
    const grandmother = bring('Ada', 110, []);
    setExtra(w.persons[mother]!, 'kin', { ...kinOf(w, mother), parents: [grandmother] });
    setExtra(w.persons[grandmother]!, 'kin', { ...kinOf(w, grandmother), children: [mother] });
    const aunt = bring('Ines', 70, [grandmother]), cousin = bring('Rosa', 45, [aunt]), inLaw = bring('Lia', 75, []);
    setExtra(w.persons[inLaw]!, 'kin', { parents: [], partners: [], children: [spouse] });
    setExtra(w.persons[spouse]!, 'kin', { ...kinOf(w, spouse), parents: [inLaw] });
    addGroups(w);
    addWork(w);
    addFounded(w);
    addLife(w);
    manySeats(w);
    w.taxDue.push({ personId: me, fromId: mother, left: 3 * M, parts: 3, nextDay: w.day + 100 });
    return { w, me, to: { child: son, spouse, parent: mother, cousin, parentInLaw: inLaw } satisfies Record<(typeof RELATIVES)[number], Id> };
  }

  it.each(['dies', 'retires'] as const)('the game opens again on that day and goes on, whoever comes after (%s)', (how) => {
    for (const [i, relation] of RELATIVES.entries()) for (const hasWill of [true, false]) {
      const { w: began, me, to } = scene(31 + i), heirId = to[relation], where = `to a ${relation}, ${hasWill ? 'by a will' : 'with no will'}`;
      expect(relationOf(began, me, heirId)).toBe(relation);
      if (hasWill) began.wills[me] = { day: began.day, heirId, shares: {}, cash: [], rest: [[heirId, 1000]] };
      const limit = began.pack.params.team.attentionLimit;
      expect(attentionOf(began, me)).toBeGreaterThan(limit);
      let w = pass(began, how, heirId, where);
      if (hasWill) expect(w, where).not.toBeNull();
      if (w === null) continue;
      expect(w.playerId, where).toBe(heirId);
      if (how === 'retires') expect(attentionOf(w, me), where).toBeLessThanOrEqual(limit);
      advanceDays(w, 45);
      w = reopened(w, `${where}, after a month and a half`);
      // And once more, from them, to a relative of theirs; of who has married into the family there is none among these.
      const next = [to.child, to.spouse, to.parent, to.cousin].find((id) => id !== heirId && w!.persons[id]?.deathDay === null && ![null, 'former'].includes(relationOf(w!, heirId, id)));
      if (next === undefined) continue;
      w.wills[heirId] = { day: w.day, heirId: next, shares: {}, cash: [], rest: [[next, 1000]] };
      const again = pass(w, how, next, `${where}, and then again`);
      expect(again, where).not.toBeNull();
      advanceDays(again!, 45);
      reopened(again!, `${where}, and then again, later`);
    }
  }, 900_000);

  it('with offers, bids, rounds, votes, a course, a courtship and cards still open, whatever the day; and also with less than nothing in cash', () => {
    const done: string[] = [];
    for (const [i, days] of [40, 75, 95, 160, 205, 260].entries()) {
      const { w: began, me, to } = scene(50 + i), how: How = i % 2 === 0 ? 'retires' : 'dies', heirId = [to.child, to.parent, to.cousin][i % 3]!, where = `after ${days} days, ${how}`;
      let { w } = playOn({ deserialize, serialize, advanceDays, applyCommand }, serialize(began), days, null, undefined, holdingMovesOf);
      // On the last day everything that may wait for an answer is asked for.
      for (const c of w.companyIds.map((id) => w.companies[id]!).filter(({ listed }) => !listed)) {
        const price = Math.max(1, Math.round(marketValue(w, c) / c.sharesOutstanding));
        if ((c.shares[me] ?? 0) > 10) applyCommand(w, { c: 'listForSale', companyId: c.id, shares: 5, pricePerShare: 3 * price });
        const seller = Object.keys(c.shares).map(Number).find((id) => id !== me && w.persons[id] !== undefined && c.shares[id]! > 10);
        if (seller !== undefined) applyCommand(w, { c: 'offerBuyPrivate', companyId: c.id, sellerId: seller, shares: 2, pricePerShare: 2 * price });
      }
      for (const { id, status } of Object.values(w.rounds)) if (status === 'open') applyCommand(w, { c: 'subscribeRound', roundId: id, amount: 200_000_00 });
      const { offers, listings, bids, courtship } = w.player!;
      done.push(...(Object.keys(offers).length > 0 ? ['offers'] : []), ...(Object.keys(listings).length > 0 ? ['listings'] : []), ...(Object.keys(bids).length > 0 ? ['bids'] : []), ...(courtship !== null ? ['courtship'] : []), ...(Object.values(w.rounds).some(({ status, commitments }) => status === 'open' && commitments[me] !== undefined) ? ['rounds'] : []),
        ...(w.persons[me]!.study !== undefined ? ['study'] : []), ...(w.motionIds.some((id) => w.motions[id]!.proposerId === me) ? ['motions'] : []));
      if (w.persons[heirId]?.deathDay !== null) continue;
      w.wills[me] = { day: w.day, heirId, shares: {}, cash: [], rest: [[heirId, 1000]] };
      if (how === 'dies') transfer(w, me, WORLD, w.cash[me]! + 2 * M, 'living');
      const next = pass(w, how, heirId, where);
      expect(next, where).not.toBeNull();
      expect(attentionOf(next!, how === 'dies' ? to.spouse : me), where).toBeLessThanOrEqual(w.pack.params.team.attentionLimit);
      advanceDays(next!, 100);
      w = reopened(next!, `${where}, a hundred days later`);
      expect(w.playerId, where).toBe(heirId);
    }
    expect([...new Set(done)].sort(), done.join(' ')).toEqual(expect.arrayContaining(['listings', 'motions', 'offers', 'rounds', 'study']));
  }, 600_000);

  /** Whoever is played has married into a family of whom nobody else is left, and has nobody by blood: the law gives to nobody who might go on. */
  function amongInLaws() {
    const { w, me, parents } = alone(40, 0.12), born = w.day - Math.ceil(50 * YEAR);
    const bring = (firstName: string, birthDay: number, parentIds: Id[]) => bringKin(w, { firstName, lastName: 'Riva', sex: 'm', birthDay, familyId: null, kin: { parents: parentIds, partners: [], children: [] } }).id;
    const spouse = bring('Bruno', born, []), inLaw = bring('Lino', born - 9_000, []);
    setExtra(w.persons[inLaw]!, 'kin', { parents: [], partners: [], children: [spouse] });
    setExtra(w.persons[spouse]!, 'kin', { parents: [inLaw], partners: [], children: [] });
    beginWedding(w, me, spouse, { ownWorth: 0, warmth: 90 });
    for (const id of [spouse, ...parents]) {
      w.persons[id]!.deathDay = w.day;
      rememberThoseWhoDied(w, [id]);
      buryDead(w, id);
      letGoOfDead(w, [id]);
    }
    return { w, me, inLaw };
  }

  it('who retires to somebody who is no heir of theirs is told before that they would have nothing; keeps what they have, but of the boards no more than anybody may, those where they have least first; and it is told', () => {
    const { w: began, me, inLaw } = amongInLaws(), limit = began.pack.params.team.attentionLimit;
    aged(began, me, 70);
    manySeats(began, 400);
    expect(relationOf(began, me, inLaw)).toBe('parentInLaw');
    expect(retirementView(began, me, inLaw)!.day).toMatchObject({ isLeftOut: true, value: 0 });
    const seats = (w: World) => w.companyIds.filter((id) => w.companies[id]!.board?.seats.some(({ personId }) => personId === me));
    const before = seats(began), w = pass(began, 'retires', inLaw, 'to a father-in-law')!, after = seats(w);
    expect([before.length > after.length + 5, after.length > 5, attentionOf(w, me) <= limit], `${before.length}, ${after.length}`).toEqual([true, true, true]);
    const worth = (id: Id) => (w.companies[id]!.shares[me]! / w.companies[id]!.sharesOutstanding) * marketValue(w, w.companies[id]!);
    expect(Math.min(...after.map(worth))).toBeGreaterThanOrEqual(Math.max(...before.filter((id) => !after.includes(id)).map(worth)) * 0.999);
    const told = (kind: 'seatsLeft' | 'inherited') => newsView(w, inLaw, 0, 1, true, [kind]).rows[0]!.data;
    expect([told('seatsLeft'), told('inherited')]).toEqual([expect.objectContaining({ n: before.length - after.length }), expect.objectContaining({ none: 1 })]);
    advanceDays(w, 200);
    expect(attentionOf(w, me)).toBeLessThanOrEqual(limit);
    reopened(w, 'to a father-in-law, after half a year');
    // A will makes them the heir, and nothing more is said of it.
    const { w: other, me: mine, inLaw: named } = amongInLaws();
    aged(other, mine, 70);
    other.wills[mine] = { day: other.day, heirId: named, shares: {}, cash: [], rest: [[named, 1000]] };
    expect(retirementView(other, mine, named)!.day.isLeftOut).toBe(false);
  }, 120_000);

  it('who retires while the boards vote leaves the seats there too, and it is told how many, apart from those that are too many; once it is over they may have some of them again', () => {
    for (const some of [true, false]) {
      const { w: began, me, inLaw } = amongInLaws(), limit = began.pack.params.team.attentionLimit;
      aged(began, me, 70);
      manySeats(began, some ? 400 : 6);
      const seats = (w: World) => w.companyIds.filter((id) => w.companies[id]!.board?.seats.some(({ personId }) => personId === me));
      const before = seats(began), voting = before.filter((_, i) => !some || i % 2 === 0);
      for (const id of voting) {
        const m = openMotion(began, id, 'course', null, { course: 0 });
        m.votingFromDay = began.day;
        expect(isBoardVoting(began, began.companies[id]!), String(id)).toBe(true);
      }
      const w = pass(began, 'retires', inLaw, 'while they vote')!, after = seats(w);
      expect(after.filter((id) => voting.includes(id))).toEqual([]);
      const told = newsView(w, inLaw, 0, 9, true, ['seatsLeft']).rows.map(({ data }) => data);
      const [frozen, beyond] = [told.find(({ voting: isVoting }) => isVoting === 1), told.find(({ voting: isVoting }) => isVoting === undefined)];
      expect(frozen).toMatchObject({ n: voting.length });
      expect(Number(beyond?.n ?? 0)).toBe(before.length - voting.length - after.length);
      expect(beyond !== undefined).toBe(some);
      advanceDays(w, 120);
      if (!some) expect(seats(w).length).toBeGreaterThan(0);
      expect(attentionOf(w, me)).toBeLessThanOrEqual(limit);
      reopened(w, 'once they have voted');
    }
  }, 240_000);

  it('nobody is offered to retire to who is no relative, however long the chain of weddings between the two, and would be refused', () => {
    const { w, me, inLaw } = amongInLaws();
    aged(w, me, 70);
    const bring = (firstName: string, sex: 'm' | 'f', parents: Id[]) => bringKin(w, { firstName, lastName: 'Riva', sex, birthDay: w.day - 16_000, familyId: null, kin: { parents, partners: [], children: [] } }).id;
    const brother = bring('Ugo', 'm', [inLaw]), wife = bring('Eva', 'f', []);
    setExtra(w.persons[inLaw]!, 'kin', { ...kinOf(w, inLaw), children: [...kinOf(w, inLaw).children, brother] });
    beginWedding(w, brother, wife);
    expect([relationOf(w, me, brother), relationOf(w, me, wife)]).toEqual(['siblingInLaw', null]);
    const { heirs } = retirementView(w, me)!;
    expect([heirs.includes(brother), heirs.includes(wife)]).toEqual([true, false]);
    for (const heirId of heirs) expect(retirementView(w, me, heirId), String(heirId)).not.toBeNull();
    expect(applyCommand(w, { c: 'retire', heirId: wife, tax: 0 })).toEqual({ ok: false, error: 'notAnHeir' });
  }, 60_000);

  it('and if they die, on the day it is said that nothing of it comes to who goes on', () => {
    const { w: began, inLaw } = amongInLaws();
    manySeats(began, 5);
    began.persons[began.playerId!]!.deathDay = began.day + 1;
    advanceDay(began);
    expect(heirDayView(began, began.playerId!, inLaw)).toMatchObject({ isLeftOut: true, value: 0 });
    expect(applyCommand(began, { c: 'chooseHeir', personId: inLaw })).toEqual({ ok: true });
    expect(newsView(began, inLaw, 0, 1, true, ['inherited']).rows[0]!.data).toMatchObject({ none: 1 });
    reopened(began, 'to a father-in-law, after a death');
  }, 60_000);

  it('a game saved while who is played was married by the tree alone opens with the wedding written, and goes on', () => {
    const { w: began, parents: [mother, father] } = alone(), w = pass(began, 'dies', mother, 'the child')!;
    // As it was saved before.
    for (const id of [mother, father]) setExtra(w.persons[id]!, 'wed', undefined);
    const again = deserialize(serialize(w));
    expect([again.persons[mother]!.wed?.to, again.persons[father]!.wed?.to]).toEqual([father, mother]);
    advanceDays(again, 40);
    reopened(again, 'saved before');
  }, 60_000);
});
