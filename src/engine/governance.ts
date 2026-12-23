/**
 * Shareholder motions: opening, voting by share count and resolution. Outcomes
 * are not applied here: the daily tick does that with the motions returned by
 * `stepMotionsDay`. Every holder, the player included, votes the same way.
 */
import { yearsBetween } from './calendar';
import { companiesOf, holdersOf, isFounder, stake } from './captable';
import { runwayMonths } from './financials';
import { aiEstimateValue } from './investors';
import { stars } from './knowledge';
import { newId } from './ledger';
import { playerOf } from './playerBooks';
import { PUBLIC } from './types';
import type { Company, Id, Motion, MotionKind, MotionResult, World } from './types';
import { companyOf } from './util';
import { annualProfit } from './valuation';

const RETENTION_DAYS = 365;
/** What a founder still running the company wants on top of its value to sell it. */
const FOUNDER_CEO_PREMIUM = 0.2;
/** A CEO who seems worse than this many stars should go. */
const POOR_CEO_STARS = 2.5;
/** After this many years a fund wants its money back. */
const FUND_EXIT_YEARS = 6;

/** The majority each kind of motion needs. */
export const THRESHOLDS: Record<MotionKind, Motion['threshold']> = {
  acquisition: 'twoThirds',
  capitalIncrease: 'twoThirds',
  ipo: 'twoThirds',
  liquidation: 'twoThirds',
  seekSale: 'twoThirds',
  dividend: 'simple',
  replaceCeo: 'simple',
  course: 'simple',
  ceoPay: 'simple',
  electChair: 'simple',
  acquire: 'simple',
  appointIndependent: 'simple',
  revokeIndependent: 'simple',
};

type Outcome = 'passed' | 'rejected';

/** The company's motions that are open, or closed by a vote but not yet returned by `stepMotionsDay`. */
export function pendingMotions(w: World, companyId: Id): Motion[] {
  return companyOf(w, companyId).pendingMotionIds.map((id) => w.motions[id]!);
}

/** Forgets the motions that ended long ago. */
function forgetOldMotions(w: World): void {
  const isOld = (id: Id) => {
    const m = w.motions[id]!;
    return m.status !== 'open' && w.day - m.openedDay > RETENTION_DAYS;
  };
  // Ids ascend with the opening day.
  if (w.motionIds.length === 0 || !isOld(w.motionIds[0]!)) return;
  w.motionIds = w.motionIds.filter((id) => {
    if (!isOld(id)) return true;
    delete w.motions[id];
    return false;
  });
}

/** Yes and no votes, weighted by the shares held now. */
function tally(company: Company, m: Motion): { yes: number; no: number } {
  const total = { yes: 0, no: 0 };
  for (const [holderId, vote] of Object.entries(m.votes)) {
    total[vote] += company.shares[Number(holderId)] ?? 0;
  }
  return total;
}

/** The outcome no further vote can change, or null. Integer arithmetic only. */
function earlyOutcome(w: World, m: Motion): Outcome | null {
  const company = companyOf(w, m.companyId);
  const total = company.sharesOutstanding;
  if (total === 0) return null;
  const { yes, no } = tally(company, m);
  if (m.threshold === 'simple') {
    if (2 * yes > total) return 'passed';
    return 2 * no >= total ? 'rejected' : null;
  }
  if (3 * yes >= 2 * total) return 'passed';
  return 3 * no > total ? 'rejected' : null;
}

/** They end or transform a holding, so the player is asked however small it is. */
const EXTRAORDINARY: readonly MotionKind[] = ['acquisition', 'liquidation', 'ipo'];

/**
 * Whether the player is to be asked about the motion, and not only free to vote:
 * by the stake from which they want the game to stop, whether or not it does stop.
 */
export function asksPlayer(w: World, { kind, companyId }: Motion): boolean {
  const player = playerOf(w);
  if (player === null) return false;
  const held = stake(w, companyId, player.id);
  return held > 0 && (EXTRAORDINARY.includes(kind) || held >= w.settings.pauseThreshold);
}

/** The outcome that no further vote can change, unless the player is asked and still has to answer. */
function settledOutcome(w: World, m: Motion): Outcome | null {
  return awaitsPlayer(w, m) && asksPlayer(w, m) ? null : earlyOutcome(w, m);
}

const mayVote = (w: World, m: Motion, holderId: Id) =>
  m.status === 'open' && (companyOf(w, m.companyId).shares[holderId] ?? 0) > 0;

/** How an open motion ends whatever the holder votes, by the votes of the others so far; or null. */
export function outcomeWithout(w: World, m: Motion, holderId: Id): Outcome | null {
  if (!mayVote(w, m, holderId)) return null;
  const votes = { ...m.votes };
  delete votes[holderId];
  return earlyOutcome(w, { ...m, votes });
}

/**
 * The votes of the holder that would settle an open motion at once: yes by passing
 * it, no by rejecting it. Null if neither would, or if the others have settled it.
 */
