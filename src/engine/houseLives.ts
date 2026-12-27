/**
 * How a great family of the world lives, a year at a time: who marries and whom, now and then a separation, the children who are born, and what forms in them as they grow. By the same chances and the same
 * functions as the relatives of the player (relatives.ts, children.ts), and by `hash01` alone (`HOUSE_DRAW`): whatever they do moves neither the ids nor the draws of the world. Nothing here is of
 * who has the name of a real person (R203), nor of who is played and their own, whose lives are seen to elsewhere (`isSeenTo`, relatives.ts).
 */
import { atAge } from './abilities';
import { addMonths, yearsBetween, ymd } from './calendar';
import { bearChild, formBefore } from './children';
import { tellHouse } from './greatHouses';
import { beginWedding, endWedding } from './household';
import { isHouse, membersOf } from './houses';
import { makeTie, tieBetween } from './houseTies';
import { isCloseKin, isMinor, kinOf, spouseOf } from './kin';
import { HOUSE_DRAW } from './kinIds';
import { bornLook } from './looks';
import { bringKin } from './people';
import { firstNameFor, isSeenTo, lastNameFor } from './relatives';
import { hash01 } from './rng';
import type { Id, World } from './types';

/** Which draw of a year of somebody is which. */
const WEDS = 0, AMONG = 1, WHOM = 2, PARTS = 3, BEARS = 4, DAY = 5, SEX = 6, YOUNGER = 7, FACE = 8;
const DAYS_PER_YEAR = 365.2425;
const OF_AGE = 18;
/** Who marries is of age for some time already; and two of two great families are not of two generations. */
const YOUNGEST_SPOUSE = 20, MOST_APART = 12;
/** Up to this age somebody may still have children in the years to come. */
const YOUNG = 40;

/** Whether the name of somebody, or of their family, is that of a real person. */
export const isReal = ({ identities, persons }: World, id: Id): boolean =>
  identities !== undefined && (identities.personIds.includes(id) || identities.familyIds.includes(persons[id]!.familyId));

/** Whether the world decides how they live: alive, of age, and nobody whose life is seen to with the family of who is played (`isSeenTo`). It is not asked whether a deal with them would be one with oneself: that is so of whoever is of a family the player has married into, for ever, and they go on living. */
export const livesByThemself = (w: World, id: Id): boolean => w.persons[id]?.deathDay === null && !isMinor(w, id) && !isReal(w, id) && !isSeenTo(w, id);

const ageOf = (w: World, id: Id): number => yearsBetween(w.persons[id]!.birthDay, w.day);
const drawOf = (w: World, id: Id, what: number): number => hash01(w.seed, id, HOUSE_DRAW, ymd(w.day).y, what);
/** Those born to the family who are alive: not who has married into it. */
const bornTo = (w: World, familyId: Id): Id[] => (w.families[familyId]?.memberIds ?? []).filter((id) => w.persons[id]?.deathDay === null);

/** From 0, with as many young people as a line needs, or more, to 1, with none: how near the family is to its end. As for that of the player, there are more weddings and children then. */
function endingOf(w: World, familyId: Id): number {
  const { below } = w.pack.params.dynasty.relatives.few;
  return below === 0 ? 0 : Math.max(0, 1 - bornTo(w, familyId).filter((id) => ageOf(w, id) < YOUNG).length / below);
}

/** Of the other great families, who is free to marry them; in order of id. */
export function among(w: World, id: Id, sex: 'm' | 'f'): Id[] {
  const { familyId, birthDay } = w.persons[id]!;
  return Object.keys(w.houses).map(Number).filter((other) => other !== familyId && other !== w.dynasty?.familyId && tieBetween(w, familyId, other)?.kind !== 'feud')
    .flatMap((other) => bornTo(w, other)).filter((other) => {
      const one = w.persons[other]!;
      return one.sex === sex && one.wed === undefined && ageOf(w, other) >= YOUNGEST_SPOUSE && Math.abs(one.birthDay - birthDay) <= MOST_APART * DAYS_PER_YEAR && livesByThemself(w, other) && !isCloseKin(w, id, other);
    }).sort((a, b) => a - b);
}

/** Somebody whom the world had not heard of, for them to marry. */
function stranger(w: World, id: Id, sex: 'm' | 'f'): Id {
  const { yearsApart: [least, most] } = w.pack.params.dynasty.relatives;
  const born = w.persons[id]!.birthDay + Math.round((least + (most - least) * drawOf(w, id, YOUNGER)) * DAYS_PER_YEAR);
  const lastName = lastNameFor(w, id, w.day);
  return bringKin(w, {
    of: 'house', familyId: null, lastName, firstName: firstNameFor(w, sex, lastName, id, w.day), sex, birthDay: Math.min(born, w.day - Math.ceil(YOUNGEST_SPOUSE * DAYS_PER_YEAR)),
    look: bornLook(w.seed, Math.floor(drawOf(w, id, FACE) * 2 ** 31), Math.floor(drawOf(w, id, FACE + 1) * 2 ** 31)),
  }).id;
}

