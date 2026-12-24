import { useEffect, useReducer } from 'react';
import { stylesIn } from '../../../logos/v2/library';
import type { LayeredLogo } from '../../../logos/v2/model';
import { hasPack, loadPacks } from '../../../logos/v2/packs';

/** Loads the drawings a logo needs, and says when they are there. A failed load is tried again the next time. */
export function useDrawings(logo: LayeredLogo): boolean {
  const styles = stylesIn(logo).join();
  const [, again] = useReducer((n: number) => n + 1, 0);
  const ready = styles === '' || styles.split(',').every(hasPack);
  useEffect(() => {
    if (ready) return undefined;
    let isGone = false;
    loadPacks(styles.split(',')).then(() => { if (!isGone) again(); }, () => {});
    return () => { isGone = true; };
  }, [styles, ready]);
  return ready;
}
