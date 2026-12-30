import { describe, expect, it } from 'vitest';
import { isMinor } from '../../src/engine/kin';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { addMonths, isoFromDay, monthsBetween } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { loadDataPack } from '../../src/engine/datapack';
import { aiVote, castVote, openMotion } from '../../src/engine/governance';
import { checkInvariants } from '../../src/engine/invariants';
import { balance, totalCash, transfer } from '../../src/engine/ledger';
import { addNews } from '../../src/engine/news';
import { netWorth } from '../../src/engine/people';
import { largestCompanies, richestPersons } from '../../src/engine/rankings';
import { advanceDay, advanceDays } from '../../src/engine/tick';
import { addRole } from '../../src/engine/roles';
import { ESCROW, PUBLIC, WORLD } from '../../src/engine/types';
import type { Cents, Company, Id, MotionKind, Stage, World } from '../../src/engine/types';
import { annualProfit, annualRevenue, trueValuation } from '../../src/engine/valuation';
import { createWorld } from '../../src/engine/worldgen';
import { mkCompany, mkFund, mkInvestor, mkPerson, mkWorld, setSkill } from './helpers';

const pack = loadDataPack(rawFittizioIt);
const small = JSON.stringify(createWorld(pack, { seed: 1, scale: 0.1 }));
/** A copy, free to be changed, of the same small world on its first day. */
const smallWorld = () => JSON.parse(small) as World;

const give = (w: World, id: Id, cash: Cents) => transfer(w, WORLD, id, cash, 'seed');

/** A year of equal months, up to today. */
const history = (w: World, revenue: Cents, profit: Cents) =>
  Array.from({ length: 12 }, (_, i) => (
    { day: addMonths(w.day, i - 11), revenue, profit, cash: 0, valuation: 0 }));

/** An empty world but for one healthy company, led by its first holder. */
function oneCompany(overrides: Partial<Company> = {}, shares = [700_000, 300_000]) {
  const w = mkWorld(3);
  const holders = shares.map(() => mkPerson(w).id);
  const c = mkCompany(w, {
    ceoId: holders[0]!, stage: 'growth', revenueM: 500_000_00, costsM: 400_000_00,
    history: history(w, 500_000_00, 100_000_00), ...overrides,
  });
  holders.forEach((id, i) => issueShares(w, c.id, id, shares[i]!));
  give(w, c.id, 1_000_000_00);
  return { w, c, holders };
}

/** Opens a motion that the private holders pass at once. */
function pass(w: World, c: Company, kind: MotionKind, payload: Record<string, number> = {}) {
  const m = openMotion(w, c.id, kind, null, payload);
  for (const id of Object.keys(c.shares).map(Number)) {
    if (id !== PUBLIC && m.status === 'open') castVote(w, m.id, id, 'yes');
  }
  expect(m.status).toBe('passed');
  return m;
}

const kinds = (w: World) => w.news.map((n) => n.kind);

