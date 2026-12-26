/** Commands of this repository, started without a shell. */
import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import type { Request, Task } from './request';

const going = new Set<ChildProcess>();

/** What it prints; fails, with what it printed, if it does not end well. */
export const run = (command: string, args: readonly string[], env: Record<string, string> = {}): Promise<string> => new Promise((done, fail) => {
  // At the head of a group, so that those it starts can be stopped with it.
  const child = spawn(command, args, { env: { ...process.env, ...env }, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
  going.add(child);
  const printed = { stdout: '', stderr: '' };
  for (const which of ['stdout', 'stderr'] as const) child[which].setEncoding('utf8').on('data', (text: string) => void (printed[which] += text));
  const end = (error: Error | null) => {
    going.delete(child);
    if (error === null) done(printed.stdout);
    else fail(Object.assign(error, printed));
  };
  child.on('error', end);
  child.on('close', (code) => end(code === 0 ? null : new Error(`${command} ${args.join(' ')} ended with ${code}`)));
});

/** Stops at once all that is going on, and what that has started. */
export function stopAll(): void {
  for (const { pid } of going) {
    try {
      if (pid !== undefined) process.kill(-pid, 'SIGKILL');
    } catch {
      // It has just ended by itself.
    }
  }
}

/** Runs the soak suite in one process, in a step of tests/soak/games.ts; how its tests end means nothing here. */
export const runSuite = (request: Request, env: Record<string, string>, files = request.soak!.files ?? ['']): Promise<string> => run('npx', [
  'vitest', 'run', ...files.map((file) => `tests/soak/${file}${file === '' ? '' : '.test.ts'}`),
  '--mode', 'soak', '--maxWorkers=1', '--silent', '--reporter=dot',
], { SOAK_FIRST_SEED: String(request.soak!.firstSeed), ...env }).catch(() => '');

const settings = (request: Request, variant: string) => request.variants[variant]!.flatMap((s) => ['--set', s]);

/** The arguments of a screen, but for its seeds and what to play. */
const screenArgs = ({ screens }: Request, i: number) => {
  const { years, start, careful } = screens[i]!;
  return ['--years', String(years), '--start', start, '--careful', JSON.stringify(careful)];
};

export interface Listed { names: string[]; years: number[] }
/** What each screen plays, and after how many years it is looked at. */
export const listScreens = (request: Request): Promise<Listed[]> => Promise.all(request.screens.map(async ({ plays }, i) => (
  JSON.parse(await run('npx', ['tsx', 'scripts/screen.ts', ...plays, '--list', ...screenArgs(request, i)])) as Listed
)));

/** Refuses a parameter that does not exist before any machine is started. */
export async function checkVariants(request: Request): Promise<void> {
  await Promise.all(Object.keys(request.variants).map((variant) => (
    run('npx', ['tsx', 'scripts/screen.ts', 'idle', '--list', ...settings(request, variant)])
  )));
}

export interface Outcome { times: number[]; bankrupt: boolean }

export async function perform(request: Request, task: Task): Promise<unknown> {
  if (task.kind === 'screen') {
    const out = await run('npx', [
      'tsx', 'scripts/screen.ts', task.play, '--one', '--seeds', String(task.seed), ...screenArgs(request, task.screen), ...settings(request, task.variant),
    ]);
    return JSON.parse(out.trim().split('\n').at(-1)!) as Outcome;
  }
  const { years, scale } = request.worlds!;
  const out = await run('npx', [
    'tsx', 'scripts/soak.ts', '--seed', String(task.seed), '--years', String(years), '--scale', String(scale), ...settings(request, task.variant),
  ]);
  // Its statistics are the only thing it prints with braces at the start of a line.
  const stats = JSON.parse(out.slice(out.indexOf('\n{\n') + 1, out.indexOf('\n}\n') + 2)) as Record<string, unknown>;
  for (const [, after, best] of out.matchAll(/^best ticket after (\d+) years: (\d+)$/gm)) stats[`bestTicketAfter${after}Years`] = Number(best);
  return stats;
}
