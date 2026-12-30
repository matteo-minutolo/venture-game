/**
 * The five abilities of a person, each with what they can do today and how far they may
 * go: where they come from, how they grow and how they fade. Of whoever has no career they
 * are worked out from the seed, their id and that of their family, and take no room in a
 * save; from the first post on they are written in the person (see `startCareer`). In a
 * game begun before abilities were five each person has one value for all of them, for ever.
 */
import { everyPerson, personOf, postsHeld } from './beside';
import { yearsBetween } from './calendar';
import { mentorHelp } from './bonds';
import { setExtra } from './columns';
import type { TraitDef } from './characterPack';
import type { ByAge, Params } from './datapack';
import { hash01 } from './rng';
import { natureOf } from './looks';
import { inStars, movedBy, noted } from './marks';
import type { TraitMark } from './marks';
import { addedTo, countsTraits, leverOf, makesAbilities, pullOf, traitMoments } from './traits';
import { ABILITIES, SCHOOL_LEVELS } from './types';
import type { Ability, Day, ExecArea, Id, Person, Schooling, TraitId, World } from './types';

/** Both 0..1, `now` never above `max`; hidden. */
export interface Abilities {
  now: number;
  max: number;
}

export interface Origin extends Schooling {
  /** Null where what somebody is good at comes from their traits. */
  inclination: Ability | null;
}

/** Keep these draws apart from the others that start from an id: where somebody comes from, and their five abilities. */
const ORIGIN_DRAW = 10, ABILITY_DRAW = 11;
/** From one star to five: abilities go from 0 to 1. */
const STARS = 4;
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

/**
 * What a whole family has in common; nothing for the player, who starts the same in every world. Of who was born in a family of the game it is their own: what they have from
 * their parents is in their gifts, and who has more of those gets further in their studies too.
 */
const familyPart = (w: World, person: Person) => (person.isPlayer ? 0 : normalOf(w, person.gifts === undefined ? person.familyId : natureOf(person), ORIGIN_DRAW, FAMILY));
/** From what the studies of somebody are drawn. */
const ownDraw = (person: Person): number => (person.gifts === undefined ? person.id : natureOf(person));

/** How far somebody went in their studies and in what: further, on average, in a gifted family. */
function drawnSchooling(w: World, person: Person): Schooling {
  const { levels, familyOnLevel } = w.pack.params.abilities.birth;
  const drive = familyOnLevel * familyPart(w, person) + normalOf(w, ownDraw(person), ORIGIN_DRAW, OWN_LEVEL);
  let rank = below(drive / Math.sqrt(1 + familyOnLevel ** 2));
  // The last level takes whatever is left.
  const level = SCHOOL_LEVELS.slice(0, -1).find((one) => (rank -= levels[one]) < 0) ?? SCHOOL_LEVELS.at(-1)!;
  return { level, field: pickOf(ABILITIES, hash01(w.seed, ownDraw(person), ORIGIN_DRAW, FIELD)) };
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
  // Who is still brought up has got no further than school: how far they go is for the player to choose, and nothing of it is known before.
  const { level, field } = person.schooling ?? (person.upbringing === undefined ? drawn : { level: 'diploma', field: drawn.field });
  return { level, field, inclination: makesAbilities(w, person) ? null : inclinationOf(w, person, drawn) };
}

/** What somebody would study, and how far, if left to themself; whatever they have done instead. */
export const ownStudies = (w: World, personId: Id): Schooling => drawnSchooling(w, w.persons[personId]!);

/** Null in a game where abilities do not grow, and for nobody. */
export function originOf(w: World, personId: Id): Origin | null {
  const person = personOf(w, personId);
  return person === undefined || !w.pack.params.abilities.grows ? null : originOfPerson(w, person);
}

/** What studies add to an ability, for ever. */
const schoolPart = ({ birth }: Params['abilities'], { level, field }: Schooling, ability: Ability) =>
  birth.general[level] + (ability === field ? birth.field[level] : 0);

function withinRange({ birth: { range: [least, most] } }: Params['abilities'], x: number): number {
  return Math.min(most, Math.max(least, x));
}

