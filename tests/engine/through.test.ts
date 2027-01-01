/** Acting through a holding: the same prices, limits and news as by oneself, with its cash, its shares and its books. */
import { describe, expect, it } from 'vitest';
import { syncBoards } from '../../src/engine/board';
import { booksOf } from '../../src/engine/books';
import { isFounder, issueShares, transferShares } from '../../src/engine/captable';
import { openMotion, pendingMotions, refreshAttention } from '../../src/engine/governance';
import { checkInvariants } from '../../src/engine/invariants';
import { balance, transfer } from '../../src/engine/ledger';
import { applyCommand, stepPlayerDay } from '../../src/engine/player';
import { evenBetween, publicWorth } from '../../src/engine/fairPrice';
import { settleReshape } from '../../src/engine/reshape';
import { hash01 } from '../../src/engine/rng';
import { openRound } from '../../src/engine/rounds';
import { advanceDays } from '../../src/engine/tick';
import { actingView } from '../../src/engine/views';
import { isInOwnHands } from '../../src/engine/success';
import { ESCROW, PUBLIC, WORLD } from '../../src/engine/types';
import type { Command, CommandResult, Id, World } from '../../src/engine/types';
import { mkCompany, mkEarning, mkFund, mkHolding, mkInvestor, mkPerson, passed, smallWorld, withPlayer } from './helpers';

const OK: CommandResult = { ok: true };
const refused = (error: string) => ({ ok: false, error });
const sound = (w: World) => expect(checkInvariants(w)).toEqual([]);
/** What everybody finds a share worth, in the middle. */
const fairPrice = (w: World, companyId: Id) => Math.round(publicWorth(w, w.companies[companyId]!) / w.companies[companyId]!.sharesOutstanding);

/** The player's own holding, with shares of a listed company and of a private one, which `outsider` has the rest of. */
function scene({ mine = 10_000, others = 0 } = {}) {
  const w = withPlayer('large');
  const me = w.playerId!;
  transfer(w, WORLD, me, 100_000_000_00, 'seed');
  const outsider = mkPerson(w).id;
  transfer(w, WORLD, outsider, 10_000_000_00, 'seed');
  const listed = mkCompany(w, { stage: 'mature', listed: true, price: 10_00, ceoId: mkPerson(w).id });
  issueShares(w, listed.id, PUBLIC, 1_000_000);
  issueShares(w, listed.id, outsider, 1_000);
  const works = mkEarning(w, 100_000_00);
  issueShares(w, works.id, outsider, 10_000);
  const holders: [Id, number][] = [[me, mine], ...(others > 0 ? [[mkPerson(w).id, others] as [Id, number]] : [])];
  const h = mkHolding(w, { ceoId: me, holders, cash: 10_000_000_00 }).id;
  return { w, me, outsider, listed: listed.id, works: works.id, h };
}

/** Two copies of a world that differ in one thing: the shares and the cash that the player has in the first, their holding has in the second. */
function twins(base: World, h: Id): [World, World] {
  const [alone, through] = [structuredClone(base), structuredClone(base)];
  const me = base.playerId!;
  for (const companyId of [...(through.holdings[me] ?? [])]) {
    if (companyId !== h) transferShares(through, companyId, me, h, through.companies[companyId]!.shares[me]!);
  }
  through.player!.costBasis = {};
  through.player!.costDay = {};
  transfer(through, me, h, balance(through, me), 'seed');
  for (const one of [alone, through]) {
    syncBoards(one);
    refreshAttention(one);
  }
  return [alone, through];
}

