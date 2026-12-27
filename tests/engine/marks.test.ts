import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { loadDataPack } from '../../src/engine/datapack';
import { serialize } from '../../src/engine/save';
import { advanceDays } from '../../src/engine/tick';
import { HOLDING_SECTOR } from '../../src/engine/types';
import { marksView } from '../../src/engine/views';
import { createWorld } from '../../src/engine/worldgen';

/** A small world after a few years, in which companies were born and others ended. */
const w = createWorld(loadDataPack(rawFittizioIt), { seed: 7, scale: 0.05 });
const first = marksView(w, 0);
advanceDays(w, 3 * 365);

describe('what draws the marks of the companies', () => {
  it('tells every company once, the ended ones too, and later only the new ones', () => {
    const now = marksView(w, 0);
    const ids = now.companies.map(([id]) => id);
    expect(Object.keys(w.tombstones).length).toBeGreaterThan(0);
    expect(ids).toEqual([...w.companyIds, ...w.holdingIds, ...Object.keys(w.tombstones).map(Number)].sort((a, b) => a - b));
    // Those of holdings are numbered apart, above all that are still to come: they are told every time.
    const isAlways = (id: number) => w.companies[id]?.holding !== undefined;
    const last = first.companies.filter(([id]) => !isAlways(id)).at(-1)![0];
    const later = marksView(w, last);
    expect(later.companies.length).toBeGreaterThan(0);
    expect(later.companies).toEqual(now.companies.filter(([id]) => id > last || isAlways(id)));
    expect(marksView(w, ids.filter((id) => !isAlways(id)).at(-1)!).companies).toEqual(now.companies.filter(([id]) => isAlways(id)));
  });

  it('says nothing that a list does not already say: the seed, and of each its sector and its name', () => {
    const { seed, sectors, companies, ...rest } = marksView(w, 0);
    expect(rest).toEqual({});
    expect(seed).toBe(w.seed);
    // And the word that takes the place of a sector for who is in none.
    expect(sectors).toEqual([...w.pack.sectors.map((s) => s.id), HOLDING_SECTOR]);
    for (const [id, sector, name, ...more] of companies) {
      const company = w.companies[id] ?? w.tombstones[id]!;
      expect([sectors[sector], name, more]).toEqual([company.sectorId, company.name, []]);
    }
  });

  it('changes nothing by looking', () => {
    const before = serialize(w);
    marksView(w, 0);
    expect(serialize(w)).toBe(before);
  });
});
