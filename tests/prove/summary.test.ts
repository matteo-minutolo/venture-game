import { expect, it } from 'vitest';
import { readRequest } from '../../scripts/prove/request';
import { lacksOf, isGood, marginOf, summaryOf, worstOf } from '../../scripts/prove/summary';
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

it('says of what is no number that it is none, and goes on with the rest', () => {
  // As it comes back from a file: there is no other way to write it there.
  const none = JSON.parse(JSON.stringify(check(NaN))) as ReturnType<typeof check>;
  const text = summaryOf({ ...results, tests: [{ file: 'a.test.ts', test: 'none', passed: false, error: null, checks: [none, check(0.1)], lacks: 0 }] });
  expect(text).toContain('expect(x) | nessun numero (il peggiore di 2, 1 fuori) | ≤ 1.5 | - |');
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
    { file: 'a.test.ts', test: 'near', passed: true, error: null, checks: [check(1.4)], lacks: 0 },
    { file: 'a.test.ts', test: 'far', passed: true, error: null, checks: [check(0.1)], lacks: 0 },
  ],
  machines: [{ machine: 0, cpu: '', cores: 4, node: 'v22', seconds: 1, games: 1, done, left: [] }], earlier: [], left: [], branch: 'prove/x',
};

it('puts the variants side by side and names what is near its limit', () => {
  const text = summaryOf(results);
  expect(text).toContain('| flipper | 5 | 2 (1 – 3) | 5 (4 – 6) |');
  expect(text).toContain('meno di 10% dal limite: 1');
  expect(text).toContain('| a.test.ts: near | expect(x) | 1.4 | ≤ 1.5 | 7% |');
  expect(isGood(results)).toBe(true);
});

it('is not good when a test fails, a game breaks or something was not played', () => {
  const failing = { ...results, tests: [{ ...results.tests[0]!, passed: false, checks: [check(1.8)] }] };
  expect(isGood(failing)).toBe(false);
  expect(summaryOf(failing)).toContain('1 prove NON passano');
  expect(summaryOf({ ...results, asked: 2 })).toContain('1 macchine si sono perse per strada');
  const broken = { ...results.machines[0]!, done: [{ task: done[0]!.task, error: 'Error: no parameter a.b', seconds: 1 }] };
  expect(isGood({ ...results, machines: [broken] })).toBe(false);
  expect(summaryOf({ ...results, machines: [broken] })).toContain('no parameter a.b');
});

it('says before anything else what was not played, how to play only that, and judges the rest', () => {
  const [near, far] = results.tests;
  const partial: Results = {
    ...results, tests: [near!, { ...far!, passed: false, error: 'not played yet: b.test.ts > y, seed 1', lacks: 3 }],
    left: [...Array.from({ length: 12 }, (_, i) => ({ key: `b.test.ts > y, seed ${i}`, file: 'b', seconds: 600 })), { task: done[0]!.task, seconds: 10 }],
  };
  expect(isGood(partial)).toBe(false);
  const text = summaryOf(partial);
  expect(text).toContain('RISULTATI PARZIALI: 13 partite o mondi non sono stati giocati (circa 2.0 ore');
  expect(text).toContain('npx tsx scripts/prove.ts x --riprendi');
  expect(text).toContain('- e altri 3');
  expect(text).toContain('passa quello che si è potuto giudicare (1 su 2, 1 non giudicate)');
  expect(text).toContain('**non giudicata** a.test.ts: far');
  // A number over its limit is a no, whatever is still to come.
  expect(summaryOf({ ...partial, tests: [{ ...partial.tests[1]!, checks: [check(1.8)] }] })).toContain('1 prove NON passano');
});

it('puts what was done before together with what is done now', () => {
  const [machine] = results.machines;
  const later: Results = { ...results, request: { ...request, resume: [77] }, earlier: done.slice(0, 2), machines: [{ ...machine!, done: done.slice(2) }] };
  expect(isGood(later)).toBe(true);
  expect(summaryOf(later)).toContain('| flipper | 5 | 2 (1 – 3) | 5 (4 – 6) |');
  expect(summaryOf(later)).toContain('Riprende da: 77.');
});

it('knows which tests wait for a game, also when it is asked for before all those of a file', () => {
  const missing = [{ key: '1', file: 'a.test.ts', test: 'group > near', isLeft: true }, { key: '2', file: 'b.test.ts', isLeft: true }];
  expect(lacksOf(missing, 'a.test.ts', 'group near')).toBe(1);
  expect(lacksOf(missing, 'a.test.ts', 'far')).toBe(0);
  expect(['near', 'far'].map((test) => lacksOf(missing, 'b.test.ts', test))).toEqual([1, 1]);
});
