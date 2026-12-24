/**
 * A seat on a board, a change at the top that everybody sees, a sale that others ask
 * for: none of them must be a way to make a price. The limits are those of every
 * mechanical trick: at most 1.5 times the start within 2 years and 3 times at 5, in
 * every world; each test also proves that the tactic was really tried.
 */
import { expect, it } from 'vitest';
import { boardRaider } from './board';
import { playSeeds, soakSeeds } from './players';
import type { Results } from './players';

const SEEDS = soakSeeds(10);
const LONG = 1_500_000;

function expectNoFortune({ after }: Results): void {
  expect(Math.max(...after[2])).toBeLessThanOrEqual(1.5);
  expect(Math.max(...after[5])).toBeLessThanOrEqual(3);
}

/** Plays five years in each world and says how many times what the player was after happened. */
function play(
  name: string, start: 'medium' | 'large', rule: (count: () => void) => Parameters<typeof playSeeds>[1], endowment = 0,
): Results & { times: number } {
  const tally = { n: 0 };
  const results = playSeeds(name, rule(() => (tally.n += 1)), SEEDS, { start, years: 5, endowment, tally });
  console.log(`${name}: ${tally.n} times`);
  return { ...results, times: tally.n };
}

it.each([
  ['replaceCeo', 0, 20], ['replaceCeo', 730, 20], ['dividend', 0, 3], ['course', 180, 30],
] as const)('buying the heads of a board to get a %s through, and selling %i days later, is no quick fortune', (kind, patience, least) => {
  const result = play(`board raider, ${kind}, selling after ${patience} days`, 'large',
    (onDone) => boardRaider({ kinds: [kind], patience, onDone }));
  expectNoFortune(result);
  expect(Math.min(...result.bought)).toBeGreaterThan(0);
  expect(result.times).toBeGreaterThanOrEqual(least);
}, LONG);
