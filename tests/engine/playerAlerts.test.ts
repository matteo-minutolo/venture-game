import { describe, expect, it } from 'vitest';
import { grantInvestorRight, seatOf, syncBoard } from '../../src/engine/board';
import { dayFromIso } from '../../src/engine/calendar';
import { issueShares, transferShares } from '../../src/engine/captable';
import { asksPlayer, deferItem, openMotion, refreshAttention } from '../../src/engine/governance';
import { checkInvariants } from '../../src/engine/invariants';
import { transfer } from '../../src/engine/ledger';
import { applyCommand } from '../../src/engine/player';
import { deserialize, serialize } from '../../src/engine/save';
import { openRound } from '../../src/engine/rounds';
import { stepStudyDay } from '../../src/engine/study';
import { appointCeo } from '../../src/engine/team';
import { advanceDay } from '../../src/engine/tick';
import { gainTrait } from '../../src/engine/traits';
import { WORLD } from '../../src/engine/types';
import type { Company, MotionKind, World } from '../../src/engine/types';
import { dealsView, decisionsView, headerView, overviewView } from '../../src/engine/views';
import { careerView } from '../../src/engine/views/career';
import { addWorkNews, newWorkId } from '../../src/engine/workIds';
import { alertsOf, workAfterCommand, workToday } from '../../src/worker/alerts';
import { createSimHandler } from '../../src/worker/handler';
import type { FromWorker } from '../../src/worker/protocol';
import { asUnknown, FERMO, mkBoard, mkCompany, mkPerson, mkTeam, smallWorld, withoutTeams, withPlayer } from './helpers';

const TOTAL = 1_000_000;
const OK = { ok: true };

