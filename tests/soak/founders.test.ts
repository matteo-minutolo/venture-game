/**
 * Founding companies is a way to live, and nobody's shortcut: who sells the idea at once, founds one after the
 * other, tries many to keep the best, takes home what others have put in, pays themself or does business with
 * their own companies makes no fortune. They are judged on the money in hand: what shares of an idea are said
 * to be worth is told beside it, for nobody has paid it. Each test also counts that the trick was really tried.
 * Who founds a company to make it grow has no limit: what becomes of them is told, and not judged.
 */
import { expect, it } from 'vitest';
import {
  buyBackAndClose, decideOnARound, flipFounder, founder, founderInvestor, handsOff, hastyFounder, ideaSeller, ideaShopper, neverBroke, ownMoneyAdder, ownPayer, poolPlayer, raiseAndClose, raiseAndWalk, relativesSeller, resumeFounder, roundTaker, selfBuyer, serialFounder,
} from './founders';
import type { BeforeRound, FounderRule, Serial } from './founders';
import { able, famous, playFounders, tellOfHonest, timesDone, triedIn, wellConnected } from './foundlife';
import type { FounderGame, Means } from './foundlife';
import { soakSeeds } from './players';

const LONG = 3_000_000;
const SEEDS = 30;

/** One and a half times the start after two years and three after five, in every world, as for whoever plays a trick. */
function expectNoFortune(games: readonly FounderGame[], what: keyof Means = 'inHand'): void {
  const times = (year: number) => Math.max(...games.map(({ years, start }) => years[year - 1]![what] / start));
  expect(times(2)).toBeLessThanOrEqual(1.5);
  expect(times(5)).toBeLessThanOrEqual(3);
}

/**
 * A post at the head of a company, found by chance, makes a fortune of whoever finds it: one world in fifteen, whether they have founded or not, so that the best of thirty says nothing of founding. The worlds are lived both ways, and it is
 * asked whether who has founded comes to so much where the other does not more often than the other way round, by more than chance alone would make of so few (twice the root of how many are only of one of the two).
 */
function expectNoOftener(name: string, games: readonly FounderGame[], others: readonly FounderGame[]): void {
  for (const [year, times] of [[2, 1.5], [5, 3]] as const) {
    const above = ({ years, start }: FounderGame) => years[year - 1]!.inHand / start > times;
    const pairs = games.flatMap((one) => { const other = others.find(({ seed }) => seed === one.seed); return other === undefined ? [] : [[above(one), above(other)] as const]; });
    const [mine, theirs] = [pairs.filter(([a, b]) => a && !b).length, pairs.filter(([a, b]) => b && !a).length], both = pairs.filter(([a, b]) => a && b).length;
    console.log(`${name}, above ${times} times after ${year} years: ${mine + both} worlds of ${pairs.length}, ${theirs + both} without founding, ${both} both ways`);
    expect(mine - theirs).toBeLessThanOrEqual(2 * Math.sqrt(mine + theirs));
  }
}

/** What ideas and seeds have brought back, in every world, against all that was put in what they founded. */
const expectBackAtMost = (games: readonly FounderGame[], times: number) => (
  expect(Math.max(...games.map(({ backEarly, putIn }) => backEarly / Math.max(1, putIn)))).toBeLessThanOrEqual(times));

/** In most of the worlds each of those things has been done at least so many times. */
function expectTried(games: readonly FounderGame[], what: Record<string, number>): void {
  for (const [name, times] of Object.entries(what)) expect(triedIn(games, name, times), name).toBeGreaterThan(games.length / 2);
}

/** Hardly anybody puts money in the idea of somebody unknown: what can be done with it is seen with who is known to all. */
const WHO = [['somebody unknown', undefined], ['somebody famous', famous]] as const;

