/** What a holding has, what it is worth and to whom, what it costs and whom it pays. */
import { describe, expect, it } from 'vitest';
import { syncBoard } from '../../src/engine/board';
import { addMonths } from '../../src/engine/calendar';
import { issueShares, transferShares } from '../../src/engine/captable';
import { stepHoldingsMonth } from '../../src/engine/holdingMonth';
import {
  decidedShares, discountOf, discountParts, isPaidBy, levelsUnder, mayDissolveAlone, mayOwn, moneyPart, throughValue, topHoldings,
} from '../../src/engine/holdings';
import { checkInvariants } from '../../src/engine/invariants';
import { accessOf, estimate, publicNetWorth, throughEstimate, worthEstimate } from '../../src/engine/knowledge';
import { balance, transfer } from '../../src/engine/ledger';
import { endCompany } from '../../src/engine/lifecycle';
import { executeAcquisition } from '../../src/engine/mna';
import { salaryFor } from '../../src/engine/pay';
import { applyCommand } from '../../src/engine/player';
import { largestGroups, largestCompanies, netWorth } from '../../src/engine/rankings';
import { attentionOf } from '../../src/engine/roles';
import { commit } from '../../src/engine/rounds';
import { deserialize, serialize } from '../../src/engine/save';
import { advanceDay, advanceDays } from '../../src/engine/tick';
import { ESCROW, PUBLIC, WORLD } from '../../src/engine/types';
import type { Company, Id, Round, World } from '../../src/engine/types';
import { marketValue, trueValuation } from '../../src/engine/valuation';
import { portfolioView } from '../../src/engine/views';
import { addGroups, mkBoard, mkCompany, mkFund, mkHolding, mkPerson, mkWorld, smallWorld, withPlayer } from './helpers';

const works = (w: World, holders: [Id, number][], cash = 1_000_000_00): Company => {
  const c = mkCompany(w, { stage: 'growth', ceoId: mkPerson(w).id });
  for (const [id, shares] of holders) issueShares(w, c.id, id, shares);
  transfer(w, WORLD, c.id, cash, 'seed');
  return c;
};
const under = (w: World, id: Id) => throughValue(w, id, (c) => marketValue(w, c));
/** A line of that many holdings over one company, each with that part of the one beneath; whoever `rest` is has what is left. From the highest down. */
function lineOver(w: World, me: Id, rest: Id, levels: number, part = 1, cash = 0): { c: Company; line: Id[] } {
  const c = works(w, [[rest, 1_000_000]]);
  const line: Id[] = [];
  for (let i = 0; i < levels; i++) line.unshift(mkHolding(w, { ceoId: me, holders: [[i === levels - 1 ? me : rest, 1_000_000]], owns: [[line[0] ?? c.id, part]], cash }).id);
  return { c, line };
}

