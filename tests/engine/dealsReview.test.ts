/** What a reviewer has done with holdings to get what was not theirs, and may not be done any more: the bans on trading, debts, the price of new shares, what a vote gives. */
import { describe, expect, it } from 'vitest';
import { note } from '../../src/engine/bonds';
import { syncBoards } from '../../src/engine/board';
import { isoFromDay, nextQuarterStart, quarterStart } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { publicWorth } from '../../src/engine/fairPrice';
import { aiVote, openMotion, pendingMotions, refreshAttention } from '../../src/engine/governance';
import { previewOf } from '../../src/engine/groupPreview';
import { throughValue } from '../../src/engine/holdings';
import { mayTrade } from '../../src/engine/inside';
import { checkInvariants } from '../../src/engine/invariants';
import { throughEstimate } from '../../src/engine/knowledge';
import { balance, totalCash, transfer } from '../../src/engine/ledger';
import { stepHoldingsQuarter } from '../../src/engine/partners';
import { applyCommand } from '../../src/engine/player';
import { settleReshape, termsOf } from '../../src/engine/reshape';
import { openRound } from '../../src/engine/rounds';
import { deserialize, problemsInSave, serialize } from '../../src/engine/save';
import { advanceDay } from '../../src/engine/tick';
import { PUBLIC, WORLD } from '../../src/engine/types';
import type { Command, CommandResult, Id, Motion, World } from '../../src/engine/types';
import { marketValue } from '../../src/engine/valuation';
import { motionView } from '../../src/engine/views/motions';
import { mkCompany, mkEarning, mkHolding, mkPerson, passed, smallWorld, withPlayer } from './helpers';

const OK: CommandResult = { ok: true };
const refused = (error: string) => ({ ok: false, error });
const sound = (w: World) => {
  expect(checkInvariants(w)).toEqual([]);
  expect(problemsInSave(w)).toEqual([]);
  expect(totalCash(w)).toBe(0);
};
const all = (w: World, holderId: Id, companyId: Id) => w.companies[companyId]!.shares[holderId] ?? 0;
const start = () => {
  const w = withPlayer('large');
  transfer(w, WORLD, w.playerId!, 100_000_000_00, 'seed');
  return { w, me: w.playerId! };
};
const change = (w: World, h: Id) => pendingMotions(w, h).find(({ kind }) => kind === 'reshape')!;

describe('one below zero, which they have through another (R213)', () => {
  /** Mine, the holding above, and one under it that owes so much. */
  const line = (above: number, owes: number) => {
    const { w, me } = start();
    const c = mkEarning(w, 100_000_00).id;
    issueShares(w, c, me, 1_000);
    const sub = mkHolding(w, { ceoId: me, holders: [[me, 100]], owns: [[c, 1]] }).id;
    const top = mkHolding(w, { ceoId: me, holders: [[me, 1_000_000]], owns: [[sub, 1]], cash: above }).id;
    transfer(w, sub, WORLD, owes, 'costs');
    syncBoards(w);
    return { w, me, c, sub, top };
  };

  it('the one above pays, and the player, who has no shares of it, has no cost', () => {
    const { w, me, c, sub, top } = line(1_000_000_00, 300_000_00);
    const cash = balance(w, me);
    expect(applyCommand(w, { c: 'dissolveHolding', holdingId: sub })).toEqual(OK);
    expect([balance(w, me), balance(w, top), all(w, top, c)]).toEqual([cash, 700_000_00, 1_000]);
    expect(w.player!.costBasis[sub]).toBeUndefined();
    sound(w);
  });

  it('if that has not enough the player first puts in what is missing, shown before and done with the same command', () => {
    const { w, me, c, sub, top } = line(100_000_00, 300_000_00);
    const before = JSON.stringify(w);
    expect(applyCommand(w, { c: 'dissolveHolding', holdingId: sub })).toEqual(refused('insufficientCash'));
    const seen = previewOf(w, me, { c: 'dissolveHolding', holdingId: sub });
    expect(seen.block).toBeNull();
    expect(seen.topUp).toMatchObject({ holdingId: top });
    const { amount } = seen.topUp!;
    expect(amount).toBeGreaterThanOrEqual(200_000_00);
    expect(amount).toBeLessThan(200_000_00 + publicWorth(w, w.companies[top]!) / 1_000);
    expect(applyCommand(w, { c: 'dissolveHolding', holdingId: sub, topUp: amount - 1 })).toEqual(refused('termsChanged'));
    expect(JSON.stringify(w)).toBe(before);
    const cash = balance(w, me);
    expect(applyCommand(w, { c: 'dissolveHolding', holdingId: sub, topUp: amount })).toEqual(OK);
    expect(w.companies[sub]).toBeUndefined();
    expect([balance(w, me), w.player!.costBasis[top], balance(w, top), all(w, top, c)]).toEqual([cash - amount, amount, amount - 200_000_00, 1_000]);
    expect(balance(w, me) - cash).toBe(seen.cash);
    sound(w);
  });

  it('without the money for it there either, it goes on', () => {
    const { w, me, sub } = line(0, 300_000_00);
    transfer(w, me, WORLD, balance(w, me) - 100, 'costs');
    expect(previewOf(w, me, { c: 'dissolveHolding', holdingId: sub }).block).toBe('insufficientCash');
    expect(applyCommand(w, { c: 'dissolveHolding', holdingId: sub, topUp: 300_000_00 })).toEqual(refused('insufficientCash'));
    sound(w);
  });
});

