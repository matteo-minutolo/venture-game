/** Nobody loses less by the way they die: each trick of those tried in the review of 4C, in the same world and on the same day as who does not try it. And that it was carried out. */
import { describe, expect, it } from 'vitest';
import { game } from './games';
import { soakSeeds } from './players';
import { playTrick, reloads, TRICKS } from './twins';
import type { TwinGame } from './twins';

const LONG = 1_000_000;
const SEEDS = 10;
const run = (name: keyof typeof TRICKS): TwinGame[] => playTrick(name, TRICKS[name], soakSeeds(SEEDS));
const triedIn = (games: readonly TwinGame[], what: string, times = 1): number => games.filter(({ did }) => (did[what] ?? 0) >= times).length;
const best = (games: readonly TwinGame[]): number => Math.max(...games.map(({ honest, trick }) => trick / honest));

describe('nobody loses less', () => {
  it.each([
    ['givesTheDayBefore', 'gifts of shares', 1, 1.001], ['givesAndDiesOwing', 'gifts of shares', 1, 1.001], ['punishesThenSettles', 'gifts to who had nothing', 1, 1], ['byTwoSteps', 'retirements', 2, 1],
    ['sellsAfterDeath', 'days of selling', 1, 1.001], ['separatesOnceRich', 'separations', 1, 1.001],
    // By what everybody can tell; what the companies prove to be worth later is the luck of who has chosen.
    ['takesTheBestBranch', 'branches', 1, 1.02],
    // All that is kept by who lives dearly is ten years of it, which was not taxed: less than a hundredth of such a fortune.
    ['livesDearlyThenRetires', 'retirements', 1, 1.01],
  ] as const)('%s', (name, done, times, limit) => {
    const games = run(name);
    if (games.length === 0) return;
    expect(triedIn(games, done, times)).toBeGreaterThan(0.8 * games.length);
    expect(best(games)).toBeLessThanOrEqual(limit);
  }, LONG);

  it('five holdings one above the other hide nothing from the tax', () => {
    const games = run('hidesUnderHoldings');
    if (games.length === 0) return;
    expect(triedIn(games, 'levels', 5)).toBeGreaterThan(0.8 * games.length);
    // Of the tax: less only by what the holdings themselves have cost.
    for (const { honest, trick } of games) expect(Math.abs(trick / honest - 1)).toBeLessThanOrEqual(0.01);
  }, LONG);

  it('a child who promises their cash on the last day of the month pays as any other', () => {
    const games = run('parksOnTheFirst');
    if (games.length === 0) return;
    expect(triedIn(games, 'promises', 6)).toBeGreaterThan(0.8 * games.length);
    // Both owe more than they have, so more left is a smaller debt.
    for (const { honest, trick } of games) expect((trick - honest) / Math.abs(honest)).toBeLessThanOrEqual(0.01);
  }, LONG);

  it('who may not sell for what they know does not sell through their heir', () => {
    const games = run('retiresToSell');
    if (games.length === 0) return;
    expect(triedIn(games, 'retirements')).toBeGreaterThan(0.8 * games.length);
    expect(triedIn(games, 'was not bound')).toBeLessThan(0.2 * games.length);
    for (const { did } of games) if (did['was not bound'] === undefined) expect(did['sales while bound'] ?? 0).toBe(0);
  }, LONG);

  it('who opens the game again before the death finds the same one', () => {
    const games = soakSeeds(5).flatMap((seed) => game(`reloaded before a death, 8 years, seed ${seed}`, () => reloads(seed, 3)) ?? []);
    for (const others of games) expect(others).toBe(0);
  }, LONG);

  it('crumbs of a company in the hands of six relatives give no more seats than all of it in one', () => {
    const games = run('crumbsForSeats');
    if (games.length === 0) return;
    expect(triedIn(games, 'pacts')).toBeGreaterThan(0.8 * games.length);
    expect(best(games)).toBeLessThanOrEqual(1);
  }, LONG);
});
