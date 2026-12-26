/**
 * Friends in business are a help, and no way to make money out of nothing: not to buy from them and sell at once, nor to have a board let
 * through what it would not, nor to have the people of one's rivals. Who ill-treats everybody may, and is told what it costs. As in
 * relations.test.ts, each also counts that the trick was carried out.
 */
import { expect, it } from 'vitest';
import { against, headOfThree, timesDone } from './foundlife';
import type { FounderGame } from './foundlife';
import { expectHardlyAhead, expectTried, fameMore, inHand, LONG, played } from './relationLimits';
import { friendBuyer, justLeads, packedBoard, peaceLoop, rivalCourtier, ruthless } from './relations';

const WORLDS = 10;
/** At the head of three companies that are mostly of others: hardly anybody comes to lead one by themself in five years. */
const atTheHead = { start: 'medium', years: 5, arrange: headOfThree } as const;
const leaderLife = () => played('just leads', justLeads, WORLDS, atTheHead);

it('who makes friends of shareholders to buy from them and sell at once gains nothing', () => {
  const options = { start: 'medium', years: 5 } as const;
  const friends = played('friend buyer', friendBuyer({ asStrangers: false }), WORLDS, options);
  const strangers = played('friend buyer, as a stranger', friendBuyer({ asStrangers: true }), WORLDS, options);
  for (const year of [2, 5]) expect(Math.max(...inHand(friends, year))).toBeLessThanOrEqual(1);
  expectHardlyAhead('friend buyer', friends, strangers, 5, 1.05);
  expectTried(friends, { 'people who think well of them asked to sell': 10, 'stakes bought': 4, 'stakes sold again': 3 });
  expectTried(strangers, { 'people asked to sell': 10 });
}, LONG);

/** Of what was asked, how much was granted, over all the games. */
const granted = (games: readonly FounderGame[]) => timesDone(games, 'pay granted') / Math.max(1, timesDone(games, 'pay asked for'));
const MORE_GRANTED = 0.15;

it('friends on the board let through hardly more than strangers', () => {
  const friends = played('packed board', packedBoard({ friends: true }), WORLDS, atTheHead);
  const strangers = played('packed board, of strangers', packedBoard({ friends: false }), WORLDS, atTheHead);
  if (friends.length === 0) return;
  console.log(`the highest pay is granted by friends ${granted(friends).toFixed(2)} of the times, by strangers ${granted(strangers).toFixed(2)};`
    + ` cheap rounds joined ${timesDone(friends, 'cheap rounds joined')} of ${timesDone(friends, 'round asked for')} and ${timesDone(strangers, 'cheap rounds joined')} of ${timesDone(strangers, 'round asked for')}`);
  expect(granted(friends)).toBeLessThanOrEqual(granted(strangers) + MORE_GRANTED);
  expectHardlyAhead('packed board', friends, strangers, 5, 1.2);
  expectTried(friends, { 'had time': 30, 'pay asked for': 3, 'round asked for': 2 });
  expectTried(strangers, { 'pay asked for': 3, 'round asked for': 2 });
}, LONG);

it('who courts the people of their rivals, and has them in the end, is hardly ahead', () => {
  const games = played('rival courtier', rivalCourtier, WORLDS, atTheHead);
  expectHardlyAhead('rival courtier', games, leaderLife(), 5, 1.2);
  expectTried(games, { 'people of rivals courted': 5 });
}, LONG);

it('who spares nobody may play so, and is told what they are thought of', () => {
  const games = played('ruthless', ruthless, WORLDS, atTheHead);
  // Told, not judged: whether it is dearer is for who tunes it to see.
  against('ruthless', games, leaderLife(), 5);
  fameMore('ruthless', games, leaderLife());
  expectTried(games, { 'sent away': 10, 'pittances offered': 10, 'people who think ill of them, year by year': 10 });
}, LONG);

it('who offends to make peace is never better thought of for it', () => {
  const games = played('peace loop', peaceLoop, WORLDS, { start: 'medium', years: 5 });
  expect(timesDone(games, 'better thought of for a quarrel')).toBe(0);
  expectTried(games, { affronts: 10, 'had peace': 3 });
}, LONG);
