import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { addMonths } from '../../src/engine/calendar';
import { issueShares, stake, transferShares } from '../../src/engine/captable';
import { loadDataPack } from '../../src/engine/datapack';
import { HOLDING_FROM } from '../../src/engine/holdingIds';
import { checkInvariants } from '../../src/engine/invariants';
import { aiEstimateValue } from '../../src/engine/investors';
import { balance, transfer } from '../../src/engine/ledger';
import { endCompany, payDividend } from '../../src/engine/lifecycle';
import { executeIpo, resetDailyTrading, tradeListed } from '../../src/engine/listed';
import { executeAcquisition } from '../../src/engine/mna';
import { age, settleDeath } from '../../src/engine/people';
import {
  addPlayer, applyCommand, realise, stepPlayerDay, stepPlayerMonth,
} from '../../src/engine/player';
import { commit, openRound } from '../../src/engine/rounds';
import { advanceDay, advanceDays } from '../../src/engine/tick';
import { traitsOf } from '../../src/engine/traits';
import { ESCROW, PUBLIC, WORLD } from '../../src/engine/types';
import type {
  Command, Company, Id, MotionKind, PlayerSetup, World,
} from '../../src/engine/types';
import { createWorld } from '../../src/engine/worldgen';
import {
  closeNow, ignoreReputation, mkCompany, mkFund, mkInvestor, mkPerson, mkWorld, NO_LIFE, PLAYER, withPlayer, withoutGroups, withoutTraits,
} from './helpers';
import { withoutLastPosts } from './playOn';

const pack = loadDataPack(rawFittizioIt);
const TOTAL = 1_000_000;
const OK = { ok: true };
const refused = (error: string) => ({ ok: false, error });

/** A world where nothing happens unless a test does it: no salary, no living costs. */
function setup(cash = 5_000_000_00) {
  const w = withPlayer('large');
  ignoreReputation(w);
  w.pack.params.lifestyles = [0, 0, 0];
  const player = w.playerId!;
  setCash(w, player, cash);
  const seller = mkPerson(w).id;
  return { w, player, seller, state: w.player! };
}

function setCash(w: World, id: Id, cash: number): void {
  transfer(w, id, WORLD, Math.max(0, balance(w, id) - cash), 'seed');
  transfer(w, WORLD, id, Math.max(0, cash - balance(w, id)), 'seed');
}

/** A private company of the seller, worth about 100 euros a share, founded long ago. */
function company(w: World, seller: Id, over: Partial<Company> = {}): Company {
  const c = mkCompany(w, { ceoId: seller, foundedDay: w.day - 3000, ...over });
  issueShares(w, c.id, seller, TOTAL);
  transfer(w, WORLD, c.id, 100_00 * TOTAL, 'seed');
  return c;
}

/** Hands the player shares as if bought at that total cost. */
function give(w: World, c: Company, seller: Id, shares: number, cost: number): void {
  transferShares(w, c.id, seller, w.playerId!, shares);
  w.player!.costBasis[c.id] = (w.player!.costBasis[c.id] ?? 0) + cost;
}

function runMonths(w: World, n: number): void {
  for (let i = 0; i < n; i++) {
    w.day = addMonths(w.day, 1);
    resetDailyTrading(w);
    stepPlayerMonth(w);
  }
}

function runDays(w: World, n: number): void {
  for (let i = 0; i < n; i++) {
    w.day += 1;
    stepPlayerDay(w);
  }
}

const reservation = (w: World, seller: Id, c: Company) =>
  aiEstimateValue(w, seller, c.id) / c.sharesOutstanding;
const newsOf = (w: World, kind: string) => w.news.filter((n) => n.kind === kind);

describe('a world without a player', () => {
  // Taken on 25 December 2026 with the calibration of the whole of delivery 2B (docs/calibrazione-strato-2b.md): new people have
  // five abilities, boards are paid, setbacks and whoever may overtake a company are answered in every world, player or not.
  it.each([
    [1, 400, 'ecbd0969a35d3b1619f94449da2386533535b04e670a96b62e303c67df9cf2dd'],
    [7, 1200, 'b14a33249766045967d88f8f00202810f6e9e8fd374529295449217662ffd31e'],
  ])('lives the same life until its rules change on purpose (seed %i)', (seed, days, hash) => {
    // The hashes are taken again only when the rules or numbers of the world are meant to
    // change: last at the end of delivery 2A, when every company got a team and a board and
    // the economy was calibrated again with them; then for all that came with version 7, for the
    // reasons given in sameWorld.test.ts. What the player adds is left out.
    // The news of who doubles its revenue came later, and takes nothing from the world: without it, all is as it was.
    const before = withoutGroups(withoutTraits(pack));
    before.params.model.growthNews.minRevenueY = Number.MAX_SAFE_INTEGER;
    const { player, settings, attention, ...w } = createWorld(before, { seed, scale: 0.1 });
    expect(player).toBeNull();
    expect(settings).toEqual({ autoPauseOnDecision: true, pauseThreshold: 0.01 });
    expect(attention).toEqual({ motionIds: [], bidIds: [] });
    expect(w.setbacks).toEqual({});
    advanceDays(w as World, days);
    // The number of the shape of a save, which says nothing of how the world goes.
    w.version = 1;
    const model: Partial<World['pack']['params']['model']> = w.pack.params.model;
    delete model.listingViewersPerWeek;
    delete model.listingBuyerDiscount;
    // Nor is what a player starts with, which has changed since, or what is done about their debts.
    w.pack.params.starts.medium.salary = 0;
    delete (w.pack.params as Partial<World['pack']['params']>).forcedSaleBufferMonths;
    delete model.bids;
    delete model.growthNews;
    // Nor what acts only after thirty years.
    delete model.long;
    delete (w.pack.params.knowledge as Partial<World['pack']['params']['knowledge']>).trend;
    // Nor what came for the working life of the player.
    delete (w.pack as Partial<World['pack']>).setbacks;
    delete (w.pack.params as Partial<World['pack']['params']>).jobs;
    delete (w.pack.params as Partial<World['pack']['params']>).setbacks;
    delete (w.pack.params.fame.events as Partial<World['pack']['params']['fame']['events']>).leftEarly;
    // Nor are the stories of the companies, kept since for their pages: like the log, nothing in the world reads them.
    expect(Object.keys(w.stories).length).toBeGreaterThan(0);
    delete (w as Partial<World>).stories;
    // The numbers of who founds came later still, and nothing in the world reads them unless the player founds.
    delete (w.pack.params as Partial<World['pack']['params']>).founder;
    // Nor does the world read yet what came with characters, and nobody in it has anything in mind of anybody.
    expect(w.bonds).toEqual({});
    delete (w as Partial<World>).bonds;
    // Nor is there a family where nobody plays.
    expect(w.dynasty).toBeNull();
    delete (w as Partial<World>).dynasty;
    // Nor anything owned through others.
    expect([w.holdingIds, w.nextHoldingId, w.holdingCash]).toEqual([[], HOLDING_FROM, {}]);
    delete (w as Partial<World>).holdingIds;
    delete (w as Partial<World>).nextHoldingId;
    delete (w as Partial<World>).holdingCash;
    // Nor does anybody leave anything by rules of its own.
    for (const part of ['wills', 'gifts', 'taxDue', 'pacts', 'passing'] as const) {
      expect(w[part] === null || Object.keys(w[part]).length === 0).toBe(true);
      delete (w as Partial<World>)[part];
    }
    // Nor are there great families before somebody plays, or the world makes some of its own.
    expect([w.houses, w.houseTies]).toEqual([{}, []]);
    for (const part of ['houses', 'houseTies', 'houseNews', 'nextHouseKinId'] as const) delete (w as Partial<World>)[part];
    delete (w.pack as Partial<World['pack']>).traits;
    delete (w.pack as Partial<World['pack']>).lifeEvents;
    for (const part of ['traits', 'creation', 'study', 'bonds', 'lifeEvents', 'dynasty', 'marriage', 'children', 'upbringing', 'placing', 'health', 'holding', 'estate', 'houses', 'search', 'publicLife', 'bargain'] as const) delete (w.pack.params as Partial<World['pack']['params']>)[part];
    expect(createHash('sha256').update(JSON.stringify(w, withoutLastPosts)).digest('hex')).toBe(hash);
  }, 30_000);
});

