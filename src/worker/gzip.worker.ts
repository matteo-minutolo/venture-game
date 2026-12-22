/** Compresses the texts it is sent, one after the other. */
import { gzip } from '../storage/gzip';

export type GzipAnswer = { ok: true; data: ArrayBuffer } | { ok: false; error: string };

let last: Promise<void> = Promise.resolve();

self.onmessage = ({ data: text }: MessageEvent<string>) => {
  last = last.then(async () => {
    let answer: GzipAnswer;
    try {
      answer = { ok: true, data: await gzip(text) };
    } catch (error) {
      answer = { ok: false, error: String(error) };
    }
    self.postMessage(answer);
  });
};
