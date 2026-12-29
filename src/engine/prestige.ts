/** What the name of a great family is worth: public, slow to rise and to fall. It opens doors and does no work: it gives who is born of it, or comes after its head, some fame to begin with, and moves no ability, price or vote. */
import { blocOf, companiesDecidedBy } from './blocs';
import { controllerOf } from './board';
import { yearsBetween } from './calendar';
import { isFounder } from './captable';
import { fameOf, fameStars, hasDoneWell, hasLedWell, initialFame } from './fame';
import { tellHouse } from './greatHouses';
import { isHolding } from './holdings';
import { bornTo, countsInGrown, countsMost, houseOf, isEstablished, membersOf, playedHouse } from './houses';
import { rolesOf } from './roles';
import type { Company, Day, Id, World } from './types';
import { companyOf } from './util';

const OF_AGE = 18;
/** Whoever leads a company that fails answers for it if they had for a year at least. */
const LED_DAYS = 365;

/** 0..1; 0 for who is no great family. */
export const prestigeOf = (w: World, familyId: Id): number => w.houses[familyId]?.prestige ?? 0;
/** As fame is shown, from one star to five by halves. */
export const prestigeStars = (w: World, familyId: Id): number => fameStars(prestigeOf(w, familyId));

/** By something that has happened to them; whoever is played is told when it makes a star more or less of theirs. */
export function bumpPrestige(w: World, familyId: Id, delta: number): void {
  const house = w.houses[familyId];
  if (house === undefined || delta === 0) return;
  const before = prestigeStars(w, familyId);
  house.prestige = Math.max(0, Math.min(1, house.prestige + delta));
  const after = prestigeStars(w, familyId);
  // In a game begun before the great families no page shows it.
  if (w.pack.params.houses.reach === 'world' && familyId === w.dynasty?.familyId && Math.floor(after) !== Math.floor(before)) tellHouse(w, 'prestigeChanged', familyId, { stars: after, way: after > before ? 'up' : 'down' });
}

// ---- What makes it, and what it is lost by

/**
 * How many companies that have grown, and have had a good year, are to the credit of those people: one each if one of them has led it for the year, a part of one (`HouseParams.prestige.heldPart`) if it is theirs by the
 * measure of all the rest, `countsMost`, and somebody else leads it. Never twice, and up to so many. To be asked once a year.
 */
export function creditOf(w: World, members: readonly Id[]): number {
  const { mostLed, heldPart } = w.pack.params.houses.prestige;
  const led = members.flatMap((id) => rolesOf(w, id).filter(({ kind }) => kind === 'ceo').map(({ companyId }) => companyId));
  let credit = 0;
  for (const id of new Set([...led, ...members.flatMap((one) => companiesDecidedBy(w, one))])) {
    const c = companyOf(w, id);
    if (isHolding(c) || !isEstablished(c) || !hasDoneWell(c)) continue;
    if (members.includes(c.ceoId) && hasLedWell(w, c)) credit += 1;
    else if (countsMost(w, c, members)) credit += heldPart;
  }
  return Math.min(mostLed, credit);
}

/** How far, in stars, those that are to the credit of those people today could take a name, if each did well every year: as `yearsGain` has it, which never quite gets to that. Null with none. */
export function nameLimit(w: World, members: readonly Id[]): number | null {
  const { mostLed, heldPart, half } = w.pack.params.houses.prestige;
  let credit = 0;
  for (const id of new Set([...members.flatMap((one) => rolesOf(w, one).filter(({ kind }) => kind === 'ceo').map(({ companyId }) => companyId)), ...members.flatMap((one) => companiesDecidedBy(w, one))])) {
    const c = companyOf(w, id);
    if (isHolding(c) || !isEstablished(c)) continue;
    if (members.includes(c.ceoId)) credit += 1;
    else if (countsMost(w, c, members)) credit += heldPart;
  }
  const most = Math.min(mostLed, credit);
  return most === 0 ? null : fameStars(most / (most + half) - 1e-9);
}

/** What a year with so many of them adds to a name: less and less, up to how far so many take one. */
function yearsGain(w: World, prestige: number, credit: number): number {
  const { ledY, half } = w.pack.params.houses.prestige;
  return credit === 0 ? 0 : ledY * credit * Math.max(0, 1 - (prestige * (credit + half)) / credit);
}