export function decisiveVote(w: World, m: Motion, holderId: Id): 'yes' | 'no' | 'both' | null {
  if (!mayVote(w, m, holderId) || outcomeWithout(w, m, holderId) !== null) return null;
  const leadsTo = (vote: 'yes' | 'no') =>
    earlyOutcome(w, { ...m, votes: { ...m.votes, [holderId]: vote } });
  const passes = leadsTo('yes') === 'passed';
  const rejects = leadsTo('no') === 'rejected';
  if (passes && rejects) return 'both';
  if (passes) return 'yes';
  return rejects ? 'no' : null;
}

/** Abstentions do not count; without votes the motion is rejected. */
function finalOutcome(w: World, m: Motion): Outcome {
  const { yes, no } = tally(companyOf(w, m.companyId), m);
  if (yes + no === 0) return 'rejected';
  const passed = m.threshold === 'simple' ? yes > no : 3 * yes >= 2 * (yes + no);
  return passed ? 'passed' : 'rejected';
}

/** How the vote stands now, with what `holderId` has in it. */
export function countVotes(w: World, m: Motion, holderId: Id): Omit<MotionResult, 'day'> {
  const company = companyOf(w, m.companyId);
  return {
    ...tally(company, m),
    outstanding: company.sharesOutstanding,
    playerShares: company.shares[holderId] ?? 0,
  };
}

/** Closes a motion, noting how the vote stood when there is a player who may want to know. */
function close(w: World, m: Motion, status: Exclude<Motion['status'], 'open'>): void {
  m.status = status;
  if (w.playerId === null || m.result !== undefined) return;
  m.result = { day: w.day, ...countVotes(w, m, w.playerId) };
}

/** Whether the player can still vote on the motion and has not done so. */
export function awaitsPlayer(w: World, m: Motion): boolean {
  const player = playerOf(w);
  return player !== null && !player.state.gameOver
    && m.status === 'open' && m.votes[player.id] === undefined
    && (w.companies[m.companyId]?.shares[player.id] ?? 0) > 0;
}

/** Lists again what waits for the player, after votes, trades and closings. */
export function refreshAttention(w: World): void {
  if (w.playerId === null) return;
  w.attention.motionIds = companiesOf(w, w.playerId)
    .flatMap((id) => pendingMotions(w, id))
    .filter((m) => awaitsPlayer(w, m))
    .map((m) => m.id)
    .sort((a, b) => a - b);
  // Keys that are ids are read in ascending order.
  w.attention.bidIds = Object.keys(w.player?.bids ?? {}).map(Number);
}

export function openMotion(
  w: World,
  companyId: Id,
  kind: MotionKind,
  proposerId: Id | null,
  payload: Record<string, number> = {},
): Motion {
  const company = companyOf(w, companyId);
  const duplicate = pendingMotions(w, companyId).some(
    (m) => m.status === 'open' && m.kind === kind,
  );
  if (duplicate) throw new Error(`a ${kind} motion is already open for company ${companyId}`);
  const motion: Motion = {
    id: newId(w),
    companyId,
    kind,
    proposerId,
    body: 'assembly',
    openedDay: w.day,
    votingFromDay: w.day,
    deadlineDay: w.day + w.pack.params.motionDays,
    deferredOnce: false,
    backers: [],
    order: 0,
    threshold: THRESHOLDS[kind],
    votes: {},
    // A vote on the CEO is a vote on that person: it names them, and lapses if they go first.
    payload: kind === 'replaceCeo' ? { ceoId: company.ceoId, ...payload } : { ...payload },
    status: 'open',
    reported: false,
  };
  w.motions[motion.id] = motion;
  w.motionIds.push(motion.id);
  company.pendingMotionIds.push(motion.id);
  if (awaitsPlayer(w, motion)) w.attention.motionIds.push(motion.id);
  return motion;
}

/** True if an acquisition or a listing is being voted, or has passed but is not applied yet. */
export function isDecidingExit(w: World, companyId: Id): boolean {
  return pendingMotions(w, companyId).some(
    (m) => (m.kind === 'acquisition' || m.kind === 'ipo') && m.status !== 'rejected',
  );
}

/** Records or replaces a vote; closes the motion if that settles it and the player is not still being asked. */
export function castVote(w: World, motionId: Id, holderId: Id, vote: 'yes' | 'no'): void {
  const motion = w.motions[motionId];
  if (motion === undefined) throw new Error(`unknown motion ${motionId}`);
  if (motion.status !== 'open') throw new Error(`motion ${motionId} is not open`);
  if ((companyOf(w, motion.companyId).shares[holderId] ?? 0) === 0) {
    throw new Error(`holder ${holderId} has no shares of company ${motion.companyId}`);
  }
  motion.votes[holderId] = vote;
  const outcome = settledOutcome(w, motion);
  if (outcome !== null) close(w, motion, outcome);
}

