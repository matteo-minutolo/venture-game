/** The player buys and sells: rounds, listed shares, bids received, offers to private holders. */
import { expect } from 'vitest';
import { previewBoard } from '../../../src/engine/boardPreview';
import { balance } from '../../../src/engine/ledger';
import { PUBLIC } from '../../../src/engine/types';
import type { Command, World } from '../../../src/engine/types';
import { partOf } from './shared';

export function moves(w: World, run: (cmd: Command) => void, u: (...key: number[]) => number): void {
  const player = w.playerId!;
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
    if (x < 0.5 && partOf(w, id, player) < 0.45) run({ c: 'tradeListed', companyId: id, side: 'buy', shares: Math.max(1, Math.floor(cap * u(id, 7))) });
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
  const target = (w.day - w.startDay) % 2 === 1 ? w.companies[priv[Math.floor(u(11) * priv.length)] ?? -1] : undefined;
  const round = target === undefined || target.lastRoundId === null ? undefined : w.rounds[target.lastRoundId];
  if (target === undefined || round === undefined) return;
  const [sellerId] = Object.keys(target.shares).map(Number)
    .filter((holder) => holder !== player && holder !== PUBLIC)
    .sort((a, b) => target.shares[b]! - target.shares[a]! || a - b);
  if (sellerId === undefined) return;
  const shares = Math.max(1, Math.floor(target.shares[sellerId]! * 0.7 * u(target.id, 12)));
  run({ c: 'offerBuyPrivate', companyId: target.id, sellerId, shares, pricePerShare: round.pricePerShare * 3 });
}
