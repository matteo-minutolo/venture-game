/** Every way in and out of a company that is still valued for its idea: what is paid, by whom, and what it is not worth. */
import { describe, expect, it } from 'vitest';
import { stepBidsDay } from '../../src/engine/bids';
import { addMonths, dayFromIso, ymd } from '../../src/engine/calendar';
import { issueShares, stake } from '../../src/engine/captable';
import { stepCompanyMonth } from '../../src/engine/financials';
import { buyersOfIdea, founderRules, outsideInvestors, splitGrown, valueOf } from '../../src/engine/founding';
import { holderFavours, openMotion } from '../../src/engine/governance';
import { isByIdea, interestIn, noteGrown } from '../../src/engine/ideaWorth';
import { settleShortfall } from '../../src/engine/insolvency';
import { checkInvariants } from '../../src/engine/invariants';
import { aiEstimateValue } from '../../src/engine/investors';
import { balance, transfer } from '../../src/engine/ledger';
import { endCompany, payDividend } from '../../src/engine/lifecycle';
import { powerBlock, roundTerms } from '../../src/engine/mandate';
import { askedPerShare, canStillOffer, executeAcquisition, isPossibleTarget, offeredPerShare, stepAcquisitionsMonth } from '../../src/engine/mna';
import { applyCommand, stepPlayerDay, stepPlayerMonth } from '../../src/engine/player';
import { sellPrivate } from '../../src/engine/playerBooks';
import { largestCompanies, netWorth } from '../../src/engine/rankings';
import { commit, maybeProposeRound, openDecidedRound, openRound, stepRoundsDay } from '../../src/engine/rounds';
import { addRole } from '../../src/engine/roles';
import { hireExec } from '../../src/engine/team';
import { advanceDay } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Company, FoundedCompany, Id, InvestorProfile, World } from '../../src/engine/types';
import { trueValuation } from '../../src/engine/valuation';
import { closeNow, dropMotions, mkCompany, mkFund, mkInvestor, mkPerson, withPlayer } from './helpers';

const me = (w: World) => w.playerId!;
const NET = 47_500_00;
const [POOR, GREAT] = [0, 1];
const kept = (w: World, c: Company): FoundedCompany => w.player!.founded![c.id]!;

/** Others see things as they are, and the player is an ordinary person. */
function game(): World {
  const w = withPlayer('large');
  founderRules(w).idea.opinionError = 0;
  // Investors always come for an idea they like, whatever the half-year.
  founderRules(w).idea.rounds.chance = [0, 1, 1, 1, 1];
  const p = w.persons[me(w)]!;
  p.abilities = Array.from({ length: 10 }, () => w.pack.params.abilities.centre);
  p.repIndustry = w.pack.params.fame.centre;
  return w;
}

/** A company of the player's alone, led by them, that has spent this much of what it was founded with. */
function founded(w: World, quality = GREAT, spent = 30_000_00, overrides: Partial<Company> = {}): Company {
  const c = mkCompany(w, { stage: 'seed', quality, costsM: 12_000_00, ceoId: me(w), ...overrides });
  issueShares(w, c.id, me(w), 10_000);
  transfer(w, WORLD, c.id, NET - spent, 'investment');
  w.player!.costBasis[c.id] = NET;
  w.player!.everHeld[c.id] = w.day;
  (w.player!.founded ??= {})[c.id] = { id: c.id, day: c.foundedDay, sectorId: c.sectorId, paidIn: NET, own: NET, taken: 0, worked: spent };
  return c;
}

