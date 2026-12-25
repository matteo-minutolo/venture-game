/**
 * Acceptance of delivery 2A: a board is a room. Two worlds are made the same way; in the
 * second a board has an item on its table that the player, who does not sit there, may
 * not know of. Everything the game answers to the player — every query of the protocol,
 * the answer to every command, the notices that come with them — must then be the same
 * in both, before and after the player has tried all they can do there.
 */
import { describe, expect, it } from 'vitest';
import { seatsOf, setChair, syncBoard } from '../../src/engine/board';
import { dayFromIso } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { deferItem, isBoardVoting, openMotion } from '../../src/engine/governance';
import { checkInvariants } from '../../src/engine/invariants';
import { accessOf } from '../../src/engine/knowledge';
import { transfer } from '../../src/engine/ledger';
import { addRole } from '../../src/engine/roles';
import { WORLD } from '../../src/engine/types';
import type { Command, Company, Id, MotionKind, World } from '../../src/engine/types';
import { createSimHandler } from '../../src/worker/handler';
import type { FromWorker } from '../../src/worker/protocol';
import { mkCompany, mkFund, mkPerson, withPlayer } from './helpers';

const TOTAL = 100_000;
const KINDS = ['acquire', 'capitalIncrease', 'dividend', 'course', 'replaceCeo', 'ceoPay', 'electChair'] as const;
type Kind = (typeof KINDS)[number];
/** On the table and being voted; put down for the next meeting; put off once by the Chair. */
const STATES = ['voting', 'waiting', 'deferred'] as const;
type State = (typeof STATES)[number];
/** What a Chair may not put off: their own election, the removal of the CEO, the money the company asks for. */
const canBe = (kind: Kind, state: State) => state !== 'deferred' || !['replaceCeo', 'electChair', 'capitalIncrease'].includes(kind);

/** A company whose founder leads it with `founderPart` of `TOTAL` shares; `holders` came the day after; the board follows. */
function company(w: World, founderPart: number, holders: [Id, number][] = [], over: Partial<Company> = {}) {
  const founder = mkPerson(w).id;
  const c = mkCompany(w, { ceoId: founder, ...over });
  issueShares(w, c.id, founder, Math.round(founderPart * TOTAL));
  w.day += 1;
  for (const [holderId, part] of holders) issueShares(w, c.id, holderId, Math.round(part * TOTAL));
  syncBoard(w, c);
  return { c, founder };
}

/**
 * A mature company with a profit, of which the player holds `part` and no seat, and a
 * smaller one its board may want to buy, of which the player holds a tenth. With
 * `hidden`, the board of the first has an item of that kind in that state; with `works`,
 * the player runs its finance.
 */
function world(part: number, hidden: { kind: Kind; state: State } | null, works = false) {
  const w = withPlayer('large');
  w.pack.params.lifestyles = [0, 0, 0];
  w.day = dayFromIso('2027-02-10');
  const player = w.playerId!;
  transfer(w, WORLD, player, 100_000_000_00, 'seed');
  const fund = mkFund(w).id;
  const holders: [Id, number][] = part > 0 ? [[player, part], [fund, 0.25]] : [[fund, 0.25]];
  const history = Array.from({ length: 12 }, (_, i) => ({
    day: w.day - (12 - i) * 30, revenue: 100_000_00, profit: 50_000_00, cash: 0, valuation: 0,
  }));
  const { c, founder } = company(w, 0.6, holders, {
    stage: 'mature', course: 'profit', costsM: 50_000_00, revenueM: 100_000_00, history,
  });
  c.courseSinceDay = w.day - 400;
  transfer(w, WORLD, c.id, 10_000_000_00, 'seed');
  const target = company(w, 0.9, [[player, 0.1]]);
  // Somebody chairs that board, in both worlds.
  if (c.board!.chairId === null) {
    expect(c.board!.seats.some(({ personId }) => personId !== player && setChair(w, c, personId))).toBe(true);
  }
  if (works) {
    c.execs.finance = { personId: player, sinceDay: w.day, salaryM: 0 };
    addRole(w, { personId: player, companyId: c.id, kind: 'cLevel', area: 'finance', sinceDay: w.day });
    expect(accessOf(w, player, c)).toBe('insider');
  }
  // A fifth of the company is a seat: below it the player is outside the room.
  expect(seatsOf(c, player)).toBe((c.shares[player] ?? 0) >= c.sharesOutstanding / 5 ? 1 : 0);
  expect(c.board!.seats.length).toBeGreaterThan(0);

  if (hidden === null) {
    // The number the hidden item takes in the other world: what the player makes afterwards is numbered alike in both.
    w.nextId += 1;
  } else {
    const payload: Partial<Record<MotionKind, Record<string, number>>> = {
      acquire: { targetId: target.c.id, premiumPermille: 300 }, capitalIncrease: { targetAmount: 1_000_000_00 },
      dividend: { total: 1_000_00 }, course: { course: 1 }, ceoPay: { payM: 1_000_00 }, electChair: { personId: founder },
    };
    const m = openMotion(w, c.id, hidden.kind, null, payload[hidden.kind] ?? {}, { atNextMeeting: hidden.state !== 'voting' });
    expect(m.body).toBe('board');
    if (hidden.state === 'deferred') expect(deferItem(w, m.id, c.board!.chairId!)).toBe('ok');
    expect(isBoardVoting(w, c)).toBe(hidden.state === 'voting');
  }
  expect(checkInvariants(w)).toEqual([]);
  return { w, player, c, founder, fund, target: target.c, firstNew: w.nextId };
}

