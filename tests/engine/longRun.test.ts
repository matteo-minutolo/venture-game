/** What keeps the economy of a world within bounds: nothing at first, then room, age and falls. */
import { describe, expect, it } from 'vitest';
import { addMonths, ymd } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { growthParts, stepCompanyMonth } from '../../src/engine/financials';
import { checkInvariants } from '../../src/engine/invariants';
import { balance, transfer } from '../../src/engine/ledger';
import { stepFoundingMonth } from '../../src/engine/lifecycle';
import { stepChallengeMonth, stepChallengesMonth } from '../../src/engine/challenges';
import {
  birthsFactor, challengeOnPrice, customersLost, marketGrowthLeft, noteSectorShares, productAgeing, ramp, roomOnPrice, roomPush,
} from '../../src/engine/longRun';
import { stepMarkets } from '../../src/engine/macro';
import { createPerson } from '../../src/engine/people';
import { deserialize, SaveError, serialize } from '../../src/engine/save';
import { holderFavours, refreshAttention } from '../../src/engine/governance';
import { onPlayerPurchase } from '../../src/engine/playerBooks';
import { advanceDays } from '../../src/engine/tick';
import { PUBLIC, WORLD } from '../../src/engine/types';
import type { Company, World } from '../../src/engine/types';
import { trueValuation } from '../../src/engine/valuation';
import { companyView, headerView, newsView, profileView } from '../../src/engine';
import { loadProfileContent } from '../../src/engine/datapack';
import { rawFittizioItProfiles } from '../../src/datapacks/fittizio-it';
import { mkCompany, mkWorld, smallWorld, withPlayer, withOneAbility } from './helpers';

/** The same world so many years after its start. */
function aged(years: number, w = mkWorld(5)): World {
  w.day = addMonths(w.startDay, 12 * years);
  return w;
}

/** A company that sells that part of its market. */
function selling(w: World, marketShare: number, overrides: Partial<Company> = {}): Company {
  return mkCompany(w, { ceoId: createPerson(w).id, stage: 'mature', marketShare, foundedDay: w.day - 15_000, ...overrides });
}

