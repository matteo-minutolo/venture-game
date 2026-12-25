/** What the player answers, asks for and leaves: offers, applications, resignations, and a seat taken back in person. */
import { EXEC_AREAS } from '../../../src/engine/pay';
import { rolesOf } from '../../../src/engine/roles';
import type { Command, World } from '../../../src/engine/types';

export function moves(w: World, run: (cmd: Command) => void, u: (...key: number[]) => number): void {
  const player = w.playerId!;
  const { jobOffers, applications } = w.player!;
  for (const { id } of Object.values(jobOffers)) {
    // Some are left to expire.
    if (u(id, 41) < 0.15) run({ c: 'answerJobOffer', offerId: id, accept: u(id, 42) < 0.7 });
  }
  for (const { id } of Object.values(applications)) if (u(id, 43) < 0.01) run({ c: 'withdrawApplication', applicationId: id });
  for (const companyId of [...w.companyIds]) {
    const c = w.companies[companyId];
    if (c === undefined) continue;
    const x = u(companyId, 44);
    const empty = EXEC_AREAS.find((area) => c.execs[area] === null);
    if (x < 0.01) run({ c: 'applyFor', post: { companyId, kind: 'ceo', area: null } });
    else if (x < 0.02) run({ c: 'applyFor', post: { companyId, kind: 'director', area: null } });
    else if (x < 0.04 && empty !== undefined) run({ c: 'applyFor', post: { companyId, kind: 'cLevel', area: empty } });
    if ((c.board?.seats ?? []).some((seat) => seat.holderId === player && seat.personId !== player) && u(companyId, 45) < 0.05) {
      run({ c: 'retakeSeat', companyId });
    }
  }
  for (const { companyId, kind, area } of [...rolesOf(w, player)]) {
    if (kind === 'shareholder' || u(companyId, 46) >= 0.004) continue;
    run({ c: 'resign', post: { companyId, kind, area } });
  }
}
