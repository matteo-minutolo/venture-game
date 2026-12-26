/**
 * Holdings are worth having for who makes a group grow, and not for who has two companies and lives on them. Everybody here begins at the head of the same companies, in the same
 * worlds, and does the same with them: in person, or through one holding or two. What is compared is all that they would have if it came to them on that day, tax and all.
 */
import { expect, it } from 'vitest';
import { grower, keeper } from './groupPlay';
import { beside, didIn, headOf, playGroups, THREE, TWO } from './groupLife';
import { soakSeeds } from './players';

const LONG = 3_000_000;
const SEEDS = 30, YEARS = 20;

const grown = (levels: 0 | 1 | 2) => playGroups(['in person', 'in a holding', 'in two levels'][levels]!, grower(levels), soakSeeds(SEEDS), { years: YEARS, arrange: headOf(THREE) });

it.each([['one holding', 1], ['two levels', 2]] as const)('who makes a group grow with %s has at least as much as in person after twenty years, and no fortune for it', (name, levels) => {
  const [group, person] = [grown(levels), grown(0)];
  expect(didIn(group, 'holdings founded', levels)).toBe(group.length);
  expect(didIn(group, 'bought on the market', 50)).toBeGreaterThan(group.length / 2);
  const { low, high } = beside(name, group, person, YEARS);
  expect(high).toBeGreaterThanOrEqual(1);
  expect(low).toBeLessThanOrEqual(1.2);
  // Two such games differ by far more than a holding gives: what it is for is the tax put off, and that is well more than what it costs.
  const saved = group.map((g, i) => person[i]!.years.at(-1)!.taxPaid - g.years.at(-1)!.taxPaid - g.costs);
  console.log(`${name}: less tax than in person, once its costs are paid, for each euro of the start:`, saved.map((x, i) => (x / group[i]!.start).toFixed(3)).join(' '));
  expect(saved.filter((x) => x > 0).length).toBeGreaterThan(0.8 * group.length);
}, LONG);

it('who has two companies, and lives on what they pay, has nothing from a holding but what it costs', () => {
  const [held, person] = [true, false].map((isHolding) => playGroups(isHolding ? 'two in a holding' : 'two in person', keeper(isHolding), soakSeeds(SEEDS), { years: 10, arrange: headOf(TWO) })) as [ReturnType<typeof grown>, ReturnType<typeof grown>];
  expect(didIn(held, 'holdings founded')).toBe(held.length);
  expect(didIn(held, 'dividends of holdings')).toBeGreaterThan(held.length / 2);
  expect(beside('two in a holding', held, person, 10).low).toBeLessThanOrEqual(1);
  // What they live on is what has come to them, and the holding has taken its part of it first: its own tax, and its costs.
  const lost = held.map(({ costs, years, reached: { tax }, start }) => (costs + years.at(-1)!.taxPaid - tax) / start);
  console.log('two in a holding: what it has cost, with its own tax, for each euro of the start:', lost.map((x) => x.toFixed(4)).join(' '));
  expect(Math.min(...lost)).toBeGreaterThan(0);
}, LONG);
