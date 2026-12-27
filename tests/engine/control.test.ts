/** The doors the review of money and control found open (R211): who is left out of a vote, a fair price with oneself, closing below zero, commanding with nothing. */
import { describe, expect, it } from 'vitest';
import { voiceOf } from '../../src/engine/blocs';
import { hasOutsideHolder, syncBoard } from '../../src/engine/board';
import { booksOf, onPurchase } from '../../src/engine/books';
import { nextQuarterStart } from '../../src/engine/calendar';
import { companiesOf, issueShares, transferShares } from '../../src/engine/captable';
import { applyCommand } from '../../src/engine/commands';
import { publicWorth } from '../../src/engine/fairPrice';
import { isInTrouble, openMotion, votersOf } from '../../src/engine/governance';
import { checkInvariants } from '../../src/engine/invariants';
import { estimate, middle } from '../../src/engine/knowledge';
import { balance, transfer } from '../../src/engine/ledger';
import { endCompany } from '../../src/engine/lifecycle';
import { executeAcquisition } from '../../src/engine/mna';
import { proposalBlock, proposeMotion } from '../../src/engine/proposals';
import { termsOf } from '../../src/engine/reshape';
import { hash01 } from '../../src/engine/rng';
import { deserialize, serialize } from '../../src/engine/save';
import { appointCeo } from '../../src/engine/team';
import { advanceDay, advanceDays } from '../../src/engine/tick';
import { PUBLIC, RESHAPES, WORLD } from '../../src/engine/types';
import type { Command, Company, Holding, Id, Motion, World } from '../../src/engine/types';
import { mkCompany, mkFund, mkHolding, mkPerson, setSkill, withPlayer } from './helpers';

const me = (w: World) => w.playerId!;
const settle = (w: World, m: Motion) => { for (let i = 0; i < 40 && m.status === 'open'; i++) advanceDay(w); return m.status; };
const middleOf = (w: World, c: Company) => middle(estimate(w, WORLD, c, 'valuation')) / c.sharesOutstanding;

/** A holding on which the player decides with 60%, the other 40% of somebody else; and a company of the player's that works. */
function group(partner?: (w: World) => Id) {
  const w = withPlayer('large');
  const c = mkCompany(w, { stage: 'growth', ceoId: mkPerson(w).id });
  issueShares(w, c.id, me(w), 1_000);
  transfer(w, WORLD, c.id, 10_000_000_00, 'seed');
  const other = partner?.(w) ?? mkPerson(w).id;
  const h = mkHolding(w, { ceoId: me(w), holders: [[me(w), 60], [other, 40]], cash: 100_000_000_00 });
  const related = (pricePerShare: number, way: 'in' | 'out' = 'in') => openMotion(w, h.id, 'related', me(w), {
    companyId: c.id, fromId: way === 'in' ? me(w) : h.id, toId: way === 'in' ? h.id : me(w), shares: 100, pricePerShare: Math.round(pricePerShare),
  });
  return { w, c, h, other, related };
}

describe('who is left out of the vote on a deal of mine', () => {
  it('not a partner of whom I have bought one share', () => {
    for (const mine of [0, 1, 40_000]) {
      const boss = { id: 0 };
      const { w, c, other, related } = group((world) => {
        boss.id = mkPerson(world).id;
        return mkHolding(world, { ceoId: boss.id, holders: [[boss.id, 100_000 - mine], ...(mine > 0 ? [[me(world), mine] as [Id, number]] : [])] }).id;
      });
      const m = related(20 * middleOf(w, c));
      expect(voiceOf(w, other)).toBe(boss.id);
      expect(votersOf(w, m)).toEqual([{ voterId: boss.id, weight: 40 }]);
      expect(settle(w, m)).toBe('rejected');
    }
  });

  it('but one for which I decide, and my family', () => {
    const all = group((world) => mkHolding(world, { ceoId: me(world), holders: [[me(world), 100]] }).id);
    expect(votersOf(all.w, all.related(middleOf(all.w, all.c)))).toEqual([]);
    // Whoever has a part of that one is asked for it, or I would go round them (R240): 49 hundredths of 40.
    const partner = { id: 0 };
    const { w, c, related } = group((world) => {
      partner.id = mkPerson(world).id;
      return mkHolding(world, { ceoId: me(world), holders: [[me(world), 51], [partner.id, 49]] }).id;
    });
    expect(votersOf(w, related(middleOf(w, c)))).toEqual([{ voterId: partner.id, weight: 20 }]);
    const family = group((world) => mkPerson(world, { familyId: world.persons[me(world)]!.familyId }).id);
    expect(votersOf(family.w, family.related(middleOf(family.w, family.c)))).toEqual([]);
  });

  it('nor is a partner left out when I ask to close it, or change it', () => {
    const boss = { id: 0 };
    const { w, c, h, other } = group((world) => {
      boss.id = mkPerson(world).id;
      return mkHolding(world, { ceoId: boss.id, holders: [[boss.id, 100_000], [me(world), 1]] }).id;
    });
    transferShares(w, h.id, other, me(w), 10);
    for (const m of [
      openMotion(w, h.id, 'liquidation', me(w)),
      openMotion(w, h.id, 'reshape', me(w), { what: RESHAPES.indexOf('contribute'), companyId: c.id, otherId: h.id, shares: 1_000, newShares: 100_000, fromId: me(w) }),
    ]) {
      m.votes = { [me(w)]: 'yes', [boss.id]: 'no' };
      expect(settle(w, m)).toBe('rejected');
    }
  });
});

