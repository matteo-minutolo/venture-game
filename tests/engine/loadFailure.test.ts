import { expect, it, vi } from 'vitest';
import { SimClient } from '../../src/worker/client';
import { createSimHandler } from '../../src/worker/handler';
import type { FromWorker, ToWorker } from '../../src/worker/protocol';

vi.mock('../../src/storage/file', async (original) => ({
  ...(await original<typeof import('../../src/storage/file')>()),
  textOf: () => Promise.reject(new TypeError('out of memory')),
}));

it('a file that fails for any other reason is answered too', async () => {
  const worker = { postMessage: (m: ToWorker) => handler.handle(m), terminate() {} } as unknown as Worker;
  const handler = createSimHandler((data: FromWorker) => worker.onmessage?.({ data } as MessageEvent<FromWorker>));
  const client = new SimClient(worker);
  await expect(client.load(new Blob(['x']))).rejects.toThrow('out of memory');
});
