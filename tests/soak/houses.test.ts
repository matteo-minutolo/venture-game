/**
 * Three hundred years of the great families of the world: there are never more than there is room for, a line goes on, fortunes go from one to another, and they weigh little. A third of the world that is played,
 * with as many of them for its size; the world is looked at whole every ten years.
 */
import { expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { addPlayer, advanceDay, advanceDays, checkInvariants, createWorld, loadDataPack, serialize } from '../../src/engine';
import { addMonths, ymd } from '../../src/engine/calendar';
import { membersOf, playedHouse } from '../../src/engine/houses';
import { isHouseKinId } from '../../src/engine/kinIds';
import { isOfHouses } from '../../src/engine/lifeCatalogue';
import { HOUSE_NEWS } from '../../src/engine/types';
import type { Id, World } from '../../src/engine/types';
import { whole } from './games';
import { soakSeeds } from './players';

const SCALE = 0.3, YEARS = 300, YEARS_READ = 100;

const housesOf = (w: World): Id[] => Object.keys(w.houses).map(Number);
/** What part of the save is there for them: how much shorter it is without who has come into the world for them, alive or remembered, and without the families themselves. */
function weightOf(w: World): number {
  const less = <T>(record: Record<Id, T>) => Object.fromEntries(Object.entries(record).filter(([key]) => !isHouseKinId(Number(key)))) as Record<Id, T>;
  const all = serialize(w).length;
  return 1 - serialize({ ...w, persons: less(w.persons), past: less(w.past), families: less(w.families), cash: less(w.cash), holdingCash: less(w.holdingCash), roles: less(w.roles), careers: less(w.careers), holdings: less(w.holdings), houses: {} }).length / all;
}

it.each(soakSeeds(2))('they go on, and come and go, for three hundred years (seed %i)', (seed) => whole(() => {
  const w = createWorld(loadDataPack(rawFittizioIt), { seed, scale: SCALE });
  const { perScale, rise } = w.pack.params.houses, room = Math.round(perScale * SCALE);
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
  }
  // Now and then somebody cannot leave the scene, for they have a part in something.
  expect(crowded).toBeLessThanOrEqual(20);
  expect(heaviest).toBeLessThan(0.008);
  expect(alone / seen).toBeLessThan(0.25);
  // Some last, and others do not: in a world of this size there are but six at a time.
  expect(ever.size).toBeGreaterThan(first.size + 1);
  expect([...first].filter((id) => w.houses[id] !== undefined).length).toBeLessThan(first.size);
})(), 1_800_000);

/** What a player reads of them: nobody could follow more. Lines about their own family, or one that is tied to it, come always. */
it.each(soakSeeds(2))('they are told of six lines a year at most, and a card about them comes once a year at most, for a hundred years (seed %i)', (seed) => whole(() => {
  const w = createWorld(loadDataPack(rawFittizioIt), { seed, scale: SCALE });
  addPlayer(w, { firstName: 'Anna', lastName: 'Bruni', sex: 'f', age: 25, start: 'large' });
  const houses = new Set<string>(HOUSE_NEWS), cards = w.pack.lifeEvents.filter(isOfHouses).map(({ id }) => id);
  const byYear = new Map<number, number>(), came: number[] = [];
  let [ours, seen] = [0, 0];
  for (let day = 0; day < YEARS_READ * 365; day++) {
    const last = Math.max(0, ...cards.map((id) => w.player?.lifeLast[id] ?? 0));
    advanceDay(w);
    if (cards.some((id) => w.player?.lifeLast[id] === w.day) && last !== w.day) came.push(w.day);
    const mine = playedHouse(w);
    for (let i = w.news.length - 1; i >= 0 && w.news[i]!.day === w.day; i--) {
      const { kind, concernsPlayer, data } = w.news[i]!;
      if (!houses.has(kind)) continue;
      expect(data.house, kind).not.toBe('');
      if (concernsPlayer || data.houseId === mine || data.withId === mine) { ours++; continue; }
      seen++;
      byYear.set(ymd(w.day).y, (byYear.get(ymd(w.day).y) ?? 0) + 1);
    }
  }
  const most = Math.max(0, ...byYear.values());
  console.log(`seed ${seed}: ${seen} lines about others in ${YEARS_READ} years, ${most} in the fullest; ${ours} about theirs; ${came.length} cards`);
  expect(most).toBeLessThanOrEqual(6);
  // And there is something to read, even in a world of this size, with a third of the families.
  expect(seen).toBeGreaterThan(YEARS_READ / 4);
  came.slice(1).forEach((day, i) => expect(day).toBeGreaterThanOrEqual(addMonths(came[i]!, 12)));
})(), 1_800_000);