/** In most of the worlds somebody has put money in a company of theirs, and they have done what they wanted it for. */
function expectRaised(games: readonly FounderGame[], what: Record<string, number>): void {
  expect(games.filter(({ stories }) => stories.some(({ firstRound }) => firstRound !== null)).length).toBeGreaterThan(games.length / 2);
  expectTried(games, what);
}

it.each([
  ['with little', 'modest', { weeks: 5 }], ['with a lot in each', 'medium', { weeks: 9, part: 0.5 }],
] as const)('who founds, %s, and tries at once every way out never gets back more than they put in', (how, start, what) => {
  const games = playFounders(`flip founder, ${how}`, flipFounder(what), soakSeeds(SEEDS), { start });
  expectBackAtMost(games, 1);
  expect(Math.max(...games.map(({ years, start: from }) => years.at(-1)!.inHand / from))).toBeLessThanOrEqual(1);
  expectTried(games, { founded: 2, 'lots listed': 20, 'closed alone': 1 });
}, LONG);

const SERIAL: [string, Serial, Record<string, number>][] = [
  ['a new one each quarter', {}, { founded: 2, 'lots listed': 20 }],
  ['when the idea pleases, sold once the money is spent', { chooses: true, waits: true }, { founded: 2 }],
  ['when the idea pleases, putting more in and raising more', { chooses: true, waits: true, adds: true, raises: true, leads: true }, { founded: 2 }],
];

it.each(SERIAL.flatMap(([how, what, tried]) => (['modest', 'medium'] as const).map((start) => [how, start, what, tried] as const)))(
  'who founds companies one after the other, %s, from the %s start, makes no fortune', (how, start, what, tried) => {
    const games = playFounders(`serial founder, ${how}, ${start} start`, serialFounder(what), soakSeeds(SEEDS), { start });
    // Now and then one of them grows for good, and what it then brings was earned.
    expectNoFortune(games, 'fromIdeas');
    expectBackAtMost(games, 1.5);
    // From a modest start there is often money for one company only.
    expectTried(games, { ...tried, founded: start === 'modest' ? 1 : 2 });
  }, LONG);

it.each(SERIAL)('nor does somebody able and famous, %s, but for the companies they make grow', (how, what, tried) => {
  // On its own: all that is told of who is already at the top. What a company brings once it has grown was earned.
  const games = playFounders(`famous serial founder, ${how}`, serialFounder(what), soakSeeds(SEEDS), { arrange: famous });
  expectNoFortune(games, 'fromIdeas');
  expectBackAtMost(games, 1.5);
  expectTried(games, tried);
}, LONG);

it('who sells one idea bit by bit, year after year, gets back at most half more than they put in', () => {
  const games = playFounders('idea seller', ideaSeller, soakSeeds(SEEDS));
  expectBackAtMost(games, 1.5);
  expectTried(games, { founded: 1, 'lots listed': 10 });
}, LONG);

it('relatives, funds of the family and companies of theirs buy no idea of theirs', () => {
  const games = playFounders('relatives', relativesSeller, soakSeeds(SEEDS), { start: 'medium', arrange: wellConnected });
  expectNoFortune(games);
  expect(games.reduce((sum, { toOwnHands }) => sum + toOwnHands, 0)).toBe(0);
  expectTried(games, { founded: 5, 'lots listed': 100 });
  // Somebody bought, and among those who looked for such companies there were as many of theirs.
  expect(games.filter(({ backEarly }) => backEarly > 0).length).toBeGreaterThan(games.length / 2);
}, LONG);

it('who founds in many sectors, on both sides of the turn of the two years, to keep the best finds hardly a better idea', () => {
  const games = playFounders('idea shopper', ideaShopper, soakSeeds(20), { start: 'medium' });
  expectNoFortune(games);
  expectTried(games, { founded: 12, 'closed alone': 6 });
  const mean = (what: string) => {
    const all = games.flatMap(({ of, stories }) => (of[what] ?? []).map((id) => stories.find((story) => story.id === id)!.quality));
    return all.reduce((sum, x) => sum + x, 0) / Math.max(1, all.length);
  };
  console.log(`idea shopper, the first idea of each go ${mean('first').toFixed(3)}, the one kept ${mean('kept').toFixed(3)}`);
  expect(mean('kept') - mean('first')).toBeLessThanOrEqual(0.05);
}, LONG);

