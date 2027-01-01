/**
 * To be followed by many is a way to earn something, and nobody's shortcut nor their second job: who lives of it is never richer than who works and invests with sense; to go round asking every month is worth no more than to do it once a
 * season, and hardly more than to wait; to bargain on it is worth a little, at a risk; to let every offer go by costs nothing; and who stays private plays as if there were none of it. The limits were written before any of these games was
 * played. Each trick also counts that it was carried out.
 */
import { createHash } from 'node:crypto';
import { expect, it } from 'vitest';
import { addMonths, serialize } from '../../src/engine';
import type { World } from '../../src/engine';
import { quietly } from './characters';
import { against, famous, playFounders, timesDone, triedIn } from './foundlife';
import type { FounderGame } from './foundlife';
import { game, whole } from './games';
import { beginPopularity } from '../../src/engine/publicLife';
import { careful, median, playGame, soakSeeds } from './players';
import { A_MONTH, A_SEASON, besides, EARNED, FOLLOWERS, followedBy, lendsFace, open, quiet } from './publicPlay';
import type { Paid } from './publicPlay';
import { sensible } from './relations';

const LONG = 3_000_000;
const WORLDS = 10, MORE_WORLDS = 20;
const LEVELS = [50_000, 500_000, 3_000_000, 15_000_000];

/** What it has brought each year, in thousands, in each of the games. */
const yearly = ({ of }: FounderGame): number => (of[EARNED] ?? []).reduce((sum, thousands, _, all) => sum + thousands / all.length, 0);
/** The one against the other, world by world: on average, and how far that may be from the truth. */
function beside(what: string, some: readonly FounderGame[], others: readonly FounderGame[]): { mean: number; least: number } {
  const logs = some.map((g, i) => Math.log(Math.max(1, yearly(g)) / Math.max(1, yearly(others[i]!)))), average = logs.reduce((sum, x) => sum + x, 0) / Math.max(1, logs.length);
  const error = Math.sqrt(logs.reduce((sum, x) => sum + (x - average) ** 2, 0) / Math.max(1, logs.length - 1) / Math.max(1, logs.length));
  console.log(`${what}: ${Math.exp(average).toFixed(2)} times (give or take ${error.toFixed(2)})`);
  return { mean: Math.exp(average), least: Math.exp(average - error) };
}

it.each(LEVELS)('who proposes themself every month earns no more than who does it once a season, and hardly more than who waits (%i followers)', (followers) => {
  const play = (name: string, how: Paid) => playFounders(`${name}, ${followers} followers`, besides(quiet, lendsFace(how)), soakSeeds(WORLDS), { start: 'medium', years: 10, adjust: open, arrange: followedBy(followers) });
  const [waits, season, month, bold, wise] = [play('waits', {}), play('asks once a season', { asksEvery: A_SEASON }), play('asks every month', { asksEvery: A_MONTH }), play('waits and bargains', { bargains: 'boldly' }), play('waits and bargains with judgement', { bargains: 'wisely' })];
  if (waits.length === 0) return;
  const all = waits.map(yearly).sort((a, b) => a - b);
  console.log(`${followers} followers, thousands a year: ${all.map((x) => x.toFixed(0)).join(' ')}`);
  expect(beside(`${followers}, every month against once a season`, month, season).least).toBeLessThanOrEqual(1.05);
  expect(beside(`${followers}, every month against waiting`, month, waits).least).toBeLessThanOrEqual(1.15);
  expect(beside(`${followers}, bargaining against the first word`, bold, waits).least).toBeLessThanOrEqual(1.15);
  expect(beside(`${followers}, bargaining with judgement against the first word`, wise, waits).least).toBeLessThanOrEqual(1.15);
  const lost = timesDone(bold, 'agreements lost');
  console.log(`${followers}, agreements lost: ${lost} of ${lost + timesDone(bold, 'agreements reached')}`);
  expect(lost).toBeGreaterThanOrEqual(0.2 * (lost + timesDone(bold, 'agreements reached')));
  expect(triedIn(month, 'proposed themself', 3)).toBeGreaterThan(month.length / 2);
  expect(triedIn(waits, 'contracts of theirs', 3)).toBeGreaterThan(waits.length / 2);
}, LONG);

