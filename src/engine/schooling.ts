/**
 * How the children of the player grow up: which school, who teaches them, what they study once they are of age. It decides how much of what they may be they are when they
 * begin, never how far they may go: that is what they were born with and what they have studied, as for anybody. Nothing is taught where abilities do not grow, and there nothing is asked.
 */
import { ownStudies, startCareer } from './abilities';
import { note, seenFeeling } from './bonds';
import { addMonths, yearsBetween, ymd } from './calendar';
import { setExtra } from './columns';
import { tellFamily } from './household';
import { isMinor, kinOf } from './kin';
import { GIFT_DRAW } from './kinIds';
import { abilityView } from './knowledge';
import { balance, transfer } from './ledger';
import { natureOf } from './looks';
import { keepDay, keepSchool, keepTeacher } from './moments';
import { hash01 } from './rng';
import { ABILITIES, SCHOOL_LEVELS, SCHOOLS, WORLD } from './types';
import type { Ability, Cents, CommandResult, Day, ErrorCode, Id, Person, SchoolId, Schooling, SchoolingCommand, SchoolLevel, Upbringing, World } from './types';
import type { MentorOffer, SchoolOffer, StudiesOffer } from './viewTypes';

const OF_AGE = 18;
/** From this age their parents can tell something of what they are good at; before, only what they are like. */
const TOLD_FROM = 14;
/** Who is to teach them does it for a year at the least. */
const LEAST_YEARS_TAUGHT = 1;
/** Nobody chooses among more teachers than these: the best there are. */
const MOST_MENTORS = 12;
/** Of what they wish for, which draw it is (see traits.ts and children.ts for the others of a child); and how many of them wish to work in business. */
const WISH = 21, IN_BUSINESS = 0.6;
/** Studies that who is of age does without anybody paying for them. */
const FREE: readonly SchoolLevel[] = ['diploma', 'degree'];

const OK: CommandResult = { ok: true };
const refuse = (error: ErrorCode): CommandResult => ({ ok: false, error });

const nextMonth = (day: Day): Day => addMonths(day - ymd(day).d + 1, 1);
/** How old they will be on the first of the next month: what is asked is asked before the birthday it is about. */
const ageSoon = ({ birthDay }: Person, day: Day): number => yearsBetween(birthDay, nextMonth(day));
const firstAge = (w: World): number => w.pack.params.upbringing.ages[0]!;

/**
 * Who grows up in the care of who is played: their children; the children of who was played before, who go to school on what they were left (`isWard`); and themself, if they are played before they are grown.
 * Of each there is an `upbringing`; the eldest of the dynasty first.
 */
export function inCareOf(w: World): Id[] {
  if (w.playerId === null) return [];
  const all = new Set([...(w.dynasty?.heads ?? []).flatMap(({ personId }) => kinOf(w, personId).children), ...kinOf(w, w.playerId).children, w.playerId]);
  return [...all].filter((id) => w.persons[id]?.upbringing !== undefined && w.persons[id].deathDay === null);
}

/** Whether they are neither a child of who is played nor themself: a brother or a sister, most often, left by who was played before. */
export const isWard = (w: World, id: Id): boolean => id !== w.playerId && w.playerId !== null && !kinOf(w, w.playerId).children.includes(id) && inCareOf(w).includes(id);

/** Somebody who grows up in the care of who is played, with how; null for anybody else, and once they are not any more. */
function childOf(w: World, childId: Id): { child: Person; upbringing: Upbringing } | null {
  const child = w.persons[childId];
  return child?.upbringing === undefined || !inCareOf(w).includes(childId) ? null : { child, upbringing: child.upbringing };
}

const monthly = (w: World, { school }: Pick<Upbringing, 'school'>): Cents => Math.round(w.pack.params.upbringing.schools[school].costY / 12);
/** Whether what they have pays for that school for a year: what they were left, and nobody else's money. */
const canPayFor = (w: World, id: Id, school: SchoolId): boolean => balance(w, id) >= w.pack.params.upbringing.schools[school].costY;

