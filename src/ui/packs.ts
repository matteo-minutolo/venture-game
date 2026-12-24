/** The real worlds kept in this browser, for the screens: loading and removing them, and the logos of the game on show. */
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { listPacks, readLogo, removePack } from '../storage/packs';
import type { PackMeta } from '../storage/packs';
import { PackError } from '../storage/realPack';
import type { FromPackWorker, ToPackWorker } from '../worker/packHandler';
import { drawLogo } from './logoPicture';

/** Reads the file and keeps it, in a worker of its own. Throws `PackError`. */
async function loadPack(file: File, onLogo: () => void): Promise<PackMeta> {
  const worker = new Worker(new URL('../worker/pack.worker.ts', import.meta.url), { type: 'module' });
  try {
    return await new Promise<PackMeta>((resolve, reject) => {
      const send = (m: ToPackWorker) => worker.postMessage(m);
      worker.onmessage = ({ data }: MessageEvent<FromPackWorker>) => {
        if (data.t === 'loaded') resolve(data.meta);
        else if (data.t === 'refused') reject(new PackError(data.code, data.detail));
        else {
          void drawLogo(data.svg).then((png) => {
            send({ t: 'drawn', id: data.id, png });
            onLogo();
          });
        }
      };
      worker.onerror = (e) => reject(new PackError('unavailable', e.message));
      send({ t: 'load', file });
    });
  } finally {
    worker.terminate();
  }
}

export interface PackShelf {
  /** Null until read. */
  packs: PackMeta[] | null;
  /** While a file is being read and checked. */
  reading: boolean;
  /** The logos drawn so far of the file being read, told now and then: thousands take a while. */
  drawn: number;
  problem: unknown;
  /** Reads the list again: another tab may have changed it. */
  refresh(): void;
  /** Loads a file, in place of `old` if given; returns the new one, or null if it was refused: then nothing has changed. */
  load(file: File, old?: PackMeta): Promise<PackMeta | null>;
  /** Returns whether it is gone. */
  remove(pack: PackMeta): Promise<boolean>;
}

/** The worlds there are, and what can be done with them. */
export function usePacks(): PackShelf {
  const [packs, setPacks] = useState<PackMeta[] | null>(null);
  const [reading, setReading] = useState(false);
  const [drawn, setDrawn] = useState(0);
  const [problem, setProblem] = useState<unknown>(null);
  // Without storage there are none; it is said to whoever loads one.
  const refresh = useCallback(() => void listPacks().then(setPacks, () => setPacks([])), []);
  useEffect(refresh, [refresh]);

  /** Does it, and reads the list again; returns whether it was done. */
  const change = async (work: () => Promise<void>): Promise<boolean> => {
    setProblem(null);
    try {
      await work();
      return true;
    } catch (error) {
      // The rest may quote the file, which is the player's own business.
      console.warn(error instanceof PackError ? error.code : error);
      setProblem(error);
      return false;
    } finally {
      forgetLogos();
      await listPacks().then(setPacks, () => {});
    }
  };
  return {
    packs,
    reading,
    drawn,
    problem,
    refresh,
    async load(file, old) {
      let loaded: PackMeta | null = null;
      setReading(true);
      setDrawn(0);
      let count = 0;
      await change(async () => {
        loaded = await loadPack(file, () => {
          count += 1;
          if (count % 50 === 0) setDrawn(count);
        });
        // One with the same id has taken its place already.
        if (old !== undefined && old.id !== loaded.id) await removePack(old.id);
      });
      setReading(false);
      return loaded;
    },
    remove: (pack) => change(() => removePack(pack.id)),
  };
}

/** The address of each logo read so far; null for one that is not here. */
const addresses = new Map<string, string | null>();
const beingRead = new Map<string, Promise<string | null>>();

/** Grows each time the logos are forgotten, so that those on show are read again. */
let edition = 0;
const watchers = new Set<() => void>();
const watch = (tell: () => void) => {
  watchers.add(tell);
  return () => void watchers.delete(tell);
};

/** After the worlds have changed: what was read of them may no longer be there. */
export function forgetLogos(): void {
  for (const address of addresses.values()) if (address !== null) URL.revokeObjectURL(address);
  addresses.clear();
  beingRead.clear();
  edition += 1;
  for (const tell of watchers) tell();
}

function addressOf(packId: string, logo: string): Promise<string | null> {
  const id = `${packId}\n${logo}`;
  const known = beingRead.get(id);
  if (known !== undefined) return known;
  const reading: Promise<string | null> = readLogo(packId, logo).then(
    (picture) => (picture === null ? null : URL.createObjectURL(picture)),
    // Without storage there are the initials.
    () => null,
  ).then((address) => {
    // Forgotten while it was being read: whoever still wants it has asked again.
    if (beingRead.get(id) === reading) addresses.set(id, address);
    return address;
  });
  beingRead.set(id, reading);
  return reading;
}

/** The address of a logo; undefined until it is known, and null if there is none to show. */
export function useLogo(packId: string | null, logo: string | null): string | null | undefined {
  const [, setRead] = useState<string | null>(null);
  const now = useSyncExternalStore(watch, () => edition);
  const id = packId === null || logo === null ? null : `${packId}\n${logo}`;
  useEffect(() => {
    if (packId === null || logo === null || addresses.has(`${packId}\n${logo}`)) return;
    let current = true;
    void addressOf(packId, logo).then(() => current && setRead(`${packId}\n${logo}\n${now}`));
    return () => {
      current = false;
    };
  }, [packId, logo, now]);
  return id === null ? null : addresses.get(id);
}
