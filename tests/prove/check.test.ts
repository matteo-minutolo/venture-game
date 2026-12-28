import { describe, expect, it } from 'vitest';
import { benchSummaryOf, readBench } from '../../scripts/prove/bench';
import { piecesOf, readBrowser, readUnit } from '../../scripts/prove/check';
import type { PieceReport } from '../../scripts/prove/check';
import { checkSummaryOf, isSound } from '../../scripts/prove/checkSummary';
import { readRequest } from '../../scripts/prove/request';

const reference = 'a'.repeat(40);
const check = (what: object) => readRequest(JSON.stringify({ check: what }), 'prove/x').check!;

it('shares a check among four machines, and gives one to a single test', () => {
  const machines = piecesOf(check({ reference }));
  expect(machines).toHaveLength(4);
  expect(machines[0]!.map(({ part }) => part)).toEqual(['lint', 'typecheck', 'build', 'unit']);
  expect(piecesOf(check({ parts: ['lint'] }))).toHaveLength(1);
  expect(piecesOf(check({ parts: ['bench'], reference }))).toEqual([]);
  expect(piecesOf(check({ parts: ['e2e'], path: 'e2e/seat.spec.ts:40', repeat: 20 }))).toEqual([[{ part: 'e2e', shard: 1, of: 1 }]]);
});

it('refuses a check that makes no sense', () => {
  expect(() => check({})).toThrow('needs a reference');
  expect(() => check({ parts: ['unit'], repeat: 20 })).toThrow('which test');
  expect(() => check({ parts: ['unit', 'lint'], name: 'x' })).toThrow('a filter is for');
  expect(() => check({ parts: ['unit'], path: '--config=x' })).toThrow();
  expect(() => readRequest(JSON.stringify({ check: { parts: ['lint'] }, soak: { firstSeed: 1 } }), 'prove/x')).toThrow('goes alone');
});

it('finds file, line and message of a unit test that failed', () => {
  const read = readUnit({
    testResults: [
      { name: '/r/tests/a.test.ts', status: 'failed', message: '', assertionResults: [
        { fullName: 'good', status: 'passed', failureMessages: [] }, { fullName: 'later', status: 'skipped', failureMessages: [] },
        { fullName: 'bad', status: 'failed', failureMessages: ['AssertionError: expected 1 to be 2\n    at help (/r/src/b.ts:3:1)\n    at /r/tests/a.test.ts:12:5'] },
      ] },
      { name: '/r/tests/c.test.ts', status: 'failed', message: 'Cannot find module', assertionResults: [] },
    ],
  }, '/r');
  expect(read).toEqual({
    passed: ['tests/a.test.ts: good'], skipped: 1,
    failures: [
      { where: 'tests/a.test.ts:12', test: 'bad', message: 'AssertionError: expected 1 to be 2' },
      { where: 'tests/c.test.ts', test: null, message: 'Cannot find module' },
    ],
  });
});

it('finds those of a browser test too, with what was on the page', () => {
  const tests = (status: string, error?: object) => [{
    status: status === 'passed' ? 'expected' : 'unexpected',
    results: [{ status, ...(error ? { error } : {}), attachments: error ? [{ name: 'error-context', path: '/r/page.md' }] : [] }],
  }];
  const read = readBrowser({
    errors: [],
    suites: [{ title: 'a.spec.ts', specs: [{ title: 'good', file: 'a.spec.ts', line: 1, tests: tests('passed') }], suites: [{
      title: 'group', specs: [{ title: 'bad', file: 'a.spec.ts', line: 5, tests: tests('failed', { message: 'no button', location: { file: '/r/e2e/a.spec.ts', line: 9 } }) }],
    }] }],
  }, '/r', () => '# Test info\n\n# Page snapshot\n\n```yaml\n- heading "Home"\n```\n\n# Test source\n');
  expect(read.passed).toEqual(['e2e/a.spec.ts: good']);
  expect(read.failures).toEqual([{ where: 'e2e/a.spec.ts:9', test: 'group > bad', message: 'no button', page: '- heading "Home"' }]);
});

const piece = (more: Partial<PieceReport> = {}): PieceReport => ({
  piece: { part: 'unit', shard: 1, of: 1 }, seconds: 1, ok: true, passed: 3, skipped: 0, failures: [], printed: '', ...more,
});
const results = (pieces: PieceReport[], asked = 1, repeat = 1) => ({
  check: check({ parts: ['unit'], name: 'x', repeat }), asked, reports: [{ machine: 0, seconds: 1, pieces }],
});

it('is sound only when everything ran and passed', () => {
  expect(isSound(results([piece()]))).toBe(true);
  expect(isSound(results([piece()], 2))).toBe(false);
  expect(isSound(results([piece({ passed: 0 })]))).toBe(false);
  // An error outside of any test.
  const broken = results([piece({ ok: false, printed: 'Unhandled error' })]);
  expect(isSound(broken)).toBe(false);
  expect(checkSummaryOf(broken)).toContain('Unhandled error');
});