/**
 * Traits took the place of the inclination. For the people of the game what they have in common comes from the same sum as before: the
 * inclination on average, which went more often with what they studied; less what traits add on average; and a draw of their own as much
 * smaller as traits, by themselves, put people further apart. So the average and the spread of everybody are those there were.
 */
function traitPart(w: World, person: Person, origin: Origin, index: number): number {
  const { birth } = w.pack.params.abilities;
  const { mean, variance } = traitMoments(w);
  const { sameAsField, inclination } = birth;
  const elsewhere = (1 - sameAsField) / ABILITIES.length;
  const inField = sameAsField + elsewhere;
  const { field } = person.schooling === undefined ? origin : drawnSchooling(w, person);
  const isField = field === ABILITIES[index];
  // How far apart the inclination put people who had studied the same, over the five abilities.
  const apart = inclination ** 2 * (inField * (1 - inField) + (ABILITIES.length - 1) * elsewhere * (1 - elsewhere)) / ABILITIES.length;
  const sd = Math.sqrt(Math.max(0, birth.sdEach ** 2 + apart - variance[index]!));
  return sd * normalOf(w, person.id, ABILITY_DRAW, index) + inclination * (isField ? inField : elsewhere) - mean[index]!;
}

/**
 * How far somebody may go in that ability from birth: a sum of what their origin and their traits give and of a draw for it alone. The
 * player has no draw, and their traits count for what they say.
 */
function bornWith(w: World, person: Person, origin: Origin, index: number): number {
  const { abilities } = w.pack.params;
  const { birth, player } = abilities;
  const ability = ABILITIES[index]!;
  const common = birth.mean + schoolPart(abilities, origin, ability) + birth.sdFamily * familyPart(w, person);
  const own = person.isPlayer ? player.talent : 0;
  // What they were born with is written: it has what comes from their parents in it, and what is only theirs. Traits as for anybody else: where they move nobody's abilities, not theirs either.
  if (person.gifts !== undefined) {
    return withinRange(abilities, person.gifts[index]! + schoolPart(abilities, origin, ability) + (makesAbilities(w, person) ? addedTo(w, person, index) : 0));
  }
  if (!makesAbilities(w, person)) {
    const drawn = person.isPlayer ? 0 : birth.sdEach * normalOf(w, person.id, ABILITY_DRAW, index);
    return withinRange(abilities, common + own + drawn + (ability === origin.inclination ? birth.inclination : 0));
  }
  const drawn = person.isPlayer ? 0 : traitPart(w, person, origin, index);
  return withinRange(abilities, common + own + drawn + addedTo(w, person, index));
}

/** What people are born with on average for each ability, before what studies and traits add. */
export function averageGifts(w: World): number[] {
  const { mean, inclination } = w.pack.params.abilities.birth;
  // Whatever somebody has a gift for, it is one of the five.
  const common = mean + inclination / ABILITIES.length;
  const { mean: byTraits } = traitMoments(w);
  return ABILITIES.map((_, index) => common - (countsTraits(w) ? byTraits[index]! : 0));
}

/** What somebody was born with for each ability, before what studies and traits add: hidden, and never what they have become. The average for nobody, and where abilities do not grow. */
export function giftsOf(w: World, person: Person | undefined): number[] {
  if (person?.gifts !== undefined) return [...person.gifts];
  if (person === undefined || person.flat !== undefined) return averageGifts(w);
  const { birth, player } = w.pack.params.abilities;
  const common = birth.mean + birth.sdFamily * familyPart(w, person);
  // Of the player what everybody of theirs begins with, whatever they have chosen to be.
  if (person.isPlayer) return ABILITIES.map(() => common + player.talent);
  const origin = originOfPerson(w, person);
  return ABILITIES.map((ability, index) => common + (makesAbilities(w, person) ? traitPart(w, person, origin, index)
    : birth.sdEach * normalOf(w, person.id, ABILITY_DRAW, index) + (ability === origin.inclination ? birth.inclination : 0)));
}

/**
 * What the child of those two is born with, by their `nature` (looks.ts): the average of the world; a part of what the parents were born with above or below it, within
 * `ChildParams.mostEdge` either way together with what a trait of theirs may give (`byTrait`, see `inheritedPull`); and what is only theirs, as if they were of a family of their
 * own, a little nearer to the average, so that people stay as far apart as they are. Null for who is not known: they were like anybody.
 */