describe('addPlayer', () => {
  it('creates someone of a new family with the money of the chosen start', () => {
    const w = createWorld(pack, { seed: 1, scale: 0.02 });
    const [rng, people] = [{ ...w.rng }, Object.keys(w.persons).length];
    const id = addPlayer(w, { ...PLAYER, start: 'modest' });
    const p = w.persons[id]!;
    expect(p).toMatchObject({ firstName: 'Anna', lastName: 'Bruni', sex: 'f', isPlayer: true });
    expect(age(w, p)).toBe(35);
    // With their parents, who come from nowhere else (see family.test.ts).
    expect(w.families[p.familyId]).toMatchObject({ name: 'Bruni', memberIds: [id, ...p.kin!.parents] });
    expect(Object.keys(w.persons)).toHaveLength(people + 3);
    expect(w.playerId).toBe(id);
    expect(balance(w, id)).toBe(50_000_00);
    expect(w.player).toEqual({
      lifestyle: 0, salaryM: 2_500_00, costBasis: {}, costDay: {}, lossCarry: 0, taxPaidTotal: 0,
      negativeMonths: 0, gameOver: false, listings: {}, offers: {}, bids: {}, insiderSince: {}, met: Object.fromEntries(p.kin!.parents.map((parent) => [parent, w.day])), everHeld: {}, received: {},
      netWorthHistory: [], longWorth: [], careerHistory: [],
      jobOffers: {}, applications: {}, ...NO_LIFE, delegated: {}, knownTraits: Object.fromEntries(p.kin!.parents.map((parent) => [parent, traitsOf(w, parent).length])),
    });
    // The story of the world does not depend on who is playing.
    expect(w.rng).toEqual(rng);
    expect(checkInvariants(w)).toEqual([]);
    expect(() => addPlayer(w, PLAYER)).toThrow();
  });

  it.each<Partial<PlayerSetup>>([
    { firstName: ' ' }, { lastName: '' }, { age: 17 }, { age: 71 }, { age: 30.5 },
    { sex: 'x' as never }, { start: 'huge' as never }, { start: 'toString' as never },
  ])('refuses %o and leaves the world alone', (wrong) => {
    const w = mkWorld(1);
    const before = JSON.stringify(w);
    expect(() => addPlayer(w, { ...PLAYER, ...wrong })).toThrow(RangeError);
    expect(JSON.stringify(w)).toBe(before);
  });

  it('is never chosen as heir', () => {
    const w = withPlayer('medium');
    const dead = mkPerson(w, { familyId: w.persons[w.playerId!]!.familyId });
    transfer(w, WORLD, dead.id, 100, 'seed');
    dead.deathDay = w.day;
    settleDeath(w, dead.id);
    expect(balance(w, w.playerId!)).toBe(500_000_00);
    expect(checkInvariants(w)).toEqual([]);
  });
});

