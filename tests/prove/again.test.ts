import { expect, it } from 'vitest';
import { inShort, persistently } from '../../scripts/prove/again';

const failing = (times: number, error: Error) => {
  let left = times;
  return () => {
    if (left-- > 0) throw error;
    return 'done';
  };
};
/** A clock that goes on only while one waits. */
function clock() {
  let time = 0;
  const waits: number[] = [];
  const told: string[] = [];
  return { waits, told, now: () => time, wait: async (ms: number) => void (waits.push(ms), time += ms), tell: (text: string) => void told.push(text) };
}
const from = (stderr: string) => Object.assign(new Error('Command failed: gh run view 1'), { stderr });

it('asks again after a 404 or a line that drops, waiting a little longer each time, and says why', async () => {
  const c = clock();
  await expect(persistently(failing(6, from('HTTP 404: Not Found (https://api.github.com/…)')), { most: 600_000 }, c)).resolves.toBe('done');
  expect(c.waits).toEqual([2000, 4000, 8000, 16_000, 30_000, 30_000]);
  expect(c.told[0]).toContain('HTTP 404: Not Found');
  await expect(persistently(failing(2, from('error connecting to api.github.com')), { most: 600_000 }, clock())).resolves.toBe('done');
});

it('gives up at once on what no other try can mend, and in the end on the rest', async () => {
  const c = clock();
  await expect(persistently(failing(9, from('HTTP 401: Bad credentials')), { most: 600_000 }, c)).rejects.toThrow('gh run view');
  await expect(persistently(failing(9, from(' ! [rejected] a -> prove/finale-1001 (non-fast-forward)')), { most: 600_000 }, c)).rejects.toThrow();
  expect(c.waits).toEqual([]);
  await expect(persistently(failing(1000, from('HTTP 502')), { most: 60_000 }, c)).rejects.toThrow();
  expect(c.now()).toBeLessThanOrEqual(60_000);
});

it('says in one line what went wrong', () => {
  expect(inShort(from('\nHTTP 502: Bad Gateway\nmore'))).toBe('HTTP 502: Bad Gateway');
});
