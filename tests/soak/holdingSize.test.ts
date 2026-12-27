/**
 * From how many companies on a holding is worth what it costs, as its page says: with one or two small ones it is better to wait. What it is worth is the tax that it puts off on what its
 * companies pay it, counted on those very dividends; two games, one with a holding and one without, differ by far more than that.
 */
import { expect, it } from 'vitest';
import { grower } from './groupPlay';
import { beside, headOf, many, manySmall, playGroups } from './groupLife';
import { soakSeeds } from './players';

const LONG = 3_000_000;
const SEEDS = 10, YEARS = 10;

it.each(([1, 2, 3] as const).flatMap((n) => [[n, 'small', manySmall(n)], [n, 'grown', many(n)]] as const))('a holding of %i, %s, is worth what its page says', (n, size, headed) => {
  const [held, person] = ([1, 0] as const).map((levels) => playGroups(`${n} ${size}, ${levels === 1 ? 'in a holding' : 'in person'}`, grower(levels), soakSeeds(SEEDS), { years: YEARS, arrange: headOf(headed) }));
  beside(`${n} ${size}, in a holding`, held!, person!, YEARS);
  const net = held!.map(({ spared, costs }) => (spared - costs) / 100 / YEARS);
  console.log(`${n} ${size}: tax put off less costs, thousands of euros a year:`, net.map((x) => (x / 1000).toFixed(0)).join(' '), '; dividends a year:', held!.map(({ income }) => (income / 100_000 / YEARS).toFixed(0)).join(' '));
  const pays = net.filter((x) => x > 0).length;
  if (size === 'small' && n < 3) expect(pays).toBeLessThan(net.length / 2);
  if (size === 'grown' && n === 3) expect(pays).toBeGreaterThan(0.8 * net.length);
}, LONG);