describe('taxes', () => {
  it('are due on a gain, after a round joined with pre-emption', () => {
    const { w, player, seller, state } = setup();
    const c = company(w, seller);
    give(w, c, seller, TOTAL / 10, 100_000_00);
    const newcomer = mkPerson(w).id;
    transfer(w, WORLD, newcomer, 5_000_000_00, 'seed');

    const round = openRound(w, c.id, 1_000_000_00);
    round.pricePerShare = 10_00;
    // More than all that is offered: only pre-emption gets the player the whole amount.
    commit(w, round.id, newcomer, 1_000_000_00);
    expect(applyCommand(w, { c: 'subscribeRound', roundId: round.id, amount: 100_000_00 })).toEqual(OK);
    expect(checkInvariants(w)).toEqual([]);
    closeNow(w, round);
    expect(stake(w, c.id, player)).toBeCloseTo(0.1, 6);
    expect(state.costBasis[c.id]).toBe(200_000_00);

    const buyer = mkFund(w, { kind: 'pe' }).id;
    transfer(w, WORLD, buyer, 900_000_000_00, 'seed');
    const cash = balance(w, player);
    // 110,000 shares for € 660,000 less the cost: 26% of € 460,000.
    expect(executeAcquisition(w, c.id, buyer, 6_00)).toBe(true);
    expect(state.taxPaidTotal).toBe(119_600_00);
    expect(balance(w, player)).toBe(cash + 660_000_00 - 119_600_00);
    expect(state.costBasis).toEqual({});
    expect(checkInvariants(w)).toEqual([]);
  });

  it('are the same when a company takes over, and paid only once', () => {
    const { w, player, seller, state } = setup(0);
    const c = company(w, seller);
    give(w, c, seller, 1_000, 10_000_00);
    const buyer = company(w, mkPerson(w).id);
    transfer(w, WORLD, buyer.id, 900_000_000_00, 'seed');
    expect(executeAcquisition(w, c.id, buyer.id, 30_00)).toBe(true);
    expect(w.tombstones[c.id]!.fate).toBe('acquired');
    expect(state.taxPaidTotal).toBe(5_200_00);
    expect(state.lossCarry).toBe(0);
    expect(balance(w, player)).toBe(24_800_00);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('take earlier losses into account', () => {
    const { w, player, seller, state } = setup();
    const a = company(w, seller);
    setCash(w, a.id, -100);
    give(w, a, seller, 1_000, 50_000_00);
    endCompany(w, a.id, 'bankrupt');
    expect(state.lossCarry).toBe(50_000_00);
    expect(state.costBasis).toEqual({});

    const b = company(w, seller, { listed: true, price: 90_00 });
    give(w, b, seller, 1_000, 10_000_00);
    setCash(w, player, 0);
    expect(applyCommand(w, { c: 'tradeListed', companyId: b.id, side: 'sell', shares: 1_000 })).toEqual(OK);
    // Only € 30,000 of the gain of € 80,000 is left to tax.
    expect(state.taxPaidTotal).toBe(7_800_00);
    expect(state.lossCarry).toBe(0);
    expect(balance(w, player)).toBe(82_200_00);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('are due on a liquidation payout', () => {
    const { w, player, seller, state } = setup(0);
    const c = company(w, seller);
    give(w, c, seller, 1_000, 40_000_00);
    endCompany(w, c.id, 'liquidated'); // € 100 a share
    expect(state.taxPaidTotal).toBe(15_600_00);
    expect(balance(w, player)).toBe(84_400_00);
  });

  it('are due on all of a dividend, whatever the losses', () => {
    const { w, player, seller, state } = setup(0);
    const c = company(w, seller);
    give(w, c, seller, 1_000, 40_000_00);
    state.lossCarry = 1_000_000_00;
    payDividend(w, c.id, TOTAL * 5_00);
    expect(state.taxPaidTotal).toBe(1_300_00);
    expect(balance(w, player)).toBe(3_700_00);
    expect(state).toMatchObject({ lossCarry: 1_000_000_00, costBasis: { [c.id]: 40_000_00 } });
  });

  it('follow an exact proportional cost, whose remainder stays with the shares left', () => {
    const { w, seller, state } = setup();
    const c = company(w, seller);
    give(w, c, seller, 3, 100);
    realise(w, c.id, 1, 33);
    expect(state).toMatchObject({ costBasis: { [c.id]: 67 }, lossCarry: 0, taxPaidTotal: 0 });
    // Beyond 2^53 when multiplied.
    state.costBasis[c.id] = 9_007_199_254_740_991;
    transferShares(w, c.id, seller, w.playerId!, 899_997);
    realise(w, c.id, 300_000, 0);
    expect(state.costBasis[c.id]).toBe(6_004_799_503_160_661);
    expect(state.lossCarry).toBe(3_002_399_751_580_330);
  });

  it('are nothing for the investors of the game', () => {
    const { w, seller, state } = setup();
    const c = company(w, seller);
    payDividend(w, c.id, TOTAL);
    endCompany(w, c.id, 'liquidated');
    expect(state.taxPaidTotal).toBe(0);
  });
});

describe('commands', () => {
  const ROUND_ID = -1; // replaced by the round of the test
  function scene() {
    const s = setup(1_000_000_00);
    // The seller owns both and leads the listed one: nobody of the world leads two companies.
    const c = company(s.w, s.seller, { ceoId: mkPerson(s.w).id });
    const listed = company(s.w, s.seller, { listed: true, price: 10_00 });
    transferShares(s.w, listed.id, s.seller, PUBLIC, TOTAL / 2);
    const round = openRound(s.w, c.id, 5_000_000_00);
    round.pricePerShare = 100_00;
    return { ...s, c, listed, round };
  }

  const WRONG = [0, -1, 1.5, NaN, Infinity, 2 ** 53, '5' as never, null as never];

  it.each(WRONG)('refuse the number %s and change nothing', (n) => {
    const { w, seller, c, listed, round, player } = scene();
    transferShares(w, c.id, seller, player, 100);
    const before = JSON.stringify(w);
    const commands: Command[] = [
      { c: 'subscribeRound', roundId: round.id, amount: n },
      { c: 'tradeListed', companyId: listed.id, side: 'buy', shares: n },
      { c: 'tradeListed', companyId: listed.id, side: 'sell', shares: n },
      { c: 'offerBuyPrivate', companyId: c.id, sellerId: seller, shares: n, pricePerShare: 1 },
      { c: 'offerBuyPrivate', companyId: c.id, sellerId: seller, shares: 1, pricePerShare: n },
      { c: 'listForSale', companyId: c.id, shares: n, pricePerShare: 1 },
      { c: 'listForSale', companyId: c.id, shares: 1, pricePerShare: n },
    ];
    for (const cmd of commands) expect(applyCommand(w, cmd), cmd.c).toEqual(refused('invalidAmount'));
    expect(JSON.stringify(w)).toBe(before);
  });

  it('are refused when they ask to trade in a way that does not exist', () => {
    const { w, player, listed } = scene();
    transferShares(w, listed.id, listed.ceoId, player, 100);
    const before = JSON.stringify(w);
    for (const side of ['gift', '', undefined, null, 'constructor']) {
      expect(applyCommand(w, { c: 'tradeListed', companyId: listed.id, side: side as never, shares: 1 }))
        .toEqual(refused('notAllowed'));
    }
    expect(JSON.stringify(w)).toBe(before);
  });

  it('are refused, each with its reason, and change nothing', () => {
    const { w, player, seller, c, listed } = scene();
    transferShares(w, c.id, seller, player, 100);
    const firm = company(w, seller);
    transferShares(w, c.id, seller, firm.id, 100);
    const ended = company(w, seller);
    endCompany(w, ended.id, 'liquidated');
    const closed = openRound(w, firm.id, 1_000_000_00);
    closeNow(w, closed);
    const round = openRound(w, c.id, 5_000_000_00); // the one of the scene is over too
    const cash = balance(w, player);
    const offer = { c: 'offerBuyPrivate', companyId: c.id, sellerId: seller, shares: 1, pricePerShare: 1 } as const;
    const sale = { c: 'listForSale', companyId: c.id, shares: 1, pricePerShare: 1 } as const;
    const trade = { c: 'tradeListed', companyId: listed.id, side: 'buy', shares: 1 } as const;
    const subscribe = { c: 'subscribeRound', roundId: ROUND_ID, amount: 1 } as const;
    const cases: [Command, string][] = [
      [{ ...subscribe, roundId: 999_999 }, 'notFound'],
      [{ ...subscribe, roundId: closed.id, amount: 50_000_00 }, 'roundClosed'],
      [{ ...subscribe, roundId: round.id, amount: round.minTicket - 1 }, 'belowMinTicket'],
      [{ ...subscribe, roundId: round.id, amount: cash + 1 }, 'insufficientCash'],
      [{ c: 'cancelSubscription', roundId: 999_999 }, 'notFound'],
      [{ c: 'cancelSubscription', roundId: round.id }, 'notFound'],
      [{ c: 'cancelSubscription', roundId: closed.id }, 'roundClosed'],
      [{ ...trade, companyId: 999_999 }, 'notFound'],
      [{ ...trade, companyId: ended.id }, 'notFound'],
      [{ ...trade, companyId: c.id }, 'notListed'],
      [{ ...trade, shares: TOTAL / 100 + 1 }, 'volumeCap'],
      [{ ...trade, side: 'sell' }, 'insufficientShares'],
      [{ ...offer, companyId: 999_999 }, 'notFound'],
      [{ ...offer, companyId: listed.id }, 'notAllowed'],
      [{ ...offer, sellerId: player }, 'notAllowed'],
      [{ ...offer, sellerId: firm.id }, 'notAllowed'],
      [{ ...offer, sellerId: PUBLIC }, 'notAllowed'],
      [{ ...offer, shares: TOTAL }, 'insufficientShares'],
      [{ ...offer, sellerId: mkPerson(w).id }, 'insufficientShares'],
      [{ ...offer, pricePerShare: cash + 1 }, 'insufficientCash'],
      [{ ...offer, shares: 1_000, pricePerShare: 2 ** 52 }, 'insufficientCash'],
      [{ c: 'cancelOffer', offerId: 999_999 }, 'notFound'],
      [{ ...sale, companyId: 999_999 }, 'notFound'],
      [{ ...sale, companyId: listed.id }, 'notAllowed'],
      [{ ...sale, shares: 101 }, 'insufficientShares'],
      [{ ...sale, shares: 100, pricePerShare: 2 ** 52 }, 'invalidAmount'],
      [{ c: 'cancelListing', listingId: 999_999 }, 'notFound'],
      [{ c: 'setLifestyle', level: 3 as never }, 'invalidAmount'],
      [{ c: 'castVote', motionId: 1, vote: 'yes' }, 'notFound'],
      [{ c: 'proposeMotion', companyId: c.id, kind: 'seekSale' satisfies MotionKind }, 'notAllowed'],
      [{ c: 'setAutoPause', on: 'yes' as never }, 'notAllowed'],
      [{ c: 'nonsense' } as never, 'notAllowed'],
    ];
    const before = JSON.stringify(w);
    for (const [cmd, error] of cases) {
      expect(applyCommand(w, cmd), JSON.stringify(cmd)).toEqual(refused(error));
    }
    expect(JSON.stringify(w)).toBe(before);
  });

  it('are not for a world without a player', () => {
    expect(applyCommand(mkWorld(1), { c: 'setLifestyle', level: 0 })).toEqual(refused('notAllowed'));
  });

  it('ask for no more of a round than it offers, like every investor', () => {
    const { w, c } = scene();
    setCash(w, w.playerId!, 90_000_000_00);
    const roundId = c.lastRoundId!;
    const target = w.rounds[roundId]!.targetAmount;
    expect(applyCommand(w, { c: 'subscribeRound', roundId, amount: target + 1 })).toEqual(refused('invalidAmount'));
    expect(applyCommand(w, { c: 'subscribeRound', roundId, amount: target })).toEqual(OK);
  });

  it('change and cancel a subscription', () => {
    const { w, player, round } = scene();
    const subscribe = (amount: number) =>
      applyCommand(w, { c: 'subscribeRound', roundId: round.id, amount });
    expect(subscribe(400_000_00)).toEqual(OK);
    expect(subscribe(900_000_00)).toEqual(OK);
    expect(balance(w, player)).toBe(100_000_00);
    expect(checkInvariants(w)).toEqual([]);
    expect(applyCommand(w, { c: 'cancelSubscription', roundId: round.id })).toEqual(OK);
    expect(balance(w, player)).toBe(1_000_000_00);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('trade listed shares, up to the daily cap', () => {
    const { w, player, listed, state } = scene();
    const trade = (side: 'buy' | 'sell', shares: number) =>
      applyCommand(w, { c: 'tradeListed', companyId: listed.id, side, shares });
    expect(trade('buy', 6_000)).toEqual(OK);
    expect(state.costBasis[listed.id]).toBe(60_000_00);
    expect(trade('sell', 4_001)).toEqual(refused('volumeCap'));
    listed.price = 5_00;
    expect(trade('sell', 4_000)).toEqual(OK);
    expect(state).toMatchObject({ costBasis: { [listed.id]: 20_000_00 }, lossCarry: 20_000_00 });
    expect(balance(w, player)).toBe(960_000_00);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('set the standard of living', () => {
    const { w, state } = scene();
    expect(applyCommand(w, { c: 'setLifestyle', level: 0 })).toEqual(OK);
    expect(state.lifestyle).toBe(0);
  });
});

describe('an offer for a private stake', () => {
  const bid = (w: World, c: Company, sellerId: Id, shares: number, pricePerShare: number) =>
    applyCommand(w, { c: 'offerBuyPrivate', companyId: c.id, sellerId, shares, pricePerShare });

  it('is accepted within 10 days when the price is right', () => {
    const { w, player, seller, state } = setup();
    const c = company(w, seller);
    const price = Math.ceil(reservation(w, seller, c) * 1.3);
    expect(bid(w, c, seller, 100, price)).toEqual(OK);
    const [offer] = Object.values(state.offers);
    expect(offer!.decidesDay - offer!.openedDay).toBeGreaterThanOrEqual(3);
    expect(offer!.decidesDay - offer!.openedDay).toBeLessThanOrEqual(10);
    expect(balance(w, ESCROW)).toBe(100 * price);
    expect(checkInvariants(w)).toEqual([]);
    expect(bid(w, c, seller, 1, price)).toEqual(refused('alreadyOpen'));

    runDays(w, offer!.decidesDay - w.day - 1);
    expect(c.shares[player]).toBeUndefined();
    runDays(w, 1);
    expect(c.shares[player]).toBe(100);
    expect(balance(w, seller)).toBe(100 * price);
    expect(state).toMatchObject({ offers: {}, costBasis: { [c.id]: 100 * price } });
    expect(newsOf(w, 'playerTrade')).toMatchObject([
      { concernsPlayer: true, data: { side: 'buy', shares: 100, pricePerShare: price } },
    ]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('is refused and refunded below what the seller wants', () => {
    const { w, player, seller, state } = setup();
    const c = company(w, seller);
    const cash = balance(w, player);
    expect(bid(w, c, seller, 100, Math.floor(reservation(w, seller, c) * 1.09))).toEqual(OK);
    runDays(w, 10);
    expect(balance(w, player)).toBe(cash);
    expect(state).toMatchObject({ offers: {}, costBasis: {} });
    expect(newsOf(w, 'pendingCancelled')).toMatchObject([{ concernsPlayer: true }]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('meets a premium of 10 to 30%, different from seller to seller', () => {
    const { w, player, seller } = setup(900_000_000_00);
    const c = company(w, seller);
    const accepted = [1.09, 1.15, 1.2, 1.25, 1.31].map((factor) => {
      const sellers = Array.from({ length: 40 }, () => mkPerson(w).id);
      for (const s of sellers) transferShares(w, c.id, seller, s, 10);
      const held = c.shares[player] ?? 0;
      for (const s of sellers) bid(w, c, s, 10, Math.ceil(reservation(w, s, c) * factor));
      runDays(w, 10);
      return ((c.shares[player] ?? 0) - held) / 10;
    });
    expect(accepted[0]).toBe(0);
    expect(accepted[4]).toBe(40);
    for (const n of accepted.slice(1, 4)) expect(n > 0 && n < 40).toBe(true);
    expect(accepted).toEqual([...accepted].sort((a, b) => a - b));
  });

  it('has to be dearer for a company with a good name', () => {
    const { w, player, seller } = setup();
    // Without the cash that makes most of the value of the others.
    const c = company(w, seller);
    transfer(w, c.id, WORLD, balance(w, c.id) - 1, 'costs');
    const neutral = reservation(w, seller, c);
    c.nameFactor = 2;
    expect(reservation(w, seller, c) / neutral).toBeCloseTo(2, 1);
    bid(w, c, seller, 1_000, Math.ceil(neutral * 1.31));
    runDays(w, 10);
    expect(c.shares[player]).toBeUndefined();
    bid(w, c, seller, 1_000, Math.ceil(neutral * 2 * 1.35));
    runDays(w, 10);
    expect(c.shares[player]).toBe(1_000);
  });

  it('never gets a founder below 10% of the company', () => {
    const { w, player, seller } = setup(900_000_000_00);
    const c = company(w, seller, { foundedDay: w.day });
    const price = Math.ceil(reservation(w, seller, c) * 2);
    bid(w, c, seller, 0.9 * TOTAL + 1, price);
    runDays(w, 10);
    expect(c.shares[player]).toBeUndefined();
    bid(w, c, seller, 0.9 * TOTAL, price);
    runDays(w, 10);
    expect(c.shares[player]).toBe(0.9 * TOTAL);
    bid(w, c, seller, 1, price);
    runDays(w, 10);
    expect(c.shares[seller]).toBe(0.1 * TOTAL);
  });

  it('lapses if the seller no longer has the shares', () => {
    const { w, player, seller } = setup();
    const c = company(w, seller);
    const cash = balance(w, player);
    bid(w, c, seller, 100, 1_000_00);
    transferShares(w, c.id, seller, mkPerson(w).id, TOTAL - 99);
    runDays(w, 10);
    expect(balance(w, player)).toBe(cash);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('can be withdrawn', () => {
    const { w, player, seller, state } = setup();
    const c = company(w, seller);
    const cash = balance(w, player);
    bid(w, c, seller, 100, 5_00);
    const offerId = Number(Object.keys(state.offers)[0]);
    expect(applyCommand(w, { c: 'cancelOffer', offerId })).toEqual(OK);
    expect(balance(w, player)).toBe(cash);
    expect(state.offers).toEqual({});
    expect(checkInvariants(w)).toEqual([]);
  });

  it('lets a fund give its backers their part, as after any sale', () => {
    const { w } = setup();
    const fund = mkFund(w).id;
    const c = company(w, mkPerson(w).id);
    transferShares(w, c.id, c.ceoId, fund, 100);
    bid(w, c, fund, 100, 1_000_00);
    runDays(w, 10);
    expect(balance(w, fund)).toBe(20_000_00);
  });
});

describe('a listing', () => {
  function forSale(factor: number) {
    const s = setup(0);
    const c = company(s.w, s.seller);
    give(s.w, c, s.seller, 1_000, 1_000_00);
    const buyers = [1, 2, 3].map(() => {
      const { id } = mkPerson(s.w);
      mkInvestor(s.w, id);
      transfer(s.w, WORLD, id, 1_000_000_00, 'seed');
      return id;
    });
    const estimate = Math.min(...buyers.map((id) => reservation(s.w, id, c)));
    const price = Math.floor(estimate * factor);
    const list = (shares: number) =>
      applyCommand(s.w, { c: 'listForSale', companyId: c.id, shares, pricePerShare: price });
    return { ...s, c, buyers, price, list };
  }

  it('that is attractive goes whole to the first willing buyer, within a week', () => {
    const { w, player, c, buyers, price, list, state } = forSale(0.79);
    w.pack.params.model.listingViewersPerWeek = 3; // all of them
    expect(list(400)).toEqual(OK);
    setCash(w, buyers[0]!, 400 * price - 1);
    mkInvestor(w, buyers[1]!, { stages: ['mature'] });
    expect(checkInvariants(w)).toEqual([]);
    runDays(w, 7);
    expect(newsOf(w, 'playerTrade')[0]!.day % 7).toBe(0);
    expect(c.shares[buyers[2]!]).toBe(400);
    expect(c.shares[player]).toBe(600);
    const tax = Math.round((400 * price - 400_00) * 0.26);
    expect(balance(w, player)).toBe(400 * price - tax);
    expect(state).toMatchObject({ listings: {}, costBasis: { [c.id]: 600_00 }, taxPaidTotal: tax });
    expect(checkInvariants(w)).toEqual([]);
  });

  /** Weeks until the lot is sold, or null if a year is not enough. */
  function weeksToSell(w: World, list: () => unknown): number | null {
    list();
    for (let week = 1; week <= 52; week++) {
      runDays(w, 7);
      if (Object.keys(w.player!.listings).length === 0) return week;
    }
    return null;
  }

  it('that is attractive sells within 8 weeks even if few people look at it', () => {
    const { w, list, buyers, c } = forSale(0.7);
    // Three buyers among many who cannot see the point: too dear for their pockets.
    for (let i = 0; i < 9; i++) {
      const { id } = mkPerson(w);
      mkInvestor(w, id, { ticketMin: 1, ticketMax: 1 });
      transfer(w, WORLD, id, 1, 'seed');
    }
    const weeks = weeksToSell(w, () => list(400));
    expect(weeks).toBeLessThanOrEqual(8);
    expect(buyers.some((id) => c.shares[id] === 400)).toBe(true);
  });

  it('fetches a fifth less than the buyer thinks the shares are worth', () => {
    const sells = (factor: number) => {
      const { w, buyers, list, c, price } = forSale(factor);
      for (const id of buyers.slice(1)) delete w.investorProfiles[id];
      const best = 0.8 * reservation(w, buyers[0]!, c);
      list(10);
      runDays(w, 7);
      return { sold: c.shares[buyers[0]!] === 10, fair: price <= best };
    };
    for (const factor of [0.7, 0.79, 0.85, 1, 1.2]) {
      const { sold, fair } = sells(factor);
      expect(sold, String(factor)).toBe(fair);
    }
    expect(sells(0.7).sold).toBe(true);
    expect(sells(1.6).sold).toBe(false);
  });

  it('never takes more than their largest ticket from an investor, even in small lots', () => {
    const { w, buyers, list, c, price } = forSale(0.7);
    for (const id of buyers.slice(1)) delete w.investorProfiles[id];
    w.investorProfiles[buyers[0]!]!.ticketMax = 100 * price;
    list(101);
    for (let i = 0; i < 4; i++) list(40);
    runDays(w, 7);
    expect(c.shares[buyers[0]!]).toBe(80);
    expect(checkInvariants(w)).toEqual([]);
  });

  const cancelAll = (w: World) => {
    for (const listingId of Object.keys(w.player!.listings).map(Number)) {
      applyCommand(w, { c: 'cancelListing', listingId });
    }
  };

  it('finds the same people when it is cancelled and made again, or split', () => {
    const buyersOf = (relist: boolean) => {
      const { w, c, list } = forSale(0.7);
      w.pack.params.model.listingViewersPerWeek = 1;
      for (let i = 0; i < 20; i++) {
        const { id } = mkPerson(w);
        mkInvestor(w, id);
        transfer(w, WORLD, id, 1_000_000_00, 'seed');
      }
      const bought: string[] = [];
      for (let week = 0; week < 10; week++) {
        list(10);
        if (relist) {
          for (let i = 0; i < 3; i++) {
            cancelAll(w);
            list(5);
            list(5);
          }
        }
        const before = { ...c.shares };
        runDays(w, 7);
        cancelAll(w);
        const ids = Object.keys(c.shares).map(Number);
        bought.push(ids.filter((id) => c.shares[id]! > (before[id] ?? 0)).join());
      }
      return bought;
    };
    const once = buyersOf(false);
    expect(buyersOf(true)).toEqual(once);
    expect(new Set(once).size).toBeGreaterThan(3); // other people every week
  });

  it('with an absurd price never sells', () => {
    const { w, c, player, list, state } = forSale(5);
    list(1_000);
    runDays(w, 365);
    expect(c.shares[player]).toBe(1_000);
    expect(Object.keys(state.listings)).toHaveLength(1);
    const listingId = Number(Object.keys(state.listings)[0]);
    expect(applyCommand(w, { c: 'cancelListing', listingId })).toEqual(OK);
    expect(state.listings).toEqual({});
  });

  it('together with the others never offers more than the shares held', () => {
    const { list, state } = forSale(5);
    expect(list(600)).toEqual(OK);
    expect(list(401)).toEqual(refused('insufficientShares'));
    expect(list(400)).toEqual(OK);
    expect(Object.keys(state.listings)).toHaveLength(2);
  });
});

describe('what is pending on a company', () => {
  /** A subscription, an offer and, if the player is a shareholder, a listing. */
  function pending(holder: boolean) {
    const s = setup();
    const { w, seller, player } = s;
    const c = company(w, seller);
    if (holder) {
      give(w, c, seller, 1_000, 1_000_00);
      applyCommand(w, { c: 'listForSale', companyId: c.id, shares: 1_000, pricePerShare: 900_00 });
    }
    const cash = balance(w, player);
    const round = openRound(w, c.id, 1_000_000_00);
    applyCommand(w, { c: 'offerBuyPrivate', companyId: c.id, sellerId: seller, shares: 100, pricePerShare: 5_00 });
    applyCommand(w, { c: 'subscribeRound', roundId: round.id, amount: 20_000_00 });
    expect(balance(w, player)).toBe(cash - 500_00 - 20_000_00);
    return { ...s, c, cash, round };
  }

  const pe = (w: World) => {
    const { id } = mkFund(w, { kind: 'pe' });
    transfer(w, WORLD, id, 9_000_000_000_00, 'seed');
    return id;
  };
  const ends: [string, (w: World, c: Company) => void][] = [
    ['fails', (w, c) => {
      setCash(w, c.id, -1);
      endCompany(w, c.id, 'bankrupt');
    }],
    ['is bought by a fund', (w, c) => void executeAcquisition(w, c.id, pe(w), 1)],
    ['is absorbed', (w, c) => {
      const buyer = company(w, mkPerson(w).id);
      transfer(w, WORLD, buyer.id, 900_000_000_00, 'seed');
      executeAcquisition(w, c.id, buyer.id, 1);
    }],
    ['is listed', (w, c) => executeIpo(w, c.id)],
  ];

  it.each(ends)('is given back when it %s, even to who holds no shares', (_name, end) => {
    const { w, c, cash, player, state, round } = pending(false);
    end(w, c);
    expect(balance(w, player)).toBe(cash);
    expect(balance(w, ESCROW)).toBe(0);
    expect(round.status).toBe('void');
    expect(state.offers).toEqual({});
    const news = newsOf(w, 'pendingCancelled');
    expect(news).toHaveLength(2);
    expect(news.every((n) => n.concernsPlayer && n.companyId === c.id)).toBe(true);
    expect(checkInvariants(w)).toEqual([]);
  });

  it.each(ends)('includes listings when it %s', (_name, end) => {
    const { w, c, state } = pending(true);
    end(w, c);
    expect(state).toMatchObject({ listings: {}, offers: {} });
    expect(newsOf(w, 'pendingCancelled')).toHaveLength(3);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('on another company stays', () => {
    const { w, state } = pending(true);
    const other = company(w, mkPerson(w).id);
    endCompany(w, other.id, 'liquidated');
    expect(Object.keys(state.offers)).toHaveLength(1);
    expect(Object.keys(state.listings)).toHaveLength(1);
    expect(newsOf(w, 'pendingCancelled')).toHaveLength(0);
  });

  it('is reported when a round fails, even to who holds no shares', () => {
    const { w, round } = pending(false);
    closeNow(w, round);
    expect(round.status).toBe('failed');
    expect(newsOf(w, 'roundFailed')).toMatchObject([{ concernsPlayer: true }]);
  });
});

describe('month by month', () => {
  it('a modest start is sustainable doing nothing', () => {
    const w = withPlayer('modest');
    runMonths(w, 360);
    expect(w.player!.gameOver).toBe(false);
    expect(balance(w, w.playerId!)).toBe(50_000_00 + 360 * 500_00);
    expect(w.player!.netWorthHistory).toHaveLength(360);
    expect(w.player!.netWorthHistory.at(-1)).toEqual({ day: w.day, value: balance(w, w.playerId!) });
  });

  it('remembers the last 600 months, and only what the player can tell', () => {
    const { w, seller, player, state } = setup();
    const c = company(w, seller);
    give(w, c, seller, TOTAL / 2, 0);
    runMonths(w, 1);
    const value = balance(w, player) + aiEstimateValue(w, player, c.id) / 2;
    expect(Math.abs(state.netWorthHistory[0]!.value - value)).toBeLessThanOrEqual(1);
    runMonths(w, 700);
    expect(state.netWorthHistory).toHaveLength(600);
    expect(state.netWorthHistory.at(-1)!.day).toBe(w.day);
  });

  it('forces sales after 3 negative months, listed shares first, then ends the game', () => {
    const { w, seller, player, state } = setup(-1_000_00);
    w.pack.params.lifestyles = [0, 0, 10_000_00];
    w.pack.params.forcedSaleBufferMonths = 0;
    const priv = company(w, seller);
    give(w, priv, seller, 10_000, 1_000_000_00);
    transfer(w, WORLD, seller, 50_000_00, 'seed');
    const listed = company(w, mkPerson(w).id, { listed: true, price: 10_00 });
    transferShares(w, listed.id, listed.ceoId, player, 3_500);
    state.costBasis[listed.id] = 100_000_00;

    runMonths(w, 2);
    expect(state.negativeMonths).toBe(2);
    expect(newsOf(w, 'playerForcedSale')).toHaveLength(0);
    runMonths(w, 1);
    // € 31,000 short: 3,100 shares are enough, and the private ones are not touched.
    expect(balance(w, player)).toBe(0);
    expect(state.negativeMonths).toBe(0);
    expect(listed.shares[player]).toBe(400);
    expect(priv.shares[player]).toBe(10_000);
    expect(newsOf(w, 'playerForcedSale')).toMatchObject([{ companyId: listed.id, concernsPlayer: true }]);

    runMonths(w, 3);
    const half = Math.floor(0.5 * reservation(w, seller, priv));
    // € 4,000 from the last listed shares, the rest from the largest other holder.
    const sold = Math.ceil(26_000_00 / half);
    expect(priv.shares[player]).toBe(10_000 - sold);
    expect(balance(w, player)).toBe(sold * half - 26_000_00);
    expect(checkInvariants(w)).toEqual([]);

    runMonths(w, 24);
    expect(state.gameOver).toBe(true);
    for (const cmd of [{ c: 'setLifestyle', level: 0 }, { c: 'setAutoPause', on: true }] as const) {
      expect(applyCommand(w, cmd)).toEqual(refused('gameOver'));
    }
    expect(checkInvariants(w)).toEqual([]);
    // The world goes on, the player's accounts are closed.
    const [cash, months] = [balance(w, player), state.netWorthHistory.length];
    runMonths(w, 2);
    expect([balance(w, player), state.netWorthHistory.length]).toEqual([cash, months]);
  });

  describe('a forced sale', () => {
    /** In the red by € 1,000, with listed shares at € 10 bought for what they are worth. */
    function inTheRed(livingM: number, salaryM: number) {
      const { w, player, state } = setup(-1_000_00);
      w.pack.params.lifestyles = [0, 0, livingM];
      state.salaryM = salaryM;
      const listed = company(w, mkPerson(w).id, { listed: true, price: 10_00 });
      transferShares(w, listed.id, listed.ceoId, player, 9_000);
      state.costBasis[listed.id] = 90_000_00;
      return { w, player, state, listed };
    }

    it('raises three more months of what the player spends beyond their salary', () => {
      const { w, player, state, listed } = inTheRed(10_000_00, 4_000_00);
      runMonths(w, 3);
      // € 19,000 short after three months that cost € 6,000 each, and € 18,000 for the next three.
      expect(balance(w, player)).toBe(18_000_00);
      expect(listed.shares[player]).toBe(9_000 - 3_700);
      expect(state.negativeMonths).toBe(0);
      expect(newsOf(w, 'playerForcedSale')).toMatchObject([
        { data: { shares: 3_700, amount: 37_000_00, covers: 'months' } },
      ]);
      // Three quiet months, the fourth is in the red again; nothing is sold meanwhile.
      runMonths(w, 3);
      expect(balance(w, player)).toBe(0);
      expect(listed.shares[player]).toBe(9_000 - 3_700);
      runMonths(w, 1);
      expect(state.negativeMonths).toBe(1);
    });

    it('raises as many months as the data pack says', () => {
      const { w, player, listed } = inTheRed(10_000_00, 4_000_00);
      w.pack.params.forcedSaleBufferMonths = 1.5;
      runMonths(w, 3);
      expect(balance(w, player)).toBe(9_000_00);
      expect(listed.shares[player]).toBe(9_000 - 2_800);
    });

    it('only fills the hole of a player who earns more than they spend', () => {
      const { w, player, listed } = inTheRed(3_000_00, 3_200_00);
      runMonths(w, 3);
      // € 400 short after three months that brought € 200 each.
      expect(balance(w, player)).toBe(0);
      expect(newsOf(w, 'playerForcedSale')).toMatchObject([{ data: { covers: 'hole' } }]);
      expect(listed.shares[player]).toBe(9_000 - 40);
    });

    /**
     * With € 5,000 in cash, € 10,000 due at the month end, the third in a row in the
     * red, some listed shares at € 10 and 2,000 private ones worth about € 100.
     */
    function withPrivate(listedShares: number) {
      const { w, player, state, listed } = inTheRed(10_000_00, 0);
      setCash(w, player, 5_000_00);
      state.negativeMonths = 2;
      transferShares(w, listed.id, player, listed.ceoId, 9_000);
      if (listedShares > 0) transferShares(w, listed.id, listed.ceoId, player, listedShares);
      state.costBasis = listedShares > 0 ? { [listed.id]: listedShares * 10_00 } : {};
      const seller = mkPerson(w).id;
      const priv = company(w, seller);
      give(w, priv, seller, 2_000, 200_000_00);
      transfer(w, WORLD, seller, 5_000_000_00, 'seed');
      return { w, player, listed, priv };
    }

    it('never sells private shares at half price for the months to come while there are listed ones', () => {
      const { w, player, listed, priv } = withPrivate(20_000);
      runMonths(w, 1);
      // € 5,000 short, and € 30,000 for later: the market takes 10,000 shares a day, which is enough.
      expect(balance(w, player)).toBe(30_000_00);
      expect(priv.shares[player]).toBe(2_000);
      expect(listed.shares[player]).toBe(20_000 - 3_500);

      // The same, but the market takes only 1,000 shares a day: enough for the hole, not for the rest.
      const slow = withPrivate(20_000);
      slow.w.pack.params.listedDailyVolumeCap = 0.001;
      runMonths(slow.w, 1);
      expect(slow.listed.shares[slow.player]).toBe(19_000);
      expect(slow.priv.shares[slow.player]).toBe(2_000);
      expect(balance(slow.w, slow.player)).toBe(5_000_00);
      expect(newsOf(slow.w, 'playerForcedSale')).toMatchObject([{ data: { shares: 1_000, covers: 'hole' } }]);
    });

    it('sells private shares for what the market cannot give of the hole, and for the months to come only without listed ones', () => {
      const slow = withPrivate(20_000);
      slow.w.pack.params.listedDailyVolumeCap = 0.0001;
      runMonths(slow.w, 1);
      // € 1,000 from the market, € 4,000 from private shares, and no more than a share over.
      expect(slow.listed.shares[slow.player]).toBe(19_900);
      expect(slow.priv.shares[slow.player]).toBeLessThan(2_000);
      expect(balance(slow.w, slow.player)).toBeGreaterThanOrEqual(0);
      expect(balance(slow.w, slow.player)).toBeLessThan(100_00);

      const none = withPrivate(0);
      runMonths(none.w, 1);
      expect(balance(none.w, none.player)).toBeGreaterThanOrEqual(30_000_00);
      expect(newsOf(none.w, 'playerForcedSale')).toMatchObject([{ data: { covers: 'months' } }]);
    });

    it('says when it was not even enough for the hole', () => {
      const { w, player } = setup(-500_000_00);
      const listed = company(w, mkPerson(w).id, { listed: true, price: 10_00 });
      transferShares(w, listed.id, listed.ceoId, player, 1_000);
      runMonths(w, 3);
      expect(newsOf(w, 'playerForcedSale')).toMatchObject([{ data: { shares: 1_000, covers: 'part' } }]);
    });

    it('takes back money set aside up to the same amount, before selling anything', () => {
      const { w, player, state, listed } = inTheRed(10_000_00, 4_000_00);
      const seller = mkPerson(w).id;
      const c = company(w, seller);
      setCash(w, player, 60_600_00);
      for (const pricePerShare of [100_00, 101_00, 102_00]) {
        const holder = mkPerson(w).id;
        transferShares(w, c.id, seller, holder, 1_000);
        expect(applyCommand(w, {
          c: 'offerBuyPrivate', companyId: c.id, sellerId: holder, shares: 200, pricePerShare,
        })).toEqual(OK);
      }
      // All the cash is in escrow; three months at € 6,000, and three more to set aside.
      runMonths(w, 3);
      expect(Object.values(state.offers).map((o) => o.pricePerShare)).toEqual([102_00]);
      expect(balance(w, player)).toBe(-18_000_00 + 20_000_00 + 20_200_00);
      expect(listed.shares[player]).toBe(9_000);
      expect(newsOf(w, 'playerForcedSale')).toHaveLength(0);
    });

    it('keeps the game going when the hole is filled but not the months ahead', () => {
      const { w, player, state, listed } = inTheRed(10_000_00, 4_000_00);
      transferShares(w, listed.id, player, listed.ceoId, 9_000 - 2_500);
      state.costBasis[listed.id] = 25_000_00;
      runMonths(w, 3);
      expect(balance(w, player)).toBe(6_000_00);
      expect(listed.shares[player]).toBeUndefined();
      expect(state).toMatchObject({ gameOver: false, negativeMonths: 0 });
    });
  });

  it('covers the tax on a forced sale too', () => {
    const { w, player, state } = setup(-1_000_00);
    const listed = company(w, mkPerson(w).id, { listed: true, price: 10_00 });
    transferShares(w, listed.id, listed.ceoId, player, 9_000);
    state.costBasis[listed.id] = 0;
    runMonths(w, 3);
    expect(balance(w, player)).toBeGreaterThanOrEqual(0);
    expect(balance(w, player)).toBeLessThan(10_00);
    expect(newsOf(w, 'playerForcedSale')).toHaveLength(1);
  });

  it('does not end the game while listed shares wait for the daily cap', () => {
    const { w, player, state } = setup(-150_000_00);
    const listed = company(w, mkPerson(w).id, { listed: true, price: 10_00 });
    transferShares(w, listed.id, listed.ceoId, player, 20_000);
    state.costBasis[listed.id] = 500_000_00;
    runMonths(w, 3);
    expect(listed.shares[player]).toBe(10_000);
    expect(state.gameOver).toBe(false);
    runMonths(w, 1);
    expect(balance(w, player)).toBe(0);
    expect(state.negativeMonths).toBe(0);
  });

  it('sells to investors when there is no other shareholder', () => {
    const { w, player, seller, state } = setup(-100);
    const c = company(w, seller);
    give(w, c, seller, TOTAL, 1_000_000_00);
    const [poor, rich] = [1, 2].map(() => {
      const { id } = mkPerson(w);
      mkInvestor(w, id);
      return id;
    }) as [Id, Id];
    transfer(w, WORLD, poor, 10_000_00, 'seed');
    transfer(w, WORLD, rich, 10_000_000_00, 'seed');
    runMonths(w, 3);
    expect(state).toMatchObject({ gameOver: false, negativeMonths: 0 });
    expect(balance(w, player)).toBeGreaterThanOrEqual(0);
    expect(c.shares[player]).toBe(TOTAL - 1);
    expect(checkInvariants(w)).toEqual([]);

    // A large hole takes more than one buyer, each at half of their own estimate.
    transfer(w, player, WORLD, 50_000_00, 'living');
    const total = Object.values(w.cash).reduce((sum, x) => sum + x, 0);
    runMonths(w, 3);
    expect(state.gameOver).toBe(false);
    for (const id of [poor, rich]) expect(c.shares[id]).toBeGreaterThan(1);
    expect(balance(w, poor)).toBeLessThan(reservation(w, poor, c));
    expect(balance(w, player)).toBeGreaterThanOrEqual(0);
    expect(newsOf(w, 'playerForcedSale')).toHaveLength(2);
    expect(total).toBe(0);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('keeps trying to sell shares nobody can buy, and ends the game only after a year', () => {
    const { w, seller, player, state } = setup(-1_000_00);
    const c = company(w, seller);
    give(w, c, seller, TOTAL, 1_000_00);
    applyCommand(w, { c: 'listForSale', companyId: c.id, shares: 10, pricePerShare: 1 });
    runMonths(w, 11);
    expect(state).toMatchObject({ gameOver: false, negativeMonths: 11 });

    // Someone turns up in time.
    const saved = structuredClone(w);
    const { id } = mkPerson(saved);
    mkInvestor(saved, id);
    transfer(saved, WORLD, id, 1_000_000_00, 'seed');
    runMonths(saved, 1);
    expect(saved.player).toMatchObject({ gameOver: false, negativeMonths: 0 });
    expect(checkInvariants(saved)).toEqual([]);

    runMonths(w, 1);
    expect(state).toMatchObject({ gameOver: true, listings: {} });
    expect(c.shares[player]).toBe(TOTAL);
    expect(newsOf(w, 'pendingCancelled')).toMatchObject([
      { companyId: c.id, concernsPlayer: true, data: { what: 'listing', shares: 10 } },
    ]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('ends the game at once when there is nothing left to sell', () => {
    const { w, state } = setup(-1);
    runMonths(w, 2);
    expect(state.gameOver).toBe(false);
    runMonths(w, 1);
    expect(state.gameOver).toBe(true);
  });

  it('takes back the money set aside before selling or giving up', () => {
    const { w, player, seller, state } = setup(20_000_00);
    const c = company(w, seller);
    applyCommand(w, { c: 'offerBuyPrivate', companyId: c.id, sellerId: seller, shares: 200, pricePerShare: 100_00 });
    transfer(w, player, WORLD, 5_000_00, 'living');
    runMonths(w, 3);
    expect(state).toMatchObject({ offers: {}, gameOver: false, negativeMonths: 0 });
    expect(balance(w, player)).toBe(15_000_00);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('withdraws listings of shares lost in a forced sale', () => {
    const { w, seller, player, state } = setup(-1_000_00);
    const c = company(w, seller);
    give(w, c, seller, 1_000, 1_000_00);
    transfer(w, WORLD, seller, 50_000_00, 'seed');
    applyCommand(w, { c: 'listForSale', companyId: c.id, shares: 1_000, pricePerShare: 900_00 });
    runMonths(w, 3);
    expect(c.shares[player]).toBeLessThan(1_000);
    expect(state.listings).toEqual({});
    expect(checkInvariants(w)).toEqual([]);
  });
});

describe('invariants of the player', () => {
  const cases: [string, (w: World, c: Company) => void, RegExp][] = [
    ['an offer without its money', (w) => {
      transfer(w, ESCROW, WORLD, 1, 'refund');
    }, /escrow holds/],
    ['too many shares for sale', (w) => (Object.values(w.player!.listings)[0]!.shares += 1), /for sale/],
    ['a listing of a company that is gone', (w) => (Object.values(w.player!.listings)[0]!.companyId = 9_999), /listing/],
    ['a cost without shares', (w) => (w.player!.costBasis[9_999] = 1), /cost/],
    ['a fraction of a cent', (w, c) => (w.player!.costBasis[c.id] = 0.5), /cost/],
    ['a history without end', (w) => {
      w.player!.netWorthHistory = Array.from({ length: 601 }, () => ({ day: 0, value: 0 }));
    }, /net worth/],
    ['a player who is nobody', (w) => (w.playerId = null), /player/],
  ];
  it.each(cases)('report %s', (_name, corrupt, problem) => {
    const { w, seller } = setup();
    const c = company(w, seller);
    give(w, c, seller, 10, 10);
    applyCommand(w, { c: 'listForSale', companyId: c.id, shares: 10, pricePerShare: 1 });
    applyCommand(w, { c: 'offerBuyPrivate', companyId: c.id, sellerId: seller, shares: 1, pricePerShare: 1 });
    expect(checkInvariants(w)).toEqual([]);
    corrupt(w, c);
    expect(checkInvariants(w).join('\n')).toMatch(problem);
  });
});

describe('a whole game', () => {
  /** Three years of a restless investor: some command every day, chosen from what is there. */
  function play(): World {
    const w = createWorld(pack, { seed: 3, scale: 0.05 });
    addPlayer(w, { ...PLAYER, start: 'large' });
    const player = w.playerId!;
    const done = new Set<string>();
    const send = (cmd: Command) => {
      if (applyCommand(w, cmd).ok) done.add(cmd.c);
    };
    for (let i = 0; i < 1100; i++) {
      advanceDay(w);
      const ids = w.companyIds;
      const c = w.companies[ids[(i * 7) % ids.length]!]!;
      const open = w.roundIds.map((id) => w.rounds[id]!).filter((r) => r.status === 'open');
      const round = open[i % Math.max(1, open.length)];
      const mine = w.holdings[player] ?? [];
      const own = w.companies[mine[i % Math.max(1, mine.length)]!];
      const sellerId = Number(Object.keys(c.shares)[0]);
      if (round && i % 3 === 0) send({ c: 'subscribeRound', roundId: round.id, amount: round.minTicket });
      if (round && i % 11 === 0) send({ c: 'cancelSubscription', roundId: round.id });
      const pricePerShare = Math.ceil((aiEstimateValue(w, sellerId, c.id) / c.sharesOutstanding) * 1.4);
      send({ c: 'offerBuyPrivate', companyId: c.id, sellerId, shares: 1 + (i % 50), pricePerShare });
      const listed = ids.find((id) => w.companies[id]!.listed);
      if (listed) send({ c: 'tradeListed', companyId: listed, side: i % 4 ? 'buy' : 'sell', shares: 1 + (i % 5) });
      if (own && i % 5 === 0) {
        const worth = aiEstimateValue(w, player, own.id) / own.sharesOutstanding;
        const shares = Math.ceil(own.shares[player]! / 3);
        send({ c: 'listForSale', companyId: own.id, shares, pricePerShare: Math.max(1, Math.floor(worth / 2)) });
      }
      if (i % 7 === 0) expect(checkInvariants(w), `day ${i}`).toEqual([]);
    }
    expect(done.size).toBe(5);
    expect(newsOf(w, 'playerTrade').map((n) => n.data.side)).toEqual(expect.arrayContaining(['buy', 'sell']));
    expect(newsOf(w, 'pendingCancelled').length).toBeGreaterThan(0);
    expect(w.player!.taxPaidTotal).toBeGreaterThan(0);
    return w;
  }

  it('stays sound, and is the same every time', () => {
    const w = play();
    expect(JSON.parse(JSON.stringify(w))).toEqual(w); // no undefined, NaN or class
    expect(JSON.stringify(play())).toBe(JSON.stringify(w));
    // Two games of three years: a few seconds, more when other tests run beside it.
  }, 30_000);

  it('leaves the books of the player alone when an investor of the game sells', () => {
    const { w, seller, state } = setup();
    const c = company(w, seller, { listed: true, price: 10_00 });
    transferShares(w, c.id, seller, PUBLIC, 500_000);
    expect(tradeListed(w, seller, c.id, 'sell', 100)).toBe('ok');
    expect(state).toMatchObject({ costBasis: {}, taxPaidTotal: 0 });
  });
});
