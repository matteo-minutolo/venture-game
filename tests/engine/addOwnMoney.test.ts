/** A founder with more than half of an idea or a seed puts in more money of their own, whoever leads it and whatever investors think (R143). */
import { describe, expect, it } from 'vitest';
import { issueShares } from '../../src/engine/captable';
import { addMoneyTerms, buyersOfIdea, foundedValue, founderRules, ideaCostsM, valueOf } from '../../src/engine/founding';
import { openMotion } from '../../src/engine/governance';
import { firstMoney, noteWork } from '../../src/engine/ideaWorth';
import { checkInvariants } from '../../src/engine/invariants';
import { balance, transfer } from '../../src/engine/ledger';
import { applyCommand } from '../../src/engine/player';
import { netWorth } from '../../src/engine/rankings';
import { commit, openDecidedRound } from '../../src/engine/rounds';
import { deserialize, serialize } from '../../src/engine/save';
import { ESCROW, WORLD } from '../../src/engine/types';
import type { Company, FoundedCompany, Id, World } from '../../src/engine/types';
import { companyView } from '../../src/engine/views/company';
import { foundedView } from '../../src/engine/views/founding';
import { addFounded, closeNow, mkInvestor, mkPerson, withPlayer } from './helpers';

const me = (w: World) => w.playerId!;
const kept = (w: World, c: Company): FoundedCompany => w.player!.founded![c.id]!;
const add = (w: World, c: Company, amount: number) => applyCommand(w, { c: 'addOwnMoney', companyId: c.id, amount });
const refused = (error: string) => ({ ok: false, error });

/** An idea of the player's, led by somebody they hired, that has spent most of its money, and in which no investor would put any. */
function game(quality = 0): { w: World; c: Company } {
  const w = withPlayer('large');
  const c = addFounded(w);
  c.quality = quality;
  c.costsM = 12_000_00;
  transfer(w, WORLD, c.id, 10_000_00, 'investment');
  kept(w, c).worked = 37_500_00;
  return { w, c };
}
const outsider = (w: World, c: Company, shares: number): Id => {
  const { id } = mkPerson(w);
  issueShares(w, c.id, id, shares);
  return id;
};

describe('money of the founder\'s own', () => {
  it('goes in at once, also when no investor would come and somebody else leads the company', () => {
    const { w, c } = game();
    expect(firstMoney(w, c, 100_000_00, 0)).toBeNull();
    expect(c.ceoId).not.toBe(me(w));
    const { block, pricePerShare } = addMoneyTerms(w, me(w), c)!;
    expect(block).toBeNull();
    const [mine, till, shares, before] = [balance(w, me(w)), balance(w, c.id), c.sharesOutstanding, structuredClone(kept(w, c))];
    const cost = w.player!.costBasis[c.id]!;
    expect(add(w, c, 30_000_00)).toEqual({ ok: true });
    const bought = Math.floor(30_000_00 / pricePerShare);
    const paid = bought * pricePerShare;
    expect(balance(w, me(w))).toBe(mine - paid);
    expect(balance(w, c.id)).toBe(till + paid);
    expect(balance(w, ESCROW)).toBe(0);
    expect(c.shares[me(w)]).toBe(shares + bought);
    expect(c.sharesOutstanding).toBe(shares + bought);
    expect(w.player!.costBasis[c.id]).toBe(cost + paid);
    // The pool is as many shares as before; the day, what was worked and what was taken do not begin again.
    expect(kept(w, c)).toEqual({ ...before, paidIn: before.paidIn + paid, own: before.own + paid });
    expect(w.news.at(-1)).toMatchObject({ kind: 'playerTrade', companyId: c.id, data: { side: 'buy', shares: bought, pricePerShare } });
    expect(checkInvariants(w)).toEqual([]);
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
  });

  it('makes nobody richer or poorer', () => {
    for (const quality of [0, 0.5, 1]) {
      const { w, c } = game(quality);
      const [worth, rich] = [valueOf(w, c), netWorth(w, me(w))];
      const till = balance(w, c.id);
      expect(add(w, c, 200_000_00)).toEqual({ ok: true });
      expect(valueOf(w, c)).toBe(worth + balance(w, c.id) - till);
      expect(netWorth(w, me(w))).toBe(rich);
    }
  });

  it('does not begin again the money on which a gain is counted, nor who asks', () => {
    const { w, c } = game(1);
    const { premiumOn, rounds } = w.pack.params.founder.idea;
    rounds.chance = [1, 1, 1, 1, 1];
    kept(w, c).paidIn = kept(w, c).own = kept(w, c).worked = premiumOn;
    const gain = () => foundedValue(w, c, 0) - balance(w, c.id) - kept(w, c).worked;
    const before = gain();
    expect(before).toBeGreaterThan(0);
    for (let i = 0; i < 30; i++) {
      const { id } = mkPerson(w);
      transfer(w, WORLD, id, 1_000_000_00, 'seed');
      mkInvestor(w, id, { ticketMin: 5_000_00 });
    }
    const asked = buyersOfIdea(w, c, 1).map(({ holderId }) => holderId);
    const round = firstMoney(w, c, 1e9, 0);
    expect([asked.length > 0, round !== null]).toEqual([true, true]);
    expect(add(w, c, 300_000_00)).toEqual({ ok: true });
    expect(buyersOfIdea(w, c, 1).map(({ holderId }) => holderId).slice(0, asked.length)).toEqual(asked);
    // What is in the till is taken off what investors would put in: never more than before.
    expect(firstMoney(w, c, 1e9, 0)?.target ?? 0).toBeLessThanOrEqual(round!.target);
    noteWork(w, c.id, 250_000_00);
    expect(gain()).toBe(before);
  });
});

