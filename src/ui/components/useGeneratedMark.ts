/** What draws the automatic logos: a part of the game of its own, loaded the first time one is to be shown. */
import { useEffect, useSyncExternalStore } from 'react';
import type { GeneratedMark } from './logos/GeneratedMark';

type Drawer = typeof GeneratedMark;

/** Pauses before trying again when it does not come. After the last, whoever next shows a mark tries again. */
const AGAIN_MS = [1000, 4000, 15_000];

let drawer: Drawer | null = null;
let isLoading = false;
const watchers = new Set<() => void>();
const watch = (tell: () => void) => {
  watchers.add(tell);
  return () => void watchers.delete(tell);
};

function load(attempt = 0): void {
  isLoading = true;
  import('./logos/GeneratedMark').then((found) => {
    drawer = found.GeneratedMark;
    for (const tell of watchers) tell();
  }, () => {
    // Without a network the names are there all the same.
    if (attempt < AGAIN_MS.length) setTimeout(() => load(attempt + 1), AGAIN_MS[attempt]);
    else isLoading = false;
  });
}

/** Null until it is here. */
export function useGeneratedMark(): Drawer | null {
  const found = useSyncExternalStore(watch, () => drawer);
  useEffect(() => {
    if (drawer === null && !isLoading) load();
  }, []);
  return found;
}