describe('the first decades', () => {
  it('nothing counts for thirty years, all of it after sixty, and in an old game from the day it is opened', () => {
    const w = mkWorld(1);
    expect([0, 29, 45, 60, 300].map((years) => Math.round(100 * ramp(aged(years, w))) / 100)).toEqual([0, 0, 0.5, 1, 1]);
    w.pack.params.model.long = { ...w.pack.params.model.long, fromDay: addMonths(w.startDay, 12 * 200), ramp: [0, 30] };
    // Then, and at no other time, the player is told.
    expect(headerView(aged(200, w), WORLD).newRules).toBe(true);
    expect(headerView(aged(201, w), WORLD)).not.toHaveProperty('newRules');
    expect([100, 200, 215, 230].map((years) => Math.round(100 * ramp(aged(years, w))) / 100)).toEqual([0, 0, 0.5, 1]);
  });

  it('a game begun without these rules is like a new one if it is younger than thirty years, and otherwise takes them from its opening', () => {
    const openedAt = (years: number) => {
      const w = aged(years, withPlayer('medium'));
      const raw = withOneAbility(JSON.parse(serialize(w)));
      raw.version = 6;
      for (const field of ['past', 'careers', 'scale']) delete raw[field];
      delete raw.pack.params.model.long;
      return deserialize(JSON.stringify(raw));
    };
    const [young, old] = [openedAt(5), openedAt(80)];
    const fresh = mkWorld(1);
    for (const years of [5, 29, 30, 31, 45, 60, 75, 100, 200]) {
      for (const w of [young, fresh]) aged(years, w);
      expect([ramp(young), marketGrowthLeft(young)], `year ${years}`).toEqual([ramp(fresh), marketGrowthLeft(fresh)]);
    }
    // But that nobody run by the game defends a company about to be overtaken, which came later (version 9), and that who has shares of the one that holds up a sector closes it for a loss, as they did.
    const { overtaken, room, ...others } = young.pack.params.model.long, { holdsUpFrom } = fresh.pack.params.model.long.room;
    expect(room).not.toHaveProperty('holdsUpFrom');
    expect(overtaken.answer.gameEffort).toBe(0);
    const defended = { ...overtaken, answer: { ...overtaken.answer, gameEffort: 1 } };
    expect({ ...others, room: { ...room, holdsUpFrom }, overtaken: defended, fromDay: null, ramp: [30, 60], marketsFade: [50, 100] }).toEqual(fresh.pack.params.model.long);
    // Nothing to tell until it matters, and then it is told.
    const told = (years: number) => headerView(aged(years, young), WORLD).newRules;
    expect([told(5), told(29), told(30), told(31)]).toEqual([undefined, undefined, true, undefined]);

    expect(headerView(old, WORLD).newRules).toBe(true);
    expect([80, 95, 110].map((years) => Math.round(100 * ramp(aged(years, old))) / 100)).toEqual([0, 0.5, 1]);
  });

  it('a world is byte for byte the one it would be without these rules', () => {
    const [w, without] = [smallWorld(708, 0.05), smallWorld(708, 0.05)];
    const { long } = without.pack.params.model;
    without.pack.params.model.long = { ...long, ramp: [900, 1000], marketsFade: [900, 1000] };
    for (const world of [w, without]) advanceDays(world, addMonths(world.startDay, 12 * 25) - world.day);
    const all = (world: World) => JSON.stringify({ ...world, pack: null });
    expect(all(w)).toBe(all(without));
    // And they do count, later on.
    for (const world of [w, without]) advanceDays(world, addMonths(world.startDay, 12 * 35) - world.day);
    expect(all(w)).not.toBe(all(without));
  }, 60_000);
});

