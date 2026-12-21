import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { dayFromIso } from '../../src/engine/calendar';
import { loadDataPack } from '../../src/engine/datapack';
import { seedRng } from '../../src/engine/rng';
import type { Company, World } from '../../src/engine/types';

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

/** Inserts a minimal valid company, with no shares issued, and returns it. */
export function mkCompany(w: World, overrides: Partial<Company> = {}): Company {
  const id = overrides.id ?? w.nextId++;
  const company: Company = {
    id,
    name: `Company ${id}`,
    sectorId: w.pack.sectors[0]!.id,
    country: 'IT',
    currency: 'EUR',
    stage: 'seed',
    foundedDay: w.day,
    employees: 0,
    revenueM: 0,
    costsM: 0,
    debt: 0,
    quality: 0.5,
    marketShare: 0,
    ceoId: 0,
    shares: {},
    sharesOutstanding: 0,
    listed: false,
    price: null,
    distressMonths: 0,
    seekingSaleUntil: null,
    history: [],
    ...overrides,
  };
  w.companies[id] = company;
  return company;
}