describe('createWorld', () => {
  it('starts on the configured date with a history', () => {
    const w = createWorld(pack, { seed: 1, scale: 0.1 });
    expect(isoFromDay(w.day)).toBe('2027-01-01');
    expect(w.startDay).toBe(w.day);
    expect(w.playerId).toBeNull();
    expect(w.news.length).toBeGreaterThan(0);
    expect(w.news.every((n) => n.day > addMonths(w.day, -24))).toBe(true);
    expect(checkInvariants(w)).toEqual([]);
    const other = createWorld(pack, { seed: 1, scale: 0.02, startIso: '2030-05-17' });
    expect(isoFromDay(other.day)).toBe('2030-05-17');
    expect(checkInvariants(other)).toEqual([]);
  }, 30_000);

  it('refuses a senseless scale', () => {
    for (const scale of [0, -1, NaN, Infinity]) {
      expect(() => createWorld(pack, { seed: 1, scale })).toThrowError(/scale/);
    }
  });

  describe('before the warm-up', () => {
    const still = structuredClone(pack);
    still.params.warmupMonths = 0;
    const w = createWorld(still, { seed: 4, scale: 0.5 });
    const companies = Object.values(w.companies);
    const at = (stage: Stage) => companies.filter((c) => c.stage === stage);

    it('has the size asked for and only money from outside', () => {
      expect(companies).toHaveLength(1000);
      // The people asked for, and those who came since the companies hired, to sit on their boards:
      // nobody is sent to more than a few, so some come from outside; never more than a quarter as many again.
      const more = Object.keys(w.persons).length - 2500;
      expect(more).toBeGreaterThanOrEqual(0);
      expect(more).toBeLessThanOrEqual(2500 / 4);
      expect(Object.keys(w.investorProfiles)).toHaveLength(75);
      expect(new Set(Object.values(w.investorProfiles).map((p) => p.kind)).size).toBe(4);
      expect(totalCash(w)).toBe(0);
      expect(checkInvariants(w)).toEqual([]);
    });

    it('has companies of every sector and stage, most of them young and small', () => {
      expect(new Set(companies.map((c) => c.sectorId)).size).toBe(pack.sectors.length);
      const young = at('idea').length + at('seed').length + at('early').length;
      expect(young).toBeGreaterThan(500);
      expect(at('mature').length).toBeGreaterThan(50);
      expect(at('mature').length).toBeLessThan(150);
      expect(at('decline').length).toBeGreaterThan(0);
      for (const c of companies) {
        const p = pack.params.model.worldgen;
        const age = monthsBetween(c.foundedDay, w.day);
        expect(age).toBeGreaterThanOrEqual(p.ageMonths[c.stage][0]);
        expect(age).toBeLessThanOrEqual(p.ageMonths[c.stage][1]);
      }
      const names = new Set(companies.map((c) => c.name));
      expect(names.size).toBe(companies.length);
    });

    it('gives companies accounts that support their figures from day one', () => {
      for (const c of companies) {
        const age = monthsBetween(c.foundedDay, w.day);
        expect(c.history.length).toBeGreaterThanOrEqual(Math.min(age, 24));
        const last = c.history.at(-1);
        if (last === undefined) continue;
        expect([last.day, last.cash, last.revenue]).toEqual([w.day, balance(w, c.id), c.revenueM]);
        expect(last.valuation).toBe(trueValuation(w, c));
        expect(balance(w, c.id)).toBeGreaterThanOrEqual(0);
      }
      const gate = pack.params.model.stageGates.mature.minRevenueY;
      for (const c of at('mature')) expect(annualRevenue(c)).toBeGreaterThanOrEqual(gate);
      for (const c of at('idea')) expect(annualRevenue(c)).toBe(0);
    });

    it('has founders and, in later stages, investors among the holders', () => {
      const backed = (c: Company) =>
        Object.keys(c.shares).some((id) => w.investorProfiles[Number(id)] !== undefined);
      expect(at('idea').some(backed)).toBe(false);
      expect(at('early').filter(backed).length).toBeGreaterThan(0.9 * at('early').length);
      for (const c of companies) {
        expect(c.shares[c.ceoId]).toBeGreaterThan(0);
        expect(w.heldSince[`${c.ceoId}:${c.id}`]).toBe(c.foundedDay);
        const founder = w.persons[c.ceoId]!;
        expect(monthsBetween(founder.birthDay, c.foundedDay)).toBeGreaterThanOrEqual(20 * 12);
      }
    });

    it('has a few listed companies, with a price and a float', () => {
      const listed = companies.filter((c) => c.listed);
      expect(listed.length).toBeGreaterThan(0);
      expect(listed.length).toBeLessThan(0.4 * at('mature').length);
      const [min, max] = pack.params.ipoFloat;
      for (const c of listed) {
        expect(c.price).toBeGreaterThan(0);
        const float = c.shares[PUBLIC]! / c.sharesOutstanding;
        expect(float).toBeGreaterThan(min - 1e-6);
        expect(float).toBeLessThan(max + 1e-6);
      }
      expect(companies.some((c) => !c.listed && PUBLIC in c.shares)).toBe(false);
    });
  });
});

describe('advanceDay', () => {
  it('is deterministic', () => {
    const a = createWorld(pack, { seed: 7, scale: 0.1 });
    const b = createWorld(pack, { seed: 7, scale: 0.1 });
    advanceDays(a, 400);
    advanceDays(b, 400);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  }, 30_000);

  it('differs across seeds and survives a save round-trip mid-run', () => {
    const a = createWorld(pack, { seed: 7, scale: 0.1 });
    expect(JSON.stringify({ ...a, seed: 1 })).not.toBe(small);
    advanceDays(a, 200);
    const c = JSON.parse(JSON.stringify(a)) as World;
    advanceDays(a, 200);
    advanceDays(c, 200);
    expect(JSON.stringify(c)).toBe(JSON.stringify(a));
  }, 30_000);

  it('keeps the world healthy for 10 years, in which everything happens', () => {
    const w = smallWorld();
    const seen = new Set<string>();
    for (let month = 0; month < 120; month++) {
      advanceDays(w, addMonths(w.day, 1) - w.day);
      expect(checkInvariants(w), isoFromDay(w.day)).toEqual([]);
      for (const n of w.news) seen.add(n.kind);
    }
    for (const kind of ['founded', 'bankrupt', 'acquired', 'ipo', 'dividend']) {
      expect(seen, kind).toContain(kind);
    }
    expect(Object.values(w.past).some((p) => p.why.length > 0)).toBe(true);
    expect(Object.values(w.persons).every((p) => p.deathDay === null)).toBe(true);
  }, 60_000);

  it('runs a year at full scale in seconds', () => {
    const w = createWorld(pack, { seed: 2 });
    const start = performance.now();
    advanceDays(w, 365);
    // Usually about a second: the margin is for slow machines.
    expect(performance.now() - start).toBeLessThan(8_000);
  }, 60_000);

  it('lets everyone trade listed shares again every day', () => {
    const w = mkWorld(1);
    w.tradedToday = { '10:11': 5 };
    advanceDay(w);
    expect(w.tradedToday).toEqual({});
  });

  it('settles the deaths of the year', () => {
    const { w, c, holders } = oneCompany();
    w.persons[holders[0]!]!.birthDay = addMonths(w.day, -110 * 12); // certain to die
    w.day = addMonths(w.day, 12) - 1;
    advanceDay(w);
    expect(w.persons[holders[0]!]).toBeUndefined();
    expect(c.shares[holders[0]!]).toBeUndefined();
    expect(checkInvariants(w)).toEqual([]);
  });
});

