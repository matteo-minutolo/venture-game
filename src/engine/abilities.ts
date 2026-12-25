/**
 * The five abilities of a person, each with what they can do today and how far they may
 * go: where they come from, how they grow and how they fade. Of whoever has no career they
 * are worked out from the seed, their id and that of their family, and take no room in a
 * save; from the first post on they are written in the person (see `startCareer`). In a
 * game begun before abilities were five each person has one value for all of them, for ever.
 */
import { yearsBetween } from './calendar';
import type { ByAge } from './datapack';
import { hash01 } from './rng';
import { ABILITIES, SCHOOL_LEVELS } from './types';
import type { Ability, ExecArea, Id, Person, Schooling, World } from './types';

/** Both 0..1, `now` never above `max`; hidden. */
export interface Abilities {
  now: number;
  max: number;
}

export interface Origin extends Schooling {
  inclination: Ability;
}

/** Keep these draws apart from the others that start from an id: where somebody comes from, and their five abilities. */
const ORIGIN_DRAW = 10, ABILITY_DRAW = 11;
/** Which draw of the origin is which. */
const FAMILY = 0, OWN_LEVEL = 1, FIELD = 2, INCLINATION = 3;

/** A normal of mean 0 and spread 1 from the seed: the same whenever it is asked for. */
function normalOf(w: World, id: Id, draw: number, index: number): number {
  const u = 1 - hash01(w.seed, id, draw, index, 0); // (0,1], so the logarithm is finite
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * hash01(w.seed, id, draw, index, 1));
}

/** The part of 1 that lies below `x` in a normal, within a ten-millionth (Abramowitz and Stegun, 26.2.17). */
function below(x: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const tail = Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI)
    * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return x > 0 ? 1 - tail : tail;
}

/** What a whole family has in common; nothing for the player, who starts the same in every world. */
const familyPart = (w: World, person: Person) => (person.isPlayer ? 0 : normalOf(w, person.familyId, ORIGIN_DRAW, FAMILY));

/** How far somebody went in their studies and in what: further, on average, in a gifted family. */
function drawnSchooling(w: World, person: Person): Schooling {
  const { levels, familyOnLevel } = w.pack.params.abilities.birth;
  const drive = familyOnLevel * familyPart(w, person) + normalOf(w, person.id, ORIGIN_DRAW, OWN_LEVEL);
  let rank = below(drive / Math.sqrt(1 + familyOnLevel ** 2));
  // The last level takes whatever is left.
  const level = SCHOOL_LEVELS.slice(0, -1).find((one) => (rank -= levels[one]) < 0) ?? SCHOOL_LEVELS.at(-1)!;
  return { level, field: pickOf(ABILITIES, hash01(w.seed, person.id, ORIGIN_DRAW, FIELD)) };
}

const pickOf = <T>(items: readonly T[], u: number): T => items[Math.floor(u * items.length)]!;

/** What somebody has a gift for: often what they would study if left to themself, and it does not change if they choose otherwise. */
function inclinationOf(w: World, person: Person, drawn: Schooling): Ability {
  const u = hash01(w.seed, person.id, ORIGIN_DRAW, INCLINATION);
  // Never what the player studied: worlds would differ in what they are best at.
  if (person.isPlayer) return pickOf(ABILITIES.filter((ability) => ability !== person.schooling?.field), u);
  const { sameAsField } = w.pack.params.abilities.birth;
  return u < sameAsField ? drawn.field : pickOf(ABILITIES, (u - sameAsField) / (1 - sameAsField));
}

function originOfPerson(w: World, person: Person): Origin {
  const drawn = drawnSchooling(w, person);
  const { level, field } = person.schooling ?? drawn;
  return { level, field, inclination: inclinationOf(w, person, drawn) };
}

/** Null in a game where abilities do not grow, and for nobody. */
export function originOf(w: World, personId: Id): Origin | null {
  const person = w.persons[personId];
  return person === undefined || !w.pack.params.abilities.grows ? null : originOfPerson(w, person);
}

/** The schooling the player starts with. The steps of a character of one's own will take its place. */
export function playerOrigin(w: World): Schooling {
  const { level, field } = w.pack.params.abilities.player;
  return { level, field };
}

