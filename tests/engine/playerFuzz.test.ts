/**
 * The world is whole after every command of the player, not only after every day: a
 * game can be saved at any moment. A player with a lot of money does a bit of
 * everything in a real world, and the invariants are checked after each command.
 */
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { previewBoard } from '../../src/engine/boardPreview';
import { loadDataPack } from '../../src/engine/datapack';
import { checkInvariants } from '../../src/engine/invariants';
import { balance, transfer } from '../../src/engine/ledger';
import { addPlayer, applyCommand } from '../../src/engine/player';
import { hash01 } from '../../src/engine/rng';
import { advanceDay } from '../../src/engine/tick';
import { COURSES, PUBLIC, WORLD } from '../../src/engine/types';
import type { Command, Id, World } from '../../src/engine/types';
import { createWorld } from '../../src/engine/worldgen';
import { PLAYER } from './helpers';

/** Plays `days` days; returns how many commands of each kind were carried out, and what the player ended with. */
function play(seed: number, days: number) {
  const w: World = createWorld(loadDataPack(rawFittizioIt), { seed, scale: 0.04 });
  const player = addPlayer(w, { ...PLAYER, start: 'large' });
  transfer(w, WORLD, player, 200_000_000_00, 'seed');
  w.pack.params.lifestyles = [0, 0, 0];
  const done: Record<string, number> = {};
  const u = (...key: number[]) => hash01(w.seed, w.day, ...key, 991);
  const run = (cmd: Command) => {
    const result = applyCommand(w, cmd);
    expect(checkInvariants(w), `day ${w.day}, after ${JSON.stringify(cmd)}`).toEqual([]);
    if (result.ok) done[cmd.c] = (done[cmd.c] ?? 0) + 1;
    return result.ok;
  };
  const part = (id: Id) => (w.companies[id]!.shares[player] ?? 0) / w.companies[id]!.sharesOutstanding;
  let boardVotes = 0;
  let withDelegates = 0;

  for (let d = 0; d < days && !w.player!.gameOver; d++) {
    advanceDay(w);
    // After every day too: what the day settles of the player's (offers answered, bids, rounds closed) must leave the world whole.
    expect(checkInvariants(w), `day ${w.day}`).toEqual([]);
    for (const id of [...w.attention.motionIds]) {
      const m = w.motions[id]!;
      const x = u(id, 1);
      // Board items are left open for days: meanwhile the shares of those who sit there change hands.
      if (x < (m.body === 'board' ? 0.8 : 0.25) || m.status !== 'open') continue;
      const before = Object.keys(m.votes).length;
      if (!run({ c: 'castVote', motionId: id, vote: u(id, 18) < 0.5 ? 'yes' : 'no' }) || m.body !== 'board') continue;
      boardVotes += 1;
      if (Object.keys(m.votes).length - before > 1) withDelegates += 1;
    }
    for (const id of [...w.roundIds]) {
      const round = w.rounds[id]!;
      if (round.status !== 'open' || u(id, 2) > 0.2) continue;
      const amount = Math.min(balance(w, player), Math.max(round.minTicket, Math.round(round.targetAmount * (0.2 + 0.8 * u(id, 3)))));
      const wantsSeat = u(id, 4) < 0.7;
      const issued = Math.floor(round.targetAmount / round.pricePerShare);
      const change = { holderId: player, sharesDelta: Math.floor(amount / round.pricePerShare), issued, investorSeat: wantsSeat };
      const before = JSON.stringify(w.companies[round.companyId]);
      previewBoard(w, w.companies[round.companyId]!, change);
      expect(JSON.stringify(w.companies[round.companyId])).toBe(before);
      run({ c: 'subscribeRound', roundId: id, amount, wantsSeat });
      if (u(id, 5) < 0.1) run({ c: 'cancelSubscription', roundId: id });
    }
    // Listed companies: in and out across the fifths.
    for (const id of w.companyIds.filter((other) => w.companies[other]!.listed).slice(0, 5)) {
      const c = w.companies[id]!;
      const cap = Math.floor(c.sharesOutstanding * w.pack.params.listedDailyVolumeCap);
      const [x, held] = [u(id, 6), c.shares[player] ?? 0];
      if (x < 0.5 && part(id) < 0.45) run({ c: 'tradeListed', companyId: id, side: 'buy', shares: Math.max(1, Math.floor(cap * u(id, 7))) });
      else if (x > 0.75 && held > 0) run({ c: 'tradeListed', companyId: id, side: 'sell', shares: Math.max(1, Math.min(held, Math.floor(cap * u(id, 8)))) });
    }
    for (const bid of Object.values(w.player!.bids)) {
      if (u(bid.id, 9) < 0.3) run({ c: 'acceptBid', bidId: bid.id, shares: Math.max(1, Math.floor(bid.shares * u(bid.id, 10))) });
    }
    // A generous offer to the largest holder of a private company, every few days.
    // Half of the time where the player sits on the board.
    const all = w.companyIds.filter((other) => !w.companies[other]!.listed);
    const sat = all.filter((other) => w.companies[other]!.board?.seats.some((seat) => seat.personId === player));
    const priv = sat.length > 0 && u(19) < 0.5 ? sat : all;
    const target = d % 2 === 0 ? w.companies[priv[Math.floor(u(11) * priv.length)] ?? -1] : undefined;
    const round = target === undefined || target.lastRoundId === null ? undefined : w.rounds[target.lastRoundId];
    if (target !== undefined && round !== undefined) {
      const [sellerId] = Object.keys(target.shares).map(Number)
        .filter((holder) => holder !== player && holder !== PUBLIC)
        .sort((a, b) => target.shares[b]! - target.shares[a]! || a - b);
      if (sellerId !== undefined) {
        const shares = Math.max(1, Math.floor(target.shares[sellerId]! * 0.7 * u(target.id, 12)));
        run({ c: 'offerBuyPrivate', companyId: target.id, sellerId, shares, pricePerShare: round.pricePerShare * 3 });
      }
    }
    if (d % 20 !== 7) continue;
    for (const id of [...w.companyIds]) {
      if (w.companies[id] === undefined || part(id) < 0.1) continue;
      run({ c: 'proposeCourse', companyId: id, course: COURSES[Math.floor(u(id, 13) * 3)]! });
      if (u(id, 14) < 0.4) run({ c: 'proposeMotion', companyId: id, kind: 'appointIndependent' });
      const independent = w.companies[id]!.board?.seats.find((seat) => seat.kind === 'independent' && seat.personId !== player);
      if (independent !== undefined && u(id, 15) < 0.4) {
        run({ c: 'proposeMotion', companyId: id, kind: 'revokeIndependent', personId: independent.personId });
      }
      if (u(id, 16) < 0.2) run({ c: 'proposeMotion', companyId: id, kind: 'replaceCeo' });
      if (!w.companies[id]!.listed && u(id, 17) < 0.3) {
        run({ c: 'listForSale', companyId: id, shares: Math.max(1, Math.floor((w.companies[id]!.shares[player] ?? 0) * 0.4)), pricePerShare: 1 });
      }
    }
  }
  const seats = Object.values(w.companies)
    .flatMap((c) => c.board?.seats ?? []).filter((seat) => seat.personId === player || seat.holderId === player);
  return { w, done, boardVotes, withDelegates, seats: seats.length, delegates: seats.filter((seat) => seat.personId !== player).length };
}

describe('invariants hold after every command', () => {
  it.each([61, 62])('in a real world where the player does a bit of everything (seed %i)', (seed) => {
    const { done, boardVotes, withDelegates } = play(seed, 300);
    // The game was really played: hundreds of commands, votes on boards among them, some cast for several seats.
    const all = Object.values(done).reduce((sum, n) => sum + n, 0);
    expect(all).toBeGreaterThan(300);
    for (const c of ['castVote', 'subscribeRound', 'tradeListed', 'offerBuyPrivate', 'proposeCourse'] as const) {
      expect(done[c] ?? 0, c).toBeGreaterThan(0);
    }
    expect(boardVotes).toBeGreaterThan(10);
    expect(withDelegates).toBeGreaterThan(0);
  }, 300_000);

  it('and the same commands give the same world', () => {
    const [a, b] = [play(63, 120), play(63, 120)];
    expect(JSON.stringify(a.w)).toBe(JSON.stringify(b.w));
  }, 300_000);
});
