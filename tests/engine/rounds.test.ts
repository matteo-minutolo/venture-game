import { describe, expect, it } from 'vitest';
import { assertCapTableConsistent, issueShares, stake } from '../../src/engine/captable';
import { castVote, openMotion, stepMotionsDay } from '../../src/engine/governance';
import {
  aiEstimateValue, chooseTicket, distributeExit, investorChoosiness, stepFundsYear,
} from '../../src/engine/investors';
import { balance, totalCash, transfer } from '../../src/engine/ledger';
import { settleDeath } from '../../src/engine/people';
import { rand } from '../../src/engine/rng';
import {
  commit, escrowExpected, maybeProposeRound, openRound, stepRoundsDay, voidRoundsOf, withdraw,
} from '../../src/engine/rounds';
import { ESCROW, WORLD } from '../../src/engine/types';
import type { Cents, Company, Id, MonthPoint, World } from '../../src/engine/types';
import { trueValuation } from '../../src/engine/valuation';
import { closeNow, ignoreReputation, mkCompany, mkFund, mkInvestor, mkPerson, mkWorld } from './helpers';

function give(w: World, holderId: Id, cash: Cents): void {
  transfer(w, WORLD, holderId, cash, 'seed');
}

function person(w: World, cash: Cents): Id {
  const { id } = mkPerson(w);
  give(w, id, cash);
  return id;
}

/** A company worth `value` whose first holders have the given numbers of shares. */
function setup(shares: number[] = [1_000_000], value: Cents = 4_000_000_00) {
  const w = mkWorld(1);
  // Rounds at the true price, so that the sums below are round ones; the noise has its own tests.
  w.pack.params.model.roundPriceNoise = 0;
  w.pack.params.model.roundPriceSentiment = 0;
  // Nor does anybody bargain for the company: what a finance executive adds is in effects.test.ts.
  w.pack.params.team.effects.financeRoundPrice = 0;
  ignoreReputation(w);
  const company = mkCompany(w);
  give(w, company.id, value - trueValuation(w, company));
  const holders = shares.map((n) => {
    const id = person(w, 0);
    issueShares(w, company.id, id, n);
    return id;
  });
  const vc = mkFund(w).id;
  const angel = person(w, 5_000_000_00);
  give(w, vc, 5_000_000_00);
  return { w, company, co: company.id, holders, founder: holders[0]!, vc, angel };
}

function assertSound(w: World): void {
  expect(balance(w, ESCROW)).toBe(escrowExpected(w));
  expect(totalCash(w)).toBe(0);
  for (const id of Object.keys(w.companies)) assertCapTableConsistent(w, Number(id));
}

const months = (n: number, revenue: Cents, profit: Cents): MonthPoint[] =>
  Array.from({ length: n }, () => ({ day: 0, revenue, profit, cash: 0, valuation: 0 }));

describe('the negotiated price', () => {
  /** Two companies worth exactly the same, in a world with the data pack's noise or the one given. */
  function twins(noise = 0.25, sentimentWeight = 0.15) {
    const s = setup();
    s.w.pack.params.model.roundPriceNoise = noise;
    s.w.pack.params.model.roundPriceSentiment = sentimentWeight;
    const other = mkCompany(s.w, { ...s.company, id: s.w.nextId, shares: {}, sharesOutstanding: 0 });
    issueShares(s.w, other.id, person(s.w, 0), s.company.sharesOutstanding);
    give(s.w, other.id, balance(s.w, s.co));
    expect(trueValuation(s.w, other)).toBe(trueValuation(s.w, s.company));
    return { ...s, other };
  }

  /** Price per share over true value per share, for the next round of the company. */
  function markup(w: World, c: Company): number {
    const r = openRound(w, c.id, 1_000_000_00);
    voidRoundsOf(w, c.id);
    return (r.pricePerShare * c.sharesOutstanding) / trueValuation(w, c);
  }

  it('is the true value per share without noise and sentiment', () => {
    const { w, company, other } = twins(0, 0);
    w.macro.sentiment = 0;
    expect([markup(w, company), markup(w, other)]).toEqual([1, 1]);
  });

  it('differs between companies worth the same, without touching the generator', () => {
    const { w, company, other } = twins();
    const rng = JSON.stringify(w.rng);
    expect(markup(w, company)).not.toBe(markup(w, other));
    expect(JSON.stringify(w.rng)).toBe(rng);
  });

  it('cannot be inverted: the same truth gives a spread of prices', () => {
    const { w, company, other } = twins();
    const markups = Array.from({ length: 100 }, (_, i) => markup(w, i % 2 ? company : other));
    // Prices are whole cents, about 180 of them in the range: some repeat.
    expect(new Set(markups).size).toBeGreaterThan(50);
    expect(Math.min(...markups)).toBeGreaterThanOrEqual(0.799);
    expect(Math.min(...markups)).toBeLessThan(0.85);
    expect(Math.max(...markups)).toBeGreaterThan(1.18);
    expect(Math.max(...markups)).toBeLessThanOrEqual(1.251);
  });

  it('follows the mood of the market', () => {
    const { w, company } = twins(0, 0.15);
    const at = (sentiment: number) => {
      w.macro.sentiment = sentiment;
      return markup(w, company);
    };
    expect(at(1)).toBeCloseTo(1.15, 2);
    expect(at(-1)).toBeCloseTo(0.85, 2);
  });

  it('counts the name of the company in what its business is worth, and money for what it is', () => {
    const { w, company, other } = twins(0, 0);
    const cash = balance(w, company.id);
    const business = trueValuation(w, company) - cash;
    expect(cash).toBeGreaterThan(business);
    company.nameFactor = 3;
    other.nameFactor = 0.5;
    const agreed = (c: Company) => {
      const r = openRound(w, c.id, 1_000_000_00);
      voidRoundsOf(w, c.id);
      return r.pricePerShare * c.sharesOutstanding;
    };
    expect(agreed(company) / (3 * business + cash)).toBeCloseTo(1, 2);
    expect(agreed(other) / (0.5 * business + cash)).toBeCloseTo(1, 2);
  });

  it('gains no more than the money raised, however good the name', () => {
    const { w, company, angel } = twins(0, 0);
    company.nameFactor = 3;
    const before = trueValuation(w, company);
    const r = openRound(w, company.id, 1_000_000_00);
    commit(w, r.id, angel, r.targetAmount);
    closeNow(w, r);
    expect(r.raised).toBeGreaterThan(900_000_00);
    expect(trueValuation(w, company) - before).toBe(r.raised);
  });
});

