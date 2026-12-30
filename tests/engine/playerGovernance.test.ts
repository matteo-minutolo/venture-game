import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { dayFromIso, isoFromDay, nextQuarterStart, ymd } from '../../src/engine/calendar';
import { syncBoard } from '../../src/engine/board';
import { issueShares, transferShares } from '../../src/engine/captable';
import { loadDataPack } from '../../src/engine/datapack';
import { castVote, openMotion, voidMotionsOf } from '../../src/engine/governance';
import { checkInvariants } from '../../src/engine/invariants';
import { estimate, stars } from '../../src/engine/knowledge';
import { balance, transfer } from '../../src/engine/ledger';
import { endCompany, maybeProposeDividend, payDividend } from '../../src/engine/lifecycle';
import { maybeProposeIpo } from '../../src/engine/listed';
import { settleDeath } from '../../src/engine/people';
import { appointCeo, leaveAllPosts } from '../../src/engine/team';
import { addPlayer, applyCommand } from '../../src/engine/player';
import { commit, openRound } from '../../src/engine/rounds';
import { advanceDay, advanceDays } from '../../src/engine/tick';
import { ESCROW, PUBLIC, WORLD } from '../../src/engine/types';
import type {
  Command, Company, Id, Motion, MotionKind, NewsKind, ProposableKind, World,
} from '../../src/engine/types';
import { trueValuePerShare } from '../../src/engine/valuation';
import { companyView, decisionsView, headerView } from '../../src/engine/views';
import { createWorld } from '../../src/engine/worldgen';
import { createSimHandler } from '../../src/worker/handler';
import type { FromWorker } from '../../src/worker/protocol';
import {
  asUnknown, closeNow, mkCompany, mkFund, mkInvestor, mkPerson, mkWorld, PLAYER, withPlayer,
} from './helpers';

const TOTAL = 1_000_000;
const OK = { ok: true };
const refused = (error: string) => ({ ok: false, error });

/** A profitable company of 1,000,000 shares whose able CEO holds what the player does not. */
function setup(playerShares: number, over: Partial<Company> = {}) {
  const w = withPlayer('large');
  w.pack.params.lifestyles = [0, 0, 0];
  const player = w.playerId!;
  const boss = mkPerson(w, { skill: 0.95 }).id;
  const history = Array.from({ length: 12 }, (_, i) => ({
    day: w.day - (12 - i) * 30, revenue: 100_000_00, profit: 50_000_00, cash: 0, valuation: 0,
  }));
  const c = mkCompany(w, {
    ceoId: boss, stage: 'mature', foundedDay: w.day - 3000, costsM: 50_000_00, revenueM: 100_000_00,
    history, ...over,
  });
  transfer(w, WORLD, c.id, 1_000_000_00, 'seed');
  if (playerShares > 0) issueShares(w, c.id, player, playerShares);
  if (playerShares < TOTAL) issueShares(w, c.id, boss, TOTAL - playerShares);
  const vote = (m: Motion, choice: 'yes' | 'no') =>
    applyCommand(w, { c: 'castVote', motionId: m.id, vote: choice });
  const propose = (kind: ProposableKind) =>
    applyCommand(w, { c: 'proposeMotion', companyId: c.id, kind });
  const latest = () => w.motions[w.motionIds.at(-1)!]!;
  const option = (kind: ProposableKind) => {
    const { available, reason } = companyView(w, player, c.id).proposals[kind];
    return { available, reason };
  };
  return { w, player, boss, c, vote, propose, latest, option };
}

const newsOf = (w: World, kind: NewsKind) => w.news.filter((n) => n.kind === kind);

