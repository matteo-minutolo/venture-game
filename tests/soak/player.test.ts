/**
 * What playing is worth over decades, in full-size worlds (spec §7.9): chance
 * loses. That care pays is in careful.test.ts. The tests are split among files,
 * which run side by side; the players are those of players.ts. Minutes long.
 */
import { expect, it } from 'vitest';
import { checkInvariants } from '../../src/engine';
import { whole } from './games';
import { soakSeeds, median, playGame, playSeeds } from './players';

it('a full game: 30 years with a scripted investor, saved and resumed halfway', whole(() => {
  const { world, ends } = playGame('careful', { seed: 11, start: 'medium', years: 30, resumeAfter: 15 });
  expect(checkInvariants(world)).toEqual([]);
  expect(ends.at(-1)!.bankrupt).toBe(false);
  expect(world.player!.netWorthHistory.length).toBeGreaterThan(300);
}), 600_000);

it('doing nothing neither ruins nor enriches', whole(() => {
  const years = 20;
  const { world, ends } = playGame('idle', { seed: soakSeeds(1)[0]!, start: 'medium', years });
  const { cash, salary, lifestyle } = world.pack.params.starts.medium;
  const saved = 12 * years * (salary - world.pack.params.lifestyles[lifestyle]);
  expect(ends.at(-1)!.bankrupt).toBe(false);
  expect(ends.at(-1)!.worth).toBeLessThanOrEqual(cash + saved);
}), 300_000);

it('random early-stage investing loses on average; nothing is guaranteed', () => {
  const multiples = playSeeds('random', 'random', soakSeeds(20)).after[20];
  expect(median(multiples)).toBeLessThan(1);
  expect(Math.max(...multiples)).toBeGreaterThan(1);
}, 1_800_000);
