/**
 * Courses for adults: what they cost in money and attention, and what they leave. One at a time; the lesson comes on the last day,
 * and who leaves before has nothing. Only the player follows any: the people of the game learn elsewhere (`elsewhereY`), and that is
 * all that is said of them. Nothing is drawn at random.
 */
import { abilityOf, hasRaiseLeft, learn, raisedTo, raisePotential, taught } from './abilities';
import { personOf } from './beside';
import { addMonths, yearsBetween } from './calendar';
import type { CourseDef } from './characterPack';
import { setExtra } from './columns';
import { abilityView } from './knowledge';
import { balance, transfer } from './ledger';
import { written } from './marks';
import type { TraitMark } from './marks';
import { attentionOf, focusOf } from './roles';
import { ABILITIES, SCHOOL_LEVELS, WORLD } from './types';
import type { Ability, Cents, CommandResult, Day, ErrorCode, Id, Person, SchoolLevel, Study, StudyBlock, StudyCommand, World } from './types';
import { addWorkNews } from './workIds';

/** A course as the player may take it today, and about what. Said to them whole: nothing in it is hidden. */
export interface CourseOffer {
  courseId: string;
  /** One of the two, as in `Study`. */
  ability: Ability | null;
  sectorId: string | null;
  cost: Cents;
  months: number;
  /** The points of attention it takes, those of the player with it (and without any other they follow), and what their operative posts are worth before and after, 0..1. */
  attention: number;
  after: number;
  focus: number;
  focusAfter: number;
  /** How much of what it can teach it would teach them this time, 0..1: less the second time, and late in life; 0 when there is nothing left. */
  part: number;
  /**
   * About how much it would leave them today, with their age and their character in it: half a star or so, or more; less than that; hardly
   * anything. Null for a course about a sector, and when there is nothing left to learn from it.
   */
  gives: 'half' | 'less' | 'little' | null;
  /** They are so near to how far they may go that no course would leave them much. */
  nearLimit: boolean;
  /**
   * Whether it may add to how far they may go: false for who will be too old by its end, or will still be in the years of rest after a
   * success or another course, or has had all the raises of a life. The level of studies it leads to, null for none.
   */
  raises: boolean;
  level: SchoolLevel | null;
  /** Why they may not start it now; null if they may. */
  block: StudyBlock | 'insufficientCash' | null;
}

/** What the news of a course that ended says of it (`courseEnded`); fields that say nothing are left out. */
export interface CourseEnd {
  courseId: string;
  ability?: Ability;
  sectorId?: string;
  outcome: 'finished' | 'left';
  /** Stars of the player in that ability before and after, by half stars; and how far they may go after. */
  before?: number;
  after?: number;
  upTo?: number;
  /** The level of studies it has led to. */
  level?: SchoolLevel;
}

const courseOf = (w: World, courseId: string): CourseDef | undefined => w.pack.params.study.courses.find(({ id }) => id === courseId);

/** What somebody is studying, and what it takes; null for nothing. */
export function studyOf(w: World, personId: Id): { courseId: string; ability: Ability | null; sectorId: string | null; from: Day; until: Day; attention: number; cost: Cents } | null {
  const study = personOf(w, personId)?.study;
  if (study === undefined) return null;
  const { attention, cost } = courseOf(w, study.courseId)!;
  return { ...study, attention, cost };
}

/** The points of attention that studying takes: `attentionOf` (roles.ts) counts them with those of the posts. */
export function studyAttention(w: World, personId: Id): number {
  const study = personOf(w, personId)?.study;
  return study === undefined ? 0 : courseOf(w, study.courseId)!.attention;
}

/** An ability of 0..1 is told on a scale from one star to five. */
const STARS = 4;

type About = Pick<Study, 'ability' | 'sectorId'>;

/** What each course may be about, in the order of `ABILITIES` or of the sectors. */
const subjectsOf = (w: World, { teaches }: CourseDef): About[] =>
  (teaches === 'sector'
    ? w.pack.sectors.map(({ id }) => ({ ability: null, sectorId: id }))
    : ABILITIES.filter((ability) => teaches.includes(ability)).map((ability) => ({ ability, sectorId: null })));

/** How much of what it can teach a course teaches to who ends it that day, having done it about that `times` already. */
function partOf(w: World, person: Person, times: number, day: Day): number {
  const { parts, lateFromAge, latePart } = w.pack.params.study;
  return (parts[times] ?? 0) * (yearsBetween(person.birthDay, day) >= lateFromAge ? latePart : 1);
}

