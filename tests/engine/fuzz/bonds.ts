/** The player goes towards people they have met: time, peace, a mentor, an introduction, now and then on terms that are not those. */
import { gesturesFor } from '../../../src/engine/gestures';
import type { Command, World } from '../../../src/engine/types';

export function moves(w: World, run: (cmd: Command) => void, u: (...key: number[]) => number): void {
  if (u(851) >= 0.1) return;
  const met = Object.keys(w.player!.met).map(Number);
  const personId = met[Math.floor(u(852) * met.length)];
  if (personId === undefined) return;
  const all = gesturesFor(w, personId);
  const gesture = all[Math.floor(u(853) * all.length)];
  if (gesture === undefined) return;
  const { how, ability, via, cost } = gesture;
  run({ c: 'approach', personId, how, ability, via, cost: u(854) < 0.1 ? cost + 1 : cost });
}
