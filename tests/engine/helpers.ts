import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { dayFromIso } from '../../src/engine/calendar';
import { loadDataPack } from '../../src/engine/datapack';
import { seedRng } from '../../src/engine/rng';
import type { World } from '../../src/engine/types';

/** An empty but valid world. */
export function mkWorld(seed: number): World {
  const start = dayFromIso('2027-01-01');
  return {
    version: 1,
    seed,
    pack: loadDataPack(rawFittizioIt),
    day: start,
    startDay: start,
    rng: seedRng(seed),
    nextId: 10,
    cash: {},
    persons: {},
    families: {},
    roles: [],
    companies: {},
    tombstones: {},
    holdings: {},
    playerId: null,
  };
}