describe('outcomes of motions', () => {
  it('opens a round after a capital increase, unless one is open', () => {
    const { w, c } = oneCompany();
    const m = pass(w, c, 'capitalIncrease', { targetAmount: 100_000_00 });
    advanceDay(w);
    expect(m.reported).toBe(true);
    const [round, ...others] = Object.values(w.rounds);
    expect(others).toEqual([]);
    expect(round).toMatchObject({ companyId: c.id, targetAmount: 100_000_00, status: 'open' });
    pass(w, c, 'capitalIncrease', { targetAmount: 200_000_00 });
    advanceDay(w);
    expect(Object.values(w.rounds)).toEqual([round]);
  });

  it('completes an acquisition, or nothing if the acquirer can no longer pay', () => {
    for (const cash of [2_000_000_00, 1_999_999_99]) {
      const { w, c, holders } = oneCompany();
      const fund = mkFund(w, { kind: 'pe' }).id;
      give(w, fund, cash);
      pass(w, c, 'acquisition', { acquirerId: fund, pricePerShare: 2_00 });
      advanceDay(w);
      if (cash === 2_000_000_00) {
        expect(c.shares).toEqual({ [fund]: 1_000_000 });
        expect(balance(w, holders[0]!)).toBe(1_400_000_00);
      } else {
        expect(c.shares).toEqual({ [holders[0]!]: 700_000, [holders[1]!]: 300_000 });
        expect(balance(w, fund)).toBe(cash);
      }
      expect(checkInvariants(w)).toEqual([]);
    }
  });

  it('lists a company', () => {
    const { w, c } = oneCompany();
    pass(w, c, 'ipo');
    advanceDay(w);
    expect(c.listed).toBe(true);
    expect(c.shares[PUBLIC]).toBeGreaterThan(0);
    // Asked again by mistake: nothing more to do.
    pass(w, c, 'ipo');
    const { sharesOutstanding } = c;
    advanceDay(w);
    expect(c.sharesOutstanding).toBe(sharesOutstanding);
  });

  it('pays a dividend', () => {
    const { w, c, holders } = oneCompany();
    pass(w, c, 'dividend', { total: 500_000_00 });
    advanceDay(w);
    expect(holders.map((id) => balance(w, id))).toEqual([350_000_00, 150_000_00]);
  });

  it('replaces the CEO', () => {
    const { w, c, holders } = oneCompany();
    pass(w, c, 'replaceCeo');
    advanceDay(w);
    expect(c.ceoId).not.toBe(holders[0]);
    expect(w.persons[c.ceoId]!.deathDay).toBeNull();
    expect(w.roles).toEqual({
      [c.ceoId]: [{ personId: c.ceoId, companyId: c.id, kind: 'ceo', area: null, sinceDay: w.day }],
    });
    expect(c.ceoSinceDay).toBe(w.day);
    expect(w.news).toMatchObject([
      { kind: 'ceoChanged', companyId: c.id, personId: c.ceoId },
    ]);
  });

  it('liquidates a company', () => {
    const { w, c, holders } = oneCompany();
    pass(w, c, 'liquidation');
    advanceDay(w);
    expect(w.companies[c.id]).toBeUndefined();
    expect(w.tombstones[c.id]!.fate).toBe('liquidated');
    expect(holders.map((id) => balance(w, id))).toEqual([700_000_00, 300_000_00]);
  });

  it('puts a company up for sale for a year', () => {
    const { w, c } = oneCompany();
    pass(w, c, 'seekSale');
    advanceDay(w);
    expect(c.seekingSaleUntil).toBe(w.day + 365);
  });

  it('does nothing after a rejection', () => {
    const { w, c, holders } = oneCompany();
    const m = openMotion(w, c.id, 'liquidation', null);
    castVote(w, m.id, holders[0]!, 'no');
    advanceDay(w);
    expect(m).toMatchObject({ status: 'rejected', reported: true });
    expect(w.companies[c.id]).toBe(c);
  });

  it('does nothing for a company removed earlier on the same day', () => {
    const others: [MotionKind, Record<string, number>][] = [
      ['capitalIncrease', { targetAmount: 100_000_00 }],
      ['acquisition', { acquirerId: 9999, pricePerShare: 1_00 }],
      ['ipo', {}],
      ['dividend', { total: 500_000_00 }],
      ['replaceCeo', {}],
      ['seekSale', {}],
    ];
    const { w, c, holders } = oneCompany();
    pass(w, c, 'liquidation');
    const motions = others.map(([kind, payload]) => pass(w, c, kind, payload));
    advanceDay(w);
    expect(motions.every((m) => m.reported)).toBe(true);
    expect(kinds(w)).toEqual(['liquidated']);
    expect(holders.map((id) => balance(w, id))).toEqual([700_000_00, 300_000_00]);
    expect([w.rounds, w.companies, w.roles]).toEqual([{}, {}, {}]);
    expect(checkInvariants(w)).toEqual([]);
  });

  describe('of the former shareholders, once a fund has bought the company', () => {
    /** The fund's purchase and the other motions, all passed on the same day. */
    function sold(...others: [MotionKind, Record<string, number>][]) {
      const s = oneCompany();
      const fund = mkFund(s.w, { kind: 'pe' }).id;
      give(s.w, fund, 2_000_000_00);
      const sale = pass(s.w, s.c, 'acquisition', { acquirerId: fund, pricePerShare: 2_00 });
      const motions = others.map(([kind, payload]) => pass(s.w, s.c, kind, payload));
      return { ...s, fund, sale, motions };
    }

    it('do not liquidate it or put it up for sale', () => {
      const { w, c, fund, sale, motions } = sold(['liquidation', {}], ['seekSale', {}]);
      advanceDay(w);
      expect(w.companies[c.id]).toBe(c);
      expect(c.shares).toEqual({ [fund]: 1_000_000 });
      expect(c.seekingSaleUntil).toBeNull();
      expect(kinds(w)).toEqual(['acquired']);
      expect([sale, ...motions].map((m) => m.status)).toEqual(['passed', 'void', 'void']);
      expect(checkInvariants(w)).toEqual([]);
    });

    it('do not pay a dividend', () => {
      const { w, c, holders, motions } = sold(['dividend', { total: 500_000_00 }]);
      advanceDay(w);
      expect(balance(w, c.id)).toBe(1_000_000_00);
      expect(holders.map((id) => balance(w, id))).toEqual([1_400_000_00, 600_000_00]);
      expect(kinds(w)).toEqual(['acquired']);
      expect(motions[0]!.status).toBe('void');
    });

    it('still apply if the fund could not pay, and in other companies', () => {
      const { w, c, fund } = sold(['seekSale', {}]);
      transfer(w, fund, WORLD, 1, 'living');
      const other = mkCompany(w, { ceoId: c.ceoId });
      issueShares(w, other.id, c.ceoId, 100);
      pass(w, other, 'seekSale');
      advanceDay(w);
      expect(c.seekingSaleUntil).toBe(w.day + 365);
      expect(other.seekingSaleUntil).toBe(w.day + 365);
    });

    it('are all news for a player who has lost their shares', () => {
      const { w, holders, sale, motions } = sold(['dividend', { total: 500_000_00 }]);
      w.playerId = holders[1]!;
      advanceDay(w);
      expect(kinds(w)).toEqual(['motionResolved', 'motionResolved', 'acquired']);
      expect(w.news.slice(0, 2).map((n) => n.data.motionId)).toEqual([sale.id, motions[0]!.id]);
      expect(w.news.every((n) => n.concernsPlayer)).toBe(true);
    });
  });

  it('are news for the player only in their own companies', () => {
    const { w, c, holders } = oneCompany();
    pass(w, c, 'seekSale');
    advanceDay(w);
    expect(kinds(w)).toEqual([]);
    w.playerId = holders[1]!;
    const m = pass(w, c, 'liquidation'); // the player is left with no shares
    advanceDay(w);
    expect(w.news).toMatchObject([
      {
        kind: 'motionResolved', companyId: c.id, concernsPlayer: true,
        data: { motionId: m.id, motion: 'liquidation', outcome: 'passed' },
      },
      { kind: 'liquidated' },
    ]);
  });
});

