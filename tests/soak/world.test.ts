/** Full-size worlds left alone for 50 years; minutes long, run by `npm run test:soak`. */
import { beforeAll, expect, it } from 'vitest';
// `advanceDays` is the engine's, also writing down what `stats` needs and the world forgets.
import { advanceDays, seedRoundMultiples, stats } from '../../scripts/soak';
import type { Stats } from '../../scripts/soak';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { checkInvariants, createWorld, loadDataPack } from '../../src/engine';
import { game } from './games';
import { median, soakSeeds } from './players';

const pack = loadDataPack(rawFittizioIt);
const SEEDS = soakSeeds(6);

interface Life {
  liveBefore: number;
  liveAfter: number;
  /** The best ticket bought in the first 20 years, seen after 20 and after 30. */
  best20: number;
  best30: number;
  s: Stats;
}
const lives: Life[] = [];
/** One figure of every world. */
const all = (what: (life: Life) => number) => lives.map(what);

beforeAll(() => {
  for (const seed of SEEDS) {
    lives.push(game(`a world left alone for 50 years, seed ${seed}`, () => {
      const w = createWorld(pack, { seed });
      const liveBefore = w.companyIds.length;
      const best: Record<number, number> = {};
      for (let year = 1; year <= 50; year++) {
        for (let month = 0; month < 12; month++) {
          advanceDays(w, 30);
          expect(checkInvariants(w)).toEqual([]);
        }
        if (year === 20 || year === 30) best[year] = Math.max(...seedRoundMultiples(w));
      }
      const s = stats(w);
      return { liveBefore, liveAfter: w.companyIds.length, best20: best[20]!, best30: best[30]!, s };
    })!);
    console.log(`seed ${seed}:`, JSON.stringify(lives.at(-1)));
  }
}, 3_000_000);

it('every world stays credible for 50 years', () => {
  for (const { liveBefore, liveAfter, s } of lives) {
    expect(liveAfter).toBeGreaterThan(0.5 * liveBefore); expect(liveAfter).toBeLessThan(2 * liveBefore);
    expect(s.fiveYearSurvivalOfNewCompanies).toBeGreaterThan(0.25);
    expect(s.fiveYearSurvivalOfNewCompanies).toBeLessThan(0.45);
    expect(s.shareOfStartupValueInTopDecile).toBeGreaterThan(0.6);
    expect(s.minFoundedPerDecade).toBeGreaterThan(0); expect(s.minEndedPerDecade).toBeGreaterThan(0);
    expect(s.ipos).toBeGreaterThan(0); expect(s.acquisitions).toBeGreaterThan(0);
    expect(s.richestNetWorth).toBeLessThan(2_000_000_000_000_00);        // < €2,000bn
  }
});

it('early-stage investing at random loses, though good picks can win big', () => {
  expect(Math.max(...all(({ s }) => s.randomSeedInvestorMedianAt10Years))).toBeLessThan(1);
  // After 20 years giants carry whole portfolios in some worlds: how many takes more worlds than these to say (early.test.ts).
  expect(median(all(({ s }) => s.randomSeedInvestorBestDecileMultiple))).toBeGreaterThan(3);
  expect(Math.min(...all(({ s }) => s.randomSeedInvestorBestDecileMultiple))).toBeGreaterThanOrEqual(2.3);
  // Over decades it earns what an index of such a world would, in every world.
  const everything = all(({ s }) => s.buyEverythingAnnualisedReturn);
  expect(median(everything)).toBeLessThanOrEqual(0.1);
  expect(Math.max(...everything)).toBeLessThanOrEqual(0.12);
});

/**
 * To buy everything, over ten years: worlds enough for a quarter of them to mean something, the six above and others that are only read at the end.
 * It used to be that the luckiest of the six was below 1. In sixty worlds of the game as it was published (seeds 1 to 30 and 2001 to 2030, 31 December 2026) nine were above, and the luckiest at 1.46, for a boom of one sector is
 * enough: six runs in ten would have failed, and it had passed by luck. The middle world was at 0.71; with public life at 0.67, with four above. Where one in seven is above, a quarter of thirty is beyond in one run in fourteen.
 */
const MANY = 30, LUCKY = 0.25;
it('buying every new company loses over ten years in the usual world, and pays only in a few', () => {
  const others = soakSeeds(MANY).slice(SEEDS.length).flatMap((seed) => game(`a world left alone for 50 years, read at the end, seed ${seed}`, () => {
    const w = createWorld(pack, { seed });
    advanceDays(w, 600 * 30);
    return stats(w).meanSeedTicketMultipleAt10Years;
  }) ?? []);
  if (others.length === 0) return;
  const after10 = [...all(({ s }) => s.meanSeedTicketMultipleAt10Years), ...others];
  console.log(`all the new companies of each world after ten years, times what was put in: ${after10.map((x) => x.toFixed(2)).join(' ')}`);
  expect(median(after10)).toBeLessThan(1);
  expect(after10.filter((x) => x > 1).length).toBeLessThanOrEqual(LUCKY * MANY);
}, 6_000_000);

it('a few companies become giants, and whoever was in early is repaid hundreds of times', () => {
  const worlds = (enough: (life: Life) => boolean) => lives.filter(enough).length / lives.length;
  expect(worlds(({ best20 }) => best20 >= 100)).toBeGreaterThanOrEqual(0.8);
  expect(worlds(({ best30 }) => best30 >= 500)).toBeGreaterThanOrEqual(0.5);
  expect(worlds(({ s }) => s.tail.best >= 500)).toBeGreaterThanOrEqual(0.8);
  // At least one ticket in 500 returns a hundred times the money.
  for (const { s } of lives) expect(s.tail.above100 / s.ticket.rounds).toBeGreaterThanOrEqual(1 / 500);
});