const investor = (w: World, profile: Partial<InvestorProfile> = {}, holderId: Id = mkPerson(w).id): Id => {
  transfer(w, WORLD, holderId, 50_000_000_00, 'seed');
  return mkInvestor(w, holderId, { ticketMin: 5_000_00, ticketMax: 100_000_00, ...profile }).holderId;
};
const investors = (w: World, n: number) => Array.from({ length: n }, () => investor(w));
const floor = (w: World, c: Company) => w.pack.params.model.valuationFloor[c.stage as 'seed'];
/** Everything they asked for in the year, in the days and months in which it comes. */
function liveYear(w: World, step: () => void = () => {}) {
  const end = addMonths(w.day, 12);
  while (w.day < end - 1) {
    w.day += 1;
    stepPlayerDay(w);
    if (ymd(w.day).d === 1) stepPlayerMonth(w);
    step();
  }
}

describe('no door pays the floor for an idea', () => {
  const scene = () => {
    const w = game();
    const c = founded(w);
    expect(trueValuation(w, c)).toBeGreaterThan(3 * valueOf(w, c));
    expect(valueOf(w, c)).toBeLessThan(floor(w, c) / 2);
    return { w, c, value: valueOf(w, c) };
  };

  it('a round of the company\'s own', () => {
    const { w, c } = scene();
    const round = openDecidedRound(w, c, 100_000_00)!;
    expect(round.pricePerShare * c.sharesOutstanding).toBeLessThan(floor(w, c));
  });

  it('a round at the price of who leads it', () => {
    const { w, c } = scene();
    const { price, target } = roundTerms(w, me(w), c);
    // What such money must count the company for, so as not to take too much of it: the money stays there, and adds to the worth no more than itself (below).
    const partMost = founderRules(w).idea.rounds.partMost[4]!;
    expect(price[1] * c.sharesOutstanding).toBeLessThanOrEqual(Math.ceil((target[1] + balance(w, c.id)) * (1 - partMost) / partMost) + c.sharesOutstanding);
    expect(price[1] * c.sharesOutstanding).toBeLessThan(floor(w, c));
    expect(price[0]).toBeLessThanOrEqual(price[1]);
    expect(target[0]).toBeLessThanOrEqual(target[1]);
    const ask = (targetAmount: number, pricePerShare: number) => applyCommand(w, { c: 'askRound', companyId: c.id, targetAmount, pricePerShare });
    expect(ask(target[1], price[1] + 1)).toEqual({ ok: false, error: 'outOfRange' });
    expect(ask(target[1], price[0] - 1)).toEqual({ ok: false, error: 'outOfRange' });
    expect(ask(target[1], price[0])).toEqual({ ok: true });
  });

  it('an offer for all of it, if there were any', () => {
    const { w, c, value } = scene();
    expect(offeredPerShare(w, c, 0)).toBe(Math.floor(value / c.sharesOutstanding));
    expect(askedPerShare(w, c, 0) * c.sharesOutstanding).toBeLessThan(floor(w, c) / 2);
  });

  it('a sale forced by debts', () => {
    const { w, c } = scene();
    investors(w, 5);
    transfer(w, me(w), WORLD, balance(w, me(w)) + 1_000_000_00, 'living');
    settleShortfall(w);
    const sold = 10_000 - (c.shares[me(w)] ?? 0);
    const paid = w.news.filter(({ kind }) => kind === 'playerForcedSale').reduce((sum, { data }) => sum + Number(data.amount), 0);
    expect(sold).toBeGreaterThan(0);
    expect(paid / sold * c.sharesOutstanding).toBeLessThan(floor(w, c) / 2);
  });

  it('what somebody is worth, the league of companies and the month in the books', () => {
    const { w, c, value } = scene();
    expect(netWorth(w, me(w))).toBe(balance(w, me(w)) + value);
    expect(largestCompanies(w, 1)).toEqual([{ companyId: c.id, valuation: value }]);
    stepCompanyMonth(w, c);
    expect(c.history.at(-1)!.valuation).toBe(valueOf(w, c));
    stepPlayerMonth(w);
    expect(w.player!.netWorthHistory.at(-1)!.value - balance(w, me(w))).toBeLessThan(floor(w, c) / 2);
  });

  it('a vote on what is offered', () => {
    const { w, c, value } = scene();
    const holder = mkPerson(w).id;
    issueShares(w, c.id, holder, 100);
    const pays = (times: number) => holderFavours(w, c, { kind: 'acquisition', payload: { pricePerShare: Math.ceil((times * value) / c.sharesOutstanding) } }, holder);
    expect([pays(0.5), pays(2)]).toEqual([false, true]);
  });

  it('shares for sale, and bids for them', () => {
    const { w, c } = scene();
    investors(w, 30);
    const most = Math.max(...buyersOfIdea(w, c, 1).map(({ value }) => value));
    expect(most).toBeLessThan(floor(w, c) / 2);
    liveYear(w, () => {
      for (const { pricePerShare } of Object.values(w.player!.bids)) expect(pricePerShare * c.sharesOutstanding).toBeLessThan(floor(w, c) / 2);
    });
  });
});

