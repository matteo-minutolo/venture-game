/** What a day has brought for the player to decide, and whether it is worth stopping time. */
import { isoFromDay } from '../engine/calendar';
import { stake } from '../engine/captable';
import type { Id, MotionKind, Round, World } from '../engine/types';
import { companyOf } from '../engine/util';
import { roundsAwaiting } from '../engine/views';
import type { RoundAlert, TickNotice } from './protocol';

/** They end or transform a holding, so they stop time however small it is. */
const EXTRAORDINARY: readonly MotionKind[] = ['acquisition', 'liquidation', 'ipo'];
/** Days before a round closes when whoever has not subscribed is told again. */
const REMINDER_DAYS = 5;

const alertOf = (w: World, { id, companyId, closesDay }: Round): RoundAlert => ({
  roundId: id, companyId, companyName: companyOf(w, companyId).name, closesIso: isoFromDay(closesDay),
});

/**
 * To be asked right after a day has passed. What the player proposed was opened
 * between days, so it is not of today. A round is told in any case, but stops time
 * only when it opens; a bid for the player's shares, on the day it comes.
 */
export function alertsOf(w: World): { stops: boolean; notices: TickNotice[] } {
  const player = w.playerId;
  if (player === null) return { stops: false, notices: [] };
  const { autoPauseOnDecision, pauseThreshold } = w.settings;
  const counts = (companyId: Id) => autoPauseOnDecision && stake(w, companyId, player) >= pauseThreshold;

  const hasDecision = w.attention.motionIds
    .map((id) => w.motions[id]!)
    .some(({ kind, companyId, openedDay }) => openedDay === w.day
      && (counts(companyId) || (autoPauseOnDecision && EXTRAORDINARY.includes(kind))));
  const waiting = roundsAwaiting(w, player);
  const opened = waiting.filter((r) => r.openedDay === w.day);
  const closing = waiting.filter((r) => r.openedDay !== w.day && r.closesDay - w.day === REMINDER_DAYS);

  const notices: TickNotice[] = [];
  if (hasDecision) notices.push({ kind: 'decision' });
  for (const [stage, rounds] of [['opened', opened], ['closing', closing]] as const) {
    if (rounds.length > 0) notices.push({ kind: 'round', stage, rounds: rounds.map((r) => alertOf(w, r)) });
  }
  const bids = w.attention.bidIds.map((id) => w.player!.bids[id]!).filter((b) => b.openedDay === w.day);
  if (bids.length > 0) {
    notices.push({
      kind: 'bid',
      bids: bids.map(({ id, companyId }) => ({ bidId: id, companyId, companyName: companyOf(w, companyId).name })),
    });
  }
  const stops = hasDecision || opened.some((r) => counts(r.companyId)) || bids.some((b) => counts(b.companyId));
  return { stops, notices };
}