describe('openRound', () => {
  it('prices the round at the true value per share when there is no noise', () => {
    const { w, co } = setup();
    const r = openRound(w, co, 1_000_000_00);
    expect(w.rounds[r.id]).toBe(r);
    expect(r).toStrictEqual({
      id: r.id, companyId: co, label: 'pre-seed', targetAmount: 1_000_000_00, pricePerShare: 4_00,
      minTicket: 5_000_00, openedDay: w.day, closesDay: w.day + w.pack.params.roundOpenDays,
      commitments: {}, status: 'open', raised: 0, seatOffered: false, seatRequests: [],
    });
  });

  it('asks at least 0.5% of the target, and at least 1 cent per share', () => {
    const { w, company, co } = setup();
    company.debt = 1_000_000_000_00;
    const r = openRound(w, co, 10_000_000_00);
    expect([r.minTicket, r.pricePerShare]).toEqual([50_000_00, 1]);
  });

  it('is labelled by the rounds closed before', () => {
    const { w, company, co } = setup();
    const labels = [0, 1, 2, 3, 4, 5, 9].map((n) => {
      company.roundsClosed = n;
      const { label } = openRound(w, co, 100_000_00);
      voidRoundsOf(w, co);
      return label;
    });
    expect(labels).toEqual(['pre-seed', 'seed', 'A', 'B', 'C', 'D+', 'D+']);
  });

  it('refuses what cannot be a round', () => {
    const { w, co } = setup();
    for (const target of [0, -1, 1.5, NaN]) expect(() => openRound(w, co, target)).toThrowError(/target/);
    expect(() => openRound(w, 9999, 100)).toThrowError(/9999/);
    expect(() => openRound(w, mkCompany(w).id, 100)).toThrowError(/no shares/);
    openRound(w, co, 100_000_00);
    expect(() => openRound(w, co, 100_000_00)).toThrowError(/already/);
  });
});

describe('commit and withdraw', () => {
  it('moves the cash to escrow; a second commitment replaces the first', () => {
    const { w, co, angel } = setup();
    const r = openRound(w, co, 1_000_000_00);
    expect(commit(w, r.id, angel, 4_000_000_00)).toBe('ok');
    // Only possible because the first commitment is given back.
    expect(commit(w, r.id, angel, 4_500_000_00)).toBe('ok');
    expect(r.commitments).toEqual({ [angel]: 4_500_000_00 });
    expect([balance(w, angel), balance(w, ESCROW)]).toEqual([500_000_00, 4_500_000_00]);
    withdraw(w, r.id, angel);
    withdraw(w, r.id, angel);
    expect(r.commitments).toEqual({});
    expect(balance(w, angel)).toBe(5_000_000_00);
    assertSound(w);
  });

  it('refuses without side effects', () => {
    const { w, co, angel } = setup();
    const r = openRound(w, co, 1_000_000_00);
    commit(w, r.id, angel, 600_000_00);
    const before = JSON.stringify(w);
    for (const low of [r.minTicket - 1, 0, -5]) {
      expect(commit(w, r.id, angel, low)).toBe('belowMinTicket');
    }
    expect(commit(w, r.id, angel, 5_000_000_01)).toBe('insufficientCash');
    for (const bad of [NaN, Infinity, 600_000_00.5]) {
      expect(() => commit(w, r.id, angel, bad)).toThrow(RangeError);
    }
    expect(() => commit(w, 9999, angel, 600_000_00)).toThrowError(/9999/);
    expect(JSON.stringify(w)).toBe(before);
    expect(commit(w, r.id, angel, r.minTicket)).toBe('ok');
    commit(w, r.id, angel, 5_000_000_00);
    closeNow(w, r);
    const closed = JSON.stringify(w);
    expect(commit(w, r.id, angel, 600_000_00)).toBe('roundClosed');
    withdraw(w, r.id, angel);
    expect(JSON.stringify(w)).toBe(closed);
  });
});

