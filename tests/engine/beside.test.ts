/**
 * What the engine keeps beside a world, so as not to work it out each time, is what working it out would say: day after day of a world where people are born, die and take posts, shares pass from hand to hand,
 * and the player has a family and holdings, is one of the great families and does a little of everything; people agree to vote as one, and fall out; saved and opened again too.
 */
import { describe, expect, it } from 'vitest';
import { companiesInOrder, companyAt, everyPerson, howMany, isAtWork, personOf, postsHeld, tallyOfPosts } from '../../src/engine/beside';
import { hasOutsideHolder, planSeats, seatClaims, stands, syncBoard } from '../../src/engine/board';
import { hash01 } from '../../src/engine/rng';
import { issueShares, transferShares } from '../../src/engine/captable';
import { bearChild } from '../../src/engine/children';
import { setExtra } from '../../src/engine/columns';
import { openMotion } from '../../src/engine/governance';
import { beginWedding } from '../../src/engine/household';
import { kinOf } from '../../src/engine/kin';
import { bringKin } from '../../src/engine/people';
import { retirementView } from '../../src/engine/views';
import { isInOrderStill } from '../../src/engine/inOrder';
import { letGoOfDead, rememberThoseWhoDied } from '../../src/engine/memory';
import { agreeOn, endPact, pactOf } from '../../src/engine/pacts';
import { applyCommand } from '../../src/engine/player';
import { transfer } from '../../src/engine/ledger';
import { commit, isFull, withdraw } from '../../src/engine/rounds';
import { attentionCost, attentionOf } from '../../src/engine/roles';
import { deserialize, serialize } from '../../src/engine/save';
import { studyAttention } from '../../src/engine/study';
import { whatHappens } from '../../src/engine/setbacks';
import { buryDead, advanceDay } from '../../src/engine/tick';
import { annualProfit, annualRevenue, trueValuation } from '../../src/engine/valuation';
import { WORLD } from '../../src/engine/types';
import type { Command, Company, World } from '../../src/engine/types';
import { addGroups, addHouses, addLegacy, smallWorld, withPlayer } from './helpers';
import { estateMovesOf, movesOf } from './playOn';

/** Companies by id and in order, and those of every id there has been; then it is asked of ids that nobody has yet, and of funds, who have no posts: there is nothing there today, and may be tomorrow. */
function checkCompanies(w: World): void {
  expect(companiesInOrder(w)).toEqual(w.companyIds.map((id) => w.companies[id]));
  for (const table of [w.companies, w.tombstones, w.funds]) for (const key in table) if (companyAt(w, Number(key)) !== w.companies[Number(key)]) throw new Error(`company ${key} is not that of the world`);
  for (let id = w.nextId; id < w.nextId + 400; id++) expect([companyAt(w, id), personOf(w, id), postsHeld(w, id), tallyOfPosts(w, id)]).toEqual([undefined, undefined, undefined, 0]);
  for (const key in w.funds) expect([personOf(w, Number(key)), postsHeld(w, Number(key))]).toEqual([undefined, undefined]);
}

/** The points of their posts, one after the other. */
const pointsOf = (w: World, id: number) => (w.roles[id] ?? []).reduce((sum, role) => sum + attentionCost(w, role), studyAttention(w, id));

/** People and posts by id and in order, and how many posts of each kind; and nobody who is no more. */
function checkPeople(w: World, gone: readonly number[]): void {
  checkCompanies(w);
  for (const key in w.persons) {
    const id = Number(key), posts = w.roles[id] ?? [], tally = tallyOfPosts(w, id);
    for (const kind of ['ceo', 'cLevel', 'chair', 'director'] as const) if (howMany(tally, kind) !== posts.filter((post) => post.kind === kind).length) throw new Error(`person ${id}: not so many posts of ${kind}`);
    if (isAtWork(tally) !== posts.some(({ kind }) => kind === 'ceo' || kind === 'cLevel')) throw new Error(`person ${id}: at work or not`);
    if (id !== w.playerId && attentionOf(w, id) !== pointsOf(w, id)) throw new Error(`person ${id}: their posts take ${pointsOf(w, id)}`);
  }
  expect(everyPerson(w)).toEqual(Object.values(w.persons));
  for (const key in w.persons) {
    const id = Number(key);
    if (personOf(w, id) !== w.persons[id] || postsHeld(w, id) !== w.roles[id]) throw new Error(`person ${id} is not who the world has`);
  }
  for (const id of gone) expect([personOf(w, id), postsHeld(w, id)]).toEqual([w.persons[id], w.roles[id]]);
}

