/**
 * Money put at random in new companies, seen after 20 years. A few giants decide it, and whether a world has one is chance: the usual
 * investor may be paid back many times over in one world and lose half in another. Six worlds say nothing of that; here there are more.
 */
import { expect, it } from 'vitest';
import { advanceDays, stats } from '../../scripts/soak';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { createWorld, loadDataPack } from '../../src/engine';
import { game } from './games';
import { median, soakSeeds } from './players';

const WORLDS = 24, YEARS = 25, DAYS_PER_YEAR = 365;
/** What counts as a good investment, and in how many of the worlds the usual investor may make it: as many as in the game published before characters. */
const GOOD = 1.5, GOOD_WORLDS = 8;

it('investing at random in new companies loses in the usual world, and pays well only in some', () => {
  const after20 = soakSeeds(WORLDS).flatMap((seed) => game(`early investing in a world of ${YEARS} years, seed ${seed}`, () => {
    const w = createWorld(loadDataPack(rawFittizioIt), { seed });
    advanceDays(w, YEARS * DAYS_PER_YEAR);
    return stats(w).randomSeedInvestorMedianAt20Years;
  }) ?? []);
  if (after20.length === 0) return;
  console.log('random early investing, the median investor of each world after 20 years, times what they put in:', after20.map((x) => x.toFixed(2)).join(' '));
  expect(median(after20)).toBeLessThan(1);
  expect(after20.filter((x) => x > GOOD).length).toBeLessThanOrEqual(GOOD_WORLDS);
}, 3_000_000);
