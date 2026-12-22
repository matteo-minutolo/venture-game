/** Simpler ways to invest and wait pay less, but they pay; and so does care with little money. */
import { expect, it } from 'vitest';
import { doublings } from './doublings';
import { median, playSeeds, soakSeeds } from './players';

it('buying strong companies while their sector is down pays over 20 years', () => {
  expect(median(playSeeds('contrarian', 'contrarian', soakSeeds(10)).after[20])).toBeGreaterThanOrEqual(2);
}, 1_800_000);

it('so do every round of a product with four stars, and whoever is in the news for doubling its revenue', () => {
  expect(median(playSeeds('stars', 'stars', soakSeeds(10)).after[20])).toBeGreaterThan(1);
  const { after, bought } = playSeeds('doublings', doublings, soakSeeds(10));
  expect(median(after[20])).toBeGreaterThan(1);
  expect(Math.min(...bought)).toBeGreaterThan(20);
}, 1_800_000);

it('the careful way is open to the modest start as well', () => {
  const { after } = playSeeds('careful, modest start', 'careful', soakSeeds(10), { start: 'modest' });
  expect(median(after[20])).toBeGreaterThanOrEqual(3);
}, 1_800_000);
