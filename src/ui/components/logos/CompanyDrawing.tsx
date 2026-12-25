import { memo } from 'react';
import type { SavedShape } from '../../../engine/types';
import type { LayeredLogo } from '../../../logos/v2/model';
import { readSavedLogo } from '../../../logos/v2/save';
import { GeneratedMark } from './GeneratedMark';
import { LayeredMark } from './LayeredMark';

/** Each is read once, however many rows show it: null for one that cannot be read. */
const read = new WeakMap<SavedShape, LayeredLogo | null>();
function readOnce(saved: SavedShape): LayeredLogo | null {
  let logo = read.get(saved);
  if (logo === undefined) read.set(saved, logo = readSavedLogo(saved));
  return logo;
}

interface Props {
  seed: number;
  companyId: number;
  name: string;
  sector: string;
  version: number;
  size: number;
  /** The logo the player has given it, as it is saved. */
  saved?: SavedShape;
}

/** The logo of a company of the game: the player's own if it can be read, or else the automatic one. */
export const CompanyDrawing = memo(function CompanyDrawing({ saved, ...company }: Props) {
  const own = saved === undefined ? null : readOnce(saved);
  return own === null ? <GeneratedMark {...company} /> : <LayeredMark logo={own} size={company.size} />;
});
