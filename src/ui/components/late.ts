/** Parts of the game that are loaded the first time something on show needs them, and asked for again until they come. */
import { useEffect, useSyncExternalStore } from 'react';
import { loadUntilHere } from './again';

export interface Late<T> {
  /** Null until it is here. */
  (): T | null;
  /** Loads it without waiting to be shown. */
  load(): Promise<void>;
}

export function late<T>(fetch: () => Promise<T>): Late<T> {
  let found: T | null = null;
  let stop: (() => void) | null = null;
  const watchers = new Set<() => void>();
  const watch = (tell: () => void) => {
    watchers.add(tell);
    return () => {
      watchers.delete(tell);
      if (watchers.size > 0) return;
      // With nothing on show that needs it there is no need of it.
      stop?.();
      stop = null;
    };
  };
  const load = async () => { found = await fetch(); };
  function useLate(): T | null {
    const now = useSyncExternalStore(watch, () => found);
    useEffect(() => {
      if (found === null) stop ??= loadUntilHere(load, () => { for (const tell of watchers) tell(); });
    }, []);
    return now;
  }
  return Object.assign(useLate, { load });
}