describe('commit below the minimum ticket', () => {
  /** A 2% holder whose pro-rata of the target, 4,000 euros, is below the 5,000 floor. */
  function small() {
    const s = setup([980_000, 20_000]);
    const holder = s.holders[1]!;
    give(s.w, holder, 10_000_00);
    const r = openRound(s.w, s.co, 200_000_00);
    return { ...s, holder, r };
  }

  it('lets an existing holder commit up to their pro-rata', () => {
    const { w, r, holder } = small();
    expect(r.minTicket).toBe(5_000_00);
    expect(commit(w, r.id, holder, 4_000_00)).toBe('ok');
    expect(commit(w, r.id, holder, 1)).toBe('ok');
    assertSound(w);
  });

  it('asks everyone else, and holders above their pro-rata, for the minimum', () => {
    const { w, r, holder, angel } = small();
    expect(commit(w, r.id, angel, 4_000_00)).toBe('belowMinTicket');
    expect(commit(w, r.id, holder, 4_000_01)).toBe('belowMinTicket');
    for (const none of [0, -1]) expect(commit(w, r.id, holder, none)).toBe('belowMinTicket');
    expect(commit(w, r.id, holder, 5_000_00)).toBe('ok');
  });
});

describe('closing', () => {
  it('fills a round, dilutes, and conserves money', () => {
    const { w, co, founder, vc, angel } = setup();
    const companyCash = balance(w, co);
    const r = openRound(w, co, 1_000_000_00);
    expect(commit(w, r.id, vc, 800_000_00)).toBe('ok');
    expect(commit(w, r.id, angel, 400_000_00)).toBe('ok');
    closeNow(w, r);
    expect(w.rounds[r.id]).toMatchObject({ status: 'closed', raised: 1_000_000_00 });
    expect(w.companies[co]!.sharesOutstanding).toBe(1_250_000);
    expect(w.companies[co]!.roundsClosed).toBe(1);
    expect(stake(w, co, founder)).toBeCloseTo(0.8, 6);
    expect(balance(w, co)).toBe(companyCash + 1_000_000_00);
    // 250,000 shares split 2:1; the odd one goes to the largest remainder.
    expect(w.companies[co]!.shares).toMatchObject({ [vc]: 166_667, [angel]: 83_333 });
    expect(balance(w, vc)).toBe(5_000_000_00 - 166_667 * 4_00);
    expect(balance(w, ESCROW)).toBe(0);
    assertSound(w);
  });

  it('gives existing holders pre-emption', () => {
    const { w, co, holders, vc, angel } = setup([800_000, 200_000]);
    const H = holders[1]!;
    give(w, H, 200_000_00);
    const r = openRound(w, co, 1_000_000_00);
    commit(w, r.id, H, 200_000_00);
    commit(w, r.id, vc, 1_500_000_00);
    commit(w, r.id, angel, 500_000_00);
    closeNow(w, r);
    expect(w.companies[co]!.shares).toMatchObject({ [H]: 250_000, [vc]: 150_000, [angel]: 50_000 });
    expect(balance(w, H)).toBe(0);
    expect(stake(w, co, H)).toBe(0.2);
    assertSound(w);
  });

  it('lets holders compete for the rest with what exceeds their pro-rata', () => {
    const { w, co, holders, vc } = setup([800_000, 200_000]);
    const H = holders[1]!;
    give(w, H, 600_000_00);
    const r = openRound(w, co, 1_000_000_00);
    commit(w, r.id, H, 600_000_00); // 50,000 shares first, 100,000 more wanted
    commit(w, r.id, vc, 1_200_000_00); // 300,000 wanted
    closeNow(w, r);
    expect(w.companies[co]!.shares).toMatchObject({ [H]: 300_000, [vc]: 150_000 });
    assertSound(w);
  });

  it('gives odd shares to the lowest ids when remainders are equal', () => {
    const { w, co, vc, angel } = setup();
    const third = person(w, 5_000_000_00);
    const r = openRound(w, co, 1_000_000_00);
    for (const id of [third, angel, vc]) commit(w, r.id, id, 1_000_000_00);
    closeNow(w, r);
    const { shares } = w.companies[co]!;
    expect([vc, angel, third].map((id) => shares[id])).toEqual([83_334, 83_333, 83_333]);
  });

  it('refunds what does not buy a whole share', () => {
    const { w, co, angel } = setup();
    const r = openRound(w, co, 1_000_000_00);
    commit(w, r.id, angel, 600_000_03);
    closeNow(w, r);
    expect(r.raised).toBe(600_000_00);
    expect(balance(w, angel)).toBe(4_400_000_00);
    assertSound(w);
  });

  it('measures pre-emption exactly', () => {
    // 29% of 100 shares: 0.29 * 100 is 28.999999999999996 in floating point.
    const { w, co, holders, vc } = setup([71, 29], 100 * 50_000_00);
    const H = holders[1]!;
    give(w, H, 29 * 50_000_00);
    give(w, vc, 100_000_000_00);
    const r = openRound(w, co, 100 * 50_000_00);
    commit(w, r.id, H, 29 * 50_000_00);
    commit(w, r.id, vc, 90_000_000_00);
    closeNow(w, r);
    expect(w.companies[co]!.shares).toMatchObject({ [H]: 58, [vc]: 71 });
  });

  it('fails and refunds below the minimum fill, and succeeds exactly at it', () => {
    const { w, company, co, angel } = setup();
    const before = balance(w, angel);
    const r = openRound(w, co, 1_000_000_00);
    commit(w, r.id, angel, 499_999_99);
    closeNow(w, r);
    expect(r).toMatchObject({ status: 'failed', raised: 0 });
    expect(balance(w, angel)).toBe(before);
    expect([company.sharesOutstanding, company.roundsClosed]).toEqual([1_000_000, 0]);
    assertSound(w);
    const again = openRound(w, co, 1_000_000_00);
    commit(w, again.id, angel, 500_000_00);
    closeNow(w, again);
    expect(again.status).toBe('closed');
  });

  it('measures the minimum fill exactly', () => {
    // 0.07 * 10,000,000 is 700000.0000000001 in floating point.
    const { w, co, angel } = setup();
    w.pack.params.roundMinFill = 0.07;
    const r = openRound(w, co, 100_000_00);
    commit(w, r.id, angel, 7_000_00);
    closeNow(w, r);
    expect(r.status).toBe('closed');
  });

  it('fails when nobody can afford a whole share', () => {
    const { w, co, angel } = setup([10]); // 400,000 euros per share
    const r = openRound(w, co, 500_000_00);
    commit(w, r.id, angel, 300_000_00);
    closeNow(w, r);
    expect(r.status).toBe('failed');
    expect(balance(w, angel)).toBe(5_000_000_00);
    assertSound(w);
  });

  it('issues exactly the shares on offer, whatever the demand', () => {
    const { w, co, holders } = setup([333_331, 333_333, 333_336], 7_654_321_00);
    const bidders = [...holders, ...Array.from({ length: 12 }, () => person(w, 0))];
    for (const id of bidders) give(w, id, 1_000_000_000);
    for (let i = 0; i < 40; i++) {
      const company = w.companies[co]!;
      const r = openRound(w, co, 1_000_003_17 + i);
      for (const id of bidders) {
        commit(w, r.id, id, r.minTicket + Math.floor(rand(w) * 1_000_000_00));
      }
      assertSound(w);
      const demand = Object.values(r.commitments)
        .reduce((sum, c) => sum + Math.floor(c / r.pricePerShare), 0);
      const committed = { ...r.commitments };
      const held = { ...company.shares };
      const outstanding = company.sharesOutstanding;
      closeNow(w, r);
      const onOffer = Math.floor(r.targetAmount / r.pricePerShare);
      expect(company.sharesOutstanding - outstanding).toBe(Math.min(demand, onOffer));
      expect(r.raised).toBe(Math.min(demand, onOffer) * r.pricePerShare);
      for (const id of bidders) {
        const got = (company.shares[id] ?? 0) - (held[id] ?? 0);
        expect(got * r.pricePerShare).toBeLessThanOrEqual(committed[id] ?? 0);
      }
      assertSound(w);
    }
  });
});

