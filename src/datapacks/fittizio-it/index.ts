/**
 * The fictional Italian world: raw data only. Pass it through `loadDataPack`
 * (engine) before use.
 */
import bargain from './bargain.json';
import character from './creation.json';
import { relationsAndFamilies } from './families';
import founder from './founder.json';
import estateEvents from './estateEvents.json';
import estateEventTexts from './estateEventTexts.json';
import familyEvents from './familyEvents.json';
import familyEventTexts from './familyEventTexts.json';
import holding from './holding.json';
import houseEvents from './houseEvents.json';
import publicEvents from './publicEvents.json';
import publicEventTexts from './publicEventTexts.json';
import houseEventTexts from './houseEventTexts.json';
import holdingEvents from './holdingEvents.json';
import holdingEventTexts from './holdingEventTexts.json';
import lifeEvents from './lifeEvents.json';
import lifeEventTexts from './lifeEventTexts.json';
import names from './names.json';
import params from './params.json';
import profiles from './profiles.json';
import publicLife from './publicLife.json';
import search from './search.json';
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
export const rawFittizioItLifeEventTexts: unknown = { ...lifeEventTexts, ...familyEventTexts, ...holdingEventTexts, ...estateEventTexts, ...houseEventTexts, ...publicEventTexts };

export const rawFittizioIt = {
  id: 'fittizio-it',
  country: 'IT',
  currency: 'EUR',
  sectors,
  names,
  // The numbers of who founds a company have a file of their own; so have those of characters and studies, those of relations and of life events, and those of families and of holdings, provisional until they are tuned.
  params: { ...params, founder, traits: traits.params, creation: character.creation, study: character.study, ...relationsAndFamilies, holding, search, publicLife, bargain },
  setbacks,
  traits: traits.catalogue,
  // Those of a family after the others, those of a group after them, and so on: which of them comes is drawn by its place.
  lifeEvents: [...lifeEvents, ...familyEvents, ...holdingEvents, ...estateEvents, ...houseEvents, ...publicEvents],
};
