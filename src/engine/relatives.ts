/**
 * The grown relatives of the player, who live as they choose: they marry, now and then part, and have children by themselves. The player is told and never asked (R192).
 * All of it by `hash01` from the seed, the id and the year: it takes neither a random number nor an id of the world. And how many of them are kept, and how long the dead are.
 */
import { bearChild } from './children';
import { greatDayOf } from './greatDays';
import { beginWedding, endWedding, familyGoesOn, tellFamily } from './household';
import { among } from './houseLives';
import { bornHouseOf, playedHouse } from './houses';
import { joinByWedding } from './houseTies';
import { isMinor, isTold, kinOf, nearTheLine, relationOf, spouseOf, stepsFrom } from './kin';
import { BIRTH_DRAW, MEETING_DRAW, NAME_DRAW } from './kinIds';
import { balance } from './ledger';
import { bornLook } from './looks';
import { addMonths, yearsBetween, ymd } from './calendar';
import { leaveScene } from './memory';
import { keepDay } from './moments';
import { bringKin, ESTATE_FOR_AN_HEIR } from './people';
import { prestigeOf } from './prestige';
import { hash01 } from './rng';
import type { ByAge } from './datapack';
import type { FamilyNews, Id, Relation, World } from './types';

/** Which draw of a relative is which. */
const WEDS = 1, PARTS = 2, BEARS = 3, WHEN = 4, SEX = 5, YOUNGER = 6, DAY = 7, FACE = 8, INTO = 10, WHOM = 11;
const DAYS_PER_YEAR = 365.2425;
/** Who has married has a child after so many months at the soonest, and another after as many again and more. */
const FIRST_MONTHS = 9, NEXT_MONTHS = 18;

/** The value of a table at an age, by straight lines. */
function atAge(points: ByAge, age: number): number {
  const next = points.findIndex(([from]) => from > age);
  if (next === 0) return points[0]![1];
  if (next === -1) return points.at(-1)![1];
  const [[fromAge, from], [toAge, to]] = [points[next - 1]!, points[next]!];
  return from + (to - from) * (age - fromAge) / (toAge - fromAge);
}

const ageOf = (w: World, id: Id) => yearsBetween(w.persons[id]!.birthDay, w.day);

/** Whether this is the month, of one year, in which something with that chance in a year happens to them: once a year at most, and the same after a reload. */
function isTheMonth(w: World, id: Id, what: number, chanceY: number): boolean {
  const { y, m } = ymd(w.day);
  return hash01(w.seed, id, BIRTH_DRAW, what, y) < chanceY && m === 1 + Math.floor(12 * hash01(w.seed, id, BIRTH_DRAW, what, y, WHEN));
}

/** A first name of the pack for somebody of that sex: not one that would make them, with that surname, a namesake of a real person. `from` tells apart who asks. */
export function firstNameFor(w: World, sex: 'm' | 'f', lastName: string, ...from: number[]): string {
  const all = sex === 'm' ? w.pack.names.male : w.pack.names.female;
  const taken = new Set(w.identities?.taken.people);
  const free = taken.size === 0 ? all : all.filter((name) => !taken.has(`${name} ${lastName}`));
  const names = free.length === 0 ? all : free;
  return names[Math.floor(hash01(w.seed, ...from, NAME_DRAW, 0) * names.length)]!;
}
export const lastNameFor = (w: World, ...from: number[]): string =>
  w.pack.names.last[Math.floor(hash01(w.seed, ...from, NAME_DRAW, 1) * w.pack.names.last.length)]!;

/** Who carries on the family of the player: those who come from them, their brothers and sisters, and who comes from these. */
const OF_LINE: readonly Relation[] = ['child', 'grandchild', 'descendant', 'sibling', 'nephew'];

function isOfLine(w: World, id: Id): boolean {
  if (!isTold(w, id)) return false;
  const relation = relationOf(w, w.playerId!, id);
  return relation !== null && OF_LINE.includes(relation);
}

/** Those who marry and have children by themselves: grown, of the player's blood, and not of those who came before them. */
function ofTheirOwn(w: World): Id[] {
  if (w.playerId === null || w.persons[w.playerId]?.kin === undefined) return [];
  return [...stepsFrom(w, w.playerId, Infinity).keys()].filter((id) => w.persons[id]?.deathDay === null && !isMinor(w, id) && isOfLine(w, id)).sort((a, b) => a - b);
}

/**
 * Whether how somebody lives is seen to with the family of who is played, and not by the world: who is played, and who they are married to or court; their parents; and those of their line with who these are
 * married to. Nobody else who comes with a wedding: they go on as before it, and so does who has separated from any of these (R253).
 */
