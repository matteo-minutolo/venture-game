/** What a day has brought for the player to decide, and whether it is worth stopping time. */
import { isoFromDay } from '../engine/calendar';
import { stake } from '../engine/captable';
import { asksPlayer } from '../engine/governance';
import type { Id, Round, World } from '../engine/types';
import { companyOf } from '../engine/util';
import { roundsAwaiting } from '../engine/views';
import type { RoundAlert, TickNotice } from './protocol';

/** Days before a round closes when whoever has not subscribed is told again. */
const REMINDER_DAYS = 5;

const alertOf = (w: World, { id, companyId, closesDay }: Round): RoundAlert => ({
  roundId: id, companyId, companyName: companyOf(w, companyId).name, closesIso: isoFromDay(closesDay),
});

/**
 * To be asked right after a day has passed. What the player proposed was opened
 * between days, so it is not of today. A round is told in any case, but stops time
 * only when it opens; a bid for the player's shares, on the day it comes and
 * however few they are, since it does not last long.
 */
export function alertsOf(w: World): { stops: boolean; notices: TickNotice[] } {
  const player = w.playerId;
  if (player === null) return { stops: false, notices: [] };
  const { autoPauseOnDecision, pauseThreshold } = w.settings;
  const counts = (companyId: Id) => autoPauseOnDecision && stake(w, companyId, player) >= pauseThreshold;

  const hasDecision = w.attention.motionIds
    .map((id) => w.motions[id]!)
    .some((m) => m.openedDay === w.day && autoPauseOnDecision && asksPlayer(w, m));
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
  const stops = hasDecision || opened.some((r) => counts(r.companyId)) || (autoPauseOnDecision && bids.length > 0);
  return { stops, notices };
}
