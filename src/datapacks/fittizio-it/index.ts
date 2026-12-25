/**
 * The fictional Italian world: raw data only. Pass it through `loadDataPack`
 * (engine) before use.
 */
import founder from './founder.json';
import names from './names.json';
import params from './params.json';
import profiles from './profiles.json';
import sectors from './sectors.json';
import setbacks from './setbacks.json';
import setbackTexts from './setbackTexts.json';

/**
 * What its companies do, and where: words for their pages, kept apart from the
 * world. Pass them through `loadProfileContent` (engine) before use.
 */
export const rawFittizioItProfiles: unknown = profiles;

/** What the setbacks say, apart from the world too: `loadSetbackTexts` (engine) checks them. */
export const rawFittizioItSetbackTexts: unknown = setbackTexts;

export const rawFittizioIt = {
  id: 'fittizio-it',
  country: 'IT',
  currency: 'EUR',
  sectors,
  names,
  // The numbers of who founds a company have a file of their own: provisional, nobody has tuned them.
  params: { ...params, founder },
  setbacks,
};