describe('a round of an idea', () => {
  it('the founder keeps seven tenths at least after the first round', () => {
    for (const spent of [0, 10_000_00, 47_500_00]) {
      const w = game();
      const c = founded(w, GREAT, spent);
      investors(w, 40);
      const { target, price } = roundTerms(w, me(w), c);
      // The most money at the lowest price: the worst they can do.
      const round = openDecidedRound(w, c, target[1], price[0])!;
      for (let day = 1; day < w.pack.params.roundOpenDays && round.status === 'open'; day++) {
        w.day += 1;
        for (const { holderId } of outsideInvestors(w, c)) if (round.commitments[holderId] === undefined) commit(w, round.id, holderId, Math.max(round.minTicket, 10_000_00));
      }
      closeNow(w, round);
      expect(round.status).toBe('closed');
      expect(stake(w, c.id, me(w))).toBeGreaterThanOrEqual(0.7);
      expect(kept(w, c)).toMatchObject({ paidIn: NET + round.raised, own: NET });
    }
  });

  it('finds who puts money in at a price above what the shares go for', () => {
    const w = game();
    const c = founded(w);
    investors(w, 60);
    const round = openDecidedRound(w, c, 200_000_00)!;
    expect(round.pricePerShare * c.sharesOutstanding).toBeGreaterThan(valueOf(w, c));
    while (round.status === 'open') { w.day += 1; stepRoundsDay(w); }
    expect(round.status).toBe('closed');
    expect(round.raised).toBeGreaterThan(0);
    expect(stake(w, c.id, me(w))).toBeGreaterThanOrEqual(0.7);
  });

  it('a round adds to the worth what it brings in and no more', () => {
    const w = game();
    const c = founded(w);
    const before = valueOf(w, c);
    const round = openDecidedRound(w, c, 200_000_00)!;
    commit(w, round.id, investor(w, { ticketMax: 1e9 }), round.targetAmount);
    closeNow(w, round);
    expect(round.raised).toBeGreaterThan(0);
    expect(valueOf(w, c)).toBe(before + round.raised);
  });

  it('is asked of nobody when nobody would come', () => {
    const w = game();
    const c = founded(w, POOR);
    c.history.push({ day: w.day, revenue: 0, profit: -12_000_00, cash: 0, valuation: 0 });
    expect(maybeProposeRound(w, c)).toBeNull();
    expect(w.motionIds).toEqual([]);
    expect(powerBlock(w, me(w), c.id, 'round')).toBe('notReady');
    expect(applyCommand(w, { c: 'askRound', companyId: c.id, targetAmount: 20_000_00, pricePerShare: 1 })).toEqual({ ok: false, error: 'notReady' });
    expect(interestIn(w, c, outsideInvestors(w, c))).toMatchObject({ expected: 'nobody' });
    // Decided while they would have come, and carried out when they would not.
    expect(openDecidedRound(w, c, 50_000_00)).toBeNull();
    expect(c.lastFailedRoundDay).toBe(w.day);
  });

  it('takes no money of relatives and own companies, and the player\'s own', () => {
    const w = game();
    const c = founded(w);
    const own = founded(w);
    const kin = investor(w, {}, mkPerson(w, { familyId: w.persons[me(w)]!.familyId }).id);
    transfer(w, WORLD, own.id, 1_000_000_00, 'investment');
    const round = openDecidedRound(w, c, 100_000_00)!;
    expect(commit(w, round.id, kin, 10_000_00)).toBe('notAllowed');
    expect(commit(w, round.id, own.id, 10_000_00)).toBe('notAllowed');
    expect(applyCommand(w, { c: 'subscribeRound', roundId: round.id, amount: round.targetAmount })).toEqual({ ok: true });
    closeNow(w, round);
    expect(kept(w, c).own).toBe(NET + round.raised);
  });

  it('is as any other for a company nobody founded', () => {
    const w = game();
    const c = mkCompany(w);
    issueShares(w, c.id, mkPerson(w).id, 10_000);
    const twin = structuredClone(w);
    expect(openDecidedRound(w, c, 100_000_00)).toEqual(openRound(twin, c.id, 100_000_00));
  });
});