describe('worth', () => {
  it('is the same however many levels it goes through', () => {
    const worth = [1, 2, 3, 4, 5].map((levels) => {
      const w = withPlayer('large'), me = w.playerId!, before = netWorth(w, me);
      const { line } = lineOver(w, me, mkPerson(w).id, levels);
      expect(levelsUnder(w, line[0]!)).toBe(levels);
      expect(under(w, line[0]!)).toBe(under(w, line.at(-1)!));
      return netWorth(w, me) - before;
    });
    expect(new Set(worth).size).toBe(1);
    expect(worth[0]).toBeGreaterThan(1_000_000_00);
  });

  it('is counted once: all that everybody has never comes to more than there is', () => {
    for (const seed of [791, 792]) {
      const w = withPlayer('large', { world: smallWorld(seed, 0.05) });
      addGroups(w);
      // For who decides at what is under it, for the others at what it goes for: never more than what is there.
      const holders = new Set(Object.values(w.companies).flatMap(({ shares }) => Object.keys(shares).map(Number)).filter((id) => w.companies[id] === undefined));
      const had = [...holders].reduce((sum, id) => sum + netWorth(w, id) - balance(w, id), 0);
      const isIn = (c: Company) => c.sharesOutstanding > 0;
      const there = w.companyIds.map((id) => w.companies[id]!).filter(isIn).reduce((sum, c) => sum + marketValue(w, c), 0) + w.holdingIds.reduce((sum, id) => sum + Math.max(0, balance(w, id)), 0);
      expect(had).toBeLessThanOrEqual(there + holders.size * w.companyIds.length);
      expect(had).toBeGreaterThan(0.8 * there);
    }
  }, 30_000);

  it('is what is under it for who could dissolve it alone, and what it goes for to the others', () => {
    const w = withPlayer('large'), me = w.playerId!, friend = mkPerson(w).id;
    const c = works(w, [[friend, 1_000]]);
    const h = mkHolding(w, { ceoId: me, holders: [[me, 667], [friend, 333]], owns: [[c.id, 1]] });
    const [cash, theirs] = [balance(w, me), balance(w, friend)];
    expect([mayDissolveAlone(w, me, h), mayDissolveAlone(w, friend, h)]).toEqual([true, false]);
    expect(discountOf(w, h)).toBeCloseTo(w.pack.params.holding.discount.base, 12);
    expect(netWorth(w, me) - cash).toBe(Math.round(0.667 * under(w, h.id)));
    expect(netWorth(w, friend) - theirs).toBe(Math.round(0.333 * trueValuation(w, h)));
    transferShares(w, h.id, me, friend, 1);
    expect(mayDissolveAlone(w, me, h)).toBe(false);
    expect(netWorth(w, me) - cash).toBe(Math.round(0.666 * trueValuation(w, h)));
    // With what they decide through another of theirs, two thirds are two thirds.
    const other = mkHolding(w, { ceoId: me, holders: [[me, 10]] }).id;
    transferShares(w, h.id, me, other, 600);
    transferShares(w, h.id, friend, other, 1);
    expect([decidedShares(w, me, h), mayDissolveAlone(w, me, h)]).toEqual([667, true]);
  });

  it('two paths to the same company add up', () => {
    const w = withPlayer('large'), me = w.playerId!, rest = mkPerson(w).id;
    const c = works(w, [[rest, 1_000]]);
    const [a, b] = [0.5, 0.3].map((part) => mkHolding(w, { ceoId: me, holders: [[rest, 100]], owns: [[c.id, part]] }).id) as [Id, Id];
    const top = mkHolding(w, { ceoId: me, holders: [[me, 100]], owns: [[a, 0.6], [b, 1]] }).id;
    expect(moneyPart(w, top, c.id)).toBeCloseTo(0.6, 12);
    expect(moneyPart(w, me, c.id)).toBeCloseTo(0.6, 12);
    expect(under(w, top)).toBeCloseTo(0.6 * marketValue(w, c), 4);
  });

  it('of a group where all have a part of all is worked out at once', () => {
    const w = withPlayer('large'), me = w.playerId!;
    let below = Array.from({ length: 6 }, () => works(w, [[me, 6_000]]).id);
    for (let level = 0; level < 5; level++) {
      below = Array.from({ length: level === 4 ? 1 : 6 }, () => mkHolding(w, { ceoId: me, holders: [[me, 6_000]] }).id).map((id) => {
        for (const one of below) transferShares(w, one, me, id, level === 4 ? 6_000 : 1_000);
        return id;
      });
    }
    // Six to the fifth ways, were they walked one by one, for each question.
    const start = process.cpuUsage().user;
    const top = w.companies[below[0]!]!;
    for (let i = 0; i < 20; i++) {
      expect(moneyPart(w, me, w.companyIds[0]!)).toBeCloseTo(1, 9);
      expect(levelsUnder(w, top.id)).toBe(5);
      throughEstimate(w, me, top);
      netWorth(w, me);
    }
    expect((process.cpuUsage().user - start) / 1000).toBeLessThan(1_000);
  });
});