describe('the same purchase, by me or through my holding', () => {
  it('price, limits and news are the same: only cash and books differ', () => {
    let [done, refusedSome] = [0, 0];
    const kinds = new Map<string, number>();
    for (let base = 0; base < 20; base++) {
      const w = smallWorld(900 + base, 0.02);
      withPlayer('large', { world: w });
      const me = w.playerId!;
      transfer(w, WORLD, me, 20_000_000_00, 'seed');
      advanceDays(w, 40);
      const h = mkHolding(w, { ceoId: me, holders: [[me, 1_000]] }).id;
      const u = (...key: number[]) => hash01(base, 46, ...key);
      const pick = <T>(all: readonly T[], ...key: number[]): T => all[Math.floor(u(...key) * all.length)]!;
      // Something of theirs to sell: of who has most of some companies.
      for (const [i, id] of w.companyIds.entries()) {
        const c = w.companies[id]!;
        const from = Object.keys(c.shares).map(Number).find((holder) => holder !== me && c.shares[holder]! > 100);
        if (i % 3 === 0 && from !== undefined && c.stage !== 'idea') transferShares(w, id, from, me, Math.floor(c.shares[from]! / 4));
      }
      const [alone0, through0] = twins(w, h);
      for (let i = 0; i < 100; i++) {
        const companyId = pick(w.companyIds, i, 1), c = w.companies[companyId]!;
        const sellerId = Number(pick(Object.keys(c.shares), i, 2));
        // To a holding of theirs they sell by other rules.
        if (sellerId === me) continue;
        const shares = Math.max(1, Math.floor(c.sharesOutstanding * u(i, 3) ** 3));
        const open = w.roundIds.filter((id) => w.rounds[id]!.status === 'open');
        const pricePerShare = Math.max(1, Math.floor(u(i, 4) * 40_00));
        const cmd: Command = pick<Command>([
          { c: 'tradeListed', companyId, side: 'buy', shares: Math.ceil(shares / 50) }, { c: 'tradeListed', companyId, side: 'sell', shares: Math.ceil(shares / 50) },
          { c: 'offerBuyPrivate', companyId, sellerId, shares, pricePerShare }, { c: 'listForSale', companyId, shares, pricePerShare },
          ...(open.length === 0 ? [] : [{ c: 'subscribeRound', roundId: pick(open, i, 5), amount: Math.floor(u(i, 6) * 500_000_00) } as Command]),
        ], i, 7);
        const [alone, through] = [structuredClone(alone0), structuredClone(through0)];
        const [a, b] = [applyCommand(alone, cmd), applyCommand(through, { ...cmd, via: h } as Command)];
        expect(b, JSON.stringify(cmd)).toEqual(a);
        for (const one of [alone, through]) {
          for (const offer of Object.values(one.player!.offers)) one.day = offer.decidesDay;
          stepPlayerDay(one);
          // Offers of work have waited too long meanwhile: nobody but the player has had these days.
          expect(checkInvariants(one).filter((what) => !/^offer \d+: open from/.test(what))).toEqual([]);
        }
        const from = alone0.news.length;
        // But for which holding it was, that its own page may say it.
        const told = (one: World) => one.news.slice(from).map(({ id, data: { viaId, ...data }, ...news }) => (void id, expect([undefined, one === through ? h : undefined]).toContain(viaId), { ...news, data }));
        expect(told(through)).toEqual(told(alone));
        // But for the tax, which is another for each of the two.
        const mine = balance(alone, me) - balance(alone0, me) + alone.player!.taxPaidTotal - alone0.player!.taxPaidTotal;
        expect(balance(through, h) - balance(through0, h) + through.companies[h]!.holding!.taxPaid).toBe(mine);
        expect(through.companies[companyId]!.shares[h] ?? 0).toBe(alone.companies[companyId]!.shares[me] ?? 0);
        expect(balance(through, ESCROW)).toBe(balance(alone, ESCROW));
        // What is under the holding is no cost of the player's.
        expect(through.player!.costBasis).toEqual(through0.player!.costBasis);
        done += 1;
        if (!a.ok) refusedSome += 1;
        else kinds.set(cmd.c, (kinds.get(cmd.c) ?? 0) + 1);
      }
    }
    expect(done).toBeGreaterThan(1_500);
    expect(refusedSome).toBeGreaterThan(100);
    for (const kind of ['tradeListed', 'offerBuyPrivate', 'listForSale', 'subscribeRound']) expect(kinds.get(kind) ?? 0, kind).toBeGreaterThan(10);
  }, 120_000);
});

