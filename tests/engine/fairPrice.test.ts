/**
 * What the player is told a company is worth is what such a company goes for, its
 * name included: a normal price for a good name is not dear, nor is one for a bad
 * name a bargain.
 */
import { describe, expect, it } from 'vitest';
import { addMonths, dayFromIso } from '../../src/engine/calendar';
import { issueShares, transferShares } from '../../src/engine/captable';
import { openMotion } from '../../src/engine/governance';
import { checkInvariants } from '../../src/engine/invariants';
import { estimate, stars } from '../../src/engine/knowledge';
import { balance, transfer } from '../../src/engine/ledger';
import { applyCommand, stepPlayerDay, stepPlayerMonth } from '../../src/engine/player';
import { openRound } from '../../src/engine/rounds';
import { WORLD } from '../../src/engine/types';
import type { Bid, Company, World } from '../../src/engine/types';
import { trueValuation, trueValuePerShare } from '../../src/engine/valuation';
import {
  companiesView, companyView, dealsView, decisionsView, headerView, portfolioView, rankingsView,
} from '../../src/engine/views';
import { mkCompany, mkPerson, withPlayer } from './helpers';

const TOTAL = 1_000_000;

/** A young private company worth some millions for its sales, with a name as asked and the player in it or not. */
function setup(nameFactor: number, held = 0) {
  const w = withPlayer('large');
  Object.assign(w.pack.params.model, { roundPriceNoise: 0, roundPriceSentiment: 0 });
  const player = w.playerId!;
  const boss = mkPerson(w);
  const history = Array.from({ length: 12 }, (_, i) => (
    { day: addMonths(w.day, i - 11), revenue: 80_000_00, profit: 0, cash: 0, valuation: 0 }));
  const c = mkCompany(w, { nameFactor, ceoId: boss.id, history });
  issueShares(w, c.id, boss.id, TOTAL - held);
  if (held > 0) issueShares(w, c.id, player, held);
  transfer(w, WORLD, c.id, 100_000_00, 'seed');
  // What an average buyer pays for a share.
  const going = trueValuePerShare(w, c);
  return { w, player, c, boss: boss.id, going };
}

const GOOD = 2.5, BAD = 0.5;
const row = (w: World, c: Company) =>
  companiesView(w, w.playerId!, {}, { by: 'valuation', dir: 'desc' }, 0, 9).rows.find((r) => r.id === c.id)!;

describe('a normal price', () => {
  for (const [name, nameFactor] of [['good', GOOD], ['bad', BAD]] as const) {
    it(`of a round is within the estimate of an outsider and of a shareholder (${name} name)`, () => {
      for (const held of [0, 1]) {
        const { w, player, c } = setup(nameFactor, held);
        openRound(w, c.id, 1_000_000_00);
        expect(row(w, c).offer!.verdict).toBe('within');
        expect(dealsView(w, player).openRounds[0]!.offer.verdict).toBe('within');
        expect(companyView(w, player, c.id).openRound!.offer.verdict).toBe('within');
        // Against the accounts alone it would not be.
        const { agreed } = row(w, c).offer!;
        c.nameFactor = 1;
        const plain = estimate(w, held > 0 ? player : WORLD, c, 'valuation');
        expect(nameFactor === GOOD ? agreed > plain.high : agreed < plain.low).toBe(true);
      }
    });

    it(`of shares for sale, or bid for, is not called high or low (${name} name)`, () => {
      const { w, player, c, going, boss } = setup(nameFactor, 1_000);
      applyCommand(w, { c: 'listForSale', companyId: c.id, shares: 1, pricePerShare: going });
      applyCommand(w, { c: 'listForSale', companyId: c.id, shares: 1, pricePerShare: Math.round(1.3 * going) });
      const bid: Bid = {
        id: w.nextId++, companyId: c.id, buyerId: boss, shares: 1, pricePerShare: going, openedDay: w.day, expiresDay: w.day + 9,
      };
      w.player!.bids[bid.id] = bid;
      const deals = dealsView(w, player);
      expect(deals.myListings.map((l) => l.isAboveEstimate)).toEqual([false, true]);
      expect(deals.bids[0]!.verdict).toBe('within');
    });

    it(`for the whole company is no premium in a vote (${name} name)`, () => {
      const { w, player, c, going, boss } = setup(nameFactor, 1_000);
      openMotion(w, c.id, 'acquisition', null, { acquirerId: boss, pricePerShare: going });
      const { premiumLow, premiumHigh } = decisionsView(w, player).open[0]!.summary;
      expect(premiumLow).toBeLessThanOrEqual(0);
      expect(premiumHigh).toBeGreaterThanOrEqual(0);
    });

    it(`paid for shares is no gain or loss on the spot (${name} name)`, () => {
      const { w, player, c, going } = setup(nameFactor, 100_000);
      w.player!.costBasis[c.id] = 100_000 * going;
      const [mine] = portfolioView(w, player);
      expect(mine!.gainPct.low).toBeLessThanOrEqual(0);
      expect(mine!.gainPct.high).toBeGreaterThanOrEqual(0);
      const { cash, netWorth } = headerView(w, player);
      expect(netWorth.low).toBeLessThanOrEqual(cash + 100_000 * going);
      expect(netWorth.high).toBeGreaterThanOrEqual(cash + 100_000 * going);
      stepPlayerMonth(w);
      const known = headerView(w, player).netWorth;
      const { value } = w.player!.netWorthHistory.at(-1)!;
      expect(value).toBeGreaterThanOrEqual(known.low);
      expect(value).toBeLessThanOrEqual(known.high);
      // The company page, its chart and the league table say the same.
      const page = companyView(w, player, c.id).row!.valuation;
      expect([page.low, page.high]).toEqual([mine!.value.low * 10, mine!.value.high * 10].map((x) => expect.closeTo(x, -2)));
      const ranked = rankingsView(w, player, 'companies', 1).rows[0]!.value;
      expect(ranked.low).toBeLessThan(going * TOTAL);
      expect(ranked.high).toBeGreaterThan(going * TOTAL);
    });
  }
});

