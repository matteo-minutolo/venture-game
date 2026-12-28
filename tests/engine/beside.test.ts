/**
 * What the engine keeps beside a world, so as not to work it out each time, is what working it out would say: day after day of a world where people are born, die and take posts, shares pass from hand to hand,
 * and the player has a family and holdings and does a little of everything; relatives agree to vote as one, and fall out; saved and opened again too.
 */
import { describe, expect, it } from 'vitest';
import { everyPerson, personOf, postsHeld } from '../../src/engine/beside';
import { hasOutsideHolder, planSeats, seatClaims, stands, syncBoard } from '../../src/engine/board';
import { note } from '../../src/engine/bonds';
import { hash01 } from '../../src/engine/rng';
import { transferShares } from '../../src/engine/captable';
import { isInOrderStill } from '../../src/engine/inOrder';
import { letGoOfDead, rememberThoseWhoDied } from '../../src/engine/memory';
import { applyCommand } from '../../src/engine/player';
import { transfer } from '../../src/engine/ledger';
import { commit, isFull, withdraw } from '../../src/engine/rounds';
import { deserialize, serialize } from '../../src/engine/save';
import { whatHappens } from '../../src/engine/setbacks';
import { buryDead, advanceDay } from '../../src/engine/tick';
import { annualProfit, annualRevenue, trueValuation } from '../../src/engine/valuation';
import { WORLD } from '../../src/engine/types';
import type { Command, Company, World } from '../../src/engine/types';
import { addGroups, addLegacy, smallWorld, withPlayer } from './helpers';
import { holdingMovesOf, movesOf } from './playOn';

/** People and posts by id and in order; and nobody who is no more. */
function checkPeople(w: World, gone: readonly number[]): void {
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
  it('with a family, holdings, trades, pacts, deaths and what they leave, and a player who does a little of everything', () => {
    let w = withPlayer('large', { world: smallWorld(877, 0.08) });
    const { son, spouse } = addLegacy(w);
    addGroups(w);
    const everMet = new Set(Object.keys(w.persons).map(Number));
    const u = (...key: number[]) => hash01(w.seed, w.day, ...key, 994);
    let [known, deaths, agreed, over] = [0, 0, 0, 0];
    for (let day = 1; day <= 800; day++) {
      const commands: Command[] = [...movesOf(w, day), ...holdingMovesOf(w, day)];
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
      const kin = u(7) < 0.5 ? son : spouse, me = w.playerId!;
      if (u(8) < 0.15 && w.persons[kin]?.deathDay === null && (c.shares[me] ?? 0) > 0 && holders.some((id) => id !== me && c.shares[id]! > 1)) {
        // A relative has some shares of it too, thinks well of the player, and they vote as one from today.
        transferShares(w, c.id, holders.find((id) => id !== me && c.shares[id]! > 1)!, kin, 1);
        syncBoard(w, c);
        note(w, kin, me, 'event', undefined, { weight: 25, cardId: 'festa' });
        delete w.player!.pactsLeft;
        checkBoards(w);
        if (applyCommand(w, { c: 'offerPact', companyId: c.id, memberIds: [kin] }).ok) {
          expect(isInOrderStill(c, me)).toBe(false);
          agreed += 1;
          checkBoards(w);
        }
      }
      if (u(9) < 0.08) for (const pact of Object.values(w.pacts).slice(-1)) {
        expect(applyCommand(w, { c: 'leavePact', pactId: pact.id })).toEqual({ ok: true });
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
    expect([agreed > 10, over > 5]).toEqual([true, true]);
    expect(Object.keys(w.persons).length).toBeLessThan(everMet.size);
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
