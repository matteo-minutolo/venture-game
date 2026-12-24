/**
 * What the player is shown before they buy, sell or subscribe is what then happens:
 * the board sketched by `previewBoard` is the board `syncBoard` leaves, for the same
 * shares, on a spread of real companies and of deals.
 */
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { grantInvestorRight, syncBoard } from '../../src/engine/board';
import { previewBoard } from '../../src/engine/boardPreview';
import type { BoardChange } from '../../src/engine/boardPreview';
import { holdersOf, issueShares, transferShares } from '../../src/engine/captable';
import { loadDataPack } from '../../src/engine/datapack';
import { isBoardVoting, openMotion, pendingMotions, voidMotion } from '../../src/engine/governance';
import { createPerson } from '../../src/engine/people';
import { hasDirectors } from '../../src/engine/roles';
import { addPlayer } from '../../src/engine/player';
import { advanceDays } from '../../src/engine/tick';
import { PUBLIC } from '../../src/engine/types';
import type { BoardSketch, Company, Id, World } from '../../src/engine/types';
import { createWorld } from '../../src/engine/worldgen';
import { mkCompany, mkFund, mkPerson, PLAYER, withPlayer } from './helpers';

interface Deal {
  what: string;
  change: BoardChange;
  /** Does to a copy of the world what the deal does to the shares. */
  carryOut: (w: World, c: Company) => void;
}

/** The deals somebody may make on the shares of the company: purchases, sales, new shares, with and without the seat of a round. */
function dealsOn(w: World, c: Company, player: Id): Deal[] {
  const deals: Deal[] = [];
  const total = c.sharesOutstanding;
  const holders = holdersOf(w, c.id).filter(({ holderId }) => holderId !== player);
  // Bought from somebody: a little, a fifth, a little more than a fifth, two fifths, most of what they have.
  for (const { holderId: sellerId, shares } of holders.slice(0, 3)) {
    for (const part of [0.05, 0.2, 0.21, 0.4, 0.6]) {
      const n = Math.min(shares, Math.ceil(part * total));
      if (n < 1) continue;
      deals.push({
        what: `buys ${n} of ${total} from ${sellerId}`,
        change: { holderId: player, sharesDelta: n, issued: 0, investorSeat: false, otherId: sellerId },
        carryOut: (copy) => transferShares(copy, c.id, sellerId, player, n),
      });
    }
  }
  // New shares: a tenth, a quarter, half of the company after the issue, taken alone or with newcomers who take as many again.
  for (const part of [0.1, 0.25, 0.5]) {
    const n = Math.max(1, Math.round((part * total) / (1 - part)));
    for (const investorSeat of [false, true]) {
      for (const others of [0, n]) {
        deals.push({
          what: `takes ${n} new shares beside ${total}${investorSeat ? ', with the seat' : ''}${others > 0 ? ', and others as many' : ''}`,
          change: { holderId: player, sharesDelta: n, issued: n + others, investorSeat },
          carryOut: (copy, company) => {
            issueShares(copy, c.id, player, n);
            // Each newcomer has too little for a seat.
            for (let left = others; left > 0;) {
              const lot = Math.min(left, Math.max(1, Math.floor((total + n + others) / 50)));
              issueShares(copy, c.id, createPerson(copy).id, lot);
              left -= lot;
            }
            if (investorSeat) grantInvestorRight(copy, company, player, 0, n);
          },
        });
      }
    }
  }
  // The player sells: one share, half, everything; to somebody who has none yet (a bid taken), to the largest other holder, or on the market.
  const mine = c.shares[player] ?? 0;
  const stranger = Object.values(w.persons).find((p) => p.deathDay === null && p.id !== player && c.shares[p.id] === undefined)!.id;
  for (const n of mine > 0 ? [1, Math.ceil(mine / 2), mine] : []) {
    for (const buyerId of c.listed ? [PUBLIC] : [stranger, ...holders.slice(0, 1).map(({ holderId }) => holderId)]) {
      deals.push({
        what: `the player sells ${n} of their ${mine} to ${buyerId}`,
        change: { holderId: player, sharesDelta: -n, issued: 0, investorSeat: false, otherId: buyerId },
        carryOut: (copy) => transferShares(copy, c.id, player, buyerId, n),
      });
    }
  }
  // A large holder sells: half, and everything, to the public if there is one, or else to the player.
  for (const { holderId, shares } of holders.filter(({ holderId: id }) => id !== PUBLIC).slice(0, 2)) {
    const buyerId = c.listed ? PUBLIC : player;
    for (const n of [Math.ceil(shares / 2), shares]) {
      deals.push({
        what: `${holderId} sells ${n} of ${total} to ${buyerId}`,
        change: { holderId, sharesDelta: -n, issued: 0, investorSeat: false, otherId: buyerId },
        carryOut: (copy) => transferShares(copy, c.id, holderId, buyerId, n),
      });
    }
  }
  return deals;
}