export function isSeenTo(w: World, id: Id): boolean {
  const { playerId } = w;
  if (playerId === null || !familyGoesOn(w)) return false;
  const spouse = spouseOf(w, id);
  if ([id, spouse].includes(playerId) || w.player!.courtship?.withId === id || kinOf(w, playerId).parents.includes(id)) return true;
  return isOfLine(w, id) || (spouse !== null && isOfLine(w, spouse));
}

/** How many notices of this kind of thing the player has had this year: beyond `noticesAYear` it happens, and is not told. */
function isTooMuchToTell(w: World): boolean {
  const { y } = ymd(w.day);
  let told = 0;
  for (let i = w.news.length - 1; i >= 0 && ymd(w.news[i]!.day).y === y; i--) {
    const { kind, data } = w.news[i]!;
    if (((kind === 'married' || kind === 'parted') && data.by === 'relative') || (kind === 'childCame' && data.how === 'relative')) told++;
  }
  return told >= w.pack.params.dynasty.noticesAYear;
}
const tell = (w: World, ...news: Parameters<typeof tellFamily<FamilyNews>>) => {
  const [, kind, id, , otherId] = news, relation = relationOf(w, w.playerId!, id);
  // The wedding of a child and the birth of a grandchild are never too much.
  if (greatDayOf({ kind, data: { ...news[3], relation: relation ?? '' } }) !== null || !isTooMuchToTell(w)) tellFamily(w, kind, id, news[3], otherId);
};

/** Somebody of a great family of the world for them to marry, if they are of that of who is played: one time in so many, and up to twice as often the more its name is worth; null for nobody. */
function marriesInto(w: World, id: Id, sex: 'm' | 'f', u: (which: number) => number): Id | null {
  const mine = playedHouse(w);
  if (mine === null || bornHouseOf(w, id) !== mine || u(INTO) >= w.pack.params.houses.ways.ours * (1 + prestigeOf(w, mine))) return null;
  const all = among(w, id, sex);
  return all[Math.floor(u(WHOM) * all.length)] ?? null;
}

function marry(w: World, id: Id): void {
  const { sameSex, yearsApart: [least, most] } = w.pack.params.dynasty.relatives;
  const { sex, birthDay } = w.persons[id]!;
  const u = (which: number) => hash01(w.seed, id, MEETING_DRAW, w.day, which);
  const theirs = (u(SEX) < sameSex) === (sex === 'm') ? 'm' : 'f';
  const into = marriesInto(w, id, theirs, u);
  if (into !== null) {
    beginWedding(w, id, into);
    tell(w, w, 'married', id, { by: 'relative' }, into);
    keepDay(w, id, 'wedding', { otherId: into });
    joinByWedding(w, id, into);
    return;
  }
  // So many years younger, or older below zero; and of age.
  const born = Math.min(birthDay + Math.round((least + (most - least) * u(YOUNGER)) * DAYS_PER_YEAR), w.day - Math.ceil(20 * DAYS_PER_YEAR));
  const lastName = lastNameFor(w, id, w.day);
  const other = bringKin(w, {
    familyId: null, lastName, firstName: firstNameFor(w, theirs, lastName, id, w.day), sex: theirs, birthDay: born,
    look: bornLook(w.seed, Math.floor(u(FACE) * 2 ** 31), Math.floor(u(FACE + 1) * 2 ** 31)),
  }).id;
  beginWedding(w, id, other);
  tell(w, w, 'married', id, { by: 'relative' }, other);
  keepDay(w, id, 'wedding', { otherId: other });
}

/** The mother whose age counts, and whether they could have a child now; null if the two could have none. */
function motherOf(w: World, id: Id, spouse: Id): Id | null {
  const women = [id, spouse].filter((one) => w.persons[one]!.sex === 'f');
  return women.length === 1 ? women[0]! : null;
}

/** Up to this age somebody may still have children in the years to come. */
const YOUNG = 40;
/** From 0, with as many young people of the player's blood as a line needs, or more, to 1, with none: how near it is to its end. */
function endingOf(w: World): number {
  const { below } = w.pack.params.dynasty.relatives.few;
  if (below === 0) return 0;
  const isOfLine = (id: Id) => { const relation = relationOf(w, w.playerId!, id); return relation !== null && OF_LINE.includes(relation); };
  const young = [...stepsFrom(w, w.playerId!, Infinity).keys()].filter((id) => w.persons[id]?.deathDay === null && ageOf(w, id) < YOUNG && isOfLine(id)).length;
  return Math.max(0, 1 - young / below);
}

