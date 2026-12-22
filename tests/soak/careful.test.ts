/** Care pays, where chance loses (see player.test.ts), but not always. */
import { expect, it } from 'vitest';
import { soakSeeds, median, playSeeds } from './players';

it('who chooses well can get rich, but not with certainty', () => {
  const { after, bankrupt } = playSeeds('careful', 'careful', soakSeeds(30));
  const multiples = after[20];
  expect(median(multiples)).toBeGreaterThanOrEqual(1.5);
  expect(median(multiples)).toBeLessThanOrEqual(8);
  expect(multiples.filter((x) => x >= 3).length).toBeGreaterThanOrEqual(6);
  expect(multiples.filter((x) => x < 1).length).toBeGreaterThanOrEqual(2);
  expect(bankrupt).toBeLessThanOrEqual(6);
}, 3_000_000);
