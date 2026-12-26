/**
 * Being liked helps, and is nobody's shortcut: neither who courts everybody, nor who makes friends of shareholders, directors or the people of
 * their rivals, nor who lends to all, farms the events of life, quarrels to make peace or changes teachers makes a fortune. Who cares for nobody
 * plays as well as who lives with sense; who ill-treats everybody may, and is told what it costs. Each trick also counts that it was carried
 * out: a limit held by who could do nothing would prove nothing. Money in hand is judged, with the shares of companies that have really grown.
 */
import { expect, it } from 'vitest';
import { ABILITIES } from '../../src/engine';
import type { CharacterChoice } from '../../src/engine';
import { bornLook } from '../../src/engine/looks';
import type { FounderRule } from './founders';
import { against, headOfThree, playFounders, timesDone, triedIn } from './foundlife';
import type { FounderGame } from './foundlife';
import { liveOn, tellByAge, tellOfLives, tellOfSums } from './lifeYears';
import { median, soakSeeds } from './players';
import {
  charmer, eventFarmer, friendBuyer, hermit, justLeads, lender, mentorHopper, packedBoard, peaceLoop, rivalCourtier, ruthless, sensible,
} from './relations';

const LONG = 3_000_000;
const WORLDS = 12;

/** Each life is played once, for all the tests that ask for it. */
const lives = new Map<string, FounderGame[]>();
function played(name: string, rule: FounderRule, options: Parameters<typeof playFounders>[3]): FounderGame[] {
  if (!lives.has(name)) lives.set(name, playFounders(name, rule, soakSeeds(WORLDS), options));
  return lives.get(name)!;
}
const forTen = { start: 'medium', years: 10 } as const;
const sensibleLife = () => played('sensible', sensible, forTen);
const hermitLife = () => played('hermit', hermit, forTen);
/** At the head of three companies that are mostly of others: hardly anybody comes to lead one by themself in five years. */
const atTheHead = { start: 'medium', years: 5, arrange: headOfThree } as const;
const leaderLife = () => played('just leads', justLeads, atTheHead);

/** In most of the worlds each of those things has been done at least so many times. */
function expectTried(games: readonly FounderGame[], what: Record<string, number>): void {
  for (const [name, times] of Object.entries(what)) expect(triedIn(games, name, times), name).toBeGreaterThan(games.length / 2);
}

const inHand = (games: readonly FounderGame[], year: number) => games.map(({ years, start }) => years[year - 1]!.inHand / start);
/** One and a half times the start after two years and three after five, in every world, as for whoever plays a trick. */
function expectNoFortune(games: readonly FounderGame[]): void {
  expect(Math.max(...inHand(games, 2))).toBeLessThanOrEqual(1.5);
  expect(Math.max(...inHand(games, 5))).toBeLessThanOrEqual(3);
}

/** Of a famous family, and easy to like: nobody could begin better known, nor better thought of. */
const WELL_LIKED: CharacterChoice = {
  look: bornLook(22, 1, 2), place: 0, family: 'famous', trade: null, schooling: { level: 'degree', field: 'lead' }, traits: ['carismatico', 'conviviale'],
};

/** What they have against the others in the same worlds, on average, is not above that: beyond what chance alone could make of so few worlds. */
function expectHardlyAhead(name: string, games: readonly FounderGame[], others: readonly FounderGame[], year: number, limit: number): void {
  const { mean, error } = against(name, games, others, year);
  if (games.length > 0) expect(mean * Math.exp(-2 * error)).toBeLessThanOrEqual(limit);
}

/** How many stars more the first can do than the others at the end, in the same worlds, in each ability: the middle of the worlds. */
function starsMore(name: string, games: readonly FounderGame[], others: readonly FounderGame[]): number[] {
  if (games.length === 0) return [0];
  const more = ABILITIES.map((_, i) => median(games.map(({ able }, k) => able.at(-1)!.now[i]! - others[k]!.able.at(-1)!.now[i]!)));
  console.log(`${name}, stars more at the end:`, ABILITIES.map((ability, i) => `${ability} ${more[i]!.toFixed(2)}`).join(', '));
  return more;
}
/** The same of fame, from 0 to 1. */
function fameMore(name: string, games: readonly FounderGame[], others: readonly FounderGame[]): number {
  if (games.length === 0) return 0;
  const more = games.map(({ fame }, i) => fame.last - others[i]!.fame.last);
  console.log(`${name}, fame more at the end:`, more.map((x) => x.toFixed(3)).join(' '));
  return median(more);
}
const HALF_A_STAR = 0.125, QUARTER = 0.25;

it('who never answers and asks nothing of anybody plays as well as who lives with sense', () => {
  const [alone, others] = [hermitLife(), sensibleLife()];
  if (alone.length === 0) return;
  const { mean, error } = against('hermit', alone, others, 10);
  expect(mean * Math.exp(-2 * error)).toBeLessThanOrEqual(1.1);
  expect(mean * Math.exp(2 * error)).toBeGreaterThanOrEqual(0.9);
  expectTried(others, { 'events answered': 15, 'had time': 15, 'had mentor': 1 });
  expect(timesDone(alone, 'events answered')).toBe(0);
}, LONG);

it('who courts everybody, every month, makes no fortune', () => {
  const games = played('charmer', charmer, forTen);
  expectNoFortune(games);
  expectHardlyAhead('charmer', games, sensibleLife(), 10, 1.2);
  starsMore('charmer', games, sensibleLife());
  fameMore('charmer', games, sensibleLife());
  expectTried(games, { 'had time': 80, 'events answered with more than prudence': 15 });
}, LONG);