describe('selling an idea', () => {
  const forSale = (w: World, c: Company, shares: number, pricePerShare: number) =>
    expect(applyCommand(w, { c: 'listForSale', companyId: c.id, shares, pricePerShare })).toEqual({ ok: true });

  it('nobody buys from the founder at the price of a round', () => {
    const w = game();
    const c = founded(w);
    investors(w, 40);
    const [, price] = roundTerms(w, me(w), c).price;
    expect(price * c.sharesOutstanding).toBeGreaterThan(valueOf(w, c));
    forSale(w, c, 100, price);
    liveYear(w, () => {
      for (const bid of Object.values(w.player!.bids)) expect(bid.pricePerShare).toBeLessThan(price);
    });
    expect(c.shares[me(w)]).toBe(10_000);
  });

  it('those who ask this year take what is within what they think, and what they put in', () => {
    const w = game();
    const c = founded(w);
    investors(w, 40);
    const [first] = buyersOfIdea(w, c, w.pack.params.model.listingBuyerDiscount);
    forSale(w, c, 10, Math.floor(first!.value / c.sharesOutstanding / 2));
    for (let i = 0; i < 7; i++) { w.day += 1; stepPlayerDay(w); }
    expect(c.shares[me(w)]).toBe(9_990);
    expect(kept(w, c).taken).toBeGreaterThan(0);
    expect(w.player!.earlyBuyers!.ids).toHaveLength(1);
  });

  it('neither relatives nor own companies buy an idea of the player', () => {
    const w = game();
    const c = founded(w);
    const kin = investor(w, {}, mkPerson(w, { familyId: w.persons[me(w)]!.familyId }).id);
    const fund = investor(w, {}, mkFund(w, { kind: 'familyHolding', familyId: w.persons[me(w)]!.familyId }).id);
    const own = investor(w, {}, founded(w).id);
    const led = mkCompany(w, { ceoId: mkPerson(w).id });
    investor(w, {}, led.id);
    addRole(w, { personId: me(w), companyId: led.id, kind: 'cLevel', area: 'finance', sinceDay: w.day });
    led.execs.finance = { personId: me(w), sinceDay: w.day, salaryM: 0 };
    expect(buyersOfIdea(w, c, 1)).toEqual([]);
    forSale(w, c, 10, 1);
    liveYear(w, () => expect(w.player!.bids).toEqual({}));
    expect(c.shares).toEqual({ [me(w)]: 10_000 });
    for (const id of [kin, fund, own, led.id]) expect(() => sellPrivate(w, c.id, id, 1, 1)).toThrow('may not sell');
    // Not even in a sale forced by debts.
    transfer(w, me(w), WORLD, balance(w, me(w)) + 100_00, 'living');
    settleShortfall(w);
    expect(c.shares[me(w)]).toBe(10_000);
  });

  it('who asked this year and bought does not come back, by a listing or by a bid, nor after the company has ended', () => {
    const w = game();
    w.day = dayFromIso('2028-01-01');
    const [c, other] = [founded(w), founded(w)];
    investors(w, 40);
    const asking = buyersOfIdea(w, c, 0.8).map(({ holderId }) => holderId);
    expect(asking.length).toBeGreaterThan(1);
    const [buyer] = asking;
    const state = w.player!;
    const bid = (id: Id, companyId: Id) => { state.bids[id] = { id, companyId, buyerId: buyer!, shares: 10, pricePerShare: 100, openedDay: w.day, expiresDay: w.day + 14 }; };
    bid(9_001, c.id);
    bid(9_002, other.id);
    expect(applyCommand(w, { c: 'acceptBid', bidId: 9_001, shares: 10 })).toEqual({ ok: true });
    expect(applyCommand(w, { c: 'acceptBid', bidId: 9_002, shares: 10 })).toEqual({ ok: false, error: 'buyerShort' });
    stepBidsDay(w);
    expect(w.player!.bids).toEqual({});
    expect(buyersOfIdea(w, other, 0.8).map(({ holderId }) => holderId)).not.toContain(buyer);
    endCompany(w, c.id, 'liquidated');
    expect(buyersOfIdea(w, other, 0.8).map(({ holderId }) => holderId)).not.toContain(buyer);
  });

  it('each comes once in the year, in a month of theirs, and bids for no more than they would put in', () => {
    const w = game();
    w.day = dayFromIso('2028-01-01') - 1;
    const c = founded(w);
    investors(w, 40);
    w.day += 1;
    const asking = buyersOfIdea(w, c, 0.8).map(({ holderId }) => holderId);
    w.day -= 1;
    const seen = new Map<Id, Id[]>();
    liveYear(w, () => {
      for (const { id, buyerId, shares, pricePerShare } of Object.values(w.player!.bids)) {
        seen.set(buyerId, [...new Set([...(seen.get(buyerId) ?? []), id])]);
        expect(shares * pricePerShare).toBeLessThanOrEqual(founderRules(w).idea.askerMost);
      }
    });
    expect(seen.size).toBeGreaterThan(0);
    for (const [buyer, bids] of seen) {
      expect(asking).toContain(buyer);
      expect(bids).toHaveLength(1);
    }
  });
});

