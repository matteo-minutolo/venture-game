/** The board of a company: who has a right to a seat, who sits, who chairs. */
import { readdirSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import {
  boardBlocs, boardSize, directorsOf, grantInvestorRight, hasOutsideHolder, recruitDirector, removeIndependent,
  leaveSeat, seatClaims, seatIndependent, seatOf, setChair, syncBoard, syncBoards, vacateSeats,
} from '../../src/engine/board';
import { issueShares, stake, transferShares } from '../../src/engine/captable';
import { loadDataPack } from '../../src/engine/datapack';
import { fameOf } from '../../src/engine/fame';
import { checkInvariants } from '../../src/engine/invariants';
import { totalCash, transfer } from '../../src/engine/ledger';
import { foundCompany } from '../../src/engine/lifecycle';
import { executeIpo, tradeListed } from '../../src/engine/listed';
import { executeAcquisition } from '../../src/engine/mna';
import { settleDeath } from '../../src/engine/people';
import { attentionOf, rolesOf } from '../../src/engine/roles';
import { commit, openRound, stepRoundsDay } from '../../src/engine/rounds';
import { deserialize } from '../../src/engine/save';
import { appointCeo, leaveAllPosts, refillTalent } from '../../src/engine/team';
import { advanceDay, advanceDays, buryDead } from '../../src/engine/tick';
import { PUBLIC, WORLD } from '../../src/engine/types';
import type { Company, Id, MonthPoint, Person, World } from '../../src/engine/types';
import { trueValuation } from '../../src/engine/valuation';
import { createWorld } from '../../src/engine/worldgen';
import { mkBoard, mkCompany, mkFund, mkPerson, mkWorld, withPlayer } from './helpers';

const TOTAL = 100_000;

/** A company led by a new person who founded it with `part` of `TOTAL` shares (none if 0). */
function founded(w: World, part = 1, overrides: Partial<Company> = {}): { c: Company; founder: Person } {
  const founder = mkPerson(w);
  const c = mkCompany(w, { ceoId: founder.id, ...overrides });
  if (part > 0) issueShares(w, c.id, founder.id, Math.round(part * TOTAL));
  return { c, founder };
}

/** Gives a holder who came later that part of `TOTAL`. */
function sell(w: World, c: Company, holderId: Id, part: number): void {
  w.day += 1;
  issueShares(w, c.id, holderId, Math.round(part * TOTAL));
}

const holdersOfSeats = (c: Company) => c.board!.seats.map((seat) => seat.holderId);
const seatsIn = (c: Company, holderId: Id) => c.board!.seats.filter((seat) => seat.holderId === holderId);
const overTheLimit = (w: World) =>
  Object.keys(w.roles).map(Number).filter((id) => id !== w.playerId && attentionOf(w, id) > 100);

describe('who has a board', () => {
  it('a company of founders alone has no board', () => {
    const w = mkWorld(1);
    const { c } = founded(w, 0.6);
    issueShares(w, c.id, mkPerson(w).id, 40_000);
    expect(hasOutsideHolder(w, c)).toBe(false);
    expect(syncBoard(w, c)).toBe(false);
    expect(syncBoard(w, c, { direct: true })).toBe(false);
    expect(c.board).toBeNull();
    expect(directorsOf(c)).toEqual([]);
    expect(boardBlocs(w, c)).toEqual({ size: 0, founders: 0, investors: 0, independent: 0, vacant: 0, majority: 'none' });
  });

  it('the first outside shareholder brings one, for life', () => {
    const w = mkWorld(1);
    const { c, founder } = founded(w, 0.9);
    const fund = mkFund(w);
    sell(w, c, fund.id, 0.1);
    expect(hasOutsideHolder(w, c)).toBe(true);
    expect(syncBoard(w, c)).toBe(true);
    expect(c.board).not.toBeNull();
    // Four seats are the founder's by right: one more than a company so young would have.
    expect(c.board!.size).toBe(4);
    transferShares(w, c.id, fund.id, founder.id, 10_000);
    expect(hasOutsideHolder(w, c)).toBe(false);
    syncBoard(w, c);
    expect(c.board).not.toBeNull();
    expect(checkInvariants(w)).toEqual([]);
  });

  it('the public is an outside shareholder too', () => {
    const w = mkWorld(1);
    const { c } = founded(w, 0.7, { stage: 'mature', listed: true, price: 10_00 });
    sell(w, c, PUBLIC, 0.3);
    expect(hasOutsideHolder(w, c)).toBe(true);
    // The public has no seat, however much it holds.
    expect(seatClaims(w, c).map((claim) => claim.holderId)).toEqual([c.ceoId, c.ceoId, c.ceoId, c.ceoId]);
  });
});

describe('rights to a seat', () => {
  it('gives a seat for every 20%', () => {
    const w = mkWorld(1);
    const { c, founder } = founded(w, 0.55);
    const [second, third, fourth] = [mkFund(w), mkFund(w), mkFund(w)];
    sell(w, c, second.id, 0.25);
    sell(w, c, third.id, 0.12);
    sell(w, c, fourth.id, 0.08);
    const claims = seatClaims(w, c);
    expect(claims.map((claim) => claim.holderId)).toEqual([founder.id, founder.id, second.id]);
    expect(claims.map((claim) => claim.kind)).toEqual(['stake', 'stake', 'stake']);
    // The second seat of a holder ranks as half the stake.
    expect(claims.map((claim) => claim.priority)).toEqual([0.55, 0.275, 0.25]);
  });

  it('counts exact multiples of 20% in full', () => {
    const w = mkWorld(1);
    const { c, founder } = founded(w, 0.6);
    sell(w, c, mkFund(w).id, 0.4);
    expect(seatClaims(w, c).filter((claim) => claim.holderId === founder.id)).toHaveLength(3);
    expect(seatClaims(w, c)).toHaveLength(5);
  });

  it('an investor seat is protected while half the shares are kept', () => {
    const w = mkWorld(1);
    const { c, founder } = founded(w, 0.99);
    const fund = mkFund(w);
    sell(w, c, fund.id, 0.01);
    grantInvestorRight(w, c, fund.id, 77, 1_000);
    expect(c.board!.investorRights).toEqual([{ holderId: fund.id, roundId: 77, shares: 1_000, sinceDay: w.day }]);
    const ofFund = () => seatClaims(w, c).filter((claim) => claim.holderId === fund.id);
    expect(ofFund()).toEqual([{ holderId: fund.id, kind: 'investor', priority: 0.01 }]);
    transferShares(w, c.id, fund.id, founder.id, 400);
    expect(ofFund()).toHaveLength(1);
    syncBoard(w, c);
    expect(seatsIn(c, fund.id).map((seat) => seat.kind)).toEqual(['investor']);
    expect(c.board!.investorRights).toHaveLength(1);
    transferShares(w, c.id, fund.id, founder.id, 101);
    expect(c.shares[fund.id]).toBe(499);
    expect(ofFund()).toEqual([]);
    syncBoard(w, c);
    expect(c.board!.investorRights).toEqual([]);
    expect(seatsIn(c, fund.id)).toEqual([]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('a right and a stake of 20% make one seat, not two', () => {
    const w = mkWorld(1);
    const { c } = founded(w, 0.7);
    const fund = mkFund(w);
    sell(w, c, fund.id, 0.3);
    grantInvestorRight(w, c, fund.id, 77, 30_000);
    expect(seatClaims(w, c).filter((claim) => claim.holderId === fund.id))
      .toEqual([{ holderId: fund.id, kind: 'stake', priority: 0.3 }]);
  });

  it('investors can outnumber a founder who has half of the shares, not one who has more', () => {
    const build = (part: number) => {
      const w = mkWorld(1);
      const { c, founder } = founded(w, part, { stage: 'seed' });
      const funds = [mkFund(w), mkFund(w), mkFund(w)];
      for (const fund of funds) {
        sell(w, c, fund.id, 0.15);
        grantInvestorRight(w, c, fund.id, fund.id, 15_000);
      }
      sell(w, c, mkFund(w).id, 0.55 - part);
      expect(w.pack.params.team.board.sizeByStage.seed).toBe(3);
      syncBoard(w, c);
      expect(checkInvariants(w)).toEqual([]);
      expect(stake(w, c.id, founder.id)).toBeCloseTo(part, 9);
      return boardBlocs(w, c);
    };
    expect(build(0.5)).toEqual({ size: 5, founders: 2, investors: 3, independent: 0, vacant: 0, majority: 'investors' });
    // The board grows until the three protected seats stay beside a majority: four of seven.
    expect(build(0.51)).toEqual({ size: 7, founders: 4, investors: 3, independent: 0, vacant: 0, majority: 'founders' });
  });

  it('grows to seven and no further: larger stakes first', () => {
    const w = mkWorld(1);
    const { c, founder } = founded(w, 0.4);
    const funds = Array.from({ length: 8 }, () => mkFund(w));
    for (const fund of funds) {
      sell(w, c, fund.id, 0.075);
      grantInvestorRight(w, c, fund.id, fund.id, 7_500);
    }
    expect(seatClaims(w, c)).toHaveLength(10);
    expect(boardSize(w, c, 10)).toBe(7);
    syncBoard(w, c);
    expect(c.board!.size).toBe(7);
    expect(seatsIn(c, founder.id)).toHaveLength(2);
    expect(funds.map((fund) => seatsIn(c, fund.id).length)).toEqual([1, 1, 1, 1, 1, 0, 0, 0]);
    // Those left out keep their right: it counts again when there is room.
    expect(c.board!.investorRights).toHaveLength(8);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('is as large as the stage says, between three and the largest', () => {
    const w = mkWorld(1);
    const { sizeByStage, maxSize } = w.pack.params.team.board;
    const { c } = founded(w, 1);
    for (const stage of ['idea', 'seed', 'early', 'growth', 'mature', 'decline'] as const) {
      c.stage = stage;
      expect(boardSize(w, c, 0)).toBe(sizeByStage[stage]);
      expect(boardSize(w, c, 99)).toBe(maxSize);
    }
    c.stage = 'seed';
    expect(boardSize(w, c, 4)).toBe(4);
  });
});

describe('who sits', () => {
  it('a fund sits through a delegate, a person sits themself', () => {
    const w = mkWorld(1);
    const { c, founder } = founded(w, 0.5);
    const fund = mkFund(w);
    const angel = mkPerson(w);
    sell(w, c, fund.id, 0.25);
    sell(w, c, angel.id, 0.25);
    syncBoard(w, c);
    const [ofFund] = seatsIn(c, fund.id);
    expect(ofFund!.holderId).toBe(fund.id);
    expect(w.persons[ofFund!.personId]).toBeDefined();
    expect(ofFund!.personId).not.toBe(fund.id);
    // The founder has two seats: their own and a delegate's.
    const ofFounder = seatsIn(c, founder.id);
    expect(ofFounder).toHaveLength(2);
    expect(ofFounder[0]!.personId).toBe(founder.id);
    expect(ofFounder[1]!.personId).not.toBe(founder.id);
    expect(seatsIn(c, angel.id).map((seat) => seat.personId)).toEqual([angel.id]);
    expect(seatOf(c, angel.id)).toMatchObject({ kind: 'stake', holderId: angel.id, sinceDay: w.day });
    expect(seatOf(c, 123_456)).toBeNull();
    expect(new Set(directorsOf(c)).size).toBe(4);
    expect(rolesOf(w, angel.id)).toEqual([{ personId: angel.id, companyId: c.id, kind: 'director', area: null, sinceDay: w.day }]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('a founder CEO with no team keeps their seat', () => {
    const w = mkWorld(1);
    const { c, founder } = founded(w, 0.6);
    sell(w, c, mkFund(w).id, 0.4);
    expect(attentionOf(w, founder.id)).toBe(100);
    syncBoard(w, c);
    expect(seatOf(c, founder.id)).toMatchObject({ holderId: founder.id, kind: 'stake' });
    expect(attentionOf(w, founder.id)).toBe(100);
    expect(overTheLimit(w)).toEqual([]);
  });

  it('who is at the limit sends a delegate', () => {
    const w = mkWorld(1);
    const { c } = founded(w, 0.6);
    const busy = founded(w, 1).founder;
    expect(attentionOf(w, busy.id)).toBe(100);
    sell(w, c, busy.id, 0.4);
    syncBoard(w, c);
    const seats = seatsIn(c, busy.id);
    expect(seats).toHaveLength(2);
    for (const seat of seats) expect(seat.personId).not.toBe(busy.id);
    expect(overTheLimit(w)).toEqual([]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('takes the most famous of those it looks at, never somebody who sits there or cannot', () => {
    const w = mkWorld(1);
    const { c } = founded(w, 0.5);
    sell(w, c, mkFund(w).id, 0.5);
    const known = [0.2, 0.9, 0.6].map((repIndustry) => mkPerson(w, { repIndustry }));
    // Somebody with no time left, however famous.
    const busy = founded(w, 1).founder;
    busy.repIndustry = 1;
    syncBoard(w, c);
    w.talent = [...known.map((p) => p.id), busy.id].sort((a, b) => a - b);
    const first = recruitDirector(w, c);
    expect(first).toBe(known[1]!.id);
    expect(seatIndependent(w, c, first)).toBe(false); // no vacancy: four seats by right fill a board of four
    c.board!.size = 6;
    expect(seatIndependent(w, c, first)).toBe(true);
    expect(recruitDirector(w, c)).toBe(known[2]!.id);
    expect(seatIndependent(w, c, known[2]!.id)).toBe(true);
    expect(seatIndependent(w, c, known[0]!.id)).toBe(false);
    // Nobody of the pool is left who could: somebody new comes.
    w.talent = [busy.id];
    const fresh = recruitDirector(w, c);
    expect(w.persons[fresh]).toBeDefined();
    expect([busy.id, ...known.map((p) => p.id)]).not.toContain(fresh);
  });

  describe('nobody run by the game is sent to more than a few boards', () => {
    /** Somebody open to a post, the most famous there is, who sits on `seats` boards already; and a company with a vacancy. */
    function withSeats(seats: number, w = mkWorld(1)) {
      const star = mkPerson(w, { repIndustry: 1 });
      for (let i = 0; i < seats; i++) mkBoard(w, founded(w, 1).c, [star.id], i === 0 ? star.id : undefined);
      const { c } = founded(w, 0.1, { stage: 'growth' });
      sell(w, c, PUBLIC, 0.9);
      syncBoard(w, c);
      const plain = mkPerson(w, { repIndustry: 0.2 });
      w.talent = [star.id, plain.id].sort((a, b) => a - b);
      return { w, c, star, plain };
    }

    it('the limit is in the data pack, and is five', () => {
      expect(mkWorld(1).pack.params.team.board.maxSeats).toBe(5);
    });

    it('whoever sits on five, chairs included, is not looked at for a sixth, however famous', () => {
      const few = withSeats(4);
      expect(recruitDirector(few.w, few.c)).toBe(few.star.id);
      const { w, c, star, plain } = withSeats(5);
      // Far from the limit of attention: it is the seats that are too many.
      expect(attentionOf(w, star.id)).toBe(30);
      expect(recruitDirector(w, c)).toBe(plain.id);
      w.talent = [star.id];
      expect(recruitDirector(w, c)).not.toBe(star.id);
      expect(seatIndependent(w, c, star.id)).toBe(false);
      expect(seatIndependent(w, c, plain.id)).toBe(true);
      w.pack.params.team.board.maxSeats = 6;
      expect(recruitDirector(w, c)).toBe(star.id);
      expect(seatIndependent(w, c, star.id)).toBe(true);
      expect(checkInvariants(w)).toEqual([]);
    });

    it('a holder sits in their own right however many boards they are on', () => {
      const { w, c, star } = withSeats(5);
      issueShares(w, c.id, star.id, 100_000);
      syncBoard(w, c);
      expect(seatOf(c, star.id)).toMatchObject({ kind: 'stake', holderId: star.id });
      expect(rolesOf(w, star.id)).toHaveLength(6);
      // The seats beyond their own are for delegates, and they are not theirs to fill.
      expect(seatsIn(c, star.id).filter((seat) => seat.personId !== star.id).length).toBeGreaterThan(0);
      expect(checkInvariants(w)).toEqual([]);
    });

    it('the player takes as many seats as they like', () => {
      const w = withPlayer('medium');
      const player = w.playerId!;
      for (let i = 0; i < 5; i++) mkBoard(w, founded(w, 1).c, [player]);
      const { c } = founded(w, 0.1, { stage: 'growth' });
      sell(w, c, PUBLIC, 0.9);
      syncBoard(w, c);
      expect(seatIndependent(w, c, player)).toBe(true);
      expect(checkInvariants(w)).toEqual([]);
    });

    it('the health check of a world tells of somebody sent to too many', () => {
      const { w, c, star } = withSeats(5);
      mkBoard(w, c, [star.id]);
      expect(checkInvariants(w).join('\n')).toMatch(new RegExp(`roles of ${star.id}: sits on 6 boards by no right of their own`));
    });

    it('in a new world nobody is sent to more than five boards', () => {
      const w = createWorld(loadDataPack(rawFittizioIt), { seed: 6, scale: 0.2 });
      const sent: Record<Id, number> = {};
      for (const c of Object.values(w.companies)) {
        for (const seat of c.board?.seats ?? []) {
          if (seat.holderId !== seat.personId) sent[seat.personId] = (sent[seat.personId] ?? 0) + 1;
        }
      }
      expect(Math.max(...Object.values(sent))).toBe(5);
      expect(checkInvariants(w)).toEqual([]);
    }, 30_000);
  });

  it('fills the rest with independents, directly at creation', () => {
    const w = mkWorld(1);
    const { c } = founded(w, 0.1, { stage: 'mature', listed: true, price: 10_00 });
    sell(w, c, PUBLIC, 0.9);
    expect(syncBoard(w, c, { direct: true })).toBe(true);
    const { size, seats, chairId } = c.board!;
    expect(size).toBe(w.pack.params.team.board.sizeByStage.mature);
    expect(seats).toHaveLength(size);
    expect(seats.every((seat) => seat.kind === 'independent' && seat.holderId === null)).toBe(true);
    expect(directorsOf(c)).toContain(chairId);
    // The most famous of them who has the time.
    const most = Math.max(...directorsOf(c).map((id) => fameOf(w, id)));
    expect(fameOf(w, chairId)).toBe(most);
    expect(rolesOf(w, chairId!).map((r) => r.kind)).toEqual(['chair']);
    expect(boardBlocs(w, c)).toMatchObject({ independent: size, vacant: 0, majority: 'none' });
    expect(checkInvariants(w)).toEqual([]);
    // Again: nothing to do.
    expect(syncBoard(w, c, { direct: true })).toBe(false);
  });

  it('without direct appointment the seats stay vacant', () => {
    const w = mkWorld(1);
    const { c, founder } = founded(w, 0.3, { stage: 'growth' });
    sell(w, c, PUBLIC, 0.7);
    syncBoard(w, c);
    const { size, seats, chairId } = c.board!;
    expect(size).toBe(5);
    expect(holdersOfSeats(c)).toEqual([founder.id]);
    expect(seats.length).toBeLessThan(size);
    expect(boardBlocs(w, c).vacant).toBe(size - seats.length);
    expect(chairId).toBeNull();
    expect(checkInvariants(w)).toEqual([]);
  });

  it('independents make room for seats by right, the newest first and the Chair last', () => {
    const w = mkWorld(1);
    const { c } = founded(w, 0.1);
    const fund = mkFund(w);
    sell(w, c, fund.id, 0.5);
    sell(w, c, PUBLIC, 0.4);
    c.board = { size: 3, seats: [], chairId: null, chairSinceDay: null, investorRights: [] };
    const [old, mid, late] = [mkPerson(w), mkPerson(w), mkPerson(w)];
    for (const p of [old, mid, late]) {
      w.day += 1;
      expect(seatIndependent(w, c, p.id)).toBe(true);
    }
    expect(seatIndependent(w, c, mkPerson(w).id)).toBe(false);
    expect(setChair(w, c, late.id)).toBe(true);
    // The fund has two seats by right: one independent stays, and it is the Chair, though the newest.
    syncBoard(w, c);
    expect(c.board.seats.filter((seat) => seat.kind === 'independent').map((seat) => seat.personId)).toEqual([late.id]);
    expect(seatsIn(c, fund.id)).toHaveLength(2);
    expect(c.board.chairId).toBe(late.id);
    expect(rolesOf(w, old.id)).toEqual([]);
    expect(rolesOf(w, mid.id)).toEqual([]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('among independents who do not chair the newest goes first, and the Chair only when no other is left', () => {
    const w = mkWorld(1);
    const { c, founder } = founded(w, 0.1);
    const fund = mkFund(w);
    sell(w, c, fund.id, 0.3);
    sell(w, c, PUBLIC, 0.6);
    c.board = { size: 3, seats: [], chairId: null, chairSinceDay: null, investorRights: [] };
    const [old, mid, late] = [mkPerson(w), mkPerson(w), mkPerson(w)];
    for (const p of [old, mid, late]) {
      w.day += 1;
      expect(seatIndependent(w, c, p.id)).toBe(true);
    }
    expect(setChair(w, c, mid.id)).toBe(true);
    const independents = () => c.board!.seats.filter((seat) => seat.kind === 'independent').map((seat) => seat.personId);
    syncBoard(w, c);
    expect(independents()).toEqual([old.id, mid.id]);
    transferShares(w, c.id, PUBLIC, fund.id, 20_000);
    syncBoard(w, c);
    expect(independents()).toEqual([mid.id]);
    expect(c.board.chairId).toBe(mid.id);
    transferShares(w, c.id, PUBLIC, founder.id, 10_000);
    syncBoard(w, c);
    expect(independents()).toEqual([]);
    expect(c.board.chairId).toBeNull();
    expect(checkInvariants(w)).toEqual([]);
  });

  it('a seat by right goes when the right does, the delegate\'s before the holder\'s own', () => {
    const w = mkWorld(1);
    const { c, founder } = founded(w, 0.5);
    const angel = mkPerson(w);
    sell(w, c, angel.id, 0.5);
    syncBoard(w, c);
    expect(seatsIn(c, angel.id)).toHaveLength(2);
    const delegate = seatsIn(c, angel.id)[1]!.personId;
    transferShares(w, c.id, angel.id, founder.id, 20_000);
    expect(syncBoard(w, c)).toBe(true);
    expect(seatsIn(c, angel.id).map((seat) => seat.personId)).toEqual([angel.id]);
    expect(rolesOf(w, delegate)).toEqual([]);
    expect(seatsIn(c, founder.id)).toHaveLength(3);
    expect(c.board!.size).toBe(4);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('removes an independent, and nobody else', () => {
    const w = mkWorld(1);
    const { c, founder } = founded(w, 0.5);
    sell(w, c, PUBLIC, 0.5);
    syncBoard(w, c, { direct: true });
    const independent = c.board!.seats.find((seat) => seat.kind === 'independent')!.personId;
    expect(removeIndependent(w, c, founder.id)).toBe(false);
    expect(removeIndependent(w, c, independent)).toBe(true);
    expect(removeIndependent(w, c, independent)).toBe(false);
    expect(directorsOf(c)).not.toContain(independent);
    expect(checkInvariants(w)).toEqual([]);
  });
});

describe('the Chair', () => {
  /** A board of five: the founder who leads the company alone, a delegate, three independents. */
  function chaired(w: World): { c: Company; founder: Person } {
    const { c, founder } = founded(w, 0.4, { stage: 'growth' });
    sell(w, c, PUBLIC, 0.6);
    syncBoard(w, c, { direct: true });
    return { c, founder };
  }

  it('is a director, and the post takes the place of the plain seat', () => {
    const w = mkWorld(1);
    const { c } = chaired(w);
    const first = c.board!.chairId!;
    const other = directorsOf(c).find((id) => id !== first && id !== c.ceoId)!;
    expect(setChair(w, c, 123_456)).toBe(false);
    expect(setChair(w, c, first)).toBe(false);
    expect(setChair(w, c, other)).toBe(true);
    expect(c.board!.chairId).toBe(other);
    const { sinceDay } = seatOf(c, other)!;
    expect(rolesOf(w, other)).toEqual([{ personId: other, companyId: c.id, kind: 'chair', area: null, sinceDay }]);
    expect(rolesOf(w, first).map((r) => r.kind)).toEqual(['director']);
    expect(attentionOf(w, other)).toBe(10);
    expect(attentionOf(w, first)).toBe(5);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('is dated apart from the seat: the day they came to the chair, and no day without one', () => {
    const w = mkWorld(1);
    const { c } = chaired(w);
    const first = c.board!.chairId!;
    const started = w.day;
    expect(c.board!.chairSinceDay).toBe(started);
    w.day += 400;
    expect(c.board!.chairSinceDay).toBe(started);
    const other = directorsOf(c).find((id) => id !== first && id !== c.ceoId)!;
    expect(setChair(w, c, other)).toBe(true);
    expect([c.board!.chairSinceDay, seatOf(c, other)!.sinceDay]).toEqual([started + 400, started]);
    leaveSeat(w, c, other);
    expect(c.board).toMatchObject({ chairId: null, chairSinceDay: null });
    expect(checkInvariants(w)).toEqual([]);
  });

  it('is never somebody without the ten points it costs', () => {
    const w = mkWorld(1);
    const { c, founder } = chaired(w);
    // Leading the company alone takes all the founder has: the seat is free, the chair is not.
    expect(attentionOf(w, founder.id)).toBe(100);
    expect(c.board!.chairId).not.toBe(founder.id);
    expect(setChair(w, c, founder.id)).toBe(false);
    // With 95 points and a plain seat that costs 5 of them, the chair is within reach: 5 are given back.
    const busy = mkPerson(w);
    const elsewhere = mkCompany(w, { ceoId: busy.id });
    for (const area of ['finance', 'operations', 'commercial'] as const) {
      const exec = mkPerson(w);
      elsewhere.execs[area] = { personId: exec.id, sinceDay: w.day, salaryM: 0 };
      w.roles[exec.id] = [{ personId: exec.id, companyId: elsewhere.id, kind: 'cLevel', area, sinceDay: w.day }];
    }
    expect(attentionOf(w, busy.id)).toBe(70);
    c.board!.size += 1;
    expect(seatIndependent(w, c, busy.id)).toBe(true);
    const more = mkCompany(w, { ceoId: mkPerson(w).id, board: { size: 3, seats: [], chairId: null, chairSinceDay: null, investorRights: [] } });
    expect(seatIndependent(w, more, busy.id)).toBe(true);
    expect(setChair(w, more, busy.id)).toBe(true);
    expect(attentionOf(w, busy.id)).toBe(85);
    const third = mkCompany(w, { ceoId: mkPerson(w).id, board: { size: 3, seats: [], chairId: null, chairSinceDay: null, investorRights: [] } });
    expect(seatIndependent(w, third, busy.id)).toBe(true);
    expect(setChair(w, third, busy.id)).toBe(true);
    expect(attentionOf(w, busy.id)).toBe(95);
    expect(setChair(w, c, busy.id)).toBe(true);
    expect(attentionOf(w, busy.id)).toBe(100);
    expect(overTheLimit(w)).toEqual([]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('a director who dies leaves the seat, the Chair too', () => {
    const w = mkWorld(1);
    const { c } = chaired(w);
    const chair = c.board!.chairId!;
    w.persons[chair]!.deathDay = w.day;
    settleDeath(w, chair);
    leaveAllPosts(w, chair, 'died');
    expect(directorsOf(c)).not.toContain(chair);
    expect(c.board!.chairId).toBeNull();
    expect(rolesOf(w, chair)).toEqual([]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('leaves every seat at once, on every board', () => {
    const w = mkWorld(1);
    const a = chaired(w).c;
    const b = chaired(w).c;
    const chair = a.board!.chairId!;
    b.board!.size += 1;
    expect(seatIndependent(w, b, chair)).toBe(true);
    vacateSeats(w, chair);
    expect(directorsOf(a)).not.toContain(chair);
    expect(directorsOf(b)).not.toContain(chair);
    expect(a.board!.chairId).toBeNull();
    expect(b.board!.chairId).not.toBeNull();
    expect(rolesOf(w, chair)).toEqual([]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('a holder who dies is followed on the board by the heir, the same day', () => {
    const w = mkWorld(1);
    const { c, founder } = founded(w, 0.6);
    const angel = mkPerson(w, { familyId: 5 });
    const heir = mkPerson(w, { familyId: 5 }).id;
    sell(w, c, angel.id, 0.4);
    syncBoard(w, c);
    expect(seatsIn(c, angel.id).map((seat) => seat.personId === angel.id)).toEqual([true, false]);
    angel.deathDay = w.day;
    buryDead(w, angel.id);
    expect(seatsIn(c, angel.id)).toEqual([]);
    expect(rolesOf(w, angel.id)).toEqual([]);
    expect(c.shares[heir]).toBe(40_000);
    expect(seatsIn(c, founder.id)).toHaveLength(3);
    // One they sit in themself, and somebody for them in the other.
    expect(seatsIn(c, heir).map((seat) => seat.personId === heir).sort()).toEqual([false, true]);
    expect(c.board!.seats).toHaveLength(5);
    expect(checkInvariants(w)).toEqual([]);
  });
});

describe('the player', () => {
  it('tells the player when a seat is won or lost', () => {
    const w = withPlayer('medium');
    const player = w.playerId!;
    const { c } = founded(w, 0.6);
    const fund = mkFund(w);
    sell(w, c, fund.id, 0.21);
    sell(w, c, player, 0.19);
    const told = () => w.news.filter((n) => n.kind === 'seatChanged');
    syncBoard(w, c);
    expect(told()).toEqual([]);
    expect(seatOf(c, player)).toBeNull();
    transferShares(w, c.id, fund.id, player, 2_000);
    syncBoard(w, c);
    expect(told()).toHaveLength(1);
    expect(told()[0]).toMatchObject({ companyId: c.id, concernsPlayer: true, data: { change: 'gained', seats: 1 } });
    // The player sits themself, whatever else they do.
    expect(seatOf(c, player)).toMatchObject({ kind: 'stake', holderId: player });
    syncBoard(w, c);
    expect(told()).toHaveLength(1);
    // Lost on the same day: the day ends as it began, and there is nothing to tell.
    transferShares(w, c.id, player, fund.id, 2_000);
    syncBoard(w, c);
    expect(told()).toEqual([]);
    transferShares(w, c.id, fund.id, player, 2_000);
    syncBoard(w, c);
    expect(told()).toHaveLength(1);
    // Lost on a later day: told.
    w.day += 1;
    transferShares(w, c.id, player, fund.id, 2_000);
    syncBoard(w, c);
    expect(told()).toHaveLength(2);
    expect(told()[1]).toMatchObject({ companyId: c.id, concernsPlayer: true, data: { change: 'lost', seats: 0 } });
    expect(seatOf(c, player)).toBeNull();
    expect(checkInvariants(w)).toEqual([]);
  });

  it('sits themself for the first seat and sends delegates for the others; is told even with no share left', () => {
    const w = withPlayer('medium');
    const player = w.playerId!;
    const { c, founder } = founded(w, 0.55);
    sell(w, c, player, 0.45);
    syncBoard(w, c);
    expect(seatsIn(c, player).map((seat) => seat.personId === player)).toEqual([true, false]);
    expect(w.news.filter((n) => n.kind === 'seatChanged').at(-1)!.data).toMatchObject({ change: 'gained', seats: 2 });
    w.day += 1;
    transferShares(w, c.id, player, founder.id, 45_000);
    syncBoard(w, c);
    const last = w.news.filter((n) => n.kind === 'seatChanged').at(-1)!;
    expect(last).toMatchObject({ concernsPlayer: true, data: { change: 'lost', seats: 0 } });
    expect(rolesOf(w, player)).toEqual([]);
  });
});

describe('what a board does not touch', () => {
  it('moves no price that day', () => {
    const w = mkWorld(1);
    const history = Array.from({ length: 24 }, (_, i): MonthPoint => ({
      day: w.day - 30 * (24 - i), revenue: 50_000_00, profit: 5_000_00, cash: 0, valuation: 0,
    }));
    const young = founded(w, 0.5, { stage: 'early', revenueM: 50_000_00, employees: 5, history: [...history], nameFactor: 1.3 }).c;
    const listed = founded(w, 0.5, {
      stage: 'mature', listed: true, price: 12_34, marketView: 1.1, revenueM: 50_000_00, employees: 5, history: [...history],
    }).c;
    for (const c of [young, listed]) {
      sell(w, c, c.listed ? PUBLIC : mkFund(w).id, 0.5);
      const beliefs = () => ({ value: trueValuation(w, c), nameFactor: c.nameFactor, marketView: c.marketView, maturity: c.maturity, price: c.price });
      const before = beliefs();
      syncBoard(w, c, { direct: true });
      expect(c.board!.chairId).not.toBeNull();
      expect(beliefs()).toEqual(before);
      // A famous Chair, another Chair, a director gone, a new CEO chosen by the Chair: nothing either.
      const famous = mkPerson(w, { repIndustry: 1 });
      c.board!.size = c.board!.seats.length + 1;
      seatIndependent(w, c, famous.id);
      expect(setChair(w, c, famous.id)).toBe(true);
      expect(beliefs()).toEqual(before);
      vacateSeats(w, famous.id);
      appointCeo(w, c, null, 'resigned');
      syncBoard(w, c, { direct: true });
      expect(beliefs()).toEqual(before);
    }
  });

  it('draws the same people from the same seed', () => {
    const run = () => {
      const w = createWorld(loadDataPack(rawFittizioIt), { seed: 11, scale: 0.05 });
      advanceDays(w, 120);
      return JSON.stringify(w);
    };
    expect(run()).toBe(run());
  }, 30_000);
});

describe('the board follows the shares at once', () => {
  const give = (w: World, holderId: Id, cash: number) => transfer(w, WORLD, holderId, cash, 'seed');

  it('when a round closes', () => {
    const w = mkWorld(1);
    const { c, founder } = founded(w, 1);
    give(w, c.id, 1_000_000_00);
    const fund = mkFund(w);
    give(w, fund.id, 5_000_000_00);
    w.day += 1;
    const round = openRound(w, c.id, 1_000_000_00);
    expect(commit(w, round.id, fund.id, round.targetAmount)).toBe('ok');
    expect(c.board).toBeNull();
    w.day = round.closesDay;
    stepRoundsDay(w, (company) => syncBoard(w, company));
    expect(round.status).toBe('closed');
    expect(c.shares[fund.id]).toBeGreaterThan(0);
    expect(c.board).not.toBeNull();
    expect(seatOf(c, founder.id)).not.toBeNull();
    expect(checkInvariants(w)).toEqual([]);
    // And through the day of the world, which is how rounds close in a game.
    const again = openRound(w, c.id, 1_000_000_00);
    commit(w, again.id, fund.id, again.targetAmount);
    const before = stake(w, c.id, founder.id);
    advanceDays(w, again.closesDay - w.day);
    expect(again.status).toBe('closed');
    expect(stake(w, c.id, founder.id)).toBeLessThan(before);
    expect(seatsIn(c, founder.id)).toHaveLength(seatClaims(w, c).filter((claim) => claim.holderId === founder.id).length);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('a round that fails changes nothing', () => {
    const w = mkWorld(1);
    const { c } = founded(w, 1);
    w.day += 1;
    const round = openRound(w, c.id, 1_000_000_00);
    w.day = round.closesDay;
    let told = 0;
    stepRoundsDay(w, () => (told += 1));
    expect(round.status).toBe('failed');
    expect(told).toBe(0);
    expect(c.board).toBeNull();
  });

  it('when the company is listed', () => {
    const w = mkWorld(1);
    const { c, founder } = founded(w, 1, { stage: 'mature', revenueM: 1_000_000_00 });
    give(w, c.id, 1_000_000_00);
    w.day += 1;
    executeIpo(w, c.id);
    expect(c.board).not.toBeNull();
    expect(seatsIn(c, founder.id).length).toBe(seatClaims(w, c).length);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('when a fund buys everybody out', () => {
    const w = mkWorld(1);
    const { c, founder } = founded(w, 0.6, { revenueM: 10_000_00 });
    const angel = mkPerson(w);
    sell(w, c, angel.id, 0.4);
    syncBoard(w, c, { direct: true });
    expect(seatOf(c, founder.id)).not.toBeNull();
    const fund = mkFund(w);
    give(w, fund.id, 1_000_000_000_00);
    expect(executeAcquisition(w, c.id, fund.id, 10_00)).toBe(true);
    expect(c.shares).toEqual({ [fund.id]: TOTAL });
    // Every seat is the fund's: five by right, held by its delegates.
    expect(holdersOfSeats(c)).toEqual([fund.id, fund.id, fund.id, fund.id, fund.id]);
    expect(rolesOf(w, angel.id)).toEqual([]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('when a company that held shares of another is absorbed', () => {
    const w = mkWorld(1);
    const { c } = founded(w, 0.6);
    const target = founded(w, 1, { revenueM: 10_000_00 }).c;
    const buyer = founded(w, 1, { stage: 'mature', revenueM: 100_000_00 }).c;
    give(w, buyer.id, 1_000_000_000_00);
    sell(w, c, target.id, 0.4);
    syncBoard(w, c);
    expect(seatsIn(c, target.id)).toHaveLength(2);
    expect(executeAcquisition(w, target.id, buyer.id, 10_00)).toBe(true);
    expect(seatsIn(c, target.id)).toEqual([]);
    expect(seatsIn(c, buyer.id)).toHaveLength(2);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('when the player trades listed shares', () => {
    const w = withPlayer('large');
    const player = w.playerId!;
    const { c } = founded(w, 0.3, { stage: 'mature', listed: true, price: 1_00 });
    sell(w, c, PUBLIC, 0.7);
    syncBoard(w, c, { direct: true });
    w.pack.params.listedDailyVolumeCap = 1;
    expect(tradeListed(w, player, c.id, 'buy', 21_000)).toBe('ok');
    expect(seatOf(c, player)).toMatchObject({ kind: 'stake', holderId: player });
    // One independent made room.
    expect(c.board!.seats).toHaveLength(c.board!.size);
    expect(checkInvariants(w)).toEqual([]);
    w.tradedToday = {};
    w.day += 1;
    expect(tradeListed(w, player, c.id, 'sell', 2_000)).toBe('ok');
    expect(seatOf(c, player)).toBeNull();
    expect(w.news.filter((n) => n.kind === 'seatChanged').map((n) => n.data.change)).toEqual(['gained', 'lost']);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('when somebody with seats founds a company, which takes all their attention', () => {
    const w = mkWorld(1);
    const { c } = founded(w, 0.5);
    const fund = mkFund(w);
    sell(w, c, fund.id, 0.5);
    syncBoard(w, c);
    const delegate = seatsIn(c, fund.id)[0]!.personId;
    foundCompany(w, w.pack.sectors[0]!.id, [delegate]);
    expect(attentionOf(w, delegate)).toBe(100);
    expect(seatOf(c, delegate)).toBeNull();
    // The fund has sent somebody else.
    expect(seatsIn(c, fund.id)).toHaveLength(2);
    expect(overTheLimit(w)).toEqual([]);
    expect(checkInvariants(w)).toEqual([]);
  });
});

describe('what the health check of a world says of a board', () => {
  /** A sound board of five: the founder, their delegate, three independents and a Chair. */
  function sound(): { w: World; c: Company; founder: Person } {
    const w = mkWorld(1);
    const { c, founder } = founded(w, 0.4, { stage: 'growth' });
    sell(w, c, PUBLIC, 0.6);
    syncBoard(w, c, { direct: true });
    expect(checkInvariants(w)).toEqual([]);
    return { w, c, founder };
  }

  it.each<[string, (w: World, c: Company, founder: Person) => void, string]>([
    ['a board of two', (_w, c) => (c.board!.size = 2), 'a board of 2'],
    ['a board of eight', (_w, c) => (c.board!.size = 8), 'a board of 8'],
    ['more directors than seats', (_w, c) => (c.board!.size = 4), '5 directors on a board of 4'],
    ['somebody who sits twice', (_w, c) => {
      c.board!.seats[4] = { ...c.board!.seats[3]! };
    }, 'sits twice'],
    ['a Chair who has no seat', (_w, c) => (c.board!.chairId = 123_456), 'its Chair 123456 has no seat'],
    ['a Chair since before their seat', (_w, c) => (c.board!.chairSinceDay! -= 1), 'has had its Chair'],
    ['a Chair since a day still to come', (_w, c) => (c.board!.chairSinceDay! += 1), 'has had its Chair'],
    ['a Chair since no day', (_w, c) => (c.board!.chairSinceDay = null), 'has had its Chair'],
    ['since when, and no Chair', (_w, c) => (c.board!.chairId = null), 'has had its Chair null'],
    ['a seat by right that nothing backs', (_w, c) => {
      const seat = c.board!.seats.find((s) => s.kind === 'independent')!;
      Object.assign(seat, { kind: 'stake', holderId: c.ceoId });
    }, 'has 3 seats on its board, backed by 2 rights'],
    ['a seat of a holder who has sold', (w, c, founder) => {
      transferShares(w, c.id, founder.id, PUBLIC, 30_000);
    }, 'has 2 seats on its board, backed by 0 rights'],
    ['an independent seat that is somebody\'s', (_w, c) => {
      c.board!.seats.find((s) => s.kind === 'independent')!.holderId = 5;
    }, 'is independent and of 5'],
    ['a seat by right that is nobody\'s', (_w, c) => {
      c.board!.seats.find((s) => s.kind === 'stake')!.holderId = null;
    }, 'is stake and nobody\'s'],
    ['a seat of no kind', (_w, c) => {
      (c.board!.seats[0] as { kind: string }).kind = 'throne';
    }, 'a seat of kind throne'],
    ['a seat taken on another day than the post says', (_w, c) => {
      c.board!.seats[2]!.sinceDay -= 1;
    }, 'their post says'],
    ['a CEO since another day than the post says', (_w, c) => {
      c.ceoSinceDay -= 1;
    }, 'their post says'],
    ['a right to a seat for no shares', (_w, c) => {
      c.board!.investorRights.push({ holderId: c.ceoId, roundId: 1, shares: 0, sinceDay: 0 });
    }, 'is for 0 shares'],
  ])('%s', (_, damage, named) => {
    const { w, c, founder } = sound();
    damage(w, c, founder);
    expect(checkInvariants(w).join('\n')).toContain(named);
  });

  it('an executive since another day than the post says', () => {
    const w = mkWorld(1);
    const { c } = founded(w, 1);
    const exec = mkPerson(w);
    c.execs.finance = { personId: exec.id, sinceDay: w.day - 1, salaryM: 0 };
    w.roles[exec.id] = [{ personId: exec.id, companyId: c.id, kind: 'cLevel', area: 'finance', sinceDay: w.day }];
    expect(checkInvariants(w).join('\n')).toContain('their post says');
  });
});

describe('every company of a world', () => {
  const folder = new URL('../fixtures/', import.meta.url);
  const fixtures = readdirSync(folder).filter((name) => name.endsWith('.vgsave')).sort();
  const read = (name: string) => gunzipSync(readFileSync(new URL(name, folder))).toString('utf8');

  /** Every company with an outside holder has a full board of three to seven and a Chair who sits on it; not full, where a game goes on, for its seats wait for a vote. */
  function expectValidBoards(w: World, full = true): void {
    const { maxSize } = w.pack.params.team.board;
    let boards = 0;
    for (const id of w.companyIds) {
      const c = w.companies[id]!;
      if (!hasOutsideHolder(w, c)) continue;
      boards += 1;
      expect(c.board, `company ${id}`).not.toBeNull();
      const { size, seats, chairId } = c.board!;
      expect(size, `company ${id}`).toBeGreaterThanOrEqual(3);
      expect(size, `company ${id}`).toBeLessThanOrEqual(maxSize);
      if (full) expect(seats, `company ${id}`).toHaveLength(size);
      else expect(seats.length, `company ${id}`).toBeLessThanOrEqual(size);
      if (full || chairId !== null) expect(directorsOf(c), `company ${id}`).toContain(chairId);
    }
    expect(boards).toBeGreaterThan(0);
    expect(overTheLimit(w)).toEqual([]);
    expect(checkInvariants(w)).toEqual([]);
    expect(totalCash(w)).toBe(0);
  }

  it('tiny worlds get valid boards', () => {
    expectValidBoards(createWorld(loadDataPack(rawFittizioIt), { seed: 5, scale: 0.05 }));
  });

  it.each(fixtures)('old worlds get valid boards: %s', (name) => {
    // Boards came with version 6: older games get them on opening, all filled at once.
    expectValidBoards(deserialize(read(name)), JSON.parse(read(name)).version < 6);
  });

  it('gives every company of a new world its board before it starts to live', () => {
    const w = mkWorld(1);
    refillTalent(w);
    const a = founded(w, 0.5, { stage: 'mature' }).c;
    const b = founded(w, 1).c;
    sell(w, a, mkFund(w).id, 0.5);
    syncBoards(w, { direct: true });
    expect(a.board!.seats).toHaveLength(7);
    expect(a.board!.chairId).not.toBeNull();
    expect(b.board).toBeNull();
    expect(checkInvariants(w)).toEqual([]);
  });

  it('keeps its boards in line month by month, with nobody above the limit', () => {
    const w = createWorld(loadDataPack(rawFittizioIt), { seed: 13, scale: 0.1 });
    for (let day = 0; day < 400; day++) {
      advanceDay(w);
      expect(checkInvariants(w), `day ${day}`).toEqual([]);
    }
    expect(overTheLimit(w)).toEqual([]);
    const governed = w.companyIds.map((id) => w.companies[id]!).filter((c) => c.board !== null);
    expect(governed.length).toBeGreaterThan(0);
    // A seat by right never waits: whoever has the right is represented.
    for (const c of governed) {
      const kept = seatClaims(w, c).slice(0, c.board!.size);
      expect(c.board!.seats.filter((seat) => seat.holderId !== null), `company ${c.id}`).toHaveLength(kept.length);
    }
  }, 120_000);
});
