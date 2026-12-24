import { expect, it } from 'vitest';
import { readRequest } from '../../scripts/prove/request';
import { isGood, marginOf, summaryOf, worstOf } from '../../scripts/prove/summary';
import type { Results } from '../../scripts/prove/summary';

const check = (value: number, matcher = 'toBeLessThanOrEqual', limit = 1.5) => ({
  what: 'expect(x)', matcher, value, limit, pass: matcher.startsWith('toBeLess') ? value <= limit : value >= limit,
});

it('tells how far from its limit a value is, on either side', () => {
  expect(marginOf(check(1.2))).toBeCloseTo(0.2);
  expect(marginOf(check(1.8))).toBeCloseTo(-0.2);
  expect(marginOf(check(3, 'toBeGreaterThan', 2))).toBeCloseTo(0.5);
  expect(worstOf([check(0.3), check(1.8), check(1.6), check(1)])).toEqual([{ check: check(1.8), times: 4, failed: 2 }]);
});

const request = readRequest(JSON.stringify({
  soak: { firstSeed: 1 }, variants: { prima: [], dopo: ['a.b=1'] }, screens: [{ plays: ['flipper'], seeds: [1, 2], years: 5 }],
}), 'prove/x');
const done = [['prima', 1, 1], ['prima', 2, 3], ['dopo', 1, 4], ['dopo', 2, 6]].map(([variant, seed, end]) => ({
  task: { kind: 'screen' as const, variant: variant as string, screen: 0, play: 'flipper', seed: seed as number },
  result: { times: [0, end], bankrupt: false }, seconds: 1,
}));
const results: Results = {
  request, missing: [], longest: [], asked: 1, screens: [{ names: ['flipper'], years: [2, 5] }],
  tests: [
    { file: 'a.test.ts', test: 'near', passed: true, error: null, checks: [check(1.4)] },
    { file: 'a.test.ts', test: 'far', passed: true, error: null, checks: [check(0.1)] },
  ],
  machines: [{ machine: 0, cpu: '', cores: 4, node: 'v22', seconds: 1, games: 1, done }],
};

it('puts the variants side by side and names what is near its limit', () => {
  const text = summaryOf(results);
  expect(text).toContain('| flipper | 5 | 2 (1 – 3) | 5 (4 – 6) |');
  expect(text).toContain('meno di 10% dal limite: 1');
  expect(text).toContain('| a.test.ts: near | expect(x) | 1.4 | ≤ 1.5 | 7% |');
  expect(isGood(results)).toBe(true);
});

it('is not good when a test fails, a game breaks or a machine is missing', () => {
  const failing = { ...results, tests: [{ ...results.tests[0]!, passed: false, checks: [check(1.8)] }] };
  expect(isGood(failing)).toBe(false);
  expect(summaryOf(failing)).toContain('1 prove NON passano');
  expect(isGood({ ...results, asked: 2 })).toBe(false);
  expect(summaryOf({ ...results, asked: 2 })).toContain('MANCANO');
  const broken = { ...results.machines[0]!, done: [{ task: done[0]!.task, error: 'Error: no parameter a.b', seconds: 1 }] };
  expect(isGood({ ...results, machines: [broken] })).toBe(false);
  expect(summaryOf({ ...results, machines: [broken] })).toContain('no parameter a.b');
});