export function giftsAtBirth(w: World, nature: number, parents: readonly [number[] | null, number[] | null], byTrait: readonly number[]): number[] {
  const { edge, mostEdge } = w.pack.params.children;
  const average = averageGifts(w);
  const alone = giftsOf(w, { id: nature, familyId: nature, isPlayer: false } as Person);
  const narrowed = Math.sqrt(1 - edge ** 2 / 2);
  const [least, most] = w.pack.params.abilities.birth.range;
  return average.map((usual, k) => {
    const ahead = edge * parents.reduce((sum, gifts) => sum + (gifts === null ? 0 : gifts[k]! - usual) / 2, 0);
    const held = Math.min(mostEdge, Math.max(-mostEdge, ahead + byTrait[k]!)) - byTrait[k]!;
    return inTenThousandths(Math.min(most, Math.max(least, usual + held + narrowed * (alone[k]! - usual))));
  });
}

/** The value of a table at an age, by straight lines. */
export function atAge(points: ByAge, age: number): number {
  const next = points.findIndex(([from]) => from > age);
  if (next === 0) return points[0]![1];
  if (next === -1) return points.at(-1)![1];
  const [[fromAge, from], [toAge, to]] = [points[next - 1]!, points[next]!];
  return from + (to - from) * (age - fromAge) / (toAge - fromAge);
}

/**
 * What somebody without a career can do at that age: the years have brought them so far
 * towards what they were born with, and studies some of the rest at once, which the years
 * would have brought anyway. Late in life the distance left narrows, then ability falls.
 */
function atThatAge(abilities: Params['abilities'], { level, field }: Schooling, index: number, born: number, age: number): Abilities {
  const { byAge, schoolAhead, schoolAheadUntil: [full, none], fieldAhead, ...late } = abilities;
  const missing = 1 - atAge(byAge, age);
  const lasts = Math.min(1, Math.max(0, (none - age) / (none - full)));
  const inField = ABILITIES[index] === field ? 1 - fieldAhead * lasts : 1;
  const grown = born * (1 - missing * (1 - schoolAhead[level] * lasts) * inField);
  const max = grown + (born - grown) * (1 - late.narrowY) ** Math.max(0, age - late.narrowFromAge);
  return { now: grown * (1 - late.fallY) ** Math.max(0, age - late.fallFromAge), max };
}

function withoutCareer(w: World, person: Person, index: number, origin = originOfPerson(w, person)): Abilities {
  return atThatAge(w.pack.params.abilities, origin, index, bornWith(w, person, origin, index), yearsBetween(person.birthDay, w.day));
}

/** What a character is made of, for what they can do. `tradeStars` go to `trade`, today and in how far they may go. */
export interface ChosenOrigin {
  age: number;
  schooling: Schooling;
  traits: readonly TraitId[];
  trade: Ability | null;
  tradeStars: number;
}

/**
 * The five abilities of a player so made on their first day, in the order of `ABILITIES` and as they are written: of no world and
 * without a draw, so that what is shown while choosing is what there will be. Without a trade, what `startCareer` writes of them, but
 * for the way ahead of who begins younger or older (`CreationParams.byAge` and `leftByAge`).
 */
export function chosenAbilities({ abilities, creation: { byAge, leftByAge } }: Params, catalogue: readonly TraitDef[], who: ChosenOrigin): Abilities[] {
  return ABILITIES.map((ability, index) => {
    const born = withinRange(abilities, abilities.birth.mean + schoolPart(abilities, who.schooling, ability) + abilities.player.talent
      + pullOf(catalogue, who.traits, index) + (ability === who.trade ? who.tradeStars / STARS : 0));
    const { now, max } = atThatAge({ ...abilities, byAge }, who.schooling, index, born, who.age);
    // The way still ahead of whoever begins at that age.
    const upTo = Math.min(abilities.birth.range[1], now + (max - now) * atAge(leftByAge, who.age));
    return { now: inTenThousandths(now), max: inTenThousandths(upTo) };
  });
}

