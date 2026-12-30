/** Money in a holding: how it goes up, what is taxed on the way, what may leave it, and what it does when there is none. */
import { describe, expect, it, vi } from 'vitest';
import * as abilities from '../../src/engine/abilities';
import { syncBoard } from '../../src/engine/board';
import { carryIn, onMoneyIn, onPurchase } from '../../src/engine/books';
import { addMonths, dayFromIso, quarterStart, ymd } from '../../src/engine/calendar';
import { issueShares, transferShares } from '../../src/engine/captable';
import { stepHoldingsMonth } from '../../src/engine/holdingMonth';
import { keptOf, mostToPayOut, payOutBlock, reserveOf, sellToStay, stepHoldingDividends } from '../../src/engine/holdingMoney';
import { settleShortfall } from '../../src/engine/insolvency';
import { checkInvariants } from '../../src/engine/invariants';
import { balance, transfer } from '../../src/engine/ledger';
import { dividendDue, endCompany, payDividend } from '../../src/engine/lifecycle';
import { tradeListed } from '../../src/engine/listed';
import { applyCommand } from '../../src/engine/player';
import { deserialize, serialize } from '../../src/engine/save';
import { advanceDays } from '../../src/engine/tick';
import { ESCROW, PUBLIC, WORLD } from '../../src/engine/types';
import type { Company, Holding, Id, World } from '../../src/engine/types';
import { playerEscrow } from '../../src/engine/playerBooks';
import { newsView } from '../../src/engine/views';
import { knownNetWorth } from '../../src/engine/views/player';
import { mkCompany, mkFund, mkHolding, mkInvestor, mkPerson, smallWorld, withPlayer } from './helpers';

vi.mock('../../src/engine/abilities', { spy: true });

type H = Company & { holding: Holding };
/** One that costs nothing to keep, so that sums are round ones. */
const free = (w: World): World => {
  Object.assign(w.pack.params.holding, { costY: 0, perCompanyY: 0 });
  return w;
};
const game = () => free(withPlayer('large'));
const works = (w: World, holders: [Id, number][], more: Partial<Company> = {}): Company => {
  const c = mkCompany(w, { stage: 'growth', ceoId: mkPerson(w).id, ...more });
  for (const [id, shares] of holders) issueShares(w, c.id, id, shares);
  return c;
};
/** So many holdings one over the other, each wholly the next one's and the last the owner's, from the lowest up. */
function lineOf(w: World, owner: Id, levels: number): H[] {
  const line: H[] = [];
  for (let i = 0; i < levels; i++) line.push(mkHolding(w, { ceoId: owner, holders: [[line.length === levels - 1 ? owner : 0, 1_000]].filter(([id]) => id !== 0) as [Id, number][] }));
  line.forEach((h, i) => { if (i < levels - 1) issueShares(w, h.id, line[i + 1]!.id, 1_000); });
  return line;
}
const later = (w: World, months: number) => { w.day = addMonths(w.day, months); };
/** The shares go in, as `contribute` has them go. */
const bring = (w: World, companyId: Id, from: Id, to: H, worth: number) => {
  const shares = w.companies[companyId]!.shares[from]!;
  carryIn(w, from, to.id, companyId, shares, worth, 1);
  transferShares(w, companyId, from, to.id, shares);
};

