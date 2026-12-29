/** What leaving a post costs the player: said before they resign, and before they hand it over to somebody of their choice. */
import type { CareerView, ResignView } from '../engine/viewTypes';
import { fmtNumber, fmtPay, fmtStars } from '../i18n/format';
import { fill, it } from '../i18n/it';
import { tradesOnceLeft } from './tradesOnceLeft';

const t = it.career.jobs.resign;
type Post = CareerView['posts'][number];

/** Whether they work there: only these posts are paid in place of the salary they have without one. */
export const isOperative = ({ kind }: Post) => kind === 'ceo' || kind === 'cLevel';

/** What it costs them in fame, and why. */
function fameText({ fameLost, leftEarly, inCrisis }: ResignView): string {
  // To the hundredth: less than a tenth of a star is common.
  const stars = Math.round(fameLost * 100) / 100;
  return stars === 0 ? t.noFame : fill(t.fame, { stars: fmtStars(stars), why: t.fameWhy[leftEarly && inCrisis ? 'both' : inCrisis ? 'inCrisis' : 'leftEarly'] });
}

export function resignNote(post: Post, resign: ResignView, posts: Post[]): string {
  const isLastPaid = post.payM > 0 && !posts.some((other) => other !== post && isOperative(other) && other.payM > 0);
  return [
    post.payM > 0 && fill(t.pay, { amount: fmtPay(post.payM) }), isLastPaid && t.genericBack, fameText(resign),
    resign.sharesBack > 0 && (resign.sharesBack === 1 ? t.sharesOne : fill(t.shares, { n: fmtNumber(resign.sharesBack) })), tradesOnceLeft(resign.trades),
  ].filter(Boolean).join(' ');
}
