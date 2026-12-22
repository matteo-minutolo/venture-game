import { useEffect, useLayoutEffect, useRef } from 'react';
import type { RefObject } from 'react';
import type { KeptScroll } from './store';

/**
 * Puts a list back where it was left, as long as it shows the same rows (`rowsKey`),
 * and remembers the place on the way out. When the choice of rows changes, the list
 * goes back to its top. Returns where the list starts from.
 */
export function useKeptScroll(
  scroller: RefObject<HTMLElement>,
  rowsKey: string,
  kept: KeptScroll | undefined,
  onLeave: ((scroll: KeptScroll) => void) | undefined,
): number {
  const start = useRef(kept?.key === rowsKey ? kept.top : 0).current;

  const latest = useRef({ rowsKey, onLeave });
  latest.current = { rowsKey, onLeave };
  useLayoutEffect(() => {
    const element = scroller.current;
    if (element === null) return;
    element.scrollTop = start;
    return () => latest.current.onLeave?.({ key: latest.current.rowsKey, top: element.scrollTop });
  }, [scroller, start]);

  const shown = useRef(rowsKey);
  useEffect(() => {
    if (shown.current !== rowsKey) scroller.current?.scrollTo(0, 0);
    shown.current = rowsKey;
  }, [scroller, rowsKey]);

  return start;
}
