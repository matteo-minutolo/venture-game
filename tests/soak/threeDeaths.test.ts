/**
 * Three deaths in one family, thirty years apart, against the same hands that never die and have left the company to a manager (R250), in thirty worlds of full size: to die is never good business. What a company comes
 * to in two thirds of a century is mostly the luck of the world, so one family says nothing: what is judged is the middle of them, and it is told how wide it is.
 */
import { describe, expect, it } from 'vitest';
import { liveGenerations, unlessBornBroken } from './estates';
import type { Passage } from './estates';
import { game } from './games';
import { median, soakSeeds } from './players';

const LONG = 6_000_000;
const FAMILIES = 30;
const RULES: Record<string, Pick<Passage, 'rates' | 'rules'>> = { 'as it is': {}, 'B and D': { rules: { relief: { part: 0.5, years: 5 }, addsToCost: 'tax' } } };
const percent = (x: number): string => `${Math.round(100 * x)}%`;

describe('three deaths against none', () => {
  it.each(Object.keys(RULES))('%s: a family has less for having died', (name) => {
    const setup = { size: 'large', stake: 0.7, cashPart: 0.04 } as const;
    const pairs = soakSeeds(FAMILIES).flatMap((seed) => {
      const some = game(`three deaths, ${name}, 66 years, seed ${seed}`, () => unlessBornBroken(seed, () => liveGenerations({ seed, ...setup, ...RULES[name]!, dies: true }))), none = game(`no death, 66 years, seed ${seed}`, () => unlessBornBroken(seed, () => liveGenerations({ seed, ...setup, dies: false })));
      return some == null || none == null ? [] : [{ some, none }];
    });
    if (pairs.length === 0) return;
    const kept = pairs.map(({ some, none }) => Math.max(0, some.net) / Math.max(1, none.net)), sorted = [...kept].sort((a, b) => a - b);
    // Between those two the middle of many more worlds would be nine times out of ten: by the binomial, whatever the shape.
    const off = Math.floor((sorted.length - 1.645 * Math.sqrt(sorted.length)) / 2), [low, high] = [sorted[Math.max(0, off - 1)]!, sorted[Math.min(sorted.length - 1, sorted.length - off)]!];
    console.log(`three deaths, ${name}: has against who never dies, median ${median(kept).toFixed(2)}, which is between ${low.toFixed(2)} and ${high.toFixed(2)} nine times out of ten; half of the worlds between ${sorted[Math.floor(sorted.length / 4)]!.toFixed(2)} and ${sorted[Math.floor((3 * sorted.length) / 4)]!.toFixed(2)}; world by world ${kept.map((one) => one.toFixed(2)).join(' ')}; still decides ${pairs.filter(({ some }) => some.commands).length} of ${pairs.length}, against ${pairs.filter(({ none }) => none.commands).length};`
      + ` asked at each death, of what was received, median ${[0, 1, 2].map((i) => percent(median(pairs.map(({ some }) => some.asked[i] ?? 0)))).join(', ')}; bankrupt ${pairs.filter(({ some }) => some.bankrupt).length} against ${pairs.filter(({ none }) => none.bankrupt).length}`);
    expect(median(kept)).toBeLessThan(1);
  }, LONG);
});
