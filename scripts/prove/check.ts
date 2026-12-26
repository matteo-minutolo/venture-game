/**
 * The whole check of a commit, shared among machines: what each does, and doing it. The commit is
 * checked in a folder of its own, exactly as it is: these files need not be in it. In the branch
 * that is pushed, it is the parent of the commit that carries them.
 */
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { Check, Part } from './request';

/** A part of the check, or a share of one that is split. */
export interface Piece { part: Exclude<Part, 'bench'>; shard: number; of: number }

/**
 * How many machines the tests are split among: one more of either would save little, since the
 * slowest file of each goes to one machine whole, and with these a check fits beside a soak.
 */
const UNIT_MACHINES = 2, E2E_MACHINES = 2;

/** What each machine does. The quick parts go before a share of the unit tests, all together. */
export function piecesOf({ parts, path, name }: Check): Piece[][] {
  const share = (part: 'unit' | 'e2e', of: number) => (
    parts.includes(part) ? Array.from({ length: of }, (_, i): Piece[] => [{ part, shard: i + 1, of }]) : []
  );
  if (path !== undefined || name !== undefined) return [...share('unit', 1), ...share('e2e', 1)];
  const quick = (['lint', 'typecheck', 'build'] as const).filter((part) => parts.includes(part)).map((part): Piece => ({ part, shard: 1, of: 1 }));
  const [first, ...others] = share('unit', UNIT_MACHINES);
  return [[...quick, ...(first ?? [])], ...others, ...share('e2e', E2E_MACHINES)].filter((pieces) => pieces.length > 0);
}

export interface Failure {
  /** Path from the root of the repository, with the line if it is known. */
  where: string;
  test: string | null;
  message: string;
  /** What was on the page when a browser test failed. */
  page?: string;
}
export interface PieceReport {
  piece: Piece;
  seconds: number;
  /** Whether the command itself ended well: it may fail with no test to blame. */
  ok: boolean;
  passed: number;
  skipped: number;
  failures: Failure[];
  /** The end of what was printed, kept only when it went wrong. */
  printed: string;
  /** Times each test passed and failed, when it is repeated. */
  repeated?: Record<string, { passed: number; failed: number }>;
}
export interface CheckReport { machine: number; seconds: number; pieces: PieceReport[] }

interface Ended { ok: boolean; printed: string }
export const command = (cwd: string, name: string, args: readonly string[], env: Record<string, string> = {}): Promise<Ended> => new Promise((done) => {
  execFile(name, args, { cwd, env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0', ...env }, maxBuffer: 2 ** 30 }, (error, stdout, stderr) => {
    done({ ok: error === null, printed: `${stdout}\n${stderr}` });
  });
});

/**
 * The browser tests measure what fits in the window, and that depends on the fonts: those of the
 * machines where this game is written, where Inter stands for the font of the system.
 */
const FONTS = ['fonts-inter', 'fonts-dejavu-core', 'fonts-liberation', 'fonts-noto-color-emoji'];
const FONT_RULES = `<?xml version="1.0"?>
<!DOCTYPE fontconfig SYSTEM "urn:fontconfig:fonts.dtd">
<fontconfig>
${['system-ui', '-apple-system', 'Segoe UI', 'Helvetica Neue', 'sans-serif'].map((family) => (
    `  <match target="pattern"><test name="family"><string>${family}</string></test><edit name="family" mode="prepend" binding="strong"><string>Inter</string></edit></match>`
  )).join('\n')}
</fontconfig>
`;
async function installFonts(): Promise<Ended> {
  // Never on the computer of who tries these files by hand.
  if (process.env.GITHUB_ACTIONS !== 'true') return { ok: true, printed: '' };
  const folder = join(homedir(), '.config', 'fontconfig');
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, 'fonts.conf'), FONT_RULES);
  const install = () => command('.', 'sudo', ['apt-get', 'install', '-y', '--no-install-recommends', ...FONTS]);
  const first = await install();
  if (first.ok) return first;
  // The list of packages of the machine may be old.
  await command('.', 'sudo', ['apt-get', 'update']);
  return install();
}

/** A commit in a new folder, with what it needs installed. */
export async function folderOf(commit: string, name: string): Promise<string> {
  const folder = join(process.env.RUNNER_TEMP ?? tmpdir(), name);
  for (const [program, args, cwd] of [
    ['git', ['worktree', 'add', '--detach', folder, commit], '.'], ['npm', ['ci'], folder],
  ] as const) {
    const { ok, printed } = await command(cwd, program, args);
    if (!ok) throw new Error(`${program} ${args.join(' ')}\n${printed}`);
  }
  return folder;
}

