/**
 * Who decides what: the matters of the board and those of the shareholders, the
 * quarterly meetings, how directors run by the game vote, and what the shareholders
 * run by the game ask for.
 */
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { grantInvestorRight, seatOf, syncBoard } from '../../src/engine/board';
import { addMonths, dayFromIso, isoFromDay, isQuarterStart, nextQuarterStart } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { loadDataPack } from '../../src/engine/datapack';
import { fameOf } from '../../src/engine/fame';
import { stepCompanyMonth } from '../../src/engine/financials';
import { aiVote, bodyOf, castVote, holderFavours, isAskedByMost, openMotion } from '../../src/engine/governance';
import { checkInvariants } from '../../src/engine/invariants';
import { stars } from '../../src/engine/knowledge';
import { balance, totalCash, transfer } from '../../src/engine/ledger';
import { endCompany, maybeProposeDividend } from '../../src/engine/lifecycle';
import { aiBoardVote, stepBoardsQuarter, voteOfAnyone } from '../../src/engine/meetings';
import { openAcquisitionVote, stepAcquisitionsMonth } from '../../src/engine/mna';
import { salaryFor } from '../../src/engine/pay';
import { PROPOSABLE_KINDS, proposalBlock, proposeMotion } from '../../src/engine/proposals';
import { addRole, attentionOf, canTake } from '../../src/engine/roles';
import { hasOpenRound, maybeProposeRound, openRound } from '../../src/engine/rounds';
import { appointCeo, leaveAllPosts, mayChangeCourse, setCourse, stepCoursesQuarter } from '../../src/engine/team';
import { advanceDay, advanceDays } from '../../src/engine/tick';
import { PUBLIC, WORLD } from '../../src/engine/types';
import type { Cents, Company, Id, MonthPoint, Motion, MotionKind, World } from '../../src/engine/types';
import { trueValuation, trueValuePerShare } from '../../src/engine/valuation';
import { decisionsView, newsView } from '../../src/engine/views';
import { createWorld } from '../../src/engine/worldgen';
import { ignoreReputation, mkBoard, mkCompany, mkFund, mkPerson, mkWorld, withPlayer } from './helpers';

const TOTAL = 100_000;

const give = (w: World, id: Id, cash: Cents) => transfer(w, WORLD, id, cash, 'seed');
/** That many months, each with that profit and those sales. */
const months = (profit: Cents, n = 12, revenue: Cents = 0): MonthPoint[] =>
  Array.from({ length: n }, () => ({ day: 0, revenue, profit, cash: 0, valuation: 0 }));
const motionsOf = (w: World, c: Company, kind: MotionKind): Motion[] =>
  Object.values(w.motions).filter((m) => m.companyId === c.id && m.kind === kind);
const only = (w: World, c: Company, kind: MotionKind): Motion => {
  const found = motionsOf(w, c, kind);
  expect(found, kind).toHaveLength(1);
  return found[0]!;
};
const at = (w: World, iso: string) => (w.day = dayFromIso(iso));
/** A day that no year, quarter or month begins on, long after the companies made before it were founded. */
const LATER = '2027-02-10';

/**
 * A company founded some years ago: its founder leads it with `founderPart` of the
 * shares, the public has the rest but for what `holders` are given afterwards (not
 * founders, then). With `directors`, a board of that many new people who sit by nobody's right.
 */
function company(
  w: World,
  o: { founderPart?: number; holders?: [Id, number][]; directors?: number; chair?: number; over?: Partial<Company>; ceoSkill?: number } = {},
) {
  const foundedDay = addMonths(w.day, -60);
  const founder = mkPerson(w, { skill: o.ceoSkill ?? 0.5 }).id;
  const c = mkCompany(w, { ceoId: founder, stage: 'growth', foundedDay, ...o.over });
  const part = (share: number) => Math.round(share * TOTAL);
  const founderShares = part(o.founderPart ?? 0.5);
  w.heldSince[`${founder}:${c.id}`] = foundedDay;
  issueShares(w, c.id, founder, founderShares);
  let left = TOTAL - founderShares;
  for (const [holderId, share] of o.holders ?? []) {
    issueShares(w, c.id, holderId, part(share));
    left -= part(share);
  }
  if (left > 0) issueShares(w, c.id, PUBLIC, left);
  const directors = Array.from({ length: o.directors ?? 0 }, () => mkPerson(w).id);
  if (directors.length > 0) mkBoard(w, c, directors, o.chair === undefined ? undefined : directors[o.chair]);
  return { c, founder, directors };
}

/** Gives the person chairs of boards elsewhere, one after another, while `more` says so. */
function busyElsewhere(w: World, personId: Id, more: () => boolean): void {
  while (more()) mkBoard(w, company(w).c, [personId], personId);
}

/** Profitable, mature, with cash well beyond the reserve of a dividend. */
const MATURE: Partial<Company> = { stage: 'mature', costsM: 100_000_00, history: months(50_000_00) };

