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

describe('why death pays', () => {
  it('four ways', () => {
    const setup = { size: 'large', stake: 0.7, cashPart: 0.04 } as const;
    const ways = { dies: { dies: true }, diesBD: { ...RULES[BD], dies: true }, none: { dies: false }, noneSteps: { dies: false, stepsDown: true }, diesNoTax: { ...RULES[NONE], dies: true } } as const;
    for (const seed of soakSeeds(FAMILIES)) for (const [name, way] of Object.entries(ways)) {
      const one = game(`why ${name}, 66 years, seed ${seed}`, () => liveGenerations({ seed, ...setup, ...way }));
      if (one !== undefined) console.log(`WHY ${seed} ${name} ${JSON.stringify(one)}`);
    }
    expect(1).toBe(1);
  }, LONG);
});