const isTaught = (w: World): boolean => w.pack.params.abilities.grows;

// ---- What can be told of them

/** Whether that observer can tell anything of what they are good at: of who is under age only who has them, and not before they are fourteen. */
export function canBeTold(w: World, observerId: Id, personId: Id): boolean {
  if (!isMinor(w, personId)) return true;
  return observerId === w.playerId && kinOf(w, observerId).children.includes(personId) && yearsBetween(w.persons[personId]!.birthDay, w.day) >= TOLD_FROM;
}

/** Whether what they have studied is not to be told yet, for they are still at it. */
export const isBroughtUp = (w: World, personId: Id): boolean => isMinor(w, personId) || w.persons[personId]?.upbringing !== undefined;

/** What they would like for themselves: what to study, and whether to work in a company. What they would study is, a little, what they have a gift for, as with anybody; it is theirs from the first day; whom to tell it, and when, is for who asks. */
export function wishOf(w: World, childId: Id): { field: Ability; inBusiness: boolean } {
  return { field: ownStudies(w, childId).field, inBusiness: hash01(w.seed, natureOf(w.persons[childId]!), GIFT_DRAW, WISH) < IN_BUSINESS };
}

// ---- How it begins

/** How a child of the player born that day begins to be brought up: at the school of everybody, once they are of an age for one; and who is already, is asked about at once. */
export function broughtUpFrom(w: World, birthDay: Day): Upbringing {
  const first = firstAge(w);
  const age = yearsBetween(birthDay, nextMonth(w.day));
  const isAtSchool = age >= first;
  return { school: 'state', since: addMonths(birthDay, 12 * first), mentorId: null, years: [Math.max(0, age - first), 0, 0], ...(isAtSchool && isTaught(w) && { asks: w.day }) };
}

/** Whether what waits for the player about them is what to study, and not which school. */
export function asksStudies(w: World, childId: Id): boolean {
  const child = w.persons[childId];
  const asks = child?.upbringing?.asks;
  return asks !== undefined && ageSoon(child!, asks) >= OF_AGE;
}

// ---- What there is to choose from

/** The schools that child may go to now, dearest last: any, when it is asked; at any other time those that cost less. None for who is of no age for one. */
export function schoolOffers(w: World, childId: Id): SchoolOffer[] {
  const one = childOf(w, childId);
  if (one === null || !isTaught(w) || one.upbringing.studies !== undefined || asksStudies(w, childId) || ageSoon(one.child, w.day) < firstAge(w) || !isMinor(w, childId)) return [];
  const { schools } = w.pack.params.upbringing;
  const { school: now, asks } = one.upbringing;
  return SCHOOLS.map((school) => ({ school, costY: schools[school].costY })).filter(({ school, costY }) => asks !== undefined || (school !== now && costY < schools[now].costY));
}

/** What who is about to be of age may study: as far, for as long and at the cost of whoever makes a character of their own. */
export function studiesOffers(w: World, childId: Id): StudiesOffer[] {
  if (childOf(w, childId) === null || !asksStudies(w, childId)) return [];
  const { schools } = w.pack.params.creation;
  const { field: wished } = wishOf(w, childId);
  return SCHOOL_LEVELS.filter((level) => level !== 'basic').flatMap((level) => ABILITIES.map((field) => ({
    level, field, years: yearsOf(w, level), cost: schools[level].cost, ...(field === wished && { isWished: true as const }),
  })));
}

/** From the day they are of age. */
const yearsOf = (w: World, level: SchoolLevel): number => Math.max(0, w.pack.params.creation.schools[level].minAge - OF_AGE);

/** What somebody is best at, as far as the player can tell. */
function bestOf(w: World, personId: Id): { ability: Ability; at: number } {
  const all = ABILITIES.map((ability) => ({ ability, at: abilityView(w, w.playerId!, personId, ability).at }));
  return all.reduce((best, one) => (one.at > best.at ? one : best));
}

