/** Trading listed shares by a formula, by the chart or by the news of the day must not be a money machine. */
import { expect, it } from 'vitest';
import { growthFollower, lagTrader, newsTrader, passageTrader, signsBuyer, valueTrader, youngGiants } from './market';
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

/**
 * Known misses, accepted by the owner on 25 December 2026 together with the balance of that day
 * (docs/decisioni-strato-2a.md): how many times the start after two years, on the worlds from 1.
 * The limit stays 1.5: it holds as it is on any other worlds, and here nothing may get worse.
 */
const ACCEPTED_AFTER_2: Record<string, number> = {
  'doing so once they have': 1.522,
  'holding the largest of the young companies as the rules begin': 1.531,
};

/** The rules that keep an old economy within bounds act only from the thirtieth year: who enters then finds them at work. */
it.each<[string, () => ReturnType<typeof youngGiants>, number, number?]>([
  ['buying whoever is said to be about to be overtaken, for half a year', signsBuyer(26), 40],
  ['doing so for a year, once those rules are all in', signsBuyer(52), 62],
  ['following the fastest sales while the sectors fill up', growthFollower, 38],
  ['doing so once they have', growthFollower, 62],
  // Ten worlds: in one of six the first pricing of the room in a sector let it go beyond the limit.
  ['holding the largest of the young companies as the rules begin', youngGiants, 30, 10],
  ['doing so while the sectors fill up', youngGiants, 38, 10],
  ['doing so in the end', youngGiants, 62, 10],
])('in an old world, %s is no quick fortune', (name, rule, enters, worlds = 6) => {
  const { after } = playSeeds(`in an old world, ${name} (${enters})`, rule, soakSeeds(worlds), { years: 5, enters });
  const best = Math.max(...after[2]), acceptedByOwner = soakSeeds(1)[0] === 1 ? ACCEPTED_AFTER_2[name] : undefined;
  if (acceptedByOwner !== undefined && best > 1.5) {
    console.log(`KNOWN EXCEPTION, accepted by the owner: ${name} (${enters}), ${best.toFixed(3)} after 2 years, limit 1.5`);
    expect(best).toBeLessThanOrEqual(acceptedByOwner);
  } else expect(best).toBeLessThanOrEqual(1.5);
  expect(Math.max(...after[5])).toBeLessThanOrEqual(3);
}, 3_000_000);