describe('room in a sector', () => {
  it('a crowded one holds everybody back, one with room helps those already grown and leaves start-ups alone', () => {
    const w = aged(100);
    const giant = selling(w, 0.6);
    const small = selling(w, 0, { stage: 'early' });
    noteSectorShares(w);
    expect(roomPush(w, giant)).toBe(-0.012);
    expect(roomPush(w, small)).toBe(-0.012);
    giant.marketShare = 0.2;
    noteSectorShares(w);
    expect(roomPush(w, giant)).toBeCloseTo(0.004, 6);
    expect(roomPush(w, small)).toBeCloseTo(0, 12);
  });

  it('one that is nearly empty is easier for everybody, and more companies are born there', () => {
    const w = aged(100);
    const { room } = w.pack.params.model.long;
    const [last, small] = [selling(w, 0.03), selling(w, 0, { stage: 'early' })];
    noteSectorShares(w);
    const empty = 1 - 0.03 / room.thinBelow;
    expect(roomPush(w, small)).toBeCloseTo(room.thinPush * empty, 9);
    expect(roomPush(w, last)).toBeGreaterThan(roomPush(w, small));
    expect(birthsFactor(w, last.sectorId)).toBeCloseTo(1 + room.thinBirths * empty, 9);
    expect(birthsFactor(aged(20, w), last.sectorId)).toBe(1);

    const born = (thinBirths: number) => {
      const world = aged(100, mkWorld(5));
      world.pack.params.model.long = { ...world.pack.params.model.long, room: { ...room, thinBirths } };
      for (let month = 0; month < 12; month++) {
        world.day = addMonths(world.day, 1);
        noteSectorShares(world);
        stepFoundingMonth(world);
      }
      return world.companyIds.length;
    };
    expect(born(1) / born(0)).toBeGreaterThan(1.6);
  });

  it('is noted once a month in the world, sector by sector, and not at all in the first decades', () => {
    const w = aged(20);
    const [a, b] = [selling(w, 0.1), selling(w, 0.25)];
    const elsewhere = selling(w, 0.4, { sectorId: w.pack.sectors[1]!.id });
    noteSectorShares(w);
    expect(w.markets[a.sectorId]!.sold).toBeUndefined();
    expect([roomPush(w, a), roomOnPrice(w, a)]).toEqual([0, 1]);
    noteSectorShares(aged(100, w));
    expect(w.markets[a.sectorId]!.sold).toBeCloseTo(0.35, 12);
    expect(w.markets[elsewhere.sectorId]!.sold).toBe(0.4);
    b.marketShare = 0;
    expect(w.markets[a.sectorId]!.sold).toBeCloseTo(0.35, 12);
    noteSectorShares(w);
    expect(w.markets[a.sectorId]!.sold).toBe(0.1);
  });

  /** Whether their shareholders would close each of the companies of a sector that sell those parts of its market, all of them in decline and at a loss, after so many years. */
  function closing(shares: readonly number[], change: (w: World) => void = () => undefined, years = 100): boolean[] {
    const w = aged(years);
    const all = shares.map((share) => selling(w, share, {
      stage: 'decline', history: Array.from({ length: 12 }, (_, i) => ({ day: addMonths(w.day, i - 12), revenue: 5_000_000_00, profit: -100_00, cash: 0, valuation: 0 })),
    }));
    for (const c of all) issueShares(w, c.id, c.ceoId, 1_000);
    change(w);
    noteSectorShares(w);
    return all.map((c) => holderFavours(w, c, { kind: 'liquidation', payload: {} }, c.ceoId));
  }

  it('nobody closes the company that sells most of what is sold there, for a loss: its customers would have nowhere to go; the others close as ever, and it too once somebody else sells as much', () => {
    expect(closing([0.14, 0.01, 0.0002])).toEqual([false, true, true]);
    expect(closing([0.14, 0.1, 0.09])).toEqual([true, true, true]);
    // The last one of all.
    expect(closing([0.0002])).toEqual([false]);
  });

  it('they do as they did in a game begun before, and in the decades before any of this counts', () => {
    expect(closing([0.14, 0.01], (w) => { delete w.pack.params.model.long.room.holdsUpFrom; })).toEqual([true, true]);
    expect(closing([0.14, 0.01], undefined, 20)).toEqual([true, true]);
  });

  it('is in the price: some months of what it adds, or takes, are paid for already', () => {
    const w = aged(100);
    const { foreseen } = w.pack.params.model.long.room;
    const c = selling(w, 0.01);
    c.history = [{ day: w.day, revenue: 5_000_000_00, profit: 1_000_000_00, cash: 0, valuation: 0 }];
    const plain = trueValuation(w, c);
    noteSectorShares(w);
    expect(trueValuation(w, c) / plain).toBeCloseTo((1 + roomPush(w, c)) ** foreseen, 6);
    expect(trueValuation(w, c)).toBeGreaterThan(1.3 * plain);
    c.marketShare = 0.9;
    noteSectorShares(w);
    expect(trueValuation(w, c)).toBeLessThan(plain);
  });

  it('markets stop growing of their own after a century', () => {
    const w = aged(100);
    expect([20, 50, 75, 100, 400].map((years) => Math.round(100 * marketGrowthLeft(aged(years, w))) / 100)).toEqual([1, 1, 0.5, 0, 0]);
    aged(150, w);
    for (let month = 0; month < 600; month++) stepMarkets(w);
    const before = Object.values(w.markets).map(({ size }) => size);
    for (let month = 0; month < 600; month++) stepMarkets(w);
    Object.values(w.markets).forEach(({ size }, i) => expect(Math.abs(size / before[i]! - 1)).toBeLessThan(0.04));
  });
});

