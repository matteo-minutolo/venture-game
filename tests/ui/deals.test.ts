import { expect, test } from 'vitest';
import { issueShares } from '../../src/engine/captable';
import { applyCommand } from '../../src/engine/player';
import { commit, openRound, stepRoundsDay } from '../../src/engine/rounds';
import { WORLD, PUBLIC } from '../../src/engine/types';
import { balance, transfer } from '../../src/engine/ledger';
import { companyView, rulesView } from '../../src/engine/views';
import { fullAllotment, saleOutcome } from '../../src/ui/deals';
import { mkCompany, mkPerson, withPlayer } from '../engine/helpers';

test('the tax shown for a sale is the one the engine takes', () => {
  const w = withPlayer('large');
  const player = w.playerId!;
  const c = mkCompany(w, { ceoId: mkPerson(w).id, listed: true, price: 13_37 });
  issueShares(w, c.id, PUBLIC, 900_000);
  issueShares(w, c.id, player, 7_001);
  w.player!.costBasis[c.id] = 40_000_01;
  w.player!.lossCarry = 1_234_56;
  // The first uses up the loss, the second has none left.
  for (const sold of [3_333, 2_222]) {
    const { position } = companyView(w, player, c.id);
    const before = { cash: balance(w, player), taxed: w.player!.taxPaidTotal };
    const proceeds = sold * 13_37;
    const { tax } = saleOutcome(position!, sold, proceeds, rulesView(w).taxRate);
    expect(tax).toBeGreaterThan(0);
    expect(applyCommand(w, { c: 'tradeListed', companyId: c.id, side: 'sell', shares: sold })).toEqual({ ok: true });
    expect(w.player!.taxPaidTotal - before.taxed).toBe(tax);
    expect(balance(w, player)).toBe(before.cash + proceeds - tax);
  }
});

test('the stake shown for a round is the one a full round gives', () => {
  const w = withPlayer('large');
  const player = w.playerId!;
  const other = mkPerson(w).id;
  transfer(w, WORLD, other, 1_000_000_00, 'seed');
  const c = mkCompany(w, { ceoId: other });
  transfer(w, WORLD, c.id, 5_000_000_00, 'seed');
  issueShares(w, c.id, other, 1_000_000);
  const round = openRound(w, c.id, 1_000_000_00);
  const { openRound: view } = companyView(w, player, c.id);
  const amount = 250_000_00;
  const expected = fullAllotment(view!, amount);
  applyCommand(w, { c: 'subscribeRound', roundId: round.id, amount });
  commit(w, round.id, other, 750_000_00);
  w.day = round.closesDay;
  stepRoundsDay(w);
  expect(c.shares[player]).toBe(expected.shares);
  expect(c.shares[player]! / c.sharesOutstanding).toBeCloseTo(expected.stake, 4);
});