describe('news of rounds', () => {
  const entries = (w: World) => w.news.map(({ kind, companyId, data }) => ({ kind, companyId, data }));

  it('tell how every round ended, with what it raised or asked for', () => {
    const { w, co, company, angel } = setup();
    const lost = openRound(w, co, 1_000_000_00);
    closeNow(w, lost);
    const won = openRound(w, co, 1_000_000_00);
    commit(w, won.id, angel, 600_000_00);
    closeNow(w, won);
    const about = { name: company.name, label: 'pre-seed' };
    expect(won.raised).toBeGreaterThan(0);
    expect(entries(w)).toEqual([
      { kind: 'roundFailed', companyId: co, data: { ...about, roundId: lost.id, targetAmount: 1_000_000_00 } },
      { kind: 'roundClosed', companyId: co, data: { ...about, roundId: won.id, raised: won.raised } },
    ]);
    expect(w.playerNewsCount).toBe(0);
  });

  it('announce only the rounds of the player\'s companies, and nothing for those called off', () => {
    const { w, co, founder } = setup();
    openRound(w, co, 1_000_000_00);
    voidRoundsOf(w, co);
    expect(w.news).toEqual([]);
    w.playerId = founder;
    const r = openRound(w, co, 1_000_000_00);
    expect(w.news).toMatchObject([{
      kind: 'roundOpened', companyId: co, concernsPlayer: true,
      data: { roundId: r.id, label: 'pre-seed', targetAmount: 1_000_000_00 },
    }]);
  });
});

