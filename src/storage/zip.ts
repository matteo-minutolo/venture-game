/**
 * Reads a ZIP that may have been made to do harm: how much it holds is limited by
 * what comes out of it, not by what it declares, and names that point out of it are
 * refused though nothing is ever written to a disk.
 */

/**
 * Why a file is refused. `notZip`: not an archive, or one cut short; `damaged`: what is
 * inside cannot be read; `unsafe`: names nobody would give in good faith.
 */
export type ZipErrorCode = 'notZip' | 'damaged' | 'unsafe' | 'tooLarge' | 'tooMany';

export class ZipError extends Error {
  constructor(readonly code: ZipErrorCode, detail = '') {
    super(`${code} ${detail}`);
    this.name = 'ZipError';
  }
}

export interface ZipLimits {
  /** Of the archive itself. */
  fileBytes: number;
  entries: number;
  /** Of all that is read from it, once unpacked. */
  totalBytes: number;
}

export interface ZipArchive {
  has(name: string): boolean;
  /** The size the archive declares; reading fails if it is not the true one. */
  sizeOf(name: string): number;
  /** Throws `tooLarge` beyond `maxBytes`. */
  read(name: string, maxBytes: number): Promise<Uint8Array<ArrayBuffer>>;
}

interface Entry {
  offset: number;
  packed: number;
  size: number;
  method: number;
}

const END = 0x06054b50, CENTRAL = 0x02014b50, LOCAL = 0x04034b50;
const END_BYTES = 22, CENTRAL_BYTES = 46, LOCAL_BYTES = 30;
/** The longest comment there may be after the end. */
const MAX_COMMENT = 0xffff;
const MAX_DIRECTORY_BYTES = 16 * 1024 * 1024;
const ENCRYPTED = 1;
const STORED = 0, DEFLATED = 8;

const viewOf = async (blob: Blob) => new DataView(await blob.arrayBuffer());

/** Where the list of the files is, and how many there are. */
async function findDirectory(file: Blob): Promise<{ offset: number; bytes: number; count: number }> {
  const from = Math.max(0, file.size - END_BYTES - MAX_COMMENT);
  const tail = await viewOf(file.slice(from));
  for (let at = tail.byteLength - END_BYTES; at >= 0; at--) {
    if (tail.getUint32(at, true) !== END) continue;
    const [count, bytes, offset] = [tail.getUint16(at + 10, true), tail.getUint32(at + 12, true), tail.getUint32(at + 16, true)];
    if (offset + bytes <= from + at) return { offset, bytes, count };
  }
  throw new ZipError('notZip');
}

// eslint-disable-next-line no-control-regex -- just what must not be there
const isUnsafe = (name: string) => /[\\:\u0000-\u001f]/.test(name) || name.split('/').some((part) => part === '' || part === '.' || part === '..');

export async function openZip(file: Blob, limits: ZipLimits): Promise<ZipArchive> {
  if (file.size > limits.fileBytes) throw new ZipError('tooLarge', 'the archive');
  const { offset, bytes, count } = await findDirectory(file);
  if (count > limits.entries) throw new ZipError('tooMany', String(count));
  if (bytes > MAX_DIRECTORY_BYTES) throw new ZipError('tooLarge', 'the list of files');
  const directory = await viewOf(file.slice(offset, offset + bytes));
  const entries = new Map<string, Entry>();
  const decoder = new TextDecoder();
  let at = 0;
  for (let i = 0; i < count; i++) {
    if (at + CENTRAL_BYTES > directory.byteLength || directory.getUint32(at, true) !== CENTRAL) throw new ZipError('damaged', 'the list of files');
    const lengths = [28, 30, 32].map((field) => directory.getUint16(at + field, true)) as [number, number, number];
    const next = at + CENTRAL_BYTES + lengths[0] + lengths[1] + lengths[2];
    if (next > directory.byteLength) throw new ZipError('damaged', 'the list of files');
    const name = decoder.decode(new Uint8Array(directory.buffer, at + CENTRAL_BYTES, lengths[0]));
    // A folder has nothing in it, but its name is looked at like the others.
    const isFolder = name.endsWith('/');
    if (isUnsafe(isFolder ? name.slice(0, -1) : name) || entries.has(name)) throw new ZipError('unsafe', name);
    if ((directory.getUint16(at + 8, true) & ENCRYPTED) !== 0) throw new ZipError('damaged', 'encrypted');
    if (!isFolder) {
      entries.set(name, {
        method: directory.getUint16(at + 10, true),
        packed: directory.getUint32(at + 20, true),
        size: directory.getUint32(at + 24, true),
        offset: directory.getUint32(at + 42, true),
      });
    }
    at = next;
  }

  let unpacked = 0;
  /** What is in the stream, as long as it is as much as declared. */
  async function drain(stream: ReadableStream<Uint8Array>, size: number): Promise<Uint8Array<ArrayBuffer>> {
    const out = new Uint8Array(size);
    const reader = stream.getReader();
    let filled = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (filled + value.byteLength > size) {
        await reader.cancel().catch(() => {});
        throw new ZipError('damaged', 'more than declared');
      }
      out.set(value, filled);
      filled += value.byteLength;
    }
    if (filled !== size) throw new ZipError('damaged', 'less than declared');
    return out;
  }

  const entryOf = (name: string): Entry => {
    const entry = entries.get(name);
    if (entry === undefined) throw new ZipError('damaged', `no ${name}`);
    return entry;
  };

  return {
    has: (name) => entries.has(name),
    sizeOf: (name) => entryOf(name).size,
    async read(name, maxBytes) {
      const { method, size, packed, offset: start } = entryOf(name);
      // Counted before anything is unpacked: `drain` holds the archive to what it declares.
      unpacked += size;
      if (size > maxBytes || unpacked > limits.totalBytes) throw new ZipError('tooLarge', name);
      if (method !== STORED && method !== DEFLATED) throw new ZipError('damaged', `method ${method}`);
      const head = await viewOf(file.slice(start, start + LOCAL_BYTES));
      if (head.byteLength < LOCAL_BYTES || head.getUint32(0, true) !== LOCAL) throw new ZipError('damaged', name);
      const from = start + LOCAL_BYTES + head.getUint16(26, true) + head.getUint16(28, true);
      const data = file.slice(from, from + packed).stream();
      try {
        return await drain(method === STORED ? data : data.pipeThrough(new DecompressionStream('deflate-raw')), size);
      } catch (error) {
        throw error instanceof ZipError ? error : new ZipError('damaged', `${name}: ${String(error)}`);
      }
    },
  };
}
