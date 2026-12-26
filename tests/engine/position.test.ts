import { expect, it } from 'vitest';
import { issueShares } from '../../src/engine/captable';
import { applyCommand } from '../../src/engine/player';
import { openRound } from '../../src/engine/rounds';
import { PUBLIC, WORLD } from '../../src/engine/types';
import { companyView, rulesView } from '../../src/engine/views';
import { mkCompany, mkPerson, withPlayer } from './helpers';

/** The player and others hold shares of a private and of a listed company. */
function played() {
  const w = withPlayer('large');
  const player = w.playerId!;
  const seller = mkPerson(w).id;
  const priv = mkCompany(w, { name: 'Alfa', ceoId: seller });
  const listed = mkCompany(w, { name: 'Beta', ceoId: seller, listed: true, price: 10_00 });
  issueShares(w, priv.id, seller, 600_000);
  issueShares(w, priv.id, listed.id, 300_000);
  issueShares(w, priv.id, player, 100_000);
  issueShares(w, listed.id, PUBLIC, 5_000);
  issueShares(w, listed.id, seller, 994_000);
  issueShares(w, listed.id, player, 1_000);
  return { w, player, seller, priv, listed };
}

it('tells the player who may sell private shares, and what is already under way', () => {
  const { w, player, seller, priv } = played();
  applyCommand(w, { c: 'offerBuyPrivate', companyId: priv.id, sellerId: seller, shares: 10, pricePerShare: 9_00 });
  applyCommand(w, { c: 'listForSale', companyId: priv.id, shares: 70, pricePerShare: 99_00 });
  const { position, sharesOutstanding } = companyView(w, player, priv.id);
  expect(sharesOutstanding).toBe(1_000_000);
  // Not the company among the holders, which cannot answer an offer, nor the player.
  expect(position!.sellers).toEqual([
    { holderId: seller, name: `Name Surname ${seller}`, shares: 600_000, isPerson: true },
  ]);
  expect(position).toMatchObject({
    cash: 5_000_000_00 - 90_00, shares: 100_000, forSale: 70, buyableToday: 0, sellableToday: 0,
    offers: [{ sellerId: seller, shares: 10 }], listings: [{ shares: 70 }],
  });
});

it('limits listed trades to the daily cap, to what the public has and to what the player has', () => {
  const { w, player, listed } = played();
  const today = () => companyView(w, player, listed.id).position!;
  // The cap is 1% of a million shares.
  expect(today()).toMatchObject({ buyableToday: 5_000, sellableToday: 1_000, sellers: [] });
  applyCommand(w, { c: 'tradeListed', companyId: listed.id, side: 'buy', shares: 4_000 });
  expect(today()).toMatchObject({ buyableToday: 1_000, sellableToday: 5_000, shares: 5_000, cost: 40_000_00 });
  applyCommand(w, { c: 'tradeListed', companyId: listed.id, side: 'sell', shares: 5_000 });
  expect(today()).toMatchObject({ buyableToday: 1_000, sellableToday: 0 });
});

it('has no position for observers and after the game is over', () => {
  const { w, player, priv } = played();
  expect(companyView(w, WORLD, priv.id).position).toBeNull();
  w.player!.gameOver = true;
  expect(companyView(w, player, priv.id).position).toBeNull();
});

it('gives what it takes to work out the stake bought in a round, and the rules', () => {
  const { w, player, priv } = played();
  openRound(w, priv.id, 1_000_000_00);
  expect(companyView(w, player, priv.id).openRound).toMatchObject({
    myShares: 100_000, sharesOutstanding: 1_000_000, sectorId: priv.sectorId, stage: priv.stage,
  });
  expect(rulesView(w)).toEqual({
    seed: 1, taxRate: 0.26, lifestyles: [2_000_00, 4_000_00, 10_000_00], forcedSaleMonths: 3, lastMonth: 12,
    roundMinFill: 0.5, dealingCost: 0,
    stakePerSeat: 0.2, seatRoundMinPart: 0.25, agendaThreshold: 0.1, attentionLimit: 100, teamCounts: true, fameGetsHarder: true, fameSalesY: [0, 0.1, 0.2, 0.3, 0.5], hireMonths: 9,
    traits: 'world', raises: { most: 3, restYears: 5 },
  });
  // Read from the data pack, not written down again.
  w.pack.params.roundMinFill = 0.07;
  expect(rulesView(w).roundMinFill).toBe(0.07);
});