describe('aiVote', () => {
  function votes(kind: MotionKind, overrides: Partial<Company> = {}, payload = {}) {
    const s = oneCompany(overrides);
    const m = openMotion(s.w, s.c.id, kind, null, payload);
    return { ...s, m, vote: (holderId: Id) => aiVote(s.w, m, holderId) };
  }

  it('abstains for the public, the player and whoever does not exist', () => {
    const { w, holders, vote } = votes('dividend');
    const [ceo, player] = holders as [Id, Id];
    expect([ceo, player].map(vote)).toEqual(['yes', 'yes']);
    w.playerId = player;
    expect([PUBLIC, player, 9999].map(vote)).toEqual([null, null, null]);
    expect(vote(mkFund(w).id)).toBe('yes');
    expect(vote(mkCompany(w).id)).toBe('yes');
  });

  it('accepts an offer worth the holder estimate, and 20% more from the founder in charge', () => {
    const { w, c, holders, m, vote } = votes('acquisition');
    const [ceo, other] = holders as [Id, Id];
    const lowest = (id: Id) => {
      m.payload.pricePerShare = 1;
      while (vote(id) === 'no') m.payload.pricePerShare += 1;
      return (m.payload.pricePerShare * c.sharesOutstanding) / trueValuation(w, c);
    };
    const [fromCeo, fromOther] = [lowest(ceo), lowest(other)];
    c.ceoId = other;
    expect(lowest(ceo) * 1.2).toBeCloseTo(fromCeo, 1);
    expect(lowest(other)).toBeCloseTo(fromOther * 1.2, 1);
    expect(fromOther).toBeGreaterThan(0.85);
    expect(fromOther).toBeLessThan(1.15);
  });

  it('asks no more of who leads the company without having founded it', () => {
    const { w, c, holders, m, vote } = votes('acquisition');
    const [founder] = holders as [Id, Id];
    const lowest = (id: Id) => {
      m.payload.pricePerShare = 1;
      while (vote(id) === 'no') m.payload.pricePerShare += 1;
      return m.payload.pricePerShare;
    };
    // An executive who got shares with the post, years later, and now leads the company.
    w.day += 400;
    const hired = mkPerson(w).id;
    issueShares(w, c.id, hired, 1_000);
    const asHolder = lowest(hired);
    c.ceoId = hired;
    expect(lowest(hired)).toBe(asHolder);
    // The founder in charge does ask for more.
    const plain = lowest(founder);
    c.ceoId = founder;
    expect(lowest(founder)).toBeGreaterThan(plain * 1.15);
  });

  it('gives new money only to a company that needs it', () => {
    expect(votes('capitalIncrease').vote(10)).toBe('no');
    // Losing lately, after a good year, with two months of cash left.
    const { w, c, holders, vote } = votes('capitalIncrease');
    const [major, minor] = holders as [Id, Id];
    for (const p of c.history.slice(-3)) p.profit = -200_000_00;
    expect(balance(w, c.id)).toBeLessThan(6 * 200_000_00);
    expect(annualProfit(c)).toBeGreaterThan(0);
    expect([vote(major), vote(minor)]).toEqual(['no', 'yes']);
    for (const p of c.history) p.profit = -200_000_00;
    expect([vote(major), vote(minor)]).toEqual(['yes', 'yes']);
  });

  it('is always for a listing or a dividend', () => {
    for (const kind of ['ipo', 'dividend'] as const) {
      const { holders, vote } = votes(kind);
      expect(holders.map(vote)).toEqual(['yes', 'yes']);
    }
  });

  it('sends away a CEO who looks poor', () => {
    const { w, c, holders, vote } = votes('replaceCeo');
    // Only where the company is in trouble too (R71): a poor CEO of a company that does well stays.
    setSkill(w.persons[c.ceoId]!, 0);
    expect(vote(holders[1]!)).toBe('no');
    c.distressMonths = 1;
    for (const [skill, expected] of [[0, 'yes'], [1, 'no']] as const) {
      setSkill(w.persons[c.ceoId]!, skill);
      expect(vote(holders[1]!)).toBe(expected);
    }
  });

  it('liquidates only what is in decline and losing money', () => {
    const outcome = (stage: Stage, profit: Cents) => {
      const { c, holders, vote } = votes('liquidation', { stage });
      for (const p of c.history) p.profit = profit;
      return vote(holders[1]!);
    };
    expect(outcome('decline', -1_00)).toBe('yes');
    expect(outcome('decline', 1_00)).toBe('no');
    expect(outcome('mature', -1_00)).toBe('no');
  });

  it('seeks a sale in decline, or as a fund after more years than the pack says', () => {
    expect(votes('seekSale', { stage: 'decline' }).vote(10)).toBe('yes');
    const { w, c, holders, vote } = votes('seekSale');
    const fund = mkFund(w).id;
    issueShares(w, c.id, fund, 1_000);
    w.day = addMonths(w.day, 12 * w.pack.params.team.board.fundExitYears);
    expect([vote(fund), vote(holders[1]!)]).toEqual(['no', 'no']);
    w.day += 1;
    expect([vote(fund), vote(holders[1]!)]).toEqual(['yes', 'no']);
  });

  it('draws nothing from the generator of the world', () => {
    for (const kind of ['acquisition', 'replaceCeo'] as const) {
      const { w, holders, vote } = votes(kind, {}, { acquirerId: 1, pricePerShare: 10_00 });
      const before = JSON.stringify(w);
      holders.forEach(vote);
      expect(JSON.stringify(w)).toBe(before);
    }
  });
});

