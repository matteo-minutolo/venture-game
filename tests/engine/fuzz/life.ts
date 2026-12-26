/** The player answers what life brings, one way or another or not at all, sometimes with an option that is not there. */
import { openLifeCards, openOptions } from '../../../src/engine/lifeEvents';
import type { Command, World } from '../../../src/engine/types';

export function moves(w: World, run: (cmd: Command) => void, u: (...key: number[]) => number): void {
  for (const card of openLifeCards(w)) {
    if (u(card.id, 841) >= 0.15) continue;
    const open = openOptions(w, card);
    run({ c: 'answerLife', cardId: card.id, option: u(card.id, 842) < 0.05 ? 9 : open[Math.floor(u(card.id, 843) * open.length)]! });
  }
  if (u(844) < 0.005) run({ c: 'setLifePause', on: u(845) < 0.5 });
}