describe('the discount', () => {
  it('is one for the whole line, and has a floor', () => {
    const w = withPlayer('large'), me = w.playerId!, rest = mkPerson(w).id;
    const { base } = w.pack.params.holding.discount;
    // 57% of 57%, five times over: six hundredths of the money at the bottom.
    const { c, line } = lineOver(w, me, rest, 5, 0.57);
    transferShares(w, line[0]!, me, rest, 430_000);
    expect(moneyPart(w, me, c.id)).toBeCloseTo(0.57 ** 6, 3);
    const top = w.companies[line[0]!]! as Parameters<typeof discountParts>[1];
    expect(discountParts(w, top)).toEqual({ base, levels: expect.closeTo(0.12, 12), minority: 0, noDividend: 0, total: expect.closeTo(base + 0.12, 12) });
    // Nobody of the last one has put in half of the money.
    const last = w.companies[line[1]!]! as typeof top;
    expect(discountParts(w, last)).toMatchObject({ levels: expect.closeTo(0.09, 12), minority: 0.1 });
    for (const id of line) w.companies[id]!.foundedDay = addMonths(w.day, -36);
    expect(discountParts(w, last)).toMatchObject({ noDividend: 0.05, total: expect.closeTo(base + 0.24, 12) });
    w.pack.params.holding.discount.perLevel = 0.1;
    expect(discountOf(w, last)).toBe(0.4);
    last.holding.lastPaidOut = w.day - 300;
    expect(discountParts(w, last).noDividend).toBe(0);
    expect(trueValuation(w, last)).toBe(Math.round(0.6 * under(w, last.id)));
  });

  it('is nothing for a company that works, and more where nobody decides', () => {
    const w = withPlayer('large'), me = w.playerId!, rest = mkPerson(w).id;
    const c = works(w, [[me, 100]]);
    const h = mkHolding(w, { ceoId: me, holders: [[me, 50], [rest, 50]], owns: [[c.id, 1]] });
    const { base, minority } = w.pack.params.holding.discount;
    // Whoever leads it decides, with half of the money; and nobody once the two halves disagree.
    expect([discountOf(w, c), discountOf(w, h)]).toEqual([0, expect.closeTo(base, 12)]);
    h.holding.blockedSince = w.day;
    expect(discountOf(w, h)).toBeCloseTo(base + minority, 12);
  });
});

describe('a circle', () => {
  it('is refused at every length, through companies that work, and by a purchase before anything is paid', () => {
    for (let links = 2; links <= 6; links++) {
      for (const isWorking of [false, true]) {
        const w = withPlayer('large'), me = w.playerId!, rest = mkPerson(w).id;
        const { line } = lineOver(w, me, rest, Math.min(links, 5) - (isWorking ? 1 : 0), 0.4);
        const [top, last] = [line[0]!, line.at(-1)!];
        const buyer = isWorking ? Number(Object.keys(w.companies).find((id) => w.companies[Number(id)]!.holding === undefined)) : last;
        if (buyer === top) continue;
        expect(mayOwn(w, buyer, top)).toBe('circle');
        transfer(w, WORLD, buyer, 1e13, 'seed');
        const before = serialize(w);
        expect(executeAcquisition(w, top, buyer, 100)).toBe(false);
        expect(serialize(w)).toBe(before);
        // And at last where shares change holder, whoever forgets to ask.
        expect(() => transferShares(w, top, me, buyer, 1)).toThrow('circle');
        expect(() => issueShares(w, top, buyer, 1)).toThrow('circle');
        expect(serialize(w)).toBe(before);
      }
    }
  });

  it('is refused also when it closes between the vote and the deal', () => {
    const w = withPlayer('large'), me = w.playerId!, rest = mkPerson(w).id;
    const [a, b] = [0, 1].map(() => mkHolding(w, { ceoId: me, holders: [[rest, 100]], cash: 1_000_000_00 }).id) as [Id, Id];
    expect(mayOwn(w, a, b)).toBeNull();
    transferShares(w, a, rest, b, 10);
    expect(executeAcquisition(w, b, a, 1_00)).toBe(false);
  });

  it('is nothing to companies that work alone, which in worlds of before may own one another', () => {
    const w = withPlayer('large'), me = w.playerId!;
    const [a, b] = [works(w, [[me, 100]]).id, works(w, [[me, 100]]).id];
    const h = mkHolding(w, { ceoId: me, holders: [[me, 100]] });
    transferShares(w, a, me, b, 10);
    transferShares(w, b, me, a, 10);
    transferShares(w, a, me, h.id, 50);
    expect(checkInvariants(w)).toEqual([]);
    expect([levelsUnder(w, h.id), moneyPart(w, h.id, a)]).toEqual([1, expect.any(Number)]);
    expect(mayOwn(w, b, h.id)).toBe('circle');
  });

  it('nor may a company that works buy a holding, whose worth it would hide', () => {
    const w = withPlayer('large'), me = w.playerId!, rest = mkPerson(w).id;
    const h = mkHolding(w, { ceoId: rest, holders: [[rest, 100]], owns: [[works(w, [[rest, 100]]).id, 1]] });
    const buyer = works(w, [[me, 100]], 1e13);
    expect(mayOwn(w, buyer.id, h.id)).toBe('worksItself');
    expect(executeAcquisition(w, h.id, buyer.id, 1_000_00)).toBe(false);
  });
});