describe('the player’s vote', () => {
  it('decides an ordinary motion with 60%, carried out once the day after', () => {
    const { w, c, boss, vote } = setup(600_000);
    const m = openMotion(w, c.id, 'replaceCeo', null);
    expect(vote(m, 'yes')).toEqual(OK);
    expect(m.status).toBe('passed'); // the interface sees it at once
    expect(c.ceoId).toBe(boss);
    advanceDay(w);
    const { ceoId } = c;
    expect(ceoId).not.toBe(boss);
    advanceDays(w, 5);
    expect(c.ceoId).toBe(ceoId);
    expect(newsOf(w, 'ceoChanged')).toHaveLength(1);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('cannot dismiss the successor of the CEO it was opened against', () => {
    for (const how of ['resigned', 'retired', 'died'] as const) {
      const { w, c, boss, vote, player } = setup(600_000);
      const m = openMotion(w, c.id, 'replaceCeo', null);
      expect(m.payload).toEqual({ ceoId: boss });
      // The CEO goes of their own accord while the vote is open.
      const successor = appointCeo(w, c, null, how).id;
      expect(successor).not.toBe(boss);
      expect(m.status).toBe('void');
      expect(c.pendingMotionIds).toEqual([]);
      expect(vote(m, 'yes')).toEqual(refused('notFound'));
      advanceDays(w, 20);
      expect(c.ceoId).toBe(successor);
      expect(newsOf(w, 'ceoChanged')).toHaveLength(1);
      expect(newsOf(w, 'motionResolved')).toEqual([]);
      // The player reads why among the recent decisions, and may ask again about the new one in time.
      expect(decisionsView(w, player).recent).toMatchObject([{ id: m.id, status: 'void', voidWhy: 'ceoChanged' }]);
      expect(checkInvariants(w)).toEqual([]);
    }
  });

  it('cannot dismiss the successor even once it has passed, the day before it is carried out', () => {
    const { w, c, boss, vote } = setup(600_000);
    const m = openMotion(w, c.id, 'replaceCeo', null);
    expect(vote(m, 'yes')).toEqual(OK);
    expect(m.status).toBe('passed');
    const successor = appointCeo(w, c, null, 'resigned').id;
    expect(m.status).toBe('void');
    advanceDays(w, 3);
    expect(c.ceoId).toBe(successor);
    expect(boss).not.toBe(successor);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('carries out nothing against a CEO who is no longer the one named, however the motion got there', () => {
    const { w, c, boss, vote } = setup(600_000);
    const m = openMotion(w, c.id, 'replaceCeo', null);
    // As in a save where somebody else already leads: the motion still names the one before.
    m.payload.ceoId = boss + 1_000;
    expect(vote(m, 'yes')).toEqual(OK);
    advanceDays(w, 2);
    expect(c.ceoId).toBe(boss);
    expect(m.status).toBe('void');
    expect(newsOf(w, 'ceoChanged')).toEqual([]);
  });

  it('a vote that lapsed because the CEO left keeps that reason when the company ends later', () => {
    const { w, c, player } = setup(600_000);
    const m = openMotion(w, c.id, 'replaceCeo', null);
    appointCeo(w, c, null, 'resigned');
    expect(m.status).toBe('void');
    advanceDays(w, 3);
    endCompany(w, c.id, 'liquidated');
    expect(decisionsView(w, player).recent).toMatchObject([{ id: m.id, status: 'void', voidWhy: 'ceoChanged' }]);
  });

  it('a motion that ends with the company is void for that reason, not for the CEO', () => {
    const { w, c, player } = setup(600_000);
    const m = openMotion(w, c.id, 'replaceCeo', null);
    endCompany(w, c.id, 'liquidated');
    expect(decisionsView(w, player).recent).toMatchObject([{ id: m.id, status: 'void', voidWhy: 'companyEnded' }]);
    expect(decisionsView(w, player).open).toEqual([]);
  });

  it('with 5% decides nothing alone', () => {
    const { w, c, boss, vote } = setup(50_000);
    const m = openMotion(w, c.id, 'replaceCeo', null);
    vote(m, 'yes');
    expect(m.status).toBe('open');
    advanceDay(w);
    expect(m.status).toBe('rejected');
    expect(c.ceoId).toBe(boss);
  });

  it('with 60% does not pass an extraordinary motion the others reject', () => {
    const { w, c, vote } = setup(600_000);
    const m = openMotion(w, c.id, 'seekSale', null);
    vote(m, 'yes');
    expect(m.status).toBe('open');
    advanceDay(w);
    expect(m.status).toBe('rejected');
    expect(c.seekingSaleUntil).toBeNull();
  });

  it('counts as an abstention if never cast', () => {
    const { w, player, c } = setup(900_000);
    const m = openMotion(w, c.id, 'dividend', null, { total: 1_000_000 });
    advanceDays(w, 15);
    expect(m.status).toBe('passed'); // by the other 10% alone
    const [view] = decisionsView(w, player).recent;
    expect(view).toMatchObject({ id: m.id, myVote: null, yesShare: 0.1, noShare: 0, myStake: 0.9 });
  });

  it('can be changed while the motion is open, and weighs exactly the shares held', () => {
    const { w, player, c, vote } = setup(300_000);
    const m = openMotion(w, c.id, 'liquidation', null);
    vote(m, 'yes');
    expect(decisionsView(w, player).open[0]).toMatchObject({ myVote: 'yes', yesShare: 0.3, noShare: 0 });
    vote(m, 'no');
    expect(decisionsView(w, player).open[0]).toMatchObject({ myVote: 'no', yesShare: 0, noShare: 0.3 });
  });

  it('is refused on motions that are closed or unknown, and without shares', () => {
    const { w, boss, c, player, vote } = setup(600_000);
    const m = openMotion(w, c.id, 'replaceCeo', null);
    vote(m, 'yes');
    expect(vote(m, 'no')).toEqual(refused('notFound'));
    expect(applyCommand(w, { c: 'castVote', motionId: 9_999, vote: 'no' })).toEqual(refused('notFound'));
    const other = openMotion(w, c.id, 'seekSale', null);
    expect(vote(other, 'maybe' as never)).toEqual(refused('notAllowed'));
    transferShares(w, c.id, player, boss, 600_000);
    expect(vote(other, 'yes')).toEqual(refused('notAllowed'));
    expect(other.votes).toEqual({});
  });
});

describe('a motion on which the player has not voted', () => {
  /** With a player who wants to be asked however little they have. */
  const asked = (...args: Parameters<typeof setup>) => {
    const s = setup(...args);
    s.w.settings.pauseThreshold = 0;
    return s;
  };

  it('waits only for a stake from which the game stops, or for what ends the holding', () => {
    const day = (kind: MotionKind, shares: number, over: { threshold?: number; pause?: boolean } = {}) => {
      const { w, c, vote } = setup(shares);
      w.settings.pauseThreshold = over.threshold ?? 0.01;
      w.settings.autoPauseOnDecision = over.pause ?? true;
      const payload: Record<string, number> =
        kind === 'dividend' ? { total: 1_000_000 } : kind === 'acquisition' ? { acquirerId: 999_999, pricePerShare: 1 } : {};
      const m = openMotion(w, c.id, kind, null, payload);
      // Free to vote as long as it is open, and it shows.
      expect(w.attention.motionIds).toEqual([m.id]);
      const { waitsForMe } = decisionsView(w, w.playerId!).open[0]!;
      advanceDay(w);
      // The others settle it on the first day.
      expect(m.status === 'open').toBe(waitsForMe);
      return { m, vote };
    };
    expect(day('dividend', 9_999).m.status).toBe('passed');
    expect(day('dividend', 10_000).m.status).toBe('open');
    expect(day('dividend', 99_999, { threshold: 0.1 }).m.status).toBe('passed');
    expect(day('dividend', 100_000, { threshold: 0.1 }).m.status).toBe('open');
    expect(day('dividend', 1, { threshold: 0 }).m.status).toBe('open');
    for (const kind of ['acquisition', 'liquidation', 'ipo'] as const) {
      expect(day(kind, 1).m.status, kind).toBe('open');
    }
    // By the stake, not by whether time stops at all.
    expect(day('dividend', 10_000, { pause: false }).m.status).toBe('open');

    const { w, c, vote } = setup(9_999);
    const early = openMotion(w, c.id, 'dividend', null, { total: 1_000_000 });
    expect(vote(early, 'no')).toEqual(OK);
    advanceDay(w);
    expect(early).toMatchObject({ status: 'passed', votes: { [w.playerId!]: 'no' } });
  });

  const inFourteenDays = (w: World, m: Motion, status: Motion['status']) => {
    advanceDays(w, 13);
    expect(m.status).toBe('open');
    advanceDay(w);
    expect(w.day).toBe(m.deadlineDay);
    expect(m.status).toBe(status);
  };

  it('stays open although the others have settled it, and closes as soon as they vote', () => {
    for (const choice of ['yes', 'no'] as const) {
      const { w, player, c, vote } = asked(1);
      const m = openMotion(w, c.id, 'seekSale', null);
      advanceDays(w, 3);
      expect(m.status).toBe('open');
      expect(w.attention.motionIds).toEqual([m.id]);
      expect(headerView(w, player).pendingDecisions).toBe(1);
      expect(vote(m, choice)).toEqual(OK);
      expect(m.status).toBe('rejected');
      expect(m.result!.day).toBe(w.day);
      expect(w.attention.motionIds).toEqual([]);
      advanceDay(w);
      expect(newsOf(w, 'motionResolved')).toHaveLength(1);
    }
  });

  it('closes at the deadline as the others voted, whether they pass or reject it', () => {
    const rejected = asked(400_000);
    inFourteenDays(rejected.w, openMotion(rejected.w, rejected.c.id, 'seekSale', null), 'rejected');
    expect(rejected.w.attention.motionIds).toEqual([]);
    const passed = asked(1);
    const m = openMotion(passed.w, passed.c.id, 'dividend', null, { total: 1_000_000 });
    inFourteenDays(passed.w, m, 'passed');
    expect(newsOf(passed.w, 'dividend')).toHaveLength(1);
    expect(checkInvariants(passed.w)).toEqual([]);
  });

  it('waits for them if they proposed it, too, and cannot be proposed over and over', () => {
    const { w, propose, latest } = asked(200_000);
    propose('replaceCeo');
    inFourteenDays(w, latest(), 'rejected');
    expect(propose('replaceCeo')).toEqual(refused('notAllowed'));
  });

  it('waits also when the vote of someone else would settle it', () => {
    const { w, boss, c, vote } = asked(400_000);
    const m = openMotion(w, c.id, 'replaceCeo', null);
    castVote(w, m.id, boss, 'yes');
    expect(m.status).toBe('open');
    vote(m, 'no');
    expect(m.status).toBe('passed');
    // Nothing holds it when the player has none of the company.
    const other = asked(0);
    const free = openMotion(other.w, other.c.id, 'replaceCeo', null);
    castVote(other.w, free.id, other.boss, 'yes');
    expect(free.status).toBe('passed');
  });

  it('waits no more once they have sold out, or lost the game', () => {
    const { w, c } = asked(10_000, { listed: true, price: 1_00 });
    const m = openMotion(w, c.id, 'seekSale', null);
    advanceDays(w, 2);
    const sell = (shares: number) =>
      applyCommand(w, { c: 'tradeListed', companyId: c.id, side: 'sell', shares });
    expect(sell(9_999)).toEqual(OK);
    advanceDay(w);
    expect(m.status).toBe('open');
    expect(sell(1)).toEqual(OK);
    advanceDay(w);
    expect(m.status).toBe('rejected');

    const over = asked(10_000);
    over.w.player!.gameOver = true;
    const last = openMotion(over.w, over.c.id, 'seekSale', null);
    advanceDay(over.w);
    expect(last.status).toBe('rejected');
  });

  it('says when the others have already decided it', () => {
    const seen = (kind: 'replaceCeo' | 'seekSale', mine: number, theirs: 'yes' | 'no' | null) => {
      const { w, player, boss, c } = asked(mine);
      const m = openMotion(w, c.id, kind, null);
      if (theirs !== null) m.votes[boss] = theirs;
      const { decidedWithoutMe, myVoteDecides } = decisionsView(w, player).open[0]!;
      if (decidedWithoutMe !== null) expect(myVoteDecides).toBeNull();
      return decidedWithoutMe;
    };
    expect(seen('replaceCeo', 1, null)).toBeNull();
    // More than half passes, half is enough to reject.
    expect(seen('replaceCeo', 499_999, 'yes')).toBe('passes');
    expect(seen('replaceCeo', 500_000, 'yes')).toBeNull();
    expect(seen('replaceCeo', 500_000, 'no')).toBe('fails');
    expect(seen('replaceCeo', 500_001, 'no')).toBeNull();
    // Two thirds passes, more than a third rejects.
    expect(seen('seekSale', 333_333, 'yes')).toBe('passes');
    expect(seen('seekSale', 333_334, 'yes')).toBeNull();
    expect(seen('seekSale', 666_666, 'no')).toBe('fails');
    expect(seen('seekSale', 666_667, 'no')).toBeNull();

    const { w, player, c, vote } = asked(1);
    const m = openMotion(w, c.id, 'seekSale', null);
    advanceDay(w);
    expect(decisionsView(w, player).open[0]).toMatchObject({ decidedWithoutMe: 'fails', myVote: null });
    vote(m, 'yes');
    expect(decisionsView(w, player).recent[0]).toMatchObject({ decidedWithoutMe: null, status: 'rejected' });
  });

  it('does not let a company waiting for capital go bankrupt', () => {
    const run = (isAsking: boolean) => {
      const { w, c } = asked(1, { stage: 'early', distressMonths: 99, revenueM: 0 });
      for (const p of c.history) p.profit = -50_000_00;
      transfer(w, c.id, WORLD, 1_000_000_00 + 5_000_00, 'costs');
      w.day += 24; // 25 January: the health of companies is checked on 1 February
      const m = isAsking ? openMotion(w, c.id, 'capitalIncrease', null, { targetAmount: 900_000_00 }) : null;
      advanceDays(w, 8);
      return { w, c, m };
    };
    const abandoned = run(false);
    expect(abandoned.w.tombstones[abandoned.c.id]?.fate).toBe('bankrupt');
    const { w, c, m } = run(true);
    expect(m!.status).toBe('open');
    expect(c.distressMonths).toBeGreaterThan(99);
    advanceDays(w, m!.deadlineDay - w.day);
    expect(m!.status).toBe('passed');
    // The round opens late but as usual, and the company is safe while it lasts.
    const round = w.rounds[c.lastRoundId!]!;
    expect(round).toMatchObject({ status: 'open', openedDay: m!.deadlineDay });
    advanceDays(w, round.closesDay - w.day - 1);
    expect(w.companies[c.id]).toBeDefined();
    expect(checkInvariants(w)).toEqual([]);
  });

  it('delays an offer, whose buyer must still have the money at the end', () => {
    const run = (isBroke: boolean) => {
      const { w, c } = asked(1);
      const fund = mkFund(w).id;
      transfer(w, WORLD, fund, 1_000_000_000_00, 'seed');
      const m = openMotion(w, c.id, 'acquisition', null, { acquirerId: fund, pricePerShare: 100_00 });
      advanceDays(w, 13);
      expect(m.status).toBe('open');
      if (isBroke) transfer(w, fund, WORLD, balance(w, fund), 'costs');
      advanceDay(w);
      expect(m.status).toBe('passed');
      return c.shares[fund];
    };
    expect(run(false)).toBe(TOTAL);
    expect(run(true)).toBeUndefined();
  });
});

describe('the right to propose', () => {
  it('takes 10% of the company', () => {
    const { w, player, boss, c, propose, latest, option } = setup(99_999);
    expect(propose('replaceCeo')).toEqual(refused('notAllowed'));
    expect(option('replaceCeo')).toEqual({ available: false, reason: 'belowThreshold' });
    expect(companyView(w, player, c.id).canPropose).toBe(false);
    transferShares(w, c.id, boss, player, 1);
    expect(companyView(w, player, c.id).canPropose).toBe(true);
    expect(option('replaceCeo')).toEqual({ available: true, reason: null });
    expect(propose('replaceCeo')).toEqual(OK);
    // Proposing is not voting.
    expect(latest()).toMatchObject({ kind: 'replaceCeo', proposerId: player, votes: {}, status: 'open' });
    expect(propose('replaceCeo')).toEqual(refused('alreadyOpen'));
    expect(option('replaceCeo')).toEqual({ available: false, reason: 'alreadyOpen' });
  });

  it('holds in a listed company too, but not for motions of the company itself', () => {
    const { w, c, propose } = setup(200_000, { listed: true, price: 10_00 });
    for (const kind of ['replaceCeo', 'dividend', 'seekSale', 'liquidation'] as const) {
      expect(propose(kind)).toEqual(OK);
    }
    for (const kind of ['acquisition', 'ipo', 'capitalIncrease']) {
      expect(propose(kind as never)).toEqual(refused('notAllowed'));
    }
    expect(c.pendingMotionIds).toHaveLength(4);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('ends with the company', () => {
    const { w, player, c, propose, option } = setup(500_000);
    endCompany(w, c.id, 'liquidated');
    expect(propose('dividend')).toEqual(refused('notFound'));
    expect(option('dividend')).toEqual({ available: false, reason: 'ended' });
    expect(companyView(w, player, c.id).canPropose).toBe(false);
  });

  it('cannot pass the same motion twice before it is carried out', () => {
    const { propose, vote, latest } = setup(600_000);
    for (const kind of ['replaceCeo', 'dividend'] as const) {
      propose(kind);
      vote(latest(), 'yes');
      expect(latest().status).toBe('passed');
      expect(propose(kind)).toEqual(refused('alreadyOpen'));
    }
  });

  it('rests for about a year after a rejection, for that kind only', () => {
    const { w, propose, option, vote, latest } = setup(200_000);
    propose('seekSale');
    vote(latest(), 'yes');
    advanceDay(w);
    expect(latest().status).toBe('rejected');
    const { day } = w;
    expect(propose('seekSale')).toEqual(refused('notAllowed'));
    expect(option('seekSale')).toEqual({ available: false, reason: 'cooldown' });
    expect(option('liquidation').available).toBe(true);
    // A sale, a closure, a new CEO: the same question is not put again every quarter.
    const rest = w.pack.params.team.board.askCooldownDays;
    expect(rest).toBeGreaterThan(300);
    w.day = day + rest - 1;
    expect(option('seekSale').reason).toBe('cooldown');
    w.day = day + rest;
    expect(propose('seekSale')).toEqual(OK);
  });

  it('leaves a new CEO alone for 365 days, however they got there', () => {
    const { w, c, boss, propose, option, vote, latest } = setup(600_000);
    propose('replaceCeo');
    vote(latest(), 'yes');
    advanceDay(w);
    const { day } = w;
    expect(option('replaceCeo')).toEqual({ available: false, reason: 'cooldown' });
    w.day = day + 364;
    expect(propose('replaceCeo')).toEqual(refused('notAllowed'));
    w.day = day + 365;
    expect(option('replaceCeo').available).toBe(true);
    // An heir to the post counts as well.
    const dead = c.ceoId;
    w.persons[dead]!.deathDay = w.day;
    settleDeath(w, dead);
    leaveAllPosts(w, dead, 'died');
    // Whoever comes, were it the one sent away a year ago, who is open to a post again.
    expect(boss).not.toBe(dead);
    expect(c.ceoId).not.toBe(dead);
    expect(option('replaceCeo').reason).toBe('cooldown');
  });
});

describe('a dividend proposed by the player', () => {
  it('is half of last year’s profit', () => {
    const { propose, latest } = setup(200_000);
    propose('dividend');
    expect(latest().payload).toEqual({ total: 300_000_00 });
  });

  it('leaves the reserve of costs in the company, also if its cash drops during the vote', () => {
    const { w, c, propose, latest, vote } = setup(600_000);
    w.pack.params.model.dividendReserveMonths = 6;
    transfer(w, c.id, WORLD, 600_000_00, 'costs');
    propose('dividend');
    expect(latest().payload).toEqual({ total: 100_000_00 });
    transfer(w, c.id, WORLD, 40_000_00, 'costs');
    vote(latest(), 'yes');
    advanceDay(w);
    expect(balance(w, c.id)).toBe(300_000_00);
  });

  it('is refused without profit, or without cash to spare', () => {
    const loss = setup(200_000);
    for (const p of loss.c.history) p.profit = -1;
    expect(loss.propose('dividend')).toEqual(refused('notAllowed'));
    expect(loss.option('dividend')).toEqual({ available: false, reason: 'noProfit' });
    const poor = setup(200_000);
    const reserve = poor.w.pack.params.model.dividendReserveMonths * poor.c.costsM;
    // One cent short of a cent a share beyond the reserve.
    transfer(poor.w, poor.c.id, WORLD, 1_000_000_00 - reserve - TOTAL + 1, 'costs');
    expect(poor.propose('dividend')).toEqual(refused('notAllowed'));
    // A profit there is: it is the cash that falls short, and a shareholder is told by how much.
    expect(companyView(poor.w, poor.player, poor.c.id).proposals.dividend).toMatchObject({
      available: false, reason: 'cashBelowReserve',
      reserve: { months: poor.w.pack.params.model.dividendReserveMonths, missing: 1 },
    });
    transfer(poor.w, WORLD, poor.c.id, 1, 'seed');
    expect(poor.propose('dividend')).toEqual(OK);
  });

  /**
   * The company the owner could not ask a dividend of: mature, about 96 million of
   * revenue and 10.6 of profit a year, 32 million in cash, costs of 7.13 million a month.
   */
  function orizia(reserveMonths?: number) {
    const s = setup(200_000);
    const { w, c } = s;
    if (reserveMonths !== undefined) w.pack.params.model.dividendReserveMonths = reserveMonths;
    const [revenue, costs] = [8_016_667_00, 7_133_334_00];
    for (const p of c.history) Object.assign(p, { revenue, profit: revenue - costs });
    Object.assign(c, { revenueM: revenue, costsM: costs });
    transfer(w, WORLD, c.id, 32_000_000_00 - balance(w, c.id), 'seed');
    return s;
  }

  it('can be asked of a company with a good profit and four months of costs in cash', () => {
    const { w, c, propose, option, latest } = orizia();
    expect(w.pack.params.model.dividendReserveMonths).toBe(2);
    expect(option('dividend')).toEqual({ available: true, reason: null });
    expect(propose('dividend')).toEqual(OK);
    // Half of the profit of the year, all of it: the reserve of two months is far below the cash.
    expect(latest().payload).toEqual({ total: 6 * (8_016_667_00 - 7_133_334_00) });
    // The company run by the game proposes its own part by the same reserve.
    const twin = orizia();
    expect(maybeProposeDividend(twin.w, twin.c)!.payload.total)
      .toBe(Math.floor(twin.w.pack.params.model.dividendPayout * 12 * (8_016_667_00 - 7_133_334_00)));
    expect(c.sharesOutstanding).toBe(TOTAL);
  });

  it('in a game begun with a reserve of six months is still refused, for the cash and not for the profit', () => {
    const { w, c, player, propose } = orizia(6);
    expect(propose('dividend')).toEqual(refused('notAllowed'));
    expect(maybeProposeDividend(w, c)).toBeNull();
    expect(companyView(w, player, c.id).proposals.dividend).toEqual({
      available: false, reason: 'cashBelowReserve', threshold: 'simple',
      reserve: { months: 6, missing: 6 * 7_133_334_00 + TOTAL - 32_000_000_00 },
    });
  });

  it('moves no price and no belief of the market on the day it is asked', () => {
    const { w, c, propose } = orizia();
    const seen = () => [trueValuePerShare(w, c), c.nameFactor, c.marketView, c.maturity, c.price];
    const before = seen();
    expect(propose('dividend')).toEqual(OK);
    expect(seen()).toEqual(before);
  });

  it('is refused until the end of the year in which one was approved, whoever proposed it', () => {
    const { w, c, propose, option, vote, latest } = setup(600_000);
    propose('dividend');
    vote(latest(), 'yes');
    advanceDay(w);
    expect(newsOf(w, 'dividend')).toHaveLength(1);
    expect(propose('dividend')).toEqual(refused('notAllowed'));
    expect(option('dividend')).toEqual({ available: false, reason: 'cooldown' });
    const { y } = ymd(w.day);
    w.day = dayFromIso(`${y}-12-30`);
    advanceDay(w);
    expect(option('dividend').reason).toBe('cooldown');
    w.day = dayFromIso(`${y + 1}-01-01`);
    expect(option('dividend').reason).not.toBe('cooldown');

    const own = setup(600_000);
    const yearly = openMotion(own.w, own.c.id, 'dividend', null, { total: 1_000_000 });
    own.vote(yearly, 'yes');
    advanceDay(own.w);
    expect(own.option('dividend').reason).toBe('cooldown');
    // The company's own proposals do not wait.
    expect(maybeProposeDividend(w, c)).not.toBeNull();
  });

  it('cannot drain the company in the hands of a 10% holder who never votes', () => {
    const { w, c, propose } = setup(100_000);
    const cash = balance(w, c.id);
    for (let i = 0; i < 20; i++) {
      propose('dividend');
      advanceDay(w);
    }
    expect(newsOf(w, 'dividend')).toHaveLength(1);
    expect(balance(w, c.id)).toBe(cash - 300_000_00);
  });

  it('takes its amount off the price of a listed company, as the company’s own does', () => {
    const { w, c, player } = setup(200_000, { listed: true, price: 1 });
    w.pack.params.model.mna.priceDailyVol = 0;
    c.price = trueValuePerShare(w, c);
    const { price } = c;
    const pay = (proposerId: Id | null) => {
      const m = openMotion(w, c.id, 'dividend', proposerId, { total: 100_000_00 });
      m.votes[player] = 'yes';
      advanceDay(w);
      expect(m.status).toBe('passed');
    };
    pay(player);
    expect(c.price).toBe(price - 10);
    c.price = trueValuePerShare(w, c);
    const again = c.price;
    pay(null);
    expect(c.price).toBe(again - 10);
    c.price = 5;
    pay(player);
    expect(c.price).toBe(1);
  });

  it('leaves the price alone in a world without a player', () => {
    const { w, boss, c } = setup(0, { listed: true, price: 1 });
    w.pack.params.model.mna.priceDailyVol = 0;
    w.playerId = null;
    w.player = null;
    c.price = trueValuePerShare(w, c);
    const { price } = c;
    const m = openMotion(w, c.id, 'dividend', null, { total: 100_000_00 });
    m.votes[boss] = 'yes';
    advanceDay(w);
    expect(newsOf(w, 'dividend')).toHaveLength(1);
    expect(c.price).toBe(price);
  });

  it('is no gain for who buys more every day while a dividend waits for their vote', () => {
    const cashAfter = (withDividend: boolean) => {
      const { w, player, c, vote } = setup(1, { listed: true, price: 1 });
      w.pack.params.model.mna.priceDailyVol = 0;
      transferShares(w, c.id, c.ceoId, PUBLIC, 300_000);
      transfer(w, WORLD, player, 100_000_000_00, 'seed');
      c.price = trueValuePerShare(w, c);
      const trade = (side: 'buy' | 'sell') => expect(
        applyCommand(w, { c: 'tradeListed', companyId: c.id, side, shares: 10_000 })).toEqual(OK);
      const m = withDividend ? openMotion(w, c.id, 'dividend', null, { total: 300_000_00 }) : null;
      for (let i = 0; i < 10; i++) {
        trade('buy');
        advanceDay(w);
      }
      if (m !== null) {
        expect(m.status).toBe('open');
        vote(m, 'yes');
      }
      for (let i = 0; i < 10; i++) {
        advanceDay(w);
        trade('sell');
      }
      expect(newsOf(w, 'playerDividend')).toHaveLength(withDividend ? 1 : 0);
      return balance(w, player);
    };
    expect(cashAfter(true)).toBeLessThan(cashAfter(false));
  });

  it('is no gain for who buys listed shares, takes it and sells at once', () => {
    const cashAfter = (withDividend: boolean) => {
      const { w, player, c, propose, vote, latest } = setup(0, { listed: true, price: 1 });
      w.pack.params.model.mna.priceDailyVol = 0;
      w.pack.params.listedDailyVolumeCap = 1;
      transferShares(w, c.id, c.ceoId, PUBLIC, 300_000);
      transfer(w, WORLD, player, 100_000_000_00, 'seed');
      c.price = trueValuePerShare(w, c);
      const trade = (side: 'buy' | 'sell') =>
        applyCommand(w, { c: 'tradeListed', companyId: c.id, side, shares: 120_000 });
      expect(trade('buy')).toEqual(OK);
      // The company is listed, so it has a board (the public founded nothing), and a dividend is the
      // board's to decide since Task 9: the player's proposal is an item of its next meeting, which
      // they cannot vote without a seat. Whoever sits there for the main shareholder approves it.
      if (withDividend) {
        expect(propose('dividend')).toEqual(OK);
        expect(latest()).toMatchObject({ kind: 'dividend', body: 'board', proposerId: w.playerId });
        expect(vote(latest(), 'yes')).toEqual(refused('notAllowed'));
      }
      // The day of the meeting; the day after, the directors have voted and the dividend is paid.
      w.day = nextQuarterStart(w.day);
      advanceDay(w);
      expect(newsOf(w, 'playerDividend')).toHaveLength(withDividend ? 1 : 0);
      expect(trade('sell')).toEqual(OK);
      return { cash: balance(w, player), tax: w.player!.taxPaidTotal };
    };
    const [taken, left] = [cashAfter(true), cashAfter(false)];
    // 30 cents a share: what the price loses is what was paid, less the tax.
    const tax = Math.round(0.26 * 30 * 120_000);
    expect(taken.tax - left.tax).toBe(tax);
    expect(taken.cash).toBe(left.cash - tax);
  });

  it('waits while a price that counts on the cash is on the table', () => {
    const sale = setup(600_000);
    const fund = mkFund(sale.w).id;
    openMotion(sale.w, sale.c.id, 'acquisition', null, { acquirerId: fund, pricePerShare: 10_00 });
    expect(sale.option('dividend')).toEqual({ available: false, reason: 'dealPending' });
    expect(sale.propose('dividend')).toEqual(refused('notAllowed'));
    expect(sale.option('liquidation').available).toBe(true);
    const round = setup(600_000);
    openRound(round.w, round.c.id, 100_000_00);
    expect(round.option('dividend').reason).toBe('dealPending');
  });
});

describe('a liquidation proposed by the player', () => {
  it('pays the cash once, to everyone in proportion, and the gain is taxed once', () => {
    const { w, player, boss, c, propose, vote, latest } = setup(700_000);
    w.player!.costBasis[c.id] = 100_000_00;
    const [mine, others] = [balance(w, player), balance(w, boss)];
    propose('liquidation');
    const liquidation = latest();
    propose('dividend');
    const dividend = latest();
    // Seven tenths are not enough to close it: most of the others must agree.
    castVote(w, liquidation.id, boss, 'yes');
    vote(liquidation, 'yes');
    vote(dividend, 'yes');
    advanceDays(w, 3);
    const tax = 0.26 * 600_000_00;
    expect(balance(w, player)).toBe(mine + 700_000_00 - tax);
    expect(balance(w, boss)).toBe(others + 300_000_00);
    expect(w.player!.taxPaidTotal).toBe(tax);
    expect(newsOf(w, 'dividend')).toEqual([]);
    expect(w.tombstones[c.id]).toMatchObject({ fate: 'liquidated' });
    expect(checkInvariants(w)).toEqual([]);
    // The dividend was approved, but the company was gone.
    expect(decisionsView(w, player).recent).toMatchObject([
      { id: dividend.id, companyName: c.name, status: 'void', myStake: 0.7, yesShare: 0.7, daysLeft: 0 },
      { id: liquidation.id, companyName: c.name, status: 'passed', summary: {} },
    ]);
  });
});

describe('the search for a buyer', () => {
  it('does not sell the company: an offer still needs two thirds', () => {
    const { w, c, player, propose, vote, latest } = setup(660_000, { stage: 'decline' });
    propose('seekSale');
    vote(latest(), 'yes');
    advanceDay(w); // the CEO agrees: the company is in decline
    expect(c.seekingSaleUntil).toBe(w.day + 365);
    const fund = mkFund(w).id;
    transfer(w, WORLD, fund, 1_000_000_000_00, 'seed');
    const offer = openMotion(w, c.id, 'acquisition', null, { acquirerId: fund, pricePerShare: 1 });
    vote(offer, 'yes');
    expect(offer.status).toBe('open');
    advanceDay(w);
    expect(offer.status).toBe('rejected');
    expect(c.shares[player]).toBe(660_000);
  });
});

describe('the player’s private dealings while the company is being sold or listed', () => {
  /** On 31 January, with a buyer who will make an offer for the company the day after. */
  function scene() {
    const s = setup(1_000);
    const { w, c, boss, player } = s;
    const buyer = mkFund(w, { kind: 'pe' }).id;
    transfer(w, WORLD, buyer, 1_000_000_000_00, 'seed');
    transfer(w, WORLD, player, 100_000_000_00, 'seed');
    w.investorProfiles[buyer] = {
      holderId: buyer, kind: 'pe', stages: ['mature'], sectors: null, ticketMin: 0, ticketMax: 0,
    };
    w.pack.params.model.mna.offerProbabilityM.mature = 1;
    w.day += 30;
    const offer = (pricePerShare = 30_00) => applyCommand(w, {
      c: 'offerBuyPrivate', companyId: c.id, sellerId: boss, shares: 900_000, pricePerShare,
    });
    const list = () =>
      applyCommand(w, { c: 'listForSale', companyId: c.id, shares: 10, pricePerShare: 1_000_00 });
    const isFrozen = () => companyView(w, player, c.id).dealFrozen;
    return { ...s, offer, list, isFrozen };
  }

  it('are called off when an acquisition is put to the vote, and refused from then on', () => {
    const { w, c, player, boss, offer, list, isFrozen, vote, latest } = scene();
    const cash = balance(w, player);
    expect([offer(), list(), isFrozen()]).toEqual([OK, OK, false]);
    advanceDay(w);
    expect(latest()).toMatchObject({ kind: 'acquisition', status: 'open' });
    expect([w.player!.offers, w.player!.listings]).toEqual([{}, {}]);
    expect(balance(w, ESCROW)).toBe(0);
    expect(newsOf(w, 'pendingCancelled').map((n) => n.data)).toEqual([
      { what: 'offer', reason: 'company', amount: 27_000_000_00 },
      { what: 'listing', reason: 'company', shares: 10 },
    ]);
    expect(isFrozen()).toBe(true);
    const before = JSON.stringify(w);
    expect([offer(), list()]).toEqual([refused('notAllowed'), refused('notAllowed')]);
    expect(JSON.stringify(w)).toBe(before);

    // All they get out of the deal is the price of the shares they already had.
    advanceDays(w, 10);
    expect(c.shares[player]).toBe(1_000);
    const deal = latest();
    vote(deal, 'yes');
    advanceDay(w);
    expect(c.shares[boss]).toBeUndefined();
    const { salaryM } = w.player!;
    const proceeds = 1_000 * deal.payload.pricePerShare!;
    expect(balance(w, player)).toBe(cash + salaryM + proceeds - w.player!.taxPaidTotal);
    expect(isFrozen()).toBe(false);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('are called off by the vote on a listing too', () => {
    const { w, c, offer, list, isFrozen } = scene();
    for (const p of c.history) p.revenue = w.pack.params.ipoMinRevenueY;
    w.macro.sentiment = 1;
    w.pack.params.model.mna.ipoQuarterlyProbability = 1;
    offer();
    list();
    expect(maybeProposeIpo(w, c)).not.toBeNull();
    expect([w.player!.offers, w.player!.listings]).toEqual([{}, {}]);
    expect(newsOf(w, 'pendingCancelled')).toHaveLength(2);
    expect(isFrozen()).toBe(true);
    expect(offer()).toEqual(refused('notAllowed'));
  });

  it('are never carried out during the vote, even if something is still pending', () => {
    const { w, c, boss, player, offer } = scene();
    mkInvestor(w, mkPerson(w).id, { ticketMin: 0 });
    const cash = balance(w, player);
    expect(offer(100_00)).toEqual(OK);
    applyCommand(w, { c: 'listForSale', companyId: c.id, shares: 10, pricePerShare: 1 });
    openMotion(w, c.id, 'ipo', null);
    advanceDays(w, 11);
    expect([w.player!.offers, w.player!.listings]).toEqual([{}, {}]);
    expect(c.shares).toEqual({ [player]: 1_000, [boss]: 999_000 });
    expect(balance(w, player)).toBe(cash + w.player!.salaryM);
    expect(newsOf(w, 'pendingCancelled')).toHaveLength(2);
  });

  it('are free again once the motion is rejected or void, but not while it waits to be applied', () => {
    const { w, c, player, boss, offer, isFrozen, vote } = scene();
    const no = openMotion(w, c.id, 'ipo', null);
    no.votes[boss] = 'no';
    vote(no, 'yes');
    expect(no.status).toBe('rejected');
    expect([isFrozen(), offer()]).toEqual([false, OK]);
    openMotion(w, c.id, 'ipo', null);
    expect(isFrozen()).toBe(true);
    voidMotionsOf(w, c.id);
    expect(isFrozen()).toBe(false);
    const yes = openMotion(w, c.id, 'ipo', null);
    yes.votes[boss] = 'yes';
    vote(yes, 'yes');
    expect(yes.status).toBe('passed');
    expect(isFrozen()).toBe(true);
    endCompany(w, c.id, 'bankrupt');
    expect(companyView(w, player, c.id).dealFrozen).toBe(false);
  });
});

describe('what waits for the player', () => {
  it('is every open motion of a company they hold, until they vote', () => {
    const { w, player, c, propose, vote, latest } = setup(200_000);
    const stranger = mkCompany(w, { ceoId: c.ceoId });
    issueShares(w, stranger.id, c.ceoId, TOTAL);
    openMotion(w, stranger.id, 'seekSale', null);
    const a = openMotion(w, c.id, 'seekSale', null);
    const b = openMotion(w, c.id, 'replaceCeo', c.ceoId);
    propose('liquidation');
    const own = latest();
    // Their own proposal still needs their vote.
    expect(w.attention).toEqual({ motionIds: [a.id, b.id, own.id], bidIds: [] });
    expect(headerView(w, player).pendingDecisions).toBe(3);
    vote(a, 'no');
    expect(w.attention).toEqual({ motionIds: [b.id, own.id], bidIds: [] });
    expect(headerView(w, player).pendingDecisions).toBe(2);
    advanceDay(w);
    // The others have voted, but it still waits for the player.
    expect(w.attention).toEqual({ motionIds: [b.id, own.id], bidIds: [] });
    advanceDays(w, 13);
    expect(b.status).toBe('rejected');
    expect(w.attention).toEqual({ motionIds: [], bidIds: [] });
    expect(headerView(w, player).pendingDecisions).toBe(0);
    expect(headerView(w, WORLD).pendingDecisions).toBe(0);
  });

  it('is nothing once the shares are sold, the company is gone or the game is over', () => {
    const sold = setup(10_000, { listed: true, price: 1_00 });
    openMotion(sold.w, sold.c.id, 'seekSale', null);
    expect(applyCommand(sold.w, { c: 'tradeListed', companyId: sold.c.id, side: 'sell', shares: 10_000 }))
      .toEqual(OK);
    expect(sold.w.attention.motionIds).toEqual([]);

    const gone = setup(200_000);
    openMotion(gone.w, gone.c.id, 'seekSale', null);
    endCompany(gone.w, gone.c.id, 'bankrupt');
    advanceDay(gone.w);
    expect(gone.w.attention.motionIds).toEqual([]);

    const over = setup(200_000);
    over.w.player!.gameOver = true;
    openMotion(over.w, over.c.id, 'seekSale', null);
    expect(over.w.attention.motionIds).toEqual([]);
    expect(headerView(over.w, over.player).pendingDecisions).toBe(0);
  });

  it('includes an older vote after buying in, which does not stop time', () => {
    const { w, player, boss, c } = setup(0);
    w.settings.pauseThreshold = 0;
    const m = openMotion(w, c.id, 'seekSale', null);
    transferShares(w, c.id, boss, player, 10);
    expect(headerView(w, player).pendingDecisions).toBe(1);
    const handler = createSimHandler(() => {});
    handler.handle({ t: 'load', world: w });
    handler.handle({ t: 'speed', speed: 'max' });
    handler.runSlice(0, () => 0);
    expect(handler.world!.day).toBe(w.day + 1);
    expect(handler.world!.attention.motionIds).toEqual([m.id]);
    expect(handler.speed).toBe('max');
  });

  it('is checked by the invariants', () => {
    const { w, c } = setup(200_000);
    const m = openMotion(w, c.id, 'seekSale', null);
    expect(checkInvariants(w)).toEqual([]);
    m.votes[w.playerId!] = 'yes';
    expect(checkInvariants(w)).toEqual([`attention: motion ${m.id} does not await the player`]);
    w.attention.motionIds = [];
    w.settings.autoPauseOnDecision = 1 as never;
    expect(checkInvariants(w)).toEqual(['settings: autoPauseOnDecision is 1']);
  });
});

describe('the automatic pause', () => {
  /** A game in which, on 1 February, an offer reaches the player's company. */
  function game(on: boolean) {
    const { w, c } = setup(200_000);
    // An offer of a post would stop time as well.
    asUnknown(w);
    const buyer = mkFund(w, { kind: 'pe' }).id;
    transfer(w, WORLD, buyer, 1_000_000_000_00, 'seed');
    w.investorProfiles[buyer] = {
      holderId: buyer, kind: 'pe', stages: ['mature'], sectors: null, ticketMin: 0, ticketMax: 0,
    };
    w.pack.params.model.mna.offerProbabilityM.mature = 1;
    const sent: FromWorker[] = [];
    const handler = createSimHandler((m) => sent.push(m));
    handler.handle({ t: 'load', world: w });
    handler.handle({ t: 'command', rid: 1, cmd: { c: 'setAutoPause', on } });
    const pauses = () => sent.filter((m) => m.t === 'tick' && m.autoPaused);
    // Loading takes a copy: what goes on is the handler's world, not `w`.
    const loaded = handler.world!;
    return { w: loaded, c: loaded.companies[c.id]!, handler, sent, pauses };
  }

  it.each(['max', 30] as const)('stops time at speed %s on the day a decision arrives', (speed) => {
    const { w, handler, sent, pauses } = game(true);
    handler.handle({ t: 'speed', speed });
    let t = 0;
    for (let i = 0; i < 400 && handler.running; i++) {
      handler.runSlice(12, () => (t += 5));
    }
    expect(handler.speed).toBe(0);
    expect(isoFromDay(w.day)).toBe('2027-02-01');
    expect(w.attention.motionIds).toHaveLength(1);
    expect(pauses()).toHaveLength(1);
    expect(sent.at(-1)).toMatchObject({
      t: 'tick', autoPaused: true, header: { dateIso: '2027-02-01', pendingDecisions: 1 },
    });

    // Going on without voting is a choice too: the same motion does not stop time again.
    handler.handle({ t: 'speed', speed: 'max' });
    expect(sent.at(-1)).toMatchObject({ t: 'tick', autoPaused: false });
    let reads = 0;
    handler.runSlice(5, () => reads++);
    expect(handler.speed).toBe('max');
    expect(pauses()).toHaveLength(1);
  });

  it('is not for a motion the player has just proposed', () => {
    const { w, c, handler, pauses } = game(true);
    handler.handle({ t: 'speed', speed: 'max' });
    handler.handle({ t: 'command', rid: 2, cmd: { c: 'proposeMotion', companyId: c.id, kind: 'seekSale' } });
    expect(w.attention.motionIds).toHaveLength(1);
    let reads = 0;
    handler.runSlice(5, () => reads++);
    expect(w.attention.motionIds).toHaveLength(1);
    expect(handler.speed).toBe('max');
    expect(pauses()).toEqual([]);
  });

  it('does nothing when switched off', () => {
    const { w, handler, pauses } = game(false);
    expect(w.settings).toEqual({ autoPauseOnDecision: false, pauseThreshold: 0.01 });
    handler.handle({ t: 'speed', speed: 'max' });
    let reads = 0;
    handler.runSlice(32, () => reads++);
    expect(isoFromDay(w.day)).toBe('2027-02-02');
    expect(w.motionIds).toHaveLength(1);
    expect(handler.speed).toBe('max');
    expect(pauses()).toEqual([]);
  });

  it('answers the decisions query', () => {
    const { w, c, handler, sent } = game(true);
    const m = openMotion(w, c.id, 'seekSale', null);
    handler.handle({ t: 'query', rid: 2, q: 'decisions', args: [] });
    expect(sent.at(-1)).toMatchObject({ rid: 2, ok: true, value: { open: [{ id: m.id }], recent: [] } });
  });
});

describe('decisionsView', () => {
  it('lists open votes by deadline and those closed in the last 90 days, newest first', () => {
    const { w, player, boss, c, vote } = setup(600_000);
    const late = openMotion(w, c.id, 'seekSale', null);
    const soon = openMotion(w, c.id, 'liquidation', null);
    soon.deadlineDay -= 1;
    vote(soon, 'no');
    const first = openMotion(w, c.id, 'replaceCeo', null);
    vote(first, 'no');
    w.day += 1;
    const second = openMotion(w, c.id, 'dividend', null, { total: 1 });
    vote(second, 'yes');
    const ids = (list: { id: Id }[]) => list.map(({ id }) => id);
    let view = decisionsView(w, player);
    expect(ids(view.open)).toEqual([late.id]);
    expect(ids(view.recent)).toEqual([second.id, first.id, soon.id]);
    expect(view.recent[0]).toMatchObject({ status: 'passed', resolvedIso: '2027-01-02' });
    // Still theirs after they have sold everything.
    transferShares(w, c.id, player, boss, 600_000);
    w.day = w.startDay + 91;
    view = decisionsView(w, player);
    expect(view.open).toEqual([]);
    expect(ids(view.recent)).toEqual([second.id]);
    expect(view.recent[0]).toMatchObject({ myStake: 0.6, yesShare: 0.6 });
    const nothing = { open: [], board: [], asked: [], agenda: [], recent: [], rounds: [], setbacks: [], challenges: [], life: [], autoPauseOnDecision: true, pauseThreshold: 0.01, pauseOnLife: true };
    // Without a post of theirs, an offer stops time; without a player there is nobody to stop for.
    expect(decisionsView(w, WORLD)).toEqual({ ...nothing, pauseOnOffers: true });
    expect(decisionsView(mkWorld(1), WORLD)).toEqual({ ...nothing, pauseOnOffers: false });
    applyCommand(w, { c: 'setAutoPause', on: false });
    expect(decisionsView(w, player).autoPauseOnDecision).toBe(false);
  });

  it('puts the soonest deadline first', () => {
    const { w, player, c } = setup(100_000);
    const late = openMotion(w, c.id, 'seekSale', null);
    const soon = openMotion(w, c.id, 'liquidation', null);
    soon.deadlineDay -= 1;
    expect(decisionsView(w, player).open.map((m) => m.id)).toEqual([soon.id, late.id]);
  });

  it('calls void what a fund’s takeover the same day made pointless', () => {
    const { w, player, c, vote } = setup(700_000);
    const fund = mkFund(w).id;
    transfer(w, WORLD, fund, 1_000_000_000_00, 'seed');
    const sale = openMotion(w, c.id, 'acquisition', null, { acquirerId: fund, pricePerShare: 5_00 });
    const search = openMotion(w, c.id, 'seekSale', null);
    const undecided = openMotion(w, c.id, 'replaceCeo', null);
    undecided.openedDay += 1; // so that nobody else votes on it tomorrow
    vote(sale, 'yes');
    vote(search, 'yes');
    advanceDay(w);
    expect(c.shares).toEqual({ [fund]: TOTAL });
    expect(decisionsView(w, player).recent).toMatchObject([
      { id: undecided.id, status: 'void', myStake: 0.7 },
      { id: search.id, status: 'void', myStake: 0.7 },
      { id: sale.id, status: 'passed', summary: { pricePerShare: 5_00, myProceeds: 3_500_000_00 } },
    ]);
  });

  it('keeps the day and the count of a vote made void before it was carried out', () => {
    const { w, player, c, vote } = setup(700_000);
    vote(openMotion(w, c.id, 'seekSale', null), 'yes');
    w.day += 1;
    endCompany(w, c.id, 'bankrupt');
    expect(decisionsView(w, player).recent).toMatchObject([
      { status: 'void', resolvedIso: '2027-01-01', yesShare: 0.7, myStake: 0.7 },
    ]);
  });

  it('sums up each kind of motion in terms the player can weigh', () => {
    const { w, player, c } = setup(250_000);
    const fund = mkFund(w, { name: 'Fondo Uno' }).id;
    const summaryOf = (m: Motion) => decisionsView(w, player).open.find(({ id }) => id === m.id)!.summary;

    const offer = openMotion(w, c.id, 'acquisition', null, { acquirerId: fund, pricePerShare: 60_00 });
    const { low, high } = estimate(w, player, c, 'valuation');
    const premium = (value: number) => Math.round((60_00 * TOTAL / value - 1) * 100) / 100;
    expect(summaryOf(offer)).toEqual({
      acquirerId: fund, acquirerName: 'Fondo Uno', acquirerKind: 'fund', pricePerShare: 60_00,
      myProceeds: 15_000_000_00, premiumLow: premium(high), premiumHigh: premium(low),
    });
    expect(premium(high)).toBeLessThan(premium(low));

    expect(summaryOf(openMotion(w, c.id, 'capitalIncrease', null, { targetAmount: 77 })))
      .toEqual({ targetAmount: 77, newPart: 0, stakeAfter: 0.25 });
    expect(summaryOf(openMotion(w, c.id, 'dividend', null, { total: 25_000_050 })))
      .toEqual({ total: 25_000_050, perShare: 25, myGross: 6_250_000 });
    const boss = w.persons[c.ceoId]!;
    const range = stars(w, player, c, 'ceo');
    expect(summaryOf(openMotion(w, c.id, 'replaceCeo', null))).toEqual({
      ceoId: boss.id, ceoName: `${boss.firstName} ${boss.lastName}`, ceoStarsLow: range.low, ceoStarsHigh: range.high,
    });
    expect(summaryOf(openMotion(w, c.id, 'liquidation', null)))
      .toEqual({ cashPerShareLow: 1_00, cashPerShareHigh: 1_00 });
    expect(summaryOf(openMotion(w, c.id, 'seekSale', null))).toEqual({});
    expect(summaryOf(openMotion(w, c.id, 'ipo', null))).toEqual({});
  });
});

describe('news of the player’s money', () => {
  /** A round of 1,000 shares at 10 euros for which the player and another ask 8,000 euros each. */
  function round() {
    const s = setup(0, { stage: 'seed' });
    const other = mkPerson(s.w).id;
    transfer(s.w, WORLD, other, 8_000_00, 'seed');
    const r = openRound(s.w, s.c.id, 10_000_00);
    Object.assign(r, { pricePerShare: 10_00, minTicket: 1 });
    const invest = () =>
      applyCommand(s.w, { c: 'subscribeRound', roundId: r.id, amount: 8_000_00 });
    return { ...s, r, other, invest };
  }

  it('tells what an oversubscribed round gave them', () => {
    const { w, c, r, player, other, invest } = round();
    const cash = balance(w, player);
    invest();
    commit(w, r.id, other, 8_000_00);
    closeNow(w, r);
    const [entry, ...rest] = newsOf(w, 'playerAllotment');
    expect(rest).toEqual([]);
    expect(entry).toMatchObject({ companyId: c.id, concernsPlayer: true });
    expect(entry!.data).toEqual({
      roundId: r.id, label: r.label, outcome: 'closed', shares: 500, paid: 5_000_00, refunded: 3_000_00,
    });
    expect(c.shares[player]).toBe(500);
    expect(balance(w, player)).toBe(cash - 5_000_00);
    expect(balance(w, ESCROW)).toBe(0);
  });

  it('tells what came back from a round that failed', () => {
    const { w, r, invest } = round();
    r.targetAmount = 100_000_00;
    invest();
    closeNow(w, r);
    expect(newsOf(w, 'playerAllotment').map((n) => n.data)).toEqual([
      { roundId: r.id, label: r.label, outcome: 'failed', shares: 0, paid: 0, refunded: 8_000_00 },
    ]);
  });

  it('tells the tax on a dividend', () => {
    const { w, player, c } = setup(250_000);
    const cash = balance(w, player);
    payDividend(w, c.id, 40_000_00);
    expect(newsOf(w, 'playerDividend')).toMatchObject([{
      companyId: c.id, concernsPlayer: true, data: { gross: 10_000_00, tax: 2_600_00, net: 7_400_00 },
    }]);
    expect(balance(w, player)).toBe(cash + 7_400_00);
  });

  it('is not written about the others', () => {
    const { w, c, r, other } = round();
    commit(w, r.id, other, 8_000_00);
    closeNow(w, r);
    payDividend(w, c.id, 40_000_00);
    expect(newsOf(w, 'dividend')).toHaveLength(1);
    expect([...newsOf(w, 'playerAllotment'), ...newsOf(w, 'playerDividend')]).toEqual([]);
  });
});

describe('a game with votes and proposals', () => {
  /** Two years of a large shareholder who proposes whatever is allowed and votes at once, late or never. */
  function play() {
    const w = createWorld(loadDataPack(rawFittizioIt), { seed: 5, scale: 0.05 });
    const player = addPlayer(w, { ...PLAYER, start: 'large' });
    for (const c of Object.values(w.companies).slice(0, 25)) {
      const [holder] = Object.keys(c.shares).map(Number).filter((id) => id !== PUBLIC);
      const shares = Math.floor(c.shares[holder!]! * 0.7);
      transferShares(w, c.id, holder!, player, shares);
      // Shares moved by hand: the board follows, as after any trade.
      syncBoard(w, c);
    }
    const done: Record<string, number> = {};
    let missed = 0;
    const send = (cmd: Command) => {
      if (applyCommand(w, cmd).ok) done[cmd.c] = (done[cmd.c] ?? 0) + 1;
    };
    const kinds: ProposableKind[] = ['dividend', 'replaceCeo', 'seekSale', 'liquidation'];
    for (let i = 0; i < 730; i++) {
      advanceDay(w);
      const mine = w.holdings[player] ?? [];
      const kind = kinds[i % 4]!;
      if (i % 3 === 0 && mine.length > 0) {
        send({ c: 'proposeMotion', companyId: mine[i % mine.length]!, kind });
      }
      if (i % 50 === 0) send({ c: 'setAutoPause', on: i % 100 === 0 });
      for (const m of decisionsView(w, player).open) {
        expect(m.daysLeft).toBeGreaterThan(0); // nothing outlives its deadline
        if (m.id % 3 === 0 || (m.id % 3 === 1 && m.daysLeft > 5)) continue;
        send({ c: 'castVote', motionId: m.id, vote: m.kind === 'liquidation' || m.id % 5 === 0 ? 'no' : 'yes' });
      }
      missed += decisionsView(w, player).recent
        .filter((m) => m.myVote === null && m.status !== 'void' && m.resolvedIso === isoFromDay(w.day)).length;
      if (i % 7 === 0) expect(checkInvariants(w), `day ${i}`).toEqual([]);
    }
    expect(missed).toBeGreaterThan(5);
    return { w, done };
  }

  it('stays sound, is plain data and is the same every time', () => {
    const { w, done } = play();
    expect(Object.keys(done).sort()).toEqual(['castVote', 'proposeMotion', 'setAutoPause']);
    expect(newsOf(w, 'playerDividend').length).toBeGreaterThan(0);
    expect(JSON.parse(JSON.stringify(w))).toEqual(w);
    expect(JSON.stringify(play().w)).toBe(JSON.stringify(w));
    // Two whole games: a few seconds, more when other tests run beside it.
  }, 30_000);
});
