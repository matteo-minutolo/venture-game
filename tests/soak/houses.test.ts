/**
 * Three hundred years of the great families of the world: there are never more than there is room for, a line goes on, fortunes go from one to another, and they weigh little. A third of the world that is played,
 * with as many of them for its size; the world is looked at whole every ten years.
 */
import { expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { advanceDays, checkInvariants, createWorld, loadDataPack, serialize } from '../../src/engine';
import { membersOf } from '../../src/engine/houses';
import { isHouseKinId } from '../../src/engine/kinIds';
import type { Id, World } from '../../src/engine/types';
import { whole } from './games';
import { soakSeeds } from './players';

const SCALE = 0.3, YEARS = 300;

const housesOf = (w: World): Id[] => Object.keys(w.houses).map(Number);
/** What part of the save is there for them: how much shorter it is without who has come into the world for them, alive or remembered, and without the families themselves. */
function weightOf(w: World): number {
  const less = <T>(record: Record<Id, T>) => Object.fromEntries(Object.entries(record).filter(([key]) => !isHouseKinId(Number(key)))) as Record<Id, T>;
  const all = serialize(w).length;
  return 1 - serialize({ ...w, persons: less(w.persons), past: less(w.past), families: less(w.families), cash: less(w.cash), roles: less(w.roles), careers: less(w.careers), holdings: less(w.holdings), houses: {} }).length / all;
}

it.each(soakSeeds(2))('they go on, and come and go, for three hundred years (seed %i)', (seed) => whole(() => {
  const w = createWorld(loadDataPack(rawFittizioIt), { seed, scale: SCALE });
  const { perScale, members: most, rise } = w.pack.params.houses, room = Math.round(perScale * SCALE);
  const first = new Set(housesOf(w)), ever = new Set(first);
  expect(first.size).toBeGreaterThan(rise.stars - 1);
  let [alone, seen, heaviest, crowded] = [0, 0, 0, 0];
  for (let year = 10; year <= YEARS; year += 10) {
    advanceDays(w, 10 * 365);
    expect(checkInvariants(w), `year ${year}`).toEqual([]);
    const now = housesOf(w), weight = weightOf(w);
    now.forEach((id) => ever.add(id));
    expect(now.length, `year ${year}`).toBeLessThanOrEqual(room);
    [seen, heaviest] = [seen + now.length, Math.max(heaviest, weight)];
    alone += now.filter((id) => w.families[id]!.memberIds.length === 1).length;
    crowded = Math.max(crowded, ...now.map((id) => membersOf(w, id).length));
    console.log(`seed ${seed}, year ${year}: ${now.length} families, ${now.filter((id) => first.has(id)).length} of the first, ${ever.size} so far; people ${now.map((id) => membersOf(w, id).length).join(' ')}; ${(100 * weight).toFixed(2)}% of the save`);
    if (year === 100) expect(now.filter((id) => first.has(id)).length).toBeLessThan(first.size);
  }
  // Now and then somebody cannot leave the scene, for they have a part in something.
  expect(crowded).toBeLessThanOrEqual(2 * most);
  expect(heaviest).toBeLessThan(0.008);
  expect(alone / seen).toBeLessThan(0.25);
  // Some last, and others do not: in a world of this size there are but six at a time.
  expect(ever.size).toBeGreaterThan(first.size + 1);
  expect([...first].filter((id) => w.houses[id] !== undefined).length).toBeLessThan(first.size);
})(), 1_800_000);