it('tells a flaky test from a broken one', () => {
  const text = checkSummaryOf(results([piece({ repeated: { a: { passed: 17, failed: 3 }, b: { passed: 0, failed: 20 }, c: { passed: 20, failed: 0 } } })], 1, 20));
  expect(text).toContain('INSTABILE: a volte passa (17 su 20) — a');
  expect(text).toContain('ROTTA: non passa mai (0 su 20) — b');
  expect(text).toContain('passa sempre (20 su 20) — c');
});

describe('speed', () => {
  const bench = (year: number, notes: string[] = []) => ({ ok: true, notes, times: readBench([
    'Full scale: 1 companies', '  created in 2.00 s (processor 2.00 s)', '  year 1: 9.00 s (processor 9.00 s)',
    '', 'Scale 25: 9 companies', '  created in 20.00 s (processor 20.00 s)', `  first year: ${year}.00 s (processor ${year}.00 s)`,
  ].join('\n')) });
  const speed = (before: ReturnType<typeof bench>, after: ReturnType<typeof bench>) => ({ cpu: 'cpu', reference: before, commit: after });
  const decade = (seed: number, seconds: number, companies: number) => ({ seed, elapsed: seconds, processor: seconds, companies });
  /** Two worlds, twice each: so many seconds for each of them, and companies, before and after. */
  const decades = (before: [number, number][], after: [number, number][]) => {
    const twice = (all: [number, number][]) => [...all, ...all].map(([seconds, companies], i) => decade(1 + (i % all.length), seconds, companies));
    return { cpu: 'cpu', reference: twice(before), commit: twice(after) };
  };
  const even = decades([[10, 2_000], [10, 1_000]], [[10, 2_000], [10, 1_000]]);
  const judge = (over: Partial<Parameters<typeof benchSummaryOf>[0]> = {}) => benchSummaryOf({ reference, speeds: [speed(bench(2), bench(2))], decades: [even], asked: { speeds: 1, decades: 1 }, ...over });

  it('is judged by the ratio, not by seconds', () => {
    const slowMachine = ['average year 6.00 s, target under 3 s'];
    expect(judge({ speeds: [speed(bench(6, slowMachine), bench(6, slowMachine))] }).ok).toBe(true);
    const slower = judge({ speeds: [speed(bench(2), bench(3)), speed(bench(4), bench(6))], asked: { speeds: 2, decades: 1 } });
    expect(slower.ok).toBe(false);
    expect(slower.text).toContain('PIÙ LENTO in un anno del mondo grande');
    expect(slower.text).toContain('| 1.50x |');
    expect(slower.text).toContain('1.50x, 1.50x');
    expect(judge({ speeds: [speed(bench(2), bench(2, ['the world is in order (checkInvariants)']))] }).ok).toBe(false);
  });

  it('in ten years is that of all the worlds together, and says of each how much more it has in it', () => {
    // The first is half as long again, with half as many companies again; the second is shorter by as much.
    const lucky = judge({ decades: [decades([[10, 20_000], [10, 20_000]], [[15, 30_000], [5, 10_000]])] });
    expect(lucky.ok).toBe(true);
    expect(lucky.text).toContain('| dieci anni, semi 1, 2 | 20.00 | 20.00 | 1.00x | 1.00x | 1.00x |');
    expect(lucky.text).toContain('| 1 | 1.50x | 1.50x | 2000 | 3000 |');
    expect(lucky.text).toContain('| 2 | 0.50x | 0.50x | 2000 | 1000 |');
    // Beyond the limit on the sum, it is slower whatever there is in them.
    const slow = judge({ decades: [decades([[10, 20_000], [10, 20_000]], [[14, 30_000], [10, 20_000]])] });
    expect([slow.ok, slow.text.includes('PIÙ LENTO in dieci anni')]).toEqual([false, true]);
    // The one world of scripts/bench.ts is no more among what is judged.
    expect(judge({ speeds: [speed(readBenchOf(10), readBenchOf(30))] }).ok).toBe(true);
  });
  const readBenchOf = (year: number) => ({ ...bench(2), times: { ...bench(2).times, 'dieci anni': { elapsed: year, processor: year } } });

  it('says which machine has not come back: the other is enough, none is no measure', () => {
    expect(judge({ asked: { speeds: 2, decades: 1 } })).toMatchObject({ ok: true, text: expect.stringContaining('Manca 1 macchina su 3') as string });
    expect(judge({ asked: { speeds: 1, decades: 2 } })).toMatchObject({ ok: true, text: expect.stringContaining('Manca 1 macchina su 3') as string });
    expect(judge({ speeds: [] })).toMatchObject({ ok: false, text: expect.stringContaining('NON misurata') as string });
    expect(judge({ decades: [] })).toMatchObject({ ok: false, text: expect.stringContaining('NON misurata') as string });
  });
});