/** Boards said to be as they should: the long way has nothing to do there. */
function checkBoards(w: World): number {
  let known = 0;
  for (const id of w.companyIds) {
    const c = w.companies[id]!;
    if (!isInOrderStill(c, w.playerId)) continue;
    known += 1;
    if (c.board === null) expect(hasOutsideHolder(w, c), `${id}`).toBe(false);
    else {
      expect(planSeats(w, c, seatClaims(w, c)), `${id}`).toEqual({ size: c.board.size, regrounded: [], leaving: [], toSeat: [] });
      expect(c.board.investorRights.every((right) => stands(right, c.shares)), `${id}`).toBe(true);
    }
  }
  return known;
}

/** The accounts of a year added up from its months. */
const yearOf = ({ history }: Company, field: 'revenue' | 'profit') => {
  const months = history.slice(-12);
  return months.length === 0 ? 0 : Math.round((months.reduce((sum, month) => sum + month[field], 0) * 12) / months.length);
};

/** Figures kept with a company, and what has been put in the open rounds: a copy of the world, of which nothing is kept, says the same. */
function checkFigures(w: World): void {
  const anew = structuredClone(w);
  for (const id of w.companyIds) {
    const c = w.companies[id]!;
    if (annualRevenue(c) !== yearOf(c, 'revenue') || annualProfit(c) !== yearOf(c, 'profit')) throw new Error(`company ${id}: its year is not that of its months`);
    expect(trueValuation(w, c), `${id}`).toBe(trueValuation(anew, anew.companies[id]!));
  }
  for (const id of w.roundIds) if (w.rounds[id]!.status === 'open') expect(isFull(w, w.rounds[id]!), `${id}`).toBe(isFull(anew, anew.rounds[id]!));
}

describe('beside a world there is what is in it', () => {
  it('with families, holdings, trades, pacts, deaths and what they leave, and a player who does a little of everything', () => {
    let w = withPlayer('large', { world: smallWorld(877, 0.08) });
    addLegacy(w);
    addGroups(w);
    addHouses(w);
    const everMet = new Set(Object.keys(w.persons).map(Number));
    const u = (...key: number[]) => hash01(w.seed, w.day, ...key, 994);
    let [known, deaths, agreed, over] = [0, 0, 0, 0];
    for (let day = 1; day <= 800; day++) {
      const commands: Command[] = [...movesOf(w, day), ...estateMovesOf(w, day)];
      for (const command of commands) applyCommand(w, command);
      const c = w.companies[w.companyIds[Math.floor(u(1) * w.companyIds.length)]!]!, holders = Object.keys(c.shares).map(Number);
      if (u(2) < 0.3 && holders.length > 1) {
        const [from, to] = [holders[Math.floor(u(3) * holders.length)]!, w.playerId!];
        if (from !== to) {
          transferShares(w, c.id, from, to, Math.max(1, Math.floor(c.shares[from]! * u(4))));
          expect(isInOrderStill(c, w.playerId)).toBe(false);
          syncBoard(w, c);
        }
      }
      if (u(7) < 0.1) {
        // Two who have shares of it, and not through a holding, vote as one from today: until it is seen that they are no relatives, or one of them has fallen out.
        const people = Object.keys(c.shares).map(Number).filter((id) => w.persons[id]?.deathDay === null && pactOf(w, c, id) === null);
        if (people.length > 1) {
          agreeOn(w, c, people[0]!, people.slice(0, 2));
          expect(isInOrderStill(c, w.playerId)).toBe(false);
          agreed += 1;
          checkBoards(w);
        }
      }
      if (u(8) < 0.05) for (const pact of Object.values(w.pacts).slice(-1)) {
        endPact(w, pact);
        over += 1;
        checkBoards(w);
      }
      if (u(5) < 0.05) {
        const someone = w.persons[w.companies[w.companyIds[Math.floor(u(6) * w.companyIds.length)]!]!.ceoId]!;
        if (someone.id !== w.playerId && someone.deathDay === null) {
          someone.deathDay = w.day;
          rememberThoseWhoDied(w, [someone.id]);
          buryDead(w, someone.id);
          letGoOfDead(w, [someone.id]);
          deaths += 1;
        }
      }
      advanceDay(w);
      for (const key in w.persons) everMet.add(Number(key));
      if (day % 5 === 0) {
        checkPeople(w, [...everMet]);
        known += checkBoards(w);
      }
      if (day % 40 === 0) checkFigures(w);
      if (day % 190 === 0) {
        w = deserialize(serialize(w));
        checkPeople(w, [...everMet]);
      }
    }
    // It has been put to the test.
    expect(known).toBeGreaterThan(1_000);
    expect(deaths).toBeGreaterThan(10);
    expect([agreed > 20, over > 0, Object.keys(w.houses).length > 1]).toEqual([true, true, true]);
    expect(Object.keys(w.persons).length).toBeLessThan(everMet.size);
  }, 300_000);
});