/** Colours are for terminals, and paths are read from the root of the repository. */
// eslint-disable-next-line no-control-regex -- the codes of colours begin with one
const plain = (text: string, root: string) => text.replace(/\u001b\[[\d;]*m/g, '').replaceAll('file://', '').replaceAll(`${root}/`, '');
const cut = (text: string, most: number) => (text.length <= most ? text : `${text.slice(0, most)}\n…`);
const tail = (text: string, most: number) => (text.length <= most ? text : `…\n${text.slice(-most)}`);

interface VitestJson {
  testResults: { name: string; status: string; message: string; assertionResults: { fullName: string; title: string; duration?: number; status: string; failureMessages: string[] }[] }[];
}
/** What vitest writes: tests that passed and were skipped by name, and those that failed. */
export function readUnit(json: VitestJson, root: string): { passed: string[]; skipped: number; failures: Failure[] } {
  const passed: string[] = [];
  const failures: Failure[] = [];
  let skipped = 0;
  for (const { name, status, message, assertionResults } of json.testResults) {
    const file = plain(name, root);
    for (const { fullName, title, duration = 0, status: how, failureMessages } of assertionResults) {
      if (duration > 700) console.log(`SLOW\t${file}\t${Math.round(duration)}\t${title}`);
      if (how === 'passed') passed.push(`${file}: ${fullName}`);
      else if (how !== 'failed') skipped += 1;
      else {
        const text = plain(failureMessages.join('\n'), root);
        const line = text.split(`${file}:`)[1]?.match(/^\d+/)?.[0];
        failures.push({ where: line === undefined ? file : `${file}:${line}`, test: fullName, message: cut(text.split(/\n\s+at /)[0]!, 1500) });
      }
    }
    if (status === 'failed' && !assertionResults.some((t) => t.status === 'failed')) {
      failures.push({ where: file, test: null, message: cut(plain(message, root), 1500) });
    }
  }
  return { passed, skipped, failures };
}

/** Of the page that Playwright writes about a failure, what was to be seen: the rest is already known. */
const pageIn = (text: string) => (text.split(/^# Page snapshot$/m)[1] ?? text.split(/^# Error details$/m)[1] ?? text).split(/^# /m)[0]!
  .match(/```yaml\n([\s\S]*?)```/)?.[1]?.trim() ?? '(non descritta)';

interface Spec {
  title: string; file: string; line: number;
  tests: { status: string; results: { status: string; error?: { message?: string; location?: { file: string; line: number } }; attachments: { name: string; path?: string }[] }[] }[];
}
interface Suite { title: string; specs?: Spec[]; suites?: Suite[] }
/** What Playwright writes; paths there are from the folder of its tests. */
export function readBrowser(
  json: { suites: Suite[]; errors: { message?: string }[] }, root: string, read: (path: string) => string,
): { passed: string[]; skipped: number; failures: Failure[] } {
  const passed: string[] = [];
  const failures: Failure[] = json.errors.map(({ message }) => ({ where: 'e2e', test: null, message: cut(plain(message ?? '', root), 1500) }));
  let skipped = 0;
  const visit = ({ specs = [], suites = [] }: Suite, titles: string[]): void => {
    for (const { title, file, line, tests } of specs) {
      const test = [...titles, title].join(' > ');
      for (const { status, results } of tests) {
        if (status === 'skipped') skipped += 1;
        for (const { status: how, error, attachments } of results) {
          if (how === 'passed') passed.push(`e2e/${file}: ${test}`);
          if (how === 'passed' || how === 'skipped') continue;
          const at = error?.location;
          const page = attachments.find(({ name, path }) => name === 'error-context' && path !== undefined)?.path;
          failures.push({
            where: at === undefined ? `e2e/${file}:${line}` : `${plain(at.file, root)}:${at.line}`,
            test, message: cut(plain(error?.message ?? how, root), 1500),
            ...(page === undefined ? {} : { page: cut(pageIn(read(page)), 6000) }),
          });
        }
      }
    }
    for (const suite of suites) visit(suite, [...titles, suite.title]);
  };
  // The first level is that of files, already named.
  for (const suite of json.suites) visit(suite, []);
  return { passed, skipped, failures };
}

function countRepeated(runs: { passed: string[]; failures: Failure[] }[]): PieceReport['repeated'] {
  const counts: NonNullable<PieceReport['repeated']> = {};
  const count = (key: string, how: 'passed' | 'failed') => ((counts[key] ??= { passed: 0, failed: 0 })[how] += 1);
  for (const { passed, failures } of runs) {
    passed.forEach((key) => count(key, 'passed'));
    failures.forEach(({ where, test }) => count(`${where.replace(/:\d+$/, '')}: ${test ?? '(il file intero)'}`, 'failed'));
  }
  return counts;
}

/** The same test failing in the same way many times is told once. */
const distinct = (failures: Failure[]) => [...new Map(failures.map((f) => [`${f.where} ${f.test}`, f])).values()];

async function perform(piece: Piece, { path, name, repeat }: Check, folder: string, out: string): Promise<PieceReport> {
  const start = performance.now();
  const report = (ended: Ended[], runs: { passed: string[]; skipped: number; failures: Failure[] }[]): PieceReport => {
    const ok = ended.every((e) => e.ok);
    return {
      piece, ok, seconds: (performance.now() - start) / 1000,
      passed: runs.reduce((sum, r) => sum + r.passed.length, 0), skipped: runs.reduce((sum, r) => sum + r.skipped, 0),
      failures: distinct(runs.flatMap((r) => r.failures)),
      printed: ok ? '' : tail(plain(ended.find((e) => !e.ok)!.printed, folder), 6000),
      ...(repeat > 1 ? { repeated: countRepeated(runs) } : {}),
    };
  };
  if (piece.part !== 'unit' && piece.part !== 'e2e') return report([await command(folder, 'npm', ['run', piece.part])], []);

  const share = piece.of === 1 ? [] : [`--shard=${piece.shard}/${piece.of}`];
  if (piece.part === 'e2e') {
    // Only the part of the browser that shows no window, in the version the commit asks for.
    const ready = await Promise.all([command(folder, 'npx', ['playwright', 'install', '--only-shell', 'chromium']), installFonts()]);
    if (!ready.every(({ ok }) => ok)) return report(ready, []);
    const file = join(out, 'browser.json');
    const ended = await command(folder, 'npm', [
      'run', 'e2e', '--', ...(path === undefined ? [] : [path]), ...(name === undefined ? [] : ['-g', name]), ...share,
      ...(repeat > 1 ? [`--repeat-each=${repeat}`] : []), '--reporter=list,json',
    ], { PLAYWRIGHT_JSON_OUTPUT_NAME: file });
    if (!existsSync(file)) return report([{ ...ended, ok: false }], []);
    return report([ended], [readBrowser(JSON.parse(readFileSync(file, 'utf8')) as Parameters<typeof readBrowser>[0], folder, (p) => readFileSync(p, 'utf8'))]);
  }
  const once = async (i: number): Promise<{ ended: Ended; read: ReturnType<typeof readUnit> }> => {
    const file = join(out, `unit-${i}.json`);
    const ended = await command(folder, 'npm', [
      'test', '--', ...(path === undefined ? [] : [path]), ...(name === undefined ? [] : ['-t', name]), ...share,
      // Many at a time, each on one core, when a test is repeated: a busy machine is where an unsure one shows it.
      ...(repeat > 1 ? ['--maxWorkers=1'] : []), '--reporter=default', '--reporter=json', `--outputFile.json=${file}`,
    ]);
    if (!existsSync(file)) return { ended: { ...ended, ok: false }, read: { passed: [], skipped: 0, failures: [] } };
    return { ended, read: readUnit(JSON.parse(readFileSync(file, 'utf8')) as VitestJson, folder) };
  };
  const runs: Awaited<ReturnType<typeof once>>[] = [];
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(repeat, availableParallelism()) }, async () => {
    while (next < repeat) runs.push(await once(next++));
  }));
  return report(runs.map(({ ended }) => ended), runs.map(({ read }) => read));
}

/** Everything one machine has to do; leaves its report in prove-out. */
export async function checkOnMachine(check: Check, machine: number): Promise<void> {
  const start = performance.now();
  const out = resolve('prove-out');
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out);
  const folder = await folderOf('HEAD^', 'commit');
  const mine = piecesOf(check)[machine]!;
  const isTest = ({ part }: Piece) => part === 'unit' || part === 'e2e';
  const pieces = await Promise.all(mine.filter((p) => !isTest(p)).map((p) => perform(p, check, folder, out)));
  for (const piece of mine.filter(isTest)) pieces.push(await perform(piece, check, folder, out));
  const report: CheckReport = { machine, seconds: (performance.now() - start) / 1000, pieces };
  writeFileSync(join(out, `machine-${machine}.json`), JSON.stringify(report));
  for (const { piece, ok, seconds, passed } of pieces) {
    console.log(`${ok ? 'ok' : 'FAILED'} ${piece.part} ${piece.shard}/${piece.of}: ${passed} tests, ${seconds.toFixed(0)} s`);
  }
}
