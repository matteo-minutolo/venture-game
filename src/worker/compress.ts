/**
 * Browsers compress on the thread that asks for it, for half a second in a large world:
 * a thread of its own does it, or the game would run at half its speed while it is saved.
 */
import { gzip } from '../storage/gzip';
import type { GzipAnswer } from './gzip.worker';

interface Asked {
  text: string;
  resolve(data: ArrayBuffer): void;
  reject(error: Error): void;
}

/**
 * Compresses with the worker that `start` gives. If it cannot run, as when its file is not
 * to be had without a connection, this thread does the work: slower is better than not saved.
 */
export function createCompressor(start: () => Worker): (text: string) => Promise<ArrayBuffer> {
  let worker: Worker | null = null;
  let isUseless = false;
  /** Answers come in the order of the questions. */
  const waiting: Asked[] = [];

  function giveUp(): void {
    isUseless = true;
    worker?.terminate();
    worker = null;
    for (const { text, resolve, reject } of waiting.splice(0)) gzip(text).then(resolve, reject);
  }

  function started(): Worker {
    if (worker !== null) return worker;
    worker = start();
    worker.onmessage = ({ data }: MessageEvent<GzipAnswer>) => {
      const asked = waiting.shift();
      if (data.ok) asked?.resolve(data.data);
      else asked?.reject(new Error(data.error));
    };
    worker.onerror = (e) => {
      // Not a mistake of the simulation, which would end the game.
      e.preventDefault();
      giveUp();
    };
    return worker;
  }

  return (text) =>
    new Promise((resolve, reject) => {
      waiting.push({ text, resolve, reject });
      if (isUseless) return giveUp();
      try {
        started().postMessage(text);
      } catch {
        giveUp();
      }
    });
}
