import { expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import type { World } from '../../src/engine';
import { fameOf } from '../../src/engine/fame';
import { game } from './games';
import { playGame } from './players';
import { payAndFail } from './work';

const SEEDS = [14, ...Array.from({ length: 280 }, (_, i) => 2091 + i)];
function gainOf(seed: number, reach: string): number {
  const { publicLife } = rawFittizioIt.params as unknown as { publicLife: { reach: string } }, was = publicLife.reach;
  publicLife.reach = reach;
  let [first, last] = [0, 0];
  try {
    playGame(payAndFail({ leaves: 366 }), { seed, start: 'large', years: 5, watch: (w: World, me: number, day: number) => { last = fameOf(w, me); if (day === 1) first = last; } });
  } finally { publicLife.reach = was; }
  return last - first;
}
it('fame left, on and off', () => {
  const all = SEEDS.flatMap((seed) => ['world', 'none'].map((reach) => [seed, reach, game(`fame left with ${reach}, 5 years, seed ${seed}`, () => gainOf(seed, reach))]));
  console.log(`DUBA ${JSON.stringify(all)}`);
  expect(all.length).toBeGreaterThan(0);
}, 3_600_000);
