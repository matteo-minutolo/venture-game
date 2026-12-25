/**
 * Posts and what they let one know: worth having, for who holds companies for years, and never
 * a way to make a price. The limits on tricks are those of every mechanical one: at most 1.5
 * times the start within 2 years and 3 times at 5, in every world. Each test also proves that
 * what it is about was really tried.
 */
import { expect, it } from 'vitest';
import { chairPlayer, insider, insiderBlind, insiderTrader } from './career';
import { median, playSeeds, soakSeeds } from './players';
import type { Results } from './players';

const TRICKS = soakSeeds(10), TWINS = soakSeeds(20);
const LONG = 1_500_000;
/** What it takes for a fifth of a few listed companies: given on the first day to who tries. */
const RICH = 150_000_000_00;

function expectNoFortune({ after }: Results): void {
  expect(Math.max(...after[2])).toBeLessThanOrEqual(1.5);
  expect(Math.max(...after[5])).toBeLessThanOrEqual(3);
}

it.each([180, 730])('chairing boards to change who leads, and selling %i days later, is no quick fortune', (hold) => {
  const [chairs, ceos] = [{ n: 0 }, { n: 0 }];
  const name = `chair player, selling after ${hold} days`;
  const result = playSeeds(name, chairPlayer({ hold, onChair: () => (chairs.n += 1), onCeo: () => (ceos.n += 1) }), TRICKS, { start: 'large', years: 5, tally: chairs });
  console.log(`${name}: ${chairs.n} chairs`);
  expectNoFortune(result);
  expect(Math.min(...result.bought)).toBeGreaterThan(0);
  expect(chairs.n).toBeGreaterThanOrEqual(10);
}, LONG);

it('nor is trading a listed company, from its board, whenever the rules allow it', () => {
  const trades = { n: 0 };
  const result = playSeeds('insider trader', insiderTrader({ onTrade: () => (trades.n += 1) }), TRICKS, { start: 'large', years: 5, endowment: RICH, tally: trades });
  console.log(`insider trader: ${trades.n} trades`);
  expectNoFortune(result);
  expect(trades.n).toBeGreaterThanOrEqual(30);
}, LONG);

// The same player in the same worlds, once reading what the post shows and once what everybody sees.
it('who reads what their posts show does better than who has the same posts and does not', () => {
  const [posts, others] = [{ n: 0 }, { n: 0 }];
  const inside = playSeeds('insider', insider({ onPost: () => (posts.n += 1) }), TWINS, { start: 'large', years: 10, tally: posts }).after[10];
  const blind = playSeeds('insider, blind twin', insiderBlind({ onPost: () => (others.n += 1) }), TWINS, { start: 'large', years: 10, tally: others }).after[10];
  const ratios = inside.map((x, i) => x / blind[i]!);
  console.log(`insider: ${posts.n} posts, twin ${others.n}; insider over twin after 10 years:`, ratios.map((x) => x.toFixed(2)).join(' '));
  expect(Math.min(posts.n, others.n)).toBeGreaterThanOrEqual(TWINS.length);
  expect(median(ratios)).toBeGreaterThanOrEqual(1.25);
  expect(ratios.filter((x) => x > 1).length / ratios.length).toBeGreaterThanOrEqual(0.6);
}, 2 * LONG);

it('looking closely pays: who buys a small stake to see from within does better than who does not', () => {
  const close = playSeeds('careful', 'careful', TWINS).after[20];
  const outside = playSeeds('outsider', 'outsider', TWINS).after[20];
  expect(median(close)).toBeGreaterThanOrEqual(1.1 * median(outside));
}, 2 * LONG);
