/** Trying again what depends on GitHub and on the network, which now and then fail for a while. */
import { setTimeout as sleep } from 'node:timers/promises';

export interface Patience {
  /** Milliseconds for which it is worth going on. */
  most: number;
  /** Between a try and the next: more each time, up to `longest`. */
  first?: number;
  longest?: number;
}

/** Of these no other try would say anything else. */
const LASTING = /\[rejected\]|HTTP 401|Bad credentials|authentication|permission denied|not logged|unknown (flag|command)/i;

const said = (error: unknown) => `${(error as Error).message}\n${(error as { stderr?: string }).stderr ?? ''}`;
/** The first line that says something, for who is waiting. */
export const inShort = (error: unknown): string => said(error).split('\n').map((line) => line.trim()).filter((line) => line !== '' && !line.startsWith('Command failed')).at(0) ?? 'unknown error';

/**
 * Does it until it works: a 404 just after a push, a 502 or a line that drops are troubles of the moment. What will never work, or has gone on
 * failing for too long, is told at once. `wait` and `now` are for the tests.
 */
export async function persistently<T>(
  what: () => T | Promise<T>, { most, first = 2000, longest = 30_000 }: Patience,
  { wait = (ms: number) => sleep(ms), now = () => Date.now(), tell = (text: string) => console.log(text) } = {},
): Promise<T> {
  const start = now();
  for (let pause = first; ; pause = Math.min(longest, pause * 2)) {
    try {
      return await what();
    } catch (error) {
      if (LASTING.test(said(error)) || now() - start + pause > most) throw error;
      tell(`GitHub does not answer as it should (${inShort(error)}): trying again in ${Math.round(pause / 1000)} s`);
      await wait(pause);
    }
  }
}
