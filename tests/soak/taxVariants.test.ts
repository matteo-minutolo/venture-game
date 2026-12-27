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
const SEEDS = 30, FAMILIES = 30;
type Rules = Pick<Passage, 'rates' | 'parts' | 'rules'>;
const RELIEF = { part: 0.5, years: 5 };
const RULES = {
  'as it is': {}, 'A, 20% at most': { rates: [0.1, 0.2, 0.2] }, 'B, half waits for who commands': { rules: { relief: RELIEF } }, 'B and D': { rules: { relief: RELIEF, addsToCost: 'tax' } }, 'no tax': { rates: [0, 0, 0] },
} satisfies Record<string, Rules>;
type RuleName = keyof typeof RULES;
const [IT_IS, A, B, BD, NONE] = Object.keys(RULES) as [RuleName, RuleName, RuleName, RuleName, RuleName];
/** Of each founder, which rules: C and D by themselves were left out, for want of machines. */
const ASKED = [
  { size: 'large', stake: 0.7, rules: [IT_IS, A, B, BD, NONE] }, { size: 'large', stake: 0.55, rules: [IT_IS, A, BD] }, { size: 'large', stake: 0.9, rules: [IT_IS, A, BD] },
  { size: 'middle', stake: 0.55, rules: [IT_IS, A, BD] }, { size: 'middle', stake: 0.7, rules: [IT_IS, A, BD] }, { size: 'middle', stake: 0.9, rules: [IT_IS, A, BD] },
] as const;
const percent = (x: number): string => `${Math.round(100 * x)}%`;

/** The same worlds for every rule: each line says also in how many of them it kept a command that the rule there is now loses, and lost one that this keeps. */
describe('the same founder, by the rule there is', () => {
  it.each(ASKED)('$size, with $stake of it', ({ size, stake, rules }) => {
    const lives = livePassages(`${size}, ${percent(stake)} of it, by rule`, soakSeeds(SEEDS), Object.fromEntries(rules.map((name) => [name, { size, stake, cashPart: 0.04, will: 'all', heir: 'advised', years: 10, ...RULES[name] } satisfies Omit<Passage, 'seed'>])));
    if (lives.length === 0) return;
    const at = (one: (typeof lives)[number], name: string, year: number) => one.after[name]!.at[year];
    const holds = (one: (typeof lives)[number], name: string, year: number): boolean => at(one, name, year)?.commands === true;
    const share = (is: (one: (typeof lives)[number]) => boolean): string => percent(lives.filter(is).length / lives.length);
    for (const name of rules) {
      const all = lives.map(({ after }) => after[name]!);
      const by = (year: number): string => `after ${year} years: decides ${share((one) => holds(one, name, year))}, no more than half but nobody has more votes ${share((one) => at(one, name, year)?.commands === false && at(one, name, year)!.first)}, `
        + `others come first ${share((one) => at(one, name, year)?.first === false)}, sold whole or ended ${share((one) => at(one, name, year) === undefined)}; `
        + `against ${IT_IS}, kept ${lives.filter((one) => holds(one, name, year) && !holds(one, IT_IS, year)).length} and lost ${lives.filter((one) => !holds(one, name, year) && holds(one, IT_IS, year)).length} of ${lives.length}`;
      console.log(`${size}, ${percent(stake)}, ${name}: ${by(5)}; ${by(10)}`);
      const asked = all.map(({ asked: tax, part }) => tax / Math.max(1, part));
      console.log(`${size}, ${percent(stake)}, ${name}: asked in tax, of what was received, median ${percent(median(asked))} (${percent(Math.min(...asked))}-${percent(Math.max(...asked))}); shares sold for it, of the company, median ${percent(median(all.map(({ forced, sold }) => forced + sold)))}, in a hurry ${percent(all.filter(({ forced }) => forced > 0).length / all.length)} of the times; family against the day before ${median(all.map(({ net, worth }) => net / worth)).toFixed(2)}`);
    }
  }, LONG);
});

describe('three deaths against none', () => {
  it.each([IT_IS, BD])('%s: a family has less for having died', (name) => {
    const setup = { size: 'large', stake: 0.7, cashPart: 0.04 } as const;
    const pairs = soakSeeds(FAMILIES).flatMap((seed) => {
      const some = game(`three deaths, ${name}, 66 years, seed ${seed}`, () => liveGenerations({ seed, ...setup, ...RULES[name], dies: true })), none = game(`no death, 66 years, seed ${seed}`, () => liveGenerations({ seed, ...setup, dies: false }));
      return some === undefined || none === undefined ? [] : [{ some, none }];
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
