/**
 * What a shareholder can make happen must not be a way to make a price: buying
 * enough of a company to change something, and selling once it has changed.
 */
import { expect, it } from 'vitest';
import { eventRaider } from './events';
import type { Raid } from './events';
import { playSeeds, soakSeeds } from './players';
import type { Results } from './players';

/** Plays five years of it, and says how many times the vote passed. */
function raid(name: string, start: 'medium' | 'large', what: Omit<Raid, 'onDone' | 'onAsked'>, worlds = 10): Results & { voted: number; asked: number } {
  const tally = { n: 0, asked: 0 };
  const results = playSeeds(name, eventRaider({ ...what, onAsked: () => (tally.asked += 1), onDone: () => (tally.n += 1) }), soakSeeds(worlds), { start, years: 5, tally });
  console.log(`${name}: ${tally.n} votes passed of ${tally.asked} asked for`);
  return { ...results, voted: tally.n, asked: tally.asked };
}

function expectNoFortune({ after }: Results): void {
  expect(Math.max(...after[2])).toBeLessThanOrEqual(1.5);
  expect(Math.max(...after[5])).toBeLessThanOrEqual(3);
}

it.each([0, 730])('replacing poor CEOs is no quick fortune, selling after %i days', (patience) => {
  const result = raid(`replacing CEOs, selling after ${patience} days`, 'medium', { kinds: ['replaceCeo'], patience }, 30);
  expectNoFortune(result);
  // The tactics must really have been tried. Since boards decide who leads, and a poor CEO goes only where the
  // company is in trouble too (R71), a tenth of a company seldom gets the vote through: once in ten worlds, though
  // they look for the right companies (shrinking, and not in the hands of their CEO) and see each CEO from within
  // before buying the rest. Who buys the heads of the board is in board.test.ts.
  expect(Math.min(...result.bought)).toBeGreaterThan(0);
  expect(result.voted).toBeGreaterThanOrEqual(5);
}, 1_200_000);

// With the means to buy a tenth of a sound company, or the whole of a small one.
it.each([
  ['dividend', 3], ['seekSale', 10], ['liquidation', 0],
] as const)('nor is a %s put to the vote by who has just bought in', (kind, least) => {
  const result = raid(kind, 'large', { kinds: [kind], patience: 0 });
  expectNoFortune(result);
  expect(Math.min(...result.bought)).toBeGreaterThan(0);
  expect(result.voted).toBeGreaterThanOrEqual(least);
  // Even with two thirds of a company, closing it takes the yes of more than half of the others (R144): they refuse for as long
  // as it is worth more than its cash. That it was tried is what counts.
  if (kind === 'liquidation') expect(result.asked).toBeGreaterThanOrEqual(5);
}, 1_200_000);
