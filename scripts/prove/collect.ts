/**
 * Last job of a run: gathers what the machines left in prove-out, lets the soak suite judge its
 * games, and prints the summary. The files of the results are printed too, packed, because the
 * log is what scripts/prove.ts can read back (see files.ts).
 */
import { appendFileSync, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { deserialize } from 'node:v8';
import { gameFile } from '../../tests/soak/games';
import type { Check, Missing } from '../../tests/soak/games';
import type { CheckReport } from './check';
import { checkSummaryOf, isSound } from './checkSummary';
import type { CheckResults } from './checkSummary';
import { printFiles } from './files';
import { readRequest } from './request';
import { listScreens, run } from './run';
import { EARLIER, NOW, readPlan, reportsIn } from './share';
import { isGood, summaryOf } from './summary';
import type { Results, TestResult } from './summary';

const asked = Number(process.argv[2]);
const out = resolve('prove-out');
const request = readRequest(readFileSync('prove.json', 'utf8'), process.env.GITHUB_REF_NAME!);
const files = existsSync(out) ? readdirSync(out) : [];
const machines = reportsIn(out, NOW);

if (request.check !== undefined) {
  const results: CheckResults = { check: request.check, reports: machines as unknown as CheckReport[], asked };
  const text = checkSummaryOf(results);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
  console.log(text);
  printFiles({ 'summary.md': text, 'results.json': JSON.stringify(results, null, 1) });
  process.exit(isSound(results) ? 0 : 1);
}

/** Seconds of games that did not come back that are still played here; beyond that they are left, and it is said. */
const PLAYED_HERE = 300;
const plan = readPlan();
const earlier = reportsIn(out, EARLIER).flatMap(({ done }) => done);
const undone = plan.shares.flat().filter((item) => (
  'key' in item ? !existsSync(join(out, gameFile(item.key))) : ![...machines.flatMap(({ done }) => done), ...earlier].some(({ task }) => JSON.stringify(task) === JSON.stringify(item.task))
));
const isShort = undone.filter((item) => 'key' in item).reduce((sum, { seconds }) => sum + seconds, 0) <= PLAYED_HERE;
const left = undone.filter((item) => !isShort || 'task' in item);

/** What the suite printed, as the plain command prints it. */
let printed = '';
let tests: TestResult[] = [];
const missing: Missing[] = [];
if (request.soak !== undefined) {
  const json = join(out, 'vitest.json');
  printed = await run('npx', [
    'vitest', 'run', ...(request.soak.files ?? ['']).map((file) => `tests/soak/${file}${file === '' ? '' : '.test.ts'}`),
    '--mode', 'soak', '--reporter=verbose', '--reporter=json', `--outputFile.json=${json}`,
  ], { SOAK_GAMES: out, SOAK_GAMES_STEP: 'collect', SOAK_GAMES_MISSING: isShort ? 'play' : 'leave', SOAK_FIRST_SEED: String(request.soak.firstSeed), NO_COLOR: '1' })
    .catch((error: { stdout?: string; stderr?: string }) => `${error.stdout ?? ''}\n${error.stderr ?? ''}`);
  const file = join(out, 'missing.txt');
  if (existsSync(file)) missing.push(...readFileSync(file, 'utf8').trim().split('\n').map((line) => JSON.parse(line) as Missing));
  const checks = new Map<string, Check[]>();
  for (const name of readdirSync(out).filter((n) => n.endsWith('.checks'))) {
    for (const line of readFileSync(join(out, name), 'utf8').trim().split('\n')) {
      const { file, test, checks: made } = JSON.parse(line) as { file: string; test: string; checks: Check[] };
      // One name for a test in a group, however it is written.
      checks.set(`${file} ${test.replaceAll(' > ', ' ')}`, made);
    }
  }
  const { testResults } = JSON.parse(readFileSync(json, 'utf8')) as {
    testResults: { name: string; status: string; message: string; assertionResults: { fullName: string; status: string; failureMessages: string[] }[] }[];
  };
  const lacking = missing.filter(({ isLeft }) => isLeft);
  tests = testResults.flatMap(({ name, status, message, assertionResults }) => {
    const file = basename(name);
    const own = assertionResults.map((t) => ({
      file, test: t.fullName, passed: t.status === 'passed', error: t.failureMessages[0] ?? null, checks: checks.get(`${file} ${t.fullName}`) ?? [],
      lacks: lacking.filter((one) => one.file === file && (one.test ?? '').replaceAll(' > ', ' ') === t.fullName).length,
    }));
    // A file that breaks outside of its tests, as when a world cannot be made.
    return status !== 'passed' && own.every(({ passed }) => passed)
      ? [...own, { file, test: '(il file intero)', passed: false, error: message, checks: [], lacks: lacking.filter((one) => one.file === file).length }] : own;
  }).sort((a, b) => a.file.localeCompare(b.file));
}

/** Games are kept as tests/soak/games.ts writes them. */
const longest = files.filter((name) => name.endsWith('.game'))
  .map((name) => deserialize(readFileSync(join(out, name))) as { key: string; seconds: number })
  .map(({ key, seconds }): [string, number] => [key, seconds])
  .sort((a, b) => b[1] - a[1]);
const results: Results = {
  request, tests, machines, earlier, asked, longest, left, branch: process.env.GITHUB_REF_NAME!,
  missing: missing.filter(({ isLeft }) => !isLeft).map(({ key }) => key),
  screens: await listScreens(request),
};
const summary = summaryOf(results);
const kept = { 'summary.md': summary, 'soak.txt': printed, 'results.json': JSON.stringify(results, null, 1) };
for (const [name, text] of Object.entries(kept)) writeFileSync(join(out, name), text);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
console.log(summary);
printFiles(kept);
if (!isGood(results)) process.exitCode = 1;