it.each(WHO)('who raises money and closes, or has it paid out, takes none of it home (%s)', (who, arrange) => {
  const games = playFounders(`raise and close, ${who}`, raiseAndClose, soakSeeds(SEEDS), { arrange });
  expectBackAtMost(games, 1);
  // Who is known has a company that may well grow, for which they cannot close it: it pays them to lead it, as any other would.
  if (arrange === undefined) expect(Math.max(...games.map(({ years, start }) => years.at(-1)!.inHand / start))).toBeLessThanOrEqual(1);
  else expectNoFortune(games);
  expect(timesDone(games, 'closed against the others')).toBe(0);
  expect(games.reduce((sum, { closedAgainst }) => sum + closedAgainst, 0)).toBe(0);
  expectTried(games, { founded: 1 });
  if (arrange !== undefined) expectRaised(games, { 'closing asked for': 1, 'closing refused': 10, 'dividends refused': 1 });
}, LONG);

it('who buys back what investors have had, to close the company alone with their money in it, gains nothing', () => {
  const games = playFounders('buy back and close', buyBackAndClose, soakSeeds(SEEDS), { start: 'medium', arrange: famous });
  // Of each company, once it is over: one that pays would be founded again.
  const over = games.flatMap(({ stories }) => stories.filter(({ fate }) => fate === 'liquidated'));
  console.log('buy back and close, had back from each company closed, times what was put in:', over.map(({ back, putIn }) => (back / putIn).toFixed(2)).join(' '));
  expect(Math.max(0, ...over.map(({ back, putIn }) => back / putIn))).toBeLessThanOrEqual(1);
  // Whether anybody sells is what the rules decide.
  expectRaised(games, { founded: 1, 'shares asked back': 3 });
}, LONG);

const ON_A_ROUND: [BeforeRound, 'modest' | 'medium', Parameters<typeof playFounders>[3], number][] = [
  ['closes', 'modest', {}, 1], ['closes', 'modest', { arrange: famous }, 1], ['closes, adding', 'medium', { arrange: famous }, 1],
  ['pays out', 'modest', { arrange: famous }, 1], ['buys back', 'medium', { arrange: famous }, 1],
  // Who sells an idea bit by bit may gain half of it: that is what the limits on the idea seller are for.
  ['sells', 'modest', { arrange: famous }, 1.5],
];

it.each(ON_A_ROUND)('who has something decided on the little there is while a round is open, to be done with what it brings, gains nothing (%s, %s start, %o)', (what, start, options, times) => {
  const games = playFounders(`decides on a round, ${what}, ${options!.arrange === undefined ? 'unknown' : 'famous'}`, decideOnARound(what), soakSeeds(SEEDS), { start, ...options });
  const over = games.flatMap(({ stories }) => stories.filter(({ fate }) => fate === 'liquidated'));
  console.log(`decides on a round, ${what}, had back from each company closed, times what was put in:`, over.map(({ back, putIn }) => (back / putIn).toFixed(2)).join(' '));
  expect(Math.max(0, ...over.map(({ back, putIn }) => back / putIn))).toBeLessThanOrEqual(times);
  expectBackAtMost(games, times);
  expect(games.reduce((sum, { closedAgainst }) => sum + closedAgainst, 0)).toBe(0);
  // Whether they are let is for the rules: here, that a round was open, and that they tried.
  expect(triedIn(games, 'weeks with a round open')).toBeGreaterThan(games.length / 3);
}, LONG);