/** A company whose able CEO holds what the player does not, and whose value makes for a sensible round. */
function setup(playerShares: number, over: Partial<Company> = {}) {
  // With no offers of posts, which stop time too.
  const w = asUnknown(withPlayer('large'));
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
  // A fifth of the company gives the player a seat along the way: that is told too, and has its own tests below.
  const alerts = () => ticks().flatMap((m) => m.notices ?? []).filter((n) => n.kind !== 'seat');
  return { handler, w: handler.world!, sent, ticks, days, alerts };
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

describe('a round of a company where a post keeps the player from trading', () => {
  /** A director of a listed company in February. */
  const director = (shares: number) => {
    const made = setup(shares, { listed: true, price: 10_00 });
    const { w, c, player, boss } = made;
    w.day = dayFromIso('2027-02-10');
    mkBoard(w, c, [boss, player]);
    transfer(w, WORLD, player, 10_000_000_00, 'seed');
    return made;
  };

  it('is told all the same, for the part that keeps their stake: the one they may subscribe', () => {
    const { w, c, player } = director(200_000);
    const round = openRound(w, c.id, 1_000_000_00);
    expect(alertsOf(w)).toMatchObject({ stops: true, notices: [{ kind: 'round', stage: 'opened' }] });
    expect(decisionsView(w, player).rounds).toMatchObject([{ id: round.id, myPreemption: 200_000_00, most: 200_000_00 }]);
    expect(applyCommand(w, { c: 'subscribeRound', roundId: round.id, amount: 200_000_01 })).toEqual({ ok: false, error: 'insiderPeriod' });
    expect(applyCommand(w, { c: 'subscribeRound', roundId: round.id, amount: 200_000_00 })).toEqual(OK);
    // For anybody else there is no such end.
    w.day = dayFromIso('2027-04-20');
    expect(dealsView(w, player).mySubscriptions).toMatchObject([{ most: null }]);
  });

  it('is not told to who may not buy even a share of it', () => {
    const { w, c, player } = director(1);
    openRound(w, c.id, 1_000_000_00);
    expect(alertsOf(w)).toEqual({ stops: false, notices: [] });
    expect(headerView(w, player).pendingRoundIds).toEqual([]);
    expect(decisionsView(w, player).rounds).toEqual([]);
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

  it('is given to games saved before it existed', () => {
    const { w } = setup(10);
    const old = withoutTeams(JSON.parse(serialize(w)));
    old.version = 1;
    old.settings = { autoPauseOnDecision: false };
    expect(deserialize(JSON.stringify(old)).settings).toEqual({ autoPauseOnDecision: false, pauseThreshold: 0.01 });
  });
});

describe('the board of the player', () => {
  /** The player has a twentieth of a per cent and the seat won in a round; the boss has the other seats. */
  function seated() {
    const s = setup(0);
    const { w, player, c } = s;
    w.day = dayFromIso('2027-02-10');
    issueShares(w, c.id, player, 500);
    grantInvestorRight(w, c, player, 1, 500);
    syncBoard(w, c);
    expect(seatOf(c, player)).toMatchObject({ kind: 'investor' });
    expect(c.shares[player]! / c.sharesOutstanding).toBeLessThan(w.settings.pauseThreshold);
    return s;
  }
  const at = (w: World, day: number) => {
    w.day = day;
    refreshAttention(w);
    return alertsOf(w);
  };
  const QUIET = { stops: false, notices: [] };
  const STOPS = { stops: true, notices: [{ kind: 'decision' }] };

  it('a board meeting stops time even with a small stake', () => {
    const { w, c } = seated();
    w.news = [];
    // An item voted at once: time stops the day it is opened.
    const now = openMotion(w, c.id, 'ceoPay', null, { payM: 1 });
    expect(asksPlayer(w, now)).toBe(true);
    expect(alertsOf(w)).toEqual(STOPS);
    expect(at(w, w.day + 1)).toEqual(QUIET);
    w.settings.autoPauseOnDecision = false;
    expect(at(w, now.openedDay)).toEqual(QUIET);
  });

  it('an item that waits for a meeting stops time on the day of the meeting, not when it is asked for', () => {
    const { w, c } = seated();
    w.news = [];
    const m = openMotion(w, c.id, 'dividend', null, { total: 1 }, { atNextMeeting: true });
    const meeting = dayFromIso('2027-04-01');
    expect(m.votingFromDay).toBe(meeting);
    expect(at(w, m.openedDay)).toEqual(QUIET);
    expect(at(w, meeting - 1)).toEqual(QUIET);
    expect(at(w, meeting)).toEqual(STOPS);
    expect(at(w, meeting + 1)).toEqual(QUIET);
    // Put off by the Chair on the day itself: it stops time again at the next meeting, and not before.
    c.board!.chairId = c.board!.seats[0]!.personId;
    w.day = meeting;
    expect(deferItem(w, m.id, c.board!.chairId)).toBe('ok');
    expect(at(w, meeting)).toEqual(QUIET);
    expect(at(w, dayFromIso('2027-07-01'))).toEqual(STOPS);
  });

  it('a shareholder without a seat is not stopped by what the board decides, however large the stake', () => {
    const { w, player, c } = setup(190_000);
    const outside = setup(0);
    expect(outside.c.board).toBeNull();
    syncBoard(w, c);
    expect(seatOf(c, player)).toBeNull();
    expect(c.board!.seats.length).toBeGreaterThan(0);
    const m = openMotion(w, c.id, 'dividend', null, { total: 1 });
    expect(m.body).toBe('board');
    expect(asksPlayer(w, m)).toBe(false);
    expect(at(w, w.day)).toEqual(QUIET);
  });

  it('a seat lost by the player\'s own command is told with the answer to it, once', () => {
    const { w, player, c } = setup(200_000);
    syncBoard(w, c);
    expect(seatOf(c, player)).not.toBeNull();
    // The seat is of yesterday: one won and lost within a day is not told at all.
    w.day += 1;
    w.player!.bids[900] = { id: 900, companyId: c.id, buyerId: mkPerson(w).id, shares: 150_000, pricePerShare: 1, openedDay: w.day, expiresDay: w.day + 10 };
    w.nextId = 901;
    transfer(w, WORLD, w.player!.bids[900]!.buyerId, 1_000_000_00, 'seed');
    refreshAttention(w);
    const { handler, sent } = play(w);
    handler.handle({ t: 'speed', speed: 0 });
    sent.length = 0;
    handler.handle({ t: 'command', rid: 1, cmd: { c: 'acceptBid', bidId: 900, shares: 150_000 } });
    expect(sent.find((m) => m.t === 'reply')).toMatchObject({ value: OK });
    const told = sent.flatMap((m) => (m.t === 'tick' ? (m.notices ?? []) : []));
    expect(told).toEqual([{ kind: 'seat', changes: [{ companyId: c.id, companyName: c.name, change: 'lost', seats: 0 }] }]);
    // Time is not stopped for it, and a command that moves no seat tells nothing.
    sent.length = 0;
    handler.handle({ t: 'command', rid: 2, cmd: { c: 'setAutoPause', on: true } });
    expect(sent.flatMap((m) => (m.t === 'tick' ? (m.notices ?? []) : []))).toEqual([]);
  });

  it('a seat told of this morning and lost by a command of the same day is told as lost, though the day is back where it began', () => {
    const { w, player, boss, c } = setup(190_000);
    syncBoard(w, c);
    w.day += 1;
    // Shares that arrive with the day, as when an offer of the player is accepted: the seat is told with that day.
    transferShares(w, c.id, boss, player, 20_000);
    syncBoard(w, c);
    const gained = { companyId: c.id, companyName: c.name, change: 'gained', seats: 1 };
    expect(alertsOf(w).notices).toEqual([{ kind: 'seat', changes: [gained] }]);
    w.player!.bids[900] = { id: 900, companyId: c.id, buyerId: mkPerson(w).id, shares: 150_000, pricePerShare: 1, openedDay: w.day, expiresDay: w.day + 10 };
    w.nextId = 901;
    transfer(w, WORLD, w.player!.bids[900]!.buyerId, 1_000_000_00, 'seed');
    refreshAttention(w);
    const { handler, sent } = play(w);
    handler.handle({ t: 'speed', speed: 0 });
    sent.length = 0;
    handler.handle({ t: 'command', rid: 1, cmd: { c: 'acceptBid', bidId: 900, shares: 150_000 } });
    expect(sent.find((m) => m.t === 'reply')).toMatchObject({ value: OK });
    // The log has nothing to say of a day that ends as it began; the notice on the screen would otherwise still say "gained".
    expect(handler.world!.news.filter((n) => n.kind === 'seatChanged' && n.day === handler.world!.day)).toEqual([]);
    const told = sent.flatMap((m) => (m.t === 'tick' ? (m.notices ?? []) : []));
    expect(told).toEqual([{ kind: 'seat', changes: [{ ...gained, change: 'lost', seats: 0 }] }]);
    // Told once: the next command has nothing to add.
    sent.length = 0;
    handler.handle({ t: 'command', rid: 2, cmd: { c: 'setAutoPause', on: true } });
    expect(sent.flatMap((m) => (m.t === 'tick' ? (m.notices ?? []) : []))).toEqual([]);
  });

  it('a seat won or lost is told without stopping time', () => {
    const { w, player, boss, c } = setup(190_000);
    syncBoard(w, c);
    w.day += 1;
    transferShares(w, c.id, boss, player, 20_000);
    syncBoard(w, c);
    expect(alertsOf(w)).toEqual({
      stops: false, notices: [{ kind: 'seat', changes: [{ companyId: c.id, companyName: c.name, change: 'gained', seats: 1 }] }],
    });
    w.day += 1;
    expect(alertsOf(w)).toEqual(QUIET);
    transferShares(w, c.id, player, boss, 20_000);
    syncBoard(w, c);
    expect(alertsOf(w).notices).toEqual([{ kind: 'seat', changes: [{ companyId: c.id, companyName: c.name, change: 'lost', seats: 0 }] }]);
    // Won and lost within the day: nothing to tell.
    w.day += 1;
    transferShares(w, c.id, boss, player, 20_000);
    syncBoard(w, c);
    transferShares(w, c.id, player, boss, 20_000);
    syncBoard(w, c);
    expect(alertsOf(w)).toEqual(QUIET);
    expect(checkInvariants(w)).toEqual([]);
  });
});

describe('the working life of the player', () => {
  const CARD = { ...FERMO, id: 'avviso' };
  /** A company the player leads, with its executives, and another they have nothing to do with. */
  function working() {
    const { w, c, player } = setup(0, { stage: 'growth' });
    mkTeam(w, c);
    appointCeo(w, c, player, 'founded');
    const other = mkCompany(w, { stage: 'growth', ceoId: mkPerson(w).id });
    mkTeam(w, other);
    w.pack.setbacks = [CARD];
    w.day += 1;
    return { w, c, other, player };
  }
  const offer = (w: World, c: Company) => {
    const id = newWorkId(w);
    w.player!.jobOffers[id] = {
      id, companyId: c.id, kind: 'cLevel', area: 'finance', payM: 5_000_00, sharesPart: 0, openedDay: w.day, expiresDay: w.day + 14, why: 'vacant',
    };
    return id;
  };
  const deal = (w: World, c: Company) => {
    const id = newWorkId(w);
    w.setbacks[id] = { id, companyId: c.id, def: CARD.id, openedDay: w.day, deadlineDay: w.day + 14 };
    return id;
  };
  const kinds = (w: World, focusBefore?: number) => alertsOf(w, focusBefore).notices.map(({ kind }) => kind);

  it('an offer and a setback stop time on the day they come, once, and only if the setting says so', () => {
    const { w, c, other } = working();
    const [offerId, setbackId] = [offer(w, other), deal(w, c)];
    expect(alertsOf(w)).toEqual({
      stops: true,
      notices: [
        { kind: 'jobOffer', stops: false, offers: [{ offerId, companyId: other.id, companyName: other.name, post: 'cLevel', area: 'finance' }] },
        { kind: 'setback', setbacks: [{ setbackId, companyId: c.id, companyName: c.name }] },
      ],
    });
    w.settings.autoPauseOnDecision = false;
    expect(alertsOf(w)).toMatchObject({ stops: false, notices: [{ kind: 'jobOffer' }, { kind: 'setback' }] });
    w.settings.autoPauseOnDecision = true;
    w.day += 1;
    expect(alertsOf(w)).toEqual({ stops: false, notices: [] });
  });

  it('offers have a choice of their own: unless the player says otherwise, they stop only who has no post', () => {
    const { w, c, player } = setup(0);
    offer(w, mkCompany(w, { ceoId: mkPerson(w).id }));
    const shown = () => [alertsOf(w).stops, decisionsView(w, player).pauseOnOffers];
    const choose = (cmd: 'setAutoPause' | 'setOfferPause', on: boolean) => expect(applyCommand(w, { c: cmd, on })).toEqual(OK);
    expect(shown()).toEqual([true, true]);
    // The other choice does not count for them.
    choose('setAutoPause', false);
    expect(shown()).toEqual([true, true]);
    choose('setAutoPause', true);
    choose('setOfferPause', false);
    expect(shown()).toEqual([false, false]);
    delete w.settings.pauseOnOffers;
    appointCeo(w, c, player, 'founded');
    expect(shown()).toEqual([false, false]);
    choose('setOfferPause', true);
    expect(shown()).toEqual([true, true]);
    expect(deserialize(serialize(w)).settings.pauseOnOffers).toBe(true);
    expect(applyCommand(w, { c: 'setOfferPause', on: 'yes' as unknown as boolean })).toMatchObject({ ok: false });
    w.settings.pauseOnOffers = 1 as unknown as boolean;
    expect(checkInvariants(w).join()).toContain('pauseOnOffers');
  });

  it('a post taken from them stops time and says how; one they leave says nothing', () => {
    const { w, c } = working();
    const gone = structuredClone(w);
    appointCeo(gone, gone.companies[c.id]!, null, 'dismissed');
    expect(alertsOf(gone)).toEqual({
      stops: true, notices: [{ kind: 'postLost', posts: [{ companyId: c.id, companyName: c.name, post: 'ceo', area: null, how: 'dismissed', why: null }] }],
    });
    expect(applyCommand(w, { c: 'resign', post: { companyId: c.id, kind: 'ceo', area: null } })).toEqual(OK);
    expect(w.news.some(({ kind }) => kind === 'postLost')).toBe(true);
    expect(alertsOf(w)).toEqual({ stops: false, notices: [] });
  });

  it('a no, and too much to do, are told and time goes on; a yes and a company short of cash stop it', () => {
    const { w, c, other, player } = working();
    const about = (kind: 'applicationAnswered' | 'shortOfCash', companyId: number, data: Record<string, string>) =>
      addWorkNews(w, { kind, companyId, personId: player, data }, true);
    about('applicationAnswered', other.id, { kind: 'cLevel', area: 'product', outcome: 'refused', reason: 'betterCandidate' });
    expect(alertsOf(w)).toMatchObject({ stops: false, notices: [{ kind: 'applicationAnswered' }] });
    about('applicationAnswered', other.id, { kind: 'ceo', outcome: 'accepted' });
    about('applicationAnswered', other.id, { kind: 'director', outcome: 'refused', reason: 'companyEnded' });
    about('shortOfCash', c.id, {});
    const company = { companyId: other.id, companyName: other.name };
    expect(alertsOf(w)).toEqual({
      stops: true,
      notices: [
        {
          kind: 'applicationAnswered',
          answers: [
            { ...company, post: 'cLevel', area: 'product', outcome: 'refused', why: 'betterCandidate' },
            { ...company, post: 'ceo', area: null, outcome: 'accepted', why: null },
            { ...company, post: 'director', area: null, outcome: 'refused', why: null },
          ],
        },
        { kind: 'shortOfCash', companies: [{ companyId: c.id, companyName: c.name, delegated: false }] },
      ],
    });
    // The first company they lead leaves them time; the second does not.
    w.news = [];
    appointCeo(w, other, player, 'founded');
    const { focus } = careerView(w, player)!;
    expect(focus).toBeLessThan(1);
    expect(alertsOf(w, 1)).toEqual({ stops: false, notices: [{ kind: 'overload', focus }] });
    expect(kinds(w, focus)).toEqual([]);
    expect(kinds(w)).toEqual([]);
  });

  it('is told with the answer to the command that brings it about, once, and not again when the game is opened', () => {
    const { w, other } = working();
    const offerId = offer(w, other);
    w.player!.jobOffers[offerId]!.kind = 'ceo';
    w.player!.jobOffers[offerId]!.area = null;
    const { handler, sent } = play(w);
    // The offer waits, and was told on its day: opening the game says nothing of it but in the count.
    const now = handler.world!;
    expect(headerView(now, now.playerId!).pendingOfferIds).toEqual([offerId]);
    const told = () => sent.flatMap((m) => (m.t === 'tick' ? (m.notices ?? []) : []));
    handler.handle({ t: 'speed', speed: 0 });
    handler.handle({ t: 'command', rid: 1, cmd: { c: 'setAutoPause', on: true } });
    expect(told()).toEqual([]);
    handler.handle({ t: 'command', rid: 2, cmd: { c: 'answerJobOffer', offerId, accept: true } });
    expect(told()).toMatchObject([{ kind: 'overload' }]);
    sent.length = 0;
    handler.handle({ t: 'command', rid: 3, cmd: { c: 'setAutoPause', on: true } });
    handler.handle({ t: 'load', world: JSON.stringify(JSON.parse(serialize(handler.world!))) });
    handler.runSlice(0, () => 0);
    expect(told()).toEqual([]);
  });

  it('tells nothing to who only watches', () => {
    const { w, c, other } = working();
    offer(w, other);
    deal(w, c);
    w.playerId = null;
    expect(alertsOf(w)).toEqual({ stops: false, notices: [] });
    const watched = smallWorld(701, 0.02);
    for (let i = 0; i < 40; i++) {
      advanceDay(watched);
      expect(alertsOf(watched)).toEqual({ stops: false, notices: [] });
    }
  });
});

describe('what has changed the player', () => {
  it('a trait that life has given them is told that day, once, with why, and time goes on; not one of somebody else', () => {
    const w = withPlayer('medium');
    const { id } = mkPerson(w);
    expect(gainTrait(w, id, 'temprato', 'failure')).toBe(true);
    expect(alertsOf(w)).toEqual({ stops: false, notices: [] });
    const before = workToday(w);
    expect(gainTrait(w, w.playerId!, 'temprato', 'failure')).toBe(true);
    const told = [{ kind: 'traitGained', trait: 'temprato', why: 'failure' }];
    expect(alertsOf(w)).toEqual({ stops: false, notices: told });
    // And if something they do brings it about, right after that.
    expect(workAfterCommand(w, before)).toEqual(told);
    expect(workAfterCommand(w, workToday(w))).toEqual([]);
    w.day += 1;
    expect(alertsOf(w).notices).toEqual([]);
  });

  it('a course they have finished is told that day, and not one they have left', () => {
    const w = withPlayer('medium');
    const me = w.persons[w.playerId!]!;
    const study = { courseId: 'breve', ability: 'finance', sectorId: null, from: w.day, until: w.day + 90 } as const;
    me.study = { ...study };
    expect(applyCommand(w, { c: 'leaveCourse' })).toEqual(OK);
    expect(alertsOf(w).notices).toEqual([]);
    me.study = { ...study, until: w.day };
    stepStudyDay(w);
    expect(alertsOf(w)).toMatchObject({ stops: false, notices: [{ kind: 'courseEnded', course: { courseId: 'breve', ability: 'finance', outcome: 'finished' } }] });
  });
});
