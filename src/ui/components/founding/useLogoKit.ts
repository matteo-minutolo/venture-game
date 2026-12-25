/** What makes and draws the logos: a part of the game of its own, loaded the first time it is needed. */
import { useEffect, useState } from 'react';
import type { generateLogo } from '../../../logos/v2/generate';
import type { saveLogo } from '../../../logos/v2/save';
import { loadUntilHere } from '../again';
import type { LayeredMark } from '../logos/LayeredMark';

export interface LogoKit {
  generateLogo: typeof generateLogo;
  saveLogo: typeof saveLogo;
  LayeredMark: typeof LayeredMark;
}

let kit: LogoKit | null = null;
const load = async () => {
  const [generate, save, mark] = await Promise.all([
    import('../../../logos/v2/generate'), import('../../../logos/v2/save'), import('../logos/LayeredMark'),
  ]);
  kit = { generateLogo: generate.generateLogo, saveLogo: save.saveLogo, LayeredMark: mark.LayeredMark };
};

/** `kit` is null until it is here; without a network it is asked for until it comes. */
export function useLogoKit(): { kit: LogoKit | null; failed: boolean } {
  const [found, setFound] = useState(kit);
  const [failed, setFailed] = useState(false);
  useEffect(() => (kit === null ? loadUntilHere(load, () => setFound(kit), () => setFailed(true)) : setFound(kit)), []);
  return { kit: found, failed: failed && found === null };
}