describe('what may not be traded is not brought in nor taken out (I1)', () => {
  /** The player leads a listed company, and has shares of it: so has a holding of theirs with a partner in it. */
  const leads = (others = 400) => {
    const { w, me } = start();
    const c = mkCompany(w, { stage: 'mature', listed: true, price: 10_00, ceoId: me, foundedDay: w.day - 5_000 }).id;
    issueShares(w, c, PUBLIC, 1_000_000);
    issueShares(w, c, me, 10_000);
    const partner = mkPerson(w).id;
    const h = mkHolding(w, { ceoId: me, holders: [[me, 600], ...(others > 0 ? [[partner, others] as [Id, number]] : [])], cash: 1_000_000_00 }).id;
    issueShares(w, c, h, 10_000);
    const other = mkEarning(w, 100_000_00).id;
    issueShares(w, other, h, 1_000);
    syncBoards(w);
    return { w, me, c, h, partner, other };
  };
  const shut = (w: World) => (w.day = quarterStart(w.day) + 60);
  const open = (w: World) => (w.day = quarterStart(w.day) + 5);
  const roads = ({ w, c, h }: ReturnType<typeof leads>): Record<string, Command> => ({
    contribute: { c: 'contribute', holdingId: h, companyId: c, shares: 1_000, newShares: termsOf(w, h, c, 1_000, w.playerId!) },
    takeBranch: { c: 'takeBranch', holdingId: h, subId: c, shares: 1 },
    handUp: { c: 'handUp', holdingId: h, companyId: c, shares: 1_000 },
    dissolveHolding: { c: 'dissolveHolding', holdingId: h },
  });

  it.each(['contribute', 'takeBranch', 'handUp', 'dissolveHolding'])('%s: refused while they may not sell on the market, and not when they may', (road) => {
    const s = leads();
    shut(s.w);
    expect(mayTrade(s.w, s.me, s.w.companies[s.c]!).ok).toBe(false);
    expect(applyCommand(s.w, { c: 'tradeListed', companyId: s.c, side: 'sell', shares: 10 })).toEqual(refused('insiderPeriod'));
    expect(applyCommand(s.w, roads(s)[road]!)).toEqual(refused('insiderPeriod'));
    open(s.w);
    expect(applyCommand(s.w, roads(s)[road]!)).toEqual(OK);
  });

  it('two holdings are not joined then either; and a vote that ends in those days waits, with nothing done', () => {
    const s = leads();
    const { w, me, h, c } = s;
    const into = mkHolding(w, { ceoId: me, holders: [[me, 600], [mkPerson(w).id, 100]], cash: 1_000_000_00 }).id;
    shut(w);
    expect(applyCommand(w, { c: 'mergeHoldings', fromId: h, intoId: into })).toEqual(refused('insiderPeriod'));
    open(w);
    expect(applyCommand(w, roads(s).contribute!)).toEqual(OK);
    shut(w);
    const before = [all(w, me, c), all(w, h, c)];
    const m = passed(w, change(w, h));
    settleReshape(w, m);
    expect([m.status, m.waitsSince, all(w, me, c), all(w, h, c)]).toEqual(['passed', w.day, ...before]);
  });

  it('within what is all theirs nobody is on the other side', () => {
    const s = leads(0);
    shut(s.w);
    for (const road of ['contribute', 'handUp']) expect(applyCommand(s.w, roads(s)[road]!), road).toEqual(OK);
    sound(s.w);
  });

  it('nor the shares of a listed holding, which who leads it knows', () => {
    const { w, me } = start();
    const c = mkEarning(w, 100_000_00).id;
    issueShares(w, c, me, 1_000);
    const h = mkHolding(w, { ceoId: me, holders: [[me, 600], [PUBLIC, 400]], cash: 1_000_000_00 });
    Object.assign(h, { listed: true, price: 1_000_00 });
    h.holding.listedOn = w.day;
    syncBoards(w);
    const bring = (): Command => ({ c: 'contribute', holdingId: h.id, companyId: c, shares: 1_000, newShares: termsOf(w, h.id, c, 1_000, w.playerId!) });
    shut(w);
    expect(applyCommand(w, bring())).toEqual(refused('insiderPeriod'));
    open(w);
    expect(applyCommand(w, bring())).toEqual(OK);
  });
});

