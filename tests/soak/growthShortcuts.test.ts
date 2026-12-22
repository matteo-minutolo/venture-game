/** Nor must growth that everybody hears of (see shortcuts.test.ts). */
import { expect, it } from 'vitest';
import { doublings } from './doublings';
import { median, playThumb } from './players';

/** The first ten of player.test.ts, none of them used to tune the economy. */
const SEEDS = Array.from({ length: 10 }, (_, i) => 301 + i);

it('a careful choice from outside, only where revenue is seen to grow, does not multiply the money by more than 8 in 20 years', () => {
  expect(median(playThumb('momentum', 'momentum', SEEDS).after[20])).toBeLessThanOrEqual(8);
}, 1_200_000);

it('nor does buying whoever is in the news for doubling its revenue', () => {
  const { after, bought } = playThumb('doublings', doublings, SEEDS);
  expect(median(after[20])).toBeLessThanOrEqual(8);
  // The tactics must really have been tried.
  expect(Math.min(...bought)).toBeGreaterThan(20);
}, 1_200_000);
