/** What the player chooses when something happens in a company of theirs, or overtakes it: now and then they let the days go by. */
import type { Command, World } from '../../../src/engine/types';

export function moves(w: World, run: (cmd: Command) => void, u: (...key: number[]) => number): void {
  const pick = (n: number, ...key: number[]) => Math.floor(n * u(...key));
  for (const { id, companyId, def } of Object.values(w.setbacks)) {
    // Those that ask for a trait too, which is refused to who has it not.
    const options = w.pack.setbacks.find((one) => one.id === def)!.options.length;
    if (u(companyId, 71) < 0.08) run({ c: 'answerSetback', setbackId: id, option: pick(options, companyId, 72) });
  }
  for (const id of [...w.companyIds]) {
    const c = w.companies[id];
    if (c === undefined || c.ceoId !== w.playerId || c.challenge === undefined) continue;
    if (u(id, 73) < 0.1) run({ c: 'answerChallenge', companyId: id, effort: pick(3, id, 74) as 0 | 1 | 2 });
  }
}