describe('a vote that passes while the shares may not be traded waits for the first day on which they may (R214)', () => {
  /** A deal of the player with their holding, where they lead the listed company it is about, voted on the twenty-fifth day of a quarter; and the day after the vote has passed. */
  const voted = ({ from = 25, price = 10_00 } = {}) => {
    const w = withPlayer('large', { world: smallWorld(4_711, 0.02) });
    const me = w.playerId!;
    transfer(w, WORLD, me, 100_000_000_00, 'seed');
    w.pack.params.lifestyles = [0, 0, 0];
    const c = mkCompany(w, { stage: 'mature', listed: true, price, ceoId: me, revenueM: 0, foundedDay: w.day - 5_000 });
    transfer(w, WORLD, c.id, price * 1_100_000, 'seed');
    issueShares(w, c.id, PUBLIC, 1_000_000);
    issueShares(w, c.id, me, 100_000);
    const partner = mkPerson(w).id;
    const h = mkHolding(w, { ceoId: me, holders: [[me, 700_000], [partner, 300_000]], cash: 1_000_000_00 }).id;
    w.day = quarterStart(w.day) + from;
    syncBoards(w);
    expect(applyCommand(w, { c: 'contribute', holdingId: h, companyId: c.id, shares: 10_000, newShares: termsOf(w, h, c.id, 10_000, w.playerId!) })).toEqual(OK);
    const m = change(w, h);
    return { w, me, c, h, m };
  };
  /** Passes it on that day of the quarter, by the road of every day. */
  const passOn = (w: World, m: Motion, day: number) => {
    w.day = quarterStart(w.day) + day - 1;
    for (const id of [w.playerId!, ...Object.keys(w.companies[m.companyId]!.shares).map(Number)]) m.votes[id] = 'yes';
    Object.assign(m, { status: 'passed', result: { day: w.day, yes: 1_000_000, no: 0, outstanding: 1_000_000, playerShares: 700_000 } });
    refreshAttention(w);
    advanceDay(w);
  };

  it('is carried out by itself on that day, on the terms voted, also if the game is saved and opened in between', () => {
    for (const reopened of [false, true]) {
      const s = voted();
      let { w } = s;
      const { me, h } = s, c = s.c.id, id = s.m.id;
      passOn(w, s.m, 40);
      const had = all(w, me, c), agreed = s.m.payload.newShares!;
      expect([w.motions[id]!.status, w.motions[id]!.reported, w.companies[h]!.pendingMotionIds]).toEqual(['passed', false, [id]]);
      const next = nextQuarterStart(w.day);
      while (w.day < next - 1) {
        // The market is still: the price of the day of the vote is that of the deal.
        w.companies[c]!.price = 10_00;
        advanceDay(w);
        expect(all(w, me, c)).toBe(had);
        if (reopened && w.day === next - 20) w = deserialize(serialize(w));
      }
      w.companies[c]!.price = 10_00;
      advanceDay(w);
      // The day the accounts are read: the first of the quarter.
      expect([w.day, w.motions[id]!.status, w.motions[id]!.reported]).toEqual([next, 'passed', true]);
      expect(all(w, me, c)).toBe(had - 10_000);
      expect(all(w, me, h)).toBeLessThanOrEqual(700_000 + agreed);
      expect(all(w, me, h)).toBeGreaterThan(700_000 + 0.96 * agreed);
      sound(w);
    }
  });

  it('nothing else is asked of the holding meanwhile', () => {
    const { w, h, m, c } = voted();
    passOn(w, m, 40);
    expect(applyCommand(w, { c: 'dissolveHolding', holdingId: h })).toMatchObject({ ok: false });
    expect(pendingMotions(w, h).map(({ id }) => id)).toEqual([m.id]);
    void c;
  });

  it('lapses, and says why, if by then the price is another', () => {
    const { w, me, c, m } = voted();
    passOn(w, m, 40);
    const had = all(w, me, c.id);
    while (w.motions[m.id]!.status === 'passed' && w.day < nextQuarterStart(quarterStart(w.day)) + 1) {
      c.price = 14_00;
      advanceDay(w);
    }
    expect([m.status, m.voidWhy, all(w, me, c.id)]).toEqual(['void', 'priceChanged', had]);
    expect(w.news.filter(({ kind, data }) => kind === 'motionResolved' && data.motionId === m.id).at(-1)!.data.outcome).toBe('void');
    sound(w);
  });

  it('lapses after ninety days if they may not trade even then', () => {
    const { w, me, c, m } = voted();
    c.challenge = { sinceDay: w.day - 10, fallen: false } as never;
    passOn(w, m, 40);
    const [since, had] = [w.day, all(w, me, c.id)];
    expect(m.waitsSince).toBe(since);
    w.day = since + 89;
    settleReshape(w, m);
    expect(m.status).toBe('passed');
    w.day = since + 90;
    settleReshape(w, m);
    expect([m.status, m.voidWhy, all(w, me, c.id)]).toEqual(['void', 'notInTime', had]);
  });

  it('is told once when it passes, as waiting, and not each day', () => {
    const { w, m } = voted();
    passOn(w, m, 40);
    for (let i = 0; i < 10; i++) advanceDay(w);
    const told = w.news.filter(({ kind, data }) => kind === 'motionResolved' && data.motionId === m.id);
    expect(told.map(({ data }) => data.outcome)).toEqual(['waits']);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('the page says the day beforehand: while it is voted, once it waits, and before it is asked', () => {
    const { w, me, h, c, m } = voted();
    const view = () => motionView(w, me, m);
    const [last, first] = [quarterStart(w.day) + 29, nextQuarterStart(w.day)].map(isoFromDay);
    // The vote may last until the thirty-ninth day: after the thirtieth it would have to wait.
    expect(view().dealDay).toEqual({ fromIso: first, fromIs: 'earliest', lastIso: last, untilIso: null });
    passOn(w, m, 40);
    expect(view()).toMatchObject({ status: 'passed', dealDay: { fromIso: first, fromIs: 'earliest', lastIso: null, untilIso: isoFromDay(w.day + 90) } });
    const other = mkHolding(w, { ceoId: me, holders: [[me, 700], [mkPerson(w).id, 300]], cash: 1_000_00 }).id;
    const seen = previewOf(w, me, { c: 'contribute', holdingId: other, companyId: c.id, shares: 10, newShares: 0 });
    expect([seen.block, seen.dealDay]).toEqual(['insiderPeriod', { day: nextQuarterStart(w.day), dayIs: 'earliest', lastDay: null }]);
    void h;
  });

  it('so does the vote that closes a holding which has such shares: they are handed to its holders only when they may be traded (R216)', () => {
    const { w, me, c, h } = voted();
    for (const id of pendingMotions(w, h).map((one) => one.id)) {
      w.motions[id]!.status = 'rejected';
      w.motions[id]!.reported = true;
    }
    w.companies[h]!.pendingMotionIds = [];
    issueShares(w, c.id, h, 10_000);
    syncBoards(w);
    refreshAttention(w);
    expect(applyCommand(w, { c: 'proposeMotion', companyId: h, kind: 'liquidation' })).toEqual(OK);
    const m = pendingMotions(w, h).find(({ kind }) => kind === 'liquidation')!;
    const [last, first] = [quarterStart(w.day) + 29, nextQuarterStart(w.day)].map(isoFromDay);
    expect(motionView(w, me, m).dealDay).toEqual({ fromIso: first, fromIs: 'earliest', lastIso: last, untilIso: null });
    passOn(w, m, 40);
    expect([m.status, m.reported, m.waitsSince, w.companies[h] !== undefined]).toEqual(['passed', false, w.day, true]);
    const next = nextQuarterStart(w.day), had = all(w, me, c.id);
    while (w.day < next - 1) advanceDay(w);
    expect([w.companies[h] !== undefined, all(w, me, c.id)]).toEqual([true, had]);
    advanceDay(w);
    expect([w.companies[h], all(w, me, c.id)]).toEqual([undefined, had + 7_000]);
    sound(w);
  });

  it('one that has none of them, or is all theirs, is closed the same day', () => {
    for (const others of [0, 300_000]) {
      const { w, me } = start();
      const c = mkCompany(w, { stage: 'mature', listed: true, price: 10_00, ceoId: others === 0 ? me : mkPerson(w).id, foundedDay: w.day - 5_000 });
      issueShares(w, c.id, PUBLIC, 1_000_000);
      const h = mkHolding(w, { ceoId: me, holders: [[me, 700_000], ...(others > 0 ? [[mkPerson(w).id, others] as [Id, number]] : [])], cash: 1_000_00 }).id;
      issueShares(w, c.id, h, 1_000);
      w.day = quarterStart(w.day) + 60;
      syncBoards(w);
      const m = openMotion(w, h, 'liquidation', me);
      passOn(w, m, 61);
      expect(w.companies[h], `${others}`).toBeUndefined();
    }
  });

  it('a deal through the holding on the market waits too', () => {
    const { w, me } = start();
    w.pack.params.listedDailyVolumeCap = 1;
    const c = mkCompany(w, { stage: 'mature', listed: true, price: 10_00, ceoId: me, foundedDay: w.day - 5_000 });
    issueShares(w, c.id, PUBLIC, 1_000_000);
    const h = mkHolding(w, { ceoId: me, holders: [[me, 700], [mkPerson(w).id, 300]], cash: 5_000_000_00 }).id;
    w.day = quarterStart(w.day) + 20;
    syncBoards(w);
    expect(applyCommand(w, { c: 'tradeListed', companyId: c.id, side: 'buy', shares: 200_000, via: h })).toEqual(OK);
    const m = passed(w, pendingMotions(w, h).find(({ kind }) => kind === 'related')!);
    w.day += 20;
    settleReshape(w, m);
    expect([m.status, m.waitsSince, all(w, h, c.id)]).toEqual(['passed', w.day, 0]);
    w.day = nextQuarterStart(w.day);
    settleReshape(w, m);
    expect([m.status, all(w, h, c.id)]).toEqual(['passed', 200_000]);
  });
});

describe('what a holding owes counts in what it is worth (I2)', () => {
  const indebted = (owes: number) => {
    const { w, me } = start();
    const c = mkCompany(w, { stage: 'mature', listed: true, price: 1_000_00, ceoId: mkPerson(w).id });
    issueShares(w, c.id, me, 10_000);
    const h = mkHolding(w, { ceoId: me, holders: [[me, 1_000_000]], owns: [[c.id, 1]] }).id;
    transfer(w, h, WORLD, owes, 'costs');
    return { w, me, c: c.id, h };
  };

  it('for everybody and at every level, never below nothing', () => {
    const { w, me, h } = indebted(4_000_000_00);
    const top = mkHolding(w, { ceoId: me, holders: [[me, 100]], owns: [[h, 1]], cash: 50_00 }).id;
    const value = (id: Id) => throughValue(w, id, (one) => marketValue(w, one));
    expect([value(h), value(top)]).toEqual([6_000_000_00, 6_000_050_00]);
    expect(publicWorth(w, w.companies[top]!)).toBe(6_000_050_00);
    expect(throughEstimate(w, me, w.companies[top]!)).toMatchObject({ low: 6_000_050_00, high: 6_000_050_00 });
    transfer(w, h, WORLD, 9_000_000_00, 'costs');
    // It owes more than it has: worth nothing, and nobody above answers for it.
    expect([value(h), value(top)]).toEqual([0, 50_00]);
    expect(throughEstimate(w, me, w.companies[h]!)).toMatchObject({ low: 0, high: 0 });
  });

  it('a merge loads it on nobody: the partner has what they had', () => {
    for (const owes of [4_000_000_00, 9_900_000_00, 12_000_000_00]) {
      const { w, me, h } = indebted(owes);
      const partner = mkPerson(w).id;
      const good = mkCompany(w, { stage: 'mature', listed: true, price: 1_000_00, ceoId: mkPerson(w).id }).id;
      issueShares(w, good, me, 5_000);
      const ours = mkHolding(w, { ceoId: me, holders: [[me, 600_000], [partner, 400_000]], owns: [[good, 1]] }).id;
      const worth = () => w.holdingIds.reduce((sum, id) => sum + (all(w, partner, id) / w.companies[id]!.sharesOutstanding) * publicWorth(w, w.companies[id]!), 0);
      const before = worth();
      const asked = applyCommand(w, { c: 'mergeHoldings', fromId: ours, intoId: h });
      if (owes > 10_000_000_00) {
        // With less than nothing in it, its debts would be paid by who has something.
        expect(asked).toEqual(refused('insufficientCash'));
        continue;
      }
      expect(asked).toEqual(OK);
      settleReshape(w, passed(w, change(w, ours)));
      expect(w.companies[ours]).toBeUndefined();
      expect(worth() / before).toBeCloseTo(1, 3);
      sound(w);
    }
  });
});

describe('new shares inside a group go at the middle price too (I3)', () => {
  /** A company all mine, that asks for money at so many times the middle; and a holding of mine with a partner. */
  const asks = (times: number, others = 400) => {
    const { w, me } = start();
    const c = mkEarning(w, 1_000_000_00, { ceoId: me });
    issueShares(w, c.id, me, 1_000_000);
    const h = mkHolding(w, { ceoId: me, holders: [[me, 600], ...(others > 0 ? [[mkPerson(w).id, others] as [Id, number]] : [])], cash: 50_000_000_00 }).id;
    syncBoards(w);
    const middle = publicWorth(w, c) / c.sharesOutstanding;
    const round = openRound(w, c.id, 3_000_000_00, Math.round(times * middle));
    return { w, me, c: c.id, h, round };
  };

  it('of a company of theirs their holding with others buys no new shares dear, nor cheap', () => {
    for (const [times, isEven] of [[1.2, false], [1.05, false], [1.02, true], [0.98, true], [0.9, false]] as const) {
      const { w, h, round } = asks(times);
      expect(applyCommand(w, { c: 'subscribeRound', roundId: round.id, amount: 3_000_000_00, via: h }), `${times}`).toEqual(isEven ? OK : refused('unfairPrice'));
      expect(round.commitments[h]).toBeUndefined();
    }
  });

  it('nor do they buy new shares of a holding with others for less than the middle', () => {
    for (const [times, isEven] of [[0.8, false], [1, true]] as const) {
      const { w, h } = asks(1);
      const c = w.companies[h]!;
      const round = openRound(w, h, 3_000_000_00, Math.round((times * publicWorth(w, c)) / c.sharesOutstanding));
      expect(applyCommand(w, { c: 'subscribeRound', roundId: round.id, amount: 3_000_000_00 }), `${times}`).toEqual(isEven ? OK : refused('unfairPrice'));
    }
  });

  it('where nobody else is in either, they do as they like', () => {
    const { w, h, round } = asks(1.2, 0);
    expect(applyCommand(w, { c: 'subscribeRound', roundId: round.id, amount: 3_000_000_00, via: h })).toEqual(OK);
  });

  it('their own money goes into a holding at that price', () => {
    const { w, me, h } = asks(1);
    const c = w.companies[h]!, middle = publicWorth(w, c) / c.sharesOutstanding, before = all(w, me, h);
    const cash = balance(w, me);
    expect(applyCommand(w, { c: 'addOwnMoney', companyId: h, amount: 40_000_000_00 })).toEqual(OK);
    const paid = (cash - balance(w, me)) / (all(w, me, h) - before);
    expect(paid / middle).toBeGreaterThanOrEqual(1);
    expect(paid / middle).toBeLessThanOrEqual(1.0301);
  });
});

describe('the smaller ones', () => {
  it('a branch is never paid with more cash than was voted', () => {
    let done = 0;
    for (let seed = 0; seed < 30; seed++) {
      const { w, me } = start();
      w.seed = seed;
      const c = mkEarning(w, 1_000_000_00), partner = mkPerson(w).id;
      issueShares(w, c.id, me, 1_000);
      const h = mkHolding(w, { ceoId: me, holders: [[me, 600_000], [partner, 400_000]], owns: [[c.id, 1]], cash: 100_000_000_00 }).id;
      syncBoards(w);
      expect(applyCommand(w, { c: 'takeBranch', holdingId: h, subId: c.id, shares: 200_000 })).toEqual(OK);
      const m = change(w, h), voted = m.payload.cash!;
      // A little more, or less, is thought of the company by the day of the deal.
      for (const point of c.history) point.revenue = Math.round(point.revenue * (0.99 + (seed % 3) / 100));
      const cash = balance(w, h);
      settleReshape(w, passed(w, m));
      expect(cash - balance(w, h)).toBeLessThanOrEqual(voted);
      if (m.status === 'passed') done += 1;
      sound(w);
    }
    expect(done).toBeGreaterThan(5);
  });

  it('a partner does not agree to what would cost them their half of the votes, however fair', () => {
    for (const [mine, theirs, agrees] of [[500, 500, false], [700, 300, true]] as const) {
      const { w, me } = start();
      const c = mkCompany(w, { stage: 'mature', listed: true, price: 1_000_00, ceoId: mkPerson(w).id }).id;
      issueShares(w, c, me, 1_000);
      const partner = mkPerson(w).id;
      const h = mkHolding(w, { ceoId: me, holders: [[me, mine * 1_000], [partner, theirs * 1_000]], cash: 10_000_000_00 }).id;
      syncBoards(w);
      expect(applyCommand(w, { c: 'contribute', holdingId: h, companyId: c, shares: 1_000, newShares: termsOf(w, h, c, 1_000, w.playerId!) })).toEqual(OK);
      expect(aiVote(w, change(w, h), partner)).toBe(agrees ? 'yes' : 'no');
    }
  });

  /** A holding with a partner who has a share of the company that the player would bring in, and so reads its accounts of today. */
  const insider = () => {
    const { w, me } = start();
    const c = mkEarning(w, 1_000_000_00), partner = mkPerson(w).id;
    issueShares(w, c.id, me, 1_000);
    issueShares(w, c.id, partner, 1);
    const h = mkHolding(w, { ceoId: me, holders: [[me, 600_000], [partner, 400_000]], cash: 1_000_000_00 }).id;
    syncBoards(w);
    /** Asks for it, and has the partner vote as they do the day after. */
    const answer = (): 'yes' | 'no' => {
      const m = openMotion(w, h, 'reshape', me, { what: 0, companyId: c.id, otherId: h, shares: 1_000, newShares: termsOf(w, h, c.id, 1_000, w.playerId!), fromId: me });
      const vote = aiVote(w, m, partner)!;
      m.votes[partner] = vote;
      Object.assign(m, { status: 'rejected', reported: true, result: { day: w.day, yes: 0, no: 0, outstanding: 1, playerShares: 0 } });
      w.companies[h]!.pendingMotionIds = [];
      refreshAttention(w);
      return vote;
    };
    return { w, me, c, partner, h, answer };
  };

  it('they judge a change by what everybody can tell, and never by what they know: their answers give nothing away (R215)', () => {
    // The same world but for what only who is inside can read: worth many times more, or nothing at all.
    const answers = [0, 1, 2].map((n) => {
      const { w, c, answer } = insider();
      if (n === 1) transfer(w, WORLD, c.id, 100_000_000_00, 'seed');
      if (n === 2) c.debt = 1_000_000_000_00;
      return answer();
    });
    expect(answers).toEqual(['yes', 'yes', 'yes']);
  });

  it('but also by what they think of who asks; and what they have answered they answer all the quarter', () => {
    const { w, me, partner, answer } = insider();
    w.day = quarterStart(w.day) + 3;
    expect(answer()).toBe('yes');
    note(w, partner, me, 'event', undefined, { weight: -90, cardId: 'nuovaAmicizia' });
    w.day += 20;
    expect(answer()).toBe('yes');
    w.day = nextQuarterStart(w.day);
    expect(answer()).toBe('no');
    for (let i = 0; i < 8; i++) note(w, partner, me, 'event', undefined, { weight: 80, cardId: 'nuovaAmicizia' });
    w.day += 20;
    expect(answer()).toBe('no');
    w.day = nextQuarterStart(w.day);
    expect(answer()).toBe('yes');
  });

  it('who is run by the game names a price only for what they know well; or else asks to dissolve, and nobody chooses the better side of it', () => {
    for (const known of [true, false]) {
      const { w, me } = start();
      const partner = mkPerson(w).id;
      transfer(w, WORLD, partner, 100_000_000_00, 'seed');
      const c = known ? mkCompany(w, { stage: 'mature', listed: true, price: 1_000_00, ceoId: mkPerson(w).id }) : mkEarning(w, 100_000_00);
      issueShares(w, c.id, me, 1_000);
      const h = mkHolding(w, { ceoId: me, holders: [[me, 500], [partner, 500]], owns: [[c.id, 1]], cash: 1_000_000_00 }).id;
      w.companies[h]!.holding!.blockedSince = w.day - 100;
      syncBoards(w);
      stepHoldingsQuarter(w);
      expect(w.companies[h]!.holding!.buyout !== null).toBe(known);
      const asked = pendingMotions(w, h).filter(({ kind }) => kind === 'reshape');
      expect(asked.map(({ proposerId, payload }) => [proposerId, payload.what])).toEqual(known ? [] : [[partner, 3]]);
      if (known) continue;
      settleReshape(w, passed(w, asked[0]!));
      expect([w.companies[h], all(w, me, c.id), all(w, partner, c.id)]).toEqual([undefined, 500, 500]);
    }
  });
});
