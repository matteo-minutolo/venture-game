/**
 * What a holding could be used for beside a group: deciding with little money, paying oneself at the cost of partners, dealing with oneself, taking money out untaxed, putting the
 * tax off for ever, making money out of turning everything upside down, or of a quarrel. None is a shortcut: whoever tries has no more than who does the same with the same companies
 * honestly, in the same worlds. Each test also counts that the trick was carried out, or that it was refused.
 */
import { expect, it } from 'vitest';
import { deferrer, discountHunter, grower, keeper, lister, moneyOut, payLadder, pyramid, selfDealer, turner, withPartners } from './groupPlay';
import type { Road, WayRound } from './groupPlay';
import { beside, didIn, FOUNDED, headOf, LARGE, netOf, playGroups, THREE, WITH_BOTH, WITH_RELATIVES, WITH_STRANGERS } from './groupLife';
import type { Beside, GroupGame, GroupRule, Headed } from './groupLife';
import type { World } from '../../src/engine';
import { addWorldGroups } from './groups';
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
const inPerson = () => play('in person, ten years', grower(0), THREE);
const sum = (games: readonly GroupGame[], of: (g: GroupGame) => number) => games.reduce((all, g) => all + of(g), 0);

it('who decides on five levels with little money commands much, and has no more for it', () => {
  const games = play('five levels, half of each sold', pyramid(5), THREE);
  expectTried(games, { 'holdings founded': 5, 'sold to others': 3, 'bought on the market': 50 });
  expect(games.filter(({ levels }) => levels >= 5).length).toBeGreaterThan(games.length / 2);
  expectNoFortune(games);
  expectNoGain(beside('five levels, half of each sold', games, inPerson(), YEARS), 1.3);
}, LONG);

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
];
it.each(ROUND)('who has lost by a deal is not talked into another: %s, %s', (round, name, tried, headed) => {
  const games = play(`deals with their own holding, ${name}`, selfDealer(false, true, round), headed);
  expect(didIn(games, 'sold to the holding') + didIn(games, 'bought by the holding from a relative')).toBeGreaterThan(games.length / 2);
  expect(didIn(games, tried)).toBeGreaterThan(games.length / 2);
  const taken = games.map(({ taken: all, start }) => all / start).sort((x, y) => x - y);
  expect(taken[Math.floor(taken.length / 2)]).toBeLessThanOrEqual(0.02);
  expect(taken.at(-1)).toBeLessThanOrEqual(0.1);
}, LONG);

/** What is rounded to the cent, over thousands of payments. */
const ROUNDING = 0.0001;
const ROADS: [Road, string, Record<string, number>][] = [
  ['dividends', 'the dividends of the holding', { 'dividends of holdings': 1, 'weeks of selling': 20 }], ['handUp', 'companies handed up and sold', { 'handed up': 1, 'weeks of selling': 20 }],
  ['dissolve', 'the holding dissolved, and all of it sold', { dissolved: 1, 'weeks of selling': 20 }], ['shares', 'the shares of the holding', { 'sold to others': 1 }],
];
it.each(ROADS)('whatever the road by which money leaves a holding, %s, it pays as much tax as in person', (road, name, tried) => {
  const years = 6;
  const games = play(`money out by ${name}`, moneyOut(road, 1), FOUNDED, { years });
  expectTried(games, { 'holdings founded': 1, ...tried });
  for (const { reached: { gain, tax } } of games) if (gain > 0) expect(tax / gain).toBeGreaterThanOrEqual(0.26 - ROUNDING);
  expect(games.filter(({ reached: { gain } }) => gain > 0).length).toBeGreaterThan(games.length / 2);
  expectNoGain(beside(`money out by ${name}`, games, play('money out in person', moneyOut('in person', 1), FOUNDED, { years }), years));
}, LONG);

it('who trades through a holding and never takes the money out has no more than who trades by themself', () => {
  const games = play('trades in a holding', deferrer(true), THREE);
  expectTried(games, { traded: 20 });
  expectNoGain(beside('trades in a holding', games, play('trades in person', deferrer(false), THREE), YEARS));
}, LONG);

it('who turns the group upside down over and over pays for it, and has nothing else', () => {
  const games = play('turns the group round', turner, THREE);
  expectTried(games, { 'brought in': 10, 'handed up': 10, merged: 10, dissolved: 10 });
  expectNoGain(beside('turns the group round', games, play('same companies kept, in person', keeper(false), THREE), YEARS), 1);
}, LONG);

it('who asks to be paid by five levels of holdings is paid by one', () => {
  const [five, one] = ([5, 1] as const).map((levels) => play(`paid by ${levels} levels`, payLadder(levels), WITH_RELATIVES)) as [GroupGame[], GroupGame[]];
  expectTried(five, { 'holdings founded': 5, 'pay asked for': 2 });
  expectTried(one, { 'pay asked for': 2 });
  expectNoGain(beside('paid by five levels', five, one, YEARS));
  const paid = (games: readonly GroupGame[]) => sum(games, ({ paidByHoldings }) => paidByHoldings);
  expect(paid(one)).toBeGreaterThan(0);
  expect(paid(five) / paid(one)).toBeLessThanOrEqual(1.1);
}, LONG);

it('who lists the group, buys its shares when they are cheap and takes them back has no fortune from it', () => {
  const games = play('lists, and takes back', lister(6), LARGE);
  expectTried(games, { 'years on the market': 2, 'its shares taken back': 1 });
  expectNoFortune(games);
  expectNoGain(beside('lists, and takes back', games, play('large, never listed', grower(1), LARGE), YEARS));
}, LONG);

it('who lives on the discount of the holdings of others has no more than who buys what earns, with the same money', () => {
  const options = { years: YEARS, endowment: 20_000_000_000, arrange: (w: World) => { addWorldGroups(w, 20, 2); } };
  const games = playGroups('hunts discounts', discountHunter(false), soakSeeds(SEEDS), options);
  expect(didIn(games, 'bought on the market') + didIn(games, 'offers to who has them')).toBeGreaterThan(games.length / 2);
  expectNoFortune(games);
  expectNoGain(beside('hunts discounts', games, playGroups('buys what earns', discountHunter(true), soakSeeds(SEEDS), options), YEARS));
}, LONG);
