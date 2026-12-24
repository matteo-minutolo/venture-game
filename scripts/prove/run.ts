/** Commands of this repository, started without a shell. */
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { Request, Task } from './request';

export const run = async (command: string, args: readonly string[], env: Record<string, string> = {}): Promise<string> => (
  await promisify(execFile)(command, args, { env: { ...process.env, ...env }, maxBuffer: 2 ** 30 })
).stdout;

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
