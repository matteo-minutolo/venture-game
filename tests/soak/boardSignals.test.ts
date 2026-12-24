/**
 * (Second part of board.test.ts, apart so that the suite stays under an hour.)
 * A seat on a board, a change at the top that everybody sees, a sale that others ask
 * for: none of them must be a way to make a price. The limits are those of every
 * mechanical trick: at most 1.5 times the start within 2 years and 3 times at 5, in
 * every world; each test also proves that the tactic was really tried.
 */
import { expect, it } from 'vitest';
import { managementFollower, saleFollower } from './board';
import { playSeeds, soakSeeds } from './players';
import type { Results } from './players';

const SEEDS = soakSeeds(10);
const LONG = 1_500_000;

function expectNoFortune({ after }: Results): void {
  expect(Math.max(...after[2])).toBeLessThanOrEqual(1.5);
  expect(Math.max(...after[5])).toBeLessThanOrEqual(3);
}

it.each([
  ['ceo', 180], ['ceo', 730], ['chair', 180], ['chair', 730], ['course', 180], ['course', 730],
] as const)('nor is buying where the %s has just changed, to sell %i days later', (signal, hold) => {
  const result = playSeeds(`following a new ${signal}, holding ${hold} days`, managementFollower({ signal, hold }), SEEDS, { years: 5 });
  expectNoFortune(result);
  expect(Math.min(...result.bought)).toBeGreaterThan(0);
}, LONG);

it('nor is waiting where other shareholders ask for a sale or a closure', () => {
  const result = playSeeds('following sales asked by others', saleFollower, SEEDS, { years: 5 });
  expectNoFortune(result);
  expect(Math.min(...result.bought)).toBeGreaterThan(0);
}, LONG);