it('nobody buys whole a company still valued for its idea', () => {
  const w = game();
  const target = founded(w);
  const buyer = mkCompany(w, { stage: 'mature', ceoId: mkPerson(w).id });
  issueShares(w, buyer.id, mkPerson(w).id, 1_000);
  transfer(w, WORLD, buyer.id, 1_000_000_000_00, 'investment');
  const fund = investor(w, {}, mkFund(w, { kind: 'pe' }).id);
  for (const stage of ['seed', 'early', 'growth'] as const) w.pack.params.model.mna.offerProbabilityM[stage] = 1;
  target.seekingSaleUntil = w.day + 300;
  expect(isByIdea(w, target)).toBe(true);
  expect(isPossibleTarget(w, buyer, target)).toBe(false);
  expect(canStillOffer(w, buyer.id, target.id, 100)).toBe(false);
  expect(canStillOffer(w, fund, target.id, 100)).toBe(false);
  expect(executeAcquisition(w, target.id, fund, 1_000)).toBe(false);
  for (let i = 0; i < 5; i++) stepAcquisitionsMonth(w);
  expect(w.motionIds).toEqual([]);
  // Grown, it is a company like any other.
  target.stage = 'early';
  expect(isPossibleTarget(w, buyer, target)).toBe(true);
  stepAcquisitionsMonth(w);
  expect(w.motionIds).toHaveLength(1);
});