describe('voiding and forgetting', () => {
  it('refunds every cent, even once the company is gone', () => {
    const { w, co, vc, angel } = setup();
    const other = mkCompany(w);
    issueShares(w, other.id, angel, 100);
    const kept = openRound(w, other.id, 1_000_000_00);
    commit(w, kept.id, angel, 10_000_01);
    const r = openRound(w, co, 1_000_000_00);
    commit(w, r.id, vc, 333_333_33);
    commit(w, r.id, angel, 77_777_77);
    delete w.companies[co];
    voidRoundsOf(w, co);
    expect(r.status).toBe('void');
    expect(kept.status).toBe('open');
    expect([balance(w, vc), balance(w, angel)]).toEqual([5_000_000_00, 4_989_999_99]);
    expect(balance(w, ESCROW)).toBe(10_000_01);
    assertSound(w);
  });

  it('deletes rounds that ended after a year, never open ones', () => {
    const { w, co } = setup();
    const r = openRound(w, co, 1_000_000_00);
    voidRoundsOf(w, co);
    w.day += 365;
    stepRoundsDay(w);
    expect(w.rounds[r.id]).toBeDefined();
    const open = openRound(w, co, 1_000_000_00);
    w.day++;
    stepRoundsDay(w);
    expect(Object.keys(w.rounds)).toEqual([String(open.id)]);
  });
});

describe('maybeProposeRound', () => {
  /** Burns 100,000 euros a month, with 3 months of cash. */
  function burning(overrides: Partial<Company> = {}) {
    const w = mkWorld(1);
    const c = mkCompany(w, { history: months(6, 50_000_00, -100_000_00), ...overrides });
    issueShares(w, c.id, person(w, 0), 1_000_000);
    give(w, c.id, 300_000_00);
    return { w, c };
  }

  it('asks the shareholders for the months of burn to cover', () => {
    const { w, c } = burning();
    const m = maybeProposeRound(w, c)!;
    expect(m).toMatchObject({
      kind: 'capitalIncrease', companyId: c.id, proposerId: null, status: 'open',
      payload: { targetAmount: w.pack.params.roundTargetMonths * 100_000_00 },
    });
    expect(maybeProposeRound(w, c)).toBeNull();
    expect(Object.keys(w.motions)).toHaveLength(1);
  });

  it('proposes nothing while the shareholders are deciding on a way out', () => {
    for (const kind of ['ipo', 'acquisition'] as const) {
      const { w, c } = burning();
      const exit = openMotion(w, c.id, kind, null, { acquirerId: 1, pricePerShare: 1 });
      expect(maybeProposeRound(w, c)).toBeNull();
      // Passed but not applied yet.
      exit.status = 'passed';
      expect(maybeProposeRound(w, c)).toBeNull();
      expect(stepMotionsDay(w, () => null)).toEqual([exit]);
      expect(maybeProposeRound(w, c)).not.toBeNull();
    }
  });

  it('asks for whole euros, and never too little', () => {
    const odd = burning({ history: months(3, 0, -100_000_33) });
    expect(maybeProposeRound(odd.w, odd.c)!.payload.targetAmount).toBe(2_000_007_00);
    const small = burning({ history: months(3, 0, -1_00) });
    transfer(small.w, small.c.id, WORLD, 300_000_00, 'costs');
    expect(maybeProposeRound(small.w, small.c)!.payload.targetAmount)
      .toBe(4 * small.w.pack.params.minTicketFloor);
  });

  it('stays quiet with enough cash, while a round is open, or if listed and profitable', () => {
    const rich = burning();
    give(rich.w, rich.c.id, 300_000_00); // exactly 6 months
    expect(maybeProposeRound(rich.w, rich.c)).toBeNull();
    const open = burning();
    openRound(open.w, open.c.id, 1_000_000_00);
    expect(maybeProposeRound(open.w, open.c)).toBeNull();
    const history = [...months(9, 900_000_00, 500_000_00), ...months(3, 0, -100_000_00)];
    const listed = burning({ history, listed: true, price: 1_00 });
    expect(maybeProposeRound(listed.w, listed.c)).toBeNull();
    listed.c.listed = false;
    expect(maybeProposeRound(listed.w, listed.c)).not.toBeNull();
  });

  it('counts the monthly costs of an idea as its burn', () => {
    const { w, c } = burning({ stage: 'idea', history: [], costsM: 60_000_00 });
    expect(maybeProposeRound(w, c)!.payload.targetAmount).toBe(1_200_000_00);
    const rich = burning({ stage: 'idea', history: [], costsM: 50_000_00 });
    expect(maybeProposeRound(rich.w, rich.c)).toBeNull();
  });

  it('does not ask again on the day a round closes, nor after with the new cash', () => {
    const { w, c } = burning();
    const investor = person(w, 2_000_000_00);
    const r = openRound(w, c.id, 2_000_000_00);
    commit(w, r.id, investor, 2_000_000_00);
    closeNow(w, r);
    expect(r.status).toBe('closed');
    expect(maybeProposeRound(w, c)).toBeNull();
    w.day++;
    expect(maybeProposeRound(w, c)).toBeNull();
    // Even if the money raised is gone at once.
    w.day--;
    transfer(w, c.id, WORLD, balance(w, c.id), 'costs');
    expect(maybeProposeRound(w, c)).toBeNull();
    w.day++;
    expect(maybeProposeRound(w, c)).not.toBeNull();
  });

  it('waits 90 days after a round that failed, not after one that was called off', () => {
    const { w, c } = burning();
    openRound(w, c.id, 1_000_000_00);
    voidRoundsOf(w, c.id);
    expect(c.lastFailedRoundDay).toBeNull();
    expect(maybeProposeRound(w, c)).not.toBeNull();
    const failed = burning();
    closeNow(failed.w, openRound(failed.w, failed.c.id, 1_000_000_00));
    expect(failed.c.lastFailedRoundDay).toBe(failed.w.day);
    failed.w.day += 89;
    expect(maybeProposeRound(failed.w, failed.c)).toBeNull();
    failed.w.day += 1;
    expect(maybeProposeRound(failed.w, failed.c)).not.toBeNull();
  });

  it('stays quiet while a passed capital increase waits to be applied', () => {
    const { w, c } = burning();
    const m = maybeProposeRound(w, c)!;
    castVote(w, m.id, Number(Object.keys(c.shares)[0]), 'yes');
    expect([m.status, m.reported]).toEqual(['passed', false]);
    expect(maybeProposeRound(w, c)).toBeNull();
    expect(stepMotionsDay(w, () => null)).toEqual([m]);
    expect(maybeProposeRound(w, c)).not.toBeNull();
  });

  it('can be asked again after a rejection', () => {
    const { w, c } = burning();
    const m = maybeProposeRound(w, c)!;
    castVote(w, m.id, Number(Object.keys(c.shares)[0]), 'no');
    expect(maybeProposeRound(w, c)).not.toBeNull();
    expect(() => openMotion(w, c.id, 'capitalIncrease', null)).toThrow();
  });
});

