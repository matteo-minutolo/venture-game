/**
 * Runs the long tests, or the whole check of a commit, on GitHub's machines, all at the same time,
 * and brings the results here. It can be started from any folder of this repository.
 *
 *   npx tsx scripts/prove.ts <name> --verifica [--commit HEAD]                 lint, typecheck, build, unit, e2e, bench
 *   npx tsx scripts/prove.ts <name> --verifica --parti lint,unit               only some of them
 *   npx tsx scripts/prove.ts <name> --verifica --solo e2e/seat.spec.ts:40 --ripeti 20      is it flaky, or broken?
 *   npx tsx scripts/prove.ts <name> --verifica --parti unit --nome "stays sound" --ripeti 20
 *   npx tsx scripts/prove.ts <name> --file my-request.json [--commit HEAD]     the long tests: see scripts/prove/request.ts
 *   npx tsx scripts/prove.ts <name> --again                                    only waits for the last run of that name and reads it
 *   npx tsx scripts/prove.ts <name> --riprendi [--minuti 50]                   plays only what the last run of that name has left undone
 *   npx tsx scripts/prove.ts <name> --riprendi --rifai 1407,1412 --su HEAD     the same, and those worlds again, with that commit: a mend has changed them, and them alone
 *
 * The commit is pushed to the branch prove/<name>; no folder is touched. A new run of the same name
 * stops the one before. Long tests wait here for other long tests to end, so that checks always find
 * machines free; checks start at once. For a check, the commit need not contain these files; for the long tests it
 * must. Ends with 0 only if everything passed.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { readFiles } from './prove/files';
import { inShort, persistently } from './prove/again';
import { overlapOf, readRequest } from './prove/request';

const { values, positionals: [name] } = parseArgs({
  allowPositionals: true,
  options: {
    file: { type: 'string', default: 'prove.json' },
    commit: { type: 'string', default: 'HEAD' },
    out: { type: 'string' },
    /** Added at the end of the message of the commit that is pushed. */
    note: { type: 'string', default: '' },
    again: { type: 'boolean', default: false },
    riprendi: { type: 'boolean', default: false },
    rifai: { type: 'string' },
    su: { type: 'string' },
    /** How long a machine may play, instead of what the request says, when going on from a run. */
    minuti: { type: 'string' },
    /** Starts long tests even while others are on: both will take longer, and so will every check. */
    subito: { type: 'boolean', default: false },
    verifica: { type: 'boolean', default: false },
    parti: { type: 'string' },
    solo: { type: 'string' },
    nome: { type: 'string' },
    ripeti: { type: 'string', default: '1' },
    /** What the speed is compared with; it must be on GitHub. */
    riferimento: { type: 'string', default: 'origin/main' },
  },
});
if (name === undefined || !/^[\w.-]+$/.test(name)) throw new Error('a name for the branch is needed: letters, digits, - and _');
const branch = `prove/${name}`;
const git = (args: string[], options: { input?: string; env?: Record<string, string>; cwd?: string } = {}) => (
  execFileSync('git', args, { encoding: 'utf8', cwd: options.cwd, input: options.input, env: { ...process.env, ...options.env }, stdio: 'pipe' }).trim()
);
/** GitHub may answer nothing, or 404 for what is there, for minutes: nothing is lost by asking again. */
const MINUTE = 60_000;
const remote = (args: string[]): Promise<string> => persistently(() => git(args), { most: 5 * MINUTE });
const gh = (args: string[], most = 15 * MINUTE): Promise<string> => persistently(() => execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 2 ** 30, stdio: 'pipe' }), { most });
/** How the message of the commit of long tests begins. */
const LONG = 'Prova in parallelo';
const shaOf = (commit: string, cwd?: string) => git(['rev-parse', `${commit}^{commit}`], { cwd });

/** The request for a check, from what was typed. */
function checkRequest(): string {
  const { solo, nome, parti, ripeti } = values;
  const guessed = solo === undefined ? undefined : [solo.startsWith('e2e') ? 'e2e' : 'unit'];
  const parts = parti?.split(',') ?? guessed;
  return JSON.stringify({
    check: {
      ...(parts === undefined ? {} : { parts }), ...(solo === undefined ? {} : { path: solo }), ...(nome === undefined ? {} : { name: nome }),
      repeat: Number(ripeti), ...(parts?.includes('bench') ?? true ? { reference: shaOf(values.riferimento) } : {}),
    },
  }, null, 2);
}