describe('what can be told of it', () => {
  it('is the sum of what is told of its companies: no second opinion of any of them', () => {
    const w = smallWorld(793, 0.05);
    const player = withPlayer('large', { world: w }).playerId!;
    const [a, b] = w.companyIds.map((id) => w.companies[id]!).filter((c) => !c.listed && c.stage !== 'idea') as [Company, Company];
    const owner = mkPerson(w).id;
    const twins = [0, 1].map(() => mkHolding(w, { ceoId: owner, holders: [[owner, 100]], owns: [[a.id, 0.2], [b.id, 0.3]] }));
    for (const obs of [WORLD, player, mkPerson(w).id]) {
      const seen = twins.map((h) => throughEstimate(w, obs, h));
      expect(seen[0]).toEqual(seen[1]);
      const [ofA, ofB] = [a, b].map((c) => estimate(w, obs === player ? WORLD : obs, c, 'valuation'));
      const parts = [a, b].map((c) => c.shares[twins[0]!.id]! / c.sharesOutstanding) as [number, number];
      expect(seen[0]).toEqual({ low: Math.floor(parts[0] * ofA!.low + parts[1] * ofB!.low), high: Math.ceil(parts[0] * ofA!.high + parts[1] * ofB!.high), exact: false });
    }
  });

  it('nor does it move with anything that the ranges of its companies do not show', () => {
    const [one, other] = [0, 1].map((change) => {
      const w = smallWorld(794, 0.05), player = withPlayer('large', { world: w }).playerId!;
      const c = w.companyIds.map((id) => w.companies[id]!).find((x) => !x.listed && x.stage === 'mature')!;
      const h = mkHolding(w, { ceoId: c.ceoId, holders: [[c.ceoId, 100]], owns: [[c.id, 0.5]] });
      // Hidden things: how good it is, and who leads it.
      c.quality += change * 0.01;
      return JSON.stringify([throughEstimate(w, player, h), estimate(w, player, h, 'valuation'), worthEstimate(w, player, player, h), publicNetWorth(w, c.ceoId, (id) => estimate(w, WORLD, w.companies[id]!, 'valuation')).value]);
    });
    expect(one).toBe(other);
  });

  it('who brings a company into a holding they decide for goes on seeing it, and who has a few shares of the holding does not', () => {
    const w = withPlayer('large'), me = w.playerId!, rest = mkPerson(w).id;
    const c = works(w, [[me, 600], [rest, 400]]);
    const h = mkHolding(w, { ceoId: me, holders: [[me, 60], [rest, 40]] });
    const before = estimate(w, me, c, 'valuation');
    transferShares(w, c.id, me, h.id, 600);
    expect(accessOf(w, me, c)).toBe('holder');
    expect(estimate(w, me, c, 'valuation')).toEqual(before);
    transferShares(w, c.id, rest, mkPerson(w).id, 400);
    expect(accessOf(w, rest, c)).toBe('outsider');
    // And one's own worth is neither more nor less for it, but for the hair of a rounding.
    const [row] = portfolioView(w, me).filter(({ companyId }) => companyId === h.id);
    expect(Math.abs(row!.value.low - Math.round(0.6 * (1 - w.pack.params.holding.discount.base) * 0.6 * before.low))).toBeLessThan(5);
  });
});

