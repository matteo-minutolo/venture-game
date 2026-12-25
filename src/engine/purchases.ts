/**
 * What the player is told of the purchases that a company has decided on: how each of them ended, and why one came to
 * nothing. Whoever carries out the decision calls (see mna.ts, tick.ts and lifecycle.ts); nothing of the world is taken for it.
 */
import { knowsItem, pendingMotions } from './governance';
import { playerOf, tellOfWork } from './playerBooks';
import type { Id, Motion, PurchaseEnd, PurchaseWhy, World } from './types';

/** The last purchase that the company has decided on, by its board or by who leads it, as far back as motions are remembered; null without one. */
export function lastPurchase(w: World, acquirerId: Id): Motion | null {
  for (let i = w.motionIds.length - 1; i >= 0; i--) {
    const m = w.motions[w.motionIds[i]!]!;
    if (m.companyId === acquirerId && m.kind === 'acquire' && m.status === 'passed') return m;
  }
  return null;
}

/**
 * Tells the player how a purchase ended, if they had asked for it or know what the board of the buyer decides: nobody else
 * is told what becomes of it. Nothing if the buyer is no more, or is a fund, which asks no board.
 */
export function tellPurchase(w: World, acquirerId: Id, targetId: Id, outcome: PurchaseEnd, reason?: PurchaseWhy): void {
  const player = playerOf(w);
  if (player === null || player.state.gameOver || w.companies[acquirerId] === undefined) return;
  const decided = lastPurchase(w, acquirerId);
  if (decided === null || decided.payload.targetId !== targetId) return;
  if (decided.proposerId !== player.id && !knowsItem(w, player.id, decided)) return;
  const target = (w.companies[targetId] ?? w.tombstones[targetId])?.name ?? '';
  tellOfWork(w, 'purchaseEnded', acquirerId, { targetId, target, outcome, ...(reason !== undefined && { reason }) });
}

/** The same for an offer that was waiting for the answer of the shareholders of a company that is about to end. */
export function tellOfferLost(w: World, targetId: Id): void {
  for (const m of pendingMotions(w, targetId)) {
    if (m.kind === 'acquisition' && m.status !== 'rejected') tellPurchase(w, m.payload.acquirerId!, targetId, 'fellThrough', 'targetGone');
  }
}
