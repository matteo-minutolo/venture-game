/**
 * The five abilities of a person, each with what they can do today and how far they may
 * go: where they come from, how they grow and how they fade.
 */
import { ABILITIES } from './types';
import type { Ability, ExecArea, Id, Schooling, World } from './types';

/** Both 0..1, `now` never above `max`; hidden. */
export interface Abilities {
  now: number;
  max: number;
}

export interface Origin extends Schooling {
  inclination: Ability;
}

/** Today's one skill of somebody, or that of somebody average. */
const skillOf = (w: World, personId: Id | null) => (personId === null ? undefined : w.persons[personId]?.skill) ?? 0.5;

/** Null in a game where abilities do not grow. */
// STUB Task 2
export const originOf: (w: World, personId: Id) => Origin | null = () => null;

/** Those of somebody average for nobody. */
// STUB Task 2
export const abilityOf: (w: World, personId: Id | null, ability: Ability) => Abilities = (w, personId) => {
  const skill = skillOf(w, personId);
  return { now: skill, max: skill };
};

/** The ability that a post asks for. */
export function abilityFor(post: ExecArea | 'ceo'): Ability {
  return post === 'ceo' ? 'lead' : post;
}

/** The five potentials somebody is born with. */
// STUB Task 2
export const bornPotential: (w: World, personId: Id) => number[] = (w, personId) => ABILITIES.map(() => skillOf(w, personId));

/** Writes down what so far was worked out: from the first post, or the first success. */
// STUB Task 2
export const startCareer: (w: World, personId: Id) => void = () => {};

/** The ability that neither helps nor holds back a company. */
// STUB Task 2
export const averageAbility: (w: World) => number = () => 0.5;

/** Closes that part of the distance between what they can do and how far they may go. */
// STUB Task 5
export const learn: (w: World, personId: Id, ability: Ability, part: number) => void = () => {};

/** Whether the potential was raised. */
// STUB Task 5
export const raisePotential: (w: World, personId: Id, ability: Ability) => boolean = () => false;

/** Each 1 January, before the year of fame: growing elsewhere, narrowing, fading. */
// STUB Task 5
export const stepAbilitiesYear: (w: World) => void = () => {};
