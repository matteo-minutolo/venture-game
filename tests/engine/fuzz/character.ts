/** The player of an old game chooses a character, now and then one that does not go together; in a new one nobody may. */
import { bornLook } from '../../../src/engine/looks';
import type { Command, World } from '../../../src/engine/types';

export function moves(w: World, run: (cmd: Command) => void, u: (...key: number[]) => number): void {
  if (u(821) >= 0.02) return;
  const { traits } = w.pack;
  const some = Array.from({ length: 1 + Math.floor(u(822) * 5) }, (_, i) => traits[Math.floor(u(823, i) * traits.length)]!.id);
  run({ c: 'chooseCharacter', look: u(824) < 0.8 ? bornLook(w.seed, 0, w.day) : 'x', traits: some });
}
