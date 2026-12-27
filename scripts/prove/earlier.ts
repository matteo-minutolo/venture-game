/**
 * Brings into prove-out what the runs of before had done, when this one goes on from them (`resume` in the request): their games as they
 * are, but for those of the worlds to be played again (`again`), and their reports under a name of their own. Does nothing otherwise.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { basename, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { deserialize } from 'node:v8';
import { isOfWorlds, readRequest } from './request';

const { resume, again } = readRequest(readFileSync('prove.json', 'utf8'), process.env.GITHUB_REF_NAME!);
const TRIES = 5;
mkdirSync('prove-out', { recursive: true });
for (const id of resume) {
  const folder = `prove-earlier-${id}`;
  for (let tries = 1; ; tries++) {
    rmSync(folder, { recursive: true, force: true });
    try {
      execFileSync('gh', ['run', 'download', String(id), '--pattern', 'machine-*', '--dir', folder], { stdio: 'inherit' });
      break;
    } catch (error) {
      if (tries === TRIES) throw error;
      await sleep(5000 * tries);
    }
  }
  const files = readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter((file) => /\.(game|json)$/.test(file));
  const isTaken = (file: string) => file.endsWith('.json') || !isOfWorlds((deserialize(readFileSync(join(folder, file))) as { key: string }).key, again);
  const taken = again.length === 0 ? files : files.filter(isTaken);
  for (const file of taken) renameSync(join(folder, file), join('prove-out', file.endsWith('.json') ? `earlier-${id}-${basename(file)}` : basename(file)));
  console.log(`${taken.length} files from run ${id}, ${files.length - taken.length} left to be played again`);
}