describe('AI investors', () => {
  /** A round priced so low that every estimate exceeds it. */
  function bargain(target: Cents = 1_000_000_00) {
    const s = setup();
    const r = openRound(s.w, s.co, target);
    r.pricePerShare = 1_00;
    return { ...s, r };
  }

  function play(w: World, days: number): void {
    for (let i = 0; i < days; i++) {
      w.day++;
      stepRoundsDay(w);
      assertSound(w);
    }
  }

  it('commit once each, within their tickets, on different days', () => {
    const { w, r } = bargain(2_000_000_00); // more than they put in, or the last would find it full
    const angels = Array.from({ length: 30 }, () => person(w, 1_000_000_00));
    for (const id of angels) mkInvestor(w, id);
    const rng = JSON.stringify(w.rng);
    const days = new Set<number>();
    while (w.day < r.closesDay - 1) {
      const before = Object.keys(r.commitments).length;
      play(w, 1);
      if (Object.keys(r.commitments).length > before) days.add(w.day);
    }
    play(w, 1);
    expect(days.size).toBeGreaterThan(5);
    for (const id of angels) {
      expect(r.commitments[id]).toBeGreaterThanOrEqual(10_000_00);
      expect(r.commitments[id]).toBeLessThanOrEqual(100_000_00);
    }
    expect(new Set(Object.values(r.commitments)).size).toBeGreaterThan(20);
    expect(r.status).toBe('closed');
    expect(JSON.stringify(w.rng)).toBe(rng);
  });

  it('respect stage, sector, price and cash', () => {
    const { w, r, company } = bargain();
    const add = (cash: Cents, profile: Parameters<typeof mkInvestor>[2] = {}) => {
      const id = person(w, cash);
      mkInvestor(w, id, profile);
      return id;
    };
    const wrongStage = add(1_000_000_00, { stages: ['mature'] });
    const wrongSector = add(1_000_000_00, { sectors: ['none'] });
    const rightSector = add(1_000_000_00, { sectors: [company.sectorId] });
    const poor = add(9_999_99);
    const tight = add(12_000_00);
    const tooBig = add(100_000_000_00, { ticketMin: 2_000_000_00, ticketMax: 9_000_000_00 });
    const small = add(1_000_000_00, { ticketMin: 1_00, ticketMax: r.minTicket - 1 });
    play(w, r.closesDay - w.day);
    const committed = (id: Id) => r.commitments[id] !== undefined;
    expect([rightSector, tight].map(committed)).toEqual([true, true]);
    expect(r.commitments[tight]).toBeLessThanOrEqual(12_000_00);
    expect([wrongStage, wrongSector, poor, tooBig, small].map(committed))
      .toEqual([false, false, false, false, false]);
  });

  it('want a margin over the price', () => {
    const { w, co, company, r } = bargain(10_000_000_00);
    const { investing } = w.pack.params.model;
    investing.perStar = 0;
    investing.choosiness = [1, 1];
    const investors = Array.from({ length: 40 }, () => person(w, 1_000_000_00));
    for (const id of investors) mkInvestor(w, id);
    r.pricePerShare = 3_00;
    const hurdle = 3_00 * (1 + investing.margin);
    const keen = investors.filter(
      (id) => aiEstimateValue(w, id, co) / company.sharesOutstanding > hurdle,
    );
    play(w, r.closesDay - w.day);
    expect(keen.length).toBeGreaterThan(5);
    expect(keen.length).toBeLessThan(35);
    expect(Object.keys(r.commitments).map(Number)).toEqual(keen);
  });

  /** How many of 200 investors would join the round, each asked for the first time. */
  function keenOn({ w, r }: ReturnType<typeof bargain>, choosiness = 1): number {
    const investors = Array.from({ length: 200 }, () => mkInvestor(w, person(w, 1_000_000_00)));
    return investors.filter((p) => chooseTicket(w, p, r, choosiness) !== null).length;
  }

  it('like a good company with a good CEO, and a rising market, at the same price', () => {
    const keen = (quality: number, skill: number, sentiment = 0) => {
      const s = bargain();
      s.company.quality = quality;
      s.company.ceoId = mkPerson(s.w, { skill }).id;
      s.r.pricePerShare = 4_00;
      s.w.macro.sentiment = sentiment;
      // The price follows the market too: only the appraisal should tell them apart.
      s.r.pricePerShare *= trueValuation(s.w, s.company) / 4_000_000_00;
      return keenOn(s);
    };
    expect(keen(0.9, 0.5)).toBeGreaterThan(keen(0.5, 0.5));
    expect(keen(0.5, 0.9)).toBeGreaterThan(keen(0.5, 0.5));
    expect(keen(0.5, 0.5)).toBeGreaterThan(keen(0.1, 0.1));
    expect(keen(0.1, 0.1)).toBeLessThan(5);
    expect(keen(0.7, 0.7, 1)).toBeGreaterThan(keen(0.7, 0.7, -1));
  });

  it('are the choosier, the more rounds are open for each of them', () => {
    const { w, r, ...rest } = bargain();
    const { investing } = w.pack.params.model;
    investing.roundsPerInvestor = 2;
    investing.choosiness = [0.5, 3];
    for (let i = 0; i < 2; i++) mkInvestor(w, person(w, 0));
    expect(investorChoosiness(w)).toBe(0.5); // 1 round, 4 usual
    const openMore = (n: number) => {
      for (let i = 0; i < n; i++) {
        const c = mkCompany(w);
        issueShares(w, c.id, person(w, 0), 1_000);
        openRound(w, c.id, 1_000_000_00);
      }
    };
    openMore(4);
    expect(investorChoosiness(w)).toBe(1.25);
    r.status = 'void';
    expect(investorChoosiness(w)).toBe(1);
    openMore(20);
    expect(investorChoosiness(w)).toBe(3);

    r.pricePerShare = 3_00;
    const s = { w, r, ...rest };
    expect(keenOn(s, 0.5)).toBeGreaterThan(keenOn(s, 3));
  });

  it('still queue for a covered round if the company has a good name', () => {
    const queued = (nameFactor: number) => {
      const { w, r, company, angel } = bargain();
      w.pack.params.model.reputation.crowding = 1;
      company.nameFactor = nameFactor;
      for (let i = 0; i < 30; i++) mkInvestor(w, person(w, 1_000_000_00));
      expect(commit(w, r.id, angel, r.targetAmount)).toBe('ok');
      play(w, r.closesDay - w.day - 1);
      return Object.keys(r.commitments).length - 1;
    };
    expect(queued(2.5)).toBeGreaterThan(5);
    expect(queued(1.2)).toBeLessThan(queued(2.5));
    expect(queued(1)).toBe(0);
    expect(queued(0.5)).toBe(0);
  });

  it('get as many shares of a crowded round as the player who asks for the same', () => {
    const { w, co, r, angel, vc } = bargain();
    const player = person(w, 1_000_000_00);
    w.persons[player]!.isPlayer = true;
    w.playerId = player;
    for (const id of [angel, player]) expect(commit(w, r.id, id, 600_000_00)).toBe('ok');
    expect(commit(w, r.id, vc, 900_000_00)).toBe('ok');
    closeNow(w, r);
    const { shares } = w.companies[co]!;
    expect(Math.abs(shares[player]! - shares[angel]!)).toBeLessThanOrEqual(1);
    expect(shares[player]! * r.pricePerShare).toBeLessThan(600_000_00 / 2);
  });

  it('leave a round that is full to those who already hold shares', () => {
    const { w, co, r, company, angel, holders } = bargain();
    mkInvestor(w, holders[0]!);
    give(w, holders[0]!, 5_000_000_00);
    const latecomer = person(w, 1_000_000_00);
    mkInvestor(w, latecomer);
    expect(commit(w, r.id, angel, r.targetAmount)).toBe('ok');
    play(w, r.closesDay - w.day);
    expect(r.commitments[latecomer]).toBeUndefined();
    expect(r.commitments[holders[0]!]).toBeGreaterThan(0);
    expect(company.shares[holders[0]!]).toBeGreaterThan(1_000_000);
    expect(stake(w, co, latecomer)).toBe(0);
  });

  it('existing holders follow with their pro-rata, even outside their profile', () => {
    const { w, co, r, company } = bargain();
    const holder = person(w, 1_000_000_00);
    mkInvestor(w, holder, { stages: ['mature'] });
    issueShares(w, co, holder, 52_631); // about 5%
    const expected = Math.floor((r.targetAmount * 52_631) / company.sharesOutstanding);
    play(w, r.closesDay - w.day);
    expect(r.commitments).toEqual({ [holder]: expected });
  });

  it('computes a large pro-rata exactly', () => {
    const { w, co, company, r } = bargain(10_000_000_101);
    const holder = person(w, 100_000_000_00);
    const profile = mkInvestor(w, holder, { ticketMax: 100_000_000_000 });
    // 999,801 of 999,999 shares: the plain product is above 2^53 and rounds one cent low.
    company.shares = {};
    w.holdings = {};
    company.sharesOutstanding = 0;
    issueShares(w, co, holder, 999_801);
    issueShares(w, co, person(w, 0), 198);
    expect(chooseTicket(w, profile, r, 1)).toBe(9_998_020_099);
  });

  it('leaves no money or profile with the dead', () => {
    const { w, r, angel } = bargain();
    mkInvestor(w, angel);
    commit(w, r.id, angel, 700_000_00);
    w.persons[angel]!.familyId = 77;
    const heir = mkPerson(w, { familyId: 77 }).id;
    w.persons[angel]!.deathDay = w.day;
    settleDeath(w, angel);
    expect(r.commitments).toEqual({});
    expect([balance(w, angel), balance(w, heir)]).toEqual([0, 5_000_000_00]);
    expect(Object.keys(w.investorProfiles)).toEqual([String(heir)]);
    expect(w.investorProfiles[heir]).toMatchObject({ holderId: heir, kind: 'angel' });
    assertSound(w);
  });

  it('leaves everything to a newcomer rather than to a player of the same family', () => {
    const { w, angel } = bargain();
    mkInvestor(w, angel);
    w.persons[angel]!.familyId = 77;
    const player = mkPerson(w, { familyId: 77, isPlayer: true }).id;
    w.persons[angel]!.deathDay = w.day;
    settleDeath(w, angel);
    expect(balance(w, player)).toBe(0);
    const [heir] = Object.values(w.investorProfiles);
    expect(w.persons[heir!.holderId]).toMatchObject({ familyId: 77, isPlayer: false });
    expect([player, angel]).not.toContain(heir!.holderId);
  });
});

