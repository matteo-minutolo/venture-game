/** Large faces take a tenth of a second and more: where the browser can, they are drawn beside the page and not in its way. */
import { keepFace } from './draw';
import type { FaceAnswer, FaceArgs } from './draw.worker';

/** Null until the first, and again if it cannot be had: without a network, say. */
let drawer: Worker | null = null;
let isLost = false;
let count = 0;
interface Job { args: FaceArgs; done(): void; failed(): void }
const waiting = new Map<number, Job>();

function lose(): void {
  isLost = true;
  drawer?.terminate();
  drawer = null;
  const all = [...waiting.values()];
  waiting.clear();
  for (const { failed } of all) failed();
}

export const canDrawApart = (): boolean => !isLost && typeof Worker !== 'undefined';

/** Draws it and keeps it for `knownFace`, then says so; `failed` if it must be drawn here after all. Returns what makes it say nothing. */
export function drawApart(args: FaceArgs, done: () => void, failed: () => void): () => void {
  if (drawer === null) {
    drawer = new Worker(new URL('./draw.worker.ts', import.meta.url), { type: 'module' });
    drawer.onerror = lose;
    drawer.onmessage = ({ data: { n, picture } }: MessageEvent<FaceAnswer>) => {
      const job = waiting.get(n);
      waiting.delete(n);
      if (job === undefined) return;
      keepFace(job.args, picture);
      job.done();
    };
  }
  const n = ++count;
  waiting.set(n, { args, done, failed });
  drawer.postMessage({ n, args });
  return () => { waiting.delete(n); };
}
