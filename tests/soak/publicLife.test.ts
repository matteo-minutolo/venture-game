/**
 * Who is known by everybody, in a world as it is played: few of the very best, and as many after a century as at the start; and it takes and gives nothing to the world as a whole. It is switched on here alone, until the last task of
 * its layer does it in the pack.
 */
import { expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { advanceDays, checkInvariants, createWorld, loadDataPack } from '../../src/engine';
import { popularityStars } from '../../src/engine/publicLife';
import type { World } from '../../src/engine/types';
import { whole } from './games';
import { soakSeeds } from './players';

const YEARS = [0, 10, 50, 100];
const pack = (() => { const raw = structuredClone(rawFittizioIt) as unknown as { params: { publicLife: { reach: string } } }; raw.params.publicLife.reach = 'world'; return loadDataPack(raw); })();
const starsOf = (w: World) => Object.values(w.persons).filter(({ deathDay }) => deathDay === null).map(({ repPublic }) => popularityStars(repPublic));

it.each(soakSeeds(2))('the best known are few, and there are some, for a hundred years (seed %i)', (seed) => whole(() => {
  const w = createWorld(pack, { seed, scale: 1 });
  let at = 0;
  for (const year of YEARS) {
    for (; at < year; at++) advanceDays(w, 365);
    const all = starsOf(w), least = (n: number) => all.filter((one) => one >= n).length;
    console.log(`seed ${seed}, year ${year}: ${[5, 4, 3, 2, 1].map((n) => `${least(n)} with ${n}`).join(', ')}`);
    expect(checkInvariants(w), `year ${year}`).toEqual([]);
    expect(least(5), `year ${year}`).toBeLessThanOrEqual(10);
    expect(least(4), `year ${year}`).toBeLessThanOrEqual(80);
    expect(least(4), `year ${year}`).toBeGreaterThan(2);
    expect(least(1), `year ${year}`).toBeLessThan(1_500);
  }
})(), 1_800_000);