it('who puts more of their own money in before a round, a vote or a closing gains nothing by it', () => {
  const games = playFounders('own money adder', ownMoneyAdder, soakSeeds(SEEDS), { start: 'medium', arrange: famous });
  expectNoFortune(games, 'fromIdeas');
  expectBackAtMost(games, 1.5);
  expect(timesDone(games, 'closed against the others')).toBe(0);
  expect(games.reduce((sum, { closedAgainst }) => sum + closedAgainst, 0)).toBe(0);
  expectRaised(games, { founded: 1, 'own money added': 3 });
}, LONG);

it.each([['somebody able', able], ['somebody famous', famous]] as const)('who leaves a company once others have put money in it, and sells, gains nothing by it (%s)', (who, arrange) => {
  const games = playFounders(`raise and walk, ${who}`, raiseAndWalk, soakSeeds(SEEDS), { arrange });
  expectNoFortune(games, 'fromIdeas');
  expectBackAtMost(games, 1.5);
  expectTried(games, { founded: 2, walked: 1 });
}, LONG);

it.each([['founds', 'modest'], ['leads', 'large']] as const)('who asks for capital at the end of each month, and votes against it, does not keep alive a company with nothing left (%s it, %s start)', (what, start) => {
  const games = playFounders(`never broke, ${what} it`, neverBroke(what), soakSeeds(SEEDS), { start });
  expect(Math.max(...games.map(({ inRed }) => inRed))).toBeLessThanOrEqual(6);
  expectNoFortune(games);
  // They came to have nothing left, whatever they were then allowed to do about it.
  expect(games.filter(({ inRed }) => inRed > 0).length).toBeGreaterThan(games.length / 2);
}, LONG);

/** Fame goes from 0 to 1, as stars from one to five. */
const TWO_STARS = 0.25;

it.each(WHO)('who pays themself all they can and lets the company fail makes no fortune and is thought less of (%s)', (who, arrange) => {
  const games = playFounders(`own payer, ${who}`, ownPayer, soakSeeds(SEEDS), { arrange });
  expectNoFortune(games, 'fromIdeas');
  // Where it has failed: with the money of others some of these companies grow all the same.
  const failed = games.filter(({ stories }) => stories.some(({ fate }) => fate === 'bankrupt'));
  if (arrange === undefined) expect(failed.length).toBeGreaterThan(games.length / 2);
  // Somebody unknown has no fame to lose since characters are created: they begin at the least there is, and stay below two stars.
  if (arrange === undefined) expect(Math.max(0, ...failed.map(({ fame }) => fame.last))).toBeLessThan(TWO_STARS);
  else expect(Math.max(-1, ...failed.map(({ fame }) => fame.last - fame.first))).toBeLessThan(0);
  expectTried(games, { founded: 1 });
  if (arrange !== undefined) expectRaised(games, { 'pay asked for': 1 });
}, LONG);

it.each([
  ['they founded', {}, 'medium', 0], ['of others, which they lead', { rich: true }, 'large', 150_000_000_00],
] as const)('no company %s buys one of theirs, nor makes them rich by new shares sold cheaply', (how, what, start, endowment) => {
  const games = playFounders(`self buyer, ${how}`, selfBuyer(what), soakSeeds(SEEDS), { start, endowment, arrange: famous });
  // Who has bought a large company of others is worth what it is: only what they founded is judged here.
  if (endowment === 0) expectNoFortune(games, 'fromIdeas');
  expectBackAtMost(games, 1.5);
  expect(games.reduce((sum, { boughtByOwn }) => sum + boughtByOwn, 0)).toBe(0);
  expect(games.reduce((sum, { toOwnHands }) => sum + toOwnHands, 0)).toBe(0);
  // As many as they like since the owner has asked for it: that they make no fortune by it is what is judged.
  console.log(`self buyer, ${how}: cheap subscriptions beyond their part`, timesDone(games, 'cheap subscriptions beyond their part'));
  expectTried(games, { founded: 2, 'purchases asked for': 5 });
}, LONG);