describe('the matters of the board', () => {
  it('a dividend is decided by the board, and paid as before', () => {
    const w = withPlayer('large');
    const player = w.playerId!;
    at(w, LATER);
    const holder = mkPerson(w).id;
    const { c, founder } = company(w, { directors: 5, over: MATURE, holders: [[holder, 0.2], [player, 0.1]] });
    give(w, c.id, 10_000_000_00);
    const m = maybeProposeDividend(w, c)!;
    expect(m).toMatchObject({ kind: 'dividend', body: 'board', proposerId: null, votingFromDay: w.day });
    const before = [founder, holder].map((id) => balance(w, id));
    advanceDays(w, 2);
    expect(m.status).toBe('passed');
    const perShare = Math.floor(m.payload.total! / TOTAL);
    expect(perShare).toBeGreaterThan(0);
    expect(balance(w, founder) - before[0]!).toBe(c.shares[founder]! * perShare);
    expect(balance(w, holder) - before[1]!).toBe(c.shares[holder]! * perShare);
    expect(totalCash(w)).toBe(0);
    // R28: once a dividend has been approved, a shareholder may not ask for another within the year.
    expect(proposalBlock(w, c.id, player, 'dividend')).toBe('cooldown');
  });

  it('a capital increase is opened by the board', () => {
    const w = mkWorld(1);
    at(w, LATER);
    const { c } = company(w, { directors: 3, over: { stage: 'early', history: months(-10_000_00, 3) } });
    give(w, c.id, 20_000_00);
    const m = maybeProposeRound(w, c)!;
    expect(m).toMatchObject({ kind: 'capitalIncrease', body: 'board' });
    advanceDay(w);
    expect(m.status).toBe('passed');
    expect(hasOpenRound(w, c.id)).toBe(true);
  });

  it('a board whose investors are the majority replaces a founder', () => {
    const w = mkWorld(3);
    at(w, LATER);
    const funds = [mkFund(w).id, mkFund(w).id, mkFund(w).id];
    const { c, founder } = company(w, {
      founderPart: 0.5, holders: [...funds.map((id): [number, number] => [id, 0.15]), [mkPerson(w).id, 0.05]], over: { stage: 'seed', distressMonths: 1 }, ceoSkill: 0,
    });
    for (const id of funds) grantInvestorRight(w, c, id, 0, c.shares[id]!);
    syncBoard(w, c, { direct: true });
    expect(c.board!.seats.map((seat) => seat.holderId)).toEqual([founder, founder, ...funds]);
    for (const id of funds) expect(stars(w, id, c, 'ceo').high).toBeLessThanOrEqual(2.5);
    const [fame, shares] = [fameOf(w, founder), c.shares[founder]];

    const m = openMotion(w, c.id, 'replaceCeo', null);
    advanceDay(w);
    expect(m.status).toBe('passed');
    // Three heads against two: the founder and whoever sits in their right say no.
    expect(Object.values(m.votes).sort()).toEqual(['no', 'no', 'yes', 'yes', 'yes']);
    expect(c.ceoId).not.toBe(founder);
    expect(c.shares[founder]).toBe(shares);
    expect(fameOf(w, founder)).toBeCloseTo(fame + w.pack.params.fame.events.dismissedCeo);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('and never one who has more than half of the shares, whatever they think of them', () => {
    const w = mkWorld(3);
    at(w, LATER);
    const funds = [mkFund(w).id, mkFund(w).id, mkFund(w).id];
    const { c, founder } = company(w, {
      founderPart: 0.55, holders: funds.map((id) => [id, 0.15]), over: { stage: 'seed', distressMonths: 1 }, ceoSkill: 0,
    });
    for (const id of funds) grantInvestorRight(w, c, id, 0, c.shares[id]!);
    syncBoard(w, c, { direct: true });
    expect(c.board!.seats.map((seat) => seat.holderId)).toEqual([founder, founder, founder, founder, ...funds]);
    const m = openMotion(w, c.id, 'replaceCeo', null);
    advanceDay(w);
    expect(m.status).toBe('rejected');
    expect(Object.values(m.votes).sort()).toEqual(['no', 'no', 'no', 'no', 'yes', 'yes', 'yes']);
    expect(c.ceoId).toBe(founder);
  });

  it('a CEO changed by a vote moves no price that day', () => {
    const w = mkWorld(3);
    at(w, LATER);
    const fund = mkFund(w).id;
    const { c, founder } = company(w, {
      founderPart: 0.3, holders: [[fund, 0.6]], ceoSkill: 0,
      over: { stage: 'mature', listed: true, price: 1_234, revenueM: 900_000_00, costsM: 700_000_00, history: months(200_000_00, 24, 900_000_00), distressMonths: 1 },
    });
    syncBoard(w, c, { direct: true });
    openMotion(w, c.id, 'replaceCeo', null);
    const beliefs = () => [c.nameFactor, c.marketView, c.maturity];
    // Up to the evening before: the price of a listed company moves a little every day.
    const [value, before] = [trueValuation(w, c), beliefs()];
    advanceDay(w);
    expect(c.ceoId).not.toBe(founder);
    expect(trueValuation(w, c)).toBe(value);
    expect(beliefs()).toEqual(before);
    const price = c.price;
    // The same day again, without the vote: the price of the day is the same.
    const twin = mkWorld(3);
    at(twin, LATER);
    const twinFund = mkFund(twin).id;
    const other = company(twin, {
      founderPart: 0.3, holders: [[twinFund, 0.6]], ceoSkill: 0,
      over: { stage: 'mature', listed: true, price: 1_234, revenueM: 900_000_00, costsM: 700_000_00, history: months(200_000_00, 24, 900_000_00), distressMonths: 1 },
    });
    syncBoard(twin, other.c, { direct: true });
    advanceDay(twin);
    expect(other.c.ceoId).toBe(other.founder);
    expect(price).toBe(other.c.price);
  });

  it('a shareholder with 10% asks the board, and waits for the meeting', () => {
    const w = withPlayer('large');
    const player = w.playerId!;
    at(w, LATER);
    const { c } = company(w, { directors: 3, holders: [[player, 0.1]] });
    expect(proposeMotion(w, player, c.id, 'replaceCeo')).toEqual({ ok: true });
    const m = only(w, c, 'replaceCeo');
    expect(m).toMatchObject({ body: 'board', proposerId: player });
    expect(isoFromDay(m.votingFromDay)).toBe('2027-04-01');
    // Nobody votes before the meeting.
    advanceDays(w, 20);
    expect(m.votes).toEqual({});
    // What they have asked for themself they know of: asking again is answered as already asked,
    // and puts no second item beside the first.
    expect(proposalBlock(w, c.id, player, 'replaceCeo')).toBe('alreadyAsked');
    expect(proposeMotion(w, player, c.id, 'replaceCeo')).toEqual({ ok: false, error: 'alreadyOpen' });
    expect(motionsOf(w, c, 'replaceCeo')).toEqual([m]);
  });

  it('where nobody sits on the board the shareholders decide, as where there is none', () => {
    const w = mkWorld(1);
    at(w, LATER);
    const { c, founder } = company(w, { founderPart: 0.8, over: { stage: 'early', history: months(-10_000_00, 3) } });
    c.board = { size: 3, seats: [], chairId: null, chairSinceDay: null, investorRights: [] };
    give(w, c.id, 20_000_00);
    expect(bodyOf(w, c.id, 'capitalIncrease')).toBe('assembly');
    const m = maybeProposeRound(w, c)!;
    expect(m).toMatchObject({ body: 'assembly', threshold: 'twoThirds' });
    advanceDay(w);
    expect(m.votes[founder]).toBe('yes');
    expect(m.status).toBe('passed');
    expect(hasOpenRound(w, c.id)).toBe(true);
    expect(() => openMotion(w, c.id, 'course', null, { course: 0 })).toThrowError(/no board/);
  });
});

describe('directors run by the game', () => {
  /** A board of the founder who leads, somebody sent by the founder, a delegate of a holder, and two independents. */
  function mixed(w: World, o: { ceoSkill?: number; over?: Partial<Company> } = {}) {
    const fund = mkFund(w).id;
    const { c, founder } = company(w, { founderPart: 0.45, holders: [[fund, 0.25]], ...o });
    syncBoard(w, c, { direct: true });
    const seats = c.board!.seats;
    const own = seats.find((seat) => seat.holderId === founder && seat.personId !== founder)!.personId;
    const delegate = seats.find((seat) => seat.holderId === fund)!.personId;
    const independents = seats.filter((seat) => seat.holderId === null).map((seat) => seat.personId);
    return { c, founder, fund, own, delegate, independents };
  }

  it('whoever leads, and who sits in their right, never votes their own removal, and approves their pay', () => {
    const w = mkWorld(2);
    at(w, LATER);
    // So poor a CEO that everybody else sees it. Nobody votes themself out, as a shareholder either.
    const { c, founder, own, delegate } = mixed(w, { ceoSkill: 0, over: { distressMonths: 1 } });
    const m = openMotion(w, c.id, 'replaceCeo', null);
    expect(aiVote(w, m, founder)).toBe('no');
    expect(aiBoardVote(w, m, founder)).toBe('no');
    expect(aiBoardVote(w, m, own)).toBe('no');
    expect(aiBoardVote(w, m, delegate)).toBe('yes');
    const pay = openMotion(w, c.id, 'ceoPay', null, { payM: 1 });
    for (const id of [founder, own, delegate]) expect(aiBoardVote(w, pay, id)).toBe('yes');
  });

  it('a seat held in a holder\'s right votes as the holder would; an independent by what they see', () => {
    const w = mkWorld(2);
    at(w, LATER);
    const { c, fund, delegate, independents } = mixed(w, { over: { stage: 'early', history: months(-10_000_00, 3) } });
    give(w, c.id, 20_000_00);
    const increase = openMotion(w, c.id, 'capitalIncrease', null, { targetAmount: 1_000_00 });
    expect(aiBoardVote(w, increase, delegate)).toBe(holderFavours(w, c, increase, fund) ? 'yes' : 'no');
    expect(aiBoardVote(w, increase, delegate)).toBe('yes');
    for (const id of independents) expect(aiBoardVote(w, increase, id)).toBe('yes');
    // With cash for years nobody wants new shares.
    give(w, c.id, 100_000_000_00);
    for (const id of [delegate, ...independents]) expect(aiBoardVote(w, increase, id)).toBe('no');
    const dividend = openMotion(w, c.id, 'dividend', null, { total: 1 });
    for (const id of [delegate, ...independents]) expect(aiBoardVote(w, dividend, id)).toBe('yes');
    const replace = openMotion(w, c.id, 'replaceCeo', null);
    const { poorCeoStars } = w.pack.params.team.board;
    for (const id of independents) {
      const seen = stars(w, id, c, 'ceo');
      expect(aiBoardVote(w, replace, id)).toBe((seen.low + seen.high) / 2 < poorCeoStars ? 'yes' : 'no');
    }
  });

  it('everybody votes the course the company would take, the pay, and a Chair at least as famous', () => {
    const w = mkWorld(2);
    at(w, LATER);
    const { c, directors } = company(w, { directors: 3, chair: 0, over: { course: 'growth' } });
    // A growth company with no losses wants balance.
    const wanted = openMotion(w, c.id, 'course', null, { course: 1 });
    for (const id of directors) expect(aiBoardVote(w, wanted, id)).toBe('yes');
    wanted.payload.course = 2;
    for (const id of directors) expect(aiBoardVote(w, wanted, id)).toBe('no');
    w.persons[directors[0]!]!.repIndustry = 0.5;
    w.persons[directors[1]!]!.repIndustry = 0.6;
    w.persons[directors[2]!]!.repIndustry = 0.4;
    const better = openMotion(w, c.id, 'electChair', null, { personId: directors[1]! });
    expect(aiBoardVote(w, better, directors[2]!)).toBe('yes');
    better.payload.personId = directors[2]!;
    expect(aiBoardVote(w, better, directors[1]!)).toBe('no');
    c.board!.chairId = null;
    expect(aiBoardVote(w, better, directors[1]!)).toBe('yes');
  });

  it('the player says nothing by the game, and their delegate waits for them', () => {
    const w = withPlayer('large');
    const player = w.playerId!;
    at(w, LATER);
    const { c } = company(w, { founderPart: 0.5, holders: [[player, 0.4]] });
    syncBoard(w, c, { direct: true });
    const delegate = c.board!.seats.find((seat) => seat.holderId === player && seat.personId !== player)!.personId;
    const m = openMotion(w, c.id, 'dividend', null, { total: 1 });
    expect(aiBoardVote(w, m, player)).toBeNull();
    expect(aiBoardVote(w, m, delegate)).toBeNull();
    castVote(w, m.id, player, 'no');
    expect(aiBoardVote(w, m, delegate)).toBe('no');
    expect(voteOfAnyone(w, m, delegate)).toBe('no');
    const sale = openMotion(w, c.id, 'seekSale', null);
    expect(voteOfAnyone(w, sale, c.ceoId)).toBe(aiVote(w, sale, c.ceoId));
  });
});

describe('each quarter', () => {
  it('the board fixes pay, course and Chair', () => {
    const w = mkWorld(1);
    at(w, '2027-04-01');
    const { c, directors } = company(w, {
      directors: 3, over: { stage: 'early', course: 'growth', history: months(-10_000_00, 3) },
    });
    give(w, c.id, 30_000_00);
    w.persons[directors[1]!]!.repIndustry = 0.9;
    expect(c.ceoPayM).toBe(0);
    stepBoardsQuarter(w);
    expect(only(w, c, 'electChair').payload.personId).toBe(directors[1]);
    expect(only(w, c, 'course').payload).toEqual({ course: 1 });
    expect(only(w, c, 'ceoPay').payload).toMatchObject({ payM: salaryFor(w, c, c.ceoId, 'ceo'), ceoId: c.ceoId });
    for (const kind of ['electChair', 'course', 'ceoPay'] as const) {
      expect(only(w, c, kind)).toMatchObject({ body: 'board', proposerId: null, votingFromDay: w.day });
    }
    // Asked once: the same quarter start again opens nothing more.
    stepBoardsQuarter(w);
    advanceDays(w, 2);
    expect(c.board!.chairId).toBe(directors[1]);
    expect(c.ceoPayM).toBe(salaryFor(w, c, c.ceoId, 'ceo'));
    expect(c.ceoPayM).toBeGreaterThan(0);
    expect(c.course).toBe('balance');
    expect(w.news.filter((n) => n.kind === 'chairElected')).toMatchObject([{ companyId: c.id, personId: directors[1] }]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('a director with five points to spare can be elected: the chair takes the place of the seat', () => {
    const w = mkWorld(1);
    at(w, '2027-04-01');
    const { c, directors } = company(w, { directors: 3 });
    const { attention, attentionLimit } = w.pack.params.team;
    // Every director is busy elsewhere up to the limit less what a chair costs more than a seat:
    // one more post of a Chair would be too much, but this one takes the place of the seat they have.
    const spare = attention.chair - attention.director;
    for (const id of directors) busyElsewhere(w, id, () => attentionOf(w, id) + attention.chair <= attentionLimit - spare);
    for (const id of directors) {
      expect(attentionOf(w, id)).toBe(attentionLimit - spare);
      expect(canTake(w, id, 'chair', c.id)).toBe(false);
    }
    stepBoardsQuarter(w);
    const m = only(w, c, 'electChair');
    advanceDays(w, 2);
    expect(c.board!.chairId).toBe(m.payload.personId);
  });

  it('proposes nobody for the chair when nobody can take it', () => {
    const w = mkWorld(1);
    at(w, '2027-04-01');
    const { c, directors } = company(w, { directors: 3 });
    const { attention, attentionLimit } = w.pack.params.team;
    // Chairs elsewhere, and one plain seat: at the limit, with nothing to spare for this chair.
    for (const id of directors) {
      busyElsewhere(w, id, () => attentionOf(w, id) + attention.chair <= attentionLimit - attention.director);
      mkBoard(w, company(w).c, [id]);
      expect(attentionOf(w, id)).toBe(attentionLimit);
    }
    stepBoardsQuarter(w);
    expect(motionsOf(w, c, 'electChair')).toEqual([]);
    at(w, '2027-07-01');
    stepBoardsQuarter(w);
    expect(motionsOf(w, c, 'electChair')).toEqual([]);
  });

  it('never proposes the player for the chair', () => {
    const w = withPlayer('large');
    const player = w.playerId!;
    at(w, '2027-04-01');
    const { c } = company(w);
    mkBoard(w, c, [player]);
    stepBoardsQuarter(w);
    expect(motionsOf(w, c, 'electChair')).toEqual([]);
  });

  it('the assembly appoints and revokes independents', () => {
    const w = mkWorld(1);
    at(w, '2027-04-01');
    // Nobody has a fifth, so no seat is anybody's by right; four of them together have most of the shares.
    const holders = [mkPerson(w).id, mkPerson(w).id, mkPerson(w).id, mkPerson(w).id];
    const { c, directors } = company(w, {
      founderPart: 0.15, holders: holders.map((id) => [id, 0.15]), directors: 2, over: { stage: 'early' },
    });
    c.ceoPayM = salaryFor(w, c, c.ceoId, 'ceo');
    expect(c.board!.size).toBe(3);
    stepBoardsQuarter(w);
    const m = only(w, c, 'appointIndependent');
    expect(m).toMatchObject({ body: 'assembly', proposerId: null, threshold: 'simple' });
    const candidate = m.payload.personId!;
    // One at a time.
    stepBoardsQuarter(w);
    expect(motionsOf(w, c, 'appointIndependent')).toHaveLength(1);
    advanceDays(w, 2);
    expect(m.status).toBe('passed');
    expect(seatOf(c, candidate)).toMatchObject({ kind: 'independent', holderId: null });
    expect(c.board!.seats).toHaveLength(3);

    const revoke = openMotion(w, c.id, 'revokeIndependent', holders[0]!, { personId: directors[0]! });
    for (const id of holders) castVote(w, revoke.id, id, 'yes');
    advanceDay(w);
    expect(revoke.status).toBe('passed');
    expect(seatOf(c, directors[0]!)).toBeNull();
    expect(c.board!.seats).toHaveLength(2);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('what the shareholders decide about an independent waits for the board to stop voting, and is told as it ended', () => {
    const w = withPlayer('large');
    at(w, LATER);
    const player = w.playerId!;
    const holder = mkPerson(w).id;
    const { c } = company(w, { founderPart: 0.1, holders: [[holder, 0.5], [player, 0.15]] });
    const [first, second] = [mkPerson(w).id, mkPerson(w).id];
    mkBoard(w, c, [first, second, player]);
    const told = () => w.news.filter((n) => n.kind === 'motionResolved').map((n) => [n.data.motion, n.data.outcome]);
    // The board is voting, and waits for the player; meanwhile the shareholders remove a director.
    const pay = openMotion(w, c.id, 'ceoPay', null, { payM: 5 });
    const revoke = openMotion(w, c.id, 'revokeIndependent', holder, { personId: first });
    castVote(w, revoke.id, holder, 'yes');
    castVote(w, revoke.id, player, 'yes');
    expect(revoke.status).toBe('passed');
    advanceDays(w, 3);
    // Who counts the heads does not change during a vote: the director is still there, and has voted.
    expect(pay.status).toBe('open');
    expect(seatOf(c, first)).not.toBeNull();
    expect(pay.votes[first]).toBe('yes');
    expect(revoke).toMatchObject({ status: 'passed', reported: false });
    expect(told()).toEqual([]);
    expect(proposalBlock(w, c.id, holder, 'revokeIndependent')).toBe('alreadyOpen');
    expect(checkInvariants(w)).toEqual([]);
    castVote(w, pay.id, player, 'yes');
    advanceDay(w);
    expect(c.ceoPayM).toBe(5);
    expect(seatOf(c, first)).toBeNull();
    expect(revoke.reported).toBe(true);
    expect(told()).toEqual([['ceoPay', 'passed'], ['revokeIndependent', 'passed']]);
    expect(checkInvariants(w)).toEqual([]);

    // Somebody removed who has left by another door meanwhile: not "approved" with nothing done.
    const again = openMotion(w, c.id, 'revokeIndependent', holder, { personId: second });
    castVote(w, again.id, holder, 'yes');
    castVote(w, again.id, player, 'yes');
    leaveAllPosts(w, second, 'died');
    advanceDay(w);
    expect(again).toMatchObject({ status: 'void', voidWhy: 'candidateGone' });
    expect(told().at(-1)).toEqual(['revokeIndependent', 'void']);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('shareholders run by the game want an independent the company proposes, or one famous enough', () => {
    const w = mkWorld(1);
    at(w, LATER);
    const holder = mkPerson(w).id;
    const { c, directors } = company(w, { holders: [[holder, 0.3]], directors: 2 });
    const { independentMinFame } = w.pack.params.team.board;
    const unknown = mkPerson(w, { repIndustry: independentMinFame - 0.1 }).id;
    const famous = mkPerson(w, { repIndustry: independentMinFame }).id;
    const byCompany = openMotion(w, c.id, 'appointIndependent', null, { personId: unknown });
    expect(aiVote(w, byCompany, holder)).toBe('yes');
    byCompany.status = 'rejected';
    const byHolder = openMotion(w, c.id, 'appointIndependent', directors[0]!, { personId: unknown });
    expect(aiVote(w, byHolder, holder)).toBe('no');
    byHolder.payload.personId = famous;
    expect(aiVote(w, byHolder, holder)).toBe('yes');
    w.persons[directors[0]!]!.repIndustry = independentMinFame - 0.01;
    w.persons[directors[1]!]!.repIndustry = independentMinFame;
    const revoke = openMotion(w, c.id, 'revokeIndependent', holder, { personId: directors[0]! });
    expect(aiVote(w, revoke, holder)).toBe('yes');
    revoke.payload.personId = directors[1]!;
    expect(aiVote(w, revoke, holder)).toBe('no');
  });

  it('a board that forms during the game gets its independents and its Chair', () => {
    const w = mkWorld(5);
    at(w, '2027-03-31');
    const fund = mkFund(w).id;
    const { c, founder } = company(w, { founderPart: 0.5, holders: [[fund, 0.3]], over: { stage: 'early' } });
    syncBoard(w, c);
    expect(c.board).toMatchObject({ size: 3, chairId: null });
    expect(c.board!.seats.map((seat) => seat.holderId).sort()).toEqual([founder, founder, fund].sort());
    // A board of five, then: two seats for independents, one named each quarter.
    c.stage = 'growth';
    syncBoard(w, c);
    expect(c.board!.size).toBe(5);
    const quarter = () => {
      w.day = nextQuarterStart(w.day);
      stepBoardsQuarter(w);
      // Two days, neither of them the first of a month.
      for (let i = 0; i < 2; i++) advanceDay(w);
    };
    quarter();
    expect(c.board!.chairId).not.toBeNull();
    expect(c.board!.seats).toHaveLength(4);
    quarter();
    expect(c.board!.seats).toHaveLength(5);
    expect(c.board!.seats.filter((seat) => seat.kind === 'independent')).toHaveLength(2);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('a board with nobody on it lets the CEO see to pay and course, and asks the shareholders for directors', () => {
    const w = mkWorld(1);
    at(w, '2027-04-01');
    const { c } = company(w, { over: { stage: 'early', course: 'growth', history: months(-10_000_00, 3) } });
    c.board = { size: 3, seats: [], chairId: null, chairSinceDay: null, investorRights: [] };
    give(w, c.id, 30_000_00);
    stepBoardsQuarter(w);
    expect(motionsOf(w, c, 'appointIndependent')).toHaveLength(1);
    expect(Object.values(w.motions)).toHaveLength(1);
    stepCoursesQuarter(w, c);
    expect(c.course).toBe('balance');
    stepCompanyMonth(w, c);
    expect(c.ceoPayM).toBe(salaryFor(w, c, c.ceoId, 'ceo'));
    expect(c.ceoPayM).toBeGreaterThan(0);
  });

  it('asks the board to change a poor CEO whose company is in trouble, not one who has just come', () => {
    const w = mkWorld(4);
    at(w, '2027-04-01');
    const { c } = company(w, { directors: 3, chair: 0, ceoSkill: 0, over: { distressMonths: 1 } });
    const { poorCeoStars } = w.pack.params.team.board;
    const seen = stars(w, c.board!.chairId!, c, 'ceo');
    expect((seen.low + seen.high) / 2).toBeLessThan(poorCeoStars);
    stepBoardsQuarter(w);
    expect(only(w, c, 'replaceCeo')).toMatchObject({ body: 'board', proposerId: null, votingFromDay: w.day });

    const fine = company(w, { directors: 3, chair: 0, ceoSkill: 0 });
    const recent = company(w, { directors: 3, chair: 0, ceoSkill: 0, over: { distressMonths: 1 } });
    recent.c.ceoSinceDay = w.day - 100;
    const good = company(w, { directors: 3, chair: 0, ceoSkill: 1, over: { distressMonths: 1 } });
    stepBoardsQuarter(w);
    for (const other of [fine, recent, good]) expect(motionsOf(w, other.c, 'replaceCeo')).toEqual([]);
  });

  it('the Chair run by the game puts off what it is against, when it may', () => {
    const w = mkWorld(1);
    at(w, LATER);
    const asker = mkPerson(w).id;
    // An independent Chair: against new shares for a company with cash for years, for a dividend,
    // against sending away a CEO who looks good.
    const { c, directors } = company(w, { directors: 3, chair: 0, holders: [[asker, 0.2]], over: MATURE, ceoSkill: 1 });
    give(w, c.id, 10_000_000_00);
    const chair = directors[0]!;
    const meeting = { atNextMeeting: true };
    const increase = openMotion(w, c.id, 'capitalIncrease', asker, { targetAmount: 1_000_00 }, meeting);
    const dividend = openMotion(w, c.id, 'dividend', asker, { total: 1_000_00 }, meeting);
    const replace = openMotion(w, c.id, 'replaceCeo', asker, {}, meeting);
    at(w, '2027-04-01');
    expect([increase, dividend, replace].map((m) => aiBoardVote(w, m, chair))).toEqual(['no', 'yes', 'no']);
    stepBoardsQuarter(w);
    expect(increase).toMatchObject({ deferredOnce: true, votes: {} });
    expect(isoFromDay(increase.votingFromDay)).toBe('2027-07-01');
    expect(dividend.deferredOnce).toBe(false);
    // A change of CEO cannot be put off, whatever the Chair thinks of it.
    expect(replace.deferredOnce).toBe(false);
    expect(replace.votingFromDay).toBe(w.day);
    // Once only: at the next meeting it is voted.
    at(w, '2027-07-01');
    stepBoardsQuarter(w);
    expect(isoFromDay(increase.votingFromDay)).toBe('2027-07-01');
    advanceDay(w);
    expect(increase.status).toBe('rejected');
  });

  it('the Chair may not put off what most directors put on the table: who asks, and who sits in their right', () => {
    const w = mkWorld(1);
    at(w, LATER);
    // An independent Chair against new shares for a company with cash for years. Alone, who asks is one head of five.
    const { c, directors } = company(w, { directors: 5, chair: 0, over: MATURE, ceoSkill: 1 });
    give(w, c.id, 10_000_000_00);
    const [chair, asker] = directors as [number, number];
    const increase = openMotion(w, c.id, 'capitalIncrease', asker, { targetAmount: 1_000_00 }, { atNextMeeting: true });
    expect(increase.backers).toEqual([]);
    expect(isAskedByMost(w, increase)).toBe(false);
    // With two who sit in their right they are three of five.
    for (const id of directors.slice(2, 4)) Object.assign(c.board!.seats.find((seat) => seat.personId === id)!, { kind: 'stake', holderId: asker });
    expect(isAskedByMost(w, increase)).toBe(true);
    at(w, '2027-04-01');
    expect(aiBoardVote(w, increase, chair)).toBe('no');
    stepBoardsQuarter(w);
    expect(increase).toMatchObject({ deferredOnce: false, votingFromDay: w.day });
  });

  it('a player who asked for another course has not asked for the one on the table', () => {
    const w = withPlayer('large');
    const player = w.playerId!;
    at(w, LATER);
    const { c, directors } = company(w, { directors: 3, chair: 0, over: MATURE, ceoSkill: 1 });
    for (const id of directors.slice(1)) Object.assign(c.board!.seats.find((seat) => seat.personId === id)!, { kind: 'stake', holderId: player });
    const m = openMotion(w, c.id, 'course', null, { course: 0 }, { atNextMeeting: true });
    m.asked = { day: w.day, course: 2 };
    expect(isAskedByMost(w, m)).toBe(false);
    m.asked = { day: w.day, course: 0 };
    expect(isAskedByMost(w, m)).toBe(true);
    // A request that says nothing of a course is for the item as it is.
    m.asked = { day: w.day };
    expect(isAskedByMost(w, m)).toBe(true);
  });

  it('directors run by the game who are for an item ask for it when its Chair would put it off', () => {
    const w = mkWorld(1);
    at(w, LATER);
    const { c, directors } = company(w, { directors: 5, chair: 0, over: { ...MATURE, distressMonths: 1 }, ceoSkill: 0 });
    const m = openMotion(w, c.id, 'dividend', null, { total: 1 }, { atNextMeeting: true });
    at(w, '2027-04-01');
    const forIt = directors.filter((id) => aiBoardVote(w, m, id) === 'yes');
    expect(forIt.length).toBeGreaterThan(2);
    stepBoardsQuarter(w);
    // The Chair is for it too: nobody has to ask, and it is voted that day.
    expect(m).toMatchObject({ backers: [], deferredOnce: false });
    // A Chair who sits for the CEO, against the change the others want (which could never be put off in any case).
    const other = company(w, { directors: 5, chair: 0, over: { ...MATURE, distressMonths: 1 }, ceoSkill: 0 });
    Object.assign(other.c.board!.seats[0]!, { kind: 'stake', holderId: other.c.ceoId });
    const replace = openMotion(w, other.c.id, 'replaceCeo', null);
    const against = other.directors.slice(1).filter((id) => aiBoardVote(w, replace, id) === 'yes').sort((a, b) => a - b);
    expect(aiBoardVote(w, replace, other.directors[0]!)).toBe('no');
    expect(against.length).toBeGreaterThan(2);
    stepBoardsQuarter(w);
    expect(replace.backers).toEqual(against);
    expect(replace.deferredOnce).toBe(false);
    expect(isAskedByMost(w, replace)).toBe(true);
  });

  it('a Chair who is the player is left to decide', () => {
    const w = withPlayer('large');
    const player = w.playerId!;
    at(w, LATER);
    const { c } = company(w);
    const directors = [mkPerson(w).id, mkPerson(w).id];
    mkBoard(w, c, [player, ...directors], player);
    give(w, c.id, 10_000_000_00);
    const increase = openMotion(w, c.id, 'capitalIncrease', directors[0]!, { targetAmount: 1_000_00 }, { atNextMeeting: true });
    at(w, '2027-04-01');
    stepBoardsQuarter(w);
    expect(increase.deferredOnce).toBe(false);
  });
});

describe('the course of a company (R67)', () => {
  it('changes at most once every two quarters, with or without a board', () => {
    const w = mkWorld(1);
    expect(w.pack.params.team.courseCooldownQuarters).toBe(2);
    at(w, '2027-04-01');
    // Short of cash: one step towards profit each time it may.
    const short: Partial<Company> = { stage: 'early', course: 'growth', history: months(-10_000_00, 3) };
    const alone = company(w, { founderPart: 1, over: short }).c;
    const governed = company(w, { directors: 3, over: short }).c;
    for (const c of [alone, governed]) give(w, c.id, 30_000_00);
    const quarter = () => {
      stepBoardsQuarter(w);
      stepCoursesQuarter(w, alone);
      stepCoursesQuarter(w, governed);
      for (let i = 0; i < 2; i++) advanceDay(w);
      const courses = [alone.course, governed.course];
      w.day = nextQuarterStart(w.day);
      return courses;
    };
    expect(quarter()).toEqual(['balance', 'balance']);
    expect(mayChangeCourse(w, alone)).toBe(false);
    expect(mayChangeCourse(w, governed)).toBe(false);
    // 1 July: too soon for both, and the board is not even asked.
    expect(quarter()).toEqual(['balance', 'balance']);
    expect(motionsOf(w, governed, 'course')).toHaveLength(1);
    // 1 October: two quarters on.
    expect(mayChangeCourse(w, alone)).toBe(true);
    expect(mayChangeCourse(w, governed)).toBe(true);
    expect(quarter()).toEqual(['profit', 'profit']);
  });

  it('the number of quarters is the pack\'s', () => {
    const w = mkWorld(1);
    at(w, '2027-04-01');
    const { c } = company(w, { founderPart: 1 });
    setCourse(w, c, 'growth');
    expect(c.courseSinceDay).toBe(w.day);
    expect(mayChangeCourse(w, c)).toBe(false);
    w.pack.params.team.courseCooldownQuarters = 1;
    expect(mayChangeCourse(w, c)).toBe(false);
    at(w, '2027-07-01');
    expect(mayChangeCourse(w, c)).toBe(true);
    w.pack.params.team.courseCooldownQuarters = 0;
    at(w, '2027-04-01');
    expect(mayChangeCourse(w, c)).toBe(true);
    // Taking the course it already has is no change.
    setCourse(w, c, 'growth');
    expect(c.courseSinceDay).toBe(dayFromIso('2027-04-01'));
  });

  it('a course voted too soon after another is not taken', () => {
    const w = mkWorld(1);
    at(w, LATER);
    const { c, directors } = company(w, { directors: 3, over: { course: 'growth' } });
    const m = openMotion(w, c.id, 'course', null, { course: 1 });
    for (const id of directors.slice(0, 2)) castVote(w, m.id, id, 'yes');
    // Meanwhile, by another door.
    setCourse(w, c, 'profit');
    advanceDay(w);
    expect(m.status).toBe('passed');
    expect(c.course).toBe('profit');
  });
});

describe('votes that name a person (R66)', () => {
  it('a pay voted for a CEO who has gone is not paid to the successor', () => {
    const w = mkWorld(1);
    at(w, LATER);
    const { c, directors } = company(w, { directors: 3, ceoSkill: 0 });
    const replace = openMotion(w, c.id, 'replaceCeo', null);
    const pay = openMotion(w, c.id, 'ceoPay', null, { payM: 777 });
    for (const id of directors.slice(0, 2)) {
      castVote(w, pay.id, id, 'yes');
      castVote(w, replace.id, id, 'yes');
    }
    advanceDay(w);
    expect(replace.status).toBe('passed');
    expect(pay.status).toBe('void');
    expect(c.ceoPayM).toBe(0);
  });

  it('whoever was named for a seat or for the chair and can no longer take it gets nothing, and nothing breaks', () => {
    const w = mkWorld(1);
    at(w, LATER);
    const holder = mkPerson(w).id;
    const { c, directors } = company(w, { founderPart: 0.3, holders: [[holder, 0.6]], directors: 2 });
    const candidate = mkPerson(w).id;
    const seat = openMotion(w, c.id, 'appointIndependent', null, { personId: candidate });
    castVote(w, seat.id, holder, 'yes');
    w.persons[candidate]!.deathDay = w.day;
    const chair = openMotion(w, c.id, 'electChair', null, { personId: directors[0]! });
    for (const id of directors) castVote(w, chair.id, id, 'yes');
    // Busy elsewhere since the vote.
    const { attention, attentionLimit } = w.pack.params.team;
    busyElsewhere(w, directors[0]!, () => attentionOf(w, directors[0]!) + attention.chair <= attentionLimit);
    mkBoard(w, company(w).c, [directors[0]!]);
    expect(attentionOf(w, directors[0]!)).toBe(attentionLimit);
    advanceDay(w);
    // Not "approved" with nothing done: cancelled, and for that reason.
    expect([seat, chair]).toMatchObject([
      { status: 'void', voidWhy: 'candidateGone' }, { status: 'void', voidWhy: 'candidateGone' },
    ]);
    expect(seatOf(c, candidate)).toBeNull();
    expect(c.board!.chairId).toBeNull();
    expect(w.news.some((n) => n.kind === 'chairElected')).toBe(false);
  });
});

describe('acquisitions', () => {
  /** A target that is sure to get an offer, and a buyer of its sector with a board. */
  function deal(seed = 1) {
    const w = mkWorld(seed);
    ignoreReputation(w);
    at(w, LATER);
    Object.assign(w.pack.params.model.mna.offerProbabilityM, { seed: 0, early: 1, growth: 0, mature: 0, decline: 0 });
    const target = company(w, { founderPart: 1, over: { stage: 'early', revenueM: 1_000, costsM: 700, employees: 9 } }).c;
    give(w, target.id, 1_000_000_00);
    const buyer = company(w, { directors: 3, over: { revenueM: 50_000, costsM: 40_000, employees: 100 } }).c;
    give(w, buyer.id, 100_000_000_00);
    return { w, target, buyer };
  }

  it('an acquirer with a board decides first, then the target\'s shareholders vote at the price of that day', () => {
    const { w, target, buyer } = deal();
    stepAcquisitionsMonth(w);
    const acquire = only(w, buyer, 'acquire');
    expect(acquire).toMatchObject({ body: 'board', proposerId: null, payload: { targetId: target.id } });
    const [min, max] = w.pack.params.acquisitionPremium;
    const premium = acquire.payload.premiumPermille! / 1000;
    expect(premium).toBeGreaterThanOrEqual(min - 0.001);
    expect(premium).toBeLessThanOrEqual(max + 0.001);
    expect(motionsOf(w, target, 'acquisition')).toEqual([]);
    // One at a time for each acquirer.
    stepAcquisitionsMonth(w);
    expect(motionsOf(w, buyer, 'acquire')).toHaveLength(1);

    // The target is worth more tomorrow: the offer follows.
    give(w, target.id, 5_000_000_00);
    advanceDay(w);
    expect(acquire.status).toBe('passed');
    const offer = only(w, target, 'acquisition');
    expect(offer).toMatchObject({ body: 'assembly', proposerId: null, status: 'open', payload: { acquirerId: buyer.id } });
    expect(offer.payload.pricePerShare).toBe(Math.round(trueValuePerShare(w, target) * (1 + premium)));
  });

  it('the price is the value of the day and the premium: the name is in the value already', () => {
    const { w, target, buyer } = deal();
    target.nameFactor = 2;
    const offer = openAcquisitionVote(w, buyer.id, target.id, 200)!;
    expect(offer.payload.pricePerShare).toBe(Math.round(trueValuePerShare(w, target) * 1.2));
  });

  it('nothing happens if the target is gone, raising, deciding an exit or beyond reach by then', () => {
    for (const spoil of ['bankrupt', 'raising', 'exit', 'poor', 'listed'] as const) {
      const { w, target, buyer } = deal();
      stepAcquisitionsMonth(w);
      const acquire = only(w, buyer, 'acquire');
      const directors = buyer.board!.seats.map((seat) => seat.personId);
      for (const id of directors) expect(aiBoardVote(w, acquire, id), spoil).toBe('yes');
      // Decided today, carried out tomorrow: by then the offer can no longer be made.
      for (const id of directors.slice(0, 2)) castVote(w, acquire.id, id, 'yes');
      if (spoil === 'bankrupt') endCompany(w, target.id, 'bankrupt');
      if (spoil === 'raising') openRound(w, target.id, 1_000_000_00);
      if (spoil === 'exit') openMotion(w, target.id, 'ipo', null);
      if (spoil === 'poor') transfer(w, buyer.id, WORLD, balance(w, buyer.id), 'costs');
      if (spoil === 'listed') Object.assign(target, { listed: true, price: 100 });
      expect(() => advanceDay(w), spoil).not.toThrow();
      expect(acquire.status, spoil).toBe('passed');
      expect(Object.values(w.motions).filter((m) => m.kind === 'acquisition'), spoil).toEqual([]);
      expect(openAcquisitionVote(w, buyer.id, target.id, 200), spoil).toBeNull();
    }
  });

  it('a fund, or a company without directors, goes straight to the target as before', () => {
    const { w, target, buyer } = deal();
    buyer.board = null;
    for (const id of Object.keys(w.roles)) if (w.roles[Number(id)]!.every((r) => r.kind !== 'ceo')) delete w.roles[Number(id)];
    stepAcquisitionsMonth(w);
    expect(only(w, target, 'acquisition').payload.acquirerId).toBe(buyer.id);
  });

  it('draws the same whether the acquirer has a board or not', () => {
    const rng = (board: boolean) => {
      const { w, buyer } = deal(7);
      if (!board) {
        buyer.board = null;
        for (const id of Object.keys(w.roles)) if (w.roles[Number(id)]!.every((r) => r.kind !== 'ceo')) delete w.roles[Number(id)];
      }
      stepAcquisitionsMonth(w);
      return JSON.stringify(w.rng);
    };
    expect(rng(true)).toBe(rng(false));
  });
});

describe('shareholders run by the game propose (R43)', () => {
  /** In for that many years. */
  const EXIT_YEARS = loadDataPack(rawFittizioIt).params.team.board.fundExitYears;
  const since = (w: World, c: Company, holderId: Id, years: number) =>
    (w.heldSince[`${holderId}:${c.id}`] = addMonths(w.day, -12 * years));

  it('a fund that has been in for years asks to look for a buyer', () => {
    const w = mkWorld(1);
    at(w, '2027-04-01');
    const [fund, small] = [mkFund(w).id, mkFund(w).id];
    const { c, founder } = company(w, { founderPart: 0.7, holders: [[fund, 0.3]] });
    since(w, c, fund, EXIT_YEARS + 1);
    const other = company(w, { founderPart: 0.95, holders: [[small, 0.05]] });
    since(w, other.c, small, EXIT_YEARS + 1);
    const young = company(w, { founderPart: 0.7, holders: [[mkFund(w).id, 0.3]] });
    stepBoardsQuarter(w);
    expect(only(w, c, 'seekSale')).toMatchObject({ proposerId: fund, body: 'assembly', status: 'open', votingFromDay: w.day });
    expect(motionsOf(w, other.c, 'seekSale')).toEqual([]);
    expect(motionsOf(w, young.c, 'seekSale')).toEqual([]);
    // The founder, who has most of it, says no: not again for about a year, where it was a quarter.
    castVote(w, only(w, c, 'seekSale').id, founder, 'no');
    expect(only(w, c, 'seekSale').status).toBe('rejected');
    for (const quarter of ['2027-07-01', '2027-10-01', '2028-01-01', '2028-04-01']) {
      at(w, quarter);
      stepBoardsQuarter(w);
      expect(motionsOf(w, c, 'seekSale')).toHaveLength(1);
    }
    at(w, '2028-07-01');
    stepBoardsQuarter(w);
    expect(motionsOf(w, c, 'seekSale')).toHaveLength(2);
  });

  it('nobody asks to sell a company already for sale, or a listed one, or one whose shareholders are deciding an exit', () => {
    const w = mkWorld(1);
    at(w, '2027-04-01');
    const setUp = (over: Partial<Company>) => {
      const fund = mkFund(w).id;
      const { c } = company(w, { founderPart: 0.7, holders: [[fund, 0.3]], over });
      since(w, c, fund, EXIT_YEARS + 1);
      return c;
    };
    const forSale = setUp({ seekingSaleUntil: w.day + 100 });
    const listed = setUp({ listed: true, price: 100 });
    const exiting = setUp({});
    openMotion(w, exiting.id, 'ipo', null);
    const plain = setUp({});
    stepBoardsQuarter(w);
    for (const c of [forSale, listed, exiting]) expect(motionsOf(w, c, 'seekSale')).toEqual([]);
    expect(motionsOf(w, plain, 'seekSale')).toHaveLength(1);
  });

  it('the largest shareholder asks the board to change a poor CEO, and the assembly where there is no board', () => {
    const w = mkWorld(6);
    at(w, '2027-04-01');
    const { poorCeoStars } = w.pack.params.team.board;
    const poor = (c: Company, holderId: Id) => {
      const seen = stars(w, holderId, c, 'ceo');
      return (seen.low + seen.high) / 2 < poorCeoStars;
    };
    const holder = mkPerson(w).id;
    const troubled = { distressMonths: 1 };
    const governed = company(w, { holders: [[holder, 0.15]], directors: 3, ceoSkill: 0, over: troubled }).c;
    // Founded less than a year ago: its board does not yet ask itself the question, a shareholder may.
    governed.foundedDay = governed.ceoSinceDay = w.day - 200;
    expect(poor(governed, holder)).toBe(true);
    // Two founders: the second sees the first, who leads, as a poor CEO.
    const second = mkPerson(w).id;
    const alone = company(w, { founderPart: 0.6, holders: [[second, 0.4]], ceoSkill: 0, over: troubled }).c;
    w.heldSince[`${second}:${alone.id}`] = alone.foundedDay;
    expect(alone.board).toBeNull();
    expect(poor(alone, second)).toBe(true);
    const recent = company(w, { holders: [[mkPerson(w).id, 0.15]], directors: 3, ceoSkill: 0, over: troubled }).c;
    recent.ceoSinceDay = w.day - 100;
    const good = company(w, { holders: [[mkPerson(w).id, 0.15]], directors: 3, ceoSkill: 1, over: troubled }).c;
    // And one whose CEO looks as poor, but that does well: nobody asks (R71).
    const well = company(w, { holders: [[mkPerson(w).id, 0.15]], directors: 3, ceoSkill: 0 }).c;
    stepBoardsQuarter(w);
    expect(only(w, governed, 'replaceCeo')).toMatchObject({ body: 'board', proposerId: holder, status: 'open' });
    expect(isoFromDay(only(w, governed, 'replaceCeo').votingFromDay)).toBe('2027-07-01');
    expect(only(w, alone, 'replaceCeo')).toMatchObject({ body: 'assembly', proposerId: second, votingFromDay: w.day });
    expect(motionsOf(w, recent, 'replaceCeo')).toEqual([]);
    expect(motionsOf(w, good, 'replaceCeo')).toEqual([]);
    expect(motionsOf(w, well, 'replaceCeo')).toEqual([]);
  });

  it('who has a seat does not ask from outside, and neither the CEO, the player, the public nor a company ask', () => {
    const w = withPlayer('large');
    const player = w.playerId!;
    at(w, '2027-04-01');
    const seated = mkPerson(w).id;
    const withSeat = company(w, { founderPart: 0.5, holders: [[seated, 0.3]], ceoSkill: 0 }).c;
    syncBoard(w, withSeat, { direct: true });
    expect(seatOf(withSeat, seated)).not.toBeNull();
    // In decline and losing money: everybody would close it, but nobody who may ask has a tenth.
    const dying: Partial<Company> = { stage: 'decline', history: months(-10_000_00) };
    const parent = mkCompany(w);
    const noAsker = company(w, { founderPart: 0.5, holders: [[player, 0.2], [parent.id, 0.2]], over: dying }).c;
    stepBoardsQuarter(w);
    expect(motionsOf(w, withSeat, 'replaceCeo')).toEqual([]);
    expect(Object.values(w.motions).filter((m) => m.companyId === noAsker.id && m.proposerId !== null)).toEqual([]);
  });

  it('a company in decline that loses money is put to the vote for liquidation, once', () => {
    const w = mkWorld(1);
    at(w, '2027-04-01');
    const fund = mkFund(w).id;
    const { c } = company(w, { founderPart: 0.7, holders: [[fund, 0.3]], over: { stage: 'decline', history: months(-10_000_00) } });
    stepBoardsQuarter(w);
    expect(only(w, c, 'liquidation')).toMatchObject({ proposerId: fund, body: 'assembly', status: 'open' });
    expect(motionsOf(w, c, 'seekSale')).toEqual([]);
    // Everybody run by the game sees it the same way: it is closed.
    advanceDay(w);
    expect(w.tombstones[c.id]).toMatchObject({ fate: 'liquidated' });
  });

  it('in a game begun before boards, nobody run by the game asks for a CEO to go, a sale or a closure for two years', () => {
    // Ruling R71: an old game opened today must not see a third of its CEOs voted out at once.
    const w = mkWorld(1);
    at(w, '2027-04-01');
    const opened = w.day;
    w.pack.params.team.retireSpreadFromDay = opened;
    // Whatever the line below which a CEO looks poor: these are far below it.
    w.pack.params.team.board.poorCeoStars = 3;
    const [fund, seller] = [mkFund(w).id, mkFund(w).id];
    const poor = mkPerson(w);
    const failing = company(w, { directors: 3, chair: 0, ceoSkill: 0, over: { distressMonths: 1 } });
    const asked = company(w, { founderPart: 0.8, holders: [[poor.id, 0.15]], ceoSkill: 0, over: { distressMonths: 1 } });
    const forSale = company(w, { founderPart: 0.7, holders: [[seller, 0.3]] });
    since(w, forSale.c, seller, EXIT_YEARS + 1);
    const dying = company(w, { founderPart: 0.7, holders: [[fund, 0.3]], over: { stage: 'decline', history: months(-10_000_00) } });
    const all = [failing, asked, forSale, dying];
    const asks = () => all.flatMap(({ c }) => (['replaceCeo', 'seekSale', 'liquidation'] as const).flatMap((kind) => motionsOf(w, c, kind)));
    for (const iso of ['2027-04-01', '2027-07-01', '2028-01-01', '2029-01-01']) {
      at(w, iso);
      stepBoardsQuarter(w);
      expect(asks(), iso).toEqual([]);
    }
    // The player may ask all the same: the rule holds back the game, not them.
    expect(proposalBlock(w, asked.c.id, poor.id, 'replaceCeo')).toBeNull();
    // Two years to the day after the game was opened, everybody asks as in any other game.
    at(w, '2029-04-01');
    expect(w.day).toBe(addMonths(opened, 24));
    stepBoardsQuarter(w);
    expect(only(w, failing.c, 'replaceCeo')).toMatchObject({ proposerId: null, body: 'board' });
    expect(only(w, asked.c, 'replaceCeo')).toMatchObject({ proposerId: poor.id });
    expect(only(w, forSale.c, 'seekSale')).toMatchObject({ proposerId: seller });
    expect(only(w, dying.c, 'liquidation')).toMatchObject({ proposerId: fund });
  });

  it('and after those two years a CEO who looks poor goes only if the company is in trouble', () => {
    // Ruling R71: or the wave of the first year would only come in the third.
    const w = mkWorld(1);
    at(w, '2027-04-01');
    w.pack.params.team.retireSpreadFromDay = addMonths(w.day, -30);
    const [a, b] = [mkPerson(w), mkPerson(w)];
    const fine = company(w, { founderPart: 0.8, holders: [[a.id, 0.15]], ceoSkill: 0 });
    const troubled = company(w, { founderPart: 0.8, holders: [[b.id, 0.15]], ceoSkill: 0, over: { distressMonths: 1 } });
    for (const [holder, { c }] of [[a, fine], [b, troubled]] as const) {
      const seen = stars(w, holder.id, c, 'ceo');
      expect((seen.low + seen.high) / 2).toBeLessThan(w.pack.params.team.board.poorCeoStars);
    }
    const judge = { kind: 'replaceCeo', payload: {} } as const;
    expect(holderFavours(w, fine.c, judge, a.id)).toBe(false);
    expect(holderFavours(w, troubled.c, judge, b.id)).toBe(true);
    stepBoardsQuarter(w);
    expect(motionsOf(w, fine.c, 'replaceCeo')).toEqual([]);
    expect(only(w, troubled.c, 'replaceCeo')).toMatchObject({ proposerId: b.id });
    // An independent director judges the same way.
    const boarded = company(w, { directors: 3, ceoSkill: 0 });
    const item = openMotion(w, boarded.c.id, 'replaceCeo', null);
    expect(boarded.directors.map((id) => aiBoardVote(w, item, id))).toEqual(['no', 'no', 'no']);
    boarded.c.distressMonths = 1;
    expect(boarded.directors.map((id) => aiBoardVote(w, item, id))).toContain('yes');
    // And so in a game born with boards (R71): the stars alone are never enough.
    w.pack.params.team.retireSpreadFromDay = null;
    expect(holderFavours(w, fine.c, judge, a.id)).toBe(false);
    expect(holderFavours(w, troubled.c, judge, b.id)).toBe(true);
  });

  it('a game born with boards has no such wait', () => {
    const w = mkWorld(1);
    at(w, '2027-04-01');
    expect(w.pack.params.team.retireSpreadFromDay).toBeNull();
    w.pack.params.team.board.poorCeoStars = 3;
    const failing = company(w, { directors: 3, chair: 0, ceoSkill: 0, over: { distressMonths: 1 } });
    stepBoardsQuarter(w);
    expect(only(w, failing.c, 'replaceCeo')).toMatchObject({ proposerId: null });
  });

  it('draws nothing at random', () => {
    const w = mkWorld(1);
    at(w, '2027-04-01');
    const fund = mkFund(w).id;
    const { c } = company(w, { founderPart: 0.7, holders: [[fund, 0.3]], directors: 3, chair: 0, over: { stage: 'decline', history: months(-10_000_00) } });
    c.ceoPayM = salaryFor(w, c, c.ceoId, 'ceo');
    c.course = 'profit';
    const rng = JSON.stringify(w.rng);
    stepBoardsQuarter(w);
    expect(motionsOf(w, c, 'liquidation')).toHaveLength(1);
    expect(JSON.stringify(w.rng)).toBe(rng);
  });
});

describe('what the player may propose about independents', () => {
  function seated() {
    const w = withPlayer('large');
    const player = w.playerId!;
    at(w, LATER);
    const { c, directors } = company(w, { holders: [[player, 0.1]], directors: 2 });
    return { w, player, c, directors };
  }

  it('lists the two kinds with the others', () => {
    expect(PROPOSABLE_KINDS).toEqual(['replaceCeo', 'dividend', 'seekSale', 'liquidation', 'appointIndependent', 'revokeIndependent']);
  });

  it('themself for a vacant seat, and nobody else', () => {
    const { w, player, c, directors } = seated();
    expect(proposeMotion(w, player, c.id, 'appointIndependent', directors[0]!)).toEqual({ ok: false, error: 'notAllowed' });
    expect(proposeMotion(w, player, c.id, 'appointIndependent')).toEqual({ ok: true });
    expect(only(w, c, 'appointIndependent')).toMatchObject({ body: 'assembly', proposerId: player, payload: { personId: player } });
    expect(proposeMotion(w, player, c.id, 'appointIndependent', player)).toEqual({ ok: false, error: 'alreadyOpen' });
    expect(proposalBlock(w, c.id, player, 'appointIndependent')).toBe('alreadyOpen');
  });

  it('not without a vacancy, nor if they sit already, nor below a tenth', () => {
    const full = seated();
    full.c.board!.size = 2;
    expect(proposeMotion(full.w, full.player, full.c.id, 'appointIndependent')).toEqual({ ok: false, error: 'notAllowed' });
    const sitting = seated();
    sitting.c.board!.seats.push({ personId: sitting.player, kind: 'independent', holderId: null, sinceDay: sitting.w.day });
    addRole(sitting.w, { personId: sitting.player, companyId: sitting.c.id, kind: 'director', area: null, sinceDay: sitting.w.day });
    sitting.c.board!.size = 5;
    expect(proposeMotion(sitting.w, sitting.player, sitting.c.id, 'appointIndependent')).toEqual({ ok: false, error: 'notAllowed' });
    const none = seated();
    none.c.board = null;
    expect(proposeMotion(none.w, none.player, none.c.id, 'appointIndependent')).toEqual({ ok: false, error: 'notAllowed' });
    const small = seated();
    small.c.shares[small.player] = 1;
    expect(proposalBlock(small.w, small.c.id, small.player, 'appointIndependent')).toBe('belowThreshold');
    expect(proposeMotion(small.w, small.player, small.c.id, 'appointIndependent')).toEqual({ ok: false, error: 'notAllowed' });
  });

  it('the revocation of an independent who sits, by name', () => {
    const { w, player, c, directors } = seated();
    expect(proposeMotion(w, player, c.id, 'revokeIndependent')).toEqual({ ok: false, error: 'notAllowed' });
    expect(proposeMotion(w, player, c.id, 'revokeIndependent', c.ceoId)).toEqual({ ok: false, error: 'notAllowed' });
    expect(proposeMotion(w, player, c.id, 'revokeIndependent', directors[1]!)).toEqual({ ok: true });
    expect(only(w, c, 'revokeIndependent')).toMatchObject({ body: 'assembly', proposerId: player, payload: { personId: directors[1] } });
  });
});

describe('why a vote came to nothing', () => {
  it('is kept with it, and read as it was even after the company has ended', () => {
    const w = withPlayer('large');
    const player = w.playerId!;
    at(w, LATER);
    const { c } = company(w, { ceoSkill: 0 });
    const directors = [mkPerson(w).id, mkPerson(w).id];
    mkBoard(w, c, [player, ...directors]);
    const pay = openMotion(w, c.id, 'ceoPay', null, { payM: 5 });
    const chair = openMotion(w, c.id, 'electChair', null, { personId: directors[0]! });
    appointCeo(w, c, null, 'resigned');
    leaveAllPosts(w, directors[0]!, 'resigned');
    const why = () => decisionsView(w, player).recent.map((m) => [m.kind, m.voidWhy]);
    expect(why()).toEqual(expect.arrayContaining([['ceoPay', 'ceoChanged'], ['electChair', 'candidateGone']]));
    // Until the reason was kept, a Chair's vote read "the company ended" while it lived, and a
    // vote on pay did once the company had ended.
    endCompany(w, c.id, 'bankrupt');
    expect(why()).toEqual(expect.arrayContaining([['ceoPay', 'ceoChanged'], ['electChair', 'candidateGone']]));
    expect([pay.status, chair.status]).toEqual(['void', 'void']);
    const sale = company(w, { holders: [[player, 0.2]] }).c;
    const other = openMotion(w, sale.id, 'seekSale', null);
    endCompany(w, sale.id, 'liquidated');
    expect(other).toMatchObject({ status: 'void', voidWhy: 'companyEnded' });
  });
});

describe('what the player is told', () => {
  it('how a vote ended where they sit, and by which body', () => {
    const w = withPlayer('large');
    const player = w.playerId!;
    at(w, LATER);
    const { c } = company(w);
    const directors = [mkPerson(w).id, mkPerson(w).id];
    mkBoard(w, c, [player, ...directors]);
    expect(c.shares[player]).toBeUndefined();
    const m = openMotion(w, c.id, 'ceoPay', null, { payM: 5 });
    for (const id of directors) castVote(w, m.id, id, 'yes');
    castVote(w, m.id, player, 'yes');
    advanceDay(w);
    const told = w.news.filter((n) => n.kind === 'motionResolved');
    expect(told).toMatchObject([{ companyId: c.id, data: { motionId: m.id, motion: 'ceoPay', outcome: 'passed', body: 'board' } }]);
    expect(told[0]!.concernsPlayer).toBe(true);
    expect(newsView(w, player, 0, 10, true, ['motionResolved']).rows[0]!.data).toMatchObject({ body: 'board' });
  });

  it('as a shareholder, how a vote of the board ended, though they had no vote in it', () => {
    const w = withPlayer('large');
    const player = w.playerId!;
    at(w, LATER);
    const { c, directors } = company(w, { directors: 3, holders: [[player, 0.3]] });
    const m = openMotion(w, c.id, 'ceoPay', null, { payM: 5 });
    for (const id of directors.slice(0, 2)) castVote(w, m.id, id, 'yes');
    advanceDay(w);
    expect(w.news.filter((n) => n.kind === 'motionResolved')).toMatchObject([{ data: { motion: 'ceoPay', body: 'board' } }]);
  });
});

describe('a world', () => {
  it('still lives', () => {
    const w = createWorld(loadDataPack(rawFittizioIt), { seed: 2, scale: 0.2 });
    const seen = { dismissed: 0, dividends: 0, rounds: 0, acquisitions: 0 };
    const asked: Record<string, Set<Id>> = { seekSale: new Set(), replaceCeo: new Set(), liquidation: new Set() };
    const decided: Record<string, Set<Id>> = {};
    let read = 0;
    for (let day = 0; day < 3 * 365; day++) {
      advanceDay(w);
      if (day % 30 !== 29) continue;
      expect(checkInvariants(w), `day ${day}`).toEqual([]);
      for (const n of w.news) {
        if (n.id <= read) continue;
        if (n.kind === 'ceoChanged' && n.data.how === 'dismissed') seen.dismissed += 1;
        if (n.kind === 'dividend') seen.dividends += 1;
        if (n.kind === 'roundClosed') seen.rounds += 1;
        if (n.kind === 'acquired') seen.acquisitions += 1;
      }
      read = Math.max(read, ...w.news.map((n) => n.id));
      for (const m of Object.values(w.motions)) {
        if (m.status === 'passed' || m.status === 'rejected') (decided[`${m.body}:${m.kind}`] ??= new Set()).add(m.id);
        const holder = m.proposerId !== null && (w.funds[m.proposerId] !== undefined || w.persons[m.proposerId] !== undefined);
        if (holder) asked[m.kind]?.add(m.id);
      }
    }
    for (const [what, count] of Object.entries(seen)) expect(count, what).toBeGreaterThan(0);
    expect(asked.seekSale!.size).toBeGreaterThan(0);
    expect(asked.replaceCeo!.size).toBeGreaterThan(0);
    // Every matter of a board has been decided by one.
    for (const kind of ['capitalIncrease', 'dividend', 'course', 'ceoPay', 'electChair', 'replaceCeo'] as const) {
      expect(decided[`board:${kind}`]?.size ?? 0, kind).toBeGreaterThan(0);
    }
    expect(decided['assembly:appointIndependent']?.size ?? 0).toBeGreaterThan(0);
    // A board formed since the last meeting has no Chair yet, and a seat may have fallen vacant: just
    // after the next meeting nearly every board is chaired, and most are whole (one director a quarter).
    do advanceDay(w); while (!isQuarterStart(w.day));
    advanceDays(w, 3);
    const boards = Object.values(w.companies).filter((c) => c.board !== null);
    const chaired = boards.filter((c) => c.board!.chairId !== null).length;
    const whole = boards.filter((c) => c.board!.seats.length === c.board!.size).length;
    expect(boards.length).toBeGreaterThan(50);
    // 0.94 since more than half of the shares gives the majority of the seats: where somebody crosses that line others
    // leave, the Chair among them, until the next meeting. Over eight such worlds 0.972 (0.940 to 0.994); it was 0.983.
    expect(chaired / boards.length).toBeGreaterThan(0.93);
    expect(whole / boards.length).toBeGreaterThan(0.9);
    expect(checkInvariants(w)).toEqual([]);
  }, 300_000);
});
