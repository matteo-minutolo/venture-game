/**
 * The character of the player, as they choose it in five steps: what comes of the choices, and why some do not go together.
 * `previewCharacter` and `addPlayer` (player.ts) are one rule: what is shown before is what there is after. Nothing here
 * knows of a world, nor of luck: the same choices give the same character in every game.
 */
/* eslint-disable @typescript-eslint/no-unused-vars -- until the stubs have their rules */
import type { TraitDef } from './characterPack';
import type { Params } from './datapack';
import { ABILITIES } from './types';
import type { Ability, CharacterCommand, Cents, CommandResult, Id, PlayerSetup, SchoolLevel, TraitId, World } from './types';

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

/**
 * What the player would be on the first day. To be asked only of what `checkCharacter` finds nothing wrong with; of anything else it is
 * as near as can be, for the card that grows at each step. STUB of Task 7: money, fame and contacts of the family; the stars are not worked out.
 */
export function previewCharacter(params: Params, _traits: readonly TraitDef[], { start, character }: PlayerSetup): CharacterPreview {
  const { ready, families, schools } = params.creation;
  const { family, schooling } = character ?? ready[start];
  const { cash, salary, lifestyle, fameStars, contacts, points } = families[family];
  return {
    abilities: ABILITIES.map((ability) => ({ ability, at: 1, upTo: 1 })),
    fameStars, cash: Math.max(0, cash - schools[schooling.level].cost), salaryM: salary, livingM: params.lifestyles[lifestyle], contacts,
    difficulty: 'normal', points,
  };
}

/** Everything that is wrong with it, in the order of the five steps; empty if the game may begin. STUB of Task 7: never anything. */
export function checkCharacter(_params: Params, _traits: readonly TraitDef[], _setup: PlayerSetup): CreationProblem[] {
  return [];
}

/**
 * In a game begun before characters, as long as the player has not chosen: the pairs they choose from, and how many traits at least and at
 * most. It can wait for ever. Null in every other case.
 */
export function characterToChoose(w: World): { pairs: [TraitId, TraitId][]; howMany: [number, number] } | null {
  const me = w.playerId === null ? undefined : w.persons[w.playerId];
  if (w.pack.params.traits.reach === 'world' || me === undefined || me.traits !== undefined) return null;
  const { traits } = w.pack;
  const pairs = traits.flatMap(({ id, opposite }, i): [TraitId, TraitId][] =>
    (opposite !== null && traits.findIndex((other) => other.id === opposite) > i ? [[id, opposite]] : []));
  return { pairs, howMany: [...w.pack.params.creation.traits] };
}

/** Gives the player of such a game a face and traits, and leaves their abilities alone. STUB of Task 7: refuses. */
export function chooseCharacter(_w: World, _playerId: Id, _cmd: CharacterCommand): CommandResult {
  return { ok: false, error: 'notAllowed' };
}
