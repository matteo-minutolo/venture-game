import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { dayFromIso } from '../../src/engine/calendar';
import { loadDataPack } from '../../src/engine/datapack';
import { stepMotionsDay } from '../../src/engine/governance';
import { seedRng } from '../../src/engine/rng';
import type { Company, Id, Motion, Person, World } from '../../src/engine/types';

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
    motions: {},
    macro: { sentiment: 0, growth: 0, rate: 0.03 },
  };
}

/** Inserts a minimal valid company, with no shares issued, and returns it. */
export function mkCompany(w: World, overrides: Partial<Company> = {}): Company {
  const id = overrides.id ?? w.nextId;
  w.nextId = Math.max(w.nextId, id + 1);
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
    badYears: 0,
    seekingSaleUntil: null,
    history: [],
    ...overrides,
  };
  w.companies[id] = company;
  return company;
}

/** Inserts a minimal valid person and returns it. */
export function mkPerson(w: World, overrides: Partial<Person> = {}): Person {
  const id = overrides.id ?? w.nextId;
  w.nextId = Math.max(w.nextId, id + 1);
  const person: Person = {
    id,
    firstName: 'Name',
    lastName: `Surname ${id}`,
    sex: 'f',
    birthDay: dayFromIso('1985-01-01'),
    deathDay: null,
    familyId: 0,
    country: 'IT',
    currency: 'EUR',
    skill: 0.5,
    repIndustry: 0.5,
    repPublic: 0.5,
    isPlayer: false,
    ...overrides,
  };
  w.persons[id] = person;
  return person;
}

/** Lets `n` days pass for the open motions only; returns those resolved along the way. */
export function runDays(
  w: World,
  n: number,
  aiVote: (m: Motion, holderId: Id) => 'yes' | 'no' | null = () => null,
): Motion[] {
  const resolved: Motion[] = [];
  for (let i = 0; i < n; i++) {
    w.day++;
    resolved.push(...stepMotionsDay(w, aiVote));
  }
  return resolved;
}