describe('its price', () => {
  it('is the most the page says the company is worth, never less than its till nor than what was paid on average', () => {
    const { w, c } = game(1);
    const per = (amount: number) => Math.ceil(amount / c.sharesOutstanding);
    const price = () => addMoneyTerms(w, me(w), c)!.pricePerShare;
    const shown = companyView(w, me(w), c.id).row!.valuation;
    expect(shown.exact).toBe(false);
    expect(price()).toBe(per(shown.high));
    expect(shown.high).toBeGreaterThanOrEqual(valueOf(w, c));
    expect(valueOf(w, c)).toBeGreaterThan(kept(w, c).paidIn);
    c.quality = 0;
    expect(price()).toBe(per(kept(w, c).paidIn));
    transfer(w, WORLD, c.id, 5_000_000_00, 'investment');
    c.debt = 5_000_000_00;
    expect(price()).toBe(per(balance(w, c.id)));
  });

  it('says nothing that the page does not: two companies that differ only in what is hidden, and look as good at best, have the same', () => {
    const terms = (quality: number) => {
      const { w, c } = game(quality);
      founderRules(w).idea.opinionError = 0;
      founderRules(w).idea.byAbility = 0;
      founderRules(w).idea.byFame = 0;
      founderRules(w).idea.byMood = 0;
      return { worth: valueOf(w, c), price: addMoneyTerms(w, me(w), c)!.pricePerShare };
    };
    const [good, better] = [terms(0.875), terms(1)];
    expect(good.worth).toBeLessThan(better.worth);
    expect(good.price).toBe(better.price);
    // Nor can the true worth be worked out from it.
    expect(good.price * 10_000).toBeGreaterThan(1.05 * good.worth);
  });

  it('is never below the last round\'s while others hold shares, also years later, and what they have is worth no less', () => {
    const { w, c } = game(1);
    w.pack.params.founder.idea.rounds.chance = [1, 1, 1, 1, 1];
    const investor = mkPerson(w).id;
    transfer(w, WORLD, investor, 1_000_000_00, 'seed');
    const round = openDecidedRound(w, c, 100_000_00)!;
    expect(addMoneyTerms(w, me(w), c)!.pricePerShare).toBeGreaterThanOrEqual(round.pricePerShare);
    commit(w, round.id, investor, round.targetAmount);
    closeNow(w, round);
    expect(round.status).toBe('closed');
    // It has gone badly, and the round itself has been forgotten.
    transfer(w, c.id, WORLD, balance(w, c.id), 'costs');
    c.quality = 0;
    c.lastRoundId = null;
    w.rounds = {};
    w.roundIds = [];
    expect(addMoneyTerms(w, me(w), c)!.pricePerShare).toBe(round.pricePerShare);
    const part = () => (valueOf(w, c) * c.shares[investor]!) / c.sharesOutstanding;
    const before = part();
    expect(add(w, c, 50_000_00)).toEqual({ ok: true });
    expect(part()).toBeGreaterThanOrEqual(before);
    expect(checkInvariants(w)).toEqual([]);
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
    kept(w, c).roundPrice = 0.5;
    expect(() => deserialize(serialize(w))).toThrow('roundPrice');
  });
});

describe('is refused, and nothing changes', () => {
  const cases: [string, string, (w: World, c: Company) => number][] = [
    ['of a company somebody else founded', 'notAllowed', (w, c) => { delete w.player!.founded![c.id]; return 1_000_00; }],
    ['with half of it', 'notMajority', (w, c) => { outsider(w, c, 10_000); return 1_000_00; }],
    ['once it has grown', 'hasGrown', (_, c) => { c.stage = 'early'; return 1_000_00; }],
    ['while the shareholders vote, for the new shares would vote too', 'voteOpen', (w, c) => {
      openMotion(w, c.id, 'liquidation', outsider(w, c, 100));
      return 1_000_00;
    }],
    ['with more than they have', 'insufficientCash', (w) => balance(w, me(w)) + 1],
    ['with less than a share costs', 'belowMinTicket', () => 1],
    ['with nothing', 'invalidAmount', () => 0],
    ['with less than nothing', 'invalidAmount', () => -100],
    ['with half a cent', 'invalidAmount', () => 1_000.5],
  ];
  it.each(cases)('%s: %s', (_, why, prepare) => {
    const { w, c } = game();
    const amount = prepare(w, c);
    const before = serialize(w);
    expect(add(w, c, amount)).toEqual(refused(why));
    expect(serialize(w)).toBe(before);
  });

  it('of a company that is no more', () => {
    const { w } = game();
    expect(applyCommand(w, { c: 'addOwnMoney', companyId: 9_999, amount: 1_000_00 })).toEqual(refused('notFound'));
  });

  it('but not a sole owner\'s, who has nobody to outvote', () => {
    const { w, c } = game();
    openMotion(w, c.id, 'liquidation', me(w));
    expect(add(w, c, 1_000_00)).toEqual({ ok: true });
  });
});

it('the page is told the price, and why not', () => {
  const { w, c } = game();
  expect(foundedView(w, me(w), c)!.addMoney).toMatchObject({ pricePerShare: addMoneyTerms(w, me(w), c)!.pricePerShare, block: null, burnM: ideaCostsM(w, c.sectorId) + c.ceoPayM, cash: balance(w, c.id) });
  c.history = [{ day: w.day, revenue: 0, profit: -12_000_00, cash: 0, valuation: 0 }];
  expect(foundedView(w, me(w), c)!.addMoney!.burnM).toBeGreaterThan(0);
  outsider(w, c, 20_000);
  expect(foundedView(w, me(w), c)!.addMoney).toMatchObject({ block: 'notMajority' });
  c.stage = 'early';
  expect(foundedView(w, me(w), c)!.addMoney).toBeUndefined();
});
