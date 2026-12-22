/** A listing must not be the moment in which a poor name stops costing (see shortcuts.test.ts). */
import { expect, it } from 'vitest';
import { soakSeeds, median, playSeeds } from './players';
import { prelisting } from './prelisting';

it('buying despised companies just before they are listed is no quick fortune', () => {
  const { after, bought } = playSeeds('prelisting', prelisting, soakSeeds(10));
  expect(Math.max(...after[5])).toBeLessThanOrEqual(3);
  expect(median(after[20])).toBeLessThanOrEqual(8);
  // The tactics must really have been tried.
  expect(Math.min(...bought)).toBeGreaterThan(15);
}, 1_200_000);