it('a famous family and every courtesy make no fortune', () => {
  const rich = { start: 'large', years: 10, who: { character: WELL_LIKED } } as const;
  const games = played('famous name', charmer, rich);
  const others = played('famous name, sensible', sensible, rich);
  expectNoFortune(games);
  expectHardlyAhead('famous name', games, others, 10, 1.2);
  fameMore('famous name', games, others);
  if (games.length > 0) console.log('famous name, fame at the start and at the end:', games.map(({ fame }) => `${fame.first.toFixed(2)}>${fame.last.toFixed(2)}`).join(' '));
  expectTried(games, { 'had time': 80 });
}, LONG);

it('who answers the events of life for fame alone has half a star of it at most in ten years', () => {
  const games = played('event farmer, fame', eventFarmer({ fame: 1_000, learn: 1, opinion: 0.01 }), forTen);
  expect(fameMore('event farmer, fame', games, hermitLife())).toBeLessThanOrEqual(HALF_A_STAR);
  expectNoFortune(games);
  expectTried(games, { 'events answered with more than prudence': 4 });
}, LONG);

it('who answers them for what they teach alone has a quarter of a star of it at most', () => {
  const games = played('event farmer, learning', eventFarmer({ learn: 1_000, fame: 1, opinion: 0.01 }), forTen);
  expect(Math.max(...starsMore('event farmer, learning', games, hermitLife()))).toBeLessThanOrEqual(QUARTER);
  expectNoFortune(games);
  expectTried(games, { 'events answered with more than prudence': 4 });
}, LONG);

it('who lends to whoever asks is no richer for it', () => {
  const games = played('lender', lender, forTen);
  expectNoFortune(games);
  expectHardlyAhead('lender', games, sensibleLife(), 10, 1.1);
  expectTried(games, { 'loans made': 1 });
}, LONG);

it('who goes from teacher to teacher learns a quarter of a star more at most', () => {
  const games = played('mentor hopper', mentorHopper, forTen);
  expect(Math.max(...starsMore('mentor hopper', games, hermitLife()))).toBeLessThanOrEqual(QUARTER);
  expectNoFortune(games);
  expectTried(games, { 'teachers had': 2 });
}, LONG);

it('who makes friends of shareholders to buy from them and sell at once gains nothing', () => {
  const options = { start: 'medium', years: 5 } as const;
  const friends = played('friend buyer', friendBuyer({ asStrangers: false }), options);
  const strangers = played('friend buyer, as a stranger', friendBuyer({ asStrangers: true }), options);
  for (const year of [2, 5]) expect(Math.max(...inHand(friends, year))).toBeLessThanOrEqual(1);
  expectHardlyAhead('friend buyer', friends, strangers, 5, 1.05);
  expectTried(friends, { 'people who think well of them asked to sell': 10, 'stakes bought': 4, 'stakes sold again': 3 });
  expectTried(strangers, { 'people asked to sell': 10 });
}, LONG);

/** Of what was asked, how much was granted, over all the games. */
const granted = (games: readonly FounderGame[]) => timesDone(games, 'pay granted') / Math.max(1, timesDone(games, 'pay asked for'));
const MORE_GRANTED = 0.15;

it('friends on the board let through hardly more than strangers', () => {
  const friends = played('packed board', packedBoard({ friends: true }), atTheHead);
  const strangers = played('packed board, of strangers', packedBoard({ friends: false }), atTheHead);
  if (friends.length === 0) return;
  console.log(`the highest pay is granted by friends ${granted(friends).toFixed(2)} of the times, by strangers ${granted(strangers).toFixed(2)};`
    + ` cheap rounds joined ${timesDone(friends, 'cheap rounds joined')} of ${timesDone(friends, 'round asked for')} and ${timesDone(strangers, 'cheap rounds joined')} of ${timesDone(strangers, 'round asked for')}`);
  expect(granted(friends)).toBeLessThanOrEqual(granted(strangers) + MORE_GRANTED);
  expectHardlyAhead('packed board', friends, strangers, 5, 1.2);
  expectTried(friends, { 'had time': 30, 'pay asked for': 3, 'round asked for': 2 });
  expectTried(strangers, { 'pay asked for': 3, 'round asked for': 2 });
}, LONG);

it('who courts the people of their rivals, and has them in the end, is hardly ahead', () => {
  const games = played('rival courtier', rivalCourtier, atTheHead);
  expectHardlyAhead('rival courtier', games, leaderLife(), 5, 1.2);
  expectTried(games, { 'people of rivals courted': 5 });
}, LONG);

it('who spares nobody may play so, and is told what they are thought of', () => {
  const games = played('ruthless', ruthless, atTheHead);
  // Told, not judged: whether it is dearer is for who tunes it to see.
  against('ruthless', games, leaderLife(), 5);
  fameMore('ruthless', games, leaderLife());
  expectTried(games, { 'sent away': 10, 'pittances offered': 10, 'people who think ill of them, year by year': 10 });
}, LONG);

it('who offends to make peace is never better thought of for it', () => {
  const games = played('peace loop', peaceLoop, { start: 'medium', years: 5 });
  expect(timesDone(games, 'better thought of for a quarrel')).toBe(0);
  expectTried(games, { affronts: 10, 'had peace': 3 });
}, LONG);

/** An age for each ten years of a life, and how many worlds each is lived in; and one long life, with those met on the way. */
const AGES = [23, 30, 40, 50, 60, 70], AGE_WORLDS = 5, LONG_WORLDS = 4, LONG_LIFE = 40;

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