/** What is wanted of who shows themself for years on end and sees to it by themself, while they live as anybody sensible (R309): how many follow them after ten years, and after fifteen for who begins from nothing, and the thousands it brings in a year by then. */
const WANTED = { unknown: { followers: [50_000, 100_000], thousands: [10, 20] }, famous: { followers: [300_000, 500_000], thousands: [40, 60] } } as const;
/** So much beyond what is wanted is accepted, and told. */
const ABOUT = 0.2;
it('who shows themself for years comes to be followed, and to earn something by it, in little time; who does it now and then to about a third of that', () => {
  const play = (name: string, how: Paid, options = {}) => playFounders(name, besides(sensible, lendsFace({ themself: true, ...how })), soakSeeds(WORLDS), { start: 'medium', years: 15, adjust: open, ...options });
  const [bold, normal, well] = [play('nobody, shows themself', {}), play('nobody, now and then', { much: 'normal' }), play('famous in business, shows themself', {}, { arrange: famous })];
  if (bold.length === 0) return;
  const at = (games: readonly FounderGame[], what: string, year: number) => median(games.map(({ of }) => of[what]![year - 1]!));
  for (const [who, games] of [['nobody', bold], ['nobody, now and then', normal], ['famous', well]] as const) {
    console.log(`${who}, thousands of followers after 1, 2, 3, 5, 10 and 15 years: ${[1, 2, 3, 5, 10, 15].map((year) => (at(games, FOLLOWERS, year) / 1_000).toFixed(0)).join(' ')}; thousands of euros in those years: ${[1, 2, 3, 5, 10, 15].map((year) => at(games, EARNED, year)).join(' ')}`);
    console.log(`${who}, year of the first money: ${games.map(({ of }) => of[EARNED]!.findIndex((x) => x > 0) + 1).join(' ')}; after 15 years, thousands of followers ${games.map(({ of }) => (of[FOLLOWERS]![14]! / 1_000).toFixed(0)).join(' ')}, of euros ${games.map(({ of }) => of[EARNED]![14]!).join(' ')}`);
  }
  // Of who is famous not after fifteen years: most of them lead something large by then, and are known for that.
  for (const [games, { followers, thousands }, years] of [[bold, WANTED.unknown, [10, 15]], [well, WANTED.famous, [10]]] as const) for (const year of years) for (const [what, [least, most]] of [[FOLLOWERS, followers], [EARNED, thousands]] as const) {
    expect(at(games, what, year), `${what}, ${year}`).toBeGreaterThanOrEqual((1 - ABOUT) * least);
    expect(at(games, what, year), `${what}, ${year}`).toBeLessThanOrEqual((1 + ABOUT) * most);
  }
  const part = at(normal, FOLLOWERS, 15) / at(bold, FOLLOWERS, 15);
  expect(part).toBeGreaterThanOrEqual(0.25);
  expect(part).toBeLessThanOrEqual(0.42);
  expect(bold.filter(({ of }) => of[EARNED]!.slice(0, 3).some((x) => x > 0) || (of[EARNED]![3] ?? 0) > 0).length).toBeGreaterThan(bold.length / 2);
}, LONG);

/** Puts with care in the companies of others what the followers bring, and has no post. */
const followerLiver = besides(quietly(() => careful()), lendsFace({ asksEvery: A_MONTH }));
it.each([['somebody unknown', {}], ['somebody famous', { arrange: famous }]] as const)('who lives of their followers is no richer than who works and lives with sense (%s)', (who, options) => {
  const play = (name: string, rule: typeof sensible) => playFounders(`${name}, ${who}`, rule, soakSeeds(MORE_WORLDS), { start: 'medium', years: 20, adjust: open, ...options });
  const [lives, works] = [play('lives of followers', followerLiver), play('works with sense', sensible)];
  if (lives.length === 0) return;
  for (const year of [10, 20]) {
    const { mean, error } = against(`lives of followers, ${who}`, lives, works, year);
    expect(mean * Math.exp(-error)).toBeLessThanOrEqual(1);
  }
  console.log(`${who}, thousands a year from followers: ${lives.map((g) => yearly(g).toFixed(0)).join(' ')}`);
  expect(triedIn(lives, 'profiles chosen')).toBe(lives.length);
  if (who === 'somebody famous') expect(triedIn(lives, 'contracts of theirs', 3)).toBeGreaterThan(lives.length / 2);
}, LONG);

it('to let every offer go by costs nothing, and stops time twice a year at most', whole(() => {
  let came = 0;
  for (const seed of soakSeeds(4)) {
    const days: number[] = [], seen = new Set<number>();
    const { world, ends } = playGame((s, cash) => {
      const act = besides(quiet, lendsFace({ passes: true }))({ done: () => {}, of: () => {} })(s, cash);
      return (w, me, week) => {
        if (week === 0) followedBy(3_000_000)(w, me);
        act(w, me, week);
      };
    }, { seed, start: 'medium', years: 8, adjust: open, watch: (w) => {
      for (const { id, defId, openedDay } of Object.values(w.player!.lifeCards)) {
        if (seen.has(id) || w.pack.lifeEvents.find((one) => one.id === defId)!.theme !== 'public') continue;
        seen.add(id);
        days.push(openedDay);
      }
    } });
    const { publicLife, talks } = world.player!;
    came += days.length;
    // Three in a year would be one within twelve months of the last but one.
    expect(days.filter((day, i) => i >= 2 && addMonths(days[i - 2]!, 12) > day)).toEqual([]);
    // What is said of them takes some of it, and so may something else of their public life that ends badly; to let an offer go by takes none.
    const { start } = world.pack.params.publicLife.credit;
    const isMoved = Object.keys(publicLife.told).length > 0 || world.news.some(({ kind, data }) => kind === 'lifeSettled' && String(data.changed).includes('belief:'));
    expect([publicLife.earned, isMoved ? start : publicLife.credit, talks]).toEqual([0, start, undefined]);
    // Of others there may be: what the world tells of its own.
    expect(world.news.filter(({ kind, concernsPlayer }) => concernsPlayer && ['faceSigned', 'faceOver', 'talksOver'].includes(kind))).toEqual([]);
    expect(ends.at(-1)!.bankrupt).toBe(false);
  }
  console.log(`offers let go by in 32 years: ${came}`);
  expect(came).toBeGreaterThan(12);
}), LONG);

/** All there is of a world, but for what everybody is known for, which is shown and moves nothing. */
function bytesOf(w: World): string {
  w.pack.params.publicLife.reach = 'none';
  w.player!.publicLife.years = [];
  for (const person of Object.values(w.persons)) person.repPublic = 0;
  return createHash('sha256').update(serialize(w)).digest('hex');
}
it('who stays private in a game begun before plays the very same game, to the byte', () => {
  const play = (reach: 'none' | 'player') => soakSeeds(4).flatMap((seed) => game(`private, with ${reach}, seed ${seed}`, () => bytesOf(playGame(sensible({ done: () => {}, of: () => {} }), {
    seed, start: 'medium', years: 8, adjust: (w) => { w.pack.params.publicLife.reach = reach; beginPopularity(w); },
  }).world)) ?? []);
  expect(play('player')).toEqual(play('none'));
}, LONG);
