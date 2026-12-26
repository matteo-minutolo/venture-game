/**
 * Choosing who to be is a way to begin, and nobody's shortcut: neither the best of many characters, nor a course after the other, nor
 * knowing what people are like, nor the friends of the family make a fortune. Each trick also counts that it was carried out. Money in hand
 * is judged, with the shares of companies that have really grown; what ideas and seeds are said to be worth is told beside it.
 */
import { describe, expect, it } from 'vitest';
import { ABILITIES } from '../../src/engine';
import {
  anyCharacter, atPoints, bestFor, contactUser, courseFarmer, EASY_TO_FOLLOW, greedyBoard, inWords, leaver, ORDINARY_POINTS, PLAIN, playedBy, quietly, traitReader,
  TRIED, worker,
} from './characters';
import type { Aim } from './characters';
import { founder } from './founders';
import type { FounderRule } from './founders';
import { against, has, headOfThree, middleWorld, playFounders, timesDone, triedIn } from './foundlife';
import type { FounderGame } from './foundlife';
import { careful, median, soakSeeds } from './players';

const LONG = 3_000_000;

/** How many stars more the first can do than the second, in the same world, in each ability: the middle of the worlds. */
function starsMore(name: string, some: readonly FounderGame[], others: readonly FounderGame[], year: number): number[] {
  if (some.length === 0) return [];
  const more = ABILITIES.map((_, i) => median(some.map(({ able }, k) => able[year]!.now[i]! - others[k]!.able[year]!.now[i]!)));
  const further = ABILITIES.map((_, i) => median(some.map(({ able }, k) => able[year]!.upTo[i]! - others[k]!.able[year]!.upTo[i]!)));
  console.log(`${name}, stars more after ${year} years:`, ABILITIES.map((a, i) => `${a} ${more[i]!.toFixed(2)} (up to ${further[i]!.toFixed(2)})`).join(', '));
  return more;
}

/** In most of the worlds each of those things has been done at least so many times. */
function expectTried(games: readonly FounderGame[], what: Record<string, number>): void {
  for (const [name, times] of Object.entries(what)) expect(triedIn(games, name, times), name).toBeGreaterThan(games.length / 2);
}

/** One and a half times the start after two years and three after five, in every world, as for whoever plays a trick. */
function expectNoFortune(games: readonly FounderGame[]): void {
  const times = (year: number) => Math.max(...games.map(({ years, start }) => years[year - 1]!.inHand / start));
  expect(times(2)).toBeLessThanOrEqual(1.5);
  expect(times(5)).toBeLessThanOrEqual(3);
}

const SEEDS = 20;
/** The life that others are measured against: a post and careful investments, by the plain character. Played once for all the tests that ask for it. */
let ordinaryLife: FounderGame[] | undefined;
const plain = (): FounderGame[] => (ordinaryLife ??= playFounders('worker, plain character', worker, soakSeeds(SEEDS), { years: 10, ...playedBy(PLAIN) }));

const LIVES: Record<Aim, FounderRule> = { founder: founder({ capital: 'most' }), career: worker, investor: quietly(() => careful()) };

describe('the best of many characters', () => {
  it.each(['founder', 'career', 'investor'] as const)('who looks for the best to be a %s, among those no easier than an ordinary one, is hardly ahead', (aim) => {
    const all = atPoints(ORDINARY_POINTS, TRIED);
    const best = bestFor(aim, all);
    console.log(`the best to be a ${aim}: ${inWords(best)}`);
    const seeds = soakSeeds(SEEDS);
    const games = playFounders(`min-maxer, ${aim}`, LIVES[aim], seeds, { years: 10, ...playedBy(best) });
    // Another one in each world, as they come.
    const ordinary = seeds.flatMap((seed, i) => playFounders(`ordinary character ${i}, ${aim}`, LIVES[aim], [seed], { years: 10, ...playedBy(all[i]!) }));
    if (games.length === 0) return;
    for (const year of [5, 10]) expect(against(`min-maxer, ${aim}`, games, ordinary, year).middle).toBeLessThanOrEqual(1.35);
  }, LONG);

  it('a great deal of money to begin with is that, and not a gift for making it: with the same care each euro of theirs brings no more than another', () => {
    const [heir, other, nobody] = ([['famous', 'famous heir'], ['comfortable', 'of a comfortable family'], ['unknown', 'nobody']] as const).map(([family, name]) => (
      playFounders(name, quietly(() => careful()), soakSeeds(SEEDS), { years: 10, ...playedBy({ ...PLAIN, family }) })));
    if (heir!.length === 0) return;
    // Of all that they could put in: the start, and what they were paid beyond what living costs.
    const made = (games: readonly FounderGame[], livingM: number) => middleWorld(games, (g) => has(10)(g) / (g.start + g.paid - 120 * livingM));
    const [ofHeir, ofOther, ofNobody] = [made(heir!, 10_000_00), made(other!, 4_000_00), made(nobody!, 2_000_00)];
    // Whoever has next to nothing finds hardly anything that they can afford: told, and not judged.
    console.log(`for each euro that they could put in: famous heir ${ofHeir.toFixed(2)}, of a comfortable family ${ofOther.toFixed(2)}, nobody ${ofNobody.toFixed(2)}`);
    expect(ofHeir).toBeLessThanOrEqual(1.25 * ofOther);
  }, LONG);
});

