/** Nor must buying whatever shows many stars (see shortcuts.test.ts). */
import { expect, it } from 'vitest';
import { median, playSeeds, soakSeeds } from './players';

it('every round of a product with four stars does not multiply the money by more than 8 in 20 years', () => {
  expect(median(playSeeds('stars', 'stars', soakSeeds(10)).after[20])).toBeLessThanOrEqual(8);
}, 1_800_000);
