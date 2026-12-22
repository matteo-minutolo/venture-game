/**
 * What a shareholder can make happen must not be a way to make a price: buying
 * enough of a company to change something, and selling once it has changed.
 */
import { expect, it } from 'vitest';
import { eventRaider } from './events';
import type { EventKind } from './events';
import { soakSeeds, median, playSeeds } from './players';

const FIVE = { start: 'medium', years: 5 } as const;

it('replacing poor CEOs is no quick fortune, whether the shares are sold at once or two years later', () => {
  for (const patience of [0, 730]) {
    let replaced = 0;
    const raider = eventRaider({ kinds: ['replaceCeo'], patience, onDone: () => (replaced += 1) });
    const { after } = playSeeds(`replacing CEOs, selling after ${patience} days`, raider, soakSeeds(10), FIVE);
    expect(Math.max(...after[5])).toBeLessThanOrEqual(3);
    // The tactics must really have been tried.
    expect(replaced).toBeGreaterThan(20);
  }
}, 1_200_000);

it('nor is it a fortune in the long run', () => {
  const raider = eventRaider({ kinds: ['replaceCeo'], patience: 730 });
  expect(median(playSeeds('replacing CEOs', raider, soakSeeds(10)).after[20])).toBeLessThanOrEqual(8);
}, 1_200_000);

// With the means to buy whole companies: the medium start could hardly try.
it('nor are dividends, sales and liquidations put to the vote by who has just bought in', () => {
  const voted: Partial<Record<EventKind, number>> = {};
  const raider = eventRaider({
    kinds: ['liquidation', 'dividend', 'seekSale'], patience: 0,
    onDone: (kind) => (voted[kind] = (voted[kind] ?? 0) + 1),
  });
  const { after } = playSeeds('other votes', raider, soakSeeds(10), { start: 'large', years: 5 });
  console.log('voted', JSON.stringify(voted));
  expect(Math.max(...after[5])).toBeLessThanOrEqual(3);
  expect(Object.values(voted).reduce((sum, n) => sum + n, 0)).toBeGreaterThan(5);
}, 1_200_000);
