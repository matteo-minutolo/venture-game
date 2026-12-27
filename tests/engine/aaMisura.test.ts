import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, symlinkSync } from 'node:fs';
import { resolve } from 'node:path';
import { it } from 'vitest';
it('misura', () => {
  const { runs, all } = JSON.parse(readFileSync('misura/config.json', 'utf8')) as { runs: number; all: { commit: string | null; args: string[]; env: Record<string, string> }[] };
  const out: string[] = [];
  const folderOf = (commit: string | null) => {
    if (commit === null) return resolve('.');
    const folder = resolve(`../m-${commit.slice(0, 8)}`);
    if (!existsSync(folder)) { execFileSync('git', ['fetch', '--depth', '1', 'origin', commit]); execFileSync('git', ['worktree', 'add', '--detach', folder, commit]); symlinkSync(resolve('node_modules'), `${folder}/node_modules`); }
    return folder;
  };
  for (let i = 0; i < runs; i++) for (const { commit, args, env } of i % 2 === 0 ? all : [...all].reverse()) {
    const folder = folderOf(commit);
    try { const line = execFileSync('npx', ['tsx', resolve('misura/vel.mts'), folder, ...args], { cwd: folder, env: { ...process.env, ...env, NODE_ENV: 'production', VITEST: '' }, encoding: 'utf8', maxBuffer: 1e8 }); out.push(`MIS ${commit?.slice(0, 8) ?? 'HEAD'} ${line.trim().split('\n').at(-1)}`); }
    catch (e) { out.push(`MIS ${commit} failed ${String((e as { stderr?: string }).stderr).slice(-600)}`); }
  }
  const best = new Map<string, string[]>();
  for (const line of out) { const m = /^MIS (\S+) \S+ (.*?) *made ([\d.]+) ten ([\d.]+) .*ms\/company-year ([\d.]+) cy (\d+)/.exec(line); const k = m === null ? 'failed' : `${m[1]} ${m[2]!.replace('persons,families,cash,roles', 'S4')}`; best.set(k, [...best.get(k) ?? [], m === null ? line.slice(0, 200) : `${m[4]}/${m[5]}/${m[3]}/${m[6]}`]); }
  for (const [k, v] of best) console.error(`MIS ${k} ${v.join(' ')}`);
  throw new Error([...best].map(([k, v]) => `@${k}: ${v.join(' ')}`).join('\n'));
}, 3_000_000);
