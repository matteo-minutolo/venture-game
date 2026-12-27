/** Games begun before anybody played could die, with somebody already old: the years that are certain, and the descendants who may be found, once (`Dynasty.grace`). */
import { giftsAtBirth, giftsOf } from './abilities';
import { addMonths, isMonthStart, isoFromDay, yearsBetween } from './calendar';
import { meet } from './careers';
import { bearChild, formBefore } from './children';
import { NAME_LENGTH } from './creation';
import { familyGoesOn } from './household';
import { forgetFound, isMinor, kinOf, spouseOf } from './kin';
import { BIRTH_DRAW } from './kinIds';
import { tellEstate } from './legacy';
import { bornLook, lookOf, mixLooks, NATURES } from './looks';
import { bornRemembered } from './memory';
import { ADULT_AGE, bringKin } from './people';
import { firstNameFor } from './relatives';
import { hash01 } from './rng';
import { hasBeenPlayed, heirsToPlay } from './succession';
import { inheritedPull, inheritTraits } from './traits';
import type { CommandResult, Day, ErrorCode, Id, PassageCommand, World } from './types';

const refuse = (error: ErrorCode): CommandResult => ({ ok: false, error });
const DAYS_PER_YEAR = 365.2425;
/** Which draw of who is found is which: the face and the sex of the parent they have in common, their age, how far apart they are, how old the parent was, and for how long they have been gone. */
const FACE = 60, SEX = 61, AGE = 62, APART = 63, OLDER = 64, GONE = 65;
/** How many years there are between two of them, and between the eldest and the parent: so many, and how many more at most. */
const YEARS_APART: [number, number] = [2, 3], PARENT_AT: [number, number] = [24, 10];

/** Whether, for being in such a game, they have years promised, in which they are not seriously ill and do not die: asked by health.ts. */
export const isInGrace = (w: World, id: Id): boolean => {
  const grace = w.dynasty?.grace;
  return grace !== undefined && id === w.playerId && (grace.until === undefined || w.day < grace.until);
};

/** In the first month in which the family counts, says until when those years are, and tells it; and each month, whether anybody would go on. */
export function stepArrivalsMonth(w: World): void {
  tellAlone(w);
  const grace = w.dynasty?.grace;
  if (grace === undefined || grace.until !== undefined || !familyGoesOn(w)) return;
  grace.until = addMonths(w.day, 12 * w.pack.params.estate.grace.years);
  tellEstate(w, 'yearsAhead', { personId: w.playerId }, { date: isoFromDay(grace.until) });
}

/** Whether there are still descendants to be found, in a game of before. */
export const mayFind = (w: World): boolean => w.dynasty?.grace !== undefined && w.dynasty.grace.came !== true && familyGoesOn(w);

/** Whether nobody would be left to go on as if who is played died today: the family would end. */
export function hasNobody(w: World): boolean {
  if (w.passing !== null || !familyGoesOn(w)) return false;
  const { children } = kinOf(w, w.playerId!), isReal = (id: Id) => w.identities?.personIds.includes(id) ?? false;
  // It is asked every day, and nearly everybody has somebody this near: then nobody else has to be looked for.
  if ([...children, spouseOf(w, w.playerId!) ?? 0].some((id) => w.persons[id]?.deathDay === null && !isReal(id) && !hasBeenPlayed(w, id))) return false;
  return heirsToPlay(w, w.playerId!, []).length === 0;
}
/** The same in a game of before, though there is somebody to find. */
export const wouldEnd = (w: World): boolean => mayFind(w) && hasNobody(w);

/** Under age, and from the age at which one may retire, it is told again each year; of who has a life before them, once. */
function isToldAgain(w: World): boolean {
  const years = yearsBetween(w.persons[w.playerId!]!.birthDay, w.day);
  return years < ADULT_AGE || years >= w.pack.params.estate.retirement.fromAge;
}

/** Each month, in any other game: the player is told that the story would end with them, once a year at most. */
function tellAlone(w: World): void {
  if (mayFind(w) || !familyGoesOn(w)) return;
  const { alone } = w.dynasty!;
  if (alone !== undefined && (addMonths(alone, 12) > w.day || !isToldAgain(w))) return;
  if (!hasNobody(w)) return;
  w.dynasty!.alone = w.day;
  tellEstate(w, 'lineEnds', { personId: w.playerId }, isMinor(w, w.playerId!) ? { minor: 1 } : {});
}

