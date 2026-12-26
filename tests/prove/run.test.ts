import { spawnSync } from 'node:child_process';
import { expect, it } from 'vitest';
import { run, stopAll } from '../../scripts/prove/run';

it('gives what a command prints, and fails with it when it ends badly', async () => {
  await expect(run('sh', ['-c', 'echo yes'])).resolves.toBe('yes\n');
  await expect(run('sh', ['-c', 'echo half; echo why >&2; exit 3'])).rejects.toMatchObject({ stdout: 'half\n', stderr: 'why\n' });
});

it('stops at once what is going on, and what that has started', async () => {
  let pid = 0;
  // It waits for a process of its own, as npx does; who printed holds the output open until it ends too.
  const going = run('sh', ['-c', 'sleep 60 & echo $!; wait']).catch((error: { stdout: string }) => void (pid = Number(error.stdout)));
  await new Promise((later) => setTimeout(later, 300));
  stopAll();
  await going;
  expect(pid).toBeGreaterThan(0);
  // Ended, even where nobody has collected it yet (Z).
  await expect.poll(() => spawnSync('ps', ['-o', 'stat=', '-p', String(pid)], { encoding: 'utf8' }).stdout.trim()).toMatch(/^(Z.*)?$/);
});
