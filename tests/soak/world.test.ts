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
  // Giants carry whole portfolios in some worlds: not in the usual one, and never far.
  const after20 = all(({ s }) => s.randomSeedInvestorMedianAt20Years);
  expect(median(after20)).toBeLessThan(1);
  expect(Math.max(...after20)).toBeLessThanOrEqual(1.5);
  expect(median(all(({ s }) => s.randomSeedInvestorBestDecileMultiple))).toBeGreaterThan(3);
  expect(Math.min(...all(({ s }) => s.randomSeedInvestorBestDecileMultiple))).toBeGreaterThanOrEqual(2.3);
  expect(Math.max(...all(({ s }) => s.meanSeedTicketMultipleAt10Years))).toBeLessThan(1); // over 10 years, buying everything loses
  // Over decades it earns what an index of such a world would, in every world.
  const everything = all(({ s }) => s.buyEverythingAnnualisedReturn);
  expect(median(everything)).toBeLessThanOrEqual(0.1);
  expect(Math.max(...everything)).toBeLessThanOrEqual(0.12);
});

it('a few companies become giants, and whoever was in early is repaid hundreds of times', () => {
  const worlds = (enough: (life: Life) => boolean) => lives.filter(enough).length / lives.length;
  expect(worlds(({ best20 }) => best20 >= 100)).toBeGreaterThanOrEqual(0.8);
  expect(worlds(({ best30 }) => best30 >= 500)).toBeGreaterThanOrEqual(0.5);
  expect(worlds(({ s }) => s.tail.best >= 500)).toBeGreaterThanOrEqual(0.8);
  // At least one ticket in 500 returns a hundred times the money.
  for (const { s } of lives) expect(s.tail.above100 / s.ticket.rounds).toBeGreaterThanOrEqual(1 / 500);
});
