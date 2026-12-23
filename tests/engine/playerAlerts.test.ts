import { describe, expect, it } from 'vitest';
import { issueShares } from '../../src/engine/captable';
import { openMotion } from '../../src/engine/governance';
import { checkInvariants } from '../../src/engine/invariants';
import { transfer } from '../../src/engine/ledger';
import { applyCommand } from '../../src/engine/player';
import { deserialize, serialize } from '../../src/engine/save';
import { openRound } from '../../src/engine/rounds';
import { WORLD } from '../../src/engine/types';
import type { Company, MotionKind, World } from '../../src/engine/types';
import { decisionsView, headerView, overviewView } from '../../src/engine/views';
import { alertsOf } from '../../src/worker/alerts';
import { createSimHandler } from '../../src/worker/handler';
import type { FromWorker } from '../../src/worker/protocol';
import { mkCompany, mkPerson, withPlayer } from './helpers';

const TOTAL = 1_000_000;
const OK = { ok: true };

/** A company whose able CEO holds what the player does not, and whose value makes for a sensible round. */
function setup(playerShares: number, over: Partial<Company> = {}) {
  const w = withPlayer('large');
  w.pack.params.lifestyles = [0, 0, 0];
  const player = w.playerId!;
  const boss = mkPerson(w, { skill: 0.95 }).id;
  const history = Array.from({ length: 12 }, (_, i) => ({
    day: w.day - (12 - i) * 30, revenue: 100_000_00, profit: 50_000_00, cash: 0, valuation: 0,
  }));
  const c = mkCompany(w, {
    ceoId: boss, stage: 'mature', foundedDay: w.day - 3000, costsM: 50_000_00, revenueM: 100_000_00, history, ...over,
  });
  transfer(w, WORLD, c.id, 1_000_000_00, 'seed');
  if (playerShares > 0) issueShares(w, c.id, player, playerShares);
  issueShares(w, c.id, boss, TOTAL - playerShares);
  return { w, player, boss, c };
}

/** The game goes on in the handler, on a copy of the world. */
function play(world: World) {
  const sent: FromWorker[] = [];
  const handler = createSimHandler((m) => sent.push(m));
  handler.handle({ t: 'load', world });
  handler.handle({ t: 'speed', speed: 'max' });
  sent.length = 0;
  const ticks = () => sent.flatMap((m) => (m.t === 'tick' ? [m] : []));
  /** Runs one day at a time, even after an automatic pause. */
  const days = (n: number) => {
    for (let i = 0; i < n; i++) {
      if (!handler.running) handler.handle({ t: 'speed', speed: 'max' });
      handler.runSlice(0, () => 0);
    }
  };
  return { handler, w: handler.world!, sent, ticks, days, alerts: () => ticks().flatMap((m) => m.notices ?? []) };
}

/** A vote for new capital that everybody has already approved: the round opens tomorrow. */
function aboutToRaise(playerShares: number) {
  const s = setup(playerShares);
  const m = openMotion(s.w, s.c.id, 'capitalIncrease', null, { targetAmount: 1_000_000_00 });
  m.votes[s.boss] = 'yes';
  m.votes[s.player] = 'yes';
  s.w.attention.motionIds = [];
  return s;
}

