/** The measurements of scripts/soak.ts, on which the calibration of the economy rests. */
import { describe, expect, it } from 'vitest';
import { advanceDays, seedRoundMultiples, stats } from '../../scripts/soak';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { issueShares } from '../../src/engine/captable';
import { loadDataPack } from '../../src/engine/datapack';
import { castVote, openMotion } from '../../src/engine/governance';
import { transfer } from '../../src/engine/ledger';
import { endCompany, foundCompany, payDividend } from '../../src/engine/lifecycle';
import { executeIpo } from '../../src/engine/listed';
import { commit, openRound } from '../../src/engine/rounds';
import * as engine from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Cents, Company, Id, World } from '../../src/engine/types';
import { marketValue } from '../../src/engine/valuation';
import { createWorld } from '../../src/engine/worldgen';
import { mkCompany, mkFund, mkPerson, mkWorld } from './helpers';

it('watching a world does not change it', () => {
  const pack = loadDataPack(rawFittizioIt);
  const [watched, alone] = [createWorld(pack, { seed: 5, scale: 0.05 }), createWorld(pack, { seed: 5, scale: 0.05 })];
  advanceDays(watched, 400);
  stats(watched);
  engine.advanceDays(alone, 400);
  expect(JSON.stringify(watched)).toBe(JSON.stringify(alone));
});

/** A world where nothing is founded, offered or listed unless a test does it. */
function quietWorld(): World {
  const w = mkWorld(1);
  for (const s of w.pack.sectors) s.foundingRate = 0;
  const { mna } = w.pack.params.model;
  mna.offerProbabilityM = { seed: 0, early: 0, growth: 0, mature: 0, decline: 0 };
  mna.ipoQuarterlyProbability = 0;
  return w;
}

/** Has the shareholders sell the whole company in two days: the script sees an offer the day before the vote. */
function sell(w: World, c: Company, acquirerId: Id, pricePerShare: Cents): void {
  const offer = openMotion(w, c.id, 'acquisition', null, { acquirerId, pricePerShare });
  // As if opened by the tick of tomorrow: nobody run by the game is asked before the holders here have voted.
  offer.openedDay += 1;
  offer.votingFromDay += 1;
  advanceDays(w, 1);
  for (const id of Object.keys(c.shares).map(Number)) {
    if (offer.status === 'open') castVote(w, offer.id, id, 'yes');
  }
  advanceDays(w, 1);
}

function richFund(w: World): Id {
  const { id } = mkFund(w, { kind: 'pe' });
  transfer(w, WORLD, id, 900_000_000_00, 'seed');
  return id;
}

/** A company already there before the run, able to buy others. */
function richCompany(w: World): Company {
  const c = mkCompany(w, { stage: 'mature', ceoId: mkPerson(w).id });
  issueShares(w, c.id, c.ceoId, 1_000);
  transfer(w, WORLD, c.id, 900_000_000_00, 'seed');
  return c;
}

const YEAR = 365.2425;

