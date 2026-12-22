/**
 * Rules of thumb that anyone could follow must not make a fortune almost surely:
 * the prices of private shares already count the stars that everybody sees. The
 * rules are split among files, which run side by side.
 */
import { expect, it } from 'vitest';
import { median, playThumb } from './players';
import type { StrategyName } from './players';

/** The first ten of player.test.ts, none of them used to tune the economy. */
const SEEDS = Array.from({ length: 10 }, (_, i) => 301 + i);

it.each<[string, StrategyName]>([
  ['every round of a product with four stars', 'stars'],
  ['the careful choice of whoever judges from outside', 'outsider'],
])('%s does not multiply the money by more than 8 in 20 years', (_, rule) => {
  expect(median(playThumb(rule, rule, SEEDS).after[20])).toBeLessThanOrEqual(8);
}, 1_200_000);
