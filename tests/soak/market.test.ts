/** Trading listed shares by a formula, by the chart or by the news of the day must not be a money machine. */
import { expect, it } from 'vitest';
import { lagTrader, newsTrader, passageTrader, valueTrader } from './market';
import { playSeeds, soakSeeds } from './players';

it.each([
  ['buying each week what is cheap for its accounts', valueTrader(1)],
  ['doing so each quarter', valueTrader(13)],
  ['running after the phases of the sectors', newsTrader],
  // The attacks of a review: they lived off prices that took months to move, and off a chart that told what they should be.
  ['betting that prices are late, by the chart and the phase', lagTrader({ signal: 'prices', phases: true })],
  ['betting so by the chart alone, each month', lagTrader({ signal: 'prices', phases: false, every: 4 })],
  ['betting so by the published profits and the phase', lagTrader({ signal: 'profits', phases: true })],
  ['holding what still grows and selling it once mature', passageTrader('before')],
  ['buying whoever has just become mature', passageTrader('after')],
  ['buying it once its price has settled', passageTrader('settled')],
])('%s is no quick fortune', (name, rule) => {
  const { after } = playSeeds(name, rule, soakSeeds(10), { years: 5 });
  expect(Math.max(...after[2])).toBeLessThanOrEqual(1.5);
  expect(Math.max(...after[5])).toBeLessThanOrEqual(3);
}, 1_200_000);
