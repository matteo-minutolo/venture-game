/** Full-size worlds left alone for 50 years; minutes long, run by `npm run test:soak`. */
import { expect, it } from 'vitest';
// `advanceDays` is the engine's, also writing down what `stats` needs and the world forgets.
import { advanceDays, stats } from '../../scripts/soak';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { checkInvariants, createWorld, loadDataPack } from '../../src/engine';
import type { World } from '../../src/engine';

const pack = loadDataPack(rawFittizioIt);
const live = (w: World) => w.companyIds.length;

for (const seed of [1, 2, 3]) it(`stays credible for 50 years (seed ${seed})`, () => {
  const w = createWorld(pack, { seed }); const n0 = live(w);
  for (let m = 0; m < 600; m++) { advanceDays(w, 30); expect(checkInvariants(w)).toEqual([]); }
  expect(live(w)).toBeGreaterThan(0.5 * n0); expect(live(w)).toBeLessThan(2 * n0);
  const s = stats(w);
  expect(s.fiveYearSurvivalOfNewCompanies).toBeGreaterThan(0.25);
  expect(s.fiveYearSurvivalOfNewCompanies).toBeLessThan(0.45);
  expect(s.shareOfStartupValueInTopDecile).toBeGreaterThan(0.6);
  expect(s.minFoundedPerDecade).toBeGreaterThan(0); expect(s.minEndedPerDecade).toBeGreaterThan(0);
  expect(s.ipos).toBeGreaterThan(0); expect(s.acquisitions).toBeGreaterThan(0);
  expect(s.richestNetWorth).toBeLessThan(500_000_000_000_00);          // < €500bn
  expect(s.randomSeedInvestorMedianMultiple).toBeLessThan(1);          // random early-stage investing loses
  expect(s.randomSeedInvestorBestDecileMultiple).toBeGreaterThan(3);   // but good picks can win big
  expect(s.meanSeedTicketMultipleAt10Years).toBeLessThan(1);           // over 10 years, buying everything loses
  expect(s.buyEverythingAnnualisedReturn).toBeLessThan(0.04);          // over decades, it is no path to riches
}, 600_000);
