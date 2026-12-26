/**
 * Holdings are worth having for who makes a group grow, and not for who has two companies and lives on them. Everybody here begins at the head of the same companies, in the same
 * worlds, and does the same with them: in person, or through one holding or two. What is compared is all that they would have if it came to them on that day, tax and all.
 */
import { expect, it } from 'vitest';
import { grower, keeper } from './groupPlay';
import { beside, didIn, headOf, netOf, playGroups, THREE, TWO } from './groupLife';
import { soakSeeds } from './players';

const LONG = 3_000_000;
const SEEDS = 20, YEARS = 20;

const grown = (levels: 0 | 1 | 2) => playGroups(['in person', 'in a holding', 'in two levels'][levels]!, grower(levels), soakSeeds(SEEDS), { years: YEARS, arrange: headOf(THREE) });

it.each([['one holding', 1], ['two levels', 2]] as const)('who makes a group grow with %s has at least as much as in person after twenty years, and no fortune for it', (name, levels) => {
  const [group, person] = [grown(levels), grown(0)];
  expect(didIn(group, 'holdings founded', levels)).toBe(group.length);
  expect(didIn(group, 'bought on the market', 50)).toBeGreaterThan(group.length / 2);
  const { mean, error, middle } = beside(name, group, person, YEARS);
  expect(mean + error).toBeGreaterThanOrEqual(1);
  expect(middle).toBeLessThanOrEqual(1.3);
}, LONG);

it('who has two companies, and lives on what they pay, has nothing from a holding but what it costs', () => {
  const [held, person] = [true, false].map((isHolding) => playGroups(isHolding ? 'two in a holding' : 'two in person', keeper(isHolding), soakSeeds(SEEDS), { years: 10, arrange: headOf(TWO) })) as [ReturnType<typeof grown>, ReturnType<typeof grown>];
  expect(didIn(held, 'holdings founded')).toBe(held.length);
  expect(didIn(held, 'dividends of holdings')).toBeGreaterThan(held.length / 2);
  const { mean, error } = beside('two in a holding', held, person, 10);
  expect(mean - error).toBeLessThanOrEqual(1);
  // What has come to them in cash, which is what they live on: the holding takes its part of it first.
  const inHand = (games: typeof held) => games.reduce((sum, { years, start }) => sum + years.at(-1)!.cash / start, 0) / games.length;
  console.log('in cash after ten years, times the start:', inHand(held).toFixed(3), 'with a holding,', inHand(person).toFixed(3), 'in person');
  expect(netOf(held[0]!.years[0]!)).toBeGreaterThan(0);
}, LONG);