/**
 * What the name of a family of the world is worth on the day it comes to be a great one: what who leads it is known for, as the name gives it to others (`childPart`); what they have founded of what is theirs and has
 * grown; and the years since they could have made it one, each as it would be from now on (`yearsGain`), with the companies of today.
 */
export function nameSoFar(w: World, familyId: Id, since: Day): number {
  const { childPart, founder, mostLed } = w.pack.params.houses.prestige, { headId } = w.houses[familyId]!, members = membersOf(w, familyId), credit = creditOf(w, members);
  const founded = companiesDecidedBy(w, headId).map((id) => companyOf(w, id)).filter((c) => !isHolding(c) && isEstablished(c) && isFounder(w, c, headId)).length;
  let prestige = childPart * fameOf(w, headId) + founder * Math.min(mostLed, founded);
  for (let year = yearsBetween(since, w.day); year > 0; year--) prestige += yearsGain(w, prestige, credit);
  return Math.min(1, prestige);
}

/**
 * Each 1 January, before anybody's fame moves: what the companies they lead, or that are theirs, bring (`creditOf`); what goes of a name that nobody holds up, neither who decides for the family, known by themself, nor a company that has grown;
 * and who has come of age in the year is known for the name they have.
 */
export function stepPrestigeYear(w: World): void {
  const { fadeY, fadeStars } = w.pack.params.houses.prestige;
  for (const key in w.houses) {
    const familyId = Number(key), { headId, prestige } = w.houses[familyId]!, members = membersOf(w, familyId);
    const isHeld = fameStars(fameOf(w, headId)) >= fadeStars || countsInGrown(w, members);
    bumpPrestige(w, familyId, yearsGain(w, prestige, creditOf(w, members)) - (isHeld ? 0 : fadeY * prestige));
    for (const id of bornTo(w, familyId)) {
      const person = w.persons[id]!;
      if (id !== w.playerId && yearsBetween(person.birthDay, w.day) === OF_AGE) person.repIndustry = Math.max(person.repIndustry, byName(w, familyId));
    }
  }
}

/** The company has grown for good, or anybody may buy it, for the first time: it is to the credit of the families of who founded it and is still there. */
export function onGrown(w: World, c: Company): void {
  if (Object.keys(w.houses).length === 0) return;
  const families = new Set(Object.keys(blocOf(w, c)).map(Number).filter((id) => isFounder(w, c, id)).map((id) => houseOf(w, id)));
  for (const familyId of families) if (familyId !== null) bumpPrestige(w, familyId, w.pack.params.houses.prestige.founder);
}

/** The company has failed, and still says who led it and whose it was: that is a blow to the name of either. Not of one that had not come beyond its first sales. */
export function onFailure(w: World, c: Company): void {
  if (c.stage === 'idea' || c.stage === 'seed' || Object.keys(w.houses).length === 0) return;
  const answer = [w.day - c.ceoSinceDay >= LED_DAYS ? c.ceoId : null, controllerOf(blocOf(w, c), c.sharesOutstanding)];
  for (const familyId of new Set(answer.map((id) => (id === null ? null : houseOf(w, id))))) if (familyId !== null) bumpPrestige(w, familyId, -w.pack.params.houses.prestige.bankrupt);
}

// ---- What it gives

/** The fame that the name of that family is worth to who has done nothing yet: a part of its prestige, and never beyond so many stars. */
function byName(w: World, familyId: Id): number {
  const { childPart, childStars } = w.pack.params.houses.prestige;
  return Math.min((childStars - 1) / 4, childPart * prestigeOf(w, familyId));
}

/**
 * What somebody who comes into the world begins with: as anybody; of a great family what its name is worth, if it is more. In a game begun before them only once they are of age (`stepPrestigeYear`): until then it
 * goes on as it did.
 */
export const startingFame = (w: World, personId: Id, familyId: Id): number =>
  (w.pack.params.houses.reach === 'world' ? Math.max(initialFame(w, personId), byName(w, familyId)) : initialFame(w, personId));

/** The fame that the name alone gives to who comes after the head of the family that is played: the greater of this and of what passes from who came before (`inheritedFame`), never the two together. */
export function fameOfName(w: World): number {
  const familyId = playedHouse(w);
  return familyId === null ? 0 : byName(w, familyId);
}
