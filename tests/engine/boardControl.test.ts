/**
 * Who has more than half of a company has the majority of its board: on a board of every
 * size, whatever the protected seats of the others, while it votes, once saved, and in a
 * world that lives.
 */
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { blocOf } from '../../src/engine/blocs';
import { controllerOf, grantInvestorRight, leaveSeat, majorityOf, planSeats, seatClaims, seatOf, seatsOf, syncBoard } from '../../src/engine/board';
import { previewBoard } from '../../src/engine/boardPreview';
import { issueShares, transferShares } from '../../src/engine/captable';
import { loadDataPack } from '../../src/engine/datapack';
import { castVote, isBoardVoting, openMotion, refreshAttention, voidMotion } from '../../src/engine/governance';
import { checkInvariants } from '../../src/engine/invariants';
import { deserialize, serialize } from '../../src/engine/save';
import { advanceDay, advanceDays } from '../../src/engine/tick';
import { PUBLIC } from '../../src/engine/types';
import type { Company, Id, Stage, World } from '../../src/engine/types';
import { createWorld } from '../../src/engine/worldgen';
import { mkCompany, mkFund, mkPerson, withPlayer } from './helpers';

const TOTAL = 100_000;

/** A company of `TOTAL` shares: so many are the player's, so many of each of `funds` protected investors, the rest of many small holders. */
function owned(mine: number, funds: number, stage: Stage = 'growth'): { w: World; c: Company; player: Id; funds: Id[]; small: Id } {
  const w = withPlayer('large');
  const player = w.playerId!;
  // Founded the day before: nobody who holds shares is a founder.
  const c = mkCompany(w, { ceoId: mkPerson(w).id, stage, foundedDay: w.day - 1 });
  if (mine > 0) issueShares(w, c.id, player, mine);
  const investors = Array.from({ length: funds }, () => mkFund(w).id);
  for (const id of investors) {
    issueShares(w, c.id, id, 5_000);
    grantInvestorRight(w, c, id, id, 5_000);
  }
  // The rest is of people with less than a fifth each.
  let small = 0;
  for (let left = TOTAL - mine - funds * 5_000; left > 0;) {
    small = mkPerson(w).id;
    const lot = Math.min(left, 10_000);
    issueShares(w, c.id, small, lot);
    left -= lot;
  }
  syncBoard(w, c);
  return { w, c, player, funds: investors, small };
}

/** The one invariant of this rule. */
function expectControl(w: World, c: Company): void {
  const controller = controllerOf(blocOf(w, c), c.sharesOutstanding);
  if (controller === null || c.board === null) return;
  expect(2 * seatsOf(c, controller), `company ${c.id}, holder ${controller}`).toBeGreaterThan(c.board.size);
}