describe('the page of a company', () => {
  it('says whether its name still counts in the price, and from what stake the stars are sharper', () => {
    const { w, player, c } = setup(GOOD);
    expect(companyView(w, player, c.id)).toMatchObject({ nameCounts: true, insiderStake: 0.0025 });
    c.stage = 'mature';
    expect(companyView(w, player, c.id).nameCounts).toBe(false);
    // A game from before names were paid for.
    c.stage = 'seed';
    w.pack.params.model.reputation = {
      perQualityStar: 0, perCeoStar: 0, band: [1, 1], fadesFromRevenueY: 1_000_000_00, monthlyStep: 0.02, crowding: 0,
    };
    expect(companyView(w, player, c.id).nameCounts).toBe(false);
  });
});

describe('the years of the player inside a company', () => {
  const width = (w: World, c: Company) => {
    const { low, high } = stars(w, w.playerId!, c, 'quality');
    return high - low;
  };
  const on = (w: World, iso: string) => {
    w.day = dayFromIso(iso);
    stepPlayerDay(w);
  };

  it('count from when the stake was enough, not from the first share, and start again after falling below', () => {
    // In the middle of the scale, where no range is cut.
    const { w, player, c, boss } = setup(1, 1);
    Object.assign(w.pack.params.knowledge, { holderStarsHalfWidth: 1, holderStarsMinStake: 0.01 });
    on(w, '2027-01-02');
    expect(w.player!.insiderSince).toEqual({});
    on(w, '2031-01-02');
    transferShares(w, c.id, boss, player, 0.01 * TOTAL);
    on(w, '2031-01-03');
    expect(w.player!.insiderSince).toEqual({ [c.id]: w.day });
    // Four years with one share are worth nothing.
    expect(width(w, c)).toBe(2);
    on(w, '2034-01-02');
    expect(width(w, c)).toBe(2);
    on(w, '2034-01-03');
    expect(width(w, c)).toBe(1);
    expect(checkInvariants(w)).toEqual([]);

    issueShares(w, c.id, boss, TOTAL);
    on(w, '2034-01-04');
    expect(w.player!.insiderSince).toEqual({});
    expect(stars(w, player, c, 'quality')).toEqual(stars(w, WORLD, c, 'quality'));
    transferShares(w, c.id, boss, player, 0.02 * TOTAL);
    on(w, '2034-01-05');
    expect(width(w, c)).toBe(2);
  });
});

describe('cash', () => {
  // Whoever buys a company to close it gets back its cash and nothing else.
  it('is worth what it is, so that closing a company never pays more than its price', () => {
    for (const nameFactor of [0.5, 1, 6]) {
      const { w, c } = setup(nameFactor);
      const name = trueValuation(w, c) - balance(w, c.id);
      expect(name).toBeGreaterThan(0);
      transfer(w, WORLD, c.id, 5_000_000_00, 'seed');
      expect(trueValuation(w, c) - balance(w, c.id)).toBe(name);
    }
    // Not even with no business left, and the worst of names.
    const { w, c } = setup(0.5);
    c.history = [];
    c.revenueM = 0;
    expect(trueValuation(w, c)).toBeGreaterThanOrEqual(balance(w, c.id));
  });
});
