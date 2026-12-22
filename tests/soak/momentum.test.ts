/** Growth that everybody sees must not make a fortune almost surely (see shortcuts.test.ts). */
import { expect, it } from 'vitest';
import { soakSeeds, median, playSeeds } from './players';

it('a careful choice from outside, only where revenue is seen to grow, does not multiply the money by more than 8 in 20 years', () => {
  expect(median(playSeeds('momentum', 'momentum', soakSeeds(30)).after[20])).toBeLessThanOrEqual(8);
}, 3_000_000);
