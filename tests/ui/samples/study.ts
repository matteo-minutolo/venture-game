/** Sample courses, on which their screen is built before the engine offers any: see ../samples.test.ts. */
import type { CareerView, CourseEnd, CourseOffer } from '../../../src/engine/viewTypes';
import { CAREER } from './career';

const offer = (change: Partial<CourseOffer>): CourseOffer => ({
  courseId: 'breve', ability: 'finance', sectorId: null, cost: 3_000_00, months: 3, attention: 10, after: 25, focus: 1, focusAfter: 1, part: 1, gives: 'less', nearLimit: false,
  raises: false, level: null, block: null, ...change,
});

/** One of each, and one for each reason not to start it. */
export const COURSES: CourseOffer[] = [
  offer({}),
  offer({ ability: 'lead', part: 0.5 }),
  offer({ courseId: 'specializzazione', cost: 15_000_00, months: 9, attention: 15, after: 30, part: 0, gives: null, nearLimit: true, block: 'nothingToLearn' }),
  offer({ courseId: 'master', cost: 45_000_00, months: 18, attention: 25, after: 115, focusAfter: 0.8, raises: true }),
  offer({ courseId: 'serale', cost: 12_000_00, months: 36, attention: 20, after: 35, raises: true, level: null, block: 'levelReached' }),
  offer({ courseId: 'serale', ability: 'lead', cost: 12_000_00, months: 36, attention: 20, after: 35, raises: true, level: 'degree' }),
  offer({ courseId: 'coach', ability: 'lead', cost: 60_000_00, months: 6, block: 'insufficientCash' }),
  offer({ courseId: 'settore', ability: null, sectorId: 'software', gives: null, cost: 8_000_00, months: 4, attention: 15, after: 30 }),
];

/** Three months into a course of nine. */
export const CAREER_STUDYING: CareerView = {
  ...CAREER, attention: 30,
  study: { courseId: 'specializzazione', ability: 'finance', sectorId: null, fromIso: '2030-01-10', untilIso: '2030-10-10', attention: 15, cost: 15_000_00 },
  raised: { times: 1, lastIso: '2028-01-01' },
  studied: [
    { courseId: 'settore', ability: null, sectorId: 'software', dateIso: '2029-11-20' },
    { courseId: 'breve', ability: 'finance', sectorId: null, dateIso: '2028-06-02' },
  ],
};

export const COURSE_FINISHED: CourseEnd = { courseId: 'master', ability: 'finance', outcome: 'finished', before: 2.5, after: 3, upTo: 4 };
export const COURSE_LEFT: CourseEnd = { courseId: 'breve', ability: 'lead', outcome: 'left' };