describe('the month', () => {
  const month = (w: World) => {
    w.day = addMonths(w.day, 1);
    stepHoldingsMonth(w);
  };

  it('takes what it costs, for itself and for each company directly under it, and writes its accounts', () => {
    const w = withPlayer('large'), me = w.playerId!;
    const h = mkHolding(w, { ceoId: me, holders: [[me, 100]], owns: [[works(w, [[me, 100]]).id, 1], [works(w, [[me, 100]]).id, 1]], cash: 100_000_00 });
    h.holding.earnedM = 30_000_00;
    month(w);
    const cost = Math.round((20_000_00 + 2 * 8_000_00) / 12);
    expect(balance(w, h.id)).toBe(100_000_00 - cost);
    expect(h.history).toEqual([{ day: w.day, revenue: 30_000_00, profit: 30_000_00 - cost, cash: 100_000_00 - cost, valuation: trueValuation(w, h) }]);
    expect([h.holding.earnedM, h.costsM, h.revenueM, h.ceoPayM]).toEqual([0, cost, 0, 0]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('makes it as large as what is under it, and not smaller for a bad month', () => {
    const w = withPlayer('large'), me = w.playerId!;
    const h = mkHolding(w, { ceoId: me, holders: [[me, 100]], cash: 9_000_000_00 });
    const sizes = [2_000_000_00, -3_000_000_00, -5_000_000_00, 200_000_000_00, -165_000_000_00].map((change) => {
      if (change > 0) transfer(w, WORLD, h.id, change, 'seed');
      else transfer(w, h.id, WORLD, -change, 'costs');
      month(w);
      return h.stage;
    });
    expect(sizes).toEqual(['growth', 'growth', 'early', 'mature', 'growth']);
  });

  it('pay is not multiplied by levels, nor by lines side by side', () => {
    const w = withPlayer('large'), me = w.playerId!, rest = mkPerson(w).id, manager = mkPerson(w).id;
    const top = mkHolding(w, { ceoId: manager, holders: [[rest, 60], [me, 40]], cash: 50_000_000_00 });
    const all = [top];
    for (let i = 0; i < 4; i++) {
      const below = mkHolding(w, { ceoId: manager, holders: [[rest, 60], [me, 40]], cash: 50_000_000_00 });
      transferShares(w, below.id, rest, all.at(-1)!.id, 60);
      all.push(below);
    }
    // And nine more, each beside the others.
    for (let i = 0; i < 9; i++) all.push(mkHolding(w, { ceoId: manager, holders: [[rest, 60], [me, 40]], cash: 50_000_000_00 }));
    month(w);
    month(w);
    const usual = salaryFor(w, top, manager, 'ceo');
    expect(usual).toBeGreaterThan(0);
    expect(all.filter((h) => isPaidBy(w, manager, h.id))).toEqual([top]);
    expect(all.reduce((sum, h) => sum + h.ceoPayM, 0)).toBe(top.ceoPayM);
    expect(top.ceoPayM).toBeLessThanOrEqual(usual);
    // Whoever chairs one and leads another is paid for leading.
    const chair = mkPerson(w).id;
    const [led, chaired] = all.slice(-2) as [Company, Company];
    chaired.board = null;
    mkBoard(w, chaired, [chair], chair);
    expect(isPaidBy(w, chair, chaired.id)).toBe(true);
    led.board = null;
    mkBoard(w, led, [manager], manager);
    expect(isPaidBy(w, manager, led.id)).toBe(false);
  });

  it('who decides alone for their holding pays themself nothing: what they want of it is a dividend', () => {
    const w = withPlayer('large'), me = w.playerId!;
    const h = mkHolding(w, { ceoId: me, holders: [[me, 100]], cash: 50_000_000_00 });
    month(w);
    expect([h.board, h.ceoPayM, isPaidBy(w, me, h.id)]).toEqual([null, 0, false]);
    issueShares(w, h.id, mkFund(w).id, 10);
    syncBoard(w, h);
    expect([h.board === null, isPaidBy(w, me, h.id)]).toEqual([false, true]);
  });

  it('leading takes twelve points for one or for ten, one above the other or side by side', () => {
    const w = withPlayer('large'), me = w.playerId!;
    const { line } = lineOver(w, me, me, 3);
    expect(attentionOf(w, me)).toBe(12);
    for (let i = 0; i < 5; i++) mkHolding(w, { ceoId: me, holders: [[me, 10]] });
    expect(attentionOf(w, me)).toBe(12);
    expect(applyCommand(w, { c: 'resign', post: { companyId: line.at(-1)!, kind: 'ceo', area: null } }).ok).toBe(true);
    expect(attentionOf(w, me)).toBe(12);
  });
});

describe('the end of a holding', () => {
  it('gives back first what it had promised to others, and the game opens again', () => {
    const w = withPlayer('large', { world: smallWorld(795, 0.06) });
    const me = w.playerId!;
    const c = w.companyIds.map((id) => w.companies[id]!).find((x) => !x.listed && x.stage !== 'idea' && x.lastRoundId === null && x.pendingMotionIds.length === 0)!;
    const h = mkHolding(w, { ceoId: me, holders: [[me, 100]], owns: [[c.id, 0.3]], cash: 500_000_00 });
    const round: Round = {
      id: w.nextId++, companyId: c.id, label: 'A', targetAmount: 1_000_000_00, pricePerShare: 1_00, minTicket: 1_00, openedDay: w.day, closesDay: w.day + 30, commitments: {}, status: 'open', raised: 0,
      seatOffered: false, seatRequests: [],
    };
    w.rounds[round.id] = round;
    w.roundIds.push(round.id);
    c.lastRoundId = round.id;
    expect(commit(w, round.id, h.id, 100_000_00)).toBe('ok');
    const other = mkHolding(w, { ceoId: me, holders: [[me, 50], [h.id, 50]] });
    other.holding.buyout = { byId: h.id, toId: me, pricePerShare: 1_00, openedDay: w.day, until: w.day + 10 };
    transfer(w, h.id, ESCROW, 50_00, 'purchase');
    const offer = { id: w.nextId++, companyId: c.id, sellerId: c.ceoId, via: h.id, shares: 50, pricePerShare: 1_00, openedDay: w.day, decidesDay: w.day + 10 };
    w.player!.offers[offer.id] = offer;
    expect(checkInvariants(w)).toEqual([]);
    const mine = balance(w, me);
    endCompany(w, h.id, 'liquidated');
    expect([round.commitments, w.player!.offers, other.holding.buyout]).toEqual([{}, {}, null]);
    // All of it came back to who has the holding.
    expect(balance(w, me) - mine).toBeGreaterThan(300_000_00);
    expect(checkInvariants(w)).toEqual([]);
    const again = deserialize(serialize(w));
    advanceDays(again, 60);
    expect(checkInvariants(again)).toEqual([]);
  }, 30_000);
});

it('the largest groups are told apart from the largest companies, each by its highest holding', () => {
  const w = withPlayer('large', { world: smallWorld(796, 0.05) });
  const { line } = addGroups(w);
  const tops = topHoldings(w).map(({ id }) => id);
  expect(tops).toContain(line[0]);
  for (const id of line.slice(1)) expect(tops).not.toContain(id);
  const groups = largestGroups(w, 5);
  expect(groups).toHaveLength(5);
  expect(groups.map(({ value }) => value)).toEqual(groups.map(({ value }) => value).sort((a, b) => b - a));
  expect(largestCompanies(w, 500).every(({ companyId }) => w.companies[companyId]!.holding === undefined)).toBe(true);
  for (let i = 0; i < 40; i++) advanceDay(w);
  expect(checkInvariants(w)).toEqual([]);
}, 30_000);

it('a world without holdings asks for no more than before', () => {
  const w = mkWorld(1), a = works(w, [[PUBLIC, 10]]);
  expect([levelsUnder(w, a.id), topHoldings(w)]).toEqual([0, []]);
  expect(decidedShares(w, PUBLIC, a)).toBe(10);
});
