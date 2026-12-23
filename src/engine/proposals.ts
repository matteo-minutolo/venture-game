/** The motions a shareholder with enough of a company may put on its agenda, and when they may not. */
import { castVote, canPropose, isDecidingExit, openMotion, pendingMotions, weightOf } from './governance';
import { dividendOf, dividendPerShare, dividendReserve } from './lifecycle';
import { balance } from './ledger';
import { isRaising } from './rounds';
import type {
  Cents, CommandResult, Company, Id, Motion, ProposableKind, ProposalBlock, World,
} from './types';
import { annualProfit } from './valuation';

export const PROPOSABLE_KINDS: ProposableKind[] = ['replaceCeo', 'dividend', 'seekSale', 'liquidation'];
/** Days before a kind of motion the shareholders have rejected may be proposed to them again. */
const REJECTED_COOLDOWN_DAYS = 90;
/** Days a new CEO is left alone. */
const NEW_CEO_DAYS = 365;
/**
 * Days between a dividend and the next a shareholder may propose, counted from the
 * opening: governance.ts remembers a motion for at least that long.
 */
const DIVIDEND_COOLDOWN_DAYS = 365;
/** Part of last year's profit a shareholder may ask to be paid out. */
const PROPOSED_PAYOUT = 0.5;

function rejectedLately(w: World, companyId: Id, kind: ProposableKind): boolean {
  return w.motionIds.some((id) => {
    const m = w.motions[id]!;
    if (m.companyId !== companyId || m.kind !== kind || m.status !== 'rejected') return false;
    // Votes from before there was a player have no result: the deadline is the latest it can be.
    return w.day - (m.result?.day ?? m.deadlineDay) < REJECTED_COOLDOWN_DAYS;
  });
}

/** Whether the shareholders approved a dividend in the last year, whoever proposed it. */
function hadDividendLately(w: World, companyId: Id): boolean {
  return w.motionIds.some((id) => {
    const m = w.motions[id]!;
    return m.companyId === companyId && m.kind === 'dividend' && m.status === 'passed'
      && w.day - m.openedDay < DIVIDEND_COOLDOWN_DAYS;
  });
}

function hasNewCeo(w: World, c: Company): boolean {
  // Whoever has led it since its foundation replaced nobody.
  return c.ceoSinceDay !== c.foundedDay && w.day - c.ceoSinceDay < NEW_CEO_DAYS;
}

/** The part of last year's profit that a shareholder's dividend asks for, whatever the cash. */
function profitToShare(c: Company): Cents {
  return Math.max(0, Math.floor(PROPOSED_PAYOUT * annualProfit(c)));
}

/**
 * The cash a company with a profit to share lacks before a shareholder may ask for
 * a dividend: what brings it to its reserve and a cent a share beyond; 0 if it lacks none.
 */
export function dividendShortfall(w: World, c: Company): Cents {
  return Math.max(0, dividendReserve(w, c) + c.sharesOutstanding - balance(w, c.id));
}

/** What a shareholder's dividend would pay out in all; 0 if not even a cent a share. */
function proposedDividend(w: World, c: Company): Cents {
  const total = dividendOf(w, c, PROPOSED_PAYOUT);
  return dividendPerShare(w, c, total) === 0 ? 0 : total;
}

/** Why the holder may not propose that motion now, or null if they may. */
export function proposalBlock(
  w: World,
  companyId: Id,
  holderId: Id,
  kind: ProposableKind,
): ProposalBlock | null {
  const company = w.companies[companyId];
  if (company === undefined) return 'ended';
  if (!canPropose(w, companyId, holderId)) return 'belowThreshold';
  // One that has passed but is not carried out yet counts too, or it could be passed twice.
  const isPending = (m: Motion) => m.kind === kind && m.status !== 'rejected';
  if (pendingMotions(w, companyId).some(isPending)) return 'alreadyOpen';
  if (rejectedLately(w, companyId, kind)) return 'cooldown';
  if (kind === 'replaceCeo' && hasNewCeo(w, company)) return 'cooldown';
  if (kind === 'dividend') {
    if (hadDividendLately(w, companyId)) return 'cooldown';
    if (profitToShare(company) < company.sharesOutstanding) return 'noProfit';
    if (proposedDividend(w, company) === 0) return 'cashBelowReserve';
    if (isDecidingExit(w, companyId) || isRaising(w, companyId)) return 'dealPending';
  }
  return null;
}

/** Puts the player's motion on the agenda; proposing it is not voting for it. */
export function proposeMotion(
  w: World,
  player: Id,
  companyId: Id,
  kind: ProposableKind,
): CommandResult {
  if (!PROPOSABLE_KINDS.includes(kind)) return { ok: false, error: 'notAllowed' };
  const block = proposalBlock(w, companyId, player, kind);
  if (block === 'ended') return { ok: false, error: 'notFound' };
  if (block === 'alreadyOpen') return { ok: false, error: 'alreadyOpen' };
  if (block !== null) return { ok: false, error: 'notAllowed' };
  const payload: Record<string, number> =
    kind === 'dividend' ? { total: proposedDividend(w, w.companies[companyId]!) } : {};
  openMotion(w, companyId, kind, player, payload);
  return { ok: true };
}

/**
 * The player's vote, in place of any earlier one: it weighs their shares in the
 * assembly, one head on a board where they sit; refused where they have no vote, and
 * before the meeting an item waits for.
 */
export function voteOnMotion(
  w: World,
  player: Id,
  motionId: Id,
  vote: 'yes' | 'no',
): CommandResult {
  const motion = w.motions[motionId];
  if (motion?.status !== 'open') return { ok: false, error: 'notFound' };
  const hasVote = weightOf(w, motion, player) > 0 && w.day >= motion.votingFromDay;
  if (!hasVote || (vote !== 'yes' && vote !== 'no')) return { ok: false, error: 'notAllowed' };
  castVote(w, motionId, player, vote);
  return { ok: true };
}