describe('a deal with who commands', () => {
  it.each(['person', 'public'] as const)('is at the middle of what anybody can tell, within three hundredths, whoever the others are: %s', (who) => {
    for (const way of ['in', 'out'] as const) {
      for (const [times, status] of [[1, 'passed'], [1.02, 'passed'], [0.98, 'passed'], [1.05, 'rejected'], [0.95, 'rejected']] as const) {
        const { w, c, related } = group(who === 'public' ? () => PUBLIC : undefined);
        if (way === 'out') transferShares(w, c.id, me(w), w.holdingIds[0]!, 100);
        expect(settle(w, related(times * middleOf(w, c), way)), `${way} ${times}`).toBe(status);
      }
    }
  });

  it('and not at the two ends of it: they agree to neither', () => {
    const { w, c, related } = group();
    const { low, high } = estimate(w, WORLD, c, 'valuation');
    expect(high).toBeGreaterThan(1.1 * low);
    expect(settle(w, related(high / 1_000))).toBe('rejected');
    transferShares(w, c.id, me(w), w.holdingIds[0]!, 100);
    expect(settle(w, related(low / 1_000, 'out'))).toBe('rejected');
  });

  it('counts the same when a company goes into the holding for new shares of it', () => {
    for (const [times, status] of [[1, 'passed'], [1.02, 'passed'], [1.2, 'rejected']] as const) {
      const { w, c, h, other } = group();
      transferShares(w, h.id, other, me(w), 10);
      const newShares = Math.round((times * middleOf(w, c) * 1_000 * 100) / balance(w, h.id));
      const m = openMotion(w, h.id, 'reshape', me(w), { what: RESHAPES.indexOf('contribute'), companyId: c.id, otherId: h.id, shares: 1_000, newShares, fromId: me(w) });
      m.votes = { [me(w)]: 'yes' };
      expect(settle(w, m), `${times}`).toBe(status);
    }
  });

  it('of a stranger is judged by what everybody can tell: two partners who see differently answer the same at any price', () => {
    const answers = [0.5, 0.5].map((_, sees) => [0.6, 0.8, 0.9, 1, 1.1, 1.2, 1.4].map((times) => {
      const { w, c, h } = group((world) => (sees === 0 ? mkPerson(world).id : mkFund(world).id));
      const stranger = mkPerson(w, { familyId: 91 }).id;
      transferShares(w, c.id, me(w), stranger, 500);
      const m = openMotion(w, h.id, 'related', me(w), { companyId: c.id, fromId: stranger, toId: h.id, shares: 100, pricePerShare: Math.round(times * middleOf(w, c)) });
      m.votes = { [me(w)]: 'no' };
      transferShares(w, h.id, me(w), Object.keys(h.shares).map(Number).find((id) => id !== me(w))!, 20);
      settle(w, m);
      return m.votes[Object.keys(h.shares).map(Number).find((id) => id !== me(w))!];
    }));
    expect(answers[0]).toEqual(answers[1]);
    expect(new Set(answers[0])).toEqual(new Set(['yes', 'no']));
  });
});

