/** Acting through a holding: whose cash, shares, books and limits a command of the player uses. */
import type { Command, CommandResult, Id, World } from './types';

/** The commands that may be done through a holding: those with a `via`, but for `contribute`, which reshape.ts answers. */
export const THROUGH = ['subscribeRound', 'cancelSubscription', 'tradeListed', 'offerBuyPrivate', 'listForSale', 'acceptBid', 'castVote', 'proposeMotion'] as const;
export type ThroughCommand = Extract<Command, { c: (typeof THROUGH)[number] }>;

/** Whether the player has asked for it to be done through a holding. */
export const isThrough = (cmd: Command): cmd is ThroughCommand & { via: Id } => 'via' in cmd && cmd.via !== undefined && (THROUGH as readonly string[]).includes(cmd.c);

/**
 * Does it with the cash, the shares and the books of the holding, under the limits that the player has themself (`voiceOf`), and with the yes of its board for what is a large part
 * of it (`holding.boardPart`). STUB of Task H5: refused.
 */
export function carryOutThrough(w: World, playerId: Id, cmd: ThroughCommand & { via: Id }): CommandResult {
  void [w, playerId, cmd];
  return { ok: false, error: 'notAllowed' };
}
