/**
 * A choice about how the interface looks that is kept from one visit to the next:
 * in the browser's own storage where there is one, in memory otherwise (private
 * windows, storage switched off), so that it holds at least until the page is closed.
 */
import { useCallback, useState } from 'react';

const PREFIX = 'venture-game.ui.';
const inMemory = new Map<string, string>();

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(PREFIX + key) ?? inMemory.get(key) ?? null;
  } catch {
    return inMemory.get(key) ?? null;
  }
}

function write(key: string, value: string): void {
  inMemory.set(key, value);
  try {
    window.localStorage.setItem(PREFIX + key, value);
  } catch {
    // Kept in memory only.
  }
}

/** A yes-or-no choice remembered under `key`; `initial` until the player has chosen. */
export function useRememberedFlag(key: string, initial: boolean): [boolean, (value: boolean) => void] {
  const [flag, setFlag] = useState(() => {
    const saved = read(key);
    return saved === null ? initial : saved === '1';
  });
  const set = useCallback((value: boolean) => {
    write(key, value ? '1' : '0');
    setFlag(value);
  }, [key]);
  return [flag, set];
}

/** Forgets what is kept in memory; for tests. */
export function forgetRemembered(): void {
  inMemory.clear();
}
