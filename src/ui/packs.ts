/** The files of real names, for the screens: loading one, and the logos of the game on show. */
import { useEffect, useState } from 'react';
import { readLogo } from '../storage/packs';
import type { PackMeta } from '../storage/packs';
import { PackError } from '../storage/realPack';
import type { PackAnswer } from '../worker/pack.worker';

/** Reads the file and keeps it, in a worker of its own. Throws `PackError`. */
export async function loadPack(file: File): Promise<PackMeta> {
  const worker = new Worker(new URL('../worker/pack.worker.ts', import.meta.url), { type: 'module' });
  try {
    const answer = await new Promise<PackAnswer>((resolve, reject) => {
      worker.onmessage = (e: MessageEvent<PackAnswer>) => resolve(e.data);
      worker.onerror = (e) => reject(new PackError('unavailable', e.message));
      worker.postMessage(file);
    });
    if (!answer.ok) throw new PackError(answer.code, answer.detail);
    return answer.meta;
  } finally {
    worker.terminate();
    // The file may have taken the place of another with the same id.
    forgetLogos();
  }
}

/** The address of each logo read so far; null for one that is not here. */
const addresses = new Map<string, string | null>();
const beingRead = new Map<string, Promise<string | null>>();

/** To be called with no game on show: the pictures of one would vanish. */
export function forgetLogos(): void {
  for (const address of addresses.values()) if (address !== null) URL.revokeObjectURL(address);
  addresses.clear();
  beingRead.clear();
}

function addressOf(packId: string, logo: string): Promise<string | null> {
  const id = `${packId}\n${logo}`;
  const reading = beingRead.get(id) ?? readLogo(packId, logo).then(
    (picture) => (picture === null ? null : URL.createObjectURL(picture)),
    // Without storage there are the initials.
    () => null,
  ).then((address) => {
    addresses.set(id, address);
    return address;
  });
  beingRead.set(id, reading);
  return reading;
}

/** The address of a logo; undefined until it is known, and null if there is none to show. */
export function useLogo(packId: string | null, logo: string | null): string | null | undefined {
  const [, setRead] = useState<string | null>(null);
  const id = packId === null || logo === null ? null : `${packId}\n${logo}`;
  useEffect(() => {
    if (packId === null || logo === null || addresses.has(`${packId}\n${logo}`)) return;
    let current = true;
    void addressOf(packId, logo).then(() => current && setRead(`${packId}\n${logo}`));
    return () => {
      current = false;
    };
  }, [packId, logo]);
  return id === null ? null : addresses.get(id);
}
