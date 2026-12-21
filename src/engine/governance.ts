/**
 * Shareholder motions: opening, voting by share count and resolution. Outcomes
 * are not applied here: the daily tick does that with the motions returned by
 * `stepMotionsDay`. Every holder, the player included, votes the same way.
 */
import { holdersOf, stake } from './captable';
import { newId } from './ledger';
import type { Company, Id, Motion, MotionKind, World } from './types';
import { companyOf } from './util';

const RETENTION_DAYS = 365;

const THRESHOLDS: Record<MotionKind, Motion['threshold']> = {
  acquisition: 'twoThirds',
  capitalIncrease: 'twoThirds',
  ipo: 'twoThirds',
  liquidation: 'twoThirds',
  seekSale: 'twoThirds',
  dividend: 'simple',
  replaceCeo: 'simple',
};

type Outcome = 'passed' | 'rejected';

function motionsById(w: World): Motion[] {
  return Object.values(w.motions).sort((a, b) => a.id - b.id);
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

/** Abstentions do not count; without votes the motion is rejected. */
function finalOutcome(w: World, m: Motion): Outcome {
  const { yes, no } = tally(companyOf(w, m.companyId), m);
  if (yes + no === 0) return 'rejected';
  const passed = m.threshold === 'simple' ? yes > no : 3 * yes >= 2 * (yes + no);
  return passed ? 'passed' : 'rejected';
}

export function openMotion(
  w: World,
  companyId: Id,
  kind: MotionKind,
  proposerId: Id | null,
  payload: Record<string, number> = {},
): Motion {
  companyOf(w, companyId);
  const duplicate = Object.values(w.motions).some(
    (m) => m.status === 'open' && m.companyId === companyId && m.kind === kind,
  );
  if (duplicate) throw new Error(`a ${kind} motion is already open for company ${companyId}`);
  const motion: Motion = {
    id: newId(w),
    companyId,
    kind,
    proposerId,
    openedDay: w.day,
    deadlineDay: w.day + w.pack.params.motionDays,
    threshold: THRESHOLDS[kind],
    votes: {},
    payload: { ...payload },
    status: 'open',
    reported: false,
  };
  w.motions[motion.id] = motion;
  return motion;
}

/** True if an acquisition or a listing is being voted, or has passed but is not applied yet. */
export function isDecidingExit(w: World, companyId: Id): boolean {
  return Object.values(w.motions).some(
    (m) =>
      m.companyId === companyId &&
      (m.kind === 'acquisition' || m.kind === 'ipo') &&
      (m.status === 'open' || (m.status === 'passed' && !m.reported)),
  );
}

/** Records or replaces a vote; closes the motion if that settles it. */
export function castVote(w: World, motionId: Id, holderId: Id, vote: 'yes' | 'no'): void {
  const motion = w.motions[motionId];
  if (motion === undefined) throw new Error(`unknown motion ${motionId}`);
  if (motion.status !== 'open') throw new Error(`motion ${motionId} is not open`);
  if ((companyOf(w, motion.companyId).shares[holderId] ?? 0) === 0) {
    throw new Error(`holder ${holderId} has no shares of company ${motion.companyId}`);
  }
  motion.votes[holderId] = vote;
  motion.status = earlyOutcome(w, motion) ?? 'open';
}

/** Whether the holder's stake gives them the right to put a motion on the agenda. */
export function canPropose(w: World, companyId: Id, holderId: Id): boolean {
  // Division is correctly rounded, so a stake of exactly the threshold compares equal to it.
  const held = stake(w, companyId, holderId);
  return held > 0 && held >= w.pack.params.agendaThreshold;
}

/**
 * Collects the AI votes of motions opened yesterday, closes what is settled or
 * due, and returns every motion passed or rejected since the previous call
 * (votes cast in between included), by ascending id. `aiVote` returning null
 * means abstaining.
 */
export function stepMotionsDay(
  w: World,
  aiVote: (m: Motion, holderId: Id) => 'yes' | 'no' | null,
): Motion[] {
  const resolved: Motion[] = [];
  for (const m of motionsById(w)) {
    if (m.status === 'open') {
      if (w.day === m.openedDay + 1) {
        for (const { holderId } of holdersOf(w, m.companyId)) {
          if (m.votes[holderId] !== undefined) continue;
          const vote = aiVote(m, holderId);
          if (vote !== null) m.votes[holderId] = vote;
        }
      }
      m.status = earlyOutcome(w, m) ?? (w.day >= m.deadlineDay ? finalOutcome(w, m) : 'open');
    }
    if (m.status === 'open') continue;
    if (!m.reported && m.status !== 'void') {
      m.reported = true;
      resolved.push(m);
    } else if (w.day - m.openedDay > RETENTION_DAYS) {
      delete w.motions[m.id];
    }
  }
  return resolved;
}

/**
 * Cancels the company's motions still awaiting an outcome: the open ones and
 * those closed by a vote but not yet returned by `stepMotionsDay`.
 */
export function voidMotionsOf(w: World, companyId: Id): void {
  for (const m of Object.values(w.motions)) {
    if (m.companyId === companyId && !m.reported) m.status = 'void';
  }
}