const timesDone = ({ studied = [] }: Person, courseId: string, { ability, sectorId }: About): number =>
  studied.filter((done) => done.courseId === courseId && done.ability === ability && done.sectorId === sectorId).length;

/** Years in a sector that courses about it count for, to who founds a company there: `sectorYears` (founding.ts) adds them. */
export function studiedYears(w: World, personId: Id, sectorId: string): number {
  const person = w.persons[personId];
  if (person?.studied === undefined) return 0;
  const times = new Map<string, number>();
  let years = 0;
  for (const { courseId, sectorId: about, day } of person.studied) {
    if (about !== sectorId) continue;
    const n = times.get(courseId) ?? 0;
    times.set(courseId, n + 1);
    years += w.pack.params.study.sectorYears * partOf(w, person, n, day);
  }
  return years;
}

/** Whether a course that ends that day may add to how far they may go. */
function mayRaise(w: World, person: Person, { potentialStars }: CourseDef, day: Day): boolean {
  const { study: { raiseUntilAge }, abilities: { success } } = w.pack.params;
  return potentialStars > 0 && success.raise > 0 && yearsBetween(person.birthDay, day) <= raiseUntilAge && hasRaiseLeft(w, person, day);
}

/** The level of studies a course leads that person to: the next, never the last; null for none. */
function levelAfter({ schooling }: Person, { raisesLevel }: CourseDef): SchoolLevel | null {
  if (!raisesLevel || schooling === undefined) return null;
  const next = SCHOOL_LEVELS.indexOf(schooling.level) + 1;
  return next < SCHOOL_LEVELS.length - 1 ? SCHOOL_LEVELS[next]! : null;
}

/** What that part of a course raises how far somebody may go by, as a part of a whole result (`raisePotential`). */
const shareOf = (w: World, { potentialStars }: CourseDef, part: number): number => (part * potentialStars) / STARS / w.pack.params.abilities.success.raise;

/** From how many stars a course is said to give about half a star, and up to how many hardly anything; and how near to their limit nobody has much left to learn. */
const HALF = 0.35, LITTLE = 0.1, NEAR = 0.5;

/** What the course would leave them today, in words, by the same rules that `finish` goes by; and whether it is their limit that leaves little to learn. */
function leaves(w: World, personId: Id, course: CourseDef, ability: Ability | null, part: number, raises: boolean): Pick<CourseOffer, 'gives' | 'nearLimit'> {
  if (ability === null) return { gives: null, nearLimit: false };
  const { now, max } = abilityOf(w, personId, ability);
  const nearLimit = (max - now) * STARS < NEAR;
  if (part === 0) return { gives: null, nearLimit };
  const further = raises ? raisedTo(w, max, shareOf(w, course, part)) : max;
  const stars = (taught(w, personId, ability, { now, max: further }, part * course.lesson) - now) * STARS;
  return { gives: stars >= HALF ? 'half' : stars < LITTLE ? 'little' : 'less', nearLimit };
}

/**
 * Every course the player might take today, in the order of the pack and then of `ABILITIES` and of the sectors, with why not. In a
 * game where abilities do not grow, only those about a sector: the others would teach nothing. What is said of its end is reckoned on
 * the day it would end. None for anybody else, nor once the game is over.
 */
export function courseOffers(w: World, personId: Id): CourseOffer[] {
  const person = w.persons[personId];
  if (person === undefined || personId !== w.playerId || w.player?.gameOver !== false) return [];
  const { abilities: { grows }, team: { attentionLimit }, study: { courses } } = w.pack.params;
  const [others, focus, cash] = [attentionOf(w, personId) - studyAttention(w, personId), focusOf(w, personId), balance(w, personId)];
  return courses.filter(({ teaches }) => grows || teaches === 'sector').flatMap((course) => {
    const { id, cost, months, attention } = course;
    const until = addMonths(w.day, months);
    const after = others + attention;
    const level = levelAfter(person, course);
    return subjectsOf(w, course).map((about): CourseOffer => {
      const part = partOf(w, person, timesDone(person, id, about), until);
      const block = person.study !== undefined ? 'alreadyStudying'
        : course.raisesLevel && level === null ? 'levelReached'
          : part === 0 ? 'nothingToLearn'
            : cash < cost ? 'insufficientCash' : null;
      const raises = part > 0 && mayRaise(w, person, course, until);
      return {
        courseId: id, ...about, cost, months, attention, after, focus, focusAfter: Math.min(1, attentionLimit / after),
        part, raises, ...leaves(w, personId, course, about.ability, part, raises), level, block,
      };
    });
  });
}