/** Everything the player can ask about those companies and people, by the names the interface uses. */
function questions({ c, founder, fund, target, player }: ReturnType<typeof world>): [string, unknown[]][] {
  const held = c.shares[player] ?? 0;
  const deal = (sharesDelta: number, otherId: Id | null) =>
    ['boardPreview', [c.id, { sharesDelta, viaRoundId: null, amount: 0, wantsSeat: false, otherId }]] as [string, unknown[]];
  return [
    ['header', []],
    ['companies', [{}, { by: 'name', dir: 'asc' }, 0, 50]],
    ['company', [c.id]], ['company', [target.id]],
    ['profile', [c.id]], ['profile', [target.id]],
    ['news', [0, 200, false, undefined]], ['news', [0, 200, true, undefined]],
    ['sectors', []],
    ['rankings', ['persons', 50]], ['rankings', ['companies', 50]],
    ['portfolio', []], ['deals', []], ['decisions', []], ['character', []], ['overview', []], ['rules', []],
    ['person', [founder]], ['person', [player]], ['person', [c.board!.seats[0]!.personId]],
    ['fameRanking', [50]],
    // Invented deals: a fifth more, all the founder has, most of the fund's, a sale of everything.
    deal(20_000, founder), deal(c.shares[founder]!, founder), deal(20_000, fund),
    ...(held > 0 ? [deal(-held, fund), deal(-held, null)] : []),
    ['boardPreview', [target.id, { sharesDelta: 50_000, viaRoundId: null, amount: 0, wantsSeat: false, otherId: target.ceoId }]],
  ];
}

/** Everything the interface lets the player try there, allowed or not: dealing, asking the board, proposing. */
function attempts({ c, founder, fund, target }: ReturnType<typeof world>): Command[] {
  return [
    { c: 'offerBuyPrivate', companyId: c.id, sellerId: fund, shares: 1_000, pricePerShare: 1_00 },
    { c: 'offerBuyPrivate', companyId: target.id, sellerId: target.ceoId, shares: 1_000, pricePerShare: 1_00 },
    { c: 'listForSale', companyId: c.id, shares: 100, pricePerShare: 1_000_00 },
    { c: 'listForSale', companyId: target.id, shares: 100, pricePerShare: 1_000_00 },
    { c: 'proposeCourse', companyId: c.id, course: 'growth' },
    { c: 'proposeCourse', companyId: c.id, course: 'balance' },
    { c: 'proposeCourse', companyId: c.id, course: 'profit' },
    { c: 'proposeMotion', companyId: c.id, kind: 'replaceCeo' },
    { c: 'proposeMotion', companyId: c.id, kind: 'dividend' },
    { c: 'proposeMotion', companyId: c.id, kind: 'appointIndependent' },
    { c: 'proposeMotion', companyId: c.id, kind: 'revokeIndependent', personId: founder },
    { c: 'proposeMotion', companyId: c.id, kind: 'replaceCeo' },
    { c: 'proposeCourse', companyId: c.id, course: 'growth' },
    // Last, for they freeze dealings: the answers above must not depend on them.
    { c: 'proposeMotion', companyId: c.id, kind: 'seekSale' },
    { c: 'proposeMotion', companyId: c.id, kind: 'liquidation' },
    { c: 'proposeMotion', companyId: target.id, kind: 'seekSale' },
  ];
}