describe('a ticket in a seed round', () => {
  /** A company whose only seed round has just closed, and the price of a share in it. */
  function invested() {
    const w = quietWorld();
    const founder = mkPerson(w).id;
    const angel = mkPerson(w).id;
    transfer(w, WORLD, angel, 1_000_000_00, 'seed');
    const c = mkCompany(w, { ceoId: founder });
    issueShares(w, c.id, founder, 1_000_000);
    transfer(w, WORLD, c.id, 50_000_000_00, 'seed');
    advanceDays(w, 1);
    const round = openRound(w, c.id, 1_000_000_00);
    commit(w, round.id, angel, 1_000_000_00);
    advanceDays(w, w.pack.params.roundOpenDays);
    expect(round.status).toBe('closed');
    return { w, c, price: round.pricePerShare, day: w.day };
  }

  it('is worth its part of the company, plus the dividends', () => {
    const { w, c, price } = invested();
    const value = () => marketValue(w, c) / c.sharesOutstanding;
    expect(seedRoundMultiples(w)).toEqual([value() / price]);
    payDividend(w, c.id, 10 * c.sharesOutstanding);
    advanceDays(w, 1);
    expect(seedRoundMultiples(w)[0]).toBeCloseTo((value() + 10) / price, 10);
  });

  it('is worth nothing after a bankruptcy', () => {
    const { w, c } = invested();
    endCompany(w, c.id, 'bankrupt');
    advanceDays(w, 1);
    expect(seedRoundMultiples(w)).toEqual([0]);
  });

  it('gets the price of the first sale, whatever comes later', () => {
    const { w, c, price } = invested();
    const pe = richFund(w);
    sell(w, c, pe, 3 * price);
    expect(c.shares).toEqual({ [pe]: c.sharesOutstanding });
    expect(seedRoundMultiples(w)).toEqual([3]);
    endCompany(w, c.id, 'bankrupt');
    advanceDays(w, 1);
    expect(seedRoundMultiples(w)).toEqual([3]);
  });

  it('gets the price of the sale that follows it, not of one before', () => {
    const { w, c, price } = invested();
    sell(w, c, richFund(w), 3 * price);
    const newcomer = mkPerson(w).id;
    transfer(w, WORLD, newcomer, 1_000_000_00, 'seed');
    const second = openRound(w, c.id, 1_000_000_00);
    expect(second.label).toBe('seed');
    commit(w, second.id, newcomer, 1_000_000_00);
    advanceDays(w, w.pack.params.roundOpenDays);
    sell(w, c, richCompany(w).id, 2 * second.pricePerShare);
    expect(w.tombstones[c.id]!.fate).toBe('acquired');
    expect(seedRoundMultiples(w)).toEqual([3, 2]);
  });

  it('is measured 5 and 10 years later, whatever happens next', () => {
    const { w, c, price, day } = invested();
    advanceDays(w, 100);
    payDividend(w, c.id, 10 * c.sharesOutstanding);
    advanceDays(w, day + Math.round(5 * YEAR) - w.day - 1);
    expect(stats(w).meanSeedTicketMultipleAt5Years).toBeNaN(); // no round is that old yet
    advanceDays(w, 1);
    const then = (marketValue(w, c) / c.sharesOutstanding + 10) / price;
    expect(stats(w).meanSeedTicketMultipleAt5Years).toBeCloseTo(then, 10);
    endCompany(w, c.id, 'bankrupt');
    advanceDays(w, Math.round(5 * YEAR) + 1);
    const s = stats(w);
    expect(s.meanSeedTicketMultipleAt5Years).toBeCloseTo(then, 10);
    expect(s.meanSeedTicketMultipleAt10Years).toBeCloseTo(10 / price, 10); // only the dividend
    expect(s.meanSeedTicketMultipleAt20Years).toBeNaN();
  });

  it('that triples in two years returns 73% a year, and nothing more for waiting', () => {
    const { w, c, price, day } = invested();
    advanceDays(w, Math.round(2 * YEAR) - 2);
    sell(w, c, richFund(w), 3 * price);
    expect(w.day - day).toBe(Math.round(2 * YEAR));
    expect(stats(w).buyEverythingAnnualisedReturn).toBeCloseTo(3 ** (YEAR / 730) - 1, 10);
    advanceDays(w, 1_000);
    expect(stats(w).buyEverythingAnnualisedReturn).toBeCloseTo(3 ** (YEAR / 730) - 1, 10);
  });

  it('loses everything if nothing is paid back', () => {
    const { w, c } = invested();
    endCompany(w, c.id, 'bankrupt');
    advanceDays(w, 1);
    expect(stats(w).buyEverythingAnnualisedReturn).toBe(-1);
  });
});

describe('new companies', () => {
  /** Founded today, with enough cash never to fail on its own. */
  function founded(w: World, cash: Cents = 50_000_000_00): Company {
    const c = foundCompany(w, w.pack.sectors[0]!.id, [mkPerson(w).id]);
    transfer(w, WORLD, c.id, cash, 'seed');
    return c;
  }

  it('have survived if alive after 5 years, or sold or listed before', () => {
    const w = quietWorld();
    advanceDays(w, 1);
    const pe = richFund(w);
    founded(w); // still alive at the end
    const [failed, sold, listed, failedLate] = Array.from({ length: 4 }, () => founded(w));
    advanceDays(w, 365);
    sell(w, sold!, pe, 100);
    executeIpo(w, listed!.id);
    advanceDays(w, 365);
    for (const c of [failed!, sold!, listed!]) endCompany(w, c.id, 'bankrupt');
    advanceDays(w, 4 * 365);
    endCompany(w, failedLate!.id, 'bankrupt');
    const tooRecent = founded(w);
    endCompany(w, tooRecent.id, 'bankrupt');
    advanceDays(w, 1);
    expect(stats(w).fiveYearSurvivalOfNewCompanies).toBe(4 / 5);
  });

  it('share their value: what the best tenth is worth, over the total', () => {
    const w = quietWorld();
    const buyer = richCompany(w); // not new: it does not count
    advanceDays(w, 1);
    const best = founded(w, 80_000_000_00);
    const [dead, absorbed, ...others] = Array.from({ length: 9 }, () => founded(w, 1_000_000_00));
    const paid = 7 * absorbed!.sharesOutstanding;
    endCompany(w, dead!.id, 'bankrupt');
    sell(w, absorbed!, buyer.id, 7);
    const total = [best, ...others].reduce((sum, c) => sum + marketValue(w, c), paid);
    expect(stats(w).shareOfStartupValueInTopDecile).toBeCloseTo(marketValue(w, best) / total, 12);
  });
});