describe('a round in a company of the player', () => {
  it('stops time on the day it opens, and says which and until when', () => {
    const { w: before, c } = aboutToRaise(200_000);
    const { handler, w, ticks, days } = play(before);
    days(1);
    const round = w.rounds[w.roundIds[0]!]!;
    expect(handler.speed).toBe(0);
    expect(ticks()).toMatchObject([{
      autoPaused: true,
      header: { pendingDecisions: 1, pendingRoundIds: [round.id] },
      notices: [{
        kind: 'round', stage: 'opened',
        rounds: [{ roundId: round.id, companyId: c.id, companyName: c.name, closesIso: '2027-02-16' }],
      }],
    }]);
  });

  it('is told again once, without a pause, five days before it closes', () => {
    const { alerts, days, handler, w, ticks } = play(aboutToRaise(200_000).w);
    days(1);
    const closes = w.rounds[w.roundIds[0]!]!.closesDay;
    days(closes - 6 - w.day);
    expect(alerts()).toHaveLength(1);
    days(1);
    expect(closes - w.day).toBe(5);
    expect(alerts()).toHaveLength(2);
    expect(alerts()[1]).toMatchObject({ kind: 'round', stage: 'closing', rounds: [{ closesIso: '2027-02-16' }] });
    expect(ticks().filter((m) => m.autoPaused)).toHaveLength(1);
    expect(handler.speed).toBe('max');
    days(10);
    expect(alerts()).toHaveLength(2);
    expect(headerView(w, w.playerId!)).toMatchObject({ pendingDecisions: 0, pendingRoundIds: [] });
  });

  it('is no longer said once the player has subscribed', () => {
    const { alerts, days, w } = play(aboutToRaise(200_000).w);
    days(1);
    const [roundId] = w.roundIds;
    expect(applyCommand(w, { c: 'subscribeRound', roundId: roundId!, amount: 200_000_00 })).toEqual(OK);
    expect(headerView(w, w.playerId!)).toMatchObject({ pendingDecisions: 0, pendingRoundIds: [] });
    days(46);
    expect(alerts()).toHaveLength(1);
  });

  it('is nobody’s business in a company the player does not hold', () => {
    const { alerts, days, handler } = play(aboutToRaise(0).w);
    days(45);
    expect(alerts()).toEqual([]);
    expect(handler.speed).toBe('max');
  });

  it('is told without a pause when pauses are off, or the stake is below the threshold', () => {
    const off = aboutToRaise(200_000);
    applyCommand(off.w, { c: 'setAutoPause', on: false });
    const small = aboutToRaise(9_999);
    for (const { w: world } of [off, small]) {
      const { alerts, days, handler, ticks, w } = play(world);
      days(1);
      expect(handler.speed).toBe('max');
      expect(ticks()).toMatchObject([{ autoPaused: false }]);
      expect(alerts()).toMatchObject([{ kind: 'round', stage: 'opened' }]);
      expect(headerView(w, w.playerId!).pendingDecisions).toBe(1);
    }
  });

  it('stops time for a bid all the same, with a stake far below the threshold', () => {
    const { w, c, boss } = setup(300);
    const [id] = [w.nextId++];
    w.player!.bids[id!] = {
      id: id!, companyId: c.id, buyerId: boss, shares: 300, pricePerShare: 1_00, openedDay: w.day, expiresDay: w.day + 14,
    };
    w.attention.bidIds = [id!];
    expect(alertsOf(w)).toMatchObject({ stops: true, notices: [{ kind: 'bid', bids: [{ bidId: id }] }] });
    applyCommand(w, { c: 'setAutoPause', on: false });
    expect(alertsOf(w)).toMatchObject({ stops: false, notices: [{ kind: 'bid' }] });
  });

  it('is among what there is to decide until it closes', () => {
    const { w, player, c } = setup(200_000);
    const round = openRound(w, c.id, 1_000_000_00);
    const waiting = [{ id: round.id, myPreemption: 200_000_00 }];
    expect(overviewView(w, player).pendingRounds).toMatchObject(waiting);
    expect(decisionsView(w, player).rounds).toMatchObject(waiting);
    applyCommand(w, { c: 'subscribeRound', roundId: round.id, amount: 1_000_00 });
    expect(overviewView(w, player).pendingRounds).toEqual([]);
    applyCommand(w, { c: 'cancelSubscription', roundId: round.id });
    expect(decisionsView(w, player).rounds).toMatchObject(waiting);
    w.player!.gameOver = true;
    expect(headerView(w, player).pendingRoundIds).toEqual([]);
    expect(headerView(w, WORLD).pendingRoundIds).toEqual([]);
  });
});

describe('the stake from which the game stops', () => {
  it.each([
    [10_000, undefined, true], [9_999, undefined, false], [1, 0, true], [99_999, 0.1, false], [100_000, 0.1, true],
  ])('with %i shares in a million and a threshold of %s, a dividend stops time: %s', (shares, threshold, stops) => {
    const { w, c, player } = setup(shares);
    if (threshold !== undefined) expect(applyCommand(w, { c: 'setPauseThreshold', stake: threshold })).toEqual(OK);
    openMotion(w, c.id, 'dividend', null, { total: 100_00 });
    expect(alertsOf(w)).toEqual({ stops, notices: stops ? [{ kind: 'decision' }] : [] });
    // Counted and listed all the same.
    expect(headerView(w, player).pendingDecisions).toBe(1);
    expect(decisionsView(w, player).open).toHaveLength(1);
  });

  it.each([
    ['acquisition', true], ['liquidation', true], ['ipo', true], ['replaceCeo', false], ['seekSale', false],
  ] as [MotionKind, boolean][])('with a tiny one, a vote on %s stops time: %s', (kind, stops) => {
    const { w, c } = setup(10);
    const payload: Record<string, number> = kind === 'acquisition' ? { acquirerId: 1, pricePerShare: 1 } : {};
    openMotion(w, c.id, kind, null, payload);
    expect(alertsOf(w)).toEqual({ stops, notices: stops ? [{ kind: 'decision' }] : [] });
    w.settings.autoPauseOnDecision = false;
    expect(alertsOf(w)).toEqual({ stops: false, notices: [] });
  });

  it('is kept in the settings, and can only be a part of a company', () => {
    const { w, player } = setup(10);
    expect(decisionsView(w, player).pauseThreshold).toBe(0.01);
    expect(applyCommand(w, { c: 'setPauseThreshold', stake: 0.1 })).toEqual(OK);
    expect(decisionsView(w, player).pauseThreshold).toBe(0.1);
    for (const stake of [-0.1, 1.1, NaN, '0' as never]) {
      expect(applyCommand(w, { c: 'setPauseThreshold', stake })).toEqual({ ok: false, error: 'invalidAmount' });
    }
    expect(w.settings).toEqual({ autoPauseOnDecision: true, pauseThreshold: 0.1 });
    expect(checkInvariants(w)).toEqual([]);
    w.settings.pauseThreshold = 2;
    expect(checkInvariants(w)).toEqual(['settings: pauseThreshold is 2']);
  });

  // Suspended until old saves open again: the migration is plan Task 2 of delivery 2A.
  it.skip('is given to games saved before it existed', () => {
    const { w } = setup(10);
    const old = JSON.parse(serialize(w));
    old.version = 1;
    old.settings = { autoPauseOnDecision: false };
    expect(deserialize(JSON.stringify(old)).settings).toEqual({ autoPauseOnDecision: false, pauseThreshold: 0.01 });
  });
});
