import { useEffect, useReducer, useState } from 'react';
import { stylesIn } from '../../../logos/v2/library';
import type { LayeredLogo } from '../../../logos/v2/model';
import { hasPack, loadPacks } from '../../../logos/v2/packs';

/** Pauses before trying again to load drawings that did not come. */
const AGAIN_MS = [1000, 4000, 15_000];

export type DrawingsState = 'ready' | 'waiting' | 'failed';

/** Loads the drawings a logo needs, and says how it stands. Without a network they are asked for again, less and less often. */
export function useDrawingsState(logo: LayeredLogo): DrawingsState {
  const styles = stylesIn(logo).join();
  const [, again] = useReducer((n: number) => n + 1, 0);
  const [failed, setFailed] = useState('');
  const ready = styles === '' || styles.split(',').every(hasPack);
  useEffect(() => {
    if (ready) return undefined;
    let isGone = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = (attempt: number) => {
      loadPacks(styles.split(',')).then(() => { if (!isGone) { setFailed(''); again(); } }, () => {
        if (isGone) return;
        setFailed(styles);
        if (attempt < AGAIN_MS.length) timer = setTimeout(() => load(attempt + 1), AGAIN_MS[attempt]);
      });
    };
    load(0);
    return () => { isGone = true; clearTimeout(timer); };
  }, [styles, ready]);
  return ready ? 'ready' : failed === styles ? 'failed' : 'waiting';
}
export const useDrawings = (logo: LayeredLogo): boolean => useDrawingsState(logo) === 'ready';