describe('aiEstimateValue', () => {
  it('is a stable guess around the truth for an outsider, renewed every quarter', () => {
    const { w, co, company } = setup();
    const truth = trueValuation(w, company);
    const guesses = Array.from({ length: 300 }, (_, i) => aiEstimateValue(w, 1000 + i, co) / truth);
    const reach = (1 + w.pack.params.knowledge.outsiderFinancialError) ** 0.9;
    expect(Math.min(...guesses)).toBeGreaterThanOrEqual(1 / reach - 1e-6);
    expect(Math.min(...guesses)).toBeLessThan(0.8);
    expect(Math.max(...guesses)).toBeLessThanOrEqual(reach + 1e-6);
    expect(Math.max(...guesses)).toBeGreaterThan(1.2);
    const first = aiEstimateValue(w, 1000, co);
    w.day += 89; // 31 March
    expect(aiEstimateValue(w, 1000, co)).toBe(first);
    w.day += 1;
    expect(aiEstimateValue(w, 1000, co)).not.toBe(first);
  });
});

describe('fund flows', () => {
  it('give funds more when the mood is high, and angels nothing', () => {
    const inflow = (sentiment: number) => {
      const w = mkWorld(1);
      w.macro.sentiment = sentiment;
      const funds = (['vc', 'pe', 'familyHolding'] as const).map((kind) => mkFund(w, { kind }).id);
      const angel = mkPerson(w).id;
      mkInvestor(w, angel);
      stepFundsYear(w);
      expect(balance(w, angel)).toBe(0);
      expect(totalCash(w)).toBe(0);
      return funds.map((id) => balance(w, id));
    };
    const [low, neutral, high] = [inflow(-1), inflow(0), inflow(1)];
    const { inflowY } = mkWorld(1).pack.params.model.funds;
    expect(neutral).toEqual([inflowY.vc, inflowY.pe, inflowY.familyHolding]);
    neutral.forEach((amount, i) => {
      expect(low[i]).toBeGreaterThanOrEqual(0);
      expect(low[i]).toBeLessThan(amount);
      expect(high[i]).toBeGreaterThan(amount);
    });
  });

  it('return most of the proceeds of an exit, within the cash available', () => {
    const w = mkWorld(1);
    const fund = mkFund(w).id;
    give(w, fund, 1_000_00);
    distributeExit(w, fund, 1_000_00);
    expect(balance(w, fund)).toBe(200_00); // fundDistributionRate is 0.8
    distributeExit(w, fund, 1_000_00);
    expect(balance(w, fund)).toBe(0);
    transfer(w, fund, WORLD, 5, 'costs');
    distributeExit(w, fund, 1_000_00);
    expect(balance(w, fund)).toBe(-5);
    expect(totalCash(w)).toBe(0);
    expect(() => distributeExit(w, 9999, 1)).toThrowError(/9999/);
  });
});
