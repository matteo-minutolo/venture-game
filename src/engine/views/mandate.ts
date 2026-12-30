/** What the player may do in a company for the post they have there: which powers, who has the last word, within which figures. */
import { monthsOfCash } from '../founding';
import { isoFromDay } from '../calendar';
import { seatBackFrom } from '../careers';
import { bodyOf } from '../governance';
import { isByIdea } from '../ideaWorth';
import { moneyLasts, RETRY_DAYS, usualTarget } from '../rounds';
import { payTerms, powerBlock, roundTerms, URGENT_RUNWAY_MONTHS } from '../mandate';
import { hasDirectors, holdsPost, seatOf } from '../roles';
import { challengeOutlook } from '../setbacks';
import { POWERS } from '../types';
import type { Company, Id, MotionKind, Power, World } from '../types';
import type { ChallengeAnswer, CompanyView, PowerDecider } from '../viewTypes';
import { stateOf } from './common';

type MandateView = Pick<CompanyView, 'mandate' | 'deciders' | 'roundTerms' | 'payTerms' | 'delegation' | 'challengeAnswer' | 'seatBack'>;

/** For who has no post there, or only watches, and for a company that is no more. */
export const NO_MANDATE: MandateView = {
  mandate: null, deciders: null, roundTerms: null, payTerms: null, delegation: null, challengeAnswer: null, seatBack: null,
};

const forEachPower = <T>(of: (power: Power) => T) =>
  Object.fromEntries(POWERS.map((power) => [power, of(power)])) as Record<Power, T>;

/** What is put to a vote for the powers that the head of finance has too. */
const MOTION_OF = { round: 'capitalIncrease', dividend: 'dividend' } as const satisfies Partial<Record<Power, MotionKind>>;

/** Who decides, in the company as it is today, what that person asks for. */
function deciderOf(w: World, c: Company, personId: Id, power: Power): PowerDecider {
  switch (power) {
    case 'hire':
    case 'dismiss':
    case 'delegate':
      return 'leader';
    case 'seekSale':
    case 'listing':
      return 'shareholders';
    case 'course':
      return hasDirectors(c) ? 'board' : 'leader';
    case 'purchase':
    case 'ownPay':
      // A board with nobody on it leaves these to nobody else.
      return c.board === null ? 'leader' : 'board';
    case 'round':
    case 'dividend':
      if (c.board === null && c.ceoId === personId) return 'leader';
      return bodyOf(w, c.id, MOTION_OF[power]) === 'board' ? 'board' : 'shareholders';
  }
}

/** What the company does against whoever may overtake it, if the player leads it and it is not too late. */
export function challengeAnswerOf(w: World, obs: Id, c: Company): ChallengeAnswer | null {
  if (c.challenge === undefined || c.ceoId !== obs || (stateOf(w, obs)?.gameOver ?? true)) return null;
  const outlook = challengeOutlook(w, obs, c);
  return outlook === null ? null : { effort: c.challenge.effort ?? 0, outlook };
}

/** When the player may sit again in person where somebody does in their right; null if nobody does. */
function seatBackOf(w: World, obs: Id, c: Company): CompanyView['seatBack'] {
  const isLeft = seatOf(c, obs) === null && (c.board?.seats ?? []).some(({ holderId }) => holderId === obs);
  if (!isLeft) return null;
  const from = seatBackFrom(w, obs, c.id);
  return { fromIso: from === null || from <= w.day ? null : isoFromDay(from) };
}

/** For how long the money of an idea still lasts, for who may not ask for more because of it. */
function lastingView(w: World, c: Company): { months: number | null; below: number } {
  const months = moneyLasts(w, c)!;
  return { months: Number.isFinite(months) ? Math.floor(months) : null, below: w.pack.params.founder.idea.rounds.askBelowMonths };
}

export function mandateView(w: World, obs: Id, c: Company): MandateView {
  const state = stateOf(w, obs);
  if (state === null || state.gameOver) return NO_MANDATE;
  const seatBack = seatBackOf(w, obs, c);
  if (!holdsPost(w, obs, c.id)) return { ...NO_MANDATE, seatBack };
  const leads = c.ceoId === obs;
  const round = (leads || c.execs.finance?.personId === obs) && c.sharesOutstanding > 0 ? roundTerms(w, obs, c) : null;
  const pay = leads ? payTerms(w, obs, c) : null;
  return {
    mandate: forEachPower((power) => powerBlock(w, obs, c.id, power)),
    deciders: forEachPower((power) => deciderOf(w, c, obs, power)),
    roundTerms: round && {
      // Shares have whole prices: this is the lowest that is not below what they think.
      estimate: Math.floor(round.estimate),
      isUrgent: monthsOfCash(w, c) < URGENT_RUNWAY_MONTHS,
      minPrice: round.price[0], maxPrice: round.price[1], minTarget: round.target[0], maxTarget: round.target[1],
      ...(round.byAmount && { byAmount: round.byAmount }),
      ...(!isByIdea(w, c) && {
        usual: { target: Math.min(round.target[1], Math.max(round.target[0], usualTarget(w, c))), months: w.pack.params.roundTargetMonths, restDays: RETRY_DAYS },
      }),
      ...(round.bold && { bold: { base: round.bold.base, why: round.bold.why, ...(round.bold.why === 'lasts' && { lasts: lastingView(w, c) }) } }),
    },
    payTerms: pay && { usual: pay.usual, min: pay.band[0], max: pay.band[1] },
    delegation: leads ? { ...(state.delegated[c.id] ?? { hiring: true, funding: true }) } : null,
    challengeAnswer: challengeAnswerOf(w, obs, c),
    seatBack,
  };
}
