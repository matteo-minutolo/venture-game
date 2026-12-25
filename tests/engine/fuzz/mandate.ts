/**
 * What the player decides for the posts they have. They come to lead a company as anybody can: from
 * a seat on its board, by naming themself.
 */
import { seatOf } from '../../../src/engine/board';
import { payTerms, roundTerms } from '../../../src/engine/mandate';
import { rolesOf } from '../../../src/engine/roles';
import { candidatesFor, EXEC_AREAS } from '../../../src/engine/team';
import { COURSES } from '../../../src/engine/types';
import type { Command, World } from '../../../src/engine/types';

export function moves(w: World, run: (cmd: Command) => void, u: (...key: number[]) => number): void {
  const player = w.playerId!;
  const works = (id: number) => rolesOf(w, player).some((r) => r.companyId === id && (r.kind === 'ceo' || r.kind === 'cLevel'));
  for (const companyId of [...w.companyIds]) {
    const c = w.companies[companyId];
    if (c === undefined) continue;
    const seat = seatOf(c, player);
    if (seat !== null && c.ceoId !== player && u(companyId, 41) < 0.05) run({ c: 'proposeMotion', companyId, kind: 'replaceCeo', personId: player });
    if (!works(companyId)) continue;
    // An order given in the course of a day may end the company, or their post there.
    const go = (chance: number, key: number, cmd: () => Command) => {
      if (w.companies[companyId] !== undefined && u(companyId, key) < chance) run(cmd());
    };
    const area = EXEC_AREAS[Math.floor(4 * u(companyId, 42))]!;
    go(0.1, 43, () => ({ c: 'dismissExec', companyId, area }));
    go(0.3, 44, () => ({ c: 'hireExec', companyId, area, personId: candidatesFor(w, c, area, player)[0] ?? player }));
    go(0.1, 45, () => ({ c: 'setCourse', companyId, course: COURSES[Math.floor(3 * u(companyId, 46))]! }));
    go(0.1, 47, () => {
      const { price: [low, high], target: [least, most] } = roundTerms(w, player, c);
      const pricePerShare = Math.round(low + (high - low) * u(companyId, 48));
      return { c: 'askRound', companyId, targetAmount: Math.round(least + (most - least) * u(companyId, 49) ** 2), pricePerShare };
    });
    go(0.1, 50, () => ({ c: 'askDividend', companyId, payout: u(companyId, 51) }));
    go(0.1, 52, () => {
      const others = w.companyIds.filter((id) => w.companies[id]!.sectorId === c.sectorId);
      return { c: 'askPurchase', companyId, targetId: others[Math.floor(others.length * u(companyId, 53))]!, premiumPermille: Math.floor(500 * u(companyId, 54)) };
    });
    go(0.01, 55, () => ({ c: 'askShareholders', companyId, kind: u(companyId, 56) < 0.7 ? 'ipo' : 'seekSale' }));
    go(0.1, 57, () => {
      const { band: [low, high] } = payTerms(w, player, c);
      return { c: 'askOwnPay', companyId, payM: Math.round(low + (high - low) * u(companyId, 58)) };
    });
    go(0.05, 59, () => ({ c: 'setDelegation', companyId, what: u(companyId, 60) < 0.5 ? 'hiring' : 'funding', on: u(companyId, 61) < 0.5 }));
  }
}