/** A sketch without the names: a delegate still to be chosen has none until the board has followed. */
const shape = (sketch: BoardSketch | null) => sketch === null ? null : {
  size: sketch.size, blocs: sketch.blocs, mine: sketch.mine,
  seats: sketch.seats.map(({ kind, bloc, mine }) => [kind, bloc, mine]),
};

/** The board of the company as it is, drawn for that holder. */
const boardNow = (w: World, c: Company, holderId: Id) =>
  previewBoard(w, c, { holderId, sharesDelta: 0, issued: 0, investorSeat: false }).before;

/** Whoever the preview names sits there; the seats it leaves without a name are those of delegates. */
function expectSame(seen: BoardSketch | null, actual: BoardSketch | null, what: string): void {
  expect(shape(seen), what).toEqual(shape(actual));
  seen?.seats.forEach((seat, i) => {
    if (seat.name !== null) expect(actual!.seats[i]!.name, `${what}, seat ${i}`).toBe(seat.name);
  });
}

/**
 * Runs every deal on each of the first companies; returns how many were compared, and
 * how many of them on a board that was voting.
 */
function compare(w: World, player: Id, companies: number): { compared: number; voting: number; atOnce: number } {
  const tally = { compared: 0, voting: 0, atOnce: 0 };
  const frozen = JSON.stringify(w);
  for (const id of w.companyIds.slice(0, companies)) {
    const c = w.companies[id]!;
    if (c.sharesOutstanding === 0) continue;
    // Whoever buys on the day of the foundation counts as a founder, which no preview says: a day that lasts one day.
    if (c.foundedDay === w.day) continue;
    const voting = isBoardVoting(w, c);
    for (const deal of dealsOn(w, c, player)) {
      const what = `company ${id}${voting ? ' (voting)' : ''}: ${deal.what}`;
      const { holderId } = deal.change;
      const seen = previewBoard(w, c, deal.change);
      const copy: World = JSON.parse(frozen);
      const company = copy.companies[id]!;
      deal.carryOut(copy, company);
      // Whoever sells everything may be chosen by chance as the delegate of somebody else: a draw no preview can tell.
      copy.talent = copy.talent.filter((personId) => personId !== holderId);
      syncBoard(copy, company);
      expectSame(seen.before, boardNow(w, c, holderId), `${what}, before`);
      if (!voting) {
        expectSame(seen.after, boardNow(copy, company, holderId), what);
        expect([seen.afterVote, seen.atOnce], what).toEqual([false, null]);
      } else {
        // While the board votes, only what goes at once has gone...
        expectSame(seen.atOnce ?? seen.before, boardNow(copy, company, holderId), `${what}, at once`);
        // ...and the rest follows when the vote has closed.
        for (const m of pendingMotions(copy, id)) voidMotion(copy, m, 'boardEmpty');
        company.pendingMotionIds = [];
        syncBoard(copy, company);
        const after = boardNow(copy, company, holderId);
        expectSame(seen.after, after, `${what}, after the vote`);
        expect(seen.afterVote, `${what}, afterVote`).toBe(JSON.stringify(shape(seen.atOnce ?? seen.before)) !== JSON.stringify(shape(after)));
        tally.voting += 1;
        if (seen.atOnce !== null) tally.atOnce += 1;
      }
      expect(seen.changed, `${what}, changed`).toBe(
        seen.atOnce !== null || JSON.stringify(seen.before) !== JSON.stringify(seen.after),
      );
      tally.compared += 1;
    }
  }
  expect(JSON.stringify(w)).toBe(frozen);
  return tally;
}