/** The request that a branch on GitHub was given, and the commit it is about. */
async function askedOn(which: string): Promise<{ commit: string; base: string; request: string }> {
  await remote(['fetch', '--quiet', 'origin', `refs/heads/${which}`]);
  const commit = shaOf('FETCH_HEAD');
  return { commit, base: shaOf(`${commit}^`), request: git(['show', `${commit}:prove.json`]) };
}

/** No worlds kept for a final run are played twice with the same tests, whatever the names of the runs; parts that have nothing in common may go apart. */
async function refuseTwice(request: string): Promise<void> {
  const mine = readRequest(request, branch);
  const others = (await remote(['ls-remote', 'origin', 'refs/heads/prove/finale-*'])).split('\n').filter((line) => line !== '').map((line) => line.split('\t')[1]!.replace('refs/heads/', ''));
  for (const other of others) {
    const both = other === branch ? 'the same name' : overlapOf(mine, readRequest((await askedOn(other)).request, other));
    if (both !== null) throw new Error(`${other} is already there (${both}): those seeds have had their final run`);
  }
}

/** What there is to push: a new request, or the last of that name, to be gone on with from what its runs have already done. */
async function whatToPush(): Promise<{ request: string; base: string; isNew: boolean }> {
  if (!values.riprendi) {
    const request = values.verifica ? checkRequest() : readFileSync(values.file, 'utf8');
    if (readRequest(request, branch).finale) await refuseTwice(request);
    return { request, base: shaOf(values.commit), isNew: true };
  }
  const { commit, base, request } = await askedOn(branch);
  const { resume, check } = readRequest(request, branch);
  if (check !== undefined) throw new Error('a check is not gone on with: start it again');
  const { status, conclusion } = JSON.parse(await gh(['run', 'view', String(await find(commit)), '--json', 'status,conclusion'])) as Record<string, string>;
  if (status !== 'completed') throw new Error(`the last run of ${branch} is still going: wait for it with --again`);
  if (conclusion === 'success' && values.rifai === undefined) throw new Error(`the last run of ${branch} has left nothing undone`);
  return {
    request: JSON.stringify({
      ...JSON.parse(request) as object, ...(values.minuti !== undefined && { minutes: Number(values.minuti) }), resume: [...resume, await find(commit)],
      ...(values.rifai !== undefined && { again: values.rifai.split(',').map(Number) }),
    }, null, 2),
    base: values.su === undefined ? base : shaOf(values.su), isNew: false,
  };
}

/**
 * The commit that is pushed, made without a working folder: the tree is that of the commit asked
 * for plus prove.json, or, for a check, that of the commit these files are in, so that they need
 * not be in the other, which is its parent and is checked as it is.
 */
async function push(): Promise<string> {
  const { request, base, isNew } = await whatToPush();
  const { finale } = readRequest(request, branch);
  const tools = values.verifica ? shaOf('HEAD', dirname(fileURLToPath(import.meta.url))) : base;
  if (git(['ls-tree', '--full-tree', tools, '.github/workflows/prove.yml']) === '') throw new Error(`${tools} does not have the workflow for these runs yet`);
  const folder = mkdtempSync(join(tmpdir(), 'prove-'));
  try {
    const env = { GIT_INDEX_FILE: join(folder, 'index') };
    git(['read-tree', tools], { env });
    const blob = git(['hash-object', '-w', '--stdin'], { input: request });
    git(['update-index', '--add', '--cacheinfo', `100644,${blob},prove.json`], { env });
    const tree = git(['write-tree'], { env });
    const message = `${values.verifica ? 'Verifica' : LONG} "${name}" di ${base.slice(0, 7)}${values.note === '' ? '' : `\n\n${values.note}`}`;
    const commit = git(['commit-tree', tree, '-p', base], { input: message });
    // A final run never takes the place of another, not even one started in this moment elsewhere; only of itself, to go on.
    await remote(['push', '--quiet', ...(finale && isNew ? [] : ['--force']), 'origin', `${commit}:refs/heads/${branch}`]);
    return commit;
  } finally {
    rmSync(folder, { recursive: true });
  }
}

