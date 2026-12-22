import { describe, expect, it } from 'vitest';
import { assertCapTableConsistent, companiesOf, holdersOf, issueShares } from '../../src/engine/captable';
import { castVote, openMotion } from '../../src/engine/governance';
import { reputationFactor } from '../../src/engine/knowledge';
import { balance, totalCash, transfer } from '../../src/engine/ledger';
import { executeAcquisition, stepAcquisitionsMonth } from '../../src/engine/mna';
import { commit, openRound } from '../../src/engine/rounds';
import { ESCROW, WORLD } from '../../src/engine/types';
import type { Cents, Company, Id, Motion, World } from '../../src/engine/types';
import { trueValuation, trueValuePerShare } from '../../src/engine/valuation';
import { dropMotions, ignoreReputation, mkCompany, mkFund, mkInvestor, mkPerson, mkWorld, runDays } from './helpers';

const PRICE = 137;

function give(w: World, holderId: Id, cash: Cents): void {
  transfer(w, WORLD, holderId, cash, 'seed');
}

/** A target held by two people and a vc fund (300,001 shares), with some cash. */
function mkTarget(w: World, cash: Cents = 1_000_000_00, overrides: Partial<Company> = {}) {
  const c = mkCompany(w, { stage: 'early', revenueM: 1_000, costsM: 700, employees: 9, ...overrides });
  const people = [mkPerson(w).id, mkPerson(w).id] as const;
  const vc = mkFund(w).id;
  issueShares(w, c.id, people[0], 400_000);
  issueShares(w, c.id, people[1], 299_999);
  issueShares(w, c.id, vc, 300_001);
  if (cash >= 0) give(w, c.id, cash);
  else transfer(w, c.id, WORLD, -cash, 'costs');
  return { c, people, vc };
}

/** A large company of the same sector, with one shareholder. */
function mkBuyer(w: World, cash: Cents = 100_000_000_00, overrides: Partial<Company> = {}): Company {
  const buyer = mkCompany(w, {
    stage: 'growth', revenueM: 50_000, costsM: 40_000, employees: 100, ...overrides,
  });
  issueShares(w, buyer.id, mkPerson(w).id, 1_000_000);
  give(w, buyer.id, cash);
  return buyer;
}

function mkPe(w: World, cash: Cents = 100_000_000_00): Id {
  const { id } = mkFund(w, { kind: 'pe' });
  mkInvestor(w, id);
  give(w, id, cash);
  return id;
}

const acquisitions = (w: World): Motion[] =>
  Object.values(w.motions).filter((m) => m.kind === 'acquisition');

