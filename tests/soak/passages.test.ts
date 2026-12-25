/**
 * What everybody sees coming, or what crowns a success, must not change a price from one day to the next. The
 * accounts of the month come out on that same day, and a mature company that hardly earns anything may be worth
 * half as much again for one good month, with or without a passage: so the business is weighed twice on that day, as
 * it is and as if its stage had not changed. What the whole company goes for, with its cash, is limited too. What the
 * business alone was worth the day before is only printed: thin profits take it out of a third with or without a passage.
 */
import { expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { advanceDay, createWorld, loadDataPack, trueValuation } from '../../src/engine';
import type { Stage } from '../../src/engine';
import { balance } from '../../src/engine/ledger';
import { whole } from './games';
import { soakSeeds } from './players';

/** How many times more or less each may be worth; null for what is only printed. */
const MOST = { alone: 1.05, whole: 1.35, business: null };

it.each(soakSeeds(3))('to pass to another stage moves by itself hardly anything of what a business is worth, and on that day no whole company by more than a third (seed %i)', (seed) => whole(() => {
  const w = createWorld(loadDataPack(rawFittizioIt), { seed });
  const before = new Map<number, { price: number; business: number; stage: Stage; listed: boolean }>();
  const moves: Record<string, Record<keyof typeof MOST, number>[]> = {};
  for (let day = 0; day < 10 * 365; day++) {
    advanceDay(w);
    for (const id of w.companyIds) {
      const c = w.companies[id]!;
      const price = trueValuation(w, c);
      const was = before.get(id);
      const ofMoney = balance(w, id) - c.debt;
      if (was !== undefined && was.stage !== c.stage && was.listed === c.listed && was.price > 0) {
        const still = trueValuation(w, { ...c, stage: was.stage }) - ofMoney;
        if (still > 0) (moves[`${was.stage} to ${c.stage}`] ??= []).push({
          alone: (price - ofMoney) / still, whole: price / was.price, business: was.business > 0 ? (price - ofMoney) / was.business : 1,
        });
      }
      before.set(id, { price, business: price - ofMoney, stage: c.stage, listed: c.listed });
    }
  }
  for (const [passage, all] of Object.entries(moves)) {
    for (const what of ['alone', 'whole', 'business'] as const) {
      const [least, most] = [Math.min(...all.map((move) => move[what])), Math.max(...all.map((move) => move[what]))];
      console.log(`seed ${seed}, ${passage}, ${what}: ${all.length} times, from ${least.toFixed(2)} to ${most.toFixed(2)}`);
      const limit = MOST[what];
      if (limit === null) continue;
      expect(least, `${passage}, ${what}`).toBeGreaterThan(1 / limit);
      expect(most, `${passage}, ${what}`).toBeLessThan(limit);
    }
  }
  expect(moves['growth to mature']!.length).toBeGreaterThan(5);
})(), 600_000);
