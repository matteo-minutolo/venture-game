/**
 * What everybody sees coming, or what crowns a success, must not change a price from one day to the next. The
 * accounts of the month come out on that same day, and a mature company that hardly earns anything may be worth
 * half as much again for one good month, with or without a passage: so the business is weighed twice on that day, as
 * it is and as if its stage had not changed. What the whole company goes for, with its cash, is watched too.
 */
import { expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { advanceDay, createWorld, loadDataPack, trueValuation } from '../../src/engine';
import type { Stage } from '../../src/engine';
import { balance } from '../../src/engine/ledger';
import { whole } from './games';
import { soakSeeds } from './players';

it.each(soakSeeds(3))('no passage to another stage moves what a business is worth by more than a third in a day (seed %i)', (seed) => whole(() => {
  const w = createWorld(loadDataPack(rawFittizioIt), { seed });
  const before = new Map<number, { price: number; stage: Stage; listed: boolean }>();
  const moves: Record<string, { alone: number; whole: number }[]> = {};
  for (let day = 0; day < 10 * 365; day++) {
    advanceDay(w);
    for (const id of w.companyIds) {
      const c = w.companies[id]!;
      const price = trueValuation(w, c);
      const was = before.get(id);
      const ofMoney = balance(w, id) - c.debt;
      if (was !== undefined && was.stage !== c.stage && was.listed === c.listed && was.price > 0) {
        const still = trueValuation(w, { ...c, stage: was.stage }) - ofMoney;
        if (still > 0) (moves[`${was.stage} to ${c.stage}`] ??= []).push({ alone: (price - ofMoney) / still, whole: price / was.price });
      }
      before.set(id, { price, stage: c.stage, listed: c.listed });
    }
  }
  for (const [passage, all] of Object.entries(moves)) {
    for (const what of ['alone', 'whole'] as const) {
      const [least, most] = [Math.min(...all.map((move) => move[what])), Math.max(...all.map((move) => move[what]))];
      console.log(`seed ${seed}, ${passage}, ${what}: ${all.length} times, from ${least.toFixed(2)} to ${most.toFixed(2)}`);
      expect(least, `${passage}, ${what}`).toBeGreaterThan(1 / 1.35);
      expect(most, `${passage}, ${what}`).toBeLessThan(1.35);
    }
  }
  expect(moves['growth to mature']!.length).toBeGreaterThan(5);
})(), 600_000);