/** Those of somebody average for nobody. */
export function abilityOf(w: World, personId: Id | null, ability: Ability): Abilities {
  const person = personId === null ? undefined : personOf(w, personId);
  if (person === undefined) return { now: averageAbility(w), max: averageAbility(w) };
  if (person.flat !== undefined) return { now: person.flat, max: person.flat };
  const index = ABILITIES.indexOf(ability);
  const { abilities } = person;
  if (abilities === undefined) return withoutCareer(w, person, index);
  return { now: abilities[index]!, max: abilities[ABILITIES.length + index]! };
}

/** The same as `abilityOf(…).now`, for what is asked of everybody at work, every month. */
export function abilityNow(w: World, personId: Id, ability: Ability): number {
  const person = personOf(w, personId);
  if (person === undefined || person.flat !== undefined || person.abilities === undefined) return abilityOf(w, personId, ability).now;
  return person.abilities[ABILITIES.indexOf(ability)]!;
}

/** The ability that a post asks for. */
export function abilityFor(post: ExecArea | 'ceo'): Ability {
  return post === 'ceo' ? 'lead' : post;
}

/** The five potentials somebody is born with, before age or a career has told on them. */
export function bornPotential(w: World, personId: Id): number[] {
  const person = personOf(w, personId);
  if (person === undefined) throw new Error(`unknown person ${personId}`);
  if (person.flat !== undefined) return ABILITIES.map(() => person.flat!);
  const origin = originOfPerson(w, person);
  return ABILITIES.map((_, index) => bornWith(w, person, origin, index));
}

const inTenThousandths = (x: number) => Math.round(x * 10_000) / 10_000;

/** What somebody has had while they grew up: the part of what they had still to learn that they learnt early (`upbringing.schools`), and what a teacher has added to one ability. */
export interface Learnt { ahead: number; taught: { ability: Ability; adds: number } | null }

/**
 * Writes down what so far was worked out: from the first post, or the first success. Once;
 * and never for somebody of a game where abilities do not grow. How they have grown up counts for what they can do, never for how far they may go.
 */
export function startCareer(w: World, personId: Id, learnt: Learnt = { ahead: 0, taught: null }): void {
  const person = personOf(w, personId);
  if (person === undefined || person.flat !== undefined || person.abilities !== undefined) return;
  const origin = originOfPerson(w, person);
  const all = ABILITIES.map((ability, index) => {
    const { now, max } = withoutCareer(w, person, index, origin);
    const adds = learnt.taught?.ability === ability ? learnt.taught.adds : 0;
    return { now: Math.min(max, now + (max - now) * learnt.ahead + adds), max };
  });
  setExtra(person, 'abilities', [...all.map(({ now }) => now), ...all.map(({ max }) => max)].map(inTenThousandths));
}

/** The ability that neither helps nor holds back a company. */
export function averageAbility(w: World): number {
  return w.pack.params.abilities.centre;
}

/** Rounded down, so that a post cut into many short ones teaches no more than a whole one. */
const downToTenThousandths = (x: number) => Math.floor(x * 10_000 + 1e-6) / 10_000;

/** The ten numbers of somebody alive, written down if they were not yet; null in a game where abilities do not grow. */
function growing(w: World, personId: Id): { person: Person; abilities: number[] } | null {
  const person = personOf(w, personId);
  if (!w.pack.params.abilities.grows || person === undefined || person.deathDay !== null) return null;
  startCareer(w, personId);
  return person.abilities === undefined ? null : { person, abilities: person.abilities };
}

/** What somebody who can do `now` and may go as far as `max` can do after a lesson that closes that part of the distance: a little more, or less, of it by character, and more with a mentor. */
export function taught(w: World, personId: Id, ability: Ability, { now, max }: { now: number; max: number }, part: number): number {
  const learned = Math.min(1, part * (1 + leverOf(w, personId, 'learning', null) + mentorHelp(w, personId, ability)));
  return Math.min(max, downToTenThousandths(now + (max - now) * learned));
}

/** How far somebody who may go as far as `max` may go after a result that shows more; `share` as in `raisePotential`. */
export function raisedTo(w: World, max: number, share: number): number {
  return inTenThousandths(max + share * w.pack.params.abilities.success.raise * Math.min(1, (1 - max) / 0.5));
}

