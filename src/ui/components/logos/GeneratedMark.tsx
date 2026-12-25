import { memo, useEffect, useReducer, useRef } from 'react';
import { companyLogo, knownLogo } from '../../../logos/v2/generate';
import { LayeredMark } from './LayeredMark';
import { hasTime, now, soonSeen } from './slices';

interface Props {
  /** The seed of the world. */
  seed: number;
  companyId: number;
  name: string;
  sector: string;
  /** The generator the game was started with: see `born.ts`. */
  version: number;
  size: number;
  /** What it says to who cannot see it. Leave it out beside the name of the company. */
  label?: string;
}

/** The logo of a company nobody has drawn one for. A list of hundreds fills up a few at a time, without holding the page. */
export const GeneratedMark = memo(function GeneratedMark({ seed, companyId, name, sector, version, size, label = '' }: Props) {
  const [, again] = useReducer((n: number) => n + 1, 0);
  const place = useRef<HTMLSpanElement>(null);
  const logo = knownLogo(seed, companyId, name, sector, version) ?? (hasTime() ? now(() => companyLogo(seed, companyId, name, sector, version)) : null);
  const isWaiting = logo === null;
  useEffect(() => (isWaiting ? soonSeen(place.current, () => { companyLogo(seed, companyId, name, sector, version); }, again) : undefined), [isWaiting, seed, companyId, name, sector, version]);
  if (logo === null) return <span ref={place} className="layered-mark waiting" style={{ width: size, height: size }} role={label === '' ? undefined : 'img'} aria-label={label === '' ? undefined : label} />;
  return <LayeredMark logo={logo} size={size} label={label} />;
});
