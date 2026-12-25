/** The player votes on what waits for them, in assemblies and on boards. */
import type { Command, World } from '../../../src/engine/types';

export function moves(w: World, run: (cmd: Command) => void, u: (...key: number[]) => number): void {
  for (const id of [...w.attention.motionIds]) {
    const m = w.motions[id]!;
    const x = u(id, 1);
    // Board items are left open for days: meanwhile the shares of those who sit there change hands.
    if (x < (m.body === 'board' ? 0.8 : 0.25) || m.status !== 'open') continue;
    run({ c: 'castVote', motionId: id, vote: u(id, 18) < 0.5 ? 'yes' : 'no' });
  }
}