describe('executeAcquisition by a company', () => {
  it('pays every holder exactly and folds the target into the acquirer', () => {
    const w = mkWorld(1);
    const { c, people, vc } = mkTarget(w);
    const buyer = mkBuyer(w);
    const before = balance(w, buyer.id);

    expect(executeAcquisition(w, c.id, buyer.id, PRICE)).toBe(true);

    expect(balance(w, people[0])).toBe(400_000 * PRICE);
    expect(balance(w, people[1])).toBe(299_999 * PRICE);
    const proceeds = 300_001 * PRICE;
    const returned = Math.round(w.pack.params.fundDistributionRate * proceeds);
    expect(balance(w, vc)).toBe(proceeds - returned);
    expect(balance(w, buyer.id)).toBe(before - 1_000_000 * PRICE + 1_000_000_00);
    expect(buyer).toMatchObject({ revenueM: 51_000, costsM: 40_700, employees: 109 });
    expect(w.companies[c.id]).toBeUndefined();
    expect(w.cash[c.id]).toBeUndefined();
    expect(w.tombstones[c.id]).toMatchObject({ fate: 'acquired', acquirerId: buyer.id });
    for (const id of [...people, vc]) expect(companiesOf(w, id)).toEqual([]);
    expect(w.news).toMatchObject([
      { kind: 'acquired', companyId: c.id, data: { name: c.name, acquirerId: buyer.id } },
    ]);
    expect(totalCash(w)).toBe(0);
  });

  it('absorbs a negative balance and the debt of the target', () => {
    const w = mkWorld(1);
    const { c } = mkTarget(w, -5_000_00, { debt: 777 });
    const buyer = mkBuyer(w);
    const before = balance(w, buyer.id);
    executeAcquisition(w, c.id, buyer.id, PRICE);
    expect(balance(w, buyer.id)).toBe(before - 1_000_000 * PRICE - 5_000_00);
    expect(buyer.debt).toBe(777);
    expect(totalCash(w)).toBe(0);
  });

  it('does not pay for shares already held, and needs cash for the others only', () => {
    const w = mkWorld(1);
    const { c, people } = mkTarget(w, 0);
    const buyer = mkBuyer(w, 1_000_000 * PRICE);
    issueShares(w, c.id, buyer.id, 500_000);
    expect(executeAcquisition(w, c.id, buyer.id, PRICE)).toBe(true);
    expect(balance(w, buyer.id)).toBe(0);
    expect(balance(w, people[0])).toBe(400_000 * PRICE);
    expect(companiesOf(w, buyer.id)).toEqual([]);
    expect(totalCash(w)).toBe(0);
  });

  it('takes over the shares the target holds in other companies', () => {
    const w = mkWorld(1);
    const { c } = mkTarget(w);
    const buyer = mkBuyer(w);
    const other = mkCompany(w);
    issueShares(w, other.id, c.id, 70);
    issueShares(w, other.id, buyer.id, 30);
    executeAcquisition(w, c.id, buyer.id, PRICE);
    expect(other.shares).toEqual({ [buyer.id]: 100 });
    assertCapTableConsistent(w, other.id);
  });
});

describe('executeAcquisition by a pe fund', () => {
  it('makes the fund the sole holder of a company that lives on', () => {
    const w = mkWorld(1);
    const { c, people, vc } = mkTarget(w, 1_000_000_00, { seekingSaleUntil: w.day + 100 });
    w.playerId = people[1];
    const pe = mkPe(w);
    issueShares(w, c.id, pe, 1_000);
    const before = balance(w, pe);
    const backer = mkPerson(w).id;
    give(w, backer, 50_000_00);
    const round = openRound(w, c.id, 1_000_000_00);
    expect(commit(w, round.id, backer, 50_000_00)).toBe('ok');
    const motion = openMotion(w, c.id, 'dividend', null, { total: 1 });

    expect(executeAcquisition(w, c.id, pe, PRICE)).toBe(true);

    expect(holdersOf(w, c.id)).toEqual([{ holderId: pe, shares: 1_001_000 }]);
    assertCapTableConsistent(w, c.id);
    expect(balance(w, pe)).toBe(before - 1_000_000 * PRICE);
    expect(balance(w, people[0])).toBe(400_000 * PRICE);
    expect(balance(w, people[1])).toBe(299_999 * PRICE);
    expect(balance(w, vc)).toBe(300_001 * PRICE - Math.round(0.8 * 300_001 * PRICE));
    expect(w.companies[c.id]).toBe(c);
    expect(w.tombstones[c.id]).toBeUndefined();
    expect(balance(w, c.id)).toBe(1_000_000_00);
    expect(c.seekingSaleUntil).toBeNull();
    expect([round.status, motion.status]).toEqual(['void', 'void']);
    expect([balance(w, backer), balance(w, ESCROW)]).toEqual([50_000_00, 0]);
    expect(w.news).toMatchObject([{ kind: 'roundOpened' }, {
      kind: 'acquired', companyId: c.id, data: { name: c.name, acquirerId: pe }, concernsPlayer: true,
    }]);
    expect(totalCash(w)).toBe(0);
  });
});

