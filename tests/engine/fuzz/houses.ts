/** The player asks other great families to be allies, or for peace; now and then of who is none, or for what was not asked. */
import { playedHouse } from '../../../src/engine/houses';
import type { Command, World } from '../../../src/engine/types';

export function moves(w: World, run: (cmd: Command) => void, u: (...key: number[]) => number): void {
  if (w.passing !== null || u(1021) >= 0.05) return;
  const all = Object.keys(w.houses).map(Number), familyId = u(1022) < 0.1 ? Number(Object.keys(w.families)[0]) : all[Math.floor(u(1023) * all.length)] ?? 1;
  if (u(1024) < 0.5) run({ c: 'proposeAlliance', familyId });
  const foe = w.houseTies.find(({ a, b, kind }) => kind === 'feud' && [a, b].includes(playedHouse(w) ?? -1));
  run({ c: 'offerPeace', familyId: foe === undefined ? familyId : foe.a === playedHouse(w) ? foe.b : foe.a, cost: Math.floor(u(1025) * 1_000_000_00) });
}
