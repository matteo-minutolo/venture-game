/**
 * Rules of thumb that anyone could follow must not make a fortune almost surely:
 * the prices of private shares already count the stars that everybody sees.
 */
import { expect, it } from 'vitest';
import { checkInvariants } from '../../src/engine';
import { median, playGame } from './players';
import type { StrategyName } from './players';

const START = 500_000_00;
/** The same of player.test.ts, none of them used to tune the economy. */
const SEEDS = Array.from({ length: 10 }, (_, i) => 201 + i);

it.each<[string, StrategyName]>([
  ['every round of a product with four stars', 'stars'],
  ['the careful choice of whoever judges from outside', 'outsider'],
  ['the same choice, only where revenue is seen to grow', 'momentum'],
])('%s does not multiply the money by more than 8 in 20 years', (_, strategy) => {
  const multiples = SEEDS.map((seed) => {
    const { world, ends } = playGame(strategy, { seed, start: 'medium', years: 20 });
    expect(checkInvariants(world)).toEqual([]);
    return ends.at(-1)!.worth / START;
  });
  console.log(`${strategy}, times the start:`, multiples.map((x) => x.toFixed(2)).join(' '));
  expect(median(multiples)).toBeLessThanOrEqual(8);
}, 1_200_000);
