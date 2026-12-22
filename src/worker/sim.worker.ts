/** The simulation worker: wires the handler to messages and to the clock. */
import { createSimHandler } from './handler';
import type { GzipAnswer } from './gzip.worker';
import type { ToWorker } from './protocol';

const SLICE_MS = 12;
/** Time between slices at a numeric speed: about one frame. */
const FRAME_MS = 16;

/**
 * Browsers compress on the thread that asks for it, for half a second in a large world:
 * a thread of its own does it, or the game would run at half its speed while it is saved.
 */
let gzipWorker: Worker | null = null;
const waiting: { resolve(data: ArrayBuffer): void; reject(error: Error): void }[] = [];

function compress(text: string): Promise<ArrayBuffer> {
  if (gzipWorker === null) {
    gzipWorker = new Worker(new URL('./gzip.worker.ts', import.meta.url), { type: 'module' });
    // Answers come in the order of the questions.
    gzipWorker.onmessage = ({ data }: MessageEvent<GzipAnswer>) => {
      const asked = waiting.shift();
      if (data.ok) asked?.resolve(data.data);
      else asked?.reject(new Error(data.error));
    };
    gzipWorker.onerror = (e) => {
      // A mistake there is not one of the simulation.
      e.preventDefault();
      gzipWorker?.terminate();
      gzipWorker = null;
      for (const asked of waiting.splice(0)) asked.reject(new Error(e.message));
    };
  }
  gzipWorker.postMessage(text);
  return new Promise((resolve, reject) => void waiting.push({ resolve, reject }));
}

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