/** Why nobody may be chosen to teach them now; null if somebody may. */
export function mentorBlock(w: World, child: Person): 'underAge' | 'tooLate' | null {
  const age = yearsBetween(child.birthDay, w.day);
  return age < w.pack.params.upbringing.mentor.fromAge ? 'underAge' : age >= OF_AGE - LEAST_YEARS_TAUGHT ? 'tooLate' : null;
}

/** Who, among those the player knows, would teach that child: they think well of the player and are good at something, both as far as the player can tell. The best first. */
export function mentorOffers(w: World, childId: Id): MentorOffer[] {
  const one = childOf(w, childId);
  if (one === null || !isTaught(w) || mentorBlock(w, one.child) !== null) return [];
  const { opinion, stars } = w.pack.params.upbringing.mentor;
  return Object.keys(w.player!.met).map(Number)
    .filter((id) => id !== childId && id !== w.playerId && w.persons[id]?.deathDay === null && !isMinor(w, id) && seenFeeling(w, id) >= opinion)
    .map((mentorId) => ({ mentorId, ...bestOf(w, mentorId) }))
    .filter(({ at }) => at >= stars)
    .sort((a, b) => b.at - a.at || a.mentorId - b.mentorId)
    .slice(0, MOST_MENTORS)
    .map(({ mentorId, ability }) => ({ mentorId, ability }));
}

// ---- What the player asks

/** From now on: `more` in the place of what there was; and nothing is asked any more. */
function goOn(child: Person, before: Upbringing, more: Partial<Upbringing>): void {
  const upbringing = { ...before, ...more };
  delete upbringing.asks;
  setExtra(child, 'upbringing', upbringing);
}

function chooseSchool(w: World, { personId, school, costY }: Extract<SchoolingCommand, { c: 'chooseSchool' }>): CommandResult {
  const one = childOf(w, personId);
  if (one === null) return refuse('notYours');
  const { child, upbringing } = one;
  if (ageSoon(child, w.day) < firstAge(w)) return refuse('underAge');
  const offer = schoolOffers(w, personId).find((each) => each.school === school);
  if (offer === undefined) return refuse(school === upbringing.school ? 'alreadySo' : 'notAllowed');
  if (costY !== offer.costY) return refuse('termsChanged');
  // The first begins with their birthday, and is then the one they are in.
  const { asks } = upbringing;
  // The question that comes before the first of all may be answered some days after it has begun.
  const isFirst = upbringing.since > w.day || (asks !== undefined && ageSoon(child, asks) === firstAge(w));
  goOn(child, upbringing, school === upbringing.school || upbringing.since > w.day ? { school } : { school, since: w.day });
  // To choose for a brother or a sister a school that their part does not pay for is to pay for it (R224).
  const { helped, ...by } = child.upbringing!, isHelped = isWard(w, personId) && !canPayFor(w, personId, school);
  if (isHelped !== (helped === true)) setExtra(child, 'upbringing', isHelped ? { ...by, helped: true } : by);
  if (isFirst || school !== upbringing.school) keepSchool(w, personId, school, isFirst, true);
  return OK;
}

/** They study that from the day they are of age, whoever has chosen it. */
function begin(w: World, child: Person, { level, field }: Schooling): void {
  goOn(child, child.upbringing!, { studies: { level, field, until: addMonths(child.birthDay, 12 * (OF_AGE + yearsOf(w, level))) } });
}

