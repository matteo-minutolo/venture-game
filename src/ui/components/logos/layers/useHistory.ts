import { useCallback, useRef, useState } from 'react';

interface History<T> { past: T[]; now: T; future: T[] }
const KEPT = 100;
/** Changes of the same kind this close to one another are undone together. */
const TOGETHER_MS = 900;
/** A drag is one change, however long the hand stays still in it. */
export const GESTURE = 'gesture-';

/** A value that can be brought back and forth. Changes with the same `tag` in a row count as one. */
export function useHistory<T>(start: () => T) {
  const [state, setState] = useState<History<T>>(() => ({ past: [], now: start(), future: [] }));
  const last = useRef<{ tag: string; at: number } | null>(null);

  const change = useCallback((next: T | ((now: T) => T), tag?: string) => {
    const at = performance.now();
    const joined = tag !== undefined && last.current?.tag === tag && (tag.startsWith(GESTURE) || at - last.current.at < TOGETHER_MS);
    last.current = tag === undefined ? null : { tag, at };
    setState(({ past, now, future }) => {
      const value = typeof next === 'function' ? (next as (now: T) => T)(now) : next;
      if (value === now) return { past, now, future };
      return { past: joined ? past : [...past, now].slice(-KEPT), now: value, future: [] };
    });
  }, []);
  const undo = useCallback(() => {
    last.current = null;
    setState(({ past, now, future }) => (past.length === 0 ? { past, now, future } : { past: past.slice(0, -1), now: past.at(-1)!, future: [now, ...future] }));
  }, []);
  const redo = useCallback(() => {
    last.current = null;
    setState(({ past, now, future }) => (future.length === 0 ? { past, now, future } : { past: [...past, now], now: future[0]!, future: future.slice(1) }));
  }, []);
  return { value: state.now, change, undo, redo, canUndo: state.past.length > 0, canRedo: state.future.length > 0 };
}
