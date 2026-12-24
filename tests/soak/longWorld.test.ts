/**
 * A full world left alone for two centuries: what it costs to keep must have stopped
 * growing, everything in it must still be in order, and its economy must stay within bounds
 * once the rules of longRun.ts are all in. Minutes long, run by `npm run test:soak`.
 */
import { expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import {
  addMonths, advanceDays, budgetOf, checkInvariants, createWorld, deserialize, loadDataPack, marketValue, serialize, whoIs,
} from '../../src/engine';
import type { Id } from '../../src/engine';
import { annualRevenue } from '../../src/engine/valuation';
import { whole } from './games';

const YEARS = 200;
/** A little above what was measured, to leave room for the luck of a world. */
const LIMIT = { saveBytes: 30_000_000, peoplePerCompany: 14, bytesPerCompany: 18_000 };
/** From when the economy is judged: ten years after the rules are all in. */
const JUDGED_FROM = 70;

it(`a full world stays light and whole for ${YEARS} years`, whole(() => {
  const w = createWorld(loadDataPack(rawFittizioIt), { seed: 702 });
  const tops: Id[][] = [];
  for (let year = 1; year <= YEARS; year++) {
    advanceDays(w, addMonths(w.day, 12) - w.day);
    if (year % 10 !== 0) continue;
    expect(checkInvariants(w), `year ${year}`).toEqual([]);
    const text = serialize(w);
    expect(serialize(deserialize(text)) === text, `year ${year}`).toBe(true);
    const budget = budgetOf(w);
    console.log(`year ${year}: ${(text.length / 1e6).toFixed(1)} MB, ${w.companyIds.length} companies, ${Object.keys(w.persons).length} people, ${Object.keys(w.past).length} remembered`);
    expect(text.length).toBeLessThan(LIMIT.saveBytes);
    expect(budget.peoplePerCompany).toBeLessThan(LIMIT.peoplePerCompany);
    expect(budget.bytesPerCompany).toBeLessThan(LIMIT.bytesPerCompany);
    const companies = w.companyIds.map((id) => w.companies[id]!);
    const largest = [...companies].sort((a, b) => marketValue(w, b) - marketValue(w, a) || a.id - b.id).slice(0, 50).map((c) => c.id);
    tops.push(largest);
    if (year >= JUDGED_FROM) {
      const sold = Object.values(budget.bySector);
      const markets = Object.values(w.markets).reduce((sum, { size }) => sum + size, 0);
      const part = companies.reduce((sum, c) => sum + annualRevenue(c), 0) / markets;
      console.log(`year ${year}: sold ${part.toFixed(3)}, by sector ${Math.min(...sold).toFixed(3)} to ${Math.max(...sold).toFixed(3)}`);
      expect(part).toBeGreaterThan(0.1);
      expect(part).toBeLessThan(0.45);
      // Every sector has a living market: one whose giant has just fallen may be down to its small ones for a while.
      expect(Math.min(...sold)).toBeGreaterThan(0.005);
      expect(Math.min(...w.pack.sectors.map(({ id }) => companies.filter((c) => c.sectorId === id).length))).toBeGreaterThanOrEqual(10);
      expect(Math.max(...sold)).toBeLessThan(0.8);
      expect(budget.headroom).toBeLessThan(1 / 8);
    }
    if (year >= 150) {
      // Nobody is first for ever.
      const before = tops[tops.length - 6]!;
      expect(largest.filter((id) => before.includes(id)).length).toBeLessThanOrEqual(30);
      expect(largest.slice(0, 10).some((id) => w.companies[id]!.foundedDay > w.startDay)).toBe(true);
    }
    for (const n of w.news) if (n.personId !== null) expect(whoIs(w, n.personId)).not.toBeNull();
  }
}), 3_000_000);
