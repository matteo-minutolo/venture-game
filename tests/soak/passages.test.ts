/** What everybody sees coming, or what crowns a success, must not change a price from one day to the next. */
import { expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { advanceDay, createWorld, loadDataPack, trueValuation } from '../../src/engine';
import type { Stage } from '../../src/engine';
import { balance } from '../../src/engine/ledger';
import { whole } from './games';
import { soakSeeds } from './players';

it.each(soakSeeds(3))('no passage to another stage moves what a business is worth by more than a third in a day (seed %i)', (seed) => whole(() => {
  const w = createWorld(loadDataPack(rawFittizioIt), { seed });
  const before = new Map<number, { value: number; stage: Stage; listed: boolean }>();
  const moves: Record<string, number[]> = {};
  for (let day = 0; day < 10 * 365; day++) {
    advanceDay(w);
    for (const id of w.companyIds) {
      const c = w.companies[id]!;
      const value = trueValuation(w, c) - balance(w, id) + c.debt;
      const was = before.get(id);
      if (was !== undefined && was.stage !== c.stage && was.listed === c.listed && was.value > 0) {
        (moves[`${was.stage} to ${c.stage}`] ??= []).push(value / was.value);
      }
      before.set(id, { value, stage: c.stage, listed: c.listed });
    }
  }
  for (const [passage, all] of Object.entries(moves)) {
    console.log(`seed ${seed}, ${passage}: ${all.length} times, from ${Math.min(...all).toFixed(2)} to ${Math.max(...all).toFixed(2)}`);
    // Sales and profits of the month move too on that day.
    expect(Math.min(...all), passage).toBeGreaterThan(1 / 1.35);
    expect(Math.max(...all), passage).toBeLessThan(1.35);
  }
  expect(moves['growth to mature']!.length).toBeGreaterThan(5);
})(), 600_000);