describe('executeAcquisition refused', () => {
  const unchanged = (w: World, run: () => boolean) => {
    const before = JSON.stringify(w);
    expect(run()).toBe(false);
    expect(JSON.stringify(w)).toBe(before);
  };

  it('does nothing when the acquirer is gone or one cent short', () => {
    const w = mkWorld(1);
    const { c } = mkTarget(w);
    const poor = mkBuyer(w, 1_000_000 * PRICE - 1);
    const poorFund = mkPe(w, 1_000_000 * PRICE - 1);
    unchanged(w, () => executeAcquisition(w, c.id, 9_999, PRICE));
    unchanged(w, () => executeAcquisition(w, c.id, poor.id, PRICE));
    unchanged(w, () => executeAcquisition(w, c.id, poorFund, PRICE));
  });

  it('needs the cash to cover the negative balance of the target too', () => {
    for (const kind of ['company', 'pe'] as const) {
      const w = mkWorld(1);
      const { c } = mkTarget(w, -5_000_00);
      const needed = 1_000_000 * PRICE + 5_000_00;
      const acquirerId = kind === 'pe' ? mkPe(w, needed - 1) : mkBuyer(w, needed - 1).id;
      unchanged(w, () => executeAcquisition(w, c.id, acquirerId, PRICE));
      give(w, acquirerId, 1);
      w.pack.params.model.mna.cashCoverage = 1.1;
      unchanged(w, () => executeAcquisition(w, c.id, acquirerId, PRICE));
      w.pack.params.model.mna.cashCoverage = 1;
      expect(executeAcquisition(w, c.id, acquirerId, PRICE)).toBe(true);
      // The company pays off the overdraft; the fund leaves it in the company it now owns.
      expect(balance(w, acquirerId)).toBe(kind === 'pe' ? 5_000_00 : 0);
      expect(totalCash(w)).toBe(0);
    }
  });

  it('does nothing when the target is gone, listed, the acquirer or one of its holders', () => {
    const w = mkWorld(1);
    const { c } = mkTarget(w);
    const buyer = mkBuyer(w);
    unchanged(w, () => executeAcquisition(w, 9_999, buyer.id, PRICE));
    unchanged(w, () => executeAcquisition(w, buyer.id, buyer.id, PRICE));
    issueShares(w, buyer.id, c.id, 10);
    unchanged(w, () => executeAcquisition(w, c.id, buyer.id, PRICE));
    const pe = mkPe(w);
    c.listed = true;
    unchanged(w, () => executeAcquisition(w, c.id, pe, PRICE));
  });

  it('throws on an invalid price', () => {
    const w = mkWorld(1);
    const { c } = mkTarget(w);
    const buyer = mkBuyer(w);
    for (const price of [0, -1, 1.5, NaN]) {
      expect(() => executeAcquisition(w, c.id, buyer.id, price)).toThrow(/price/);
    }
  });
});