describe('beside a world in which somebody else comes to be played there is what is in it', () => {
  const everybody = (w: World, met: Set<number>) => { for (const key in w.persons) met.add(Number(key)); };
  /** That day and the weeks after, a company or two changing hands in each. */
  function goesOn(w: World, met: Set<number>, days: number): number {
    let known = 0;
    for (let day = 0; day < days; day++) {
      everybody(w, met);
      checkPeople(w, [...met]);
      known += checkBoards(w);
      const c = w.companies[w.companyIds[(7 * day) % w.companyIds.length]!]!, from = Object.keys(c.shares).map(Number).find((id) => id !== w.playerId && w.persons[id]?.deathDay === null);
      if (from !== undefined && day % 3 === 0) {
        transferShares(w, c.id, from, w.playerId!, Math.max(1, Math.floor(c.shares[from]! / 2)));
        syncBoard(w, c);
      }
      advanceDay(w);
    }
    return known;
  }
  const seatsOf = (w: World, id: number) => w.companyIds.filter((one) => w.companies[one]!.board?.seats.some(({ personId }) => personId === id));
  /** Of 70 years, with a majority of so many companies and a seat on the board of each. */
  function rich(w: World, companies: number): void {
    const me = w.playerId!;
    w.persons[me]!.birthDay = w.day - 70 * 366;
    for (const id of w.companyIds.filter((one) => w.companies[one]!.stage !== 'idea').slice(0, companies)) {
      issueShares(w, id, me, 2 * w.companies[id]!.sharesOutstanding);
      Object.assign(w.player!.costBasis, { [id]: 1 });
      w.player!.everHeld[id] ??= w.day;
      syncBoard(w, w.companies[id]!);
    }
  }
  const retire = (w: World, heirId: number) => expect(applyCommand(w, { c: 'retire', heirId, tax: retirementView(w, w.playerId!, heirId)!.tax })).toEqual({ ok: true });

  it('who retires to somebody who has nothing of it, and leaves the seats that are too many, and those on boards that vote', () => {
    const w = withPlayer('large', { world: smallWorld(880, 0.12) }), me = w.playerId!, met = new Set<number>();
    const bring = (firstName: string, birthDay: number) => bringKin(w, { firstName, lastName: 'Riva', sex: 'm', birthDay, familyId: null, kin: { parents: [], partners: [], children: [] } }).id;
    const [spouse, inLaw] = [bring('Bruno', w.day - 18_000), bring('Lino', w.day - 27_000)];
    setExtra(w.persons[inLaw]!, 'kin', { parents: [], partners: [], children: [spouse] });
    setExtra(w.persons[spouse]!, 'kin', { parents: [inLaw], partners: [], children: [] });
    beginWedding(w, me, spouse, { ownWorth: 0, warmth: 90 });
    everybody(w, met);
    for (const id of [spouse, ...kinOf(w, me).parents]) {
      w.persons[id]!.deathDay = w.day;
      rememberThoseWhoDied(w, [id]);
      buryDead(w, id);
      letGoOfDead(w, [id]);
    }
    rich(w, 400);
    expect(goesOn(w, met, 3)).toBeGreaterThan(0);
    const before = seatsOf(w, me);
    for (const id of before.slice(0, 5)) openMotion(w, id, 'course', null, { course: 0 }).votingFromDay = w.day;
    retire(w, inLaw);
    const left = before.filter((id) => !seatsOf(w, me).includes(id));
    expect(left.length).toBeGreaterThan(10);
    // Of none of these is it still said that the board is as it was.
    expect(left.filter((id) => isInOrderStill(w.companies[id]!, w.playerId))).toEqual([]);
    expect(goesOn(w, met, 45)).toBeGreaterThan(100);
  }, 200_000);

  it('a parent, who is married by the tree alone, and then the other; a widow of another great family, her children, and one of them', () => {
    const w = withPlayer('large', { world: smallWorld(881, 0.08) }), me = w.playerId!, [mother, father] = kinOf(w, me).parents as [number, number], met = new Set<number>();
    rich(w, 30);
    const other = structuredClone(w);
    w.persons[me]!.deathDay = w.day + 1;
    advanceDay(w);
    expect(applyCommand(w, { c: 'chooseHeir', personId: mother })).toEqual({ ok: true });
    expect(goesOn(w, met, 10)).toBeGreaterThan(0);
    w.persons[mother]!.birthDay = w.day - 71 * 366;
    retire(w, father);
    expect(goesOn(w, met, 30)).toBeGreaterThan(100);

    const { children: [[pia]] } = addHouses(other), seen = new Set<number>();
    beginWedding(other, me, pia, { ownWorth: 0, warmth: 90 });
    other.wills[me] = { day: other.day, heirId: pia, shares: {}, cash: [], rest: [[pia, 1000]] };
    retire(other, pia);
    const one = bearChild(other, [pia, me], other.day);
    bearChild(other, [pia, me], other.day);
    expect(goesOn(other, seen, 20)).toBeGreaterThan(50);
    other.persons[pia]!.birthDay = other.day - 72 * 366;
    other.persons[one]!.birthDay = other.day - 30 * 366;
    other.wills[pia] = { day: other.day, heirId: one, shares: {}, cash: [], rest: [[one, 1000]] };
    retire(other, one);
    expect(goesOn(other, seen, 30)).toBeGreaterThan(50);
  }, 300_000);
});