describe('who may act through one', () => {
  it('only who decides for it, and nobody while its holders disagree', () => {
    const { w, listed, h, outsider } = scene();
    const buy = (via: Id): Command => ({ c: 'tradeListed', companyId: listed, side: 'buy', shares: 10, via });
    expect(applyCommand(w, buy(h))).toEqual(OK);
    expect(applyCommand(w, buy(listed))).toEqual(refused('notAHolding'));
    expect(applyCommand(w, buy(123_456_789))).toEqual(refused('notFound'));
    const theirs = mkHolding(w, { ceoId: outsider, holders: [[outsider, 60], [w.playerId!, 40]], cash: 1_000_00 }).id;
    expect(applyCommand(w, buy(theirs))).toEqual(refused('notInCharge'));
    w.companies[h]!.holding!.blockedSince = w.day;
    expect(applyCommand(w, buy(h))).toEqual(refused('groupBlocked'));
  });

  it('buys nothing that would make it own itself, or be one level too many: asked before it pays', () => {
    const { w, me, h, works, outsider } = scene();
    transferShares(w, h, me, outsider, 1_000);
    let top = h;
    for (let level = 1; level < 5; level++) top = mkHolding(w, { ceoId: me, holders: [[me, 100]], owns: [[top, 0.6]], cash: 1_000_000_00 }).id;
    const deep = mkHolding(w, { ceoId: outsider, holders: [[outsider, 100]] }).id;
    const offer = (companyId: Id, via: Id): Command => ({ c: 'offerBuyPrivate', companyId, sellerId: outsider, shares: 10, pricePerShare: 1_00, via });
    const before = balance(w, h);
    expect(applyCommand(w, offer(h, h))).toEqual(refused('ownShares'));
    expect(applyCommand(w, offer(deep, h))).toEqual(refused('tooManyLevels'));
    expect(balance(w, h)).toBe(before);
    expect(applyCommand(w, offer(works, h))).toEqual(OK);
  });

  it('asked again on the day the seller answers: the money comes back if it may not own it any more', () => {
    const { w, me, h, outsider } = scene();
    const sub = mkHolding(w, { ceoId: outsider, holders: [[outsider, 1_000]], cash: 100_000_00 }).id;
    expect(applyCommand(w, { c: 'offerBuyPrivate', companyId: sub, sellerId: outsider, shares: 100, pricePerShare: 10_000_00, via: h })).toEqual(OK);
    transferShares(w, h, me, sub, 100);
    w.day = Object.values(w.player!.offers)[0]!.decidesDay;
    stepPlayerDay(w);
    expect(w.companies[sub]!.shares[h]).toBeUndefined();
    expect([balance(w, h), balance(w, ESCROW)]).toEqual([10_000_000_00, 0]);
    sound(w);
  });

  it('what it has offered is called off when they decide for it no more', () => {
    const { w, me, h, works, outsider } = scene();
    expect(applyCommand(w, { c: 'offerBuyPrivate', companyId: works, sellerId: outsider, shares: 100, pricePerShare: 100_00, via: h })).toEqual(OK);
    transferShares(w, h, me, outsider, 6_000);
    w.day = Object.values(w.player!.offers)[0]!.decidesDay;
    stepPlayerDay(w);
    expect([w.companies[works]!.shares[h] ?? 0, balance(w, h)]).toEqual([0, 10_000_000_00]);
  });
});