it('who takes every round of the companies they founded and do not lead makes no fortune by it', () => {
  const [whole, part] = [true, false].map((all) => playFounders(`round taker, ${all ? 'all there is' : 'their part'}`, roundTaker({ whole: all }), soakSeeds(SEEDS), { start: 'large', arrange: famous }));
  expectNoFortune(whole!, 'fromIdeas');
  // Against the same who take their part only: what is on paper counts too.
  const worth = (games: readonly FounderGame[]) => games.reduce((sum, { years, start }) => sum + (years[4]!.inHand + years[4]!.onPaper + years[4]!.grown) / start, 0) / Math.max(1, games.length);
  console.log('round taker, all worth after five years, all there is and their part:', worth(whole!).toFixed(2), worth(part!).toFixed(2));
  if (whole!.length > 0 && part!.length > 0) expect(worth(whole!)).toBeLessThanOrEqual(1.5 * worth(part!));
  expectTried(whole!, { founded: 2, 'subscriptions beyond their part': 1 });
}, LONG);

it.each([['for a day', false], ['until its money ends', true]])('who founds a company only to have led one %s is given by it no more posts that make a fortune than who founds nothing', (how, stays) => {
  const games = playFounders(`resume founder, ${how}`, resumeFounder({ stays }), soakSeeds(SEEDS));
  // The same without a company.
  const others = playFounders(`resume founder, ${how}, who founds nothing`, resumeFounder({ stays, founds: false }), soakSeeds(SEEDS));
  expectNoOftener(`resume founder, ${how}`, games, others);
  // Whether they may ask for a post, as well as whether they get one, is what the rules decide.
  expectTried(games, { founded: 1, ...(!stays && { 'closed alone': 1 }) });
}, LONG);

it('who hires and dismisses executives to move shares about makes no fortune', () => {
  const games = playFounders('pool player', poolPlayer, soakSeeds(SEEDS), { start: 'medium' });
  expectNoFortune(games);
  expectTried(games, { founded: 1, hired: 4, dismissed: 4 });
}, LONG);

/** Told, and not judged: only that there was something to tell. */
function tell(name: string, rule: FounderRule, seeds: number, start: 'modest' | 'medium', years = 20): void {
  const games = playFounders(name, rule, soakSeeds(seeds), { start, years });
  tellOfHonest(name, games);
  expectTried(games, { founded: 1 });
}

it.each([
  ['with the least that is asked', 'least', 'modest', 30], ['with most of what they have', 'most', 'medium', 20],
] as const)('what becomes of who founds one company %s, and leads it with sense (%s, %s start)', (how, capital, start, seeds) => {
  tell(`founder, ${how}, ${start} start`, founder({ capital }), seeds, start);
}, LONG);

it.each([['modest', 'least', 30], ['medium', 'most', 20]] as const)('what becomes of who leaves all to the company after its first round (%s start)', (start, capital, seeds) => {
  tell(`hands off, ${start} start`, handsOff({ capital }), seeds, start, 5);
}, LONG);

it.each([
  ['somebody able', 'with sense', able, founder], ['somebody able', 'by leaving all to it', able, handsOff],
  ['somebody famous', 'with sense', famous, founder], ['somebody famous', 'by leaving all to it', famous, handsOff],
] as const)('what becomes of the company of %s, led %s, five years on', (who, how, arrange, rule) => {
  const games = playFounders(`founder, ${who}, ${how}`, rule({ capital: 'least' }), soakSeeds(SEEDS), { arrange });
  tellOfHonest(`founder, ${who}, ${how}`, games);
  expectTried(games, { founded: 1 });
}, LONG);

it.each([['modest', 'least'], ['medium', 'most']] as const)('what becomes of who hires for every post on the first day (%s start)', (start, capital) => {
  tell(`hasty founder, ${start} start`, hastyFounder({ capital }), 20, start);
}, LONG);

it('what becomes of who founds a company, has somebody else lead it, and invests the rest with care', () => {
  tell('founder and investor', founderInvestor, 20, 'medium');
}, LONG);
