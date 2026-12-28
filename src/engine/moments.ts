/**
 * What the player and somebody have lived together (`PlayerState.moments`): the life cards about them, written by lifeEvents.ts, and, of a child of the player's, the days that
 * come without a card (R206): a school, a teacher, their studies, the first job, a house of their own, a wedding, a first child. One list for each person, one limit for all.
 */
import { addMonths, yearsBetween } from './calendar';
import { HOME_UNTIL, livesAtHome } from './greatDays';
import { isMinor, kinOf } from './kin';
import { rolesOf } from './roles';
import type { DayMoment, Day, Id, MilestoneKind, Moment, World } from './types';

/** How much of all that two people have lived is kept, for each of them. */
export const MOST_MOMENTS = 12;
/** What each of those days counts for beside a card (points of opinion, or `A_TURN` of lifeEvents.ts): a day that comes in every childhood leaves its place to a card that changed something. */
const COUNTS: Record<MilestoneKind, number> = { school: 6, studies: 8, teacher: 6, studiesOver: 8, firstJob: 14, ownHome: 14, wedding: 40, firstChild: 40 };

/** Writes it down for ever, in the order of the days; of all there has been, what counted most. */
export function keepMoment(w: World, personId: Id, moment: Moment): void {
  const all = (w.player!.moments ??= {})[personId] ??= [];
  const after = all.findIndex(([day]) => day > moment[0]);
  all.splice(after === -1 ? all.length : after, 0, moment);
  // Of those that counted as little, the oldest go last: they are the ones that are told.
  if (all.length > MOST_MOMENTS) all.splice(all.reduce((least, one, i) => (one[5] <= all[least]![5] ? i : least), 0), 1);
}

/** Of who is not even remembered nothing is kept, by who is played nor in the story of who was: asked once the world has let go of whom it does (memory.ts). */
export function forgetMoments(w: World): void {
  for (const of of [w.player, ...(w.dynasty?.heads ?? [])]) {
    const moments = of?.moments;
    if (moments === undefined) continue;
    for (const key in moments) if (w.persons[Number(key)] === undefined && w.past[Number(key)] === undefined) delete moments[Number(key)];
    if (Object.keys(moments).length === 0) delete of!.moments;
  }
}

/** What goes into the story of who is played, once they are so no more (`Head.moments`): of all they have lived with everybody, as much as is kept with one person, what counted most; null for nothing. */
export function momentsOfALife(w: World): Record<Id, Moment[]> | null {
  const all = Object.entries(w.player?.moments ?? {}).flatMap(([key, moments]) => moments.map((moment) => ({ id: Number(key), moment })));
  if (all.length === 0) return null;
  const most = all.sort((a, b) => b.moment[5] - a.moment[5] || b.moment[0] - a.moment[0] || a.id - b.id).slice(0, MOST_MOMENTS);
  const kept: Record<Id, Moment[]> = {};
  for (const { id, moment } of most) (kept[id] ??= []).push(moment);
  for (const key in kept) kept[key]!.sort(([a], [b]) => a - b);
  return kept;
}

const isDay = (moment: Moment): moment is DayMoment => typeof moment[2] === 'string';
const daysOf = (w: World, childId: Id, kind: MilestoneKind): DayMoment[] => (w.player?.moments?.[childId] ?? []).filter(isDay).filter(([, one]) => one === kind);
const isChild = (w: World, id: Id): boolean => w.playerId !== null && kinOf(w, w.playerId).children.includes(id);

interface What { detail?: string; otherId?: Id | null; /** The player has chosen it. */ mine?: boolean; /** Not what they wished. */ against?: boolean; day?: Day }

/** One of those days, of a child of the player's; nothing of anybody else. */
export function keepDay(w: World, childId: Id, kind: MilestoneKind, { detail = '', otherId = null, mine = false, against = false, day = w.day }: What = {}): void {
  // What came before they were played is of who was played then, or of nobody: whoever comes after them begins with none (R225).
  if (!isChild(w, childId) || day < (w.dynasty?.heads.at(-1)?.from ?? -Infinity)) return;
  keepMoment(w, childId, [day, kind, detail, against ? 0 : 1, mine ? 1 : 0, COUNTS[kind], otherId]);
}

/** Takes away one that is as if it had never been: a school they have not begun, a teacher of a few months. */
function dropDays(w: World, childId: Id, isGone: (moment: DayMoment) => boolean): void {
  const all = w.player?.moments?.[childId];
  if (all === undefined) return;
  const left = all.filter((one) => !isDay(one) || !isGone(one));
  if (left.length > 0) w.player!.moments![childId] = left;
  else delete w.player!.moments![childId];
}

/** The school they go to from now on. `first`: the one they begin with, which may still be another until that day. */
export function keepSchool(w: World, childId: Id, school: string, first: boolean, mine: boolean): void {
  if (first) dropDays(w, childId, ([, kind]) => kind === 'school');
  keepDay(w, childId, 'school', { detail: `${first ? 'first' : 'next'} ${school}`, mine });
}

/** Who teaches them. One changed within the year leaves no trace, nor does the same one twice: a list is not filled by changing one's mind. */
export function keepTeacher(w: World, childId: Id, teacherId: Id, ability: string): void {
  dropDays(w, childId, ([day, kind, , , , , otherId]) => kind === 'teacher' && (otherId === teacherId || yearsBetween(day, w.day) < 1));
  keepDay(w, childId, 'teacher', { detail: ability, otherId: teacherId, mine: true });
}

/** The first post they have ever had, from the day they came to it; `mine`: the player leads the company, or has more than half of it. */
function lookForJob(w: World, id: Id): void {
  if (w.careers[id]?.some(({ kind }) => kind === 'ceo' || kind === 'cLevel') === true || daysOf(w, id, 'firstJob').length > 0) return;
  const role = rolesOf(w, id).filter(({ kind }) => kind === 'ceo' || kind === 'cLevel').sort((a, b) => a.sinceDay - b.sinceDay)[0];
  const c = role === undefined ? undefined : w.companies[role.companyId];
  if (role === undefined || c === undefined) return;
  const mine = c.ceoId === w.playerId || 2 * (c.shares[w.playerId!] ?? 0) > c.sharesOutstanding;
  keepDay(w, id, 'firstJob', { detail: role.area ?? 'ceo', otherId: c.id, mine, day: role.sinceDay });
}

/** The day they went to live by themselves, where nothing else tells it: neither a wedding nor the card of the room they found. */
function lookForHome(w: World, id: Id): void {
  const child = w.persons[id]!;
  if (livesAtHome(w, id) || kinOf(w, id).partners.length > 0 || daysOf(w, id, 'ownHome').length > 0) return;
  if (w.pack.lifeEvents.some(({ id: defId, leavesHome }) => leavesHome === true && w.player!.lifeLast[`${defId}:${id}`] !== undefined)) return;
  keepDay(w, id, 'ownHome', { day: Math.min(w.day, addMonths(child.birthDay, 12 * HOME_UNTIL)) });
}

/** Each first of the month: the days of their grown children that nobody tells, and that are found by looking. */
export function stepMomentsMonth(w: World): void {
  if (w.playerId === null) return;
  for (const id of kinOf(w, w.playerId).children) {
    const child = w.persons[id];
    if (child === undefined || child.deathDay !== null || isMinor(w, id) || child.upbringing !== undefined) continue;
    lookForJob(w, id);
    lookForHome(w, id);
  }
}
