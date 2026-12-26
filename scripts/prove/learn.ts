/**
 * Writes times.json: how long each game takes, from the results of the last long runs kept on this computer, in any folder of this repository.
 *
 *   npx tsx scripts/prove/learn.ts
 *
 * To be done now and then, after a whole run: new files, or an engine that has become slower, are otherwise shared out by guess.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Results } from './summary';
import { learn, nameOf } from './times';

/** Runs to learn from: older ones are of an engine that was another. */
const RUNS = 14;

const folders = execFileSync('git', ['worktree', 'list', '--porcelain'], { encoding: 'utf8' }).split('\n').filter((line) => line.startsWith('worktree ')).map((line) => line.slice(9));
const found = folders.flatMap((folder) => {
  const kept = join(folder, '.superpowers', 'prove');
  return existsSync(kept) ? readdirSync(kept).map((name) => join(kept, name, 'results.json')).filter((file) => existsSync(file)) : [];
}).map((file) => ({ file, when: statSync(file).mtimeMs })).sort((a, b) => b.when - a.when);

const played: [string, number][] = [];
let runs = 0;
for (const { file } of found) {
  const { longest = [], machines = [], request } = JSON.parse(readFileSync(file, 'utf8')) as Partial<Results>;
  const others = request === undefined ? [] : machines.flatMap(({ done = [] }) => done).filter(({ error }) => error === undefined).map(({ task, seconds }): [string, number] => [nameOf(task, request), seconds]);
  if (longest.length + others.length === 0) continue;
  console.log(`${file}: ${longest.length} games of the suite, ${others.length} others`);
  played.push(...longest, ...others);
  if (++runs === RUNS) break;
}
if (runs === 0) throw new Error('no results of long runs on this computer');
const files = new Set(folders.map((folder) => join(folder, 'tests', 'soak')).filter((folder) => existsSync(folder)).flatMap((folder) => readdirSync(folder)).filter((name) => name.endsWith('.test.ts')).map((name) => name.slice(0, -'.test.ts'.length)));
// Of a file that is nowhere any more, as those made for a trial, nothing is worth keeping.
const times = learn(played.filter(([key]) => !key.includes('.test.ts > ') || files.has(key.split('.test.ts > ')[0]!)));
const path = join(dirname(fileURLToPath(import.meta.url)), 'times.json');
writeFileSync(path, `${JSON.stringify(times, null, 1)}\n`);
console.log(`${path}: ${Object.keys(times.perYear).length} families, ${Object.keys(times.games).length} games of their own, from ${runs} runs`);
