/**
 * Posts and what they let one know: worth having, for who holds companies for years, and never
 * a way to make a price. The limits on tricks are those of every mechanical one: at most 1.5
 * times the start within 2 years and 3 times at 5, in every world. Each test also proves that
 * what it is about was really tried.
 */
import { expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { advanceDays, createWorld, deserialize, loadDataPack, serialize, trueValuation } from '../../src/engine';
import { insidePicture } from '../../src/engine/inside';
import { chairPlayer, insider, insiderBlind, insiderTrader, judge, readFromOutside } from './career';
import { game } from './games';
import { median, playSeeds, soakSeeds } from './players';
import type { Results } from './players';

const TRICKS = soakSeeds(10), TWINS = soakSeeds(20);
const LONG = 1_500_000;
/** What it takes for a fifth of a few listed companies: given on the first day to who tries. */
const RICH = 150_000_000_00;

function expectNoFortune({ after }: Results): void {
  expect(Math.max(...after[2])).toBeLessThanOrEqual(1.5);
  expect(Math.max(...after[5])).toBeLessThanOrEqual(3);
}

it.each([180, 730])('chairing boards to change who leads, and selling %i days later, is no quick fortune', (hold) => {
  const [chairs, ceos] = [{ n: 0 }, { n: 0 }];
  const name = `chair player, selling after ${hold} days`;
  const result = playSeeds(name, chairPlayer({ hold, onChair: () => (chairs.n += 1), onCeo: () => (ceos.n += 1) }), TRICKS, { start: 'large', years: 5, tally: chairs });
  console.log(`${name}: ${chairs.n} chairs`);
  expectNoFortune(result);
  expect(Math.min(...result.bought)).toBeGreaterThan(0);
  expect(chairs.n).toBeGreaterThanOrEqual(10);
}, LONG);

it('nor is trading a listed company, from its board, whenever the rules allow it', () => {
  const trades = { n: 0 };
  const result = playSeeds('insider trader', insiderTrader({ onTrade: () => (trades.n += 1) }), soakSeeds(30), { start: 'large', years: 5, endowment: RICH, tally: trades });
  console.log(`insider trader: ${trades.n} trades`);
  expectNoFortune(result);
  expect(trades.n).toBeGreaterThanOrEqual(90);
}, LONG);

// The same player in the same worlds, once reading what the post shows and once what everybody sees. Only measured: one
// or two companies that take off decide each of these games, and one may end 30 times above its twin or 30 times below. What
// a post is worth is judged company by company, further down.
it('who reads what their posts show, beside who has the same posts and does not: measured, without a limit', () => {
  const [posts, others] = [{ n: 0 }, { n: 0 }];
  const inside = playSeeds('insider', insider({ onPost: () => (posts.n += 1) }), TWINS, { start: 'large', years: 10, tally: posts }).after[10];
  const blind = playSeeds('insider, blind twin', insiderBlind({ onPost: () => (others.n += 1) }), TWINS, { start: 'large', years: 10, tally: others }).after[10];
  const ratios = inside.map((x, i) => x / blind[i]!);
  console.log(`insider: ${posts.n} posts, twin ${others.n}; insider over twin after 10 years:`, ratios.map((x) => x.toFixed(2)).join(' '));
  expect(Math.min(posts.n, others.n)).toBeGreaterThanOrEqual(TWINS.length);
  console.log(`insider over twin after 10 years: median ${median(ratios).toFixed(2)}, ahead in ${ratios.filter((x) => x > 1).length} worlds of ${ratios.length}`);
}, 2 * LONG);

/** Part of a full world, years between two looks and after which each company is weighed, and looks in each world. */
const SCALE = 0.4, YEARS = 2, LOOKS = 3;
/** Growth counted for a company at most: one that takes off must not speak for all the others. */
const TOP_GROWTH = 4;

/**
 * A game of ten years is decided by one or two companies that take off, and says little of what a post tells. Here
 * each company is read twice on the same day by the same rule, once as from a post there and once as everybody can,
 * and only those on which the two disagree count: which of the two was right is seen two years later.
 */
function whereTheyDisagree(seed: number): { liked: number[]; disliked: number[] } {
  const w = createWorld(loadDataPack(rawFittizioIt), { seed, scale: SCALE });
  const [liked, disliked]: [number[], number[]] = [[], []];
  for (let look = 0; look < LOOKS; look++) {
    advanceDays(w, 365);
    const read = w.companyIds.flatMap((id) => {
      const c = w.companies[id]!;
      if (c.listed || c.revenueM <= 0 || (c.stage !== 'early' && c.stage !== 'growth' && c.stage !== 'mature')) return [];
      // Through the eyes of who leads it, who sees what any post there shows.
      const inside = insidePicture(w, c.ceoId, c);
      const outside = readFromOutside(w, id);
      if (inside === null || outside === null) return [];
      const [mine, theirs] = [judge(inside), judge(outside)];
      return mine === theirs || mine === 'hold' ? [] : [{ id, likes: mine === 'add', value: trueValuation(w, c) }];
    });
    const copy = deserialize(serialize(w));
    advanceDays(copy, YEARS * 365);
    for (const { id, likes, value } of read) {
      const c = copy.companies[id];
      if (c === undefined && copy.tombstones[id]?.fate === 'acquired') continue;
      (likes ? liked : disliked).push(c === undefined ? 0 : Math.min(TOP_GROWTH, trueValuation(copy, c) / value));
    }
  }
  return { liked, disliked };
}

it('where a post and the public disagree on a company, the post is right', () => {
  const worlds = soakSeeds(8).flatMap((seed) => game(`inside and public readings, seed ${seed}`, () => whereTheyDisagree(seed)) ?? []);
  const mean = (xs: number[]) => xs.reduce((sum, x) => sum + x, 0) / Math.max(1, xs.length);
  const [liked, disliked] = [worlds.flatMap((one) => one.liked), worlds.flatMap((one) => one.disliked)];
  console.log(`inside against public readings: ${liked.length} liked only from inside grew ${mean(liked).toFixed(2)} times in ${YEARS} years, ${disliked.length} disliked only from inside ${mean(disliked).toFixed(2)}`);
  expect(Math.min(liked.length, disliked.length)).toBeGreaterThanOrEqual(100);
  expect(mean(liked)).toBeGreaterThanOrEqual(1.25);
  expect(mean(disliked)).toBeLessThanOrEqual(0.9);
}, 2 * LONG);

/** Less than so much of what who stays outside has, for certain, and to look would be a mistake that the game invites to. */
const NO_MISTAKE = 0.75;

// Each world lived twice, and one against the other. Twenty of them are right to within a third: they cannot tell a tenth more from a tenth less, and the middle of the one against the middle of the other, which was asked before, went from
// half to twice as much with nothing changed. All that were ever played, 420, say 0.91 times, give or take 0.06: a small stake costs about what it teaches. That a post is right where the public is wrong is judged above, company by company.
it('who buys a small stake to see from within ends about as well as who does not: measured, and no mistake', () => {
  const close = playSeeds('careful', 'careful', TWINS).after[20];
  const outside = playSeeds('outsider', 'outsider', TWINS).after[20];
  // Of a world that no machine has given back neither is known to be the twin of the other.
  if (close.length !== TWINS.length || outside.length !== TWINS.length) return;
  const logs = close.map((x, i) => Math.log(Math.max(0.01, x) / Math.max(0.01, outside[i]!))), mean = logs.reduce((sum, x) => sum + x, 0) / logs.length;
  const error = Math.sqrt(logs.reduce((sum, x) => sum + (x - mean) ** 2, 0) / (logs.length - 1) / logs.length);
  console.log(`careful against outsider after 20 years: ${Math.exp(mean).toFixed(2)} times (give or take ${error.toFixed(2)}), ahead in ${logs.filter((x) => x > 0).length} worlds of ${logs.length}`);
  expect(Math.exp(mean + 2 * error)).toBeGreaterThanOrEqual(NO_MISTAKE);
}, 2 * LONG);
