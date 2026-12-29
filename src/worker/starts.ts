/** How a player can start, for the interface to show before there is a world to ask. */
import bargain from '../datapacks/fittizio-it/bargain.json';
import character from '../datapacks/fittizio-it/creation.json';
import { relationsAndFamilies } from '../datapacks/fittizio-it/families';
import founder from '../datapacks/fittizio-it/founder.json';
import holding from '../datapacks/fittizio-it/holding.json';
import publicLife from '../datapacks/fittizio-it/publicLife.json';
import search from '../datapacks/fittizio-it/search.json';
import params, { lifestyles, starts } from '../datapacks/fittizio-it/params.json';
import traits from '../datapacks/fittizio-it/traits.json';
import type { CreationParams, ReadyCharacter, TraitDef } from '../engine/characterPack';
import { checkCharacter, NAME_LENGTH, previewCharacter, readyCharacter } from '../engine/creation';
import type { CharacterPreview, CreationProblem } from '../engine/creation';
import type { Params } from '../engine/datapack';
import type { Cents, PlayerSetup, StartId } from '../engine/types';

export interface StartOption {
  start: PlayerSetup['start'];
  cash: Cents;
  salaryM: Cents;
  livingM: Cents;
}

/** Poorest first. */
export const START_OPTIONS: StartOption[] = (['modest', 'medium', 'large'] as const).map((start) => ({
  start,
  cash: starts[start].cash,
  salaryM: starts[start].salary,
  livingM: lifestyles[starts[start].lifestyle]!,
}));

/** The numbers a new game begins with, as they are written: the worker checks them, and the page has no need to. */
const creation = character.creation as unknown as CreationParams;
const numbers = { ...params, founder, traits: traits.params, creation, study: character.study, ...relationsAndFamilies, holding, search, publicLife, bargain } as unknown as Params;
/** Every trait there is, in the order in which they are shown; those with no opposite are not to be chosen. */
export const TRAITS: readonly TraitDef[] = traits.catalogue as unknown as TraitDef[];
/** Where a character may come from: they choose the index. */
export const PLACES: readonly string[] = creation.places;
/** From what age each level of studies may be chosen, and what it costs; what each family gives. */
export const { schools: SCHOOLS, families: FAMILIES, traits: HOW_MANY_TRAITS } = creation;
/** Of a player at the start; the engine refuses any other. */
export const AGE = { min: creation.age[0], max: creation.age[1] };
/** Whether the parents of somebody of that age are alive on the first day: how much older they are is drawn with the world. */
export function parentsOf(age: number): 'alive' | 'maybe' | 'gone' {
  const { olderBy: [least, most], rememberedFrom } = creation.parents;
  return age + most < rememberedFrom ? 'alive' : age + least >= rememberedFrom ? 'gone' : 'maybe';
}
/** The most characters of a first name, and of a surname. */
export { NAME_LENGTH };
/** The character written for each ready start, grown up; the face is another each time. */
export const READY: Record<StartId, ReadyCharacter> = creation.ready;
/** The same at that age: below 23 there is no degree yet. */
export const readyFor = (start: StartId, age: number): ReadyCharacter => readyCharacter(numbers, start, age);

/** What the player would be on the first day, for the card that grows at each step: the same rule that makes them. */
export const previewOf = (setup: PlayerSetup): CharacterPreview => previewCharacter(numbers, TRAITS, setup);
/** Why the game may not begin like that; empty if it may. */
export const problemsOf = (setup: PlayerSetup): CreationProblem[] => checkCharacter(numbers, TRAITS, setup);