describe('an established product', () => {
  it('grows old: what it has above the average wears away, not the work done on it, and never below', () => {
    const w = aged(100);
    const c = selling(w, 0.1, { quality: 0.9, polish: 0.1 });
    expect(productAgeing(w, c)).toBeCloseTo(0.001 * 0.3, 12);
    c.quality = 0.55;
    expect(productAgeing(w, c)).toBe(0);
    expect(productAgeing(w, selling(w, 0.1, { stage: 'growth', quality: 0.9 }))).toBe(0);
    expect(productAgeing(aged(20, w), selling(w, 0.1, { quality: 0.9 }))).toBe(0);
  });
});

describe('those long at the top', () => {
  /** A world in which whoever can be challenged is, on that day. */
  function challenged(overrides: Partial<Company> = {}, give?: (w: World, c: Company) => void) {
    const w = aged(100, withPlayer('medium'));
    const { long } = w.pack.params.model;
    // Nobody does anything about it by themselves: what an answer does is told apart below, and in challengeAnswer.test.ts.
    const answer = { ...long.overtaken.answer, gameEffort: 0 } as const;
    w.pack.params.model.long = { ...long, overtaken: { ...long.overtaken, hazardY: 1, hazardMax: 1, answer } };
    const c = selling(w, 0.2, { quality: 0.9, listed: true, price: 100_00, ...overrides });
    issueShares(w, c.id, c.ceoId, 900);
    issueShares(w, c.id, PUBLIC, 100);
    c.history = Array.from({ length: 24 }, (_, i) => (
      { day: addMonths(w.day, i - 24), revenue: 5_000_000_00, profit: 1_000_000_00, cash: 0, valuation: 0 }));
    // Sure to be this month, and as many months of the room in its sector as it takes are left out of the sums.
    w.pack.params.model.long.room = { ...long.room, foreseen: 0 };
    noteSectorShares(w);
    give?.(w, c);
    stepChallengesMonth(w);
    return { w, c };
  }

  it('are not touched before thirty years of age, nor while something else is under way, nor where nobody else is left', () => {
    expect(challenged({ foundedDay: aged(100).day - 20 * 365 }).c.challenge).toBeUndefined();
    expect(challenged({ stage: 'growth' }).c.challenge).toBeUndefined();
    const { w, c } = challenged();
    const first = { ...c.challenge! };
    stepChallengesMonth(w);
    expect(c.challenge).toEqual(first);
    // The last one of an empty sector: the chance is hardly there.
    const last = challenged({ marketShare: 0 }).c;
    expect(last.challenge).toBeUndefined();
  });

  it('give signs that everybody sees a year or two before anything happens, and the price moves the same day', () => {
    const { w, c } = challenged();
    const { sinceDay, fallsOn, endsOn } = c.challenge!;
    expect(sinceDay).toBe(w.day);
    expect(fallsOn - w.day).toBeGreaterThanOrEqual(365);
    expect(fallsOn - w.day).toBeLessThanOrEqual(731);
    expect(endsOn).toBeGreaterThan(fallsOn);
    expect(newsView(w, w.playerId!, 0, 1, false).rows[0]).toMatchObject({ kind: 'challenged', companyId: c.id });
    const content = loadProfileContent(rawFittizioItProfiles, w.pack);
    expect(profileView(w, w.playerId!, c.id, content).story.at(-1)).toMatchObject({ kind: 'challenged' });
    // Half of the customers it usually costs, as (1 - 3%) ^ (42 / 2) says.
    expect(c.price).toBe(Math.round(100_00 * 0.97 ** 21));
    // Nothing has happened to the business yet.
    expect([c.quality, customersLost(w, c)]).toEqual([0.9, 0]);
    // When, how badly and for how long is nobody's to know.
    const told = JSON.stringify([companyView(w, w.playerId!, c.id), newsView(w, w.playerId!, 0, 9, false)]);
    for (const hidden of ['fallsOn', 'endsOn', 'keep', 'challenge"', String(c.challenge!.keep)]) expect(told).not.toContain(hidden);
  });

  it('move the price by what the company is worth less, and no more: its cash is worth what it is, however far the price was', () => {
    let [value, price] = [0, 0];
    const { w, c } = challenged({}, (world, company) => {
      // Four fifths of it is cash, and the market has it a tenth above what it is worth.
      transfer(world, WORLD, company.id, 4 * trueValuation(world, company), 'seed');
      value = trueValuation(world, company);
      company.price = price = Math.round((1.1 * value) / company.sharesOutstanding);
    });
    const less = trueValuation(w, c) / value;
    expect(less).toBeCloseTo(1 - 0.2 * (1 - 0.97 ** 21), 2);
    expect(c.price! / price).toBeCloseTo(less, 4);
    // So there is nothing to gain by buying on the news and waiting for it to come back.
    expect((c.price! * c.sharesOutstanding) / trueValuation(w, c)).toBeCloseTo(1.1, 2);
  });

  it('take away what the player had agreed on them before the news', () => {
    const w = aged(100, withPlayer('large'));
    const { long } = w.pack.params.model;
    w.pack.params.model.long = { ...long, overtaken: { ...long.overtaken, hazardY: 1, hazardMax: 1 } };
    const c = selling(w, 0.2, { revenueM: 1_000_000_00, costsM: 800_000_00 });
    transfer(w, WORLD, c.id, 100_000_000_00, 'seed');
    issueShares(w, c.id, c.ceoId, 800);
    issueShares(w, c.id, w.playerId!, 200);
    onPlayerPurchase(w, w.playerId!, c.id, 1_000_00);
    const buyer = createPerson(w).id;
    transfer(w, WORLD, buyer, 10_000_000_00, 'seed');
    w.day = addMonths(w.day, 1) - 1;
    w.player!.bids[9_999] = { id: 9_999, companyId: c.id, buyerId: buyer, shares: 1, pricePerShare: 1_00, openedDay: w.day, expiresDay: w.day + 14 };
    refreshAttention(w);
    for (const id in w.markets) w.markets[id]!.sold = 0.3;
    advanceDays(w, 1);
    expect(c.challenge).toBeDefined();
    expect(w.player!.bids[9_999]).toBeUndefined();
    expect(checkInvariants(w)).toEqual([]);
  });

  it('the price says no more than the news: not the day of the fall, nor its length, nor how it is answered', () => {
    const { w, c } = challenged();
    const value = trueValuation(w, c);
    Object.assign(c.challenge!, { fallsOn: c.challenge!.fallsOn + 200, endsOn: c.challenge!.endsOn + 900, keep: 0.4, answer: 0.7 });
    expect(trueValuation(w, c)).toBe(value);
  });

  it('then fall: the idea is worth less, customers leave for some years, and it is over', () => {
    const { w, c } = challenged({ polish: 0.1 });
    const { fallsOn, endsOn, keep } = c.challenge!;
    w.day = fallsOn - 1;
    stepChallengeMonth(w, c);
    expect(c.quality).toBe(0.9);
    w.day = fallsOn;
    stepChallengeMonth(w, c);
    expect(c.quality).toBeCloseTo(0.8 * keep + 0.1, 12);
    expect(challengeOnPrice(w, c)).toBeCloseTo(0.97 ** 21, 12);
    expect(customersLost(w, c)).toBe(0.03);
    expect(w.news.at(-1)).toMatchObject({ kind: 'overtaken', companyId: c.id });
    const once = c.quality;
    stepChallengeMonth(w, c);
    expect(c.quality).toBe(once);
    // The price takes back month by month what it had discounted, without a jump at the end.
    let last = challengeOnPrice(w, c);
    for (w.day = fallsOn + 30; c.challenge !== undefined; w.day += 30) {
      const now = challengeOnPrice(w, c);
      expect(now).toBeGreaterThanOrEqual(last);
      expect(now / last).toBeLessThan(1.02);
      last = now;
      if (w.day >= endsOn) expect(customersLost(w, c)).toBe(0);
      stepChallengeMonth(w, c);
    }
    expect(last).toBe(1);
  });

  it('fall less far the better they answer, and not at all if they answer fully', () => {
    const half = challenged();
    half.c.challenge!.answer = 0.5;
    half.w.day = half.c.challenge!.fallsOn;
    const { keep } = half.c.challenge!;
    stepChallengeMonth(half.w, half.c);
    expect(half.c.quality).toBeCloseTo(0.9 * (1 - (1 - keep) / 2), 12);
    expect(customersLost(half.w, half.c)).toBeCloseTo(0.015, 12);

    const { w, c } = challenged();
    const price = c.price!;
    c.challenge!.answer = 1;
    w.day = c.challenge!.fallsOn;
    stepChallengeMonth(w, c);
    expect(c.challenge).toBeUndefined();
    expect(c.quality).toBe(0.9);
    expect(c.price! / price).toBeCloseTo(1 / 0.97 ** 21, 2);
    expect(w.news.at(-1)).toMatchObject({ kind: 'heldOff' });
  });

  it('lose customers in their accounts, month after month', () => {
    const sales = (challenge: boolean) => {
      const { w, c } = challenged({ revenueM: 5_000_000_00 });
      w.pack.params.model.noiseSd.mature = 0;
      transfer(w, WORLD, c.id, 1_000_000_000_00 - balance(w, c.id), 'seed');
      if (challenge) Object.assign(c.challenge!, { fallsOn: w.day, endsOn: w.day + 5_000, keep: 1 });
      else delete c.challenge;
      expect(growthParts(w, c).quality).toBeGreaterThan(0);
      for (let month = 0; month < 12; month++) {
        w.day = addMonths(w.day, 1);
        stepCompanyMonth(w, c);
      }
      return c.revenueM;
    };
    expect(sales(true) / sales(false)).toBeCloseTo(0.97 ** 12, 1);
  });

  it.each<[string, unknown]>([
    ['nothing', null], ['a word', 'x'], ['a record of nothing', {}], ['a day that is not one', { fallsOn: null }], ['more than a whole', { keep: 3 }],
    ['no say whether it has fallen', { fallen: 'forse' }],
  ])('a save with %s for what is coming for a company is refused', (_, damage) => {
    const { w, c } = challenged();
    expect(() => deserialize(serialize(w))).not.toThrow();
    const raw = JSON.parse(serialize(w));
    const whole = typeof damage === 'object' && damage !== null && Object.keys(damage).length > 0;
    raw.companies[c.id].challenge = whole ? { ...c.challenge, ...damage } : damage;
    expect(() => deserialize(JSON.stringify(raw))).toThrow(SaveError);
  });

  it('a world with one under way is whole, and is saved and opened as it is', () => {
    const w = smallWorld(709, 0.05);
    const { long } = w.pack.params.model;
    w.pack.params.model.long = { ...long, ramp: [0, 1], overtaken: { ...long.overtaken, hazardY: 0.5, hazardMax: 0.5 } };
    const underWay = () => w.companyIds.some((id) => w.companies[id]!.challenge !== undefined);
    for (let year = 1; year <= 25 && !(year > 2 && underWay()); year++) advanceDays(w, 365);
    expect(underWay()).toBe(true);
    expect(checkInvariants(w)).toEqual([]);
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
    // Opened again on the first of a month, when the sectors have just been counted, it prices everything the same and goes on the same.
    advanceDays(w, addMonths(w.day - ymd(w.day).d + 1, 1) - w.day);
    const copy = deserialize(serialize(w));
    expect(copy.companyIds.map((id) => trueValuation(copy, copy.companies[id]!))).toEqual(w.companyIds.map((id) => trueValuation(w, w.companies[id]!)));
    for (const world of [w, copy]) advanceDays(world, 75);
    expect(JSON.stringify(copy)).toBe(JSON.stringify(w));
  }, 60_000);
});
