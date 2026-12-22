/** The measurements of scripts/soak.ts, on which the calibration of the economy rests. */
import { describe, expect, it } from 'vitest';
import { advanceDays, seedRoundMultiples, stats } from '../../scripts/soak';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { issueShares } from '../../src/engine/captable';
import { loadDataPack } from '../../src/engine/datapack';
import { castVote, openMotion } from '../../src/engine/governance';
import { transfer } from '../../src/engine/ledger';
import { endCompany, payDividend } from '../../src/engine/lifecycle';
import { commit, openRound } from '../../src/engine/rounds';
import * as engine from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import { marketValue } from '../../src/engine/valuation';
import { createWorld } from '../../src/engine/worldgen';
import { mkCompany, mkFund, mkInvestor, mkPerson, mkWorld } from './helpers';

it('watching a world does not change it', () => {
  const pack = loadDataPack(rawFittizioIt);
  const [watched, alone] = [createWorld(pack, { seed: 5, scale: 0.05 }), createWorld(pack, { seed: 5, scale: 0.05 })];
  advanceDays(watched, 400);
  stats(watched);
  engine.advanceDays(alone, 400);
  expect(JSON.stringify(watched)).toBe(JSON.stringify(alone));
});

describe('a ticket in a seed round', () => {
  /** A company whose only seed round has just closed, and the price of a share in it. */
  function invested() {
    const w = mkWorld(1);
    for (const s of w.pack.sectors) s.foundingRate = 0;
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
    return { w, c, founder, angel, price: round.pricePerShare };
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
    const { w, c, founder, angel, price } = invested();
    const pe = mkFund(w, { kind: 'pe' }).id;
    mkInvestor(w, pe);
    transfer(w, WORLD, pe, 900_000_000_00, 'seed');
    const pricePerShare = 3 * price;
    const offer = openMotion(w, c.id, 'acquisition', null, { acquirerId: pe, pricePerShare });
    for (const id of [founder, angel]) if (offer.status === 'open') castVote(w, offer.id, id, 'yes');
    advanceDays(w, 1);
    expect(c.shares).toEqual({ [pe]: c.sharesOutstanding });
    expect(seedRoundMultiples(w)).toEqual([3]);
    endCompany(w, c.id, 'bankrupt');
    advanceDays(w, 1);
    expect(seedRoundMultiples(w)).toEqual([3]);
  });
});