/** How far somebody may go in that ability from birth: a sum of what their origin gives and of a draw for it alone. */
function bornWith(w: World, person: Person, { level, field, inclination }: Origin, index: number): number {
  const { birth, player } = w.pack.params.abilities;
  const ability = ABILITIES[index]!;
  const own = person.isPlayer ? player.talent : birth.sdEach * normalOf(w, person.id, ABILITY_DRAW, index);
  const sum = birth.mean + birth.sdFamily * familyPart(w, person) + own + birth.general[level]
    + (ability === field ? birth.field[level] : 0) + (ability === inclination ? birth.inclination : 0);
  const [least, most] = birth.range;
  return Math.min(most, Math.max(least, sum));
}

/** The value of a table at an age, by straight lines. */
function atAge(points: ByAge, age: number): number {
  const next = points.findIndex(([from]) => from > age);
  if (next === 0) return points[0]![1];
  if (next === -1) return points.at(-1)![1];
  const [[fromAge, from], [toAge, to]] = [points[next - 1]!, points[next]!];
  return from + (to - from) * (age - fromAge) / (toAge - fromAge);
}

/**
 * What somebody without a career can do at their age: the years have brought them so far
 * towards what they were born with, and studies some of the rest at once, which the years
 * would have brought anyway. Late in life the distance left narrows, then ability falls.
 */
function withoutCareer(w: World, person: Person, index: number): Abilities {
  const { byAge, schoolAhead, schoolAheadUntil: [full, none], fieldAhead, ...late } = w.pack.params.abilities;
  const origin = originOfPerson(w, person);
  const born = bornWith(w, person, origin, index);
  const age = yearsBetween(person.birthDay, w.day);
  const missing = 1 - atAge(byAge, age);
  const lasts = Math.min(1, Math.max(0, (none - age) / (none - full)));
  const inField = ABILITIES[index] === origin.field ? 1 - fieldAhead * lasts : 1;
  const grown = born * (1 - missing * (1 - schoolAhead[origin.level] * lasts) * inField);
  const max = grown + (born - grown) * (1 - late.narrowY) ** Math.max(0, age - late.narrowFromAge);
  return { now: grown * (1 - late.fallY) ** Math.max(0, age - late.fallFromAge), max };
}

/** Those of somebody average for nobody. */
export function abilityOf(w: World, personId: Id | null, ability: Ability): Abilities {
  const person = personId === null ? undefined : w.persons[personId];
  if (person === undefined) return { now: averageAbility(w), max: averageAbility(w) };
  if (person.flat !== undefined) return { now: person.flat, max: person.flat };
  const index = ABILITIES.indexOf(ability);
  const { abilities } = person;
  if (abilities === undefined) return withoutCareer(w, person, index);
  return { now: abilities[index]!, max: abilities[ABILITIES.length + index]! };
}

/** The ability that a post asks for. */
export function abilityFor(post: ExecArea | 'ceo'): Ability {
  return post === 'ceo' ? 'lead' : post;
}

/** The five potentials somebody is born with, before age or a career has told on them. */
export function bornPotential(w: World, personId: Id): number[] {
  const person = w.persons[personId];
  if (person === undefined) throw new Error(`unknown person ${personId}`);
  if (person.flat !== undefined) return ABILITIES.map(() => person.flat!);
  const origin = originOfPerson(w, person);
  return ABILITIES.map((_, index) => bornWith(w, person, origin, index));
}

const inTenThousandths = (x: number) => Math.round(x * 10_000) / 10_000;

/**
 * Writes down what so far was worked out: from the first post, or the first success. Once;
 * and never for somebody of a game where abilities do not grow.
 */
export function startCareer(w: World, personId: Id): void {
  const person = w.persons[personId];
  if (person === undefined || person.flat !== undefined || person.abilities !== undefined) return;
  const all = ABILITIES.map((_, index) => withoutCareer(w, person, index));
  person.abilities = [...all.map(({ now }) => now), ...all.map(({ max }) => max)].map(inTenThousandths);
}

/** The ability that neither helps nor holds back a company. */
export function averageAbility(w: World): number {
  return w.pack.params.abilities.centre;
}

/** Closes that part of the distance between what they can do and how far they may go. */
// STUB Task 5
export const learn: (w: World, personId: Id, ability: Ability, part: number) => void = () => {};

/** Whether the potential was raised. */
// STUB Task 5
export const raisePotential: (w: World, personId: Id, ability: Ability) => boolean = () => false;

/** Each 1 January, before the year of fame: growing elsewhere, narrowing, fading. */
// STUB Task 5
export const stepAbilitiesYear: (w: World) => void = () => {};
