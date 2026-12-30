import { beforeAll, describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { dayFromIso, isoFromDay } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { estimate, stars } from '../../src/engine/knowledge';
import { loadDataPack } from '../../src/engine/datapack';
import { openMotion } from '../../src/engine/governance';
import { balance, transfer } from '../../src/engine/ledger';
import { endCompany, payDividend } from '../../src/engine/lifecycle';
import { addNews } from '../../src/engine/news';
import { netWorth } from '../../src/engine/people';
import { applyCommand } from '../../src/engine/player';
import { openRound } from '../../src/engine/rounds';
import { advanceDays } from '../../src/engine/tick';
import { PUBLIC, WORLD } from '../../src/engine/types';
import { ESTATE_NEWS, FAMILY_NEWS, HOUSE_NEWS } from '../../src/engine/types';
import type { Id, MonthPoint, EstateNews, HouseNews, NewsKind, World } from '../../src/engine/types';
import { trueValuation } from '../../src/engine/valuation';
import {
  characterView, companiesView, companyView, dealsView, headerView, newsView, overviewView,
  portfolioView, rankingsView,
} from '../../src/engine/views';
import { createWorld } from '../../src/engine/worldgen';
import { ignoreReputation, mkCompany, mkPerson, mkWorld, withPlayer } from './helpers';

const BY_NAME = { by: 'name', dir: 'asc' } as const;

/** Month points from January 2026 to May 2027, each different from the others. */
function points(): MonthPoint[] {
  return Array.from({ length: 17 }, (_, i) => ({
    day: dayFromIso(`${2026 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}-01`),
    revenue: 100_000_00 + i * 1_000_00,
    profit: 10_000_00 + i * 100_00,
    cash: 500_000_00,
    valuation: 1_000_000_00 + i * 10_000_00,
  }));
}

/** 15 May 2027: a private and a listed company with a holder, and an outsider. */
function setup() {
  const w = mkWorld(7);
  w.day = dayFromIso('2027-05-15');
  const holder = mkPerson(w).id;
  const outsider = mkPerson(w).id;
  const ceo = mkPerson(w, { skill: 0.9 }).id;
  const priv = mkCompany(w, { name: 'Alfa', stage: 'growth', ceoId: ceo, history: points() });
  const listed = mkCompany(w, {
    name: 'Beta', stage: 'mature', ceoId: ceo, history: points(), listed: true, price: 1234,
  });
  for (const c of [priv, listed]) {
    transfer(w, WORLD, c.id, 500_000_00, 'seed');
    issueShares(w, c.id, holder, 600_000);
  }
  issueShares(w, listed.id, PUBLIC, 400_000);
  return { w, holder, outsider, priv, listed };
}

let world: World;
beforeAll(() => {
  world = createWorld(loadDataPack(rawFittizioIt), { seed: 3, scale: 0.1 });
});

describe('views', () => {
  it('views never leak hidden truth', () => {
    const { w, outsider, priv } = setup();
    const v = companyView(w, outsider, priv.id);
    const json = JSON.stringify(v);
    expect(json).not.toContain('"quality":');
    for (const hidden of ['"flat":', '"abilities":[0', '"inclination":']) expect(json).not.toContain(hidden);
    expect(json).not.toContain(String(trueValuation(w, priv)));
    expect(v.history).toBeNull();
    expect(v.price).toBeNull();
    expect(v.row!.revenueY.exact).toBe(false);
    expect(v.openMotions).toEqual([]);
  });

  it('observer mode never returns exact private financials', () => {
    for (const id of world.companyIds) {
      const v = companyView(world, WORLD, id);
      if (v.row!.listed) continue;
      expect([v.row!.revenueY.exact, v.row!.valuation.exact, v.profitY!.exact, v.cash!.exact])
        .toEqual([false, false, false, false]);
      expect(v.history).toBeNull();
    }
  });

  it('shows a holder exact accounts but not the true valuation of a private company', () => {
    const { w, holder, priv } = setup();
    const v = companyView(w, holder, priv.id);
    expect(v.access).toBe('holder');
    expect(v.row!.revenueY.exact).toBe(true);
    expect(v.row!.myStake).toBe(1);
    expect(v.history).toHaveLength(17);
    expect(v.history!.map((p) => p.valuation)).not.toEqual(priv.history.map((p) => p.valuation));
    expect(v.history!.at(-1)!.revenue).toBe(priv.history.at(-1)!.revenue);
  });

  it('cuts the history of a listed company at the last quarter start for non-holders', () => {
    const { w, holder, outsider, listed } = setup();
    const v = companyView(w, outsider, listed.id);
    expect(v.price).toBe(1234);
    expect(v.history!.at(-1)!.dateIso).toBe('2027-04-01');
    expect(companyView(w, holder, listed.id).history!.at(-1)!.dateIso).toBe('2027-05-01');
  });

  it('names the holders, the public by a key', () => {
    const { w, holder, listed } = setup();
    const p = w.persons[holder]!;
    expect(companyView(w, WORLD, listed.id).holders).toEqual([
      { holderId: holder, name: `${p.firstName} ${p.lastName}`, kind: 'person', stake: 0.6 },
      { holderId: PUBLIC, name: 'public', kind: 'public', stake: 0.4 },
    ]);
  });

  it('shows the open round and, to holders, the open motions', () => {
    const { w, holder, outsider, priv } = setup();
    const round = openRound(w, priv.id, 100_000_00);
    const motion = openMotion(w, priv.id, 'dividend', null, { total: 5_000_00 });
    const v = companyView(w, holder, priv.id);
    expect(v.openRound).toMatchObject({
      id: round.id, companyName: 'Alfa', daysLeft: round.closesDay - w.day,
      closesIso: isoFromDay(round.closesDay), myCommitment: 0, myPreemption: 100_000_00,
    });
    expect(v.openRound).not.toHaveProperty('commitments');
    expect(v.openMotions).toEqual([{
      id: motion.id, companyId: priv.id, companyName: 'Alfa', kind: 'dividend', proposer: null, proposerId: null,
      deadlineIso: isoFromDay(motion.deadlineDay), daysLeft: motion.deadlineDay - w.day,
      resolvedIso: null, threshold: 'simple', myStake: 1, myVote: null, myVoteDecides: 'both',
      decidedWithoutMe: null, waitsForMe: false,
      yesShare: 0, noShare: 0,
      summary: { total: 5_000_00, perShare: 0, myGross: 0 }, status: 'open', voidWhy: null,
      body: 'assembly', votingFromIso: '2027-05-15', waitsForMeeting: false, deferred: false, askedByMost: false, seats: null, heads: null,
      myVotes: 0, boardVotes: null, heldForBoardVote: false, deferral: null,
    }]);
    expect(companyView(w, outsider, priv.id).openRound!.myPreemption).toBe(0);
  });

  it('says which vote of the holder would settle a motion at once', () => {
    const w = mkWorld(7);
    const [me, other] = [mkPerson(w).id, mkPerson(w).id];
    const decides = (
      kind: 'replaceCeo' | 'seekSale', mine: number, theirs: 'yes' | 'no' | null, myVote?: 'yes' | 'no',
    ) => {
      const c = mkCompany(w, { ceoId: other });
      issueShares(w, c.id, me, mine);
      issueShares(w, c.id, other, 90 - mine);
      const motion = openMotion(w, c.id, kind, null);
      if (theirs !== null) motion.votes[other] = theirs;
      if (myVote !== undefined) motion.votes[me] = myVote;
      return companyView(w, me, c.id).openMotions[0]!.myVoteDecides;
    };
    // More than half passes, half is enough to reject.
    expect(decides('replaceCeo', 44, null)).toBeNull();
    expect(decides('replaceCeo', 45, null)).toBe('no');
    expect(decides('replaceCeo', 46, null)).toBe('both');
    expect(decides('replaceCeo', 45, 'yes')).toBe('both');
    // Exactly two thirds passes, exactly a third does not reject.
    expect(decides('seekSale', 30, null)).toBeNull();
    expect(decides('seekSale', 31, null)).toBe('no');
    expect(decides('seekSale', 60, null)).toBe('both');
    // A vote already cast is replaced, not added.
    expect(decides('replaceCeo', 30, null, 'yes')).toBeNull();
  });

  it('says the majority each proposal needs, the one its motion then has', () => {
    const { w, holder, priv } = setup();
    const { proposals } = companyView(w, holder, priv.id);
    const needed = Object.entries(proposals).map(([kind, { threshold }]) => [kind, threshold]);
    expect(needed).toEqual([
      ['replaceCeo', 'simple'], ['dividend', 'simple'], ['seekSale', 'twoThirds'], ['liquidation', 'twoThirds'],
      ['appointIndependent', 'simple'], ['revokeIndependent', 'simple'],
    ]);
    for (const [kind, threshold] of needed) {
      expect(openMotion(w, priv.id, kind as 'seekSale', null, { total: 1 }).threshold).toBe(threshold);
    }
  });

  it('filters, sorts and pages companies', () => {
    const r = companiesView(world, WORLD, { stages: ['seed'], text: 'a' }, BY_NAME, 0, 50);
    expect(r.rows.length).toBeGreaterThan(0);
    expect(r.rows.length).toBeLessThanOrEqual(50);
    expect(r.rows.every((x) => x.stage === 'seed' && x.name.toLowerCase().includes('a'))).toBe(true);
    expect(r.rows.map((x) => x.name))
      .toEqual([...r.rows.map((x) => x.name)].sort((a, b) => a.localeCompare(b, 'it')));
  });

  it('counts every filtered company whatever the page', () => {
    const all = companiesView(world, WORLD, {}, BY_NAME, 0, 10_000);
    expect(all.total).toBe(world.companyIds.length);
    const page = companiesView(world, WORLD, {}, BY_NAME, 10, 5);
    expect(page.total).toBe(all.total);
    expect(page.rows).toEqual(all.rows.slice(10, 15));
  });

  it('sorts by the middle of the estimates, ties by id', () => {
    for (const by of ['revenueY', 'valuation'] as const) {
      const { rows } = companiesView(world, WORLD, {}, { by, dir: 'desc' }, 0, 10_000);
      for (let i = 1; i < rows.length; i++) {
        const a = rows[i - 1]!;
        const b = rows[i]!;
        const gap = a[by].low + a[by].high - (b[by].low + b[by].high);
        expect(gap > 0 || (gap === 0 && a.id < b.id)).toBe(true);
      }
    }
  });

  it('filters by listing, sector, holding and open round', () => {
    const { w, holder, priv, listed } = setup();
    openRound(w, priv.id, 100_000_00);
    const ids = (f: Parameters<typeof companiesView>[2], obs = holder) =>
      companiesView(w, obs, f, BY_NAME, 0, 10).rows.map((r) => r.id);
    expect(ids({ listed: true })).toEqual([listed.id]);
    expect(ids({ openRound: true })).toEqual([priv.id]);
    expect(ids({ onlyMine: true })).toEqual([priv.id, listed.id]);
    expect(ids({ onlyMine: true }, WORLD)).toEqual([]);
    expect(ids({ sectorIds: ['nope'] })).toEqual([]);
    expect(ids({ text: 'ALF' })).toEqual([priv.id]);
  });

  it('returns a final-state view for an ended company', () => {
    const { w, priv } = setup();
    endCompany(w, priv.id, 'bankrupt');
    const v = companyView(w, WORLD, priv.id);
    expect(v.status).toBe('ended');
    expect(v.tombstone!.fate).toBe('bankrupt');
    expect(v.row).toBeNull();
    expect(v.history).toBeNull();
    expect(v.news[0]).toMatchObject({ kind: 'bankrupt', companyName: 'Alfa' });
  });

  it('refuses a company that never was', () => {
    expect(() => companyView(world, WORLD, 999_999_999)).toThrow();
  });

  it('lists news newest first and, if asked, only the player’s', () => {
    const { w, holder, priv, listed } = setup();
    addNews(w, { kind: 'founded', companyId: priv.id, personId: null, data: {} });
    w.playerId = holder;
    addNews(w, { kind: 'ipo', companyId: listed.id, personId: null, data: {} });
    expect(newsView(w, WORLD, 0, 10, false).rows.map((n) => n.kind)).toEqual(['ipo', 'founded']);
    expect(newsView(w, WORLD, 1, 10, false)).toMatchObject({ total: 2, rows: [{ kind: 'founded' }] });
    expect(newsView(w, holder, 0, 10, true)).toMatchObject({ total: 1, rows: [{ kind: 'ipo' }] });
  });

  it('gives an empty header in observer mode and estimated wealth to a holder', () => {
    const { w, holder, priv } = setup();
    ignoreReputation(w);
    expect(headerView(w, WORLD)).toEqual({
      dateIso: '2027-05-15', day: w.day, cash: 0, netWorth: { low: 0, high: 0, exact: true },
      pendingDecisions: 0, pendingRoundIds: [], pendingBidIds: [], pendingOfferIds: [], pendingSetbackIds: [], pendingLifeIds: [], pendingFamily: 0, gameOver: false,
    });
    const h = headerView(w, holder);
    expect(h.netWorth.exact).toBe(false);
    expect(h.netWorth.low).toBeLessThanOrEqual(netWorth(w, holder));
    expect(h.netWorth.high).toBeGreaterThanOrEqual(netWorth(w, holder));
    expect(priv.shares[holder]).toBeGreaterThan(0);
  });

  it('ranks private companies on public estimates that never give the truth away', () => {
    const { rows } = rankingsView(world, WORLD, 'companies', 10_000);
    expect(rows.map((r) => r.rank)).toEqual(rows.map((_, i) => i + 1));
    let far = 0;
    let privates = 0;
    for (const { id, value } of rows) {
      const c = world.companies[id]!;
      if (c.listed) continue;
      expect(value).toEqual(estimate(world, WORLD, c, 'valuation'));
      expect(value.exact).toBe(false);
      const truth = trueValuation(world, c);
      if (truth === 0) continue;
      const middle = Math.sqrt(value.low * value.high);
      expect([value.low, value.high, Math.round(middle)]).not.toContain(truth);
      privates++;
      if (Math.abs(middle / truth - 1) > 0.05) far++;
    }
    expect(privates).toBeGreaterThan(100);
    expect(far / privates).toBeGreaterThan(0.6);
  });

  it('orders companies by the middle of the public value, listed ones exact', () => {
    const { rows } = rankingsView(world, WORLD, 'companies', 10_000);
    expect(rows).toHaveLength(world.companyIds.length);
    const middles = rows.map((r) => Math.sqrt(r.value.low * r.value.high));
    expect(middles).toEqual([...middles].sort((a, b) => b - a));
    const listed = rows.filter((r) => world.companies[r.id]!.listed);
    expect(listed.length).toBeGreaterThan(0);
    for (const { id, value } of listed) {
      const c = world.companies[id]!;
      const cap = c.price! * c.sharesOutstanding;
      expect(value).toEqual({ low: cap, high: cap, exact: true });
    }
  });

  it('ranks people on cash plus their stakes at public values', () => {
    const { w, holder, outsider, priv, listed } = setup();
    transfer(w, WORLD, outsider, 1_00, 'seed');
    const seen = estimate(w, WORLD, priv, 'valuation');
    const cap = listed.price! * listed.sharesOutstanding;
    const [first, second] = rankingsView(w, WORLD, 'persons', 2).rows;
    expect(first).toMatchObject({ rank: 1, id: holder, isPlayer: false });
    expect(first!.value).toEqual({
      low: Number((seen.low + 0.6 * cap).toPrecision(2)),
      high: Number((seen.high + 0.6 * cap).toPrecision(2)),
      exact: false,
    });
    expect(second).toMatchObject({ rank: 2, id: outsider, value: { low: 1_00, high: 1_00, exact: false } });
    w.playerId = outsider;
    expect(rankingsView(w, WORLD, 'persons', 2).rows.map((r) => r.isPlayer)).toEqual([false, true]);
  });

  it('shows one public estimate of a company the observer holds nothing of', () => {
    const { w, outsider, priv } = setup();
    w.playerId = outsider;
    const page = companyView(w, outsider, priv.id);
    const listedRow = companiesView(w, outsider, { text: 'Alfa' }, BY_NAME, 0, 1).rows[0]!;
    const ranked = rankingsView(w, outsider, 'companies', 10).rows.find((r) => r.id === priv.id)!;
    expect(page.row!.valuation).toEqual(estimate(w, WORLD, priv, 'valuation'));
    expect(listedRow.valuation).toEqual(page.row!.valuation);
    expect(ranked.value).toEqual(page.row!.valuation);
    expect(page.row!.revenueY).toEqual(estimate(w, WORLD, priv, 'revenueY'));
    expect(page.profitY).toEqual(estimate(w, WORLD, priv, 'profitY'));
    expect(page.cash).toEqual(estimate(w, WORLD, priv, 'cash'));
    expect(page.qualityStars).toEqual(stars(w, WORLD, priv, 'quality'));
    expect(page.governance!.ceo!.ability.range).toEqual(stars(w, WORLD, priv, 'ceo'));
  });

  it('ends the valuation history of a holder at the estimate shown', () => {
    const { w, holder, priv } = setup();
    const v = companyView(w, holder, priv.id);
    const { low, high } = v.row!.valuation;
    expect(v.history!.at(-1)!.valuation).toBe(Math.round(Math.sqrt(low * high)));
  });

  it('shows of a listed company what it went for on the market, never what it was worth', () => {
    const w = createWorld(loadDataPack(rawFittizioIt), { seed: 3, scale: 0.1 });
    const prices = new Map<Id, Map<number, number>>();
    const worth = new Map<Id, Map<number, number>>();
    const wasListed = new Set(w.companyIds.filter((id) => w.companies[id]!.listed));
    for (let i = 0; i < 3 * 365; i++) {
      advanceDays(w, 1);
      for (const id of w.companyIds) {
        const c = w.companies[id]!;
        const last = c.history.at(-1);
        if (last?.day !== w.day) continue;
        if (!worth.has(id)) worth.set(id, new Map());
        worth.get(id)!.set(w.day, trueValuation(w, c));
        if (!c.listed) continue;
        if (!prices.has(id)) prices.set(id, new Map());
        prices.get(id)!.set(w.day, c.price! * c.sharesOutstanding);
      }
    }
    let listings = 0, seen = 0;
    for (const id of w.companyIds) {
      const c = w.companies[id]!;
      if (!c.listed) continue;
      const shown = companyView(w, WORLD, id).history!;
      for (const { dateIso, valuation } of shown) {
        const day = dayFromIso(dateIso);
        const price = prices.get(id)?.get(day);
        if (price !== undefined) {
          expect(valuation).toBe(price);
          if (price !== worth.get(id)!.get(day)) seen += 1;
        } else if (!wasListed.has(id)) expect(valuation).toBeNull();
      }
      if (!wasListed.has(id)) listings += 1;
    }
    expect(seen).toBeGreaterThan(50);
    expect(listings).toBeGreaterThan(0);
  }, 60_000);

  it('keeps the past of a company whose value reached zero, without giving it away', () => {
    const { w, holder, priv } = setup();
    priv.history.at(-1)!.valuation = 0;
    const shown = () => companyView(w, holder, priv.id).history!.map((p) => p.valuation);
    expect(shown().at(-1)).toBe(0);
    expect(shown().slice(0, -1).every((v) => v! > 0)).toBe(true);
    priv.debt = 1_000_000_000_00; // worth nothing today too
    expect(trueValuation(w, priv)).toBe(0);
    const past = shown().slice(0, -1);
    expect(past.every((v, i) => v! > 0 && v !== priv.history[i]!.valuation)).toBe(true);
  });

  /** Money a private company paid out, as news; the holder is the player. */
  function afterDividend() {
    const s = setup();
    s.w.playerId = s.holder;
    payDividend(s.w, s.priv.id, 6_000_00);
    return s;
  }

  const dividends = (w: World, obs: Id, companyId: Id) => [
    newsView(w, obs, 0, 10, false).rows.find((n) => n.companyId === companyId)!.data,
    companyView(w, obs, companyId).news[0]!.data,
  ];

  it('hides the amounts of a private company’s dividend from outsiders', () => {
    const { w, holder, outsider, priv } = afterDividend();
    expect(dividends(w, outsider, priv.id)).toEqual([{}, {}]);
    expect(dividends(w, WORLD, priv.id)).toEqual([{}, {}]);
    const paid = { total: 6_000_00, perShare: 1 };
    expect(dividends(w, holder, priv.id)).toEqual([paid, paid]);
    priv.listed = true;
    priv.price = 100;
    expect(dividends(w, outsider, priv.id)).toEqual([paid, paid]);
  });

  it('hides the amounts of an ended company, even from its former holders', () => {
    const { w, holder, priv } = afterDividend();
    endCompany(w, priv.id, 'bankrupt');
    for (const data of dividends(w, holder, priv.id)) expect(data).not.toHaveProperty('total');
    expect(JSON.stringify(companyView(w, holder, priv.id).news)).not.toContain('600000');
  });

  it('passes on only the allowed details of every kind of news', () => {
    const both = ['houseId', 'house', 'withId', 'with'];
    const HOUSE_KEYS: Record<HouseNews, string[]> = {
      houseRose: [...both, 'why'], houseFell: [...both, 'why'], houseWedding: [...both, 'otherId', 'other'], houseHead: [...both, 'how'], houseDivided: [...both, 'n'],
      allianceMade: [...both, 'why'], feudBegun: [...both, 'why', 'sectorId'], houseTieOver: [...both, 'tie', 'how'], prestigeChanged: [], mayAlly: [], allianceWorn: [...both, 'sectorId'],
    };
    const PUBLIC_KEYS: Record<NewsKind, string[]> = {
      popularityChanged: ['stars', 'way'], faceSigned: ['name'], faceCut: ['name'], faceOver: ['name', 'how'], talksOver: [], publicTalk: ['fact', 'name', 'company', 'beyond', 'who', 'def', 'face'], publicAnswer: ['how', 'went'], publicPrize: ['name'],
      founded: ['name'],
      roundOpened: ['name', 'roundId', 'label'],
      roundClosed: ['name', 'roundId', 'label'],
      roundFailed: ['name', 'roundId', 'label', 'why'],
      capitalNotNeeded: ['name'],
      acquired: ['name', 'acquirerId'],
      ipo: ['shares'],
      dividend: [],
      bankrupt: ['name'],
      liquidated: ['name'],
      // Why somebody left is for who is close to the company, unless they retired or died.
      ceoChanged: ['name'],
      motionOpened: ['motionId', 'motion'],
      motionResolved: ['motionId', 'motion', 'outcome'],
      death: ['name'],
      playerTrade: ['side', 'shares', 'pricePerShare'],
      playerForcedSale: ['shares', 'amount', 'covers'],
      split: ['name', 'ratio'],
      challenged: ['name'],
      overtaken: ['name'],
      heldOff: ['name'],
      playerYear: ['year', 'net', 'tax', 'bought', 'sold', 'forced'],
      pendingCancelled: ['what', 'reason', 'amount', 'shares'],
      playerAllotment: ['roundId', 'label', 'outcome', 'shares', 'paid', 'refunded'],
      playerDividend: ['gross', 'tax', 'net', 'forced'],
      bidReceived: ['bidId', 'buyerId', 'shares', 'pricePerShare'],
      doubled: ['name'],
      sectorPhase: ['sectorId', 'phase'],
      execHired: ['name', 'area'],
      execLeft: ['name', 'area'],
      courseChanged: ['course'],
      jobOffered: ['kind', 'area', 'payM', 'offerId'],
      jobOfferClosed: ['kind', 'area', 'reason'],
      applicationAnswered: ['kind', 'area', 'outcome', 'reason'],
      postLost: ['kind', 'area'],
      shortOfCash: ['belowZero', 'delegated', 'founder', 'yourVote', 'nobody'],
      purchaseEnded: ['targetId', 'target', 'outcome', 'reason'],
      setbackOpened: ['def'],
      setbackSettled: ['def', 'option', 'result', 'by'],
      chairElected: ['name'],
      seatChanged: ['change', 'seats'],
      courseEnded: ['courseId', 'ability', 'sectorId', 'outcome', 'before', 'after', 'upTo', 'level'],
      traitGained: ['trait', 'why'],
      // Of the great families all is public; of its own the player alone is told how much its name is worth.
      ...(Object.fromEntries(HOUSE_NEWS.map((kind) => [kind, HOUSE_KEYS[kind]])) as Record<HouseNews, string[]>),
      // Of the life of the player: nobody else is told that it is there.
      lifeSettled: [], lifeClosed: [], loanEnded: [], tieChanged: [], approached: [],
      courtshipEnded: [], proposalReceived: [], married: [], parted: [], marriageCold: [], childCame: [], cameOfAge: [], healthChanged: [], relativeDied: [], studiesOver: [], traitFormed: ['trait', 'why', 'def', 'otherId', 'other'],
      holdingFounded: ['name'], holdingEnded: ['name', 'how'], groupChanged: ['name', 'what'], holdingBlocked: ['name'], buyoutNamed: [], holdingDividend: [], othersJoined: ['mine', 'name'], ...(Object.fromEntries(ESTATE_NEWS.map((kind) => [kind, []])) as unknown as Record<EstateNews, string[]>),
    };
    const KEYS = [
      'name', 'roundId', 'label', 'targetAmount', 'raised', 'total', 'perShare', 'price',
      'pricePerShare', 'shares', 'acquirerId', 'motionId', 'motion', 'outcome', 'secret',
      'quality', 'constructor', 'side', 'amount', 'what', 'reason',
      'paid', 'refunded', 'gross', 'tax', 'net', 'bidId', 'buyerId', 'covers', 'sectorId', 'phase', 'how',
      'change', 'seats', 'from', 'area', 'course', 'year', 'bought', 'sold', 'forced', 'ratio',
      'kind', 'payM', 'offerId', 'def', 'option', 'result', 'by', 'why', 'delegated', 'founder', 'yourVote', 'nobody', 'belowZero', 'mine', 'lost', 'back', 'alone', 'targetId', 'target',
      'courseId', 'ability', 'before', 'after', 'upTo', 'level', 'trait',
    ];
    KEYS.push('houseId', 'house', 'withId', 'with', 'other', 'otherId', 'n', 'tie', 'stars', 'way', 'fact', 'beyond', 'went', 'post', 'company', 'who', 'face');
    const data = Object.fromEntries(KEYS.map((k) => [k, 1]));
    const { w, outsider, priv } = setup();
    for (const kind of [...Object.keys(PUBLIC_KEYS), 'unheardOf'] as NewsKind[]) {
      addNews(w, { kind, companyId: priv.id, personId: null, data });
      const expected = PUBLIC_KEYS[kind] ?? [];
      // Only who holds shares or works there hears that something has happened.
      const obs = kind === 'setbackOpened' ? priv.ceoId : outsider;
      if (['lifeSettled', 'lifeClosed', 'loanEnded', 'tieChanged', 'approached', ...FAMILY_NEWS, ...ESTATE_NEWS, 'prestigeChanged', 'mayAlly', 'talksOver'].includes(kind)) {
        for (const { rows } of [newsView(w, obs, 0, 1, false), { rows: companyView(w, obs, priv.id).news }]) expect(rows[0]!.kind, kind).not.toBe(kind);
        continue;
      }
      const seen = [newsView(w, obs, 0, 1, false).rows[0]!, companyView(w, obs, priv.id).news[0]!];
      for (const n of seen) expect(Object.keys(n.data).sort(), kind).toEqual([...expected].sort());
    }
  });

  it('names who made an acquisition, even once the acquirer is gone too', () => {
    const { w, outsider, priv, listed } = setup();
    expect(companyView(w, outsider, priv.id).acquirer).toBeNull();
    endCompany(w, priv.id, 'acquired', listed.id);
    const acquirer = { id: listed.id, name: 'Beta', isCompany: true };
    expect(newsView(w, outsider, 0, 1, false).rows[0]!.acquirer).toEqual(acquirer);
    expect(companyView(w, outsider, priv.id).acquirer).toEqual(acquirer);

    endCompany(w, listed.id, 'bankrupt');
    const [bankruptcy, acquisition] = newsView(w, outsider, 0, 2, false).rows;
    expect(bankruptcy!.acquirer).toBeNull();
    expect(acquisition!.acquirer).toEqual(acquirer);
    expect(companyView(w, outsider, priv.id).acquirer).toEqual(acquirer);
  });

  it('selects news by kind', () => {
    const { w, outsider, priv } = setup();
    for (const kind of ['founded', 'ipo', 'dividend'] as const) {
      addNews(w, { kind, companyId: priv.id, personId: null, data: {} });
    }
    const some = newsView(w, outsider, 0, 10, false, ['founded', 'dividend']);
    expect(some).toMatchObject({ total: 2, rows: [{ kind: 'dividend' }, { kind: 'founded' }] });
    // An empty selection selects everything.
    expect(newsView(w, outsider, 0, 10, false, []).total).toBe(3);
  });

  it('shows the price of an acquisition to who held shares then', () => {
    const { w, holder, outsider, priv } = setup();
    w.playerId = holder;
    addNews(w, { kind: 'acquired', companyId: priv.id, personId: null, data: { pricePerShare: 5 } });
    endCompany(w, priv.id, 'acquired');
    const acquisition = (obs: Id) =>
      newsView(w, obs, 0, 10, false).rows.find((n) => n.data.pricePerShare !== undefined);
    expect(acquisition(holder)!.data).toEqual({ pricePerShare: 5 });
    expect(acquisition(outsider)).toBeUndefined();
    expect(acquisition(WORLD)).toBeUndefined();
  });

  it('changes nothing by looking', () => {
    const { w, holder, outsider, priv, listed } = setup();
    w.playerId = holder;
    openRound(w, priv.id, 100_000_00);
    openMotion(w, priv.id, 'dividend', null, { total: 5_000_00 });
    payDividend(w, listed.id, 6_000_00);
    for (const [world_, ids] of [[w, [priv.id, listed.id]], [world, world.companyIds]] as const) {
      const before = JSON.stringify(world_);
      for (const obs of [WORLD, holder, outsider]) {
        headerView(world_, world_ === w ? obs : WORLD);
        for (const by of ['name', 'sector', 'stage', 'founded', 'revenueY', 'valuation', 'myStake'] as const) {
          companiesView(world_, obs, { openRound: false }, { by, dir: 'asc' }, 0, 20);
        }
        for (const id of ids) companyView(world_, obs, id);
        newsView(world_, obs, 0, 50, false);
        rankingsView(world_, obs, 'persons', 20);
        rankingsView(world_, obs, 'companies', 20);
      }
      expect(JSON.stringify(world_)).toBe(before);
    }
    expect(w.news.length).toBeGreaterThan(0);
    expect(Object.keys(world.rounds).length).toBeGreaterThan(0);
  });
});

describe('the views of the player', () => {
  /** The player holds a tenth of a private company and 600 shares of a listed one. */
  function played() {
    const w = withPlayer('large');
    const player = w.playerId!;
    const seller = mkPerson(w).id;
    const priv = mkCompany(w, { name: 'Alfa', ceoId: seller });
    const listed = mkCompany(w, { name: 'Beta', ceoId: seller, listed: true, price: 10_01 });
    issueShares(w, priv.id, seller, 900_001);
    issueShares(w, priv.id, player, 100_000);
    issueShares(w, listed.id, seller, 999_999);
    issueShares(w, listed.id, player, 600);
    transfer(w, WORLD, priv.id, 50_000_000_00, 'seed');
    w.player!.costBasis = { [priv.id]: 1_000_000_00, [listed.id]: 5_000_00 };
    return { w, player, seller, priv, listed };
  }

  it('show the portfolio with exact costs and a range for private companies', () => {
    const { w, player, priv, listed } = played();
    const [a, b] = portfolioView(w, player);
    expect(a).toMatchObject({ companyId: priv.id, name: 'Alfa', shares: 100_000, cost: 1_000_000_00 });
    const truth = trueValuation(w, priv) * a!.stake;
    expect(a!.value.exact).toBe(false);
    expect(a!.value.low).toBeLessThanOrEqual(truth);
    expect(a!.value.high).toBeGreaterThanOrEqual(truth);
    expect(a!.value.high / a!.value.low).toBeCloseTo(1.21, 4);
    expect(a!.gainPct.low).toBeCloseTo(a!.value.low / a!.cost - 1, 10);
    expect(b).toMatchObject({
      companyId: listed.id, listed: true, value: { low: 600 * 10_01, high: 600 * 10_01, exact: true },
    });
    expect(b!.gainPct).toEqual({ low: 0.2012, high: 0.2012, exact: true });
    expect(portfolioView(w, WORLD)).toEqual([]);
  });

  it('count in the net worth also the money in escrow, exactly if all is listed', () => {
    const { w, player, seller, priv, listed } = played();
    const before = headerView(w, player).netWorth;
    expect(before.exact).toBe(false);
    applyCommand(w, { c: 'offerBuyPrivate', companyId: priv.id, sellerId: seller, shares: 10, pricePerShare: 9_00 });
    expect(headerView(w, player)).toMatchObject({ cash: 5_000_000_00 - 90_00, netWorth: before });
    endCompany(w, priv.id, 'bankrupt');
    const worth = balance(w, player) + 600 * listed.price!;
    expect(headerView(w, player).netWorth).toEqual({ low: worth, high: worth, exact: true });
  });

  it('list the deals: open rounds, subscriptions, offers and listings', () => {
    const { w, player, seller, priv } = played();
    const other = mkCompany(w, { ceoId: seller });
    issueShares(w, other.id, seller, 1_000);
    const first = openRound(w, other.id, 1_000_000_00);
    w.day += 1;
    const second = openRound(w, priv.id, 1_000_000_00);
    applyCommand(w, { c: 'subscribeRound', roundId: second.id, amount: 50_000_00 });
    applyCommand(w, { c: 'offerBuyPrivate', companyId: priv.id, sellerId: seller, shares: 10, pricePerShare: 9_00 });
    applyCommand(w, { c: 'listForSale', companyId: priv.id, shares: 70, pricePerShare: 99_00 });
    const deals = dealsView(w, player);
    expect(deals.openRounds.map((r) => r.id)).toEqual([first.id, second.id]);
    expect(deals.mySubscriptions).toMatchObject([
      { id: second.id, myCommitment: 50_000_00, myPreemption: 99_999_90 },
    ]);
    expect(deals.myOffers).toMatchObject([
      { companyName: 'Alfa', sellerName: `Name Surname ${seller}`, shares: 10, pricePerShare: 9_00 },
    ]);
    expect(deals.myListings).toMatchObject([
      { companyName: 'Alfa', shares: 70, pricePerShare: 99_00, openedIso: '2027-01-02' },
    ]);
    expect(dealsView(w, WORLD)).toMatchObject({ mySubscriptions: [], myOffers: [], myListings: [] });
  });

  it('describe the character', () => {
    const { w, player } = played();
    Object.assign(w.player!, { lossCarry: 7, taxPaidTotal: 8, negativeMonths: 1 });
    expect(characterView(w, player)).toEqual({
      id: player, name: 'Anna Bruni', age: 35, sex: 'f', cash: 5_000_000_00, netWorth: headerView(w, player).netWorth,
      lifestyle: 2, salaryM: 0, livingM: 10_000_00, livingAtM: [2_000_00, 4_000_00, 10_000_00], lossCarry: 7, taxPaidTotal: 8, negativeMonths: 1, choose: null, contacts: [], cashLasts: { months: 500 },
    });
    expect(characterView(w, WORLD)).toBeNull();
  });

  it('sum up the situation, with warnings when money runs out', () => {
    const { w, player, priv } = played();
    openMotion(w, priv.id, 'dividend', null, { total: 5_000_00 });
    w.player!.netWorthHistory = [{ day: w.day, value: 123 }];
    addNews(w, { kind: 'dividend', companyId: priv.id, personId: null, data: {} });
    addNews(w, { kind: 'founded', companyId: null, personId: null, data: {} });
    const view = overviewView(w, player);
    expect(view).toMatchObject({
      netWorthSeries: [{ dateIso: '2027-01-01', value: 123 }],
      pending: [{ kind: 'dividend', myVote: null }],
      news: [{ kind: 'dividend' }],
      warnings: [],
    });
    expect(view.news).toHaveLength(1);
    transfer(w, player, WORLD, balance(w, player) + 1, 'living');
    expect(overviewView(w, player).warnings).toEqual(['negativeCash']);
    w.player!.negativeMonths = 2;
    expect(overviewView(w, player).warnings).toEqual(['negativeCash', 'forcedSaleNext']);
    w.player!.gameOver = true;
    expect(headerView(w, player).gameOver).toBe(true);
  });

  it('change nothing', () => {
    const { w, player, priv } = played();
    openRound(w, priv.id, 1_000_000_00);
    const before = JSON.stringify(w);
    for (const view of [portfolioView, dealsView, characterView, overviewView]) {
      for (const obs of [player, WORLD]) view(w, obs);
    }
    expect(JSON.stringify(w)).toBe(before);
  });
});
