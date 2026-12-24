/** What the worker that reads packs does with its messages; it knows nothing about the Worker API, as `handler.ts`. */
import { importPack } from '../storage/packs';
import type { PackMeta } from '../storage/packs';
import { PackError } from '../storage/realPack';
import type { DrawLogo, PackErrorCode } from '../storage/realPack';

type Drawn = Awaited<ReturnType<DrawLogo>>;

export type ToPackWorker =
  | { t: 'load'; file: Blob }
  /** The answer to `draw`. */
  | { t: 'drawn'; id: number; logo: Drawn };

export type FromPackWorker =
  /** Only a page can draw an SVG. */
  | { t: 'draw'; id: number; data: Uint8Array<ArrayBuffer>; type: Parameters<DrawLogo>[1] }
  | { t: 'loaded'; meta: PackMeta }
  | { t: 'refused'; code: PackErrorCode; detail: string };

export function createPackHandler(post: (m: FromPackWorker) => void): (m: ToPackWorker) => void {
  const drawing = new Map<number, (logo: Drawn) => void>();
  let nextId = 1;
  const draw: DrawLogo = (data, type) => new Promise((resolve) => {
    const id = nextId++;
    drawing.set(id, resolve);
    post({ t: 'draw', id, data, type });
  });

  async function load(file: Blob): Promise<void> {
    try {
      post({ t: 'loaded', meta: await importPack(file, draw) });
    } catch (error) {
      if (error instanceof PackError) post({ t: 'refused', code: error.code, detail: error.detail });
      else post({ t: 'refused', code: 'damaged', detail: '' });
    }
  }

  return (m) => {
    if (m.t === 'load') void load(m.file);
    else {
      drawing.get(m.id)?.(m.logo);
      drawing.delete(m.id);
    }
  };
}