const OK: CommandResult = { ok: true };
const refuse = (error: ErrorCode): CommandResult => ({ ok: false, error });

/** Starts a course, paid whole at once, or leaves the one they follow. */
export function carryOutStudy(w: World, playerId: Id, cmd: StudyCommand): CommandResult {
  const person = w.persons[playerId]!;
  if (cmd.c === 'leaveCourse') {
    if (person.study === undefined) return refuse('notFound');
    leave(w, person);
    return OK;
  }
  const { courseId, ability, sectorId } = cmd;
  const offer = courseOffers(w, playerId).find((one) => one.courseId === courseId && one.ability === ability && one.sectorId === sectorId);
  if (offer === undefined) return refuse('notAllowed');
  const { block, cost, part, raises, months } = offer;
  if (block !== null && block !== 'insufficientCash') return refuse(block);
  if (cmd.cost !== cost || cmd.part !== part || cmd.raises !== raises) return refuse('termsChanged');
  if (block !== null) return refuse(block);
  transfer(w, playerId, WORLD, cost, 'living');
  setExtra(person, 'study', { courseId, ability, sectorId, from: w.day, until: addMonths(w.day, months) });
  return OK;
}

/** Tells the player how their course has ended; nobody hears of the studies of others. */
function tell(w: World, personId: Id, end: CourseEnd, marks: readonly TraitMark[] = []): void {
  if (personId === w.playerId) addWorkNews(w, { kind: 'courseEnded', companyId: null, personId, data: { ...end, ...written(marks) } }, true);
}

/** What a course is about, as the news has it: only the one of the two that it is. */
const aboutOf = ({ ability, sectorId }: Study): Pick<CourseEnd, 'ability' | 'sectorId'> =>
  ({ ...(ability !== null && { ability }), ...(sectorId !== null && { sectorId }) });

/** The course ends with nothing learned and nothing given back. */
function leave(w: World, person: Person): void {
  const study = person.study!;
  setExtra(person, 'study', undefined);
  tell(w, person.id, { courseId: study.courseId, ...aboutOf(study), outcome: 'left' });
}

/** The last day of the course: it raises how far they may go, if it does, then teaches its part of the way there. */
function finish(w: World, person: Person): void {
  const { id } = person;
  const study = person.study!;
  const { courseId, ability, sectorId } = study;
  const course = courseOf(w, courseId)!;
  const part = partOf(w, person, timesDone(person, courseId, study), w.day);
  const level = levelAfter(person, course);
  const inStars = () => (ability === null ? null : abilityView(w, id, id, ability));
  const before = inStars();
  let marks: TraitMark[] = [];
  if (ability !== null) {
    if (mayRaise(w, person, course, w.day)) raisePotential(w, id, ability, shareOf(w, course, part));
    marks = learn(w, id, ability, part * course.lesson);
    if (level !== null) setExtra(person, 'schooling', { level, field: ability });
  }
  const after = inStars();
  setExtra(person, 'study', undefined);
  setExtra(person, 'studied', [...(person.studied ?? []), { courseId, ability, sectorId, day: w.day }]);
  tell(w, id, {
    courseId, ...aboutOf(study), outcome: 'finished',
    ...(before !== null && after !== null && { before: before.at, after: after.at, upTo: after.upTo }), ...(level !== null && { level }),
  }, marks);
}
/** At the end of each day: the lesson of the player, if they finish today, and the news of it (`courseEnded`). */
export function stepStudyDay(w: World): void {
  const person = w.playerId === null ? undefined : w.persons[w.playerId];
  if (person?.study !== undefined && w.day >= person.study.until) finish(w, person);
}

/** Closes the course of somebody who can follow it no more, for they have died or the game is over: as if they had left it. */
export function closeStudyOf(w: World, personId: Id): void {
  const person = w.persons[personId];
  if (person?.study !== undefined) leave(w, person);
}

/** The days of `from` to today on which they followed each course, those they left excepted, and the attention it took. */
export function studyDays(w: World, personId: Id, from: Day): { days: number; attention: number }[] {
  const { study, studied = [] } = w.persons[personId] ?? {};
  const spans = studied.map(({ courseId, day }) => {
    const course = courseOf(w, courseId)!;
    return { from: addMonths(day, -course.months), to: day, attention: course.attention };
  });
  if (study !== undefined) spans.push({ from: study.from, to: w.day, attention: courseOf(w, study.courseId)!.attention });
  return spans.map((span) => ({ days: span.to - Math.max(from, span.from), attention: span.attention })).filter(({ days }) => days > 0);
}
