/**
 * Who is known by everybody, in a world as it is played: few of the very best, and as many after a century as at the start; and it takes and gives nothing to the world as a whole. It is switched on here alone, until the last task of
 * its layer does it in the pack.
 */
import { expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { advanceDays, checkInvariants, createWorld, loadDataPack } from '../../src/engine';
import { yearOfGrowth } from '../../src/engine/financials';
import { popularityStars, publicSalesM } from '../../src/engine/publicLife';
import type { World } from '../../src/engine/types';
import { annualRevenue } from '../../src/engine/valuation';
import { whole } from './games';
import { soakSeeds } from './players';

const YEARS = [0, 10, 50, 100, 150, 200];
const pack = (() => { const raw = structuredClone(rawFittizioIt) as unknown as { params: { publicLife: { reach: string } } }; raw.params.publicLife.reach = 'world'; return loadDataPack(raw); })();
const starsOf = (w: World) => Object.values(w.persons).filter(({ deathDay }) => deathDay === null).map(({ repPublic }) => popularityStars(repPublic));

/** What all the popularity there is adds to what is sold in a year, in parts of it: by company, weighed by its sales. */
function addsToSales(w: World): number {
  const all = w.companyIds.map((id) => w.companies[id]!).filter((c) => c.revenueM > 0);
  return all.reduce((sum, c) => sum + publicSalesM(w, c) * yearOfGrowth(w, c) * annualRevenue(c), 0) / all.reduce((sum, c) => sum + annualRevenue(c), 0);
}

it.each(soakSeeds(4))('the best known are few, and there are some, for two hundred years; and all together they move the sales of the world by next to nothing (seed %i)', (seed) => whole(() => {
  const w = createWorld(pack, { seed, scale: 1 });
  let at = 0;
  for (const year of YEARS) {
    for (; at < year; at++) advanceDays(w, 365);
    const all = starsOf(w), least = (n: number) => all.filter((one) => one >= n).length;
    console.log(`seed ${seed}, year ${year}: ${[5, 4, 3, 2, 1].map((n) => `${least(n)} with ${n}`).join(', ')}; added to what is sold in a year ${(100 * addsToSales(w)).toFixed(2)}%`);
    // A world as it is made has many at the top who are better known than their companies: a few years, and it is over.
    expect(Math.abs(addsToSales(w)), `year ${year}`).toBeLessThanOrEqual(year < 50 ? 0.005 : 0.002);
    expect(checkInvariants(w), `year ${year}`).toEqual([]);
    expect(least(5), `year ${year}`).toBeLessThanOrEqual(10);
    expect(least(4), `year ${year}`).toBeLessThanOrEqual(80);
    expect(least(4), `year ${year}`).toBeGreaterThan(2);
    expect(least(1), `year ${year}`).toBeLessThan(1_500);
  }
})(), 1_800_000);