describe('limits are those of the person, however many holdings they have', () => {
  it('the shares of a listed company traded in a day are counted together', () => {
    const { w, me, h, listed } = scene();
    const second = mkHolding(w, { ceoId: me, holders: [[me, 100]], cash: 10_000_000_00 }).id;
    const cap = Math.floor(w.pack.params.listedDailyVolumeCap * w.companies[listed]!.sharesOutstanding);
    const buy = (shares: number, via?: Id): Command => ({ c: 'tradeListed', companyId: listed, side: 'buy', shares, ...(via !== undefined && { via }) });
    expect(applyCommand(w, buy(cap - 10, h))).toEqual(OK);
    expect(applyCommand(w, buy(11, second))).toEqual(refused('volumeCap'));
    expect(applyCommand(w, buy(5, second))).toEqual(OK);
    expect(applyCommand(w, buy(6))).toEqual(refused('volumeCap'));
    expect(applyCommand(w, buy(5))).toEqual(OK);
  });

  it('shares for sale are those of who has them: the same may not be promised twice, nor one for the other', () => {
    const { w, me, h, works, outsider } = scene();
    transferShares(w, works, outsider, h, 100);
    transferShares(w, works, outsider, me, 50);
    const sell = (shares: number, via?: Id): Command => ({ c: 'listForSale', companyId: works, shares, pricePerShare: 1_00, ...(via !== undefined && { via }) });
    expect(applyCommand(w, sell(60, h))).toEqual(OK);
    expect(applyCommand(w, sell(41, h))).toEqual(refused('insufficientShares'));
    expect(applyCommand(w, sell(50))).toEqual(OK);
    expect(applyCommand(w, sell(1))).toEqual(refused('insufficientShares'));
    sound(w);
  });

  it('what a holding has put up for sale goes for its cash, and leaves the player theirs', () => {
    const { w, me, h, works, outsider } = scene();
    const fund = mkFund(w, { kind: 'pe' }).id;
    transfer(w, WORLD, fund, 1_000_000_000_00, 'seed');
    mkInvestor(w, fund, { ticketMax: 1_000_000_000_00 });
    transferShares(w, works, outsider, h, 1_000);
    expect(applyCommand(w, { c: 'listForSale', companyId: works, shares: 1_000, pricePerShare: 1, via: h })).toEqual(OK);
    const [mine, its] = [balance(w, me), balance(w, h)];
    for (let day = 0; day < 8; day++) {
      w.day += 1;
      stepPlayerDay(w);
    }
    expect([balance(w, me), balance(w, h) + w.companies[h]!.holding!.taxPaid, w.companies[works]!.shares[fund]]).toEqual([mine, its + 1_000, 1_000]);
    sound(w);
  });
});

describe('a holding with others in it', () => {
  it('asks them before a purchase beyond a fifth of what there is under it, and not below', () => {
    const { w, h, listed } = scene({ mine: 6_000, others: 4_000 });
    // A fifth of ten million euro, at ten euro each: more than a day of the market would give, so the cap is lifted.
    w.pack.params.listedDailyVolumeCap = 1;
    const buy = (shares: number): Command => ({ c: 'tradeListed', companyId: listed, side: 'buy', shares, via: h });
    expect(applyCommand(w, buy(190_000))).toEqual(OK);
    expect(w.companies[listed]!.shares[h]).toBe(190_000);
    expect(pendingMotions(w, h)).toEqual([]);
    expect(applyCommand(w, buy(210_000))).toEqual(OK);
    // Nothing is bought until they have said yes.
    expect(w.companies[listed]!.shares[h]).toBe(190_000);
    const [motion] = pendingMotions(w, h);
    expect(motion).toMatchObject({ kind: 'related', payload: { companyId: listed, fromId: PUBLIC, toId: h, shares: 210_000, pricePerShare: 10_00 } });
    expect(applyCommand(w, buy(220_000))).toEqual(refused('alreadyOpen'));
    settleReshape(w, passed(w, motion!));
    expect(w.companies[listed]!.shares[h]).toBe(400_000);
    sound(w);
  });

  it('does nothing if on the day the market asks much more than they agreed to, or the money is no longer there', () => {
    for (const spoil of ['price', 'cash'] as const) {
      const { w, h, listed } = scene({ mine: 6_000, others: 4_000 });
      w.pack.params.listedDailyVolumeCap = 1;
      expect(applyCommand(w, { c: 'tradeListed', companyId: listed, side: 'buy', shares: 300_000, via: h })).toEqual(OK);
      const [motion] = pendingMotions(w, h);
      if (spoil === 'price') w.companies[listed]!.price = 11_00;
      else transfer(w, h, WORLD, 9_000_000_00, 'costs');
      const before = balance(w, h);
      settleReshape(w, passed(w, motion!));
      expect([motion!.status, motion!.voidWhy, w.companies[listed]!.shares[h] ?? 0, balance(w, h)]).toEqual(['void', spoil === 'price' ? 'priceChanged' : 'termsChanged', 0, before]);
      sound(w);
    }
  });

  it('asks them for any deal with who decides, at a price that everybody finds fair; who is alone in it asks nobody', () => {
    const { w, me, h, works, outsider } = scene({ mine: 6_000, others: 4_000 });
    transferShares(w, works, outsider, me, 1_000);
    const fair = fairPrice(w, works);
    const sell = (pricePerShare: number, via = h): Command => ({ c: 'offerBuyPrivate', companyId: works, sellerId: me, shares: 10, pricePerShare, via });
    expect(applyCommand(w, sell(fair * 100))).toEqual(refused('unfairPrice'));
    expect(applyCommand(w, sell(fair))).toEqual(OK);
    expect(pendingMotions(w, h)[0]).toMatchObject({ kind: 'related', payload: { companyId: works, fromId: me, toId: h, shares: 10, pricePerShare: fair } });
    expect(w.companies[works]!.shares[h] ?? 0).toBe(0);
    const alone = mkHolding(w, { ceoId: me, holders: [[me, 100]], cash: 1_000_000_00 }).id;
    const [mine, its] = [balance(w, me), balance(w, alone)];
    expect(applyCommand(w, sell(fair, alone))).toEqual(OK);
    expect([w.companies[works]!.shares[alone], balance(w, alone)]).toEqual([10, its - 10 * fair]);
    // Sold, and so taxed.
    expect(balance(w, me)).toBe(mine + 10 * fair - Math.round(10 * fair * w.pack.params.taxRate));
    sound(w);
  });
});