describe('stepAcquisitionsMonth', () => {
  /** A world where every eligible target gets an offer, with only `c` as possible target. */
  function certain(seed = 1) {
    const w = mkWorld(seed);
    ignoreReputation(w);
    const p = w.pack.params.model.mna.offerProbabilityM;
    Object.assign(p, { seed: 0, early: 1, growth: 0, mature: 0, decline: 0 });
    return { w, ...mkTarget(w) };
  }

  it('offers true value per share plus a premium within the range', () => {
    const { w, c } = certain();
    const buyer = mkBuyer(w);
    const fair = trueValuePerShare(w, c);
    const cash = JSON.stringify(w.cash);
    stepAcquisitionsMonth(w);
    const motions = acquisitions(w);
    expect(motions).toHaveLength(1);
    expect(motions[0]).toMatchObject({
      companyId: c.id, proposerId: null, status: 'open', payload: { acquirerId: buyer.id },
    });
    const [min, max] = w.pack.params.acquisitionPremium;
    expect(motions[0]!.payload.pricePerShare).toBeGreaterThanOrEqual(Math.floor(fair * (1 + min)));
    expect(motions[0]!.payload.pricePerShare).toBeLessThanOrEqual(Math.ceil(fair * (1 + max)));
    expect(JSON.stringify(w.cash)).toBe(cash);
    stepAcquisitionsMonth(w);
    expect(acquisitions(w)).toHaveLength(1);
  });

  it('offers more for a company with a good name, less for one with a bad name', () => {
    const offered = (quality: number) => {
      const { w, c } = certain();
      w.pack.params.model.reputation = { perQualityStar: 0.6, perCeoStar: 0.5, band: [0.35, 3.5], crowding: 0 };
      w.pack.params.acquisitionPremium = [0.2, 0.2];
      c.quality = quality;
      mkBuyer(w);
      stepAcquisitionsMonth(w);
      const ratio = acquisitions(w)[0]!.payload.pricePerShare! / trueValuePerShare(w, c);
      expect(ratio).toBeCloseTo(1.2 * reputationFactor(w, c), 1);
      return ratio;
    };
    expect(offered(0.95)).toBeGreaterThan(1.5);
    expect(offered(0.05)).toBeLessThan(0.9);
  });

  it('completes when the vote passes and changes nothing when it is rejected', () => {
    for (const vote of ['yes', 'no'] as const) {
      const { w, c, people } = certain();
      mkBuyer(w);
      stepAcquisitionsMonth(w);
      const state = () => {
        const companies = Object.values(w.companies).map((x) => ({ ...x, pendingMotionIds: [] }));
        return JSON.stringify([w.cash, companies, w.holdings, w.tombstones]);
      };
      const before = state();
      const resolved = runDays(w, 20, () => vote);
      expect(resolved.map((m) => m.status)).toEqual([vote === 'yes' ? 'passed' : 'rejected']);
      expect(state()).toBe(before);
      if (vote === 'no') continue;
      const { acquirerId, pricePerShare } = resolved[0]!.payload;
      expect(executeAcquisition(w, c.id, acquirerId!, pricePerShare!)).toBe(true);
      expect(balance(w, people[0])).toBe(400_000 * pricePerShare!);
    }
  });

  it('makes no offer without an eligible acquirer', () => {
    const cases: ((w: World, c: Company) => void)[] = [
      () => undefined,
      (w) => mkBuyer(w, undefined, { sectorId: w.pack.sectors[1]!.id }),
      (w) => mkBuyer(w, undefined, { stage: 'early', listed: true }),
      (w) => mkBuyer(w, undefined, { stage: 'decline' }),
      (w, c) => issueShares(w, mkBuyer(w).id, c.id, 5),
      // Rich enough to pay, but worth less than three times the target.
      (w, c) => {
        const buyer = mkBuyer(w, 2 * trueValuation(w, c));
        expect(trueValuation(w, buyer)).toBeLessThan(3 * trueValuation(w, c));
      },
      // Worth enough, but with no cash.
      (w) => {
        const month = { day: w.day, revenue: 1e12, profit: 0, cash: 0, valuation: 0 };
        mkBuyer(w, 0, { history: [month] });
      },
      (w) => mkPe(w, 1_000_00),
      (w) => (w.investorProfiles[mkPe(w)]!.stages = ['mature']),
      (w) => (w.investorProfiles[mkPe(w)]!.sectors = [w.pack.sectors[1]!.id]),
      (w) => delete w.investorProfiles[mkPe(w)],
      (w) => (w.funds[mkPe(w)]!.kind = 'vc'),
    ];
    cases.forEach((prepare, i) => {
      const { w, c } = certain();
      prepare(w, c);
      stepAcquisitionsMonth(w);
      expect(acquisitions(w), `case ${i}`).toEqual([]);
    });
  });

  it('counts the negative balance of the target in the cash an acquirer needs', () => {
    const offersWith = (cash: Cents) => {
      const { w, c } = certain();
      w.pack.params.acquisitionPremium = [0.2, 0.2];
      transfer(w, c.id, WORLD, balance(w, c.id) + 700_000_00, 'costs');
      const price = Math.round(trueValuePerShare(w, c) * 1.2);
      mkPe(w, 1_000_000 * price + cash);
      stepAcquisitionsMonth(w);
      return acquisitions(w).length;
    };
    expect(offersWith(700_000_00 - 1)).toBe(0);
    expect(offersWith(700_000_00)).toBe(1);
  });

  it('accepts a pe fund whose profile matches, unless it already owns everything', () => {
    const { w, c } = certain();
    const pe = mkPe(w);
    w.investorProfiles[pe]!.sectors = [c.sectorId];
    stepAcquisitionsMonth(w);
    expect(acquisitions(w)).toMatchObject([{ payload: { acquirerId: pe } }]);
    executeAcquisition(w, c.id, pe, PRICE);
    stepAcquisitionsMonth(w);
    expect(acquisitions(w).filter((m) => m.status === 'open')).toEqual([]);
  });

  it('leaves out companies that are listed, raising or already deciding on their exit', () => {
    const cases: ((w: World, c: Company) => void)[] = [
      (_w, c) => (c.listed = true),
      (_w, c) => (c.stage = 'idea'),
      (w, c) => openRound(w, c.id, 1_000_000_00),
      (w, c) => openMotion(w, c.id, 'capitalIncrease', null, { targetAmount: 1 }),
      (w, c) => openMotion(w, c.id, 'ipo', null),
      // Passed by an early vote, not applied yet.
      (w, c) => {
        const m = openMotion(w, c.id, 'ipo', null);
        for (const { holderId } of holdersOf(w, c.id).slice(0, 2)) castVote(w, m.id, holderId, 'yes');
        expect(m.status).toBe('passed');
      },
    ];
    cases.forEach((prepare, i) => {
      const { w, c } = certain();
      mkBuyer(w);
      prepare(w, c);
      stepAcquisitionsMonth(w);
      expect(acquisitions(w), `case ${i}`).toEqual([]);
    });
  });

  it('makes offers more often to companies seeking a sale and in good times', () => {
    const offers = (sentiment: number, seekingDays: number | null) => {
      const w = mkWorld(5);
      w.macro.sentiment = sentiment;
      w.pack.params.model.mna.offerProbabilityM.early = 0.1;
      const { c } = mkTarget(w);
      if (seekingDays !== null) c.seekingSaleUntil = w.day + seekingDays;
      mkPe(w);
      let count = 0;
      for (let i = 0; i < 2_000; i++) {
        stepAcquisitionsMonth(w);
        count += acquisitions(w).length;
        dropMotions(w);
      }
      return count / 2_000;
    };
    expect(offers(0, null)).toBeCloseTo(0.1, 1);
    expect(offers(0, 0)).toBeLessThan(0.15);
    expect(offers(0, 1)).toBeGreaterThan(0.45);
    expect(offers(0, 1)).toBeLessThan(0.55);
    expect(offers(1, 1)).toBeGreaterThan(0.7);
    expect(offers(-1, 1)).toBeLessThan(0.3);
  });

  it('is deterministic and favours acquirers with more cash', () => {
    const w = mkWorld(7);
    w.pack.params.model.mna.offerProbabilityM.early = 1;
    mkTarget(w);
    const rich = mkPe(w, 300_000_000_00);
    const other = mkPe(w, 100_000_000_00);
    const twin = JSON.parse(JSON.stringify(w)) as World;
    const wins: Record<Id, number> = { [rich]: 0, [other]: 0 };
    for (let i = 0; i < 1_000; i++) {
      stepAcquisitionsMonth(w);
      stepAcquisitionsMonth(twin);
      expect(JSON.stringify(twin.motions)).toBe(JSON.stringify(w.motions));
      wins[acquisitions(w)[0]!.payload.acquirerId!]! += 1;
      dropMotions(w);
      dropMotions(twin);
    }
    expect(wins[rich]! / 1_000).toBeGreaterThan(0.68);
    expect(wins[rich]! / 1_000).toBeLessThan(0.82);
  });
});
