/** Gzip with the browser's own streams. */
import { DAMAGED_MARK, SaveError } from '../engine/save';

export async function gzip(text: string | Blob): Promise<ArrayBuffer> {
  const packed = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Response(packed).arrayBuffer();
}

export function isGzip(bytes: Uint8Array): boolean {
  return bytes[0] === 0x1f && bytes[1] === 0x8b;
}

/**
 * The text inside; throws `SaveError('corrupt')` if the data is damaged, is not
 * text, or unpacks to more than `maxBytes`. The copy of a damaged game, which may be of any
 * size, is told by its first words: `SaveError('damaged')`.
 */
export async function gunzip(data: Blob, maxBytes = Infinity): Promise<string> {
  const reader = data.stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  const parts: string[] = [];
  let size = 0;
  let isKnown = false;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      parts.push(decoder.decode(value, { stream: true }));
      if (!isKnown && size >= DAMAGED_MARK.length) {
        isKnown = true;
        if (parts.join('').startsWith(DAMAGED_MARK)) {
          await reader.cancel();
          throw new SaveError('damaged');
        }
      }
      if (size > maxBytes) {
        await reader.cancel();
        throw new SaveError('corrupt', ['too large']);
      }
    }
    parts.push(decoder.decode());
    return parts.join('');
  } catch (error) {
    throw error instanceof SaveError ? error : new SaveError('corrupt', [String(error)]);
  }
}