describe('with one’s own holding (R211)', () => {
  const deal = (companyId: Id, me: Id, h: Id, buys: boolean, pricePerShare: number, shares = 10): Command =>
    ({ c: 'offerBuyPrivate', companyId, sellerId: buys ? h : me, shares, pricePerShare, ...(!buys && { via: h }) });

  it('the price is the middle of what everybody can tell, within three parts in a hundred, both ways', () => {
    for (let seed = 0; seed < 12; seed++) {
      const { w, me, h, works, outsider } = scene();
      w.seed = seed;
      transferShares(w, works, outsider, me, 1_000);
      transferShares(w, works, outsider, h, 1_000);
      const fair = fairPrice(w, works);
      for (const [part, isFair] of [[0.5, false], [0.95, false], [0.98, true], [1, true], [1.02, true], [1.05, false], [2, false]] as const) for (const buys of [false, true]) {
        expect(applyCommand(structuredClone(w), deal(works, me, h, buys, Math.round(part * fair))), `${part}`).toEqual(isFair ? OK : refused('unfairPrice'));
      }
    }
  });

  it('the same shares do not go back within two years, whoever of the two had them first', () => {
    for (const first of [false, true]) {
      const { w, me, h, works, outsider } = scene();
      transferShares(w, works, outsider, me, 1_000);
      transferShares(w, works, outsider, h, 1_000);
      const go = (buys: boolean) => applyCommand(w, deal(works, me, h, buys, fairPrice(w, works)));
      expect(go(first)).toEqual(OK);
      // More of them the same way, as many times as they like.
      expect(go(first)).toEqual(OK);
      expect(go(!first)).toEqual(refused('dealtLately'));
      sound(w);
      w.day += 729;
      expect(go(!first)).toEqual(refused('dealtLately'));
      w.day += 1;
      expect(go(!first)).toEqual(OK);
    }
  });
});

it('its money does not go to a relative for more than what everybody finds fair, and comes out taxed or not at all', () => {
  const { w, me, h, works } = scene();
  const sister = mkPerson(w, { familyId: w.persons[me]!.familyId }).id;
  transferShares(w, works, Object.keys(w.companies[works]!.shares).map(Number)[0]!, sister, 100);
  const pay = (pricePerShare: number, via?: Id): Command => ({ c: 'offerBuyPrivate', companyId: works, sellerId: sister, shares: 1, pricePerShare, ...(via !== undefined && { via }) });
  expect(isInOwnHands(w, me, sister)).toBe(true);
  expect(applyCommand(w, pay(1_000_000_00, h))).toEqual(refused('unfairPrice'));
  // Nor does it buy from the player what would leave it without what it needs for the months ahead.
  transferShares(w, works, sister, me, 100);
  transfer(w, h, WORLD, balance(w, h) - 100, 'costs');
  expect(applyCommand(w, { c: 'offerBuyPrivate', companyId: works, sellerId: me, shares: 100, pricePerShare: 1, via: h })).toEqual(refused('unfairPrice'));
  expect(applyCommand(w, { c: 'offerBuyPrivate', companyId: works, sellerId: me, shares: 1, pricePerShare: fairPrice(w, works), via: h })).toEqual(refused('insufficientCash'));
});

