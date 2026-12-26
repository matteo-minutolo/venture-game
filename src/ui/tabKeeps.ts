/** Something half done that must outlive a reload of the page: kept for as long as the tab is open, and lost without harm. */
export function tabKeeps<T>(name: string, version: number) {
  return {
    put(value: T): void {
      try {
        sessionStorage.setItem(name, JSON.stringify({ version, value }));
      } catch {
        // The browser keeps nothing: it is still there until the page is left.
      }
    },
    /** Null if there is none, or if it was kept by a game that wrote it in another way. */
    get(): T | null {
      try {
        const found = JSON.parse(sessionStorage.getItem(name) ?? 'null') as { version: number; value: T } | null;
        return found !== null && found.version === version ? found.value : null;
      } catch {
        return null;
      }
    },
    drop(): void {
      try {
        sessionStorage.removeItem(name);
      } catch {
        // There is nothing to drop.
      }
    },
  };
}

/** What a new game is being made of: the world, and the character with every step back they may take. */
export const newGameKeeps = tabKeeps<{ name: string; seed: string; mode: string }>('new-game', 1);
/** Read and written by the steps, which know what it is. */
export const characterKeeps = tabKeeps<unknown>('creation-draft', 1);
