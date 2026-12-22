/** Trading listed shares by a formula, or by the news of the day, must not be a money machine. */
import { expect, it } from 'vitest';
import { newsTrader, valueTrader } from './market';
import { playSeeds, soakSeeds } from './players';

it.each([
  ['buying each week what is cheap for its accounts', valueTrader(1)],
  ['doing so each quarter', valueTrader(13)],
  ['running after the phases of the sectors', newsTrader],
])('%s is no quick fortune', (name, rule) => {
  const { after } = playSeeds(name, rule, soakSeeds(10), { years: 5 });
  expect(Math.max(...after[2])).toBeLessThanOrEqual(1.5);
  expect(Math.max(...after[5])).toBeLessThanOrEqual(3);
}, 1_200_000);