function chooseStudies(w: World, playerId: Id, { personId, level, field, cost }: Extract<SchoolingCommand, { c: 'chooseStudies' }>): CommandResult {
  const one = childOf(w, personId);
  if (one === null) return refuse('notYours');
  if (!asksStudies(w, personId)) return refuse(one.upbringing.studies === undefined ? 'underAge' : 'notAllowed');
  const offer = studiesOffers(w, personId).find((each) => each.level === level && each.field === field);
  if (offer === undefined) return refuse('notFound');
  if (cost !== offer.cost) return refuse('termsChanged');
  // Of who was left something, from that as long as it is enough.
  const payerId = isWard(w, personId) && balance(w, personId) >= cost ? personId : playerId;
  if (cost > Math.max(0, balance(w, payerId))) return refuse('insufficientCash');
  if (cost > 0) transfer(w, payerId, WORLD, cost, 'living');
  begin(w, one.child, { level, field });
  note(w, personId, playerId, offer.isWished === true ? 'wishHelped' : 'wishDenied');
  keepDay(w, personId, 'studies', { detail: `${level} ${field}`, mine: true, against: offer.isWished !== true });
  return OK;
}

function chooseMentor(w: World, { personId, mentorId }: Extract<SchoolingCommand, { c: 'chooseMentor' }>): CommandResult {
  const one = childOf(w, personId);
  if (one === null) return refuse('notYours');
  const { child, upbringing } = one;
  // That somebody teaches them no more may be said at any time.
  if (mentorId !== null || upbringing.mentorId === null) {
    const block = mentorBlock(w, child);
    if (block !== null) return refuse(block);
  }
  if (mentorId === upbringing.mentorId) return refuse('alreadySo');
  if (mentorId !== null && !mentorOffers(w, personId).some((offer) => offer.mentorId === mentorId)) return refuse('notAllowed');
  setExtra(child, 'upbringing', { ...upbringing, mentorId });
  if (mentorId !== null) keepTeacher(w, personId, mentorId, bestOf(w, mentorId).ability);
  return OK;
}

export function carryOutSchooling(w: World, playerId: Id, cmd: SchoolingCommand): CommandResult {
  switch (cmd.c) {
    case 'chooseSchool':
      return chooseSchool(w, cmd);
    case 'chooseStudies':
      return chooseStudies(w, playerId, cmd);
    case 'chooseMentor':
      return chooseMentor(w, cmd);
  }
}

// ---- As time goes by

/** What nobody has chosen for them they choose by themselves: what they like, as far as they get without anybody paying for it. */
function choosesAlone(w: World, child: Person): Schooling {
  const { level, field } = ownStudies(w, child.id);
  return { level: FREE.includes(level) ? level : level === 'top' ? 'degree' : 'diploma', field };
}

/** The end of their studies: what they can do is written, with what their schools and who taught them have given; from now on they live and learn as anybody. */
function finish(w: World, child: Person): void {
  const { studies, years, mentorId } = child.upbringing!;
  const { schools, mentor } = w.pack.params.upbringing;
  const ahead = SCHOOLS.reduce((sum, school, i) => sum + years[i]! * schools[school].ahead, 0) / (OF_AGE - firstAge(w));
  const taught = mentorId === null ? null : { ability: bestOf(w, mentorId).ability, adds: mentor.adds };
  setExtra(child, 'upbringing', undefined);
  setExtra(child, 'schooling', { level: studies!.level, field: studies!.field });
  // Something in their life may have had it written before: what they had learnt by then is not lost.
  const before = child.abilities;
  setExtra(child, 'abilities', undefined);
  startCareer(w, child.id, { ahead, taught });
  if (before !== undefined && child.abilities !== undefined) {
    child.abilities = child.abilities.map((x, i, all) => (i < ABILITIES.length ? Math.min(all[i + ABILITIES.length]!, Math.max(x, before[i]!)) : x));
  }
  if (yearsOf(w, studies!.level) === 0) return;
  tellFamily(w, 'studiesOver', child.id, {});
  keepDay(w, child.id, 'studiesOver', { detail: `${studies!.level} ${studies!.field}` });
}

/**
 * A month of school of a brother or a sister is paid from what they were left; once that does not pay for a year of it, nor does who is played, who is asked about it, they go to the school of everybody. So
 * does who is played, if they are not of age and have not enough.
 */