describe('tax is put off, and never disappears', () => {
  it('in and out of a holding leaves me with less, never more', () => {
    for (let levels = 1; levels <= 5; levels++) {
      const w = game(), me = w.playerId!;
      const c = works(w, [[me, 1_000]]);
      Object.assign(w.player!, { costBasis: { [c.id]: 123_457 }, costDay: { [c.id]: w.day - 900 } });
      const cash = balance(w, me);
      let has = c.id, holder = me;
      const line: Id[] = [];
      for (let i = 0; i < levels; i++) {
        const h = mkHolding(w, { ceoId: me, holders: [[me, 1_000]] });
        bring(w, has, holder, h, 900_000);
        [has, holder] = [h.id, me];
        line.unshift(h.id);
      }
      expect(w.player!.costBasis).toEqual({ [line[0]!]: 123_457 });
      for (const id of line) endCompany(w, id, 'liquidated');
      expect(c.shares).toEqual({ [me]: 1_000 });
      expect([w.player!.costBasis, w.player!.costDay, w.player!.lossCarry]).toEqual([{ [c.id]: 123_457 }, { [c.id]: w.day - 900 }, 0]);
      expect(balance(w, me)).toBe(cash);
      expect(checkInvariants(w)).toEqual([]);
    }
  });

  it('a gain is taxed in full when it reaches a person, from the fifth level too', () => {
    const w = game(), me = w.playerId!;
    const line = lineOf(w, me, 5), lowest = line[0]!;
    // What it costs is put in at the top, and goes down.
    transfer(w, WORLD, lowest.id, 1_000_00, 'seed');
    for (const h of line) onMoneyIn(w, h.id, 1_000_00);
    line.forEach((h, i) => { if (i > 0) onPurchase(w, h.id, line[i - 1]!.id, 1_000_00, 0); });
    w.player!.costBasis[line[4]!.id] = 1_000_00;
    const seller = mkPerson(w).id, buyer = mkPerson(w).id;
    const c = works(w, [[seller, 1_000]], { listed: true, price: 1_00 });
    transfer(w, lowest.id, seller, 1_000_00, 'purchase');
    onPurchase(w, lowest.id, c.id, 1_000_00, 0);
    transferShares(w, c.id, seller, lowest.id, 1_000);
    later(w, 13);
    transferShares(w, c.id, lowest.id, PUBLIC, 0 + 1);
    transferShares(w, c.id, PUBLIC, lowest.id, 1);
    c.price = 100_00;
    w.pack.params.listedDailyVolumeCap = 1;
    transfer(w, WORLD, buyer, 1, 'seed');
    const mine = balance(w, me);
    expect(tradeListed(w, lowest.id, c.id, 'sell', 1_000)).toBe('ok');
    for (const h of line) payDividend(w, h.id, balance(w, h.id));
    const gain = 99_000_00, had = balance(w, me) - mine - 1_000_00;
    const tax = (gain - had) / gain;
    expect(tax).toBeGreaterThan(0.26);
    expect(tax).toBeLessThan(0.32);
    // What was put in came back untaxed, at every level; and nothing is left to be taxed less.
    expect(line.map((h) => [h.holding.paidIn, balance(w, h.id)])).toEqual(line.map(() => [expect.any(Number), expect.any(Number)]));
    for (const h of line) expect(h.holding.paidIn + balance(w, h.id)).toBeLessThan(50_00);
    expect(w.player!.costBasis[line[4]!.id]).toBeLessThan(50_00);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('quick trades pay as those of a person, and so do small parts', () => {
    const taxOf = (part: number, months: number) => {
      const w = game(), h = mkHolding(w, { ceoId: w.playerId!, holders: [[w.playerId!, 100]], cash: 1_000_000_00 });
      const c = works(w, [[PUBLIC, 100_000]], { listed: true, price: 1_00 });
      w.pack.params.listedDailyVolumeCap = 1;
      expect(tradeListed(w, h.id, c.id, 'buy', part * 1_000)).toBe('ok');
      later(w, months);
      w.tradedToday = {};
      c.price = 3_00;
      expect(tradeListed(w, h.id, c.id, 'sell', part * 1_000)).toBe('ok');
      return h.holding.taxPaid / (part * 1_000 * 2_00);
    };
    expect([taxOf(10, 12), taxOf(10, 11), taxOf(9, 24), taxOf(100, 0)]).toEqual([0.012, 0.26, 0.26, 0.26]);
  });

  it('losses stay in its books, for its own gains', () => {
    const w = game(), h = mkHolding(w, { ceoId: w.playerId!, holders: [[w.playerId!, 100]], cash: 1_000_000_00 });
    const c = works(w, [[PUBLIC, 100_000]], { listed: true, price: 2_00 });
    w.pack.params.listedDailyVolumeCap = 1;
    tradeListed(w, h.id, c.id, 'buy', 20_000);
    c.price = 1_00;
    tradeListed(w, h.id, c.id, 'sell', 10_000);
    expect([h.holding.books.lossCarry, h.holding.taxPaid, w.player!.lossCarry]).toEqual([10_000_00, 0, 0]);
    c.price = 4_00;
    later(w, 13);
    w.tradedToday = {};
    tradeListed(w, h.id, c.id, 'sell', 10_000);
    expect([h.holding.books.lossCarry, h.holding.taxPaid]).toEqual([0, Math.round(0.012 * 10_000_00)]);
    expect(keptOf(w, h)).toBe(balance(w, h.id) - 1_000_000_00);
  });
});

describe('a dividend', () => {
  it('takes a quarter for each level, and leaves its cents on the way', () => {
    const w = game(), owner = mkPerson(w).id;
    w.day = quarterStart(w.day);
    w.pack.params.model.dividendPayout = 1;
    const line = lineOf(w, owner, 5);
    const c = works(w, [[line[0]!.id, 1_000]]);
    transfer(w, WORLD, c.id, 1_000_000_00, 'seed');
    payDividend(w, c.id, 1_000_000_00);
    const start = w.day, came: number[] = [];
    for (let quarter = 1; quarter <= 8 && came.length < 5; quarter++) {
      later(w, 3);
      const before = line.map(({ holding }) => holding.lastPaidOut);
      stepHoldingDividends(w);
      // As the vote would have it, a few days later.
      for (const h of line) {
        for (const id of [...h.pendingMotionIds]) {
          const m = w.motions[id]!;
          Object.assign(m, { status: 'passed', reported: true });
          h.pendingMotionIds = [];
          payDividend(w, h.id, dividendDue(w, h, m));
        }
      }
      line.forEach(({ holding }, i) => { if (before[i] === null && holding.lastPaidOut !== null) came.push(Math.round((w.day - start) / 91)); });
    }
    expect(came).toEqual([1, 2, 3, 4, 5]);
    // The person at the top is run by the game, and pays no tax: what is missing went at the five levels.
    expect(balance(w, owner)).toBeCloseTo(1_000_000_00 * 0.988 ** 5, -4);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('of what was put in comes back untaxed, after the profits', () => {
    const w = game(), me = w.playerId!;
    const h = mkHolding(w, { ceoId: me, holders: [[me, 1_000]], cash: 100_000_00 });
    w.player!.costBasis[h.id] = 100_000_00;
    w.player!.costDay[h.id] = w.day;
    transfer(w, WORLD, h.id, 50_000_00, 'seed');
    expect(keptOf(w, h)).toBe(50_000_00);
    payDividend(w, h.id, 30_000_00);
    expect([w.player!.taxPaidTotal, h.holding.paidIn, w.player!.costBasis[h.id]]).toEqual([7_800_00, 100_000_00, 100_000_00]);
    payDividend(w, h.id, 40_000_00);
    expect([w.player!.taxPaidTotal, h.holding.paidIn, w.player!.costBasis[h.id]]).toEqual([13_000_00, 80_000_00, 80_000_00]);
    expect(w.news.at(-1)).toMatchObject({ kind: 'dividend' });
    expect(w.news.filter(({ kind }) => kind === 'playerDividend').at(-1)!.data).toEqual({ gross: 40_000_00, tax: 5_200_00, net: 34_800_00 });
  });

  it('what a partner has put in does not come back untaxed to me', () => {
    const w = game(), me = w.playerId!, friend = mkPerson(w).id;
    const h = mkHolding(w, { ceoId: me, holders: [[me, 500], [friend, 500]], cash: 100_000_00 });
    // All of it was the friend's money.
    payDividend(w, h.id, 100_000_00);
    expect([w.player!.taxPaidTotal, h.holding.paidIn]).toEqual([13_000_00, 0]);
  });

  it('and a loss is not made of what has come back', () => {
    const w = game(), me = w.playerId!;
    const h = mkHolding(w, { ceoId: me, holders: [[me, 1_000]], cash: 100_000_00 });
    Object.assign(w.player!, { costBasis: { [h.id]: 100_000_00 }, costDay: { [h.id]: w.day } });
    payDividend(w, h.id, 100_000_00);
    endCompany(w, h.id, 'liquidated');
    expect([w.player!.taxPaidTotal, w.player!.lossCarry]).toEqual([0, 0]);
  });

  it('once a year, not in the quarter in which it was paid, and a cent is none', () => {
    const w = game(), me = w.playerId!;
    w.day = quarterStart(w.day);
    const h = mkHolding(w, { ceoId: me, holders: [[me, 1_000]], cash: 100_000_00 });
    expect(payOutBlock(w, h)).toBeNull();
    h.holding.lastReceived = w.day;
    expect(payOutBlock(w, h)).toBe('paidLately');
    expect(applyCommand(w, { c: 'proposeMotion', companyId: h.id, kind: 'dividend' }).ok).toBe(false);
    later(w, 3);
    expect(payOutBlock(w, h)).toBeNull();
    payDividend(w, h.id, 1_000);
    expect(h.holding.lastPaidOut).toBeNull();
    payDividend(w, h.id, 2_000_00);
    expect(h.holding.lastPaidOut).toBe(w.day);
    expect(applyCommand(w, { c: 'proposeMotion', companyId: h.id, kind: 'dividend' })).toEqual({ ok: true });
    const motion = w.motions[h.pendingMotionIds[0]!]!;
    expect(motion.payload.total).toBe(Math.floor(mostToPayOut(w, h) / 2));
    Object.assign(motion, { status: 'passed', reported: true });
    h.pendingMotionIds = [];
    expect(payOutBlock(w, h)).toBe('paidLately');
    h.holding.blockedSince = w.day;
    expect(mostToPayOut(w, h)).toBe(0);
  });

  it('once in each calendar year: paid in October, it may be again from 1 January, and not twice in the same year', () => {
    const w = game(), me = w.playerId!;
    w.day = dayFromIso(`${ymd(w.day).y}-10-14`);
    const h = mkHolding(w, { ceoId: me, holders: [[me, 1_000]], cash: 100_000_00 });
    const pay = () => {
      expect(applyCommand(w, { c: 'askDividend', companyId: h.id, payout: 0.25 })).toEqual({ ok: true });
      const m = w.motions[h.pendingMotionIds[0] ?? w.motionIds.at(-1)!]!;
      Object.assign(m, { status: 'passed', reported: true, result: { day: w.day, yes: 1, no: 0 } });
      h.pendingMotionIds = [];
    };
    const { y } = ymd(w.day);
    pay();
    expect(payOutBlock(w, h)).toBe('paidLately');
    w.day = dayFromIso(`${y}-12-31`);
    expect(payOutBlock(w, h)).toBe('paidLately');
    w.day = dayFromIso(`${y + 1}-01-01`);
    expect(payOutBlock(w, h)).toBeNull();
    // What came in January keeps nobody waiting in July.
    h.holding.lastReceived = w.day;
    expect(payOutBlock(w, h)).toBe('paidLately');
    w.day = dayFromIso(`${y + 1}-07-01`);
    expect(payOutBlock(w, h)).toBeNull();
    pay();
    expect(applyCommand(w, { c: 'askDividend', companyId: h.id, payout: 0.25 }).ok).toBe(false);
    w.day = dayFromIso(`${y + 1}-12-31`);
    expect(payOutBlock(w, h)).toBe('paidLately');
  });
});

describe('nobody strips one', () => {
  it('a dividend leaves what it costs for some months, however long the vote has taken', () => {
    const w = withPlayer('large'), me = w.playerId!;
    const h = mkHolding(w, { ceoId: me, holders: [[me, 1_000]], owns: [[works(w, [[me, 100]]).id, 1]], cash: 50_000_00 });
    expect(reserveOf(w, h)).toBe(6 * Math.round(28_000_00 / 12));
    const m = { payload: { total: 50_000_00 } } as never;
    expect(dividendDue(w, h, m)).toBe(50_000_00 - reserveOf(w, h));
    transfer(w, h.id, WORLD, 40_000_00, 'costs');
    expect(dividendDue(w, h, m)).toBe(0);
    expect(payOutBlock(w, h)).toBe('noCash');
  });

  it('nor is anybody paid out of one that would be short', () => {
    const w = withPlayer('large'), me = w.playerId!, manager = mkPerson(w).id, rest = mkPerson(w).id, other = mkPerson(w).id;
    const rich = mkHolding(w, { ceoId: manager, holders: [[me, 40], [other, 60]], cash: 10_000_000_00 });
    const poor = mkHolding(w, { ceoId: rest, holders: [[me, 60], [manager, 40]], cash: 20_000_00 });
    const had = balance(w, manager);
    later(w, 1);
    stepHoldingsMonth(w);
    expect(balance(w, manager)).toBeGreaterThan(had);
    expect(balance(w, poor.id)).toBe(20_000_00 - poor.costsM);
    expect(rich.costsM).toBeGreaterThan(poor.costsM);
    expect(poor.costsM).toBe(Math.round(20_000_00 / 12));
  });
});

describe('one below zero', () => {
  /** The player's holding, short of money, with a listed company and a private one, and an investor who would have the second. */
  function short() {
    const w = withPlayer('large'), me = w.playerId!;
    const listed = works(w, [[me, 10_000], [PUBLIC, 90_000]], { listed: true, price: 10_00 });
    const closed = works(w, [[me, 1_000]]);
    const h = mkHolding(w, { ceoId: me, holders: [[me, 1_000]], owns: [[listed.id, 0.1], [closed.id, 1]] });
    // The helper takes from who has most of it: here from the public.
    const fund = mkFund(w).id;
    mkInvestor(w, fund);
    transfer(w, WORLD, fund, 1_000_000_00, 'seed');
    return { w, me, listed, closed, h, fund };
  }

  it('sells listed shares first, and only as many as it takes', () => {
    const { w, listed, closed, h } = short();
    const had = listed.shares[h.id]!;
    transfer(w, h.id, WORLD, 2_000_00, 'costs');
    sellToStay(w, h);
    expect(balance(w, h.id)).toBeGreaterThanOrEqual(0);
    expect(listed.shares[h.id]!).toBeLessThan(had);
    expect(closed.shares).toEqual({ [h.id]: 1_000 });
    expect(w.news.at(-1)).toMatchObject({ kind: 'groupChanged', companyId: listed.id, concernsPlayer: true, data: { fromId: h.id, what: 'forced' } });
    expect(newsView(w, w.playerId!, 0, 1, true, ['groupChanged']).rows).toHaveLength(1);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('then private ones, to whoever would have them, and never to mine at half price', () => {
    const { w, me, listed, closed, h, fund } = short();
    transferShares(w, listed.id, h.id, PUBLIC, listed.shares[h.id]!);
    syncBoard(w, listed);
    mkInvestor(w, me);
    transfer(w, h.id, WORLD, 2_000_00, 'costs');
    sellToStay(w, h);
    expect(balance(w, h.id)).toBeGreaterThan(0);
    expect(Object.keys(closed.shares).map(Number).sort()).toEqual([fund, h.id].sort());
    expect(checkInvariants(w)).toEqual([]);
  });

  it('what it had up for sale and has had to sell is for sale no more', () => {
    const { w, listed, closed, h } = short();
    transferShares(w, listed.id, h.id, PUBLIC, listed.shares[h.id]!);
    syncBoard(w, listed);
    w.player!.listings[1] = { id: 1, companyId: closed.id, via: h.id, shares: closed.shares[h.id]!, pricePerShare: 1, openedDay: w.day };
    transfer(w, h.id, WORLD, 2_000_00, 'costs');
    sellToStay(w, h);
    expect(closed.shares[h.id]).toBeLessThan(1_000);
    expect(w.player!.listings).toEqual({});
    expect(checkInvariants(w)).toEqual([]);
  });

  it('is wound up only when it has nothing left', () => {
    const { w, h, listed, closed, fund } = short();
    delete w.investorProfiles[fund];
    transferShares(w, listed.id, h.id, PUBLIC, listed.shares[h.id]!);
    syncBoard(w, listed);
    transfer(w, h.id, WORLD, 5_000_00, 'costs');
    for (let month = 0; month < 8; month++) {
      later(w, 1);
      stepHoldingsMonth(w);
    }
    expect(w.companies[h.id]).toBeDefined();
    expect(h.distressMonths).toBe(8);
    transferShares(w, closed.id, h.id, fund, 1_000);
    later(w, 1);
    stepHoldingsMonth(w);
    expect(w.tombstones[h.id]).toMatchObject({ fate: 'bankrupt' });
    expect(checkInvariants(w)).toEqual([]);
  });

  it('whoever owns nothing is owed nothing: a level in the middle ends, and those beneath go on with their holders', () => {
    const w = free(withPlayer('large', { world: smallWorld(797, 0.05) })), me = w.playerId!;
    const c = w.companyIds.map((id) => w.companies[id]!).find((x) => !x.listed && x.stage === 'mature')!;
    const low = mkHolding(w, { ceoId: me, holders: [[c.ceoId, 1_000]], owns: [[c.id, 0.6]], cash: 10_000_00 });
    const middle = mkHolding(w, { ceoId: me, holders: [[c.ceoId, 1_000]], owns: [[low.id, 0.8]] });
    const top = mkHolding(w, { ceoId: me, holders: [[me, 1_000]], owns: [[middle.id, 0.7]] });
    const before = c.shares[low.id];
    transfer(w, middle.id, WORLD, 5_000_00, 'costs');
    endCompany(w, middle.id, 'bankrupt');
    expect([c.shares[low.id], low.shares[top.id], balance(w, top.id)]).toEqual([before, 560, 0]);
    expect(checkInvariants(w)).toEqual([]);
    const again = deserialize(serialize(w));
    advanceDays(again, 100);
    expect(checkInvariants(again)).toEqual([]);
  }, 30_000);
});

describe('a listed holding', () => {
  /** With a private company and a listed one, two fifths of it the public's. */
  function ofMany() {
    const w = game(), me = w.playerId!;
    const [open, closed] = [works(w, [[PUBLIC, 1_000]], { listed: true, price: 10_00 }), works(w, [[me, 1_000]])];
    const h = mkHolding(w, { ceoId: me, holders: [[me, 600], [PUBLIC, 400]], owns: [[open.id, 0.5], [closed.id, 1]], cash: 10_000_00 });
    Object.assign(h, { listed: true, price: 10_00 });
    h.holding.listedOn = w.day;
    const fund = mkFund(w).id;
    mkInvestor(w, fund);
    return { w, me, open, closed, h, fund };
  }

  it('is not closed while it has shares that are not listed', () => {
    const { w, me, closed, h } = ofMany();
    expect(applyCommand(w, { c: 'proposeMotion', companyId: h.id, kind: 'liquidation' }).ok).toBe(false);
    transferShares(w, closed.id, h.id, me, 1_000);
    expect(applyCommand(w, { c: 'proposeMotion', companyId: h.id, kind: 'liquidation' })).toEqual({ ok: true });
  });

  it('and if it ends all the same they are sold, and the public has money', () => {
    const { w, closed, h, open, fund, me } = ofMany();
    transfer(w, WORLD, fund, 1_000_000_000_00, 'seed');
    const had = balance(w, PUBLIC);
    endCompany(w, h.id, 'bankrupt');
    expect(closed.shares).toEqual({ [fund]: 1_000 });
    expect(balance(w, PUBLIC) - had).toBeGreaterThan(4_000_00);
    expect(open.shares).toEqual({ [me]: 300, [PUBLIC]: 700 });
    expect(checkInvariants(w)).toEqual([]);
  });

  it('nor has it any where nobody buys', () => {
    const { w, closed, h, me } = ofMany();
    endCompany(w, h.id, 'bankrupt');
    expect(closed.shares).toEqual({ [me]: 1_000 });
    expect(checkInvariants(w)).toEqual([]);
  });
});

describe('a player short of cash', () => {
  const inNeed = (w: World, me: Id) => {
    transfer(w, me, WORLD, balance(w, me) + 10_000_00, 'living');
    w.player!.negativeMonths = 3;
  };

  it('is paid by a holding that is all theirs, taxed, before anything is sold at half price; and is told', () => {
    const w = free(withPlayer('large', { world: smallWorld(798, 0.04) })), me = w.playerId!;
    const c = works(w, [[me, 1_000]]);
    // One above the other: the cash is below.
    const low = mkHolding(w, { ceoId: me, holders: [[me, 1_000]] });
    transfer(w, WORLD, low.id, 500_000_00, 'seed');
    mkHolding(w, { ceoId: me, holders: [[me, 1_000]], owns: [[low.id, 1]] });
    inNeed(w, me);
    settleShortfall(w);
    expect(balance(w, me)).toBeGreaterThan(0);
    expect(balance(w, me)).toBeLessThan(200_000_00);
    expect(w.player!.taxPaidTotal).toBeGreaterThan(2_000_00);
    expect([c.shares[me], w.player!.negativeMonths, w.player!.gameOver]).toEqual([1_000, 0, false]);
    expect(w.news.filter(({ kind }) => kind === 'playerDividend').at(-1)!.data).toMatchObject({ forced: 1 });
    expect(checkInvariants(w)).toEqual([]);
  }, 30_000);

  it('and before the end whatever is in it is sold for them; not in one that has other holders', () => {
    for (const isAlone of [true, false]) {
      const w = free(withPlayer('large')), me = w.playerId!, friend = mkPerson(w).id;
      const c = works(w, [[me, 1_000]]);
      transfer(w, WORLD, c.id, 1_000_000_00, 'seed');
      mkHolding(w, { ceoId: me, holders: isAlone ? [[me, 1_000]] : [[me, 999], [friend, 1]], owns: [[c.id, 1]] });
      const fund = mkFund(w).id;
      mkInvestor(w, fund, { stages: ['growth'] });
      transfer(w, WORLD, fund, 1_000_000_00, 'seed');
      inNeed(w, me);
      w.player!.negativeMonths = 12;
      settleShortfall(w);
      expect(w.player!.gameOver).toBe(!isAlone);
      expect(checkInvariants(w)).toEqual([]);
    }
  });
});

it('a great sale through a holding teaches who decides for it, once, and not a sale to their own', () => {
  const sell = (isOwn: boolean) => {
    const w = game(), me = w.playerId!;
    w.persons[me]!.familyId = 77;
    const h = mkHolding(w, { ceoId: me, holders: [[me, 1_000]], cash: 10_000_000_00 });
    const seller = mkPerson(w).id;
    const c = works(w, [[seller, 1_000], [PUBLIC, 9_000]], { listed: true, price: 1_000_00 });
    w.pack.params.listedDailyVolumeCap = 1;
    tradeListed(w, h.id, c.id, 'buy', 5_000);
    later(w, 36);
    c.price = 20_000_00;
    w.tradedToday = {};
    vi.mocked(abilities.raisePotential).mockClear();
    if (isOwn) issueShares(w, h.id, me, 1);
    tradeListed(w, h.id, c.id, 'sell', 5_000);
    return vi.mocked(abilities.raisePotential).mock.calls.filter(([, id, ability]) => id === me && ability === 'finance').length;
  };
  expect(sell(false)).toBe(1);
});

it('an offer made by a holding leaves the player as rich as they were, whatever part of it is theirs, and so does taking it back (R240)', () => {
  for (const [mine, isBelow] of [[510_000, false], [800_000, false], [1_000_000, false], [510_000, true]] as const) {
    const w = withPlayer('large'), me = w.playerId!;
    const top = mkHolding(w, { ceoId: me, holders: [[me, mine], ...(mine < 1_000_000 ? [[mkPerson(w).id, 1_000_000 - mine] as [Id, number]] : [])], cash: 100_000_000_00 });
    const h = isBelow ? mkHolding(w, { ceoId: me, holders: [[top.id, 1_000]], cash: 100_000_000_00 }) : top;
    for (const one of new Set([top, h])) syncBoard(w, one);
    const c = mkCompany(w, { ceoId: mkPerson(w).id, stage: 'growth' }), seller = mkPerson(w).id;
    issueShares(w, c.id, seller, 1_000);
    const worth = () => { const { low, high } = knownNetWorth(w, me); return (low + high) / 2; };
    const before = worth(), all = 69_000_000_00;
    transfer(w, h.id, ESCROW, all, 'purchase');
    w.player!.offers[1] = { id: 1, companyId: c.id, sellerId: seller, via: h.id, shares: 100, pricePerShare: all / 100, openedDay: w.day, decidesDay: w.day + 5 };
    expect(playerEscrow(w)).toBeLessThanOrEqual((all * mine) / 1_000_000);
    expect(Math.abs(worth() - before) / before).toBeLessThan(0.011);
    expect(applyCommand(w, { c: 'cancelOffer', offerId: 1 })).toEqual({ ok: true });
    expect(worth()).toBe(before);
  }
});
