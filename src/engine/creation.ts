/**
 * The character of the player, as they choose it in five steps: what comes of the choices, and why some do not go together.
 * `previewCharacter` and `addPlayer` (player.ts) are one rule: what is shown before is what there is after. Nothing here
 * knows of a world, nor of luck: the same choices give the same character in every game.
 */
import { chosenAbilities } from './abilities';
import type { Abilities } from './abilities';
import type { ReadyCharacter, TraitDef } from './characterPack';
import { setExtra } from './columns';
import type { Params } from './datapack';
import { isLook } from './looks';
import { pairsToChoose } from './traits';
import { ABILITIES, SCHOOL_LEVELS } from './types';
import type {
  Ability, CharacterCommand, CharacterOrigin, Cents, CommandResult, Id, PlayerSetup, Schooling, SchoolLevel, StartId, TraitId, World,
} from './types';

/** The most characters of a first name, and of a surname. */
export const NAME_LENGTH = 30;

export type Difficulty = 'hard' | 'normal' | 'easy';

export interface CharacterPreview {
  /** The five, in the order of `ABILITIES`: by half stars, as the player will see their own on the first day. */
  abilities: { ability: Ability; at: number; upTo: number }[];
  fameStars: number;
  /** What is left of the money of the family once studies are paid. */
  cash: Cents;
  salaryM: Cents;
  livingM: Cents;
  contacts: number;
  difficulty: Difficulty;
  /** Behind the word: kept in `CharacterOrigin`, never shown. */
  points: number;
}

/** Why somebody cannot be created like that, one for each thing that is wrong; the words are in the interface. */
export type CreationProblem =
  | { why: 'name' | 'sex' | 'place' | 'look' }
  | { why: 'age'; least: number; most: number }
  /** For those studies, at that age. */
  | { why: 'tooYoung'; level: SchoolLevel; minAge: number }
  /** The studies cost more than the family has. */
  | { why: 'cannotPay'; level: SchoolLevel; cost: Cents; cash: Cents }
  /** A family with a trade that names none, or one without that names it. */
  | { why: 'trade' }
  | { why: 'howManyTraits'; least: number; most: number }
  | { why: 'opposites'; traits: [TraitId, TraitId] }
  /** One there is not, that only life gives, or that is there twice. */
  | { why: 'trait'; id: TraitId };

/** What of a choice of traits is not right. */
export type TraitsProblem = 'howMany' | 'unknown' | 'lifeOnly' | 'twice' | 'opposites';

/** What is wrong with traits somebody has chosen, `least` to `most` of them; null if they go together. */
export function chosenTraitsProblem(catalogue: readonly TraitDef[], [least, most]: [number, number], chosen: readonly TraitId[]): TraitsProblem | null {
  if (chosen.length < least || chosen.length > most) return 'howMany';
  const defs = chosen.map((id) => catalogue.find((one) => one.id === id));
  if (defs.includes(undefined)) return 'unknown';
  if (defs.some((def) => def!.opposite === null)) return 'lifeOnly';
  if (new Set(chosen).size < chosen.length) return 'twice';
  return defs.some((def) => chosen.includes(def!.opposite!)) ? 'opposites' : null;
}

/** The character written for a start, at that age: whoever is too young for its studies has got as far as they could. */
export function readyCharacter({ creation: { ready, schools } }: Params, start: StartId, age: number): ReadyCharacter {
  const one = ready[start];
  const { level, field } = one.schooling;
  const reached = SCHOOL_LEVELS.slice(0, SCHOOL_LEVELS.indexOf(level) + 1).filter((each) => age >= schools[each].minAge).at(-1);
  return { ...one, schooling: { level: reached ?? 'basic', field } };
}

/** All that comes of the choices, exactly: what `addPlayer` writes, and the card shows in stars. */
export interface Character {
  schooling: Schooling;
  /** In the order of the catalogue, whichever was chosen first. */
  traits: TraitId[];
  origin: CharacterOrigin;
  /** In the order of `ABILITIES`. */
  abilities: Abilities[];
  fameStars: number;
  /** What is left of the money of the family once studies are paid. */
  cash: Cents;
  salaryM: Cents;
  lifestyle: 0 | 1 | 2;
  contacts: number;
}

/** Of choices that do not go together it is as near as can be: at an age there is, with the traits there are. */
export function characterOf(params: Params, catalogue: readonly TraitDef[], setup: PlayerSetup): Character {
  const { families, schools, age: [youngest, oldest], pointsPerYear } = params.creation;
  const age = Math.min(oldest, Math.max(youngest, Math.floor(setup.age) || youngest));
  const { place, family, trade, schooling: { level, field }, traits } = setup.character ?? readyCharacter(params, setup.start, age);
  const { cash, salary, lifestyle, fameStars, contacts, tradeStars, points } = families[family];
  const chosen = catalogue.filter(({ id }) => traits.includes(id));
  // Beyond the age from which there is less and less to come, the years make it no easier.
  const years = Math.min(age, params.abilities.narrowFromAge) - youngest;
  return {
    schooling: { level, field },
    traits: chosen.map(({ id }) => id),
    origin: {
      family, trade, place, points: points + schools[level].points + pointsPerYear * years + chosen.reduce((sum, trait) => sum + trait.points, 0),
    },
    abilities: chosenAbilities(params, catalogue, { age, schooling: { level, field }, traits: chosen.map(({ id }) => id), trade, tradeStars }),
    fameStars, cash: Math.max(0, cash - schools[level].cost), salaryM: salary, lifestyle, contacts,
  };
}

