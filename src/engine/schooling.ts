/** How the children of the player grow up: school, who teaches them, what they study once they are of age. STUBS of Task 5. */
import { addMonths, yearsBetween } from './calendar';
import type { Cents, CommandResult, Day, Id, SchoolingCommand, Upbringing, World } from './types';
import type { MentorOffer, SchoolOffer, StudiesOffer } from './viewTypes';

/** How a child of the player born that day begins to be brought up. STUB of Task 5. */
export function broughtUpFrom(w: World, birthDay: Day): Upbringing {
  return { school: 'state', since: addMonths(birthDay, 12 * w.pack.params.upbringing.ages[0]!), mentorId: null, years: [0, 0, 0] };
}

/** The schools that child may go to now, dearest last; none for who is of no age for one. STUB of Task 5. */
export function schoolOffers(w: World, childId: Id): SchoolOffer[] {
  void [w, childId];
  return [];
}

/** What who is about to be of age may study. STUB of Task 5. */
export function studiesOffers(w: World, childId: Id): StudiesOffer[] {
  void [w, childId];
  return [];
}

/** Who, among those the player knows, would teach that child. STUB of Task 5. */
export function mentorOffers(w: World, childId: Id): MentorOffer[] {
  void [w, childId];
  return [];
}

/** Whether what waits for a choice is what that child is to study once of age, and not a school. STUB of Task 5. */
export function asksStudies(w: World, childId: Id): boolean {
  const { birthDay, upbringing } = w.persons[childId]!;
  return upbringing?.asks !== undefined && yearsBetween(birthDay, w.day + 31) >= 18;
}

/** STUB of Task 5: nothing may be asked yet. */
export function carryOutSchooling(w: World, playerId: Id, cmd: SchoolingCommand): CommandResult {
  void [w, playerId, cmd];
  return { ok: false, error: 'notAllowed' };
}

/** Each first of the month: a choice comes, or goes unanswered; what a year of school or a mentor has taught; the end of the studies, which takes `upbringing` away. STUB of Task 5. */
export function stepSchoolingMonth(w: World): void {
  void w;
}

/** What the schools of the children cost a month. STUB of Task 5: nothing. */
export function schoolingCostM(w: World): Cents {
  void w;
  return 0;
}
