/** What draws the logos of the game, automatic or made by the player: a part of the game of its own, loaded the first time one is to be shown. */
import { useEffect, useSyncExternalStore } from 'react';
import { loadUntilHere } from './again';
import type { CompanyDrawing } from './logos/CompanyDrawing';

type Drawer = typeof CompanyDrawing;

let drawer: Drawer | null = null;
let stop: (() => void) | null = null;
const watchers = new Set<() => void>();
const watch = (tell: () => void) => {
  watchers.add(tell);
  return () => {
    watchers.delete(tell);
    if (watchers.size > 0) return;
    // With no mark on show there is no need of it.
    stop?.();
    stop = null;
  };
};
const load = async () => { drawer = (await import('./logos/CompanyDrawing')).CompanyDrawing; };

/** Null until it is here. Without a network the names are there all the same. */
export function useGeneratedMark(): Drawer | null {
  const found = useSyncExternalStore(watch, () => drawer);
  useEffect(() => {
    if (drawer === null) stop ??= loadUntilHere(load, () => { for (const tell of watchers) tell(); });
  }, []);
  return found;
}
