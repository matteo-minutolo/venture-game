/**
 * Courses for adults: what they cost in money and attention, and what they leave. One at a time; the lesson comes on the last day,
 * and who leaves before has nothing. Only the player follows any: the people of the game learn elsewhere (`elsewhereY`), and that is
 * all that is said of them. Nothing is drawn at random.
 */
/* eslint-disable @typescript-eslint/no-unused-vars -- until the stubs have their rules */
import type { CourseDef } from './characterPack';
import type { Ability, Cents, CommandResult, Day, ErrorCode, Id, SchoolLevel, StudyBlock, StudyCommand, World } from './types';

/** A course as the player may take it today, and about what. Said to them whole: nothing in it is hidden. */
export interface CourseOffer {
  courseId: string;
  /** One of the two, as in `Study`. */
  ability: Ability | null;
  sectorId: string | null;
  cost: Cents;
  months: number;
  /** The points of attention it takes, those of the player with it, and what their operative posts are worth before and after, 0..1. */
  attention: number;
  after: number;
  focus: number;
  focusAfter: number;
  /** How much of what it can teach it would teach them this time, 0..1: less the second time, and late in life. */
  part: number;
  /** Whether it may add to how far they may go; and the level of studies it leads to, null for none. */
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
  const study = w.persons[personId]?.study;
  if (study === undefined) return null;
  const { attention, cost } = courseOf(w, study.courseId)!;
  return { ...study, attention, cost };
}

/** The points of attention that studying takes: `attentionOf` (roles.ts) counts them with those of the posts. */
export const studyAttention = (w: World, personId: Id): number => studyOf(w, personId)?.attention ?? 0;

/** Years in a sector that courses about it count for, to who founds a company there: `sectorYears` (founding.ts) adds them. STUB of Task 10: none. */
export function studiedYears(_w: World, _personId: Id, _sectorId: string): number {
  return 0;
}

/** Every course the player might take today, in the order of the pack and then of `ABILITIES` and of the sectors, with why not. STUB of Task 10: none. */
export function courseOffers(_w: World, _personId: Id): CourseOffer[] {
  return [];
}

/** Starts a course or leaves it. STUB of Task 10: refuses. */
export function carryOutStudy(_w: World, _playerId: Id, _cmd: StudyCommand): CommandResult {
  return refuse('notAllowed');
}
const refuse = (error: ErrorCode): CommandResult => ({ ok: false, error });

/** At the end of each day: the lesson of whoever finishes today, once, and the news of it (`courseEnded`). STUB of Task 10: nothing. */
export function stepStudyDay(_w: World): void {}
