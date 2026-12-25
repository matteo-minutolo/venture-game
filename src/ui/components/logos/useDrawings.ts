import { useEffect, useReducer, useState } from 'react';
import { stylesIn } from '../../../logos/v2/library';
import type { LayeredLogo } from '../../../logos/v2/model';
import { hasPack, loadPacks } from '../../../logos/v2/packs';
import { loadUntilHere } from '../again';

export type DrawingsState = 'ready' | 'waiting' | 'failed';

/** Loads the drawings a logo needs, and says how it stands. Without a network they are asked for until they come. */
export function useDrawingsState(logo: LayeredLogo): DrawingsState {
  const styles = stylesIn(logo).join();
  const [, again] = useReducer((n: number) => n + 1, 0);
  const [failed, setFailed] = useState('');
  const ready = styles === '' || styles.split(',').every(hasPack);
  useEffect(() => {
    if (ready) return undefined;
    return loadUntilHere(() => loadPacks(styles.split(',')), () => { setFailed(''); again(); }, () => setFailed(styles));
  }, [styles, ready]);
  return ready ? 'ready' : failed === styles ? 'failed' : 'waiting';
}
export const useDrawings = (logo: LayeredLogo): boolean => useDrawingsState(logo) === 'ready';
