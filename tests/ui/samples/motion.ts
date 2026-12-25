/** Sample items of a board as its Chair sees them: see ../samples.test.ts. */
import type { MotionView } from '../../../src/engine/viewTypes';
import { motion } from '../helpers';

/** Waits for the next meeting of the board of Alfa; the Chair may put it off. */
export const ITEM_FOR_CHAIR: MotionView = motion({
  kind: 'course', body: 'board', summary: { course: 0 }, votingFromIso: '2027-04-01', deadlineIso: '2027-04-15',
  daysLeft: 104, waitsForMeeting: true, waitsForMe: false, seats: 5, heads: { yes: 0, no: 0 }, myVotes: 1,
  boardVotes: [{ person: { id: 1, name: 'Anna Bruni', fameStars: 1.5 }, vote: null, isChair: true, mine: true }],
  deferral: { available: true, reason: null },
});

/** A change of CEO, which no Chair may put off. */
export const PROTECTED_ITEM: MotionView = {
  ...ITEM_FOR_CHAIR, id: 10, kind: 'replaceCeo', summary: motion().summary, deferral: { available: false, reason: 'protected' },
};
