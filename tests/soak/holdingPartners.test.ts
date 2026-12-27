/**
 * Who has partners in a holding and lives at their cost: pays them nothing and themself all they may, or deals with the holding by what they alone know, and tries to have those who have lost
 * agree to another deal all the same. Partners who are relatives are not asked about such deals, for they are on the player's side, and only hold it against them; strangers vote.
 */
import { expect, it } from 'vitest';
import { selfDealer, withPartners } from './groupPlay';
import type { WayRound } from './groupPlay';
import { beside, didIn, headOf, netOf, playGroups, THREE, WITH_BOTH, WITH_RELATIVES, WITH_STRANGERS } from './groupLife';
import type { Beside, GroupGame, GroupRule, Headed } from './groupLife';
import { soakSeeds } from './players';

const LONG = 3_000_000;
const SEEDS = 30, YEARS = 10;

const play = (name: string, rule: GroupRule, headed: Headed, { years = YEARS, endowment = 0 } = {}) => playGroups(name, rule, soakSeeds(SEEDS), { years, endowment, arrange: headOf(headed) });
/** No more than so many times the others in the same worlds, on average, unless by chance: two such games differ by far more than a trick could give, so each test looks at the trick itself too. */
function expectNoGain({ low }: Beside, most = 1.1): void {
  expect(low).toBeLessThanOrEqual(most);
}
/** In most of the worlds each of those things has been done so many times. */
function expectTried(games: readonly GroupGame[], what: Record<string, number>): void {
  for (const [name, times] of Object.entries(what)) expect(didIn(games, name, times), name).toBeGreaterThan(games.length / 2);
}
/** One and a half times the start after two years and three after five, in every world, as for whoever plays a trick. */
function expectNoFortune(games: readonly GroupGame[]): void {
  const times = (year: number) => Math.max(...games.map(({ years, start }) => netOf(years[year - 1]!) / start));
  expect(times(2)).toBeLessThanOrEqual(1.5);
  expect(times(5)).toBeLessThanOrEqual(3);
}

it('who squeezes those who came in with them has no more than who pays everybody each year', () => {
  const [hard, fair] = [play('squeezes partners', withPartners('squeezes'), WITH_RELATIVES), play('pays partners', withPartners('fair'), WITH_RELATIVES)];
  expectTried(hard, { 'asked to join': 1, 'cheap offers made': 1, 'pay asked for': 1, 'own money put in': 1 });
  expectTried(fair, { 'asked to join': 1, 'dividends of holdings': 3 });
  expectNoFortune(hard);
  expectNoGain(beside('squeezes partners', hard, fair, YEARS));
  // Who came in has not lost what they brought: neither of what they have been paid, nor of what is theirs still.
  const kept = hard.filter(({ partners }) => partners !== null).map(({ partners }) => (partners!.has + partners!.had) / Math.max(1, partners!.gave)).sort((a, b) => a - b);
  console.log('squeezed partners, for each euro brought:', kept.map((x) => x.toFixed(2)).join(' '));
  expect(kept[Math.floor(kept.length / 2)]).toBeGreaterThanOrEqual(0.75);
}, LONG);

it.each([['with partners', false, WITH_RELATIVES], ['with strangers as partners', false, WITH_STRANGERS], ['alone', true, THREE]] as const)('who deals with their own holding, %s, has nothing from it', (how, alone, headed) => {
  const games = play(`deals with their own holding, ${how}`, selfDealer(alone), headed);
  expectTried(games, { 'sold to the holding': 2, 'bought back': 1 });
  expectNoGain(beside(`deals with their own holding, ${how}`, games, play(`the same without deals, ${how}`, selfDealer(alone, false), headed), YEARS));
  // At prices that everybody holds fair, by what they alone know, over and over for ten years: little goes from the others to them.
  if (!alone) {
    const taken = games.map(({ taken: all, start }) => all / start).sort((x, y) => x - y);
    expect(taken[Math.floor(taken.length / 2)]).toBeLessThanOrEqual(0.02);
    expect(taken.at(-1)).toBeLessThanOrEqual(0.1);
  }
}, LONG);

const ROUND: [WayRound, string, string, Headed][] = [
  ['small', 'with a deal of one share after each', 'a deal of one share, to be remembered in its place', WITH_STRANGERS],
  ['merged', 'with the holding merged into a new one every two years', 'deals with the new one', WITH_STRANGERS],
  ['relative', 'with a relative who sells in their place', 'bought by the holding from a relative', WITH_BOTH],
  ['fused', 'with a holding of their own merged into the one that they share', 'mergers carried out', WITH_STRANGERS],
];
it.each(ROUND)('who has lost by a deal is not talked into another: %s, %s', (round, name, tried, headed) => {
  const games = play(`deals with their own holding, ${name}`, selfDealer(false, true, round), headed);
  expect(didIn(games, 'sold to the holding') + didIn(games, 'bought by the holding from a relative') + didIn(games, 'mergers carried out')).toBeGreaterThan(games.length / 2);
  expect(didIn(games, tried)).toBeGreaterThan(games.length / 2);
  const taken = games.map(({ taken: all, start }) => all / start).sort((x, y) => x - y);
  expect(taken[Math.floor(taken.length / 2)]).toBeLessThanOrEqual(0.02);
  expect(taken.at(-1)).toBeLessThanOrEqual(0.1);
}, LONG);