/** They marry: one time in so many somebody of another great family, if there is anybody for them, and the two families are allies from that day. */
function marry(w: World, id: Id, isPast: boolean): void {
  const { sameSex } = w.pack.params.dynasty.relatives, { sex, familyId } = w.persons[id]!;
  const theirs = (drawOf(w, id, SEX) < sameSex) === (sex === 'm') ? 'm' : 'f';
  const near = !isPast && drawOf(w, id, AMONG) < w.pack.params.houses.ways.among ? among(w, id, theirs) : [];
  const other = near[Math.floor(drawOf(w, id, WHOM) * near.length)];
  if (other === undefined) {
    beginWedding(w, id, stranger(w, id, theirs));
    return;
  }
  beginWedding(w, id, other);
  const { firstName, lastName, familyId: withId } = w.persons[other]!;
  tellHouse(w, 'houseWedding', familyId, { otherId: other, other: `${firstName} ${lastName}` }, { withId, personId: id });
  makeTie(w, familyId, withId, 'alliance', 'wedding', [id, other]);
}

/** Of which of the two families the children of a couple are, if both are great ones: of that of those they have already, or else of the one with fewer people. Never of both: a name goes on in one line. */
function lineOf(w: World, one: Id, other: Id): [Id, Id] {
  const [a, b] = [w.persons[one]!.familyId, w.persons[other]!.familyId];
  if (!isHouse(w, b)) return [one, other];
  const born = kinOf(w, one).children.map((id) => (w.persons[id] ?? w.past[id])?.familyId).find((id) => id === a || id === b);
  const first = born ?? (bornTo(w, a).length <= bornTo(w, b).length ? a : b);
  return first === a ? [one, other] : [other, one];
}

/** Another child of those two this year, by the age of the mother and by how many they have. */
function bear(w: World, id: Id, spouse: Id, ending: number): void {
  const { childY, most, few } = w.pack.params.dynasty.relatives;
  // Nobody can be let go while a parent of theirs is there (`forgetOldHouses`): a family with as many as are kept has more only if its line needs them.
  if (ending === 0 && membersOf(w, w.persons[id]!.familyId).length >= w.pack.params.houses.members) return;
  const women = [id, spouse].filter((one) => w.persons[one]!.sex === 'f');
  if (women.length !== 1 || kinOf(w, id).children.length >= most + Math.round(few.more * ending)) return;
  // Married for as long as it takes.
  if (addMonths(w.persons[id]!.wed!.day, 9) > w.day || drawOf(w, id, BEARS) >= Math.min(1, (1 + (few.times - 1) * ending) * atAge(childY, ageOf(w, women[0]!)))) return;
  const youngest = Math.max(-Infinity, ...kinOf(w, id).children.map((child) => (w.persons[child] ?? w.past[child])?.birthDay ?? -Infinity));
  const birthDay = w.day - 1 - Math.floor(28 * drawOf(w, id, DAY));
  if (youngest !== -Infinity && addMonths(youngest, 10) > birthDay) return;
  bearChild(w, lineOf(w, id, spouse), birthDay, 'house');
}

/** A year of the family. `isPast`: one of those before it was a great one, or before the game began: of these nothing is told, and none of them married another great family. */
export function liveYear(w: World, familyId: Id, isPast = false): void {
  const { marryY, partY, few } = w.pack.params.dynasty.relatives, ending = endingOf(w, familyId);
  for (const id of bornTo(w, familyId)) {
    if (!livesByThemself(w, id)) continue;
    // What forms in a child is there on the day they are of age: until then nobody asks.
    if (ageOf(w, id) === OF_AGE && w.persons[id]!.traits !== undefined) formBefore(w, id);
    const spouse = spouseOf(w, id);
    if (spouse === null) {
      if (drawOf(w, id, WEDS) < Math.min(1, (1 + (few.times - 1) * ending) * atAge(marryY, ageOf(w, id)))) marry(w, id, isPast);
      continue;
    }
    // Of two of two great families one of the two lives the year for both.
    if (isHouse(w, w.persons[spouse]!.familyId) && spouse < id && livesByThemself(w, spouse)) continue;
    if (!isPast && drawOf(w, id, PARTS) < partY) endWedding(w, id, 'parted');
    else bear(w, id, spouse, ending);
  }
}

/**
 * Whoever comes to lead a great family has lived until then: the years since they were of age are lived now, one by one, by the same chances as those to come, so that they have who they have married, the
 * children they have had, and theirs. None of them has anything: all there was is where it was. Not of who has relatives already.
 */
export function livePast(w: World, headId: Id): void {
  const { birthDay, familyId, kin } = w.persons[headId]!, today = w.day;
  if (kin !== undefined) return;
  for (let year = YOUNGEST_SPOUSE; addMonths(birthDay, 12 * year) < today; year++) {
    w.day = addMonths(birthDay, 12 * year);
    liveYear(w, familyId, true);
  }
  w.day = today;
}