/** Closes that part, 0..1, of the distance between what they can do and how far they may go (`taught`). Of the player, says which of their traits have told on it. */
export function learn(w: World, personId: Id, ability: Ability, part: number): TraitMark[] {
  const abilities = growing(w, personId)?.abilities;
  if (abilities === undefined) return [];
  const index = ABILITIES.indexOf(ability);
  const [now, max] = [abilities[index]!, abilities[ABILITIES.length + index]!];
  const marks = personId === w.playerId ? noted(w, 'course', movedBy(w, () => inStars(taught(w, personId, ability, { now, max }, part)))) : [];
  abilities[index] = taught(w, personId, ability, { now, max }, part);
  return marks;
}

/** Whether what they do that day may raise how far they may go: so many times in a life, some years apart, whatever the ability. */
export function hasRaiseLeft(w: World, { raises }: Person, day: Day): boolean {
  const { most, restYears } = w.pack.params.abilities.success;
  return raises === undefined || (raises.n < most && yearsBetween(raises.day, day) >= restYears);
}

/**
 * A result that shows they may go further than anybody thought: by `raise`, less in the upper
 * half and hardly at all near the top; only while they have a raise left. `share` is how much of the result is theirs. Whether the potential was raised.
 */
export function raisePotential(w: World, personId: Id, ability: Ability, share = 1): boolean {
  const one = growing(w, personId);
  if (one === null) return false;
  const { person, abilities } = one;
  if (!hasRaiseLeft(w, person, w.day)) return false;
  const index = ABILITIES.length + ABILITIES.indexOf(ability);
  const max = abilities[index]!;
  const raised = raisedTo(w, max, share);
  if (raised <= max) return false;
  abilities[index] = raised;
  setExtra(person, 'raises', { n: (person.raises?.n ?? 0) + 1, day: w.day });
  return true;
}

/**
 * Adds to each of the five, today and in how far they may go, what something in their life has changed for good; within what
 * anybody is born with, but never taking away what they have reached beyond it.
 */
export function shiftAbilities(w: World, personId: Id, by: readonly number[]): void {
  const abilities = growing(w, personId)?.abilities;
  if (abilities === undefined) return;
  const [least, most] = w.pack.params.abilities.birth.range;
  const moved = (x: number, change: number) =>
    inTenThousandths(change > 0 ? Math.max(x, Math.min(most, x + change)) : Math.min(x, Math.max(least, x + change)));
  by.forEach((change, i) => {
    if (change === 0) return;
    const max = moved(abilities[ABILITIES.length + i]!, change);
    abilities[ABILITIES.length + i] = max;
    abilities[i] = Math.min(max, moved(abilities[i]!, change));
  });
}

/** The value of the first age not reached yet, or 0 beyond them all. */
const untilAge = (table: ByAge, age: number) => table.find(([until]) => age < until)?.[1] ?? 0;

/**
 * Each 1 January, before the year of fame, for whoever has had a post. Those without one now
 * go on growing while young: people of the game because they work elsewhere, the player less
 * and not for as long. Then the distance left narrows and, later in life, ability falls. It
 * draws nothing at random.
 */
export function stepAbilitiesYear(w: World): void {
  const { grows, elsewhereY, playerYoungY, narrowFromAge, narrowY, fallFromAge, fallY } = w.pack.params.abilities;
  if (!grows) return;
  // Each on their own: the order does not matter.
  for (const { id, abilities, birthDay, deathDay, isPlayer } of everyPerson(w)) {
    if (abilities === undefined || deathDay !== null) continue;
    const age = yearsBetween(birthDay, w.day);
    if (postsHeld(w, id) === undefined) {
      const part = untilAge(isPlayer ? playerYoungY : elsewhereY, age);
      if (part > 0) for (const ability of ABILITIES) learn(w, id, ability, part);
    }
    if (age <= narrowFromAge) continue;
    for (let i = 0; i < ABILITIES.length; i++) {
      const [now, max] = [abilities[i]!, abilities[ABILITIES.length + i]!];
      abilities[ABILITIES.length + i] = inTenThousandths(now + (max - now) * (1 - narrowY));
      if (age > fallFromAge) abilities[i] = inTenThousandths(now * (1 - fallY));
    }
  }
}
