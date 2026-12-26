/**
 * No trait is worth much more than another: each on its own, on a character who has nothing else to say, against the same with none, over ten
 * years of a post and careful investments. Money in hand and companies that have really grown.
 */
import { expect, it } from 'vitest';
import { pairs, PLAIN, playedBy, worker } from './characters';
import { against, playFounders } from './foundlife';
import type { FounderGame } from './foundlife';
import { soakSeeds } from './players';

const LONG = 3_000_000;
const SEEDS = 20;

let noTrait: FounderGame[] | undefined;
const plain = (): FounderGame[] => (noTrait ??= playFounders('no trait', worker, soakSeeds(SEEDS), { years: 10, ...playedBy(PLAIN) }));

/** Every trait on its own, and its opposite: neither the best to have, nor a burden. */
it.each(pairs().map(([one, other]) => ({ one, other })))('$one and $other are each worth about as much as neither', ({ one, other }) => {
  const none = plain();
  for (const id of [one, other]) {
    const games = playFounders(`trait ${id}`, worker, soakSeeds(SEEDS), { years: 10, ...playedBy({ ...PLAIN, traits: [id] }) });
    if (games.length === 0) continue;
    const ratio = against(`trait ${id}`, games, none, 10);
    expect(ratio).toBeLessThanOrEqual(1.15);
    expect(ratio).toBeGreaterThanOrEqual(0.85);
  }
}, LONG);

