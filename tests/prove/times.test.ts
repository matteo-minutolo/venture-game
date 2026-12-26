import { expect, it } from 'vitest';
import { sharesOf } from '../../scripts/prove/request';
import { familyOf, kindOf, learn, nameOf, secondsOf, yearsOf } from '../../scripts/prove/times';

const market = 'market.test.ts > "in an old world, doing so (62)", medium start + 0, 5 years, entering after 62, seed 2';

it('knows a game by its name without the world, and counts the years its world has to live', () => {
  expect(kindOf(market)).toBe(kindOf(market.replace('seed 2', 'seed 804')));
  expect(familyOf(market)).toBe('market');
  expect(familyOf('a world left alone for 50 years, seed 6')).toBe('a world left alone for');
  expect([market, 'x.test.ts > "at work", large start + 0, 5 years after 10, seed 1', 'careful, medium start + 0, 20 years, seed 1', 'passages.test.ts > x (seed 3)'].map(yearsOf)).toEqual([67, 15, 20, 1]);
});

it('learns how long a year of each family takes, and by name only the games of which that says too little', () => {
  const times = learn([
    ['a.test.ts > "x", 5 years, seed 1', 20], ['a.test.ts > "x", 5 years, seed 2', 22], ['a.test.ts > "x", 5 years, seed 3', 300], ['a.test.ts > "y", 10 years, seed 1', 42],
    ['a.test.ts > "slow", 5 years, seed 1', 100],
  ]);
  expect(times).toEqual({ perYear: { a: 4.4 }, games: { 'a.test.ts > "slow", 5 years, seed N': 100 } });
  // Of a longer one never played, by its years; of a family never seen, by what a year usually takes.
  expect(secondsOf('a.test.ts > "z", 20 years, seed 9', times)).toBeCloseTo(88);
  expect(secondsOf('new.test.ts > "z", 5 years, seed 9', times)).toBe(20);
  expect(secondsOf('a.test.ts > "slow", 5 years, seed 7', times)).toBe(100);
});

it('names games and worlds started by themselves so that they are learnt too', () => {
  const request = { screens: [{ plays: ['prices'], seeds: [1], years: 5, start: 'medium', careful: {} }], worlds: { seeds: [3], years: 50, scale: 0.5 } };
  expect(yearsOf(nameOf({ kind: 'screen', variant: 'base', screen: 0, play: 'flipper', seed: 1 }, request))).toBe(5);
  expect(nameOf({ kind: 'world', variant: 'base', seed: 3 }, request)).toBe('world of scale 0.5, 50 years, seed 3');
});

it('shares by time: machines end together, each thing goes to one, the longest first', () => {
  const things = [...Array.from({ length: 8 }, () => 400), ...Array.from({ length: 300 }, (_, i) => 5 + (i % 7))];
  const shares = sharesOf(things.map((seconds, i) => ({ i, seconds })), ({ seconds }) => seconds, 3);
  expect(shares.flat().map(({ i }) => i).sort((a, b) => a - b)).toEqual(things.map((_, i) => i));
  const sums = shares.map((share) => share.reduce((sum, { seconds }) => sum + seconds, 0));
  expect(Math.max(...sums) / Math.min(...sums)).toBeLessThan(1.15);
  for (const share of shares) expect(share.map(({ seconds }) => seconds)).toEqual(share.map(({ seconds }) => seconds).sort((a, b) => b - a));
  // By number, as it was before, one machine would have had three of the long ones and another two.
  expect(sharesOf([1, 1], (x) => x, 1)).toEqual([[1, 1]]);
});