/**
 * Each day: the player is told so while there is time, and never only once it is too late (R236). On the first day of the game, or on the first of the month after they come to have nobody; and again when they fall
 * seriously ill, but not within a year of the last time. It stands among what waits in the family (`familyAsks`) until somebody is found.
 */
export function stepArrivalsDay(w: World): void {
  const grace = w.dynasty?.grace;
  if (grace === undefined || grace.came === true || !(isMonthStart(w.day) || grace.until === undefined) || !familyGoesOn(w)) return;
  const isSign = w.persons[w.playerId!]!.ills?.some(({ id, since }) => (id === 'serious' || id === 'lastStretch') && since === w.day) ?? false;
  const isDue = grace.told === undefined || (isSign && addMonths(grace.told, 12) <= w.day);
  if (isDue && wouldEnd(w)) grace.told = w.day;
}

/** The days on which they were born, the eldest first: all of the ages there may be, and some years apart. */
function birthDays(w: World, me: Id, n: number): Day[] {
  const { ages: [youngest, oldest] } = w.pack.params.estate.grace, u = (...which: number[]) => hash01(w.seed, me, BIRTH_DRAW, ...which);
  const gaps = Array.from({ length: n - 1 }, (_, i) => YEARS_APART[0] + YEARS_APART[1] * u(APART, i)), all = gaps.reduce((sum, gap) => sum + gap, 0);
  let age = youngest + 0.1 + all + (oldest - youngest - all) * u(AGE);
  return [age, ...gaps.map((gap) => (age -= gap))].map((years) => w.day - Math.floor(years * DAYS_PER_YEAR));
}

/**
 * Those who come from who is played, by however many steps (`Kin.from`): brothers and sisters of one another, of the names and sexes asked for, grown and on their own, with nothing to their name. Of the
 * parent they had, who came from the player too and is no more, there is a name in the tree. What they are born with is worked out as of any child.
 */
export function carryOutArrival(w: World, playerId: Id, { names }: Extract<PassageCommand, { c: 'recogniseHeirs' }>): CommandResult {
  const grace = w.dynasty?.grace, { descendants } = w.pack.params.estate.grace;
  if (grace === undefined || grace.came === true) return refuse('nobodyToFind');
  if (!Array.isArray(names) || names.length === 0 || names.length > descendants) return refuse('notAllowed');
  const { familyId, lastName } = w.persons[playerId]!;
  const asked = names.map((one: { firstName: string; sex: 'm' | 'f' } | null) => ({ firstName: typeof one?.firstName === 'string' ? one.firstName.trim() : '', sex: one?.sex }));
  if (asked.some(({ sex }) => sex !== 'm' && sex !== 'f')) return refuse('notAllowed');
  if (asked.some(({ firstName }) => firstName === '' || firstName.length > NAME_LENGTH)) return refuse('invalidName');
  if (asked.some(({ firstName }) => w.identities?.taken.people.includes(`${firstName} ${lastName}`) === true)) return refuse('nameTaken');

  const u = (which: number) => hash01(w.seed, playerId, BIRTH_DRAW, which), born = birthDays(w, playerId, asked.length);
  const sex = u(SEX) < 0.5 ? 'm' : 'f', nature = Math.floor(u(FACE) * NATURES), look = mixLooks(w.seed, lookOf(w, playerId), bornLook(w.seed, nature, nature), nature);
  const parent = bringKin(w, {
    familyId, lastName, sex, look, firstName: firstNameFor(w, sex, lastName, playerId, FACE), birthDay: born[0]! - Math.floor((PARENT_AT[0] + PARENT_AT[1] * u(OLDER)) * DAYS_PER_YEAR),
    traits: inheritTraits(w, nature, []), kin: { parents: [], partners: [], children: [], from: playerId },
    ...(w.pack.params.abilities.grows && { gifts: giftsAtBirth(w, nature, [giftsOf(w, w.persons[playerId]!), null], inheritedPull(w, [playerId])) }),
  }).id;
  const found = born.map((birthDay, i) => {
    const person = w.persons[bearChild(w, [parent], birthDay)]!;
    Object.assign(person, asked[i]!);
    person.kin!.from = playerId;
    formBefore(w, person.id);
    meet(w, person.id);
    return person;
  });
  // While the youngest was already grown.
  bornRemembered(w, parent, w.day - 1 - Math.floor(u(GONE) * 0.2 * (w.day - born.at(-1)!)));
  grace.came = true;
  forgetFound(w);
  tellEstate(w, 'descendantsCame', { personId: found[0]!.id }, { n: found.length, names: found.map(({ firstName }) => firstName).join(', ') });
  return { ok: true };
}