describe('checkInvariants', () => {
  const firstCompany = (w: World) => w.companies[w.companyIds[0]!]!;
  const openRoundOf = (w: World) => Object.values(w.rounds).find((r) => r.status === 'open')!;
  /** The end of a company as a careless caller would do it. */
  const vanish = (w: World, c: Company) => {
    delete w.companies[c.id];
    w.companyIds = w.companyIds.filter((id) => id !== c.id);
  };

  const cases: [string, (w: World) => void, RegExp][] = [
    ['a dead member of a family', (w) => {
      const p = mkPerson(w);
      p.deathDay = w.day;
    }, /member \d+ is dead or missing/],
    ['a person left out of their family', (w) => {
      Object.values(w.families)[0]!.memberIds.pop();
    }, /families have \d+ members/],
    ['a member of another family', (w) => (mkPerson(w).familyId = 1), /is of another family/],
    ['money from nowhere', (w) => (w.cash[WORLD]! += 1), /total cash is 1$/],
    ['shares that do not add up', (w) => (firstCompany(w).sharesOutstanding += 1), /shares sum to/],
    ['a holding missing from the index', (w) => {
      const c = firstCompany(w);
      const holder = Number(Object.keys(c.shares)[0]);
      w.holdings[holder] = w.holdings[holder]!.filter((id) => id !== c.id);
      delete w.heldSince[`${holder}:${c.id}`];
    }, /holdings of \d+: company \d+ is missing/],
    ['an indexed holding that does not exist', (w) => {
      const holder = Object.keys(w.persons).map(Number).find((id) => !(id in w.holdings))!;
      w.holdings[holder] = [w.companyIds[0]!];
    }, /no shares of company/],
    ['holdings out of order', (w) => {
      Object.values(w.holdings).find((ids) => ids.length > 1)!.reverse();
    }, /holdings of \d+: company \d+ is missing or out of place/],
    ['an empty index entry', (w) => (w.holdings[99_999_999] = []), /empty entry/],
    ['a holding without a start', (w) => {
      delete w.heldSince[Object.keys(w.heldSince)[0]!];
    }, /holder \d+ has no start in heldSince/],
    ['a start without a holding', (w) => (w.heldSince['1:2'] = 0), /heldSince has \d+ entries/],
    ['a start under the wrong name', (w) => {
      delete w.heldSince[Object.keys(w.heldSince)[0]!];
      w.heldSince['1:2'] = 0;
    }, /holder \d+ has no start in heldSince/],
    ['a ticket with a fraction of a cent', (w) => {
      Object.values(w.investorProfiles)[0]!.ticketMin += 0.5;
    }, /investor \d+: ticketMin is \d+\.5$/],
    ['a negative ticket', (w) => (Object.values(w.investorProfiles)[0]!.ticketMax = -1),
      /investor \d+: ticketMax is -1$/],
    ['a market that is not a number', (w) => (Object.values(w.markets)[0]!.size = NaN),
      /market of \w+: size is NaN/],
    ['a dead holder', (w) => {
      const c = firstCompany(w);
      const holder = Object.keys(c.shares).map(Number).find((id) => w.persons[id])!;
      w.persons[holder]!.deathDay = w.day;
    }, /holder \d+ does not exist/],
    ['an unknown holder', (w) => issueShares(w, w.companyIds[0]!, 99_999_999, 1),
      /holder 99999999 does not exist/],
    ['a person in debt', (w) => {
      const id = Number(Object.keys(w.persons)[0]);
      transfer(w, id, WORLD, balance(w, id) + 1, 'living');
    }, /person \d+ has negative cash -1$/],
    ['a fund in debt', (w) => {
      const id = Number(Object.keys(w.funds)[0]);
      transfer(w, id, WORLD, balance(w, id) + 1, 'living');
    }, /fund \d+ has negative cash -1$/],
    ['escrow without a commitment', (w) => transfer(w, WORLD, ESCROW, 7, 'investment'),
      /escrow holds/],
    ['a dead CEO', (w) => {
      const c = firstCompany(w);
      c.ceoId = mkPerson(w, { deathDay: w.day }).id;
    }, /CEO \d+ is dead or missing/],
    ['a missing CEO', (w) => (firstCompany(w).ceoId = 0), /CEO 0 is dead or missing/],
    ['cash that is not a number', (w) => (w.cash[w.companyIds[0]!] = NaN), /cash: \d+ is NaN/],
    ['fractions of a cent', (w) => (firstCompany(w).revenueM += 0.5), /revenueM is .*\.5$/],
    ['a price that is not a number', (w) => (firstCompany(w).price = NaN), /price is NaN/],
    ['broken accounts', (w) => {
      Object.values(w.companies).find((c) => c.history.length > 3)!.history[2]!.profit = NaN;
    }, /on day -?\d+: profit is NaN/],
    ['fractions of a share', (w) => {
      const c = firstCompany(w);
      const holder = Number(Object.keys(c.shares)[0]);
      c.shares[holder]! += 0.5;
      c.sharesOutstanding += 0.5;
    }, /has \d+\.5 shares/],
    ['a commitment that is not a number', (w) => (openRoundOf(w).commitments[10] = NaN),
      /round \d+: 10 is NaN/],
    ['a sentiment that is not a number', (w) => (w.macro.sentiment = NaN), /macro: sentiment/],
    ['a motion left open by a company that is gone', (w) => {
      const m = Object.values(w.motions).find((x) => x.status === 'open')!;
      vanish(w, w.companies[m.companyId]!);
    }, /motion \d+ is open for missing company/],
    ['a round left open by a company that is gone', (w) => {
      vanish(w, w.companies[openRoundOf(w).companyId]!);
    }, /round \d+ is open for missing company/],
    ['a list of companies out of step', (w) => w.companyIds.pop(), /companyIds does not list/],
    ['a list of motions out of order', (w) => w.motionIds.reverse(), /motionIds is not ascending/],
    ['a list of rounds with one too many', (w) => w.roundIds.push(99_999_999),
      /roundIds lists missing 99999999/],
    ['a forgotten pending motion', (w) => {
      const m = Object.values(w.motions).find((x) => x.status === 'open')!;
      w.companies[m.companyId]!.pendingMotionIds = [];
    }, /motion \d+ is not pending/],
    ['pending motions out of order', (w) => {
      const c = firstCompany(w);
      for (const kind of ['seekSale', 'replaceCeo'] as const) openMotion(w, c.id, kind, null);
      c.pendingMotionIds.reverse();
    }, /company \d+: pending motions not ascending/],
    ['a motion pending for too long', (w) => {
      const m = Object.values(w.motions).find((x) => x.reported && w.companies[x.companyId])!;
      w.companies[m.companyId]!.pendingMotionIds.push(m.id);
    }, /motions listed as pending/],
    ['a forgotten round', (w) => (w.companies[openRoundOf(w).companyId]!.lastRoundId = null),
      /is open but not the latest/],
    ['a round of someone else', (w) => {
      const c = Object.values(w.companies).find((x) => x.lastRoundId === null)!;
      c.lastRoundId = w.roundIds[0]!;
    }, /last round is null/],
    ['a wrong count of news', (w) => (w.playerNewsCount += 1), /0 news about the player, 1/],
    ['a post of somebody dead', (w) => {
      const p = mkPerson(w, { deathDay: w.day });
      addRole(w, { personId: p.id, companyId: w.companyIds[0]!, kind: 'director', area: null, sinceDay: w.day });
    }, /roles of \d+: dead or missing/],
    ['an empty list of posts', (w) => (w.roles[mkPerson(w).id] = []), /roles of \d+: empty/],
    ['posts out of order', (w) => {
      const c = firstCompany(w);
      const other = w.companies[w.companyIds[1]!]!;
      for (const board of [c, other]) {
        board.board = {
          size: 3, chairId: null, chairSinceDay: null, investorRights: [],
          seats: [{ personId: c.ceoId, kind: 'independent', holderId: null, sinceDay: w.day }],
        };
        addRole(w, { personId: c.ceoId, companyId: board.id, kind: 'director', area: null, sinceDay: w.day });
      }
      w.roles[c.ceoId]!.reverse();
    }, /roles of \d+: not in order/],
    ['a post that the company does not know', (w) => {
      const c = firstCompany(w);
      addRole(w, { personId: mkPerson(w).id, companyId: c.id, kind: 'cLevel', area: 'product', sinceDay: w.day });
    }, /roles of \d+: company \d+ has no such cLevel \(product\)/],
    ['a post in a company that is gone', (w) => {
      addRole(w, { personId: mkPerson(w).id, companyId: 99_999_999, kind: 'director', area: null, sinceDay: w.day });
    }, /roles of \d+: company 99999999 has no such director/],
    ['two people leading a company', (w) => {
      const c = firstCompany(w);
      addRole(w, { personId: mkPerson(w).id, companyId: c.id, kind: 'ceo', area: null, sinceDay: w.day });
    }, /roles of \d+: company \d+ has no such ceo/],
    ['a CEO the index does not know', (w) => {
      const c = firstCompany(w);
      c.ceoId = mkPerson(w).id;
    }, /company \d+: ceoId is held by \d+, who has no such post/],
    ['a director the index does not know', (w) => {
      firstCompany(w).board = {
        size: 3, chairId: null, chairSinceDay: null, investorRights: [],
        seats: [{ personId: mkPerson(w).id, kind: 'independent', holderId: null, sinceDay: w.day }],
      };
    }, /company \d+: board.seats.0 is held by \d+, who has no such post/],
    ['a Chair who has no seat', (w) => {
      const c = firstCompany(w);
      c.board = { size: 3, chairId: c.ceoId, chairSinceDay: w.day, investorRights: [], seats: [] };
    }, /company \d+: its Chair \d+ has no seat/],
    ['a Chair recorded as a plain director', (w) => {
      const c = firstCompany(w);
      const p = mkPerson(w).id;
      c.board = {
        size: 3, chairId: p, chairSinceDay: w.day, investorRights: [],
        seats: [{ personId: p, kind: 'independent', holderId: null, sinceDay: w.day }],
      };
      addRole(w, { personId: p, companyId: c.id, kind: 'director', area: null, sinceDay: w.day });
    }, /company \d+: board.seats.0 is held by \d+, who has no such post/],
    ['a course that does not exist', (w) => {
      (firstCompany(w) as { course: string }).course = 'fast';
    }, /company \d+: its course is fast/],
    ['a negative pay', (w) => (firstCompany(w).ceoPayM = -1), /company \d+: ceoPayM is -1/],
    ['a salary with a fraction of a cent', (w) => {
      const c = firstCompany(w);
      const p = mkPerson(w).id;
      c.execs.operations = { personId: p, sinceDay: w.day, salaryM: 0.5 };
      addRole(w, { personId: p, companyId: c.id, kind: 'cLevel', area: 'operations', sinceDay: w.day });
    }, /company \d+: execs.operations.salaryM is 0\.5/],
    ['somebody dead open to a post', (w) => w.talent.push(mkPerson(w, { deathDay: w.day }).id),
      /talent: \d+ is dead or missing/],
    ['people open to a post out of order', (w) => w.talent.push(mkPerson(w).id, mkPerson(w).id - 1),
      /talent is not ascending/],
  ];

  it('finds nothing wrong in a healthy world', () => {
    expect(checkInvariants(smallWorld())).toEqual([]);
    const { w, holders } = oneCompany();
    w.playerId = holders[1]!;
    w.persons[w.playerId]!.schooling = { level: 'degree', field: 'lead' };
    addNews(w, { kind: 'death', companyId: null, personId: w.playerId, data: {} });
    expect(checkInvariants(w)).toEqual([]);
  });

  it('reports a post that the index does not know', () => {
    const w = smallWorld();
    const c = Object.values(w.companies).find((company) => company.execs.finance === null)!;
    c.execs.finance = { personId: mkPerson(w).id, sinceDay: 0, salaryM: 1 };
    const problems = checkInvariants(w);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('execs.finance');
  });

  it('reports the player among the people open to a post', () => {
    const { w, holders } = oneCompany();
    w.playerId = holders[1]!;
    w.persons[w.playerId]!.schooling = { level: 'degree', field: 'lead' };
    w.talent.push(w.playerId);
    expect(checkInvariants(w)).toEqual([`talent: ${w.playerId} is the player`]);
  });

  it.each(cases)('reports %s', (_name, corrupt, problem) => {
    const w = smallWorld();
    corrupt(w);
    expect(checkInvariants(w).join('\n')).toMatch(new RegExp(problem.source, 'm'));
  });
});