describe('what counts as work', () => {
  it('is what the company loses, without the pay of the player and of theirs', () => {
    const w = game();
    const c = founded(w, GREAT, 0, { stage: 'idea' });
    kept(w, c).paidIn = 1e12;
    const [kin, stranger] = [mkPerson(w, { familyId: w.persons[me(w)]!.familyId }).id, mkPerson(w).id];
    hireExec(w, c, 'finance', kin, false).salaryM = 3_000_00;
    hireExec(w, c, 'product', stranger, false).salaryM = 4_000_00;
    c.stage = 'seed';
    stepCompanyMonth(w, c);
    expect(c.ceoPayM).toBeGreaterThan(0);
    expect(kept(w, c).worked).toBe(c.costsM - c.revenueM - c.ceoPayM - 3_000_00);
  });

  it('a dividend is not work', () => {
    const w = game();
    const c = founded(w, GREAT, 10_000_00);
    const before = valueOf(w, c);
    payDividend(w, c.id, 10_000_00);
    expect(kept(w, c).worked).toBe(10_000_00);
    expect(valueOf(w, c)).toBe(before - 10_000_00);
  });

  it('a company bought whole after it had grown does not count as left small', () => {
    const w = game();
    const c = founded(w);
    c.stage = 'seed';
    c.foundedDay = w.day - 3_000;
    c.history = Array.from({ length: 12 }, (_, i) => ({ day: w.day - 30 * (12 - i), revenue: 50_000_000_00, profit: 0, cash: 0, valuation: 0 }));
    c.revenueM = 50_000_000_00;
    stepCompanyMonth(w, c);
    expect(c.stage).toBe('early');
    expect(kept(w, c).grown).toBe(true);
    const fund = investor(w, {}, mkFund(w, { kind: 'pe' }).id);
    expect(executeAcquisition(w, c.id, fund, 1)).toBe(true);
    c.stage = 'seed';
    const next = founded(w, 0.5);
    expect(interestIn(w, next, outsideInvestors(w, next))!.why).not.toBe('left');
    const alone = game();
    expect(valueOf(w, next)).toBe(valueOf(alone, founded(alone, 0.5)));
  });
});

describe('the shares of one that has grown', () => {
  it('become a hundred each, once, when nothing waits at the price of one', () => {
    const w = game();
    const c = founded(w);
    splitGrown(w, c);
    expect(c.sharesOutstanding).toBe(10_000);
    c.stage = 'early';
    noteGrown(w, c.id);
    kept(w, c).pool = 500;
    const offer = openMotion(w, c.id, 'acquisition', null, { acquirerId: mkFund(w).id, pricePerShare: 100 });
    splitGrown(w, c);
    expect(c.sharesOutstanding).toBe(10_000);
    dropMotions(w);
    expect(w.motions[offer.id]).toBeUndefined();
    const worth = aiEstimateValue(w, WORLD, c.id);
    splitGrown(w, c);
    splitGrown(w, c);
    expect(c.shares).toEqual({ [me(w)]: 1_000_000 });
    expect(kept(w, c).pool).toBe(50_000);
    expect(aiEstimateValue(w, WORLD, c.id)).toBe(worth);
  });

  it('do so by themselves, at the start of a month', () => {
    const w = game();
    const c = founded(w);
    c.stage = 'early';
    noteGrown(w, c.id);
    for (let i = 0; i < 32; i++) advanceDay(w);
    expect(c.sharesOutstanding).toBeGreaterThanOrEqual(1_000_000);
    expect(checkInvariants(w)).toEqual([]);
  });
});

it('the worth does not rise on the day of founding', () => {
  const w = game();
  transfer(w, WORLD, me(w), 1_000_000_00, 'seed');
  const before = netWorth(w, me(w));
  expect(applyCommand(w, { c: 'foundCompany', sectorId: 'software', name: 'Prova Nuova', capital: 60_000_00, lead: null, poolPermille: 0, logo: null })).toMatchObject({ ok: true });
  expect(netWorth(w, me(w))).toBe(before - 3_000_00);
  expect(checkInvariants(w)).toEqual([]);
});