function payOwnSchool(w: World, child: Person): void {
  const { upbringing } = child, isPlayed = child.id === w.playerId;
  if (upbringing === undefined || upbringing.studies !== undefined || upbringing.since > w.day || upbringing.helped === true || (!isPlayed && !isWard(w, child.id))) return;
  const cost = monthly(w, upbringing);
  if (cost === 0) return;
  if (balance(w, child.id) >= cost) {
    // Of who is played it is among what living costs (`schoolingCostM`).
    if (!isPlayed) transfer(w, child.id, WORLD, cost, 'living');
    return;
  }
  const { asks } = upbringing;
  setExtra(child, 'upbringing', { ...upbringing, school: 'state', since: w.day, asks: asks ?? w.day });
}

function stepChild(w: World, child: Person): void {
  payOwnSchool(w, child);
  const upbringing = child.upbringing!;
  if (upbringing.studies === undefined && upbringing.asks !== undefined && w.day >= upbringing.asks + w.pack.params.upbringing.answerDays) {
    if (asksStudies(w, child.id)) {
      const alone = choosesAlone(w, child);
      begin(w, child, alone);
      keepDay(w, child.id, 'studies', { detail: `${alone.level} ${alone.field}` });
    } else {
      // The question that comes before the first school; at the others nobody has chosen another.
      if (ageSoon(child, upbringing.asks) === firstAge(w)) keepSchool(w, child.id, upbringing.school, true, false);
      goOn(child, upbringing, {});
    }
  }
  const { studies, years, school, asks } = child.upbringing!;
  if (studies !== undefined) {
    if (w.day >= studies.until && !isMinor(w, child.id)) finish(w, child);
    return;
  }
  // The birthday that comes before the next first of the month, if there is one.
  const age = ageSoon(child, w.day);
  if (age === yearsBetween(child.birthDay, w.day) || age < firstAge(w) || asks !== undefined) return;
  // Of the year that is ending: whatever is chosen now is for the next.
  const next = age === firstAge(w) ? years : years.map((n, i) => (SCHOOLS[i] === school ? n + 1 : n));
  const isAsked = age === OF_AGE || w.pack.params.upbringing.ages.includes(age);
  if (age === OF_AGE && !isTaught(w)) setExtra(child, 'upbringing', undefined);
  else setExtra(child, 'upbringing', { ...child.upbringing!, years: next, ...(isAsked && isTaught(w) && { asks: w.day }) });
}

/** Each first of the month: a choice comes, or goes unanswered; a year of school ends; so do the studies, and `upbringing` with them. */
export function stepSchoolingMonth(w: World): void {
  for (const id of inCareOf(w)) stepChild(w, w.persons[id]!);
}

/** What the schools of the children cost who is played a month, their own among them; and that of a brother or a sister they have chosen to pay for. */
export function schoolingCostM(w: World): Cents {
  return inCareOf(w).reduce((sum, id) => {
    const { upbringing } = w.persons[id]!;
    if (upbringing!.studies !== undefined || upbringing!.since > w.day || !isMinor(w, id) || (upbringing!.helped !== true && isWard(w, id))) return sum;
    return sum + monthly(w, upbringing!);
  }, 0);
}

/**
 * Who is played has changed. Whoever the one before brought up goes on growing up, on what they were left (`payOwnSchool`): a choice that waited goes on waiting, for who is played now. Somebody who is played
 * before they are grown goes to school by themself, also if nobody had said to which, as of a nephew.
 */
export function takeInCharge(w: World, beforeId: Id): void {
  const me = w.persons[w.playerId!]!;
  if (me.upbringing === undefined && isMinor(w, me.id)) setExtra(me, 'upbringing', broughtUpFrom(w, me.birthDay));
  for (const id of [...kinOf(w, beforeId).children, me.id]) {
    const { upbringing } = w.persons[id] ?? {};
    // Nobody else gives them another name.
    if (upbringing !== undefined) setExtra(w.persons[id]!, 'upbringing', { ...upbringing, named: true });
  }
}