/** Whether the holder's stake gives them the right to put a motion on the agenda. */
export function canPropose(w: World, companyId: Id, holderId: Id): boolean {
  // Division is correctly rounded, so a stake of exactly the threshold compares equal to it.
  const held = stake(w, companyId, holderId);
  return held > 0 && held >= w.pack.params.agendaThreshold;
}

/**
 * How a holder run by the game votes, out of economic interest; null (abstaining)
 * for the public, the player and whoever is not a person, a fund or a live company.
 */
export function aiVote(w: World, m: Motion, holderId: Id): 'yes' | 'no' | null {
  const person = w.persons[holderId];
  if (holderId === PUBLIC || holderId === w.playerId || person?.isPlayer) return null;
  const isFund = w.funds[holderId] !== undefined;
  if (person === undefined && !isFund && w.companies[holderId] === undefined) return null;
  return isInFavour(w, companyOf(w, m.companyId), m, holderId, isFund) ? 'yes' : 'no';
}

function isInFavour(w: World, c: Company, m: Motion, holderId: Id, isFund: boolean): boolean {
  switch (m.kind) {
    case 'acquisition': {
      const offer = m.payload.pricePerShare! * c.sharesOutstanding;
      // A founder who still runs the company gives up more than money by selling. Not so who
      // leads it with shares that came with a post, or bought.
      const attachment = holderId === c.ceoId && isFounder(w, c, holderId) ? FOUNDER_CEO_PREMIUM : 0;
      return offer >= aiEstimateValue(w, holderId, c.id) * (1 + attachment);
    }
    case 'capitalIncrease': {
      const needsMoney = runwayMonths(w, c) < w.pack.params.roundRunwayTriggerMonths;
      return needsMoney && !(stake(w, c.id, holderId) > 0.5 && annualProfit(c) > 0);
    }
    case 'ipo':
    case 'dividend':
      return true;
    case 'replaceCeo': {
      const { low, high } = stars(w, holderId, c, 'ceo');
      return (low + high) / 2 < POOR_CEO_STARS;
    }
    case 'liquidation':
      return c.stage === 'decline' && annualProfit(c) < 0;
    case 'seekSale': {
      const since = w.heldSince[`${holderId}:${c.id}`] ?? w.day;
      // On the anniversary itself it is exactly that many years, not more.
      return c.stage === 'decline' || (isFund && yearsBetween(since, w.day - 1) >= FUND_EXIT_YEARS);
    }
    // Nobody opens these yet.
    case 'course':
    case 'ceoPay':
    case 'electChair':
    case 'acquire':
    case 'appointIndependent':
    case 'revokeIndependent':
      return false;
  }
}

/**
 * Collects the AI votes of motions opened yesterday, closes what is due, or settled
 * without the player being asked, and returns every motion passed or rejected since the previous call
 * (votes cast in between included), by ascending id. `voteOf` returning null
 * means abstaining.
 */
export function stepMotionsDay(
  w: World,
  voteOf: (m: Motion, holderId: Id) => 'yes' | 'no' | null,
): Motion[] {
  const resolved: Motion[] = [];
  for (const id of w.motionIds) {
    const m = w.motions[id]!;
    if (m.reported || m.status === 'void') continue;
    const company = companyOf(w, m.companyId);
    if (m.status === 'open') {
      if (w.day === m.openedDay + 1) {
        for (const { holderId } of holdersOf(w, m.companyId)) {
          if (m.votes[holderId] !== undefined) continue;
          const vote = voteOf(m, holderId);
          if (vote !== null) m.votes[holderId] = vote;
        }
      }
      const outcome = settledOutcome(w, m) ?? (w.day >= m.deadlineDay ? finalOutcome(w, m) : null);
      if (outcome !== null) close(w, m, outcome);
    }
    if (m.status === 'open') continue;
    m.reported = true;
    company.pendingMotionIds = company.pendingMotionIds.filter((pending) => pending !== id);
    resolved.push(m);
  }
  forgetOldMotions(w);
  return resolved;
}

/** Whether the motion is about a CEO who no longer leads the company. */
export function namesFormerCeo(c: Company, m: Motion): boolean {
  return m.kind === 'replaceCeo' && m.payload.ceoId !== undefined && m.payload.ceoId !== c.ceoId;
}

/**
 * Once somebody else leads the company, cancels the votes still awaiting an outcome
 * on removing whoever led it before: they must not fall on the successor.
 */
export function voidFormerCeoMotions(w: World, c: Company): void {
  const lapsed = pendingMotions(w, c.id).filter((m) => namesFormerCeo(c, m));
  if (lapsed.length === 0) return;
  for (const m of lapsed) close(w, m, 'void');
  c.pendingMotionIds = c.pendingMotionIds.filter((id) => !lapsed.some((m) => m.id === id));
}

/**
 * Cancels the company's motions still awaiting an outcome: the open ones and
 * those closed by a vote but not yet returned by `stepMotionsDay`.
 */
export function voidMotionsOf(w: World, companyId: Id): void {
  for (const m of pendingMotions(w, companyId)) close(w, m, 'void');
  companyOf(w, companyId).pendingMotionIds = [];
}
