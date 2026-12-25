/** Every twenty days, where the player holds a tenth: what they put to the others, and shares they put up for sale. */
import { COURSES } from '../../../src/engine/types';
import type { Command, World } from '../../../src/engine/types';
import { partOf } from './shared';

export function moves(w: World, run: (cmd: Command) => void, u: (...key: number[]) => number): void {
  if ((w.day - w.startDay) % 20 !== 8) return;
  const player = w.playerId!;
  for (const id of [...w.companyIds]) {
    if (w.companies[id] === undefined || partOf(w, id, player) < 0.1) continue;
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
