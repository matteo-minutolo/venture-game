/** The simulation worker: wires the handler to messages and to the clock. */
import { createCompressor } from './compress';
import { createSimHandler } from './handler';
import type { ToWorker } from './protocol';

const SLICE_MS = 12;
/** Time between slices at a numeric speed: about one frame. */
const FRAME_MS = 16;

const compress = createCompressor(
  () => new Worker(new URL('./gzip.worker.ts', import.meta.url), { type: 'module' }),
);

const handler = createSimHandler((m) => self.postMessage(m), compress);
let scheduled = false;

/** Keeps running slices while time passes, letting messages in between them. */
function schedule(): void {
  if (scheduled || !handler.running) return;
  scheduled = true;
  setTimeout(
    () => {
      scheduled = false;
      handler.runSlice(SLICE_MS, () => performance.now());
      schedule();
    },
    // Only at max speed is there always work waiting.
    handler.speed === 'max' ? 0 : FRAME_MS,
  );
}

self.onmessage = (e: MessageEvent<ToWorker>) => {
  handler.handle(e.data);
  schedule();
};