/** What the game says to the player from the first question to the last, as the interface receives it. */
function heard(setup: ReturnType<typeof world>): string[] {
  const sent: FromWorker[] = [];
  const handler = createSimHandler((m) => sent.push(m));
  handler.handle({ t: 'load', world: setup.w });
  expect(sent.find((m) => m.t === 'loadError')).toBeUndefined();
  let rid = 0;
  const ask = () => questions(setup).forEach(([q, args]) => handler.handle({ t: 'query', rid: ++rid, q, args }));
  ask();
  for (const cmd of attempts(setup)) {
    handler.handle({ t: 'command', rid: ++rid, cmd });
    // After each, what the player would look at next.
    for (const q of ['decisions', 'deals', 'header']) handler.handle({ t: 'query', rid: ++rid, q, args: [] });
    handler.handle({ t: 'query', rid: ++rid, q: 'company', args: [setup.c.id] });
  }
  ask();
  expect(checkInvariants(handler.world!)).toEqual([]);
  return inOrder(sent.map((m) => JSON.stringify(m)), setup.firstNew);
}

/**
 * The numbers the game gives to what is made after the set-up (offers, lots, items) are
 * compared by the order in which they are first heard of, not by their value: a request
 * that joins an item the board already had makes no new item, and every number after it
 * is one lower. The interface shows none of them.
 */
function inOrder(messages: string[], firstNew: Id): string[] {
  const order = new Map<string, number>();
  return messages.map((m) => m.replace(/"(id|motionId|offerId|listingId)":(\d+)/g, (whole, key: string, n: string) => {
    if (Number(n) < firstNew) return whole;
    if (!order.has(n)) order.set(n, order.size);
    return `"${key}":"new ${order.get(n)}"`;
  }));
}

describe('a board that has something on its table, seen by a shareholder who does not sit there', () => {
  for (const part of [0, 0.02, 0.15]) {
    it(`answers every question and every command as if it had nothing, to who holds ${part * 100}%`, { timeout: 120_000 }, () => {
      const plain = heard(world(part, null));
      // The questions are answered, and some of the commands are accepted: the comparison is not of two refusals.
      const answers = plain.map((m) => JSON.parse(m) as FromWorker);
      expect(answers.filter((m) => m.t === 'reply' && !m.ok)).toEqual([]);
      const accepted = answers.filter((m) => m.t === 'reply' && m.ok && (m.value as { ok?: boolean } | null)?.ok === true).length;
      expect(accepted).toBeGreaterThanOrEqual(part >= 0.1 ? 6 : 2);
      for (const kind of KINDS) {
        for (const state of STATES.filter((x) => canBe(kind, x))) {
          const other = heard(world(part, { kind, state }));
          expect(other.length, `${kind}, ${state}`).toBe(plain.length);
          // One by one, to name the first answer that gives the room away.
          other.forEach((m, i) => expect(m, `${kind}, ${state}: message ${i}`).toBe(plain[i]));
        }
      }
    });
  }

  it('stays in the room for who works there without a seat: a post opens the accounts, not the board', { timeout: 120_000 }, () => {
    for (const part of [0, 0.02]) {
      const plain = heard(world(part, null, true));
      for (const kind of KINDS) {
        for (const state of STATES.filter((x) => canBe(kind, x))) {
          const other = heard(world(part, { kind, state }, true));
          expect(other.length, `${kind}, ${state}`).toBe(plain.length);
          other.forEach((m, i) => expect(m, `${kind}, ${state}: message ${i}`).toBe(plain[i]));
        }
      }
    }
  });

  it('is seen by who sits there: the same comparison tells the two worlds apart', () => {
    // 0.4 of the shares issued after the founder's are a third of the company, and a seat.
    const [plain, seen] = [null, { kind: 'dividend', state: 'voting' } as const].map((hidden) => heard(world(0.4, hidden)));
    // Before any command: among the answers to the first questions.
    const first = plain!.findIndex((m, i) => m !== seen![i]);
    expect(first).toBeGreaterThanOrEqual(0);
    expect(first).toBeLessThan(30);
    expect(seen![first]).toContain('"pendingDecisions":1');
    expect(plain![first]).toContain('"pendingDecisions":0');
  });
});
