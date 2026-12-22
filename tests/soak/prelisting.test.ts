/** A listing must not be the moment in which a poor name stops costing (see shortcuts.test.ts). */
import { expect, it } from 'vitest';
import { median, playThumb } from './players';
import { prelisting } from './prelisting';

/** The first ten of player.test.ts, none of them used to tune the economy. */
const SEEDS = Array.from({ length: 10 }, (_, i) => 301 + i);

it('buying despised companies just before they are listed is no quick fortune', () => {
  const { after, bought } = playThumb('prelisting', prelisting, SEEDS);
  expect(Math.max(...after[5])).toBeLessThanOrEqual(3);
  expect(median(after[20])).toBeLessThanOrEqual(8);
  // The tactics must really have been tried.
  expect(Math.min(...bought)).toBeGreaterThan(15);
}, 1_200_000);