/**
 * Gives the player a part of every third company, taken from its largest holder, and
 * has every other board with directors vote on something.
 */
function prepare(w: World, player: Id, companies: number): void {
  w.companyIds.slice(0, companies).forEach((id, i) => {
    const c = w.companies[id]!;
    const largest = holdersOf(w, id).find(({ holderId }) => holderId !== PUBLIC);
    if (i % 3 === 0 && largest !== undefined) {
      const part = [0.12, 0.25, 0.45, 0.7][(i / 3) % 4]!;
      transferShares(w, id, largest.holderId, player, Math.max(1, Math.min(largest.shares, Math.round(part * c.sharesOutstanding))));
      syncBoard(w, c);
    }
    if (i % 2 === 0 && hasDirectors(c) && !isBoardVoting(w, c)) openMotion(w, id, 'course', null, { course: 0 });
  });
}

describe('the board the player is shown before a deal', () => {
  it('is the board the deal leaves, in a world just made', { timeout: 300_000 }, () => {
    const w = createWorld(loadDataPack(rawFittizioIt), { seed: 71, scale: 0.04 });
    const player = addPlayer(w, { ...PLAYER, start: 'large' });
    expect(compare(w, player, 60).compared).toBeGreaterThan(500);
  });

  it('and in one that has lived two years, where the player holds shares and boards are voting', { timeout: 300_000 }, () => {
    const w = createWorld(loadDataPack(rawFittizioIt), { seed: 72, scale: 0.04 });
    const player = addPlayer(w, { ...PLAYER, start: 'large' });
    advanceDays(w, 730);
    prepare(w, player, 60);
    const { compared, voting, atOnce } = compare(w, player, 60);
    expect(compared).toBeGreaterThan(500);
    expect(voting).toBeGreaterThan(100);
    // Seats the player loses by selling while the board votes go at once.
    expect(atOnce).toBeGreaterThan(5);
  });

  it('counts the seller: a quarter bought from a founder with 45% leaves the founders without a majority', () => {
    const w = withPlayer('large');
    const founder = mkPerson(w).id;
    const funds = [15, 15, 15, 10].map(() => mkFund(w).id);
    const c = mkCompany(w, { ceoId: founder, stage: 'seed' });
    issueShares(w, c.id, founder, 45_000);
    w.day += 1;
    funds.forEach((fund, i) => issueShares(w, c.id, fund, [15_000, 15_000, 15_000, 10_000][i]!));
    syncBoard(w, c);
    const player = w.playerId!;
    const seen = previewBoard(w, c, { holderId: player, sharesDelta: 25_000, issued: 0, investorSeat: false, otherId: founder });
    expect(seen.before!.blocs).toMatchObject({ founders: 2, majority: 'founders' });
    expect(seen.after!.blocs).toMatchObject({ founders: 1, investors: 1, vacant: 1, majority: 'none' });
    transferShares(w, c.id, founder, player, 25_000);
    syncBoard(w, c);
    expect(boardNow(w, c, player)!.blocs).toEqual(seen.after!.blocs);
  });

  it('says that a seat lost by selling while the board votes goes at once, and one gained waits', () => {
    const w = withPlayer('large');
    const player = w.playerId!;
    const founder = mkPerson(w).id;
    const c = mkCompany(w, { ceoId: founder, stage: 'mature', listed: true, price: 1_00 });
    issueShares(w, c.id, founder, 30_000);
    w.day += 1;
    issueShares(w, c.id, player, 20_000);
    issueShares(w, c.id, PUBLIC, 50_000);
    syncBoard(w, c);
    openMotion(w, c.id, 'dividend', null, { total: 1 });
    const sale = previewBoard(w, c, { holderId: player, sharesDelta: -1, issued: 0, investorSeat: false, otherId: PUBLIC });
    expect(sale.before!.mine).toBe(1);
    expect(sale.atOnce!.mine).toBe(0);
    expect(sale.after!.mine).toBe(0);
    expect(sale.changed).toBe(true);
    const purchase = previewBoard(w, c, { holderId: player, sharesDelta: 20_000, issued: 0, investorSeat: false, otherId: PUBLIC });
    expect(purchase.atOnce).toBeNull();
    expect(purchase.after!.mine).toBe(2);
    expect(purchase.afterVote).toBe(true);
  });
});
