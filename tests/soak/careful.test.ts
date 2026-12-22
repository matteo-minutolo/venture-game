/** Judgement and patience are richly rewarded, where chance loses, but not always. */
import { beforeAll, expect, it } from 'vitest';
import { median, playSeeds, soakSeeds } from './players';
import type { Results } from './players';

const GAMES = 30;
let careful: Results;
beforeAll(() => {
  careful = playSeeds('careful', 'careful', soakSeeds(GAMES));
}, 3_000_000);

it('who studies companies and sectors and waits gets rich, and feels it within ten years', () => {
  const { after } = careful;
  expect(median(after[5])).toBeGreaterThanOrEqual(1.2);
  expect(median(after[10])).toBeGreaterThanOrEqual(2.5);
  expect(median(after[20])).toBeGreaterThanOrEqual(8);
  expect(after[20].filter((x) => x >= 25).length).toBeGreaterThanOrEqual(GAMES / 5);
});

// Twenty years of it have never lost money on the tuning seeds: what is not sure is when it pays.
it('but the first ten years are not guaranteed', () => {
  const { after, bankrupt } = careful;
  expect(after[5].filter((x) => x < 1).length).toBeGreaterThanOrEqual(2);
  expect(after[10].filter((x) => x < 2).length).toBeGreaterThanOrEqual(3);
  expect(bankrupt).toBeLessThanOrEqual(2);
});

it('care beats chance in the same worlds', () => {
  const random = playSeeds('random', 'random', soakSeeds(10)).after[20];
  const better = random.filter((x, i) => careful.after[20][i]! > x).length;
  expect(better).toBeGreaterThanOrEqual(8);
}, 1_200_000);
