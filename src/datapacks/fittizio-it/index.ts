/**
 * The fictional Italian world: raw data only. Pass it through `loadDataPack`
 * (engine) before use.
 */
import names from './names.json';
import params from './params.json';
import profiles from './profiles.json';
import sectors from './sectors.json';
import setbacks from './setbacks.json';

/**
 * What its companies do, and where: words for their pages, kept apart from the
 * world. Pass them through `loadProfileContent` (engine) before use.
 */
export const rawFittizioItProfiles: unknown = profiles;

export const rawFittizioIt = {
  id: 'fittizio-it',
  country: 'IT',
  currency: 'EUR',
  sectors,
  names,
  params,
  setbacks,
};
