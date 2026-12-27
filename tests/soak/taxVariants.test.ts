/**
 * Rules of the tax beside each other (R241), for whoever has to choose: how often an heir who does what the page advises has lost command of a company within five and ten years, by how much of it the founder had;
 * and what a family has after three deaths, against the same hands that never die. It judges one thing alone: that with none of them to die is good business.
 */
import { describe, expect, it } from 'vitest';
import { liveGenerations, livePassages } from './estates';
import type { Passage } from './estates';
import { game } from './games';
import { median, soakSeeds } from './players';

const LONG = 6_000_000;
const SEEDS = 30, FAMILIES = 12;
type Rules = Pick<Passage, 'rates' | 'parts' | 'rules'>;
const RELIEF = { part: 0.5, years: 5 };
const VARIANTS: Record<string, Rules> = {
  'as it is': {}, 'A, 20% at most': { rates: [0.1, 0.2, 0.2] }, 'B, half waits for who commands': { rules: { relief: RELIEF } }, 'C, ten parts': { rules: { long: { years: 10, over: 0.1 } } },
  'D, the tax is a cost': { rules: { addsToCost: 'tax' } }, 'B and D': { rules: { relief: RELIEF, addsToCost: 'tax' } }, 'no tax on gains of before': { rules: { addsToCost: 'worth' } },
};
const percent = (x: number): string => `${Math.round(100 * x)}%`;

describe('the same founder, by the rule there is', () => {
  for (const size of ['middle', 'large'] as const) for (const stake of [0.55, 0.7, 0.9]) {
    it(`${size}, with ${percent(stake)} of it`, () => {
      const lives = livePassages(`${size}, ${percent(stake)} of it, by rule`, soakSeeds(SEEDS), Object.fromEntries(Object.entries(VARIANTS).map(([name, rules]) => [name, { size, stake, cashPart: 0.04, will: 'all', heir: 'advised', years: 10, ...rules }])));
      if (lives.length === 0) return;
      for (const name of Object.keys(VARIANTS)) {
        const all = lives.map(({ after }) => after[name]!), lostBy = (year: number) => percent(all.filter(({ lostIn }) => lostIn !== null && lostIn <= year).length / all.length);
        console.log(`${size}, ${percent(stake)}, ${name}: lost within five years ${lostBy(5)}, within ten ${lostBy(10)}; decides in the end ${percent(all.filter(({ commands }) => commands).length / all.length)}, sold whole or ended ${percent(all.filter(({ goneIn }) => goneIn !== null).length / all.length)};`
          + ` sold in a hurry ${percent(all.filter(({ forced }) => forced > 0).length / all.length)} of the times; tax ${percent(median(all.map(({ tax, part }) => tax / Math.max(1, part))))}; family against the day before ${median(all.map(({ net, worth }) => net / worth)).toFixed(2)}`);
      }
    }, LONG);
  }
});

describe('three deaths against none', () => {
  it.each(Object.keys(VARIANTS))('%s: a family has less for having died', (name) => {
    const setup = { size: 'large', stake: 0.7, cashPart: 0.04, ...VARIANTS[name]! } as const;
    const lives = soakSeeds(FAMILIES).flatMap((seed) => game(`three deaths, ${name}, 66 years, seed ${seed}`, () => liveGenerations({ seed, ...setup, dies: true })) ?? []);
    const none = soakSeeds(FAMILIES).flatMap((seed) => game(`no death, 66 years, seed ${seed}`, () => liveGenerations({ seed, ...setup, rates: undefined, rules: undefined, dies: false })) ?? []);
    if (lives.length === 0 || none.length === 0) return;
    const kept = lives.map(({ net }, i) => net / Math.max(1, none[i]!.net));
    console.log(`three deaths, ${name}: has against who never dies, median ${median(kept).toFixed(2)} (${Math.min(...kept).toFixed(2)}-${Math.max(...kept).toFixed(2)}); still decides ${lives.filter(({ commands }) => commands).length} of ${lives.length}, against ${none.filter(({ commands }) => commands).length}`);
    expect(median(kept)).toBeLessThan(1);
  }, LONG);
});