describe('more than half of the shares', () => {
  it('makes 2 seats of 3, 3 of 4 or 5, 4 of 6 or 7', () => {
    expect([3, 4, 5, 6, 7].map(majorityOf)).toEqual([2, 3, 3, 4, 4]);
  });

  it.each([
    // stage, protected investors -> size, seats of the player, seats of the investors
    ['seed', 0, 3, 2, 0], ['seed', 1, 3, 2, 1], ['seed', 2, 5, 3, 2], ['seed', 3, 7, 4, 3], ['seed', 4, 7, 4, 3],
    ['growth', 0, 5, 3, 0], ['growth', 1, 5, 3, 1], ['growth', 2, 5, 3, 2], ['growth', 3, 7, 4, 3], ['growth', 4, 7, 4, 3],
    ['mature', 0, 7, 4, 0], ['mature', 2, 7, 4, 2], ['mature', 4, 7, 4, 3],
  ] as const)('%s, %i protected investors: %i seats, %i of the holder, %i of the investors', (stage, funds, size, mine, theirs) => {
    const { w, c, player, funds: investors } = owned(51_000, funds, stage);
    expect(c.board!.size).toBe(size);
    expect(seatsOf(c, player)).toBe(mine);
    expect(investors.reduce((n, id) => n + seatsOf(c, id), 0)).toBe(theirs);
    expect(checkInvariants(w)).toEqual([]);
  });

  it.each([[4, 4, 3, 1], [6, 6, 4, 2]] as const)('a board that starts at %i seats', (atLeast, size, mine, theirs) => {
    const { w, c, player } = owned(51_000, 0, 'growth');
    w.pack.params.team.board.sizeByStage.growth = atLeast;
    for (let i = 0; i < theirs; i++) {
      const fund = mkFund(w).id;
      const from = Object.keys(c.shares).map(Number).find((id) => id !== player && c.shares[id]! >= 5_000)!;
      transferShares(w, c.id, from, fund, 5_000);
      grantInvestorRight(w, c, fund, fund, 5_000);
    }
    syncBoard(w, c);
    expect([c.board!.size, seatsOf(c, player)]).toEqual([size, mine]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('keeps for the others the seats that are left, larger stakes first', () => {
    const { w, c, funds, small } = owned(51_000, 4, 'seed');
    transferShares(w, c.id, small, funds[3]!, 2_000);
    syncBoard(w, c);
    expect(funds.map((id) => seatsOf(c, id))).toEqual([1, 1, 0, 1]);
    // The right of whoever was left out is not lost: it counts again when there is room.
    expect(c.board!.investorRights).toHaveLength(4);
  });

  it('exactly half gives no majority, one share more does, and one less takes it away', () => {
    const { w, c, player, small } = owned(50_000, 3, 'seed');
    const state = () => [c.board!.size, seatsOf(c, player)];
    expect(state()).toEqual([5, 2]);
    transferShares(w, c.id, small, player, 1);
    syncBoard(w, c);
    expect(state()).toEqual([7, 4]);
    expect(checkInvariants(w)).toEqual([]);
    transferShares(w, c.id, player, small, 1);
    syncBoard(w, c);
    expect(state()).toEqual([5, 2]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('never the public, however much it holds', () => {
    expect(controllerOf({ [PUBLIC]: 90, 5: 10 }, 100)).toBeNull();
    expect(controllerOf({ 4: 50, 5: 50 }, 100)).toBeNull();
    expect(controllerOf({ 4: 49, 5: 51 }, 100)).toBe(5);
  });

  it('a holder with more seats by stake than a majority keeps them all', () => {
    const { w, c, player } = owned(100_000, 0, 'seed');
    issueShares(w, c.id, mkFund(w).id, 10);
    syncBoard(w, c);
    expect(seatsOf(c, player)).toBe(4);
    expect(c.board!.size).toBe(4);
  });

  it('the delegates vote with the holder: one vote of the player settles an item', () => {
    const { w, c, player } = owned(51_000, 3, 'seed');
    const m = openMotion(w, c.id, 'dividend', null, { total: 1 });
    castVote(w, m.id, player, 'yes');
    expect(Object.values(m.votes)).toEqual(['yes', 'yes', 'yes', 'yes']);
    expect(m.status).toBe('passed');
  });
});

describe('while the board votes', () => {
  /** What the preview of those shares says, for the board now and once the vote is over. */
  const seen = (w: World, c: Company, player: Id, sharesDelta: number, otherId: Id) =>
    previewBoard(w, c, { holderId: player, sharesDelta, issued: 0, investorSeat: false, otherId });
  /** The vote ends with nothing decided, and the board follows the shares. */
  const endVote = (w: World, c: Company) => {
    for (const id of c.pendingMotionIds) voidMotion(w, w.motions[id]!, 'boardEmpty');
    c.pendingMotionIds = [];
    refreshAttention(w);
    syncBoard(w, c);
  };

  it('who goes above half waits for the vote to close; the preview says so', () => {
    const { w, c, player, small } = owned(50_000, 3, 'seed');
    openMotion(w, c.id, 'course', null, { course: 0 });
    const shown = seen(w, c, player, 1, small);
    transferShares(w, c.id, small, player, 1);
    syncBoard(w, c);
    expect([c.board!.size, seatsOf(c, player)]).toEqual([5, 2]);
    expect(shown).toMatchObject({ afterVote: true, atOnce: null, after: { size: 7, mine: 4 } });
    expect(checkInvariants(w)).toEqual([]);
    expect(serialize(deserialize(serialize(w)))).toBe(serialize(w));
    endVote(w, c);
    expect([c.board!.size, seatsOf(c, player)]).toEqual([7, 4]);
    expect(shown.after!.blocs).toMatchObject({ investors: 7, independent: 0, vacant: 0 });
  });

  it('the player who falls to half loses the extra seats at once, delegates first; the board shrinks after', () => {
    const { w, c, player, small } = owned(50_001, 3, 'seed');
    openMotion(w, c.id, 'course', null, { course: 0 });
    const shown = seen(w, c, player, -1, small);
    transferShares(w, c.id, player, small, 1);
    syncBoard(w, c);
    expect([c.board!.size, seatsOf(c, player)]).toEqual([7, 2]);
    expect(c.board!.seats.some((seat) => seat.personId === player)).toBe(true);
    expect(shown).toMatchObject({ atOnce: { size: 7, mine: 2 }, after: { size: 5, mine: 2 } });
    expect(checkInvariants(w)).toEqual([]);
    endVote(w, c);
    expect([c.board!.size, seatsOf(c, player)]).toEqual([5, 2]);
  });

  it('a delegate who leaves is followed at once by another, who says what they had said', () => {
    const { w, c, player } = owned(51_000, 3, 'seed');
    const m = openMotion(w, c.id, 'course', null, { course: 0 });
    const delegateOf = () => c.board!.seats.find((seat) => seat.holderId === player && seat.personId !== player)!.personId;
    leaveSeat(w, c, delegateOf());
    expect(seatsOf(c, player)).toBe(4);
    // Of the others, whose seat waits for the vote to close, none.
    const investor = c.board!.seats.find((seat) => seat.holderId !== player)!.personId;
    leaveSeat(w, c, investor);
    expect(c.board!.seats).toHaveLength(6);
    // A vote already said stays said, in the mouth of whoever comes.
    m.votes = Object.fromEntries(c.board!.seats.filter((seat) => seat.holderId === player).map((seat) => [seat.personId, 'yes']));
    delete m.votes[player];
    const gone = delegateOf();
    leaveSeat(w, c, gone);
    expect(seatOf(c, gone)).toBeNull();
    expect(Object.values(m.votes)).toEqual(['yes', 'yes', 'yes']);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('somebody else who sells does not cost the player the majority of the board that is voting', () => {
    const { w, c, player, funds, small } = owned(51_000, 3, 'seed');
    openMotion(w, c.id, 'course', null, { course: 0 });
    // The board to come has five seats, three of them the player's: this one has seven until it has voted.
    transferShares(w, c.id, funds[0]!, small, 5_000);
    syncBoard(w, c);
    expect([c.board!.size, seatsOf(c, player)]).toEqual([7, 4]);
    expect(checkInvariants(w)).toEqual([]);
    expect(serialize(deserialize(serialize(w)))).toBe(serialize(w));
    endVote(w, c);
    expect([c.board!.size, seatsOf(c, player)]).toEqual([5, 3]);
    expect(checkInvariants(w)).toEqual([]);
  });
});

it('a saved game keeps the board as it is', () => {
  const { w, c, player } = owned(51_000, 4, 'growth');
  const again = deserialize(serialize(w));
  expect(again.companies[c.id]!.board).toEqual(c.board);
  expect(planSeats(again, again.companies[c.id]!, seatClaims(again, again.companies[c.id]!)))
    .toEqual({ size: 7, regrounded: [], leaving: [], toSeat: [] });
  expect(seatsOf(again.companies[c.id]!, player)).toBe(4);
});

it('holds for every company of a world, every day of two years', () => {
  const w = createWorld(loadDataPack(rawFittizioIt), { seed: 5, scale: 0.1 });
  let controlled = 0;
  const check = () => {
    for (const id of w.companyIds) {
      const c = w.companies[id]!;
      // A board that is voting follows the shares once it has voted.
      if (isBoardVoting(w, c)) continue;
      expectControl(w, c);
      if (c.board !== null && controllerOf(c.shares, c.sharesOutstanding) !== null) controlled += 1;
    }
  };
  check();
  for (let day = 0; day < 730; day++) {
    advanceDay(w);
    check();
  }
  expect(controlled).toBeGreaterThan(10_000);
  expect(checkInvariants(w)).toEqual([]);
  advanceDays(w, 1);
}, 120_000);