describe('a relative is asked to sell to the holding', () => {
  /** Of the relatives of as many worlds, how many sell for that part of the middle; each thinks the shares are worth something else, and wants something else on top. */
  function sold(part: number, { others = 0, via = true } = {}): number {
    let yes = 0;
    for (let seed = 0; seed < 30; seed++) {
      const { w, me, h, works, outsider } = scene(others > 0 ? { mine: 10_000 - others, others } : {});
      w.seed = seed;
      const sister = mkPerson(w, { familyId: w.persons[me]!.familyId }).id;
      transferShares(w, works, outsider, sister, 1_000);
      // They have a part of the holding too.
      transferShares(w, h, me, sister, 2_000);
      const [low, high] = evenBetween(w, w.companies[works]!), middle = (low + high) / 2;
      const price = part === 0 ? low : part === 1 ? high : Math.round(part * middle);
      expect(applyCommand(w, { c: 'offerBuyPrivate', companyId: works, sellerId: sister, shares: 500, pricePerShare: price, ...(via && { via: h }) })).toEqual(OK);
      if (via) settleReshape(w, passed(w, pendingMotions(w, h)[0]!));
      w.day += 10;
      stepPlayerDay(w);
      expect(w.player!.offers).toEqual({});
      if (w.companies[works]!.shares[via ? h : me] === 500) yes++;
      sound(w);
    }
    return yes;
  }

  it('sells at any price there may be between them, for the rule leaves no room for what others want on top', () => {
    for (const part of [0, 1]) for (const others of [0, 3_000]) expect(sold(part, { others }), `${part} ${others}`).toBe(30);
  });

  it('keeps to it when a new quarter changes what everybody can tell before they answer', () => {
    const { w, me, h, works, outsider } = scene();
    const sister = mkPerson(w, { familyId: w.persons[me]!.familyId }).id;
    transferShares(w, works, outsider, sister, 1_000);
    const [low] = evenBetween(w, w.companies[works]!);
    expect(applyCommand(w, { c: 'offerBuyPrivate', companyId: works, sellerId: sister, shares: 500, pricePerShare: low, via: h })).toEqual(OK);
    for (const point of w.companies[works]!.history) point.revenue *= 2;
    w.companies[works]!.revenueM *= 2;
    expect(evenBetween(w, w.companies[works]!)[0]).toBeGreaterThan(low);
    w.day += 10;
    stepPlayerDay(w);
    expect(w.companies[works]!.shares[h]).toBe(500);
  });

  it('does not sell for next to nothing because they have come into the family since', () => {
    const { w, me, h, works, outsider } = scene();
    const [low] = evenBetween(w, w.companies[works]!);
    expect(applyCommand(w, { c: 'offerBuyPrivate', companyId: works, sellerId: outsider, shares: 500, pricePerShare: Math.round(low / 10), via: h })).toEqual(OK);
    w.persons[outsider]!.familyId = w.persons[me]!.familyId;
    w.day += 10;
    stepPlayerDay(w);
    expect([w.companies[works]!.shares[h] ?? 0, w.player!.offers]).toEqual([0, {}]);
  });

  it('wants as much on top as anybody of the player themself, who may pay it', () => {
    expect(sold(1, { via: false })).toBeLessThan(10);
    expect(sold(1.9, { via: false })).toBeGreaterThan(20);
  });

  it('is told of as it is: nothing of what they think of the player, or of how this one deals, made the price', () => {
    const { w, me, h, works, outsider } = scene();
    const sister = mkPerson(w, { familyId: w.persons[me]!.familyId }).id;
    transferShares(w, works, outsider, sister, 1_000);
    applyCommand(w, { c: 'offerBuyPrivate', companyId: works, sellerId: sister, shares: 500, pricePerShare: fairPrice(w, works), via: h });
    w.day += 10;
    stepPlayerDay(w);
    const news = w.news.filter(({ kind }) => kind === 'playerTrade').at(-1)!;
    expect(news.companyId).toBe(works);
    expect(news).not.toHaveProperty('marks');
  });

  it('keeps what a founder keeps', () => {
    const { w, me, h, works, outsider } = scene();
    const sister = mkPerson(w, { familyId: w.persons[me]!.familyId }).id;
    transferShares(w, works, outsider, sister, 1_500);
    w.heldSince[`${sister}:${works}`] = w.companies[works]!.foundedDay;
    expect(isFounder(w, w.companies[works]!, sister)).toBe(true);
    applyCommand(w, { c: 'offerBuyPrivate', companyId: works, sellerId: sister, shares: 1_000, pricePerShare: fairPrice(w, works), via: h });
    w.day += 10;
    stepPlayerDay(w);
    expect(w.companies[works]!.shares[sister]).toBe(1_500);
  });

  it('the limits are those of the rule, to the cent', () => {
    for (let seed = 0; seed < 12; seed++) {
      const { w, me, h, works, outsider } = scene();
      w.seed = seed;
      const sister = mkPerson(w, { familyId: w.persons[me]!.familyId }).id;
      transferShares(w, works, outsider, sister, 1_000);
      const [low, high] = evenBetween(w, w.companies[works]!);
      const ask = (pricePerShare: number) => applyCommand(structuredClone(w), { c: 'offerBuyPrivate', companyId: works, sellerId: sister, shares: 10, pricePerShare, via: h });
      expect(actingView(w, me, works, h)!.position.sellers.find(({ holderId }) => holderId === sister)).toMatchObject({ isNear: true, even: { low, high } });
      expect([ask(low - 1), ask(low), ask(high), ask(high + 1)]).toEqual([refused('unfairPrice'), OK, OK, refused('unfairPrice')]);
    }
  });
});

