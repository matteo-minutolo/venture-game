/**
 * The companies whose board is known to follow its shares already, kept beside the world and never saved: it is asked of every company each month, and of nearly all of them nothing has changed since. It is
 * known by what it was seen from: the stage, the seats, the rights and the player, which are looked at each time, and the shares, of which captable.ts tells every change; pacts.ts tells of who votes with whom.
 */
import type { Board, Company, Id, InvestorRight, Seat, Stage } from './types';

interface Seen { shares: Company['shares']; stage: Stage; playerId: Id | null; board: Board | null; seats: readonly Seat[] | null; seated: number; rights: readonly InvestorRight[] | null; right: number }

const inOrder = new WeakMap<Company, Seen>();

/** Its board is as it should be: or it has none, for nobody from outside has shares. Not to be told of a company of which a holding has shares, or on which there is a pact, for who speaks for these may be another tomorrow. */
export function noteInOrder(c: Company, playerId: Id | null): void {
  const { board, shares, stage } = c;
  inOrder.set(c, { shares, stage, playerId, board, seats: board?.seats ?? null, seated: board?.seats.length ?? 0, rights: board?.investorRights ?? null, right: board?.investorRights.length ?? 0 });
}

/** Whether nothing has changed of what that hung on. */
export function isInOrderStill(c: Company, playerId: Id | null): boolean {
  const seen = inOrder.get(c), { board } = c;
  if (seen === undefined || seen.shares !== c.shares || seen.stage !== c.stage || seen.playerId !== playerId || seen.board !== board) return false;
  // Whoever leaves a seat, or loses a right, leaves another list; who comes makes it longer.
  return board === null || (seen.seats === board.seats && seen.seated === board.seats.length && seen.rights === board.investorRights && seen.right === board.investorRights.length);
}

/** Shares of the company have moved. */
export const sharesMoved = (c: Company): boolean => inOrder.delete(c);
/** Those shares are voted otherwise, for a pact, or a seat or a right to one is of somebody else in the same place: of the heirs of who had it. */
export const votesMoved = sharesMoved;