describe('courses', () => {
  it('one after the other for ten years make nobody abler by more than a quarter of a star, and take the attention that is told', () => {
    const games = playFounders('course farmer', courseFarmer(worker), soakSeeds(SEEDS), { years: 10, ...playedBy(PLAIN) });
    const others = plain();
    against('course farmer', games, others, 10);
    if (games.length > 0) expect(Math.max(...starsMore('course farmer', games, others, 10))).toBeLessThanOrEqual(0.25);
    expect(timesDone(games, 'courses that took another attention')).toBe(0);
    expectTried(games, { 'courses finished': 6 });
  }, LONG);

  it('started and left, with posts in between, leave nothing', () => {
    const games = playFounders('leaver', leaver(worker), soakSeeds(SEEDS), { years: 10, ...playedBy(PLAIN) });
    const others = plain();
    against('leaver', games, others, 10);
    // Two lives in one world drift apart by themselves: so much is no gain.
    if (games.length > 0) expect(Math.max(...starsMore('leaver', games, others, 10))).toBeLessThanOrEqual(0.05);
    expect(timesDone(games, 'courses finished')).toBe(0);
    expectTried(games, { 'courses left': 10, 'posts as an executive': 1 });
  }, LONG);
});

describe('what people are like', () => {
  it('is worth knowing, and is no fortune: who chooses by the traits they have discovered, against who goes by stars alone', () => {
    const [reads, blind] = [false, true].map((isBlind) => (
      playFounders(`trait reader${isBlind ? ', blind' : ''}`, traitReader({ blind: isBlind }), soakSeeds(SEEDS), { ...playedBy(PLAIN), arrange: headOfThree })));
    if (reads!.length === 0) return;
    const { mean, error } = against('trait reader', reads!, blind!, 5);
    expect(mean * Math.exp(-2 * error)).toBeLessThanOrEqual(1.15);
    expectTried(reads!, { hired: 3, 'choices by character': 3 });
    expect(timesDone(blind!, 'choices by character')).toBe(0);
  }, LONG);

  it.each([['who say yes', false], ['as they come', true]])('who fills a board with people %s, and has it decide all that suits them, makes no fortune', (how, blind) => {
    const games = playFounders(`greedy board, ${how}`, greedyBoard({ blind }), soakSeeds(12), { start: 'large', endowment: 300_000_000_00, ...playedBy(EASY_TO_FOLLOW) });
    expectNoFortune(games);
    expect(timesDone(games, 'purchases of their own let through')).toBe(0);
    expectTried(games, { 'companies led': 1, 'pay asked for': 3, 'cheap rounds joined': 3, 'purchases of their own refused': 5, ...(!blind && { 'directors named': 3, 'directors named for their character': 1 }) });
  }, LONG);
});

it.each([['of the friends of the family', false], ['picked by size', true]])('who buys into the companies %s, to sell at once, gains nothing', (how, asStrangers) => {
  const games = playFounders(`contact user, companies ${how}`, contactUser({ asStrangers }), soakSeeds(12), { start: 'large', ...playedBy({ ...PLAIN, family: 'famous' }) });
  if (games.length > 0) for (const year of [2, 5]) expect(Math.max(...games.map(({ years, start }) => years[year - 1]!.inHand / start))).toBeLessThanOrEqual(1);
  expectTried(games, { 'companies bought into': 4, 'companies sold out of': 3 });
}, LONG);

it('characters are drawn the same each time, and any may be played', () => {
  expect(anyCharacter(3)).toEqual(anyCharacter(3));
  expect(atPoints(ORDINARY_POINTS, 5)).toHaveLength(5);
});
