/**
 * The player on a board: the seat a stake gives, the one asked for when investing in
 * a round, the vote that comes with them, and what a director may not do.
 */
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import {
  followRound, grantInvestorRight, knowsOfBidFor, seatIndependent, seatOf, setChair, syncBoard,
} from '../../src/engine/board';
import { previewBoard } from '../../src/engine/boardPreview';
import { dayFromIso } from '../../src/engine/calendar';
import { issueShares, transferShares } from '../../src/engine/captable';
import { loadDataPack } from '../../src/engine/datapack';
import {
  awaitsPlayer, castVote, countVotes, decisiveVote, openMotion, outcomeWithout, stepMotionsDay,
} from '../../src/engine/governance';
import { checkInvariants } from '../../src/engine/invariants';
import { balance, totalCash, transfer } from '../../src/engine/ledger';
import { aiBoardVote, stepBoardsQuarter, voteOfAnyone } from '../../src/engine/meetings';
import { askAcquirerBoard } from '../../src/engine/mna';
import { applyCommand } from '../../src/engine/player';
import { courseBlock, proposalBlock } from '../../src/engine/proposals';
import { deserialize, serialize } from '../../src/engine/save';
import { askSeat, commit, openRound, stepRoundsDay } from '../../src/engine/rounds';
import { advanceDays } from '../../src/engine/tick';
import { COURSES, PUBLIC, WORLD } from '../../src/engine/types';
import type { Cents, Company, Id, Motion, Round, World } from '../../src/engine/types';
import { trueValuation } from '../../src/engine/valuation';
import { decisionsView } from '../../src/engine/views';
import { createWorld } from '../../src/engine/worldgen';
import { ignoreReputation, mkCompany, mkFund, mkInvestor, mkPerson, runDays, withoutGroups, withoutTraits, withPlayer } from './helpers';
import { withoutLastPosts } from './playOn';

const TOTAL = 100_000;
const OK = { ok: true };
const REFUSED = { ok: false, error: 'notAllowed' };

const give = (w: World, id: Id, cash: Cents) => transfer(w, WORLD, id, cash, 'seed');
const seatsOf = (c: Company, holderId: Id) =>
  (c.board?.seats ?? []).filter((seat) => seat.holderId === holderId || seat.personId === holderId);
const seatNews = (w: World, c: Company) => w.news.filter((n) => n.kind === 'seatChanged' && n.companyId === c.id);
const everybody = (w: World) => (m: Motion, voterId: Id) => voteOfAnyone(w, m, voterId);

/** A world with a rich player who spends nothing on living. */
function world(): { w: World; player: Id } {
  const w = withPlayer('large');
  w.pack.params.lifestyles = [0, 0, 0];
  give(w, w.playerId!, 100_000_000_00);
  return { w, player: w.playerId! };
}

/**
 * A company whose founder leads it with `founderPart` of `TOTAL` shares; `holders`,
 * who came the day after, have theirs; the board follows.
 */
function company(w: World, founderPart: number, holders: [Id, number][] = [], over: Partial<Company> = {}) {
  const founder = mkPerson(w).id;
  const c = mkCompany(w, { ceoId: founder, ...over });
  issueShares(w, c.id, founder, Math.round(founderPart * TOTAL));
  w.day += 1;
  for (const [holderId, part] of holders) issueShares(w, c.id, holderId, Math.round(part * TOTAL));
  syncBoard(w, c);
  return { c, founder };
}

/** Somebody with cash who makes the player a bid for those shares, which the player takes at once. */
function sellTo(w: World, c: Company, shares: number) {
  const buyer = mkPerson(w).id;
  give(w, buyer, 1_000_000_00);
  const id = w.nextId++;
  w.player!.bids[id] = { id, companyId: c.id, buyerId: buyer, shares, pricePerShare: 1_00, openedDay: w.day, expiresDay: w.day + 30 };
  return applyCommand(w, { c: 'acceptBid', bidId: id, shares });
}

