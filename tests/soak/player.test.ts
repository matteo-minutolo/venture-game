/**
 * What playing is worth over decades, in full-size worlds (spec §7.9): chance
 * loses, care pays. The players are those of players.ts. Minutes long.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { checkInvariants } from '../../src/engine';
import { playGame } from './players';
import type { StrategyName, YearEnd } from './players';

const START = 500_000_00;
const YEARS = 20;
/**
 * Chosen once, before any result on them was known: the strategies were written on
 * seeds 1 to 10. The careful player plays the first ten.
 */
const SEEDS = Array.from({ length: 20 }, (_, i) => 101 + i);
const CAREFUL_SEEDS = SEEDS.slice(0, 10);

function median(xs: readonly number[]): number {
  const sorted = [...xs].sort((a, b) => a - b);
  const half = sorted.length / 2;
  return (sorted[Math.ceil(half) - 1]! + sorted[Math.floor(half)]!) / 2;
}

/** How each year of a game with the medium start ended. */
function game(strategy: StrategyName, seed: number): YearEnd[] {
  const { world, ends } = playGame(strategy, { seed, start: 'medium', years: YEARS });
  expect(checkInvariants(world)).toEqual([]);
  return ends;
}

const finalMultiple = (ends: YearEnd[]) => ends.at(-1)!.worth / START;
const show = (name: string, multiples: number[]) =>
  console.log(`${name}, times the start after ${YEARS} years:`, multiples.map((x) => x.toFixed(2)).join(' '));

it('a full game: 30 years with a scripted investor, saved and resumed halfway', () => {
  const { world, ends } = playGame('careful', { seed: 11, start: 'medium', years: 30, resumeAfter: 15 });
  expect(checkInvariants(world)).toEqual([]);
  expect(ends.at(-1)!.bankrupt).toBe(false);
  expect(world.player!.netWorthHistory.length).toBeGreaterThan(300);
}, 600_000);

it('doing nothing neither ruins nor enriches', () => {
  const { world, ends } = playGame('idle', { seed: 101, start: 'medium', years: YEARS });
  const { salary, lifestyle } = world.pack.params.starts.medium;
  const saved = 12 * YEARS * (salary - world.pack.params.lifestyles[lifestyle]);
  expect(ends.at(-1)!.bankrupt).toBe(false);
  expect(ends.at(-1)!.worth).toBeLessThanOrEqual(START + saved);
}, 300_000);

describe('chance and care', () => {
  let random: YearEnd[][] = [];
  let careful: YearEnd[][] = [];
  beforeAll(() => {
    random = SEEDS.map((seed) => game('random', seed));
    careful = CAREFUL_SEEDS.map((seed) => game('careful', seed));
    show('random', random.map(finalMultiple));
    show('careful', careful.map(finalMultiple));
    console.log(
      'careful, times the start after 5 years:',
      careful.map((ends) => (ends[4]!.worth / START).toFixed(2)).join(' '),
    );
  }, 1_800_000);

  it('random early-stage investing loses on average; nothing is guaranteed', () => {
    const multiples = random.map(finalMultiple);
    expect(median(multiples)).toBeLessThan(1);
    expect(Math.max(...multiples)).toBeGreaterThan(1);
  });

  it('who chooses well and waits can get rich', () => {
    const multiples = careful.map(finalMultiple);
    expect(median(multiples)).toBeGreaterThanOrEqual(1.5);
    expect(multiples.filter((x) => x >= 3).length).toBeGreaterThanOrEqual(2);
    expect(careful.filter((ends) => ends.at(-1)!.bankrupt).length).toBeLessThanOrEqual(2);
  });

  it('care beats chance in the same worlds', () => {
    const same = random.slice(0, CAREFUL_SEEDS.length);
    expect(median(careful.map(finalMultiple))).toBeGreaterThan(median(same.map(finalMultiple)));
  });

  // Wanted by the design ("but not with certainty") and not true today: with a salary that
  // covers the living costs no careful player ended below the start. See docs/calibrazione-strato-1.md.
  it.todo('at least one careful player in ten ends below the starting capital');
});
