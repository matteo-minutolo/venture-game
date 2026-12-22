/** A game as a file the player keeps: the save, gzipped, with extension `.vgsave`. */
import { deserialize, SaveError, serialize } from '../engine/save';
import type { World } from '../engine/types';
import { gunzip, gzip, isGzip } from './gzip';

/** Largest text a file may hold, so that a small file cannot fill the memory. */
export const MAX_IMPORT_BYTES = 200 * 1024 * 1024;

/** The file to download; its `name` is made from that of the game. */
export async function exportToFile(w: World, name: string): Promise<File> {
  const safe = name.trim().replace(/[\\/:*?"<>|]/g, '-') || 'partita';
  return new File([await gzip(serialize(w))], `${safe}.vgsave`, { type: 'application/gzip' });
}

/** The world in a file, gzipped or plain JSON; stores nothing. Throws `SaveError`. */
export async function importFromFile(file: Blob, maxBytes = MAX_IMPORT_BYTES): Promise<World> {
  let json: string;
  try {
    const head = new Uint8Array(await file.slice(0, 2).arrayBuffer());
    if (isGzip(head)) json = await gunzip(file, maxBytes);
    else if (file.size > maxBytes) throw new SaveError('corrupt', ['too large']);
    else json = await file.text();
  } catch (error) {
    // A file that cannot be read, as when it has been moved away meanwhile.
    throw error instanceof SaveError ? error : new SaveError('corrupt', [String(error)]);
  }
  return deserialize(json);
}
