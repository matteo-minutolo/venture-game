/**
 * The player on the boards where they sit in person: they stand for Chair, name who should lead
 * the company or have the free seat, put items off and in another order, and now and then leave.
 */
import { seatOf } from '../../../src/engine/board';
import { candidatesFor } from '../../../src/engine/team';
import type { Command, World } from '../../../src/engine/types';

export function moves(w: World, run: (cmd: Command) => void, u: (...key: number[]) => number): void {
  const player = w.playerId!;
  for (const id of [...w.companyIds]) {
    const c = w.companies[id];
    if (c === undefined || seatOf(c, player) === null) continue;
    if (u(id, 31) < 0.1) run({ c: 'standForChair', companyId: id });
    if (u(id, 32) < 0.05) {
      const personId = candidatesFor(w, c, 'ceo', player)[0];
      if (personId !== undefined) run({ c: 'proposeMotion', companyId: id, kind: 'replaceCeo', personId });
    }
    if (c.board!.chairId === player) {
      const items = c.pendingMotionIds.filter((m) => w.motions[m]!.body === 'board' && w.motions[m]!.status === 'open');
      if (items.length > 0 && u(id, 33) < 0.3) run({ c: 'orderItems', companyId: id, motionIds: [...items].reverse() });
      for (const motionId of items) if (u(motionId, 34) < 0.3) run({ c: 'deferItem', motionId });
      const personId = candidatesFor(w, c, 'director', player)[0];
      if (personId !== undefined && u(id, 35) < 0.3) run({ c: 'proposeMotion', companyId: id, kind: 'appointIndependent', personId });
      if (u(id, 36) < 0.01) run({ c: 'leaveSeat', companyId: id, what: 'chair' });
    }
    if (u(id, 37) < 0.002) run({ c: 'leaveSeat', companyId: id, what: 'seat' });
  }
}
