/**
 * The fictional Italian world: raw data only. Pass it through `loadDataPack`
 * (engine) before use.
 */
import character from './creation.json';
import founder from './founder.json';
import lifeEvents from './lifeEvents.json';
import lifeEventTexts from './lifeEventTexts.json';
import names from './names.json';
import params from './params.json';
import profiles from './profiles.json';
import relations from './relations.json';
import sectors from './sectors.json';
import setbacks from './setbacks.json';
import setbackTexts from './setbackTexts.json';
import traits from './traits.json';
import traitTexts from './traitTexts.json';

/**
 * What its companies do, and where: words for their pages, kept apart from the
 * world. Pass them through `loadProfileContent` (engine) before use.
 */
export const rawFittizioItProfiles: unknown = profiles;

/** What the setbacks say, apart from the world too: `loadSetbackTexts` (engine) checks them. */
export const rawFittizioItSetbackTexts: unknown = setbackTexts;

/** What the traits are called, and what they give and cost: `loadTraitTexts` (engine) checks them. */
export const rawFittizioItTraitTexts: unknown = traitTexts;

/** What the life events say: `loadLifeCardTexts` (engine) checks them. */
export const rawFittizioItLifeEventTexts: unknown = lifeEventTexts;

export const rawFittizioIt = {
  id: 'fittizio-it',
  country: 'IT',
  currency: 'EUR',
  sectors,
  names,
  // The numbers of who founds a company have a file of their own; so have those of characters and studies, and those of relations and of life events, provisional until they are tuned.
  params: { ...params, founder, traits: traits.params, creation: character.creation, study: character.study, ...relations },
  setbacks,
  traits: traits.catalogue,
  lifeEvents,
};
