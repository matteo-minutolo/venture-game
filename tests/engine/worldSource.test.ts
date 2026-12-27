import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { loadDataPack } from '../../src/engine/datapack';
import { overlayIdentities } from '../../src/engine/overlay';
import { serialize } from '../../src/engine/save';
import { createWorld } from '../../src/engine/worldgen';
import { identitiesOf } from '../../src/engine/worldSource';
import type { RealWorld, WorldSource } from '../../src/engine/worldSource';
import { company, person } from '../pack/invented';

const real = (change: Partial<RealWorld> = {}): RealWorld => ({
  id: 'prova', title: 'Prova', scope: 'IT', createdOn: '2026-12-24', sources: [],
  companies: Array.from({ length: 20 }, (_, n) => company(n)), people: [person(0, 'zorb-0')], ...change,
});
/** With no groups on the first day: nobody with the name of somebody real has one, so there the name does decide something. */
const pack = () => {
  const loaded = loadDataPack(rawFittizioIt);
  loaded.params.holding.groups.chance = 0;
  return loaded;
};
const world = (source?: WorldSource) => createWorld(pack(), { seed: 3, scale: 0.05, source });

describe('the source of a new world', () => {
  it('is the game itself unless it is told otherwise', () => {
    const plain = world();
    expect(plain.identities).toBeUndefined();
    expect(serialize(world({ kind: 'invented' }))).toBe(serialize(plain));
  });

  it('may be a real world, which for now only says who its companies and people are', () => {
    const byHand = world();
    overlayIdentities(byHand, identitiesOf(real()));
    const made = world({ kind: 'pack', pack: real() });
    expect(serialize(made)).toBe(serialize(byHand));
    expect(Object.keys(made.identities!.companies).length).toBeGreaterThan(5);
    // No value of the file is in the world yet.
    const richer = real();
    for (const c of richer.companies) Object.assign(c, { revenueUsd: 7e9, profitUsd: 1e9, employees: 9999, foundedYear: 1850 });
    expect(serialize(world({ kind: 'pack', pack: richer }))).toBe(serialize(made));
  });

  it('names companies from the largest, and those of unknown size in the order of the file', () => {
    const caps = [null, 1, 9, null, 5];
    const companies = caps.map((marketCapUsd, n) => company(n, { marketCapUsd, revenueUsd: n }));
    const people = [
      person(1, 'zorb-1', { rank: null, wealthUsd: 8 }), person(2, 'zorb-2', { rank: null, wealthUsd: 9 }),
      person(3, 'zorb-3', { rank: 7 }), person(4, 'zorb-3', { firstName: ' ' }),
    ];
    const pack = real({ companies, people });
    const { companies: named, people: known } = identitiesOf(pack);
    expect(named.map((c) => c.id)).toEqual(['zorb-2', 'zorb-4', 'zorb-1', 'zorb-0', 'zorb-3']);
    expect(known.map((p) => p.id)).toEqual(['quix-3', 'quix-2', 'quix-1']);
    // The pack stays as it was read.
    expect(pack.companies.map((c) => c.id)).toEqual(['zorb-0', 'zorb-1', 'zorb-2', 'zorb-3', 'zorb-4']);
  });
});