/** Waits for the long tests of others, told by the message of their commit. */
async function waitForOthers(): Promise<void> {
  for (let told = ''; ; await sleep(30_000)) {
    const runs = JSON.parse(await gh(['run', 'list', '--workflow', 'prove.yml', '--limit', '30', '--json', 'headBranch,displayTitle,status'])) as Record<string, string>[];
    const on = runs.filter((r) => r.status !== 'completed' && r.headBranch !== branch && r.displayTitle!.startsWith(LONG)).map((r) => r.headBranch!);
    if (on.length === 0) return;
    if (told !== on.join()) console.log(`waiting for other long tests to end: ${told = on.join()}`);
  }
}

interface Job { databaseId: number; name: string; status: string; startedAt: string; completedAt: string; conclusion: string }
interface Run { status: string; conclusion: string; createdAt: string; url: string; jobs: Job[] }

async function find(commit: string): Promise<number> {
  for (let i = 0; i < 30; i++) {
    const runs = JSON.parse(await gh(['run', 'list', '--branch', branch, '--limit', '20', '--json', 'databaseId,headSha'])) as { databaseId: number; headSha: string }[];
    const mine = runs.find(({ headSha }) => headSha === commit);
    if (mine !== undefined) return mine.databaseId;
    await sleep(3000);
  }
  throw new Error(`no run has started for ${branch}`);
}

const out = values.out ?? join('.superpowers', 'prove', name);
const time = (iso: string) => Date.parse(iso) / 1000;
const minutes = (seconds: number) => `${(seconds / 60).toFixed(1)} min`;

/** What the time went in, up to the end of a job. */
function timesOf(run: Run, last: Job): string {
  const plan = run.jobs.find((job) => job.name === 'plan')!;
  const machines = run.jobs.filter((job) => job.name.startsWith('play') && job.conclusion !== 'skipped');
  return [
    `Tempo in tutto: ${minutes(time(last.completedAt) - time(run.createdAt))}, con ${machines.length + 2} lavori.`,
    `Attesa del primo lavoro ${minutes(time(plan.startedAt) - time(run.createdAt))}${machines.length === 0 ? '' : `; dell'ultima macchina, dopo il primo lavoro, ${minutes(Math.max(...machines.map((m) => time(m.startedAt))) - time(plan.completedAt))}`}.`,
  ].join('\n');
}

/** Saves and prints what a job left in its log: asked for by itself, it can be had before the whole run ends. */
async function read(run: Run, job: Job): Promise<void> {
  const files = readFiles(await gh(['api', `repos/{owner}/{repo}/actions/jobs/${job.databaseId}/logs`]));
  if (files['summary.md'] !== undefined) files['summary.md'] += `\n${timesOf(run, job)}\n${run.url}\n`;
  mkdirSync(out, { recursive: true });
  for (const [file, text] of Object.entries(files)) {
    writeFileSync(join(out, file), text);
    if (file.endsWith('.md')) console.log(text);
  }
}

if (!values.again && !values.verifica && !values.subito) await waitForOthers();
const commit = values.again ? (await remote(['ls-remote', 'origin', `refs/heads/${branch}`])).split('\t')[0]! : await push();
if (commit === '') throw new Error(`${branch} is not there`);
const id = await find(commit);
console.log(`run ${id} of ${branch}, commit ${commit.slice(0, 7)}: waiting`);

/** Jobs with results: each is read as soon as it ends, without waiting for the other. */
const RESULTS = ['collect', 'bench'];
const seen = new Set<string>();
for (;;) {
  const run = JSON.parse(await gh(['run', 'view', String(id), '--json', 'status,conclusion,createdAt,url,jobs'])) as Run;
  for (const job of run.jobs) {
    if (!RESULTS.includes(job.name) || seen.has(job.name) || !['success', 'failure'].includes(job.conclusion)) continue;
    seen.add(job.name);
    try {
      // The log may come a little after its job.
      await persistently(() => read(run, job), { most: 3 * MINUTE });
    } catch (error) {
      console.log(`the results of ${job.name} cannot be read: ${inShort(error)}`);
      seen.delete(job.name);
      if (run.status === 'completed') break;
    }
  }
  if (run.status === 'completed') {
    console.log(seen.size > 0 ? `Saved in ${out}` : `no results; look at gh run view ${id} --log-failed`);
    console.log(`${run.url}: ${run.conclusion}`);
    process.exitCode = run.conclusion === 'success' ? 0 : 1;
    break;
  }
  await sleep(10_000);
}
