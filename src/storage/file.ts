/** A game as a file the player keeps: the save, gzipped, with extension `.vgsave`. */
import { DAMAGED_MARK, deserialize, SaveError, serialize } from '../engine/save';
import type { World } from '../engine/types';
import { gunzip, gzip, isGzip } from './gzip';

/**
 * Largest text a file or a stored save may hold, so that a small file cannot fill the
 * memory. A full world grows by about a megabyte a year, to 100 MB after 130 years and
 * 200 MB after some 220: a smaller limit would refuse to open what the game itself has
 * saved. Chrome holds no text much longer than this anyway.
 */
export const MAX_IMPORT_BYTES = 500 * 1024 * 1024;

/**
 * A copy of a game that cannot be saved, for whoever looks into what went wrong. It has not
 * what a `PackedWorld` has, so that it can never be stored among the saves.
 */
export interface RescueCopy {
  /** Gzipped JSON, marked: see `serializeDamaged`. */
  data: ArrayBuffer;
  /** Empty if not even the day can be read. */
  dateIso: string;
  problems: string[];
  /** False if the world is sound, and only cannot be saved. */
  isDamaged: boolean;
}

/** The file to download; its `name` is made from that of the game. */
export async function exportToFile(w: World, name: string): Promise<File> {
  return packedFile(await gzip(serialize(w)), name);
}

/** The same for a world packed already. */
export function packedFile(data: BlobPart, name: string): File {
  // eslint-disable-next-line no-control-regex -- not allowed in the name of a file either
  const safe = name.trim().replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-') || 'partita';
  return new File([data], `${safe}.vgsave`, { type: 'application/gzip' });
}

/** The file of a copy that cannot be played, which says so in its name too. */
export function damagedFile({ data, dateIso, isDamaged }: RescueCopy, gameName: string): File {
  const mark = isDamaged ? 'DANNEGGIATA' : 'DA ESAMINARE';
  return packedFile(data, [gameName, dateIso, mark].filter((part) => part !== '').join(' '));
}

/** The world in a file, gzipped or plain JSON; stores nothing. Throws `SaveError`. */
export async function importFromFile(file: Blob, maxBytes = MAX_IMPORT_BYTES): Promise<World> {
  return deserialize(await textOf(file, maxBytes));
}

/** The JSON in a file or in a stored save, not checked yet. Throws `SaveError('corrupt')`. */
export async function textOf(file: Blob, maxBytes = MAX_IMPORT_BYTES): Promise<string> {
  try {
    const head = new Uint8Array(await file.slice(0, 2).arrayBuffer());
    if (isGzip(head)) return await gunzip(file, maxBytes);
    if ((await file.slice(0, DAMAGED_MARK.length).text()) === DAMAGED_MARK) throw new SaveError('damaged');
    if (file.size > maxBytes) throw new SaveError('corrupt', ['too large']);
    return await file.text();
  } catch (error) {
    // A file that cannot be read, as when it has been moved away meanwhile.
    throw error instanceof SaveError ? error : new SaveError('corrupt', [String(error)]);
  }
}
