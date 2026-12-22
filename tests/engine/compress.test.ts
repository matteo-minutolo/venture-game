import { gunzipSync } from 'node:zlib';
import { expect, it, vi } from 'vitest';
import { createCompressor } from '../../src/worker/compress';

const unzipped = (data: ArrayBuffer) => gunzipSync(new Uint8Array(data)).toString();

it('compresses on the same thread when the other cannot start', async () => {
  const compress = createCompressor(() => {
    throw new Error('no worker');
  });
  expect(unzipped(await compress('ciao'))).toBe('ciao');
});

it('compresses on the same thread what the other leaves undone, and all that follows', async () => {
  const worker = { postMessage() {}, terminate: vi.fn() } as unknown as Worker;
  const start = vi.fn(() => worker);
  const compress = createCompressor(start);
  const both = Promise.all([compress('uno'), compress('due')]);
  // Its file could not be fetched.
  const preventDefault = vi.fn();
  worker.onerror!({ message: 'fetch failed', preventDefault } as unknown as ErrorEvent);
  expect((await both).map(unzipped)).toEqual(['uno', 'due']);
  expect(preventDefault).toHaveBeenCalled();
  expect(worker.terminate).toHaveBeenCalled();
  expect(unzipped(await compress('tre'))).toBe('tre');
  expect(start).toHaveBeenCalledTimes(1);
});