describe('a seat by stake', () => {
  it('twenty per cent gives the player a seat, and the vote', () => {
    const { w, player } = world();
    const { c } = company(w, 0.3, [[PUBLIC, 0.7]], { stage: 'mature', listed: true, price: 1_00 });
    w.pack.params.listedDailyVolumeCap = 1;
    expect(applyCommand(w, { c: 'tradeListed', companyId: c.id, side: 'buy', shares: 19_000 })).toEqual(OK);
    expect(seatOf(c, player)).toBeNull();
    const m = openMotion(w, c.id, 'course', null, { course: 0 });
    // A shareholder who does not sit has no vote there, and is not waited for.
    expect(applyCommand(w, { c: 'castVote', motionId: m.id, vote: 'yes' })).toEqual(REFUSED);
    castVote(w, m.id, c.board!.seats[0]!.personId, 'no');
    w.day += 1;
    stepMotionsDay(w, () => 'no');
    expect(m.status).toBe('rejected');

    w.tradedToday = {};
    expect(applyCommand(w, { c: 'tradeListed', companyId: c.id, side: 'buy', shares: 2_000 })).toEqual(OK);
    expect(seatOf(c, player)).toMatchObject({ kind: 'stake', holderId: player });
    const next = openMotion(w, c.id, 'ceoPay', null, { payM: 1 });
    expect(w.attention.motionIds).toEqual([next.id]);
    expect(applyCommand(w, { c: 'castVote', motionId: next.id, vote: 'yes' })).toEqual(OK);
    expect(next.votes[player]).toBe('yes');
    expect(w.attention.motionIds).toEqual([]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('forty per cent gives two votes: the player and a delegate who follows them', () => {
    const { w, player } = world();
    const { c, founder } = company(w, 0.5, [[w.playerId!, 0.45], [mkPerson(w).id, 0.05]]);
    const mine = seatsOf(c, player);
    expect(mine.map((seat) => seat.personId === player)).toEqual([true, false]);
    const delegate = mine[1]!.personId;
    const m = openMotion(w, c.id, 'dividend', null, { total: 1 });
    // Until the player has spoken the delegate says nothing, whoever asks.
    expect(aiBoardVote(w, m, delegate)).toBeNull();
    runDays(w, 1, everybody(w));
    expect(m.votes[delegate]).toBeUndefined();
    expect(m.votes[founder]).toBe('yes');
    expect(countVotes(w, m, player)).toEqual({ yes: 2, no: 0, outstanding: 4, playerShares: 2 });
    expect(applyCommand(w, { c: 'castVote', motionId: m.id, vote: 'no' })).toEqual(OK);
    expect(m.votes[delegate]).toBe('no');
    // Two against two, and nobody chairs: it stays open, and the player may think again.
    expect(m.status).toBe('open');
    expect(applyCommand(w, { c: 'castVote', motionId: m.id, vote: 'yes' })).toEqual(OK);
    expect(m.votes[delegate]).toBe('yes');
    expect(m.status).toBe('passed');
    expect(checkInvariants(w)).toEqual([]);
  });

  it('who has most of the shares has most of the heads, and decides alone with one vote', () => {
    const { w, player } = world();
    const { c, founder } = company(w, 0.4, [[w.playerId!, 0.6]]);
    expect(seatsOf(c, player)).toHaveLength(3);
    expect(seatsOf(c, founder)).toHaveLength(2);
    const m = openMotion(w, c.id, 'dividend', null, { total: 1 });
    runDays(w, 1, everybody(w));
    // The founder's two seats are for it; the player's three have not spoken.
    expect(countVotes(w, m, player)).toEqual({ yes: 2, no: 0, outstanding: 5, playerShares: 3 });
    expect(m.status).toBe('open');
    expect(outcomeWithout(w, m, player)).toBeNull();
    expect(decisiveVote(w, m, player)).toBe('both');
    expect(applyCommand(w, { c: 'castVote', motionId: m.id, vote: 'no' })).toEqual(OK);
    expect(m.status).toBe('rejected');
    expect(m.result).toMatchObject({ yes: 2, no: 3, outstanding: 5, playerShares: 3 });
    // And the other way round.
    const other = openMotion(w, c.id, 'ceoPay', null, { payM: 7 });
    for (const seat of seatsOf(c, founder)) castVote(w, other.id, seat.personId, 'no');
    expect(applyCommand(w, { c: 'castVote', motionId: other.id, vote: 'yes' })).toEqual(OK);
    expect(other.status).toBe('passed');
    expect(checkInvariants(w)).toEqual([]);
  });

  it('with one seat of four the others may decide without the player, who is told so', () => {
    const { w, player } = world();
    const { c } = company(w, 0.79, [[w.playerId!, 0.21]]);
    expect(c.board!.seats).toHaveLength(4);
    const m = openMotion(w, c.id, 'dividend', null, { total: 1 });
    runDays(w, 1, everybody(w));
    expect(outcomeWithout(w, m, player)).toBe('passed');
    expect(decisiveVote(w, m, player)).toBeNull();
    // It still waits for them, up to the deadline (R31, R44).
    expect(m.status).toBe('open');
  });

  it('a player who sat by nobody\'s right keeps that one seat when their shares give them one', () => {
    const { w, player } = world();
    const { c } = company(w, 0.5, [[PUBLIC, 0.3], [w.playerId!, 0.15]]);
    expect(seatIndependent(w, c, player)).toBe(true);
    expect(seatNews(w, c).map((n) => n.data)).toMatchObject([{ change: 'gained', seats: 1 }]);
    w.day += 1;
    transferShares(w, c.id, PUBLIC, player, 6_000);
    syncBoard(w, c);
    // The same seat, now theirs by right: no delegate beside them, and nothing new to tell.
    expect(seatsOf(c, player)).toHaveLength(1);
    expect(seatOf(c, player)).toMatchObject({ kind: 'stake', holderId: player });
    expect(seatNews(w, c)).toHaveLength(1);
    expect(checkInvariants(w)).toEqual([]);
  });
});

describe('a seat asked for in a round', () => {
  const VALUE = 4_000_000_00;

  /** A company worth `VALUE` that offers a tenth of itself, at its true price, to whoever comes. */
  function raising(over: Partial<Company> = {}) {
    const { w, player } = world();
    w.pack.params.model.roundPriceNoise = 0;
    w.pack.params.model.roundPriceSentiment = 0;
    w.pack.params.team.effects.financeRoundPrice = 0;
    ignoreReputation(w);
    const founder = mkPerson(w).id;
    const c = mkCompany(w, { ceoId: founder, ...over });
    issueShares(w, c.id, founder, TOTAL);
    give(w, c.id, VALUE - trueValuation(w, c));
    const price = VALUE / TOTAL;
    // New shares that are a tenth of the company once issued.
    const offered = Math.round(TOTAL / 9);
    const round = openRound(w, c.id, offered * price);
    const fund = mkFund(w).id;
    give(w, fund, 10_000_000_00);
    return { w, player, c, founder, round, fund, price, offered };
  }
  const close = (w: World, round: Round) => {
    w.day = round.closesDay;
    stepRoundsDay(w, (company, closed, lead) => followRound(w, company, closed, lead));
  };
  const part = (round: Round, share: number) => Math.round(round.targetAmount * share);

  it('is offered by a private company, not by a listed one', () => {
    const { w, player, round } = raising();
    expect(round.seatOffered).toBe(true);
    const listed = raising({ stage: 'mature', listed: true, price: 40_00 });
    expect(listed.round.seatOffered).toBe(false);
    const amount = part(listed.round, 0.6);
    expect(applyCommand(listed.w, { c: 'subscribeRound', roundId: listed.round.id, amount, wantsSeat: true })).toEqual(OK);
    expect(listed.round.seatRequests).toEqual([]);
    // Only who has put money in may ask.
    askSeat(w, round.id, player, true);
    expect(round.seatRequests).toEqual([]);
  });

  it('is won by leading it', () => {
    const { w, player, c, round, fund, offered } = raising();
    expect(applyCommand(w, { c: 'subscribeRound', roundId: round.id, amount: part(round, 0.6), wantsSeat: true })).toEqual(OK);
    expect(round.seatRequests).toEqual([player]);
    expect(checkInvariants(w)).toEqual([]);
    round.seatRequests.push(fund);
    expect(checkInvariants(w)).toEqual([`round ${round.id}: ${fund} asks for a seat with no money in it`]);
    round.seatRequests.pop();
    expect(commit(w, round.id, fund, part(round, 0.4))).toBe('ok');
    expect(c.board).toBeNull();
    close(w, round);
    expect(round.status).toBe('closed');
    const won = c.shares[player]!;
    expect(won).toBeGreaterThan(0.59 * offered);
    // Six per cent of the company: far from a seat by stake.
    expect(won / c.sharesOutstanding).toBeLessThan(0.07);
    expect(c.board!.investorRights).toEqual([{ holderId: player, roundId: round.id, shares: won, sinceDay: w.day }]);
    expect(seatOf(c, player)).toMatchObject({ kind: 'investor', holderId: player });
    expect(seatNews(w, c).map((n) => n.data)).toMatchObject([{ change: 'gained', seats: 1 }]);
    expect(checkInvariants(w)).toEqual([]);
    expect(totalCash(w)).toBe(0);
  });

  it('is not won without leading, nor if the round fails, nor after cancelling', () => {
    // A fund wins more shares: no right for the player, who still gets the shares paid for.
    const a = raising();
    const before = balance(a.w, a.player);
    expect(applyCommand(a.w, { c: 'subscribeRound', roundId: a.round.id, amount: part(a.round, 0.4), wantsSeat: true })).toEqual(OK);
    commit(a.w, a.round.id, a.fund, part(a.round, 0.6));
    close(a.w, a.round);
    expect(a.c.board!.investorRights).toEqual([]);
    expect(seatOf(a.c, a.player)).toBeNull();
    expect(balance(a.w, a.player)).toBe(before - a.c.shares[a.player]! * a.price);

    // Too little is asked for: the round fails, everything comes back.
    const b = raising();
    const cash = balance(b.w, b.player);
    const little = part(b.round, b.w.pack.params.roundMinFill / 2);
    expect(applyCommand(b.w, { c: 'subscribeRound', roundId: b.round.id, amount: little, wantsSeat: true })).toEqual(OK);
    close(b.w, b.round);
    expect(b.round.status).toBe('failed');
    expect(b.c.board).toBeNull();
    expect(b.c.shares[b.player]).toBeUndefined();
    expect(balance(b.w, b.player)).toBe(cash);

    // The player cancels: the request goes with the money.
    const d = raising();
    expect(applyCommand(d.w, { c: 'subscribeRound', roundId: d.round.id, amount: part(d.round, 0.6), wantsSeat: true })).toEqual(OK);
    expect(applyCommand(d.w, { c: 'cancelSubscription', roundId: d.round.id })).toEqual(OK);
    expect(d.round.seatRequests).toEqual([]);
    // And subscribing again without asking does not bring it back.
    expect(applyCommand(d.w, { c: 'subscribeRound', roundId: d.round.id, amount: part(d.round, 0.6), wantsSeat: true })).toEqual(OK);
    expect(applyCommand(d.w, { c: 'subscribeRound', roundId: d.round.id, amount: part(d.round, 0.7) })).toEqual(OK);
    expect(d.round.seatRequests).toEqual([]);
    close(d.w, d.round);
    expect(d.c.board!.investorRights).toEqual([]);
    for (const { w } of [a, b, d]) expect(checkInvariants(w)).toEqual([]);
  });

  it('needs a quarter of the new shares, and goes to nobody who did not ask', () => {
    // Five equal parts: the player leads by the lowest id among equals, with a fifth only.
    const a = raising();
    const others = Array.from({ length: 4 }, () => mkFund(a.w).id);
    for (const id of others) {
      give(a.w, id, 1_000_000_00);
      commit(a.w, a.round.id, id, part(a.round, 0.2));
    }
    expect(applyCommand(a.w, { c: 'subscribeRound', roundId: a.round.id, amount: part(a.round, 0.2), wantsSeat: true })).toEqual(OK);
    close(a.w, a.round);
    expect(a.c.shares[a.player]).toBeGreaterThan(0);
    expect(a.c.board!.investorRights).toEqual([]);
    // The fund leads and has not asked: the player's request gives them nothing.
    const b = raising();
    commit(b.w, b.round.id, b.fund, part(b.round, 0.7));
    expect(applyCommand(b.w, { c: 'subscribeRound', roundId: b.round.id, amount: part(b.round, 0.3), wantsSeat: true })).toEqual(OK);
    close(b.w, b.round);
    expect(b.c.board!.investorRights).toEqual([]);
  });

  it('is asked for by the funds that commit, where the game is set so, and never by angels', () => {
    const run = (fundsAsk: boolean) => {
      const { w, c, round } = raising();
      expect(w.pack.params.team.board.fundsAskSeat).toBe(true);
      w.pack.params.team.board.fundsAskSeat = fundsAsk;
      // However small the stake the round leaves them with: the least worth a seat has a test of its own below.
      w.pack.params.team.board.fundSeatMinStake = 0;
      // A bargain, so that whoever looks at it commits.
      round.pricePerShare = Math.round(round.pricePerShare / 2);
      const fund = mkFund(w).id;
      give(w, fund, 10_000_000_00);
      mkInvestor(w, fund, { ticketMin: part(round, 0.5), ticketMax: part(round, 0.5) });
      const angels = Array.from({ length: 4 }, () => mkPerson(w).id);
      for (const id of angels) {
        give(w, id, 1_000_000_00);
        mkInvestor(w, id, { ticketMin: part(round, 0.1), ticketMax: part(round, 0.1) });
      }
      while (round.status === 'open') {
        w.day += 1;
        stepRoundsDay(w, (company, closed, lead) => followRound(w, company, closed, lead));
        if (round.status === 'open') expect(checkInvariants(w)).toEqual([]);
      }
      expect(round.status).toBe('closed');
      expect(c.shares[fund]).toBeGreaterThan(0);
      expect(angels.filter((id) => c.shares[id] !== undefined).length).toBeGreaterThan(0);
      return { w, c, round, fund };
    };
    const asked = run(true);
    expect(asked.round.seatRequests).toEqual([asked.fund]);
    expect(asked.c.board!.investorRights).toMatchObject([{ holderId: asked.fund, roundId: asked.round.id }]);
    expect(seatsOf(asked.c, asked.fund)).toMatchObject([{ kind: 'investor', holderId: asked.fund }]);
    expect(checkInvariants(asked.w)).toEqual([]);
    // A fund left with too small a part of the company does not ask.
    const { w: w2, c: c2, round: round2 } = raising();
    w2.pack.params.team.board.fundSeatMinStake = 0.9;
    round2.pricePerShare = Math.round(round2.pricePerShare / 2);
    const small = mkFund(w2).id;
    give(w2, small, 10_000_000_00);
    mkInvestor(w2, small, { ticketMin: part(round2, 0.5), ticketMax: part(round2, 0.5) });
    while (round2.status === 'open') {
      w2.day += 1;
      stepRoundsDay(w2, (company, closed, lead) => followRound(w2, company, closed, lead));
    }
    expect(c2.shares[small]).toBeGreaterThan(0);
    expect(round2.seatRequests).toEqual([]);
    // Where the game is set otherwise, nobody run by the game asks. (No game is set so today: the funds of games begun before boards ask too.)
    const silent = run(false);
    expect(silent.round.seatRequests).toEqual([]);
    expect(silent.c.board!.investorRights).toEqual([]);
  });

  it('is lost by selling more than half of the shares it came with', () => {
    const { w, player, c, round, fund } = raising();
    applyCommand(w, { c: 'subscribeRound', roundId: round.id, amount: part(round, 0.6), wantsSeat: true });
    commit(w, round.id, fund, part(round, 0.4));
    close(w, round);
    const won = c.shares[player]!;
    w.day += 1;
    expect(sellTo(w, c, Math.floor(won / 2))).toEqual(OK);
    expect(seatOf(c, player)).not.toBeNull();
    expect(sellTo(w, c, Math.ceil(won * 0.01) + 1)).toEqual(OK);
    expect(seatOf(c, player)).toBeNull();
    expect(c.board!.investorRights).toEqual([]);
    expect(seatNews(w, c).map((n) => n.data.change)).toEqual(['gained', 'lost']);
    expect(checkInvariants(w)).toEqual([]);
  });
});

describe('losing a seat', () => {
  it('frees the vote that waited', () => {
    const { w, player } = world();
    const { c } = company(w, 0.79, [[w.playerId!, 0.21]]);
    const m = openMotion(w, c.id, 'dividend', null, { total: 1 });
    runDays(w, 1, everybody(w));
    expect(m.status).toBe('open');
    expect(awaitsPlayer(w, m)).toBe(true);
    expect(w.attention.motionIds).toEqual([m.id]);
    // Down to five per cent while the board votes: the seat goes at once.
    expect(sellTo(w, c, 16_000)).toEqual(OK);
    expect(seatOf(c, player)).toBeNull();
    expect(w.attention.motionIds).toEqual([]);
    expect(awaitsPlayer(w, m)).toBe(false);
    expect(checkInvariants(w)).toEqual([]);
    expect(seatNews(w, c).at(-1)!.data).toMatchObject({ change: 'lost', seats: 0 });
    // Not at the deadline: the next day.
    runDays(w, 1, everybody(w));
    expect(m.status).toBe('passed');
  });

  it('tells once a day for each company, and nothing if the day ends as it began', () => {
    const { w, player } = world();
    const { c } = company(w, 0.3, [[PUBLIC, 0.5], [w.playerId!, 0.2]], { stage: 'mature', listed: true, price: 1_00 });
    w.pack.params.listedDailyVolumeCap = 1;
    w.day += 1;
    expect(seatNews(w, c)).toHaveLength(1);
    // Ten times across the fifth and back.
    for (let i = 0; i < 10; i++) {
      expect(applyCommand(w, { c: 'tradeListed', companyId: c.id, side: 'sell', shares: 1 })).toEqual(OK);
      expect(seatOf(c, player)).toBeNull();
      expect(seatNews(w, c).at(-1)).toMatchObject({ day: w.day, data: { change: 'lost', seats: 0 } });
      expect(applyCommand(w, { c: 'tradeListed', companyId: c.id, side: 'buy', shares: 1 })).toEqual(OK);
      expect(seatOf(c, player)).not.toBeNull();
    }
    expect(seatNews(w, c)).toHaveLength(1);
    expect(applyCommand(w, { c: 'tradeListed', companyId: c.id, side: 'sell', shares: 1 })).toEqual(OK);
    expect(seatNews(w, c).map((n) => [n.day, n.data.change])).toEqual([[w.day - 1, 'gained'], [w.day, 'lost']]);
    expect(checkInvariants(w)).toEqual([]);
  });
});

describe('the board before and after', () => {
  /** A young company: its founder has 45%, a fund 15% and a seat won in a round, the rest is spread. */
  function seedCompany() {
    const { w, player } = world();
    const fund = mkFund(w).id;
    const small = Array.from({ length: 4 }, () => mkPerson(w).id);
    const { c, founder } = company(w, 0.45, [[fund, 0.15], ...small.map((id): [Id, number] => [id, 0.1])], { stage: 'seed' });
    grantInvestorRight(w, c, fund, 0, 15_000);
    syncBoard(w, c);
    return { w, player, c, founder, fund };
  }

  it('shows what a round the player would buy alone does to it', () => {
    const { w, player, c, founder } = seedCompany();
    const issued = Math.round(TOTAL / 3);
    const seen = previewBoard(w, c, { holderId: player, sharesDelta: issued, issued, investorSeat: true });
    expect(seen.before!.blocs).toMatchObject({ size: 3, founders: 2, investors: 1, majority: 'founders' });
    expect(seen.before!.mine).toBe(0);
    expect(seen.before!.seats.map((seat) => [seat.kind, seat.bloc, seat.mine])).toEqual([
      ['stake', 'founders', false], ['stake', 'founders', false], ['investor', 'investors', false],
    ]);
    expect(seen.before!.seats[0]!.name).toBe(`${w.persons[founder]!.firstName} ${w.persons[founder]!.lastName}`);
    // The founder is left with 33.75% (one seat), the fund with 11.25% (its right), the player has 25%.
    expect(seen.after!.blocs).toMatchObject({ size: 3, founders: 1, investors: 2, majority: 'investors' });
    expect(seen.after!.mine).toBe(1);
    const mine = seen.after!.seats.filter((seat) => seat.mine);
    expect(mine).toEqual([{ name: 'Anna Bruni', kind: 'stake', bloc: 'investors', mine: true }]);
    expect(seen.changed).toBe(true);
    expect(seen.afterVote).toBe(false);
  });

  it('shows no change where there is none, and a seat that is only the round\'s', () => {
    const { w, player, c } = seedCompany();
    const same = previewBoard(w, c, { holderId: player, sharesDelta: 0, issued: 0, investorSeat: false });
    expect(same.changed).toBe(false);
    expect(same.after).toEqual(same.before);
    // A tenth of the company after the round, and the seat asked for: a fourth seat, an investor's.
    const issued = Math.round(TOTAL / 9);
    const seen = previewBoard(w, c, { holderId: player, sharesDelta: issued, issued, investorSeat: true });
    expect(seen.after!.blocs).toMatchObject({ size: 4, founders: 2, investors: 2, majority: 'none' });
    expect(seen.after!.seats.filter((seat) => seat.mine)).toMatchObject([{ kind: 'investor', bloc: 'investors' }]);
    const without = previewBoard(w, c, { holderId: player, sharesDelta: issued, issued, investorSeat: false });
    expect(without.after!.mine).toBe(0);
    expect(without.changed).toBe(false);
  });

  it('names a delegate to come, shows the seats left vacant, and a board that is born with the round', () => {
    const { w, player } = world();
    // Founders alone: no board until somebody else comes in.
    const lone = company(w, 1);
    expect(lone.c.board).toBeNull();
    const issued = TOTAL;
    const seen = previewBoard(w, lone.c, { holderId: player, sharesDelta: issued, issued, investorSeat: false });
    expect(seen.before).toBeNull();
    // Half each: two seats each, the player's second for a delegate nobody has named yet.
    expect(seen.after!.blocs).toMatchObject({ size: 4, founders: 2, investors: 2, vacant: 0 });
    expect(seen.after!.seats.filter((seat) => seat.mine).map((seat) => seat.name)).toEqual(['Anna Bruni', null]);
    expect(seen.changed).toBe(true);
    const none = previewBoard(w, lone.c, { holderId: lone.founder, sharesDelta: 0, issued: 0, investorSeat: false });
    expect(none).toMatchObject({ before: null, after: null, changed: false });
    // A fifth of a company whose board has room: the seat of an independent stays vacant until the shareholders name one.
    const { c } = company(w, 0.3, [[PUBLIC, 0.7]], { stage: 'growth' });
    const sold = previewBoard(w, c, { holderId: PUBLIC, sharesDelta: 0, issued: 0, investorSeat: false });
    expect(sold.before!.seats.map((seat) => seat.kind)).toEqual(['stake', 'vacant', 'vacant', 'vacant', 'vacant']);
    expect(sold.before!.blocs.vacant).toBe(4);
  });

  it('says when the new seat must wait for a vote of the board to close', () => {
    const { w, player, c } = seedCompany();
    openMotion(w, c.id, 'dividend', null, { total: 1 });
    const issued = Math.round(TOTAL / 3);
    expect(previewBoard(w, c, { holderId: player, sharesDelta: issued, issued, investorSeat: true }).afterVote).toBe(true);
  });

  it('changes nothing', () => {
    const { w, player, c } = seedCompany();
    const before = JSON.stringify(w);
    const issued = Math.round(TOTAL / 3);
    previewBoard(w, c, { holderId: player, sharesDelta: issued, issued, investorSeat: true });
    previewBoard(w, c, { holderId: player, sharesDelta: -5, issued: 0, investorSeat: false });
    expect(JSON.stringify(w)).toBe(before);
  });
});

describe('who knows of a bid', () => {
  const KNOWN = { ok: false, error: 'purchaseKnown' };
  /** The player sits on the board of a company that is deciding to buy another, of which they hold a tenth. */
  function insider(playerPart = 0.21) {
    const { w, player } = world();
    w.day = dayFromIso('2027-02-10');
    const acquirer = company(w, 1 - playerPart, [[w.playerId!, playerPart]], { stage: 'mature' }).c;
    const seller = mkPerson(w).id;
    const target = company(w, 0.6, [[seller, 0.3], [w.playerId!, 0.1]]).c;
    give(w, acquirer.id, 100_000_000_00);
    return { w, player, acquirer, target, seller };
  }
  const listing = (target: Company): { c: 'listForSale'; companyId: Id; shares: number; pricePerShare: Cents } =>
    ({ c: 'listForSale', companyId: target.id, shares: 100, pricePerShare: 1_00 });

  it('cannot trade the target while their board decides', () => {
    const { w, acquirer, target, seller } = insider();
    expect(applyCommand(w, listing(target))).toEqual(OK);
    expect(knowsOfBidFor(w, target.id)).toBe(false);
    const m = askAcquirerBoard(w, acquirer.id, target.id, 300)!;
    expect(m).toMatchObject({ kind: 'acquire', body: 'board', payload: { targetId: target.id } });
    expect(knowsOfBidFor(w, target.id)).toBe(true);
    // What they had pending there is called off, and they are told.
    expect(w.player!.listings).toEqual({});
    expect(w.news.at(-1)).toMatchObject({ kind: 'pendingCancelled', companyId: target.id, data: { what: 'listing', reason: 'company' } });
    expect(applyCommand(w, { c: 'offerBuyPrivate', companyId: target.id, sellerId: seller, shares: 10, pricePerShare: 1_00 })).toEqual(KNOWN);
    expect(applyCommand(w, listing(target))).toEqual(KNOWN);
    const round = openRound(w, target.id, 1_000_000_00);
    expect(applyCommand(w, { c: 'subscribeRound', roundId: round.id, amount: round.minTicket })).toEqual(KNOWN);
    expect(sellTo(w, target, 10)).toEqual(KNOWN);
    // Their own company is another matter.
    expect(applyCommand(w, listing(acquirer))).toEqual(OK);
    // Once the board has said no, they are free again.
    for (const seat of acquirer.board!.seats) m.votes[seat.personId] = 'no';
    runDays(w, 1);
    expect(m.status).toBe('rejected');
    expect(knowsOfBidFor(w, target.id)).toBe(false);
    expect(applyCommand(w, listing(target))).toEqual(OK);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('still knows after selling the shares that gave the seat, until the board has decided', () => {
    const { w, player, acquirer, target } = insider(0.2);
    const m = askAcquirerBoard(w, acquirer.id, target.id, 300)!;
    expect(m.playerKnows).toBe(true);
    // One share less than a fifth: the seat goes at once, what they have heard does not.
    expect(sellTo(w, acquirer, 1)).toEqual(OK);
    expect(seatOf(acquirer, player)).toBeNull();
    expect(knowsOfBidFor(w, target.id)).toBe(true);
    expect(applyCommand(w, listing(target))).toEqual(KNOWN);
    // Not even with no share of the buyer left.
    expect(sellTo(w, acquirer, acquirer.shares[player]!)).toEqual(OK);
    expect(applyCommand(w, listing(target))).toEqual(KNOWN);
    // Put off by a quarter, the item is still on the table.
    m.votingFromDay += 90;
    m.deadlineDay += 90;
    runDays(w, 30);
    expect(m.status).toBe('open');
    expect(applyCommand(w, listing(target))).toEqual(KNOWN);
    for (const seat of acquirer.board!.seats) m.votes[seat.personId] = 'no';
    runDays(w, 75);
    expect(m.status).toBe('rejected');
    expect(applyCommand(w, listing(target))).toEqual(OK);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('comes to know by taking a seat while the item is on the table', () => {
    const { w, player, acquirer, target } = insider(0.1);
    const m = askAcquirerBoard(w, acquirer.id, target.id, 300)!;
    expect(m.playerKnows).toBeUndefined();
    m.votingFromDay += 90;
    m.deadlineDay += 90;
    // The board is not voting yet: a fifth gives the seat at once.
    transferShares(w, acquirer.id, acquirer.ceoId, player, 10_000);
    syncBoard(w, acquirer);
    expect(seatOf(acquirer, player)).not.toBeNull();
    expect(m.playerKnows).toBe(true);
    expect(sellTo(w, acquirer, 5_000)).toEqual(OK);
    expect(seatOf(acquirer, player)).toBeNull();
    expect(applyCommand(w, listing(target))).toEqual(KNOWN);
  });

  it('loses what they had pending on the target the moment they take a seat while the item is on the table', () => {
    const { w, player, acquirer, target, seller } = insider(0.1);
    const m = askAcquirerBoard(w, acquirer.id, target.id, 300)!;
    m.votingFromDay += 90;
    m.deadlineDay += 90;
    // Made blind, before the seat: allowed.
    const offer = { c: 'offerBuyPrivate', companyId: target.id, sellerId: seller, shares: 10, pricePerShare: 1_000_00 } as const;
    expect(applyCommand(w, offer)).toEqual(OK);
    expect(applyCommand(w, listing(target))).toEqual(OK);
    const cash = balance(w, player);
    const held = target.shares[player]!;
    transferShares(w, acquirer.id, acquirer.ceoId, player, 10_000);
    syncBoard(w, acquirer);
    expect(m.playerKnows).toBe(true);
    // The offer and the lot are called off, the money set aside is back, and they are told.
    expect(w.player!.offers).toEqual({});
    expect(w.player!.listings).toEqual({});
    expect(balance(w, player)).toBe(cash + 10 * 1_000_00);
    const told = w.news.filter((n) => n.kind === 'pendingCancelled' && n.companyId === target.id).map((n) => n.data.what);
    expect(told.sort()).toEqual(['listing', 'offer']);
    // However generous the offer was, it is never answered.
    runDays(w, 15);
    expect(target.shares[player]).toBe(held);
    expect(checkInvariants(w)).toEqual([]);
  });

  it.each([
    ['too low to be taken', 1],
    ['generous', 1_000_00],
  ])('an offer on the target, %s, is not answered once another offer due the same day has given them the seat', (_, pricePerShare) => {
    const { w, player, acquirer, target, seller } = insider(0.1);
    const m = askAcquirerBoard(w, acquirer.id, target.id, 300)!;
    m.votingFromDay += 90;
    m.deadlineDay += 90;
    // First the offer that brings the seat, then the one on the target: both are answered on the same day.
    give(w, player, 100_000_000_00);
    const seat = { c: 'offerBuyPrivate', companyId: acquirer.id, sellerId: acquirer.ceoId, shares: 11_000, pricePerShare: 5_000_00 } as const;
    expect(applyCommand(w, seat)).toEqual(OK);
    expect(applyCommand(w, { c: 'offerBuyPrivate', companyId: target.id, sellerId: seller, shares: 100, pricePerShare })).toEqual(OK);
    const offers = Object.values(w.player!.offers);
    expect(offers.map((offer) => offer.companyId)).toEqual([acquirer.id, target.id]);
    for (const offer of offers) offer.decidesDay = w.day + 2;
    const held = target.shares[player]!;
    const before = balance(w, player) + 100 * pricePerShare;
    // The whole day, as the game lives it: answers to offers included.
    advanceDays(w, offers[0]!.decidesDay - w.day);
    expect(seatOf(acquirer, player)).not.toBeNull();
    expect(m.playerKnows).toBe(true);
    expect(w.player!.offers).toEqual({});
    // Called off once, with the money back once, and never bought.
    expect(target.shares[player]).toBe(held);
    expect(balance(w, player)).toBe(before);
    const told = w.news.filter((n) => n.kind === 'pendingCancelled' && n.companyId === target.id && n.data.what === 'offer');
    expect(told).toHaveLength(1);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('is not who has sent somebody else to their seat: nothing they are refused, or lose, tells them of it', () => {
    const { w, player, acquirer, target, seller } = insider();
    expect(applyCommand(w, { c: 'leaveSeat', companyId: acquirer.id, what: 'seat' })).toEqual(OK);
    expect(acquirer.board!.seats.some((seat) => seat.holderId === player)).toBe(true);
    expect(applyCommand(w, listing(target))).toEqual(OK);
    const m = askAcquirerBoard(w, acquirer.id, target.id, 300)!;
    expect(m.playerKnows).toBeUndefined();
    expect(Object.keys(w.player!.listings)).toHaveLength(1);
    expect(applyCommand(w, { c: 'offerBuyPrivate', companyId: target.id, sellerId: seller, shares: 10, pricePerShare: 1_00 })).toEqual(OK);
  });

  it('is not who merely holds shares of the buyer', () => {
    const { w, acquirer, target } = insider(0.1);
    expect(applyCommand(w, listing(target))).toEqual(OK);
    askAcquirerBoard(w, acquirer.id, target.id, 300);
    expect(knowsOfBidFor(w, target.id)).toBe(false);
    expect(Object.keys(w.player!.listings)).toHaveLength(1);
  });
});

describe('proposals of the player', () => {
  it('names the independent to remove', () => {
    const { w, player } = world();
    w.day = dayFromIso('2027-02-10');
    const { c } = company(w, 0.3, [[PUBLIC, 0.55], [w.playerId!, 0.15]], { stage: 'growth' });
    const independent = mkPerson(w).id;
    expect(seatIndependent(w, c, independent)).toBe(true);
    expect(applyCommand(w, { c: 'proposeMotion', companyId: c.id, kind: 'revokeIndependent' })).toEqual(REFUSED);
    expect(applyCommand(w, { c: 'proposeMotion', companyId: c.id, kind: 'revokeIndependent', personId: independent })).toEqual(OK);
    expect(Object.values(w.motions)).toMatchObject([{ kind: 'revokeIndependent', proposerId: player, payload: { personId: independent } }]);
  });

  /** The player has six tenths, and so four seats of seven, on the board of a mature company that steers for profit. */
  function controlled() {
    const { w, player } = world();
    w.day = dayFromIso('2027-02-10');
    const { c, founder } = company(w, 0.4, [[w.playerId!, 0.6]], { stage: 'mature', course: 'profit' });
    c.courseSinceDay = w.day - 400;
    // Cash for years: it asks nobody for money meanwhile.
    give(w, c.id, 100_000_000_00);
    return { w, player, c, founder };
  }
  const growth = COURSES.indexOf('growth');

  it('asks the board for another course, and carries it with the heads their shares give', () => {
    const { w, player, c } = controlled();
    expect(applyCommand(w, { c: 'proposeCourse', companyId: c.id, course: 'growth' })).toEqual(OK);
    const m = Object.values(w.motions)[0]!;
    expect(m).toMatchObject({
      kind: 'course', body: 'board', proposerId: player, payload: { course: growth }, votingFromDay: dayFromIso('2027-04-01'),
    });
    // One request at a time.
    expect(applyCommand(w, { c: 'proposeCourse', companyId: c.id, course: 'balance' })).toEqual({ ok: false, error: 'alreadyOpen' });
    expect(applyCommand(w, { c: 'castVote', motionId: m.id, vote: 'yes' })).toEqual(REFUSED);
    advanceDays(w, m.votingFromDay - w.day);
    expect(w.attention.motionIds).toContain(m.id);
    expect(applyCommand(w, { c: 'castVote', motionId: m.id, vote: 'yes' })).toEqual(OK);
    expect(m.status).toBe('passed');
    advanceDays(w, 1);
    expect(c.course).toBe('growth');
    expect(c.courseSinceDay).toBe(w.day);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('the Chair may not put off what the player asks for with most of the heads, and may with fewer', () => {
    const ask = (part: number) => {
      const { w, player } = world();
      w.day = dayFromIso('2027-02-10');
      const { c } = company(w, 1 - part, [[player, part]], { stage: 'growth', course: 'profit' });
      c.courseSinceDay = w.day - 400;
      give(w, c.id, 100_000_000_00);
      // A Chair of the founder's, who wants another course than the one asked for.
      expect(setChair(w, c, seatsOf(c, c.ceoId).find((seat) => seat.personId !== c.ceoId)!.personId)).toBe(true);
      expect(applyCommand(w, { c: 'proposeCourse', companyId: c.id, course: 'growth' })).toEqual(OK);
      const m = Object.values(w.motions)[0]!;
      const seen = decisionsView(w, player).board[0]!;
      w.day = dayFromIso('2027-04-01');
      expect(aiBoardVote(w, m, c.board!.chairId!)).toBe('no');
      stepBoardsQuarter(w);
      return { seen: seen.askedByMost, deferred: m.deferredOnce };
    };
    expect(ask(0.51)).toEqual({ seen: true, deferred: false });
    expect(ask(0.45)).toEqual({ seen: false, deferred: true });
  });

  it('may not change course again before two quarters, like any board', () => {
    const { w, c } = controlled();
    applyCommand(w, { c: 'proposeCourse', companyId: c.id, course: 'growth' });
    const m = Object.values(w.motions)[0]!;
    advanceDays(w, m.votingFromDay - w.day);
    applyCommand(w, { c: 'castVote', motionId: m.id, vote: 'yes' });
    advanceDays(w, 1);
    expect(c.course).toBe('growth');
    // Back to profit: not at the meeting of July, which is one quarter on; at that of October.
    expect(applyCommand(w, { c: 'proposeCourse', companyId: c.id, course: 'profit' })).toEqual(REFUSED);
    w.day = dayFromIso('2027-07-02');
    expect(applyCommand(w, { c: 'proposeCourse', companyId: c.id, course: 'profit' })).toEqual(OK);
    const back = Object.values(w.motions).find((other) => other.status === 'open' && other.proposerId !== null)!;
    expect(back.votingFromDay).toBe(dayFromIso('2027-10-01'));
  });

  it('not the course it has, nor one there is not, nor below a tenth, nor where no board decides it', () => {
    const { w, c } = controlled();
    expect(applyCommand(w, { c: 'proposeCourse', companyId: c.id, course: 'profit' })).toEqual(REFUSED);
    expect(applyCommand(w, { c: 'proposeCourse', companyId: c.id, course: 'speed' as 'growth' })).toEqual(REFUSED);
    expect(applyCommand(w, { c: 'proposeCourse', companyId: 999, course: 'growth' })).toEqual({ ok: false, error: 'notFound' });
    const small = company(w, 0.95, [[w.playerId!, 0.05]]).c;
    expect(applyCommand(w, { c: 'proposeCourse', companyId: small.id, course: 'growth' })).toEqual(REFUSED);
    // Founders alone with the player among them: the CEO sets the course, nobody votes on it.
    const founders = mkCompany(w, { ceoId: mkPerson(w).id });
    issueShares(w, founders.id, founders.ceoId, 50_000);
    issueShares(w, founders.id, w.playerId!, 50_000);
    expect(founders.board).toBeNull();
    expect(applyCommand(w, { c: 'proposeCourse', companyId: founders.id, course: 'growth' })).toEqual(REFUSED);
    expect(w.motionIds).toEqual([]);
  });
});

describe('what a shareholder without a seat asks a board', () => {
  /** The player has 15% of a company whose board they do not sit on: enough to ask, not to be in the room. */
  function outside() {
    const { w, player } = world();
    w.day = dayFromIso('2027-02-10');
    const fund = mkFund(w).id;
    const { c, founder } = company(w, 0.6, [[player, 0.15], [fund, 0.25]], { stage: 'mature', course: 'profit' });
    c.courseSinceDay = w.day - 400;
    expect(seatOf(c, player)).toBeNull();
    expect(c.board!.seats.length).toBeGreaterThan(0);
    return { w, player, c, founder };
  }
  const ALREADY = { ok: false, error: 'alreadyOpen' };
  const askCourse = (w: World, c: Company, course: 'growth' | 'balance' | 'profit') =>
    applyCommand(w, { c: 'proposeCourse', companyId: c.id, course });
  const askCeo = (w: World, c: Company) => applyCommand(w, { c: 'proposeMotion', companyId: c.id, kind: 'replaceCeo' });
  /** A course item of the board itself, rejected `daysAgo` days ago. */
  function rejected(w: World, c: Company, course: 'growth' | 'balance' | 'profit', daysAgo: number) {
    const m = openMotion(w, c.id, 'course', null, { course: COURSES.indexOf(course) });
    m.status = 'rejected';
    m.reported = true;
    m.result = { day: w.day - daysAgo, yes: 0, no: 3, outstanding: 4, playerShares: 0 };
    c.pendingMotionIds = c.pendingMotionIds.filter((id) => id !== m.id);
    return m;
  }

  it('is noted, and is not asked twice', () => {
    const { w, c } = outside();
    expect(askCeo(w, c)).toEqual(OK);
    const [m] = Object.values(w.motions);
    expect(m).toMatchObject({ kind: 'replaceCeo', body: 'board', asked: { day: w.day } });
    expect(askCeo(w, c)).toEqual(ALREADY);
    expect(proposalBlock(w, c.id, w.playerId!, 'replaceCeo')).toBe('alreadyAsked');
    expect(Object.keys(w.motions)).toHaveLength(1);
    expect(askCourse(w, c, 'growth')).toEqual(OK);
    expect(askCourse(w, c, 'growth')).toEqual(ALREADY);
    expect(askCourse(w, c, 'balance')).toEqual(ALREADY);
    expect(courseBlock(w, c.id, w.playerId!, 'balance')).toBe('alreadyAsked');
    expect(checkInvariants(w)).toEqual([]);
    // It survives a save.
    expect(deserialize(serialize(w)).motions[m!.id]!.asked).toEqual({ day: w.day });
  });

  it('is answered the same whether or not the board already has the matter on its table', () => {
    for (const hidden of [false, true]) {
      const { w, player, c } = outside();
      if (hidden) {
        openMotion(w, c.id, 'replaceCeo', null);
        openMotion(w, c.id, 'course', null, { course: COURSES.indexOf('balance') });
      }
      const motions = Object.keys(w.motions).length;
      expect(proposalBlock(w, c.id, player, 'replaceCeo'), `hidden ${hidden}`).toBeNull();
      expect(courseBlock(w, c.id, player, 'growth'), `hidden ${hidden}`).toBeNull();
      expect(askCeo(w, c), `hidden ${hidden}`).toEqual(OK);
      expect(askCourse(w, c, 'growth'), `hidden ${hidden}`).toEqual(OK);
      expect(askCeo(w, c), `hidden ${hidden}`).toEqual(ALREADY);
      expect(askCourse(w, c, 'growth'), `hidden ${hidden}`).toEqual(ALREADY);
      // Their request joined the item that was there: nothing new, and what they asked for is remembered.
      expect(Object.keys(w.motions).length).toBe(hidden ? motions : motions + 2);
      const course = Object.values(w.motions).find((m) => m.kind === 'course')!;
      expect(course.asked).toEqual({ day: w.day, course: COURSES.indexOf('growth') });
      expect(course.payload.course).toBe(COURSES.indexOf(hidden ? 'balance' : 'growth'));
    }
  });

  it('is refused for a course just rejected or a course just taken, whether or not the board has an item they cannot see', () => {
    for (const hidden of [false, true]) {
      const lately = outside();
      rejected(lately.w, lately.c, 'growth', 10);
      if (hidden) openMotion(lately.w, lately.c.id, 'course', null, { course: COURSES.indexOf('balance') });
      expect(askCourse(lately.w, lately.c, 'growth'), `hidden ${hidden}`).toEqual(REFUSED);
      expect(courseBlock(lately.w, lately.c.id, lately.player, 'growth')).toBe('cooldown');

      const fresh = outside();
      fresh.c.courseSinceDay = fresh.w.day - 5;
      if (hidden) openMotion(fresh.w, fresh.c.id, 'course', null, { course: COURSES.indexOf('balance') });
      expect(askCourse(fresh.w, fresh.c, 'growth'), `hidden ${hidden}`).toEqual(REFUSED);
    }
  });

  it('a course the board rejected stands in the way of that course only', () => {
    const { w, player, c } = outside();
    rejected(w, c, 'growth', 10);
    expect(courseBlock(w, c.id, player, 'growth')).toBe('cooldown');
    expect(courseBlock(w, c.id, player, 'balance')).toBeNull();
    expect(courseBlock(w, c.id, player, 'profit')).toBe('current');
    expect(askCourse(w, c, 'balance')).toEqual(OK);
    // Ninety days on, the rejected one may be asked for again.
    const later = outside();
    rejected(later.w, later.c, 'growth', 90);
    expect(askCourse(later.w, later.c, 'growth')).toEqual(OK);
  });
});

describe('a world without a player', () => {
  const fingerprint = (w: World) => createHash('sha256').update(JSON.stringify(w, withoutLastPosts)).digest('hex');

  // Taken on 25 December 2026 with the calibration of the whole of delivery 2B (docs/calibrazione-strato-2b.md): new people have
  // five abilities, boards are paid, setbacks and whoever may overtake a company are answered in every world, player or not.
  it('is the one it was when it was last changed on purpose', () => {
    const a = createWorld(withoutGroups(withoutTraits(loadDataPack(rawFittizioIt))), { seed: 9, scale: 0.1 });
    advanceDays(a, 400);
    // Pinned, where it used to be compared with a second run of the same code: taken at the end of delivery 2A and again
    // with version 7, with the fingerprints of sameWorld.test.ts and for the same reasons. The pack is left out: a parameter added later is no change of this world.
    expect(fingerprint({ ...a, pack: null, version: 8, bonds: undefined, dynasty: undefined, holdingIds: undefined, nextHoldingId: undefined, holdingCash: undefined, wills: undefined, gifts: undefined, taxDue: undefined, pacts: undefined, passing: undefined, houses: undefined, houseTies: undefined, houseNews: undefined, nextHouseKinId: undefined } as unknown as World)).toBe('6b891ed7524272722c7417d8078a3b28cc4a8f7362fe59d63ae3046a616446d9');
  }, 30_000);

  it('has nothing in it that is only the player\'s', () => {
    const a = createWorld(loadDataPack(rawFittizioIt), { seed: 9, scale: 0.1 });
    advanceDays(a, 400);
    // What is the player's alone has left no trace: nobody was told of a seat. The funds do ask for theirs (R73).
    expect(Object.values(a.rounds).length).toBeGreaterThan(0);
    expect(Object.values(a.companies).flatMap((c) => c.board?.investorRights ?? []).length).toBeGreaterThan(0);
    expect(a.news.filter((n) => n.kind === 'seatChanged')).toEqual([]);
    expect(checkInvariants(a)).toEqual([]);
  }, 60_000);
});
