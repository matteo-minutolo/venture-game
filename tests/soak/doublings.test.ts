/** Nor must growth that is in the news (see shortcuts.test.ts). */
import { expect, it } from 'vitest';
import { doublings } from './doublings';
import { soakSeeds, median, playSeeds } from './players';

it('buying whoever is in the news for doubling its revenue does not multiply the money by more than 8 in 20 years', () => {
  const { after, bought } = playSeeds('doublings', doublings, soakSeeds(10));
  expect(median(after[20])).toBeLessThanOrEqual(8);
  // The tactics must really have been tried.
  expect(Math.min(...bought)).toBeGreaterThan(20);
}, 1_200_000);
