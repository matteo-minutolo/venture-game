/** Gzip with the browser's own streams. */
import { SaveError } from '../engine/save';

export async function gzip(text: string | Blob): Promise<ArrayBuffer> {
  const packed = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Response(packed).arrayBuffer();
}

export function isGzip(bytes: Uint8Array): boolean {
  return bytes[0] === 0x1f && bytes[1] === 0x8b;
}

/**
 * The text inside; throws `SaveError('corrupt')` if the data is damaged, is not
 * text, or unpacks to more than `maxBytes`.
 */
export async function gunzip(data: Blob, maxBytes = Infinity): Promise<string> {
  const reader = data.stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  const parts: string[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw new SaveError('corrupt', ['too large']);
      }
      parts.push(decoder.decode(value, { stream: true }));
    }
    parts.push(decoder.decode());
    return parts.join('');
  } catch (error) {
    throw error instanceof SaveError ? error : new SaveError('corrupt', [String(error)]);
  }
}