function mayBear(w: World, id: Id, spouse: Id, most: number): boolean {
  const children = kinOf(w, id).children;
  const { wed } = w.persons[id]!;
  if (children.length >= most || (wed !== undefined && addMonths(wed.day, FIRST_MONTHS) > w.day)) return false;
  const youngest = Math.max(-Infinity, ...[...children, ...kinOf(w, spouse).children].map((child) => (w.persons[child] ?? w.past[child])?.birthDay ?? -Infinity));
  return youngest === -Infinity || addMonths(youngest, NEXT_MONTHS) <= w.day;
}

/** Each first of the month: a wedding, the end of one, or a child, of each of them once in a year at most. */
export function stepRelativesMonth(w: World): void {
  const { marryY, childY, most, partY, few } = w.pack.params.dynasty.relatives;
  if (w.playerId === null || w.persons[w.playerId]?.kin === undefined) return;
  const ending = endingOf(w);
  const times = 1 + (few.times - 1) * ending;
  for (const id of ofTheirOwn(w)) {
    const spouse = spouseOf(w, id);
    if (spouse === null) {
      if (isTheMonth(w, id, WEDS, Math.min(1, times * atAge(marryY, ageOf(w, id))))) marry(w, id);
      continue;
    }
    if (isTheMonth(w, id, PARTS, partY)) {
      tell(w, w, 'parted', id, { by: 'relative' }, spouse);
      endWedding(w, id, 'parted');
      continue;
    }
    const mother = motherOf(w, id, spouse);
    if (mother === null || !mayBear(w, id, spouse, most + Math.round(few.more * ending)) || !isTheMonth(w, id, BEARS, Math.min(1, times * atAge(childY, ageOf(w, mother))))) continue;
    // On a day of the month just over.
    const child = bearChild(w, [id, spouse], w.day - 1 - Math.floor(28 * hash01(w.seed, id, BIRTH_DRAW, DAY, w.day)));
    tell(w, w, 'childCame', child, { how: 'relative' }, id);
    if (kinOf(w, id).children.length === 1) keepDay(w, id, 'firstChild', { otherId: child, day: w.persons[child]!.birthDay });
  }
}

/** Whether they may leave the scene: they have no part in a company, no more than a common sum, decide for no great family, and nothing that is open names them. */
export const mayLeave = (w: World, id: Id, named: ReadonlySet<Id>): boolean => w.roles[id] === undefined && w.holdings[id] === undefined && w.investorProfiles[id] === undefined
  && balance(w, id) < ESTATE_FOR_AN_HEIR && !named.has(id) && !Object.values(w.houses).some(({ headId }) => headId === id);

/**
 * Each 1 January, before anybody else is let go: once there are more than `DynastyParams.living` relatives alive, the furthest leave the scene, the oldest first among those
 * as far; who is married goes with who they are married to, or stays; and so does who has a child who stays. Never who is one step away.
 */
export function letGoOfFar(w: World, named: ReadonlySet<Id>): void {
  const { living } = w.pack.params.dynasty;
  if (w.playerId === null || w.persons[w.playerId]?.kin === undefined) return;
  const steps = stepsFrom(w, w.playerId, Infinity);
  const far = [...steps].filter(([id]) => w.persons[id]?.deathDay === null).sort(([a, x], [b, y]) => y - x || w.persons[a]!.birthDay - w.persons[b]!.birthDay || a - b);
  let left = far.length;
  for (const [id, away] of far) {
    if (left <= living) return;
    if (away <= 1 || w.persons[id] === undefined) continue;
    const spouse = spouseOf(w, id);
    const both = spouse === null ? [id] : [id, spouse];
    // Nor by whom alone the world knows what somebody who stays is to the player.
    const isLink = both.some((one) => kinOf(w, one).children.some((child) => w.persons[child]?.deathDay === null && (steps.get(child) ?? 0) > Math.min(...both.map((parent) => steps.get(parent) ?? Infinity))));
    if (isLink || !both.every((one) => (steps.get(one) ?? Infinity) > 1 && mayLeave(w, one, named))) continue;
    for (const one of both) leaveScene(w, one);
    left -= both.length;
  }
}

/** Of the dead who are remembered only for being relatives, and long ago: those far from the line of the player are so no more (`Past.why`), and go unless something names them. */
export function forgetDistant(w: World): void {
  const { distantYears } = w.pack.params.dynasty;
  let near: Set<Id> | undefined;
  for (const key in w.past) {
    const past = w.past[key]!;
    if (!past.why.includes('kin') || yearsBetween(past.deathDay, w.day) < distantYears) continue;
    near ??= nearTheLine(w);
    if (!near.has(past.id)) past.why = past.why.filter((why) => why !== 'kin');
  }
}