it('what happens to a company in a month is the same whoever has asked before, and for whatever month', () => {
  const w = smallWorld(878, 0.05);
  w.pack.params.setbacks.worldPerYear = 6;
  const said = new Map<string, string | null>();
  const first = 12 * 2027;
  for (const id of w.companyIds) for (let month = first; month < first + 80; month++) {
    // A copy of which nothing is kept, so that each month is worked out by itself.
    said.set(`${id}:${month}`, whatHappens(w, { ...w.companies[id]! }, 6, month)?.id ?? null);
  }
  let happened = 0;
  // One after the other as in a game, then with months left out, and back again.
  for (const step of [1, 7, 31, -1]) {
    for (const id of w.companyIds) for (let i = 0; i < 80; i += Math.abs(step)) {
      const month = step > 0 ? first + i : first + 79 - i, what = whatHappens(w, w.companies[id]!, 6, month)?.id ?? null;
      if (what !== said.get(`${id}:${month}`)) throw new Error(`company ${id}, month ${month}: ${what} and not ${said.get(`${id}:${month}`)}`);
      if (what !== null) happened += 1;
    }
  }
  expect(happened).toBeGreaterThan(100);
});

it('a round is full from when somebody covers it, and no more once they take their money back', () => {
  const w = withPlayer('large', { world: smallWorld(879, 0.1) }), me = w.playerId!;
  transfer(w, WORLD, me, 1_000_000_000_00, 'seed');
  const open = w.roundIds.map((id) => w.rounds[id]!).filter((round) => round.status === 'open' && !isFull(w, round));
  expect(open.length).toBeGreaterThan(3);
  for (const round of open) {
    expect(commit(w, round.id, me, 3 * round.targetAmount)).toBe('ok');
    expect(isFull(w, round)).toBe(true);
    withdraw(w, round.id, me);
    expect(isFull(w, round)).toBe(false);
  }
});
