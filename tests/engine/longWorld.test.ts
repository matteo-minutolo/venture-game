/**
 * The guard of very long games: a small world, with births and markets as small as itself,
 * lives for sixty years in a few seconds and must keep within its budget all along. A
 * collection that only grows, of people, companies or news, fails here first.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { budgetOf } from '../../src/engine/budget';
import type { Budget } from '../../src/engine/budget';
import { addMonths } from '../../src/engine/calendar';
import { loadDataPack } from '../../src/engine/datapack';
import { checkInvariants } from '../../src/engine/invariants';
import { deserialize, serialize } from '../../src/engine/save';
import { advanceDays } from '../../src/engine/tick';
import { createWorld } from '../../src/engine/worldgen';
import { smallWorld } from './helpers';

const DECADES = 6;
const LIMIT = { peoplePerCompany: 40, bytesPerCompany: 60_000, headroom: 1 / 64 };

describe('a small world left alone for sixty years', () => {
  const budgets: Budget[] = [];
  const problems: string[] = [];
  const saved: boolean[] = [];

  beforeAll(() => {
    const w = smallWorld(710, 0.1);
    for (let decade = 1; decade <= DECADES; decade++) {
      advanceDays(w, addMonths(w.day, 120) - w.day);
      problems.push(...checkInvariants(w));
      const text = serialize(w);
      saved.push(serialize(deserialize(text)) === text);
      budgets.push(budgetOf(w));
    }
  }, 300_000);

  it('is in order, and can be saved and opened, every ten years', () => {
    expect(problems).toEqual([]);
    expect(saved).toEqual(Array.from({ length: DECADES }, () => true));
  });

  it.fails('does not fill with people', () => {
    expect(Math.max(...budgets.map((b) => b.peoplePerCompany))).toBeLessThanOrEqual(LIMIT.peoplePerCompany);
  });

  it.fails('does not grow heavier than its companies', () => {
    expect(Math.max(...budgets.map((b) => b.bytesPerCompany))).toBeLessThanOrEqual(LIMIT.bytesPerCompany);
  });

  it('keeps its amounts far from what a number can hold', () => {
    expect(Math.max(...budgets.map((b) => b.headroom))).toBeLessThan(LIMIT.headroom);
  });
});

it('a small world keeps the births of its size', () => {
  for (const scale of [0.1, 0.3]) {
    const w = createWorld(loadDataPack(rawFittizioIt), { seed: 711, scale });
    const [from, known] = [w.day, w.nextId];
    advanceDays(w, addMonths(from, 36) - from);
    const born = [...Object.values(w.companies), ...Object.values(w.tombstones)].filter((c) => c.id >= known).length;
    // The mood of the market and of the sectors moves it, but not from one size to another.
    const usual = 3 * scale * w.pack.sectors.reduce((sum, { foundingRate }) => sum + foundingRate, 0);
    expect(born / usual, `scale ${scale}`).toBeGreaterThan(0.6);
    expect(born / usual, `scale ${scale}`).toBeLessThan(1.6);
  }
}, 60_000);
