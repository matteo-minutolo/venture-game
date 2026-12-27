/** What a change of a group would come to, before it is asked for: nothing moves by asking, and what is shown is what happens. */
import { expect, it } from 'vitest';
import { syncBoards } from '../../src/engine/board';
import { companiesOf, issueShares, transferShares } from '../../src/engine/captable';
import { previewOf } from '../../src/engine/groupPreview';
import { balance, transfer } from '../../src/engine/ledger';
import { applyCommand } from '../../src/engine/player';
import { hash01 } from '../../src/engine/rng';
import { WORLD } from '../../src/engine/types';
import type { Id, ReshapeCommand, World } from '../../src/engine/types';
import { mkEarning, mkHolding, mkPerson, withPlayer } from './helpers';

const tables = (w: World) => JSON.stringify([w.companyIds, w.holdingIds, w.holdings, Object.values(w.companies).map(({ id, shares, sharesOutstanding, holding }) => [id, shares, sharesOutstanding, holding, balance(w, id)]), balance(w, w.playerId!), w.player!.costBasis]);

function start(works = 4) {
  const w = withPlayer('large');
  const me = w.playerId!;
  transfer(w, WORLD, me, 5_000_000_000, 'seed');
  for (let i = 0; i < works; i++) {
    const c = mkEarning(w, (i + 1) * 100_000_00);
    issueShares(w, c.id, me, 10_000);
    w.player!.costBasis[c.id] = 100_000_00;
    w.player!.costDay[c.id] = w.day - 900;
  }
  syncBoards(w);
  return { w, me };
}

it('what it shows is what happens, and nothing moves by asking: 400 changes of a group that is all theirs', () => {
  let [same, refused] = [0, 0];
  for (let seed = 0; seed < 4; seed++) {
    const { w, me } = start(5);
    const u = (...key: number[]) => hash01(seed, 46, ...key);
    for (let i = 0; i < 100; i++) {
      const pick = (ids: Id[], key: number) => ids[Math.floor(u(i, key) * ids.length)]!;
      const h = pick(w.holdingIds, 1), what = u(i, 2), given = pick(companiesOf(w, me), 3), under = h === undefined ? undefined : pick(companiesOf(w, h), 4);
      const some = (id: Id | undefined, holder: Id) => (id === undefined ? 1 : Math.max(1, Math.floor((w.companies[id]!.shares[holder] ?? 0) * u(i, 5))));
      const cmd: ReshapeCommand = h === undefined || what < 0.15 ? { c: 'foundHolding', name: `Gruppo ${seed} ${i}`, capital: 200_000_00, shares: [[given, some(given, me)]], logo: null }
        : what < 0.22 ? { c: 'foundHolding', name: `Sotto ${seed} ${i}`, capital: 200_000_00, shares: under === undefined ? [] : [[under, some(under, h)]], logo: null, under: h }
        : what < 0.5 ? { c: 'contribute', holdingId: h, companyId: given, shares: some(given, me), newShares: 0 }
          : what < 0.7 ? { c: 'handUp', holdingId: h, companyId: under ?? 0, shares: some(under, h) }
            : what < 0.8 ? { c: 'takeBranch', holdingId: h, subId: under ?? 0, shares: some(h, me) }
              : what < 0.95 ? { c: 'mergeHoldings', fromId: h, intoId: pick(w.holdingIds, 6) } : { c: 'dissolveHolding', holdingId: h };
      const before = JSON.stringify(w), tax = w.player!.taxPaidTotal, cash = balance(w, me);
      const seen = previewOf(w, me, cmd);
      expect(JSON.stringify(w)).toBe(before);
      const result = applyCommand(w, cmd.c === 'contribute' ? { ...cmd, newShares: seen.newShares } : cmd);
      if (!result.ok) {
        expect(seen.block, JSON.stringify(cmd)).toBe(result.error);
        expect(seen.after).toBeNull();
        refused += 1;
        continue;
      }
      expect([seen.block, seen.asks]).toEqual([null, []]);
      expect(tables(seen.after!), JSON.stringify(cmd)).toBe(tables(w));
      expect(balance(w, me) - cash).toBe(seen.cash - seen.fees - (w.player!.taxPaidTotal - tax));
      expect(seen.tax).toBeGreaterThanOrEqual(w.player!.taxPaidTotal - tax);
      same += 1;
    }
  }
  expect(same).toBeGreaterThan(100);
  expect(refused).toBeGreaterThan(20);
}, 60_000);

it('says who must agree, and shows what comes of it if they do', () => {
  const { w, me } = start();
  const partner = mkPerson(w).id, [a, b] = w.companyIds as [Id, Id];
  const h = mkHolding(w, { ceoId: me, holders: [[me, 700_000], [partner, 300_000]], owns: [[a, 1]], cash: 1_000_000_00 }).id;
  const hand = previewOf(w, me, { c: 'handUp', holdingId: h, companyId: a, shares: 1_000 });
  expect(hand).toMatchObject({ block: null, asks: [{ holdingId: h, rule: 'twoThirds' }], fees: 0, tax: 0 });
  expect(hand.after!.companies[a]!.shares).toMatchObject({ [me]: 700, [partner]: 300 });
  const bring = previewOf(w, me, { c: 'contribute', holdingId: h, companyId: b, shares: 10_000, newShares: 0 });
  // Dealt with who decides: also more than half of the others.
  expect(bring.asks).toEqual([{ holdingId: h, rule: 'both' }]);
  expect(bring.newShares).toBeGreaterThan(0);
  expect(bring.taxPutOff).toBeGreaterThan(0);
});

it('of somebody asked to join it does not say whether they would', () => {
  const { w, me } = start();
  const [a] = w.companyIds as [Id];
  const h = mkHolding(w, { ceoId: me, holders: [[me, 700_000]], owns: [[a, 1]], cash: 1_000_000_00 }).id;
  const partner = mkPerson(w).id;
  transferShares(w, a, h, partner, 1_000);
  const ask = (seed: number) => {
    w.seed = seed;
    return previewOf(w, me, { c: 'askToJoin', holdingId: h, personId: partner, companyId: a, shares: 1_000, newShares: 0 }).block;
  };
  expect(new Set(Array.from({ length: 40 }, (_, n) => ask(n)))).toEqual(new Set([null]));
});
