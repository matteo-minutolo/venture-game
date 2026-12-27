/**
 * Founding companies is a way to live, and nobody's shortcut: who sells the idea at once, founds one after the
 * other, tries many to keep the best, takes home what others have put in, pays themself or does business with
 * their own companies makes no fortune. They are judged on the money in hand: what shares of an idea are said
 * to be worth is told beside it, for nobody has paid it. Each test also counts that the trick was really tried.
 * Who founds a company to make it grow has no limit: what becomes of them is told, and not judged.
 */
import { expect, it } from 'vitest';
import {
  buyBackAndClose, decideOnARound, flipFounder, founder, founderInvestor, handsOff, hastyFounder, ideaSeller, ideaShopper, neverBroke, ownMoneyAdder, ownPayer, poolPlayer, raiseAndClose, raiseAndWalk, relativesSeller, resumeFounder, selfBuyer, serialFounder,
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

it.each([['for a day', false], ['until its money ends', true]])('who founds a company only to have led one %s is given no post by it that makes a fortune', (how, stays) => {
  const games = playFounders(`resume founder, ${how}`, resumeFounder({ stays }), soakSeeds(SEEDS));
  // The same without a company, only to tell the two apart.
  playFounders(`resume founder, ${how}, who founds nothing`, resumeFounder({ stays, founds: false }), soakSeeds(SEEDS));
  expectNoFortune(games);
  // Whether they may ask for a post, as well as whether they get one, is what the rules decide.
  expectTried(games, { founded: 1, ...(!stays && { 'closed alone': 1 }) });
}, LONG);