/** 1 to 5, by halves: as the player is told what they can do. */
const inStars = (x: number) => Math.round((1 + 4 * x) * 2) / 2;

/**
 * What the player would be on the first day, for the card that grows at each step. To be relied on only where `checkCharacter` finds nothing wrong.
 */
export function previewCharacter(params: Params, traits: readonly TraitDef[], setup: PlayerSetup): CharacterPreview {
  const { abilities, fameStars, cash, salaryM, lifestyle, contacts, origin: { points } } = characterOf(params, traits, setup);
  const { hardUpTo, easyFrom } = params.creation.difficulty;
  return {
    abilities: abilities.map(({ now, max }, i) => ({ ability: ABILITIES[i]!, at: inStars(now), upTo: inStars(max) })),
    fameStars, cash, salaryM, livingM: params.lifestyles[lifestyle], contacts,
    difficulty: points <= hardUpTo ? 'hard' : points >= easyFrom ? 'easy' : 'normal', points,
  };
}

const isName = (name: string) => name.trim() !== '' && name.trim().length <= NAME_LENGTH;

/** Everything that is wrong with it, in the order of the five steps; empty if the game may begin. Throws at what the types do not allow. */
export function checkCharacter(params: Params, catalogue: readonly TraitDef[], setup: PlayerSetup): CreationProblem[] {
  const { creation: { age: [least, most], places, families, schools, traits: howMany, ready } } = params;
  const { firstName, lastName, sex, age, start, character } = setup;
  if (character === undefined && !Object.hasOwn(ready, start)) throw new RangeError(`invalid start ${start}`);
  const { place, family, trade, schooling: { level, field }, traits } = character ?? readyCharacter(params, start, age);
  if (!Object.hasOwn(families, family)) throw new RangeError(`invalid family ${family}`);
  if (!SCHOOL_LEVELS.includes(level) || !ABILITIES.includes(field)) throw new RangeError(`invalid studies ${level} ${field}`);
  if (trade !== null && !ABILITIES.includes(trade)) throw new RangeError(`invalid trade ${trade}`);

  const problems: CreationProblem[] = [];
  if (!isName(firstName) || !isName(lastName)) problems.push({ why: 'name' });
  if (sex !== 'm' && sex !== 'f') problems.push({ why: 'sex' });
  const isAge = Number.isInteger(age) && age >= least && age <= most;
  if (!isAge) problems.push({ why: 'age', least, most });
  if (places[place] === undefined) problems.push({ why: 'place' });
  // Whoever takes a ready start has the face they are born with.
  if (character !== undefined && !isLook(character.look)) problems.push({ why: 'look' });
  const { cash, tradeStars } = families[family];
  if ((tradeStars > 0) !== (trade !== null)) problems.push({ why: 'trade' });
  const { minAge, cost } = schools[level];
  if (isAge && age < minAge) problems.push({ why: 'tooYoung', level, minAge });
  if (cost > cash) problems.push({ why: 'cannotPay', level, cost, cash });
  if (traits.length < howMany[0] || traits.length > howMany[1]) problems.push({ why: 'howManyTraits', least: howMany[0], most: howMany[1] });
  for (const [i, id] of traits.entries()) {
    const opposite = catalogue.find((one) => one.id === id)?.opposite ?? null;
    if (opposite === null || traits.indexOf(id) < i) problems.push({ why: 'trait', id });
    else if (traits.indexOf(opposite) > i) problems.push({ why: 'opposites', traits: [id, opposite] });
  }
  return problems;
}

/** Of somebody, the traits that only life gives: nobody chooses them, and they stay whatever is chosen. */
const givenByLife = (w: World, traits: readonly TraitId[]) => traits.filter((id) => w.pack.traits.find((one) => one.id === id)?.opposite === null);

/**
 * In a game begun before characters, as long as the player has not chosen: the pairs they choose from, and how many traits at least and at
 * most. It can wait for ever. Null in every other case.
 */
export function characterToChoose(w: World): { pairs: [TraitId, TraitId][]; howMany: [number, number] } | null {
  const me = w.playerId === null ? undefined : w.persons[w.playerId];
  if (w.pack.params.traits.reach === 'world' || me === undefined) return null;
  const { traits = [] } = me;
  if (givenByLife(w, traits).length < traits.length) return null;
  return { pairs: pairsToChoose(w), howMany: [...w.pack.params.creation.traits] };
}

/** Gives the player of such a game a face and traits, once, and leaves their abilities alone. */
export function chooseCharacter(w: World, playerId: Id, { look, traits }: CharacterCommand): CommandResult {
  const me = w.persons[playerId];
  const choice = characterToChoose(w);
  if (me === undefined || playerId !== w.playerId || choice === null) return { ok: false, error: 'notAllowed' };
  const offered = choice.pairs.flat();
  const isSound = isLook(look) && Array.isArray(traits) && traits.every((id) => offered.includes(id))
    && chosenTraitsProblem(w.pack.traits, choice.howMany, traits) === null;
  if (!isSound) return { ok: false, error: 'invalidCharacter' };
  setExtra(me, 'look', look);
  setExtra(me, 'traits', [...w.pack.traits.filter(({ id }) => traits.includes(id)).map(({ id }) => id), ...givenByLife(w, me.traits ?? [])]);
  return { ok: true };
}
