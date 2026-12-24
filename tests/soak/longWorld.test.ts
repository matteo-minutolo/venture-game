/**
 * A full world left alone for a century and a half: what it costs to keep must have stopped
 * growing, and everything in it must still be in order. The economy itself is not judged
 * here: that waits for the rules that keep it within bounds. Minutes long, run by
 * `npm run test:soak`.
 */
import { expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import {
  addMonths, advanceDays, budgetOf, checkInvariants, createWorld, deserialize, loadDataPack, serialize, whoIs,
} from '../../src/engine';
import { whole } from './games';

const YEARS = 150;
/** A little above what was measured, to leave room for the luck of a world; the prototype ended at 28 MB. */
const LIMIT = { saveBytes: 36_000_000, peoplePerCompany: 14, bytesPerCompany: 20_000 };

it(`a full world stays light and whole for ${YEARS} years`, whole(() => {
  const w = createWorld(loadDataPack(rawFittizioIt), { seed: 702 });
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
    for (const n of w.news) if (n.personId !== null) expect(whoIs(w, n.personId)).not.toBeNull();
  }
}), 3_000_000);
