/** What the events of a life come to, year after year: how many, which, and for how much money. Mostly told, for who tunes them. */
import { expect, it } from 'vitest';
import { liveOn, tellByAge, tellOfLives, tellOfSums } from './lifeYears';
import { soakSeeds } from './players';
import { lender, sensible } from './relations';

const LONG = 3_000_000;
/** An age for each ten years of a life, and how many worlds each is lived in; and one long life, with those met on the way. */
const AGES = [23, 30, 40, 50, 60, 70], AGE_WORLDS = 4, LONG_WORLDS = 3, LONG_LIFE = 40;

it('the events of life at every age, how often they come again, and the money they ask for: told, for who tunes them', () => {
  const each = AGES.map((age) => {
    const games = soakSeeds(AGE_WORLDS).flatMap((seed) => liveOn('sensible', sensible, seed, age, 10) ?? []);
    tellOfLives(`ten years from ${age}`, games);
    return games;
  }).flat();
  const long = soakSeeds(LONG_WORLDS).flatMap((seed) => liveOn('sensible', sensible, seed, 25, LONG_LIFE) ?? []);
  const lending = soakSeeds(LONG_WORLDS).flatMap((seed) => liveOn('lender', lender, seed, 35, 20) ?? []);
  if (long.length === 0) return;
  tellOfLives(`${LONG_LIFE} years from 25`, long);
  tellByAge(each);
  tellByAge(long);
  tellOfSums('sensible lives', [...each, ...long]);
  tellOfSums('lenders', lending);
  // Something comes to everybody. How much is right is for the calibration to say: three or four a year.
  for (const { cards } of [...each, ...long]) expect(cards.length).toBeGreaterThanOrEqual(5);
  // Nobody ever gives back more than they were lent.
  for (const { sum, back } of lending.flatMap(({ loans }) => loans)) expect(back).toBeLessThanOrEqual(sum);
  expect(lending.flatMap(({ loans }) => loans).length).toBeGreaterThanOrEqual(LONG_WORLDS);
}, LONG);
