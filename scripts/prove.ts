/**
 * Runs the long tests on GitHub's machines, all at the same time, and brings the results here.
 *
 *   npx tsx scripts/prove.ts <name> --file my-request.json [--commit HEAD] [--out folder] [--note "…"]
 *   npx tsx scripts/prove.ts <name> --again       only waits for the last run of that name and reads it
 *
 * What the file says is in scripts/prove/request.ts. The commit is pushed, with the file, to the
 * branch prove/<name>; the folder being worked in is not touched. A new run of the same name stops
 * the one before. Ends with 0 only if everything passed.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { gunzipSync } from 'node:zlib';
import { readRequest } from './prove/request';

const { values, positionals: [name] } = parseArgs({
  allowPositionals: true,
  options: {
    file: { type: 'string', default: 'prove.json' },
    commit: { type: 'string', default: 'HEAD' },
    out: { type: 'string' },
    /** Added at the end of the message of the commit that is pushed. */
    note: { type: 'string', default: '' },
    again: { type: 'boolean', default: false },
  },
});
if (name === undefined || !/^[\w.-]+$/.test(name)) throw new Error('a name for the branch is needed: letters, digits, - and _');
const branch = `prove/${name}`;
const git = (args: string[], options: { input?: string; env?: Record<string, string> } = {}) => (
  execFileSync('git', args, { encoding: 'utf8', input: options.input, env: { ...process.env, ...options.env }, stdio: ['pipe', 'pipe', 'inherit'] }).trim()
);
const gh = (args: string[]) => execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 2 ** 30 });

/** The commit asked for plus prove.json, made without a working folder. */
function push(): string {
  const request = readFileSync(values.file, 'utf8');
  const { finale } = readRequest(request, branch);
  if (finale && git(['ls-remote', 'origin', `refs/heads/${branch}`]) !== '') {
    throw new Error(`${branch} is already there: those seeds have had their final run`);
  }
  const base = git(['rev-parse', `${values.commit}^{commit}`]);
  if (git(['ls-tree', base, '.github/workflows/prove.yml']) === '') throw new Error(`${values.commit} does not have the workflow for these runs yet`);
  const folder = mkdtempSync(join(tmpdir(), 'prove-'));
  try {
    const env = { GIT_INDEX_FILE: join(folder, 'index') };
    git(['read-tree', base], { env });
    const blob = git(['hash-object', '-w', '--stdin'], { input: request });
    git(['update-index', '--add', '--cacheinfo', `100644,${blob},prove.json`], { env });
    const tree = git(['write-tree'], { env });
    const message = `Prova in parallelo "${name}" di ${base.slice(0, 7)}${values.note === '' ? '' : `\n\n${values.note}`}`;
    const commit = git(['commit-tree', tree, '-p', base], { input: message });
    // A final run never takes the place of another, not even one started in this moment elsewhere.
    git(['push', '--quiet', ...(finale ? [] : ['--force']), 'origin', `${commit}:refs/heads/${branch}`]);
    return commit;
  } finally {
    rmSync(folder, { recursive: true });
  }
}

interface Job { databaseId: number; name: string; startedAt: string; completedAt: string; conclusion: string }
interface Run { status: string; conclusion: string; createdAt: string; updatedAt: string; url: string; jobs: Job[] }

async function find(commit: string): Promise<number> {
  for (let i = 0; i < 30; i++) {
    const runs = JSON.parse(gh(['run', 'list', '--branch', branch, '--limit', '20', '--json', 'databaseId,headSha'])) as { databaseId: number; headSha: string }[];
    const mine = runs.find(({ headSha }) => headSha === commit);
    if (mine !== undefined) return mine.databaseId;
    await sleep(5000);
  }
  throw new Error(`no run has started for ${branch}`);
}

async function wait(id: number): Promise<Run> {
  let failures = 0;
  for (;;) {
    try {
      const run = JSON.parse(gh(['run', 'view', String(id), '--json', 'status,conclusion,createdAt,updatedAt,url,jobs'])) as Run;
      if (run.status === 'completed') return run;
      failures = 0;
    } catch (error) {
      // The network may fail now and then in a long wait.
      if (++failures === 5) throw error;
    }
    await sleep(20_000);
  }
}

/** The files that collect.ts printed in its log. */
function unpack(log: string): Record<string, string> {
  if (!/@@end\s*$/m.test(log)) throw new Error('the log of the last job has no results');
  const files: Record<string, string> = {};
  let file = '';
  for (const [, mark, rest] of log.matchAll(/@@(file|part) (\S+)/g)) {
    if (mark === 'file') files[file = rest!] = '';
    else files[file] += rest!;
  }
  return Object.fromEntries(Object.entries(files).map(([key, text]) => [key, gunzipSync(Buffer.from(text, 'base64')).toString()]));
}

const commit = values.again ? git(['ls-remote', 'origin', `refs/heads/${branch}`]).split('\t')[0]! : push();
if (commit === '') throw new Error(`${branch} is not there`);
const id = await find(commit);
console.log(`run ${id} of ${branch}, commit ${commit.slice(0, 7)}: waiting`);
const run = await wait(id);
console.log(run.url);
const last = run.jobs.find((job) => job.name === 'collect');
if (last === undefined || last.conclusion === 'skipped' || last.conclusion === 'cancelled') {
  console.log(`${run.conclusion}: no results; look at gh run view ${id} --log-failed`);
  process.exit(1);
}
const files = unpack(gh(['run', 'view', '--job', String(last.databaseId), '--log']));
const out = values.out ?? join('.superpowers', 'prove', name);
mkdirSync(out, { recursive: true });
const time = (iso: string) => Date.parse(iso) / 1000;
const plan = run.jobs.find((job) => job.name === 'plan')!;
const machines = run.jobs.filter((job) => job.name.startsWith('play'));
const minutes = (seconds: number) => `${(seconds / 60).toFixed(1)} min`;
const times = [
  `Tempo in tutto: ${minutes(time(last.completedAt) - time(run.createdAt))}, con ${run.jobs.length} lavori.`,
  `Attesa del primo lavoro ${minutes(time(plan.startedAt) - time(run.createdAt))}; dell'ultima macchina, dopo il primo lavoro, ${minutes(Math.max(...machines.map((m) => time(m.startedAt))) - time(plan.completedAt))}.`,
].join('\n');
files['summary.md'] = `${files['summary.md']!}\n${times}\n${run.url}\n`;
for (const [file, text] of Object.entries(files)) writeFileSync(join(out, file), text);
console.log(files['summary.md']);
console.log(`Saved in ${out}`);
process.exitCode = run.conclusion === 'success' ? 0 : 1;