describe('rankings', () => {
  it('put the richest living people first', () => {
    const w = smallWorld();
    const all = richestPersons(w, Infinity);
    // Of who is not of age nobody counts what they have.
    const living = Object.values(w.persons).filter((p) => p.deathDay === null && !isMinor(w, p.id));
    expect(all).toHaveLength(living.length);
    expect(all.every((r, i) => i === 0 || r.netWorth <= all[i - 1]!.netWorth)).toBe(true);
    for (const { personId, netWorth: worth } of all) expect(worth).toBe(netWorth(w, personId));
    expect(richestPersons(w, 3)).toEqual(all.slice(0, 3));
    w.persons[all[0]!.personId]!.deathDay = w.day;
    expect(richestPersons(w, 1)).toEqual([all[1]]);
  });

  it('put the most valuable companies first, at market price if listed', () => {
    const { w, c } = oneCompany();
    const listed = mkCompany(w, { listed: true, price: 1_00 });
    issueShares(w, listed.id, PUBLIC, 1_000_000_000);
    const twin = mkCompany(w, { listed: true, price: 1_00 });
    issueShares(w, twin.id, PUBLIC, 1_000_000_000);
    expect(largestCompanies(w, 9)).toEqual([
      { companyId: listed.id, valuation: 1_000_000_000_00 },
      { companyId: twin.id, valuation: 1_000_000_000_00 },
      { companyId: c.id, valuation: trueValuation(w, c) },
    ]);
    expect(largestCompanies(w, 1)).toHaveLength(1);
  });
});

describe('a company nobody wants to finance', () => {
  it('goes bankrupt instead of asking for money forever', () => {
    const w = mkWorld(1);
    const founder = mkPerson(w).id;
    const c = mkCompany(w, { ceoId: founder, stage: 'early', costsM: 100_000_00 });
    issueShares(w, c.id, founder, 1_000_000);
    const stingy = mkFund(w).id;
    mkInvestor(w, stingy, { stages: ['mature'] });
    let opened = 0;
    let last: Id | null = null;
    while (w.companies[c.id] !== undefined && w.day < w.startDay + 3 * 365) {
      advanceDay(w);
      if (c.lastRoundId !== null && c.lastRoundId !== last) opened += 1;
      last = c.lastRoundId;
    }
    expect(w.tombstones[c.id]?.fate).toBe('bankrupt');
    expect(opened).toBe(1);
  });
});