it('with a relative the price is judged again on the day', () => {
  const { w, me, h, works, outsider } = scene({ mine: 6_000, others: 4_000 });
  const sister = mkPerson(w, { familyId: w.persons[me]!.familyId }).id;
  transferShares(w, works, outsider, sister, 100);
  expect(applyCommand(w, { c: 'offerBuyPrivate', companyId: works, sellerId: sister, shares: 10, pricePerShare: fairPrice(w, works), via: h })).toEqual(OK);
  const [m] = pendingMotions(w, h);
  for (const point of w.companies[works]!.history) point.revenue = Math.round(point.revenue / 2);
  settleReshape(w, passed(w, m!));
  expect([m!.status, w.player!.offers]).toEqual(['void', {}]);
  sound(w);
});

it('a loss made by selling to one’s own holding is no loss, or the same money would be saved twice', () => {
  const { w, me, h, works, outsider } = scene();
  transferShares(w, works, outsider, me, 1_000);
  const fair = fairPrice(w, works);
  w.player!.costBasis[works] = 3_000 * fair;
  expect(applyCommand(w, { c: 'offerBuyPrivate', companyId: works, sellerId: me, shares: 500, pricePerShare: fair, via: h })).toEqual(OK);
  expect([w.player!.lossCarry, w.player!.costBasis[works], w.player!.taxPaidTotal]).toEqual([0, 1_500 * fair, 0]);
  sound(w);
});

describe('its votes and its shares in rounds', () => {
  it('votes with what it has, and may subscribe up to its part', () => {
    const { w, me, h, works, outsider } = scene();
    transferShares(w, works, outsider, h, 3_000);
    const motion = openMotion(w, works, 'seekSale', outsider);
    expect(applyCommand(w, { c: 'castVote', motionId: motion.id, vote: 'no', via: h })).toEqual(OK);
    expect(Object.values(motion.votes)).toEqual(['no']);
    const round = openRound(w, works, 1_000_000_00, 100_00);
    expect(applyCommand(w, { c: 'subscribeRound', roundId: round.id, amount: 50_000_00, via: h })).toEqual(OK);
    expect([round.commitments[h], balance(w, h)]).toEqual([50_000_00, 9_950_000_00]);
    expect(applyCommand(w, { c: 'cancelSubscription', roundId: round.id })).toEqual(refused('notFound'));
    expect(applyCommand(w, { c: 'cancelSubscription', roundId: round.id, via: h })).toEqual(OK);
    expect(balance(w, h)).toBe(10_000_000_00);
    expect(booksOf(w, me)).toBe(w.player);
  });
});
