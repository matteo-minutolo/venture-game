/** Reads a file of real names and keeps it, away from the page, which goes on meanwhile. */
import { importPack } from '../storage/packs';
import type { PackMeta } from '../storage/packs';
import { PackError } from '../storage/realPack';
import type { PackErrorCode } from '../storage/realPack';

export type PackAnswer = { ok: true; meta: PackMeta } | { ok: false; code: PackErrorCode; detail: string };

export async function answerTo(file: Blob): Promise<PackAnswer> {
  try {
    return { ok: true, meta: await importPack(file) };
  } catch (error) {
    if (error instanceof PackError) return { ok: false, code: error.code, detail: error.detail };
    return { ok: false, code: 'damaged', detail: String(error) };
  }
}

self.onmessage = (e: MessageEvent<File>) => void answerTo(e.data).then((answer) => self.postMessage(answer));
