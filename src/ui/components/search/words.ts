/** What the search says of each: whether they would come, what they would leave, and what would change their mind. */
import type { Id } from '../../../engine/types';
import type { SoughtView } from '../../../engine/viewTypes';
import { fmtNumber, fmtStars } from '../../../i18n/format';
import { fill } from '../../../i18n/it';
import { search as t } from '../../../i18n/search';

/** Thousandths as a percentage: 25%, 7,5%. */
export const fmtPart = (permille: number): string => `${fmtStars(permille / 10)}%`;

/** `companyId`: the company they would come to, where some may work already. `verdict` in a few words, and beside it what there is more to know: why not, and what would do; or what to mind of who comes. */
export function answerWords({ answer }: Pick<SoughtView, 'answer'>, companyId: Id | null = null): { verdict: string; more: string } {
  if (answer.comes) {
    const { leaves, seats, isEarly, isUnwanted } = answer, words = { company: leaves?.companyName ?? '', n: fmtNumber(seats) };
    const verdict = leaves === null ? (seats === 0 ? t.yes : seats === 1 ? t.seat : t.seats) : seats === 0 ? t.leaves : seats === 1 ? t.leavesSeat : t.leavesSeats;
    const isFromHere = leaves !== null && leaves.companyId === companyId;
    return { verdict: isFromHere ? t.fromHere : fill(verdict, words), more: [isEarly === true && t.early, isUnwanted === true && t.unwanted].filter(Boolean).join(' ') };
  }
  const { why, unless: { friend, fameStars, together } } = answer;
  const needed = fameStars ?? together, words = { stars: needed === undefined ? '' : fmtStars(needed) };
  // Of a post they cannot have at all there is nothing that would do, and it is plain from the reason.
  const isOpen = why === 'tooGood' || why === 'betterPlace';
  const unless = friend === true ? (fameStars === undefined ? t.unless.friend : t.unless.both) : fameStars !== undefined ? t.unless.fame : together !== undefined ? t.unless.together : isOpen ? t.unless.none : '';
  return { verdict: fill(t.no, { why: t.why[why] }), more: fill(unless, words) };
}
