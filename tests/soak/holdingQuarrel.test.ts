/**
 * Two who share a holding by halves, one of whom quarrels until nobody decides, votes down whatever would end it, and names a price every three months: a robbery, in case it is taken, and
 * the least for which somebody who cannot buy sells as soon as by what they know it is worth more. With who can pay for the other half, and with who has no money at all.
 */
import { expect, it } from 'vitest';
import { quarreller, withPartners } from './groupPlay';
import { beside, BY_HALVES, BY_HALVES_POOR, didIn, headOf, playGroups, TO_PAY_FOR_HALF } from './groupLife';
import { soakSeeds } from './players';

const LONG = 3_000_000;
const SEEDS = 20, YEARS = 10;
/** Of the half of the other, all worlds together and in the worst: what the review of 4B found that could be had by quarrelling once, before the prices were made so that nobody is robbed. */
const HAD = { average: 0.07, most: 0.15 };

it.each([['can pay', BY_HALVES], ['has no money', BY_HALVES_POOR]] as const)('who quarrels with somebody who %s, to have the other half for little, gains little by it', (who, headed) => {
  const options = { years: YEARS, endowment: TO_PAY_FOR_HALF, arrange: headOf(headed) };
  const games = playGroups(`quarrels with who ${who}`, quarreller, soakSeeds(SEEDS), options);
  expect(didIn(games, 'halves')).toBeGreaterThan(games.length / 2);
  expect(didIn(games, 'price named: a robbery') + didIn(games, 'price named: the least they sell for')).toBeGreaterThan(games.length / 2);
  // Who can pay buys at once what is offered for little: it is with who cannot that there is something to wait for.
  if (headed === BY_HALVES_POOR) expect(didIn(games, 'price named: the least they sell for')).toBeGreaterThan(games.length / 2);
  const had = games.map(({ squeezes }) => squeezes.reduce((sum, x) => sum + x, 0));
  console.log(`quarrels with who ${who}, had for each euro of a half, on average:`, (had.reduce((sum, x) => sum + x, 0) / had.length).toFixed(3), 'and at most', Math.max(...had).toFixed(3));
  expect(had.reduce((sum, x) => sum + x, 0) / had.length).toBeLessThanOrEqual(HAD.average);
  expect(Math.max(...had)).toBeLessThanOrEqual(HAD.most);
  expect(beside(`quarrels with who ${who}`, games, playGroups(`in peace with who ${who}`, withPartners('fair'), soakSeeds(SEEDS), options), YEARS).low).toBeLessThanOrEqual(1.1);
}, LONG);
