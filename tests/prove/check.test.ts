import { expect, it } from 'vitest';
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

it('judges speed by the ratio, not by seconds', () => {
  const bench = (year: number, notes: string[] = []) => ({ ok: true, notes, times: readBench([
    'Full scale: 1 companies', '  created in 2.00 s (processor 2.00 s)', `  year 1: ${year}.00 s (processor ${year}.00 s)`, `  year 2: ${year}.00 s (processor ${year}.00 s)`,
    '', 'Scale 25: 9 companies', '  created in 20.00 s (processor 20.00 s)', '  first year: 50.00 s (processor 50.00 s)',
  ].join('\n')) });
  expect(bench(3).times['dieci anni']).toEqual({ elapsed: 6, processor: 6 });
  const slowMachine = ['average year 6.00 s, target under 3 s'];
  const speed = (before: ReturnType<typeof bench>, after: ReturnType<typeof bench>) => ({ cpu: 'cpu', reference: before, commit: after });
  expect(benchSummaryOf(reference, [speed(bench(6, slowMachine), bench(6, slowMachine))]).ok).toBe(true);
  const slower = benchSummaryOf(reference, [speed(bench(2), bench(3)), speed(bench(4), bench(6))]);
  expect(slower.ok).toBe(false);
  expect(slower.text).toContain('PIÙ LENTO in dieci anni');
  expect(slower.text).toContain('| 1.50x |');
  expect(slower.text).toContain('1.50x, 1.50x');
  expect(benchSummaryOf(reference, [speed(bench(2), bench(2, ['the world is in order (checkInvariants)']))]).ok).toBe(false);
  // One machine that has not come back is said, and the other is enough; none is no measure.
  expect(benchSummaryOf(reference, [speed(bench(2), bench(2))], 2)).toMatchObject({ ok: true, text: expect.stringContaining('Manca 1 macchina su 2') as string });
  expect(benchSummaryOf(reference, [], 2).ok).toBe(false);
});