describe('a holding below zero', () => {
  function short(mine: number) {
    const w = withPlayer('large');
    const c = mkCompany(w, { stage: 'growth', ceoId: mkPerson(w).id });
    issueShares(w, c.id, me(w), 1_000);
    const h = mkHolding(w, { ceoId: me(w), holders: [[me(w), 100]], owns: [[c.id, 1]] });
    transfer(w, h.id, WORLD, 9_000_000_00, 'costs');
    transfer(w, me(w), WORLD, balance(w, me(w)), 'costs');
    transfer(w, WORLD, me(w), mine, 'seed');
    return { w, c, h };
  }

  it('is not closed: its debt would be nobody\'s, and what it has mine', () => {
    const { w, h } = short(8_999_999_99);
    expect(proposalBlock(w, h.id, me(w), 'liquidation')).toBe('belowZero');
    expect(proposeMotion(w, me(w), h.id, 'liquidation').ok).toBe(false);
  });

  it('but by who asks, if they pay what is missing', () => {
    const { w, c, h } = short(9_500_000_00);
    expect(proposeMotion(w, me(w), h.id, 'liquidation')).toEqual({ ok: true });
    const m = w.motions[h.pendingMotionIds[0]!]!;
    m.votes = { [me(w)]: 'yes' };
    const world = balance(w, WORLD);
    expect(settle(w, m)).toBe('passed');
    expect(w.companies[h.id]).toBeUndefined();
    expect(c.shares).toEqual({ [me(w)]: 1_000 });
    expect(balance(w, me(w))).toBeLessThanOrEqual(500_000_00);
    // What was missing has not been paid by the world.
    expect(balance(w, WORLD)).toBeGreaterThanOrEqual(world - 1_000_00);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('nor if they have not the money any more on the day', () => {
    const { w, h } = short(9_500_000_00);
    proposeMotion(w, me(w), h.id, 'liquidation');
    const m = w.motions[h.pendingMotionIds[0]!]!;
    m.votes = { [me(w)]: 'yes' };
    transfer(w, me(w), WORLD, 9_000_000_00, 'costs');
    advanceDay(w);
    expect([m.status, w.companies[h.id] !== undefined]).toEqual(['void', true]);
    expect(checkInvariants(w)).toEqual([]);
  });
});

describe('who leads a holding', () => {
  /** A holding that the player leads, with those parts of it, in hundredths; a company under it. */
  function led(mine: number, others: (Id | 'new')[], parts: number[]) {
    const w = withPlayer('large');
    const c = mkCompany(w, { stage: 'growth', ceoId: mkPerson(w).id });
    issueShares(w, c.id, me(w), 1_000);
    transfer(w, WORLD, c.id, 1_000_000_000_00, 'seed');
    const ids = others.map((id) => (id === 'new' ? mkPerson(w).id : id));
    const holders = [[me(w), mine], ...ids.map((id, i) => [id, parts[i]!])].filter(([, n]) => n! > 0) as [Id, number][];
    const h = mkHolding(w, { ceoId: me(w), holders, owns: [[c.id, 1]], cash: 100_000_000_00 });
    return { w, c, h, ids };
  }
  const isPublic = (h: Company) => { Object.assign(h, { listed: true, price: 1_000_00 }); (h.holding as Holding).listedOn = h.foundedDay; };

  it('decides with the largest part, be it one of two that are the same', () => {
    expect([[40, 30, 30], [50, 50], [40, 40, 20]].map(([mine, ...parts]) => {
      const { w, h } = led(mine!, parts.map(() => 'new' as const), parts);
      return voiceOf(w, h.id) === me(w);
    })).toEqual([true, true, true]);
  });

  it('decides no more once they have sold what they had, to five people', () => {
    const { w, c, h, ids } = led(100, [], []);
    const buyers = Array.from({ length: 5 }, () => mkPerson(w).id);
    for (const id of buyers) transferShares(w, h.id, me(w), id, 20);
    syncBoard(w, h);
    expect([voiceOf(w, h.id), ids]).toEqual([null, []]);
    expect(votersOf(w, openMotion(w, c.id, 'liquidation', null))).toEqual([]);
    // One of them asks to lead it, and is voted in.
    w.day = nextQuarterStart(w.day) - 1;
    advanceDays(w, 120);
    expect(buyers).toContain(h.ceoId);
    expect([voiceOf(w, h.id), h.holding.votedIn]).toEqual([h.ceoId, h.ceoId]);
    expect(checkInvariants(w)).toEqual([]);
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
  });

  it('decides with less than somebody else has, once most have voted for them', () => {
    const { w, h, ids } = led(20, ['new', 'new'], [45, 35]);
    expect(voiceOf(w, h.id)).toBeNull();
    const m = openMotion(w, h.id, 'replaceCeo', ids[0]!, { successorId: ids[0]! });
    const says: Record<Id, 'yes' | 'no'> = { [ids[0]!]: 'yes', [ids[1]!]: 'no', [me(w)]: 'no' };
    for (const { voterId } of votersOf(w, m)) m.votes[voterId] = says[voterId] ?? 'no';
    expect(settle(w, m)).toBe('rejected');
    expect([h.ceoId, h.holding.votedIn, voiceOf(w, h.id)]).toEqual([me(w), me(w), me(w)]);
    // Whoever comes after them has not been voted for.
    appointCeo(w, h, ids[1]!, 'resigned');
    expect([h.holding.votedIn, voiceOf(w, h.id)]).toEqual([undefined, null]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('may be put to the vote by who has a tenth of it, themself for one', () => {
    const { w, h, ids } = led(20, ['new', 'new'], [60, 20]);
    transferShares(w, h.id, ids[0]!, me(w), 25);
    appointCeo(w, h, ids[0]!, 'resigned');
    transferShares(w, h.id, ids[0]!, ids[1]!, 5);
    syncBoard(w, h);
    h.ceoSinceDay = w.day;
    expect(proposeMotion(w, me(w), h.id, 'replaceCeo', me(w))).toEqual({ ok: true });
    expect(h.pendingMotionIds.map((id) => w.motions[id]!)).toMatchObject([{ kind: 'replaceCeo', payload: { successorId: me(w) } }]);
  });

  it('of one that is mostly the public\'s goes on as in any listed company, and is judged by its board', () => {
    const { w, c, h } = led(100, [], []);
    transferShares(w, h.id, me(w), PUBLIC, 100);
    isPublic(h);
    syncBoard(w, h);
    expect(hasOutsideHolder(w, h)).toBe(true);
    expect(voiceOf(w, h.id)).toBe(me(w));
    // Directors come though nobody votes but the public; and send away who looks poor to them, of a holding in trouble.
    w.day = nextQuarterStart(w.day) - 1;
    advanceDays(w, 200);
    expect(h.board!.seats.length).toBeGreaterThan(0);
    expect(h.ceoId).toBe(me(w));
    setSkill(w.persons[me(w)]!, 0);
    h.ceoSinceDay = w.day - 1_000;
    // Its companies are in trouble, and so is it.
    expect(w.companies[c.id]).toBe(c);
    expect(isInTrouble(w, h)).toBe(false);
    c.distressMonths = 3;
    transfer(w, h.id, WORLD, balance(w, h.id) - 1_000_00, 'costs');
    expect(isInTrouble(w, h)).toBe(true);
    w.day = nextQuarterStart(w.day) - 1;
    for (let i = 0; i < 40 && h.ceoId === me(w); i++) { c.distressMonths = 3; advanceDay(w); }
    expect(h.ceoId).not.toBe(me(w));
    expect(h.holding.votedIn).toBe(h.ceoId);
  });
});

it('a holding that buys a company whole writes what it has cost', () => {
  const w = withPlayer('large');
  const seller = mkPerson(w).id;
  const c = mkCompany(w, { stage: 'growth', ceoId: seller });
  issueShares(w, c.id, seller, 700);
  issueShares(w, c.id, mkPerson(w).id, 300);
  const h = mkHolding(w, { ceoId: me(w), holders: [[me(w), 100]], cash: 100_000_000_00 });
  expect(executeAcquisition(w, c.id, h.id, 10_000_00)).toBe(true);
  expect(h.holding.books).toMatchObject({ costBasis: { [c.id]: 10_000_000_00 }, costDay: { [c.id]: w.day } });
});

it('what nobody buys of a holding that is all the public\'s is not given to who leads it', () => {
  const w = withPlayer('large');
  const [a, b] = [1, 2].map(() => mkCompany(w, { stage: 'growth', ceoId: mkPerson(w).id })) as [Company, Company];
  const partner = mkPerson(w).id;
  transfer(w, partner, WORLD, balance(w, partner), 'costs');
  issueShares(w, a.id, me(w), 1_000);
  issueShares(w, b.id, me(w), 600);
  issueShares(w, b.id, partner, 400);
  const h = mkHolding(w, { ceoId: me(w), holders: [[PUBLIC, 100]], owns: [[a.id, 1], [b.id, 0.6]] });
  Object.assign(h, { listed: true, price: 1_000_00 });
  h.holding.listedOn = w.day;
  // Nobody has any money.
  for (const id of [...Object.keys(w.persons), ...Object.keys(w.funds)].map(Number)) if (balance(w, id) > 0) transfer(w, id, WORLD, balance(w, id), 'costs');
  endCompany(w, h.id, 'liquidated');
  expect(w.companies[a.id]).toBeUndefined();
  expect(b.shares).toEqual({ [partner]: 400 });
  expect(checkInvariants(w)).toEqual([]);
});

describe('nobody has a cost for a company of which they have no shares themself', () => {
  /** The player has all of a holding that has all of another, which is below zero and has a company that works; and so much cash in the one above. */
  function under(above: number) {
    const w = withPlayer('large');
    const c = mkCompany(w, { stage: 'growth', ceoId: mkPerson(w).id });
    issueShares(w, c.id, me(w), 1_000);
    const low = mkHolding(w, { ceoId: me(w), holders: [[me(w), 100]], owns: [[c.id, 1]] });
    const top = mkHolding(w, { ceoId: me(w), holders: [[me(w), 100]], owns: [[low.id, 1]], cash: above });
    transfer(w, low.id, WORLD, 9_000_000_00, 'costs');
    transfer(w, WORLD, me(w), 1_000_000_000_00, 'seed');
    return { w, c, low, top };
  }

  it.each(['dissolveHolding', 'liquidation'] as const)('the one right above pays for the end of one below zero, out of its own cash: %s', (way) => {
    const ask = (w: World, id: Id) => (way === 'liquidation' ? applyCommand(w, { c: 'proposeMotion', companyId: id, kind: 'liquidation' }) : applyCommand(w, { c: 'dissolveHolding', holdingId: id }));
    // However much the player has.
    const short = under(8_000_000_00);
    expect(ask(short.w, short.low.id).ok).toBe(false);
    // They put it first in the one above, where they have shares: that is what costs them more.
    const before = short.w.player!.costBasis[short.top.id] ?? 0;
    expect(applyCommand(short.w, { c: 'addOwnMoney', companyId: short.top.id, amount: 2_000_000_00 })).toEqual({ ok: true });
    expect(short.w.player!.costBasis[short.top.id]! - before).toBeGreaterThan(1_900_000_00);
    for (const { w, c, low, top } of [short, under(10_000_000_00)]) {
      const mine = balance(w, me(w)), cash = balance(w, top.id);
      expect(ask(w, low.id)).toEqual({ ok: true });
      for (const id of w.companies[low.id]?.pendingMotionIds ?? []) applyCommand(w, { c: 'castVote', motionId: id, vote: 'yes' });
      if (way === 'liquidation') advanceDay(w);
      expect(w.companies[low.id]).toBeUndefined();
      expect(cash - balance(w, top.id)).toBeGreaterThanOrEqual(9_000_000_00);
      expect(balance(w, me(w))).toBeGreaterThan(mine - 1_000_000_00);
      expect(c.shares).toEqual({ [top.id]: 1_000 });
      expect(w.player!.costBasis[low.id]).toBeUndefined();
      expect(checkInvariants(w)).toEqual([]);
      expect(() => deserialize(serialize(w))).not.toThrow();
    }
  });

  it('whatever road is taken', () => {
    const done: Record<string, number> = {};
    for (let game = 0; game < 40; game++) {
      const w = withPlayer('large');
      transfer(w, WORLD, me(w), 100_000_000_000_00, 'seed');
      const works = Array.from({ length: 4 }, (_, i) => {
        const c = mkCompany(w, { stage: 'mature', ceoId: mkPerson(w).id, revenueM: 1_000_000_00, listed: i === 3, price: i === 3 ? 10_000_00 : null });
        for (const [id, n] of [[me(w), 6_000], [mkPerson(w).id, 3_000], ...(i === 3 ? [[PUBLIC, 5_000]] : [])] as [Id, number][]) issueShares(w, c.id, id, n);
        transfer(w, WORLD, c.id, 50_000_000_00, 'seed');
        return c.id;
      });
      const partner = mkPerson(w).id;
      transfer(w, WORLD, partner, 1_000_000_000_00, 'seed');
      for (let step = 0; step < 40; step++) {
        const u = (n: number) => hash01(211, game, step, n);
        const pick = <T>(all: readonly T[], n: number): T => all[Math.floor(u(n) * all.length)]!;
        const h = pick(w.holdingIds, 1), other = pick(w.holdingIds.filter((id) => id !== h), 2) ?? h;
        const theirs = pick(other === undefined ? [] : companiesOf(w, other), 11) ?? works[0]!;
        const one = pick([...works, ...w.holdingIds].filter((id) => w.companies[id] !== undefined), 3);
        if (one === undefined) break;
        const some = (holderId: Id, id: Id) => Math.max(1, Math.floor((w.companies[id]?.shares[holderId] ?? 0) * (u(4) < 0.3 ? 1 : u(5))));
        const price = (id: Id) => Math.max(1, Math.round(publicWorth(w, w.companies[id]!) / w.companies[id]!.sharesOutstanding));
        const roads: Record<string, () => Command | null> = {
          foundHolding: () => (w.holdingIds.length > 5 ? null : { c: 'foundHolding', name: `Gruppo ${game} ${step}`, capital: 20_000_000_00, shares: [[one, some(me(w), one)]], logo: null }),
          contribute: () => ({ c: 'contribute', holdingId: h, companyId: one, shares: some(me(w), one), newShares: termsOf(w, h, one, some(me(w), one), me(w)) }),
          contributeVia: () => ({ c: 'contribute', holdingId: h, companyId: theirs, shares: some(other, theirs), newShares: termsOf(w, h, theirs, some(other, theirs), other), via: other }),
          handUp: () => ({ c: 'handUp', holdingId: h, companyId: one, shares: some(h, one) }),
          merge: () => ({ c: 'mergeHoldings', fromId: h, intoId: other }),
          dissolve: () => ({ c: 'dissolveHolding', holdingId: h }),
          branch: () => ({ c: 'takeBranch', holdingId: h, subId: one, shares: some(me(w), h) }),
          sellTo: () => ({ c: 'offerBuyPrivate', companyId: one, sellerId: me(w), shares: some(me(w), one), pricePerShare: price(one), via: h }),
          buyFrom: () => ({ c: 'offerBuyPrivate', companyId: theirs, sellerId: other, shares: some(other, theirs), pricePerShare: price(theirs), via: h }),
          market: () => ({ c: 'tradeListed', companyId: works[3]!, side: u(6) < 0.5 ? 'buy' : 'sell', shares: 5, via: h }),
          addOwnMoney: () => ({ c: 'addOwnMoney', companyId: h, amount: 3_000_000_00 }),
          dividend: () => ({ c: 'proposeMotion', companyId: h, kind: 'dividend' }),
          liquidation: () => ({ c: 'proposeMotion', companyId: h, kind: 'liquidation' }),
        };
        const road = pick(Object.keys(roads), 7);
        // Now and then somebody else has a part, or it is short.
        if (h !== undefined && u(8) < 0.15 && (w.companies[h]!.shares[me(w)] ?? 0) > 1) {
          transferShares(w, h, me(w), partner, 1);
          syncBoard(w, w.companies[h]!);
        }
        if (h !== undefined && u(9) < 0.2) transfer(w, h, WORLD, Math.max(0, balance(w, h)) + 1_000_000_00, 'costs');
        const cmd = h === undefined && road !== 'foundHolding' ? null : roads[road]!();
        if (cmd === null) continue;
        if (applyCommand(w, cmd).ok) {
          done[road] = (done[road] ?? 0) + 1;
          for (const id of [...w.motionIds]) if (w.motions[id]!.status === 'open') applyCommand(w, { c: 'castVote', motionId: id, vote: 'yes' });
          if (u(10) < 0.5) advanceDay(w);
        }
        expect(checkInvariants(w), `${game} ${step} ${road}`).toEqual([]);
      }
      expect(() => deserialize(serialize(w))).not.toThrow();
    }
    expect(Object.keys(done).sort()).toEqual(['addOwnMoney', 'branch', 'buyFrom', 'contribute', 'contributeVia', 'dissolve', 'dividend', 'foundHolding', 'handUp', 'liquidation', 'market', 'merge', 'sellTo']);
  }, 120_000);

  it('and money paid by who gets none of it is written nowhere', () => {
    const { w, low } = under(1_00);
    const h = mkHolding(w, { ceoId: me(w), holders: [[me(w), 100]], cash: 1_00 });
    for (const holderId of [me(w), h.id]) {
      onPurchase(w, holderId, low.id, 5_00, 0);
      expect(booksOf(w, holderId)!.costBasis[low.id]).toBeUndefined();
      onPurchase(w, holderId, low.id, 5_00, 1);
      expect(booksOf(w, holderId)!.costBasis[low.id]).toBe(5_00);
    }
  });
});
