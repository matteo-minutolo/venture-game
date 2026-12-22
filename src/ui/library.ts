/** The games kept in the browser, and what can be done with them without playing. */
import { create } from 'zustand';
import { packedFile } from '../storage/file';
import {
  createGame, deleteGame, deleteSave, listGames, listSaves, readPacked, storageEstimate, writePacked,
} from '../storage/saves';
import type { GameMeta, PackedWorld, SaveMeta, Slot } from '../storage/saves';
import { OpenElsewhereError, refusalOf } from './refusals';
import type { Refusal } from './refusals';
import { startSimulation } from './simulation';
import { isHeldElsewhere } from './tabs';

interface LibraryState {
  /** Most recently played first; null until read. */
  games: GameMeta[] | null;
  /** By game. */
  saves: Record<string, SaveMeta[]>;
  space: { usage: number; quota: number } | null;
  /** Why the games cannot be read. */
  problem: Refusal | null;
}

export const useLibrary = create<LibraryState>()(() => ({ games: null, saves: {}, space: null, problem: null }));

let lastRefresh = 0;

/** Reads the list again. Never rejects: what goes wrong is in `problem`. */
export async function refreshLibrary(): Promise<void> {
  const refresh = ++lastRefresh;
  let next: LibraryState;
  try {
    const games = await listGames();
    const saves = await Promise.all(games.map(async (g) => [g.id, await listSaves(g.id)] as const));
    next = { games, saves: Object.fromEntries(saves), space: await storageEstimate(), problem: null };
  } catch (error) {
    next = { games: [], saves: {}, space: null, problem: refusalOf(error) };
  }
  // A later reading knows better.
  if (refresh === lastRefresh) useLibrary.setState(next);
}

export const savesOf = (gameId: string | null): SaveMeta[] =>
  (gameId === null ? undefined : useLibrary.getState().saves[gameId]) ?? [];

/** The save made last, automatic or not. */
export function newestOf(saves: SaveMeta[]): SaveMeta | undefined {
  return saves.reduce<SaveMeta | undefined>(
    (newest, s) => (newest === undefined || s.savedAt > newest.savedAt ? s : newest), undefined);
}

/** Does it, and reads the list again whatever happens; returns why it was not done. */
async function changing(work: () => Promise<unknown>, otherwise: Refusal = 'failed'): Promise<Refusal | null> {
  let refusal: Refusal | null = null;
  try {
    await work();
  } catch (error) {
    refusal = refusalOf(error, otherwise);
  }
  await refreshLibrary();
  return refusal;
}

export function removeSave(gameId: string, slot: Slot): Promise<Refusal | null> {
  return changing(() => deleteSave(gameId, slot));
}

/** Not for the game running in this tab, which has to be left first. */
export function removeGame(gameId: string): Promise<Refusal | null> {
  return changing(async () => {
    if (await isHeldElsewhere(gameId)) throw new OpenElsewhereError();
    await deleteGame(gameId);
  });
}

/** Checks the file and gets it ready to be stored; touches nothing. Throws `SaveError`. */
export async function readFile(file: Blob): Promise<PackedWorld> {
  const { client } = await startSimulation((c) => c.load(file));
  try {
    return await client.pack();
  } finally {
    client.close();
  }
}

/** Adds the world to the games, all or nothing. */
export function addGame(name: string, packed: PackedWorld): Promise<Refusal | null> {
  return changing(async () => {
    const { id } = await createGame(name);
    try {
      await writePacked(id, 'auto', packed, '');
    } catch (error) {
      await deleteGame(id).catch(() => {});
      throw error;
    }
  }, 'saveFailed');
}

/** Has the browser download the file. */
export function download(data: BlobPart, gameName: string, dateIso: string): void {
  const file = packedFile(data, `${gameName} ${dateIso}`);
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  // The download has its own hold on the data only once it has started.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Just as it is stored, so that even a save this version cannot read can be kept. */
export async function exportSave(game: GameMeta, save: SaveMeta): Promise<Refusal | null> {
  try {
    download(await readPacked(game.id, save.slot), game.name, save.dateIso);
    return null;
  } catch (error) {
    return refusalOf(error, 'failed');
  }
}
