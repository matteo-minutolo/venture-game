/** Whoever is in a holding with others: relatives, investors, the market; and what becomes of it when they disagree. */
import { describe, expect, it } from 'vitest';
import { voiceOf } from '../../src/engine/blocs';
import { syncBoard, syncBoards } from '../../src/engine/board';
import { note } from '../../src/engine/bonds';
import { addMonths, nextQuarterStart } from '../../src/engine/calendar';
import { companiesOf, issueShares, transferShares } from '../../src/engine/captable';
import { setExtra } from '../../src/engine/columns';
import { openMotion, pendingMotions } from '../../src/engine/governance';
import { discountOf, throughValue } from '../../src/engine/holdings';
import { checkInvariants } from '../../src/engine/invariants';
import { aiEstimateValue } from '../../src/engine/investors';
import { kinOf } from '../../src/engine/kin';
import { balance, totalCash, transfer } from '../../src/engine/ledger';
import { executeIpo } from '../../src/engine/listed';
import { answerFor, isAgainstLeader, mayList, sellsFrom, stepHoldingPricesDay, stepPartnersDay, stepHoldingsQuarter } from '../../src/engine/partners';
import { applyCommand } from '../../src/engine/player';
import { publicWorth } from '../../src/engine/fairPrice';
import { settleReshape, termsOf } from '../../src/engine/reshape';
import { hash01 } from '../../src/engine/rng';
import { attentionOf, rolesOf } from '../../src/engine/roles';
import { stepRoundsDay } from '../../src/engine/rounds';
import { appointCeo } from '../../src/engine/team';
import { advanceDay, advanceDays, buryDead } from '../../src/engine/tick';
import { PUBLIC, WORLD } from '../../src/engine/types';
import type { Command, CommandResult, Id, World } from '../../src/engine/types';
import { marketValue } from '../../src/engine/valuation';
import { mkCompany, mkEarning, mkFund, mkHolding, mkInvestor, mkPerson, passed, smallWorld, withPlayer } from './helpers';

const OK: CommandResult = { ok: true };
const refused = (error: string) => ({ ok: false, error });
const sound = (w: World) => {
  expect(checkInvariants(w)).toEqual([]);
  expect(totalCash(w)).toBe(0);
};
/** So many years later, or before. */
const addYears = (day: number, years: number) => addMonths(day, 12 * years);
const all = (w: World, holderId: Id, companyId: Id) => w.companies[companyId]!.shares[holderId] ?? 0;
const perShare = (w: World, id: Id) => publicWorth(w, w.companies[id]!) / w.companies[id]!.sharesOutstanding;

/** A holding of five companies, half the player's and half somebody else's, who leads it, or the player does. */
function halves({ leads = 'other' as 'me' | 'other', companies = 5, cash = 1_000_000_00 } = {}) {
  const w = withPlayer('large');
  const me = w.playerId!;
  transfer(w, WORLD, me, 500_000_000_00, 'seed');
  const other = mkPerson(w).id;
  transfer(w, WORLD, other, 500_000_000_00, 'seed');
  const works = Array.from({ length: companies }, (_, i) => {
    const c = mkEarning(w, (i + 1) * 100_000_00);
    issueShares(w, c.id, other, 6_000);
    issueShares(w, c.id, mkPerson(w).id, 4_000);
    return c.id;
  });
  const h = mkHolding(w, { ceoId: leads === 'me' ? me : other, holders: [[me, 5_000], [other, 5_000]], owns: works.map((id) => [id, 0.6]), cash }).id;
  w.companies[h]!.holding!.lastPaidOut = w.day - 100;
  syncBoards(w);
  return { w, me, other, works, h };
}
/** They think the worst of the player. */
const hates = (w: World, id: Id) => note(w, id, w.playerId!, 'event', undefined, { weight: -90, cardId: 'nuovaAmicizia' });
const names = (h: Id, pricePerShare: number): Command => ({ c: 'offerBuyout', holdingId: h, pricePerShare });

describe('two halves that disagree stop the group', () => {
  it('agree, and who leads decides for all; disagree, and nobody does', () => {
    const { w, me, other, h } = halves({ leads: 'me' });
    stepPartnersDay(w);
    expect([w.companies[h]!.holding!.blockedSince, voiceOf(w, h)]).toEqual([null, me]);
    hates(w, other);
    expect(isAgainstLeader(w, w.companies[h]!, other)).toBe(true);
    stepPartnersDay(w);
    expect([w.companies[h]!.holding!.blockedSince, voiceOf(w, h)]).toEqual([w.day, null]);
    expect(w.news.at(-1)).toMatchObject({ kind: 'holdingBlocked', companyId: h, data: { on: 1 } });
    const before = w.news.length;
    stepPartnersDay(w);
    expect(w.news.length).toBe(before);
    sound(w);
  });

  it('no vote of its is cast in the five companies beneath, the others decide there; it buys nothing and pays nothing', () => {
    const { w, other, works, h } = halves({ leads: 'me' });
    hates(w, other);
    stepPartnersDay(w);
    const motions = works.map((id) => openMotion(w, id, 'seekSale', null));
    for (const m of motions) expect(applyCommand(w, { c: 'castVote', motionId: m.id, vote: 'yes', via: h })).toEqual(refused('groupBlocked'));
    advanceDays(w, 20);
    for (const m of motions) {
      expect(w.motions[m.id]!.votes[h]).toBeUndefined();
      expect(w.motions[m.id]!.votes[w.playerId!]).toBeUndefined();
      expect(w.motions[m.id]!.status).not.toBe('passed');
    }
    const cash = balance(w, h);
    expect(applyCommand(w, { c: 'offerBuyPrivate', companyId: works[0]!, sellerId: other, shares: 1, pricePerShare: 1, via: h })).toEqual(refused('groupBlocked'));
    expect(applyCommand(w, { c: 'askDividend', companyId: h, payout: 1 })).toEqual(refused('groupBlocked'));
    expect(applyCommand(w, { c: 'askRound', companyId: h, targetAmount: 1_000_000_00, pricePerShare: 100_00 })).toEqual(refused('groupBlocked'));
    expect(balance(w, h)).toBe(cash);
  });

  it('it is over when one of the two has more than half, or they think better of each other', () => {
    const { w, me, other, h } = halves({ leads: 'me' });
    hates(w, other);
    stepPartnersDay(w);
    transferShares(w, h, other, me, 1);
    stepPartnersDay(w);
    expect([w.companies[h]!.holding!.blockedSince, voiceOf(w, h)]).toEqual([null, me]);
    expect(w.news.at(-1)).toMatchObject({ kind: 'holdingBlocked', data: { on: 0 } });
    transferShares(w, h, me, other, 1);
    stepPartnersDay(w);
    expect(w.companies[h]!.holding!.blockedSince).toBe(w.day);
    for (let i = 0; i < 6; i++) note(w, other, me, 'event', undefined, { weight: 60, cardId: 'nuovaAmicizia' });
    stepPartnersDay(w);
    expect(w.companies[h]!.holding!.blockedSince).toBeNull();
  });

  it('the player who is the other half stops it by voting against who leads', () => {
    const { w, me, other, h } = halves();
    stepPartnersDay(w);
    expect([w.companies[h]!.holding!.blockedSince, voiceOf(w, h)]).toEqual([null, other]);
    const m = openMotion(w, h, 'seekSale', other);
    m.votes = { [me]: 'no', [other]: 'yes' };
    stepPartnersDay(w);
    expect(isAgainstLeader(w, w.companies[h]!, me)).toBe(true);
    expect(w.companies[h]!.holding!.blockedSince).toBe(w.day);
  });

  it('more than half against who leads is no quarrel: they ask for another', () => {
    const { w, other, h } = halves({ leads: 'me' });
    const third = mkPerson(w).id;
    transferShares(w, h, w.playerId!, third, 1_000);
    for (const id of [other, third]) hates(w, id);
    transferShares(w, h, other, third, 2_000);
    stepPartnersDay(w);
    expect(w.companies[h]!.holding!.blockedSince).toBeNull();
  });
});

describe('investors in it', () => {
  it('without a dividend for three years they are against who leads, and ask for another', () => {
    const { w, other, h } = halves({ leads: 'me' });
    const c = w.companies[h]!;
    const fund = mkFund(w, { kind: 'pe' }).id;
    // Who leads it has the largest part, and decides.
    transferShares(w, h, other, fund, 2_000);
    Object.assign(w, { heldSince: { ...w.heldSince, [`${fund}:${h}`]: addYears(w.day, -4) } });
    c.foundedDay = addYears(w.day, -5);
    c.holding!.lastPaidOut = null;
    expect(isAgainstLeader(w, c, fund)).toBe(true);
    c.holding!.lastPaidOut = addYears(w.day, -2);
    expect(isAgainstLeader(w, c, fund)).toBe(false);
    c.holding!.lastPaidOut = addYears(w.day, -4);
    const asked = () => pendingMotions(w, h).filter(({ kind }) => kind === 'replaceCeo');
    for (let day = 0; day < 95 && asked().length === 0; day++) advanceDay(w);
    expect(asked()).toMatchObject([{ proposerId: fund }]);
  });

  it('nobody enters above the price less the discount', () => {
    let entered = 0;
    for (let seed = 0; seed < 40; seed++) {
      const { w, me, h } = halves({ leads: 'me' });
      w.seed = seed;
      transferShares(w, h, Number(Object.keys(w.companies[h]!.shares).find((id) => Number(id) !== me)), me, 4_000);
      const funds = Array.from({ length: 8 }, () => {
        const id = mkFund(w, { kind: 'pe' }).id;
        transfer(w, WORLD, id, 100_000_000_00, 'seed');
        mkInvestor(w, id, { stages: ['growth', 'mature'] });
        return id;
      });
      // One who backs young companies, and never comes.
      const angel = mkPerson(w).id;
      transfer(w, WORLD, angel, 100_000_000_00, 'seed');
      mkInvestor(w, angel, { stages: ['idea', 'seed', 'early'] });
      const c = w.companies[h]!;
      const at = Math.max(1, Math.floor((aiEstimateValue(w, me, h) / c.sharesOutstanding) * (0.5 + hash01(seed, 1))));
      const asked = applyCommand(w, { c: 'askRound', companyId: h, targetAmount: 1_000_000_00, pricePerShare: at });
      if (!asked.ok) continue;
      for (const m of pendingMotions(w, h)) m.votes = {};
      const round = Object.values(w.rounds).find(({ companyId }) => companyId === h);
      if (round === undefined) continue;
      for (let day = 0; day < 40; day++) {
        w.day += 1;
        stepRoundsDay(w);
      }
      for (const id of [...funds, angel]) {
        const put = round.commitments[id];
        if (put === undefined) continue;
        entered += 1;
        expect(id).not.toBe(angel);
        expect(round.pricePerShare * c.sharesOutstanding).toBeLessThanOrEqual(aiEstimateValue(w, id, h) * 1.0001);
        expect(round.pricePerShare * c.sharesOutstanding).toBeLessThanOrEqual(throughValue(w, h, (one) => aiEstimateValue(w, id, one.id)));
      }
    }
    expect(entered).toBeGreaterThan(5);
  });
});

describe('more money of one’s own', () => {
  const put = (w: World, companyId: Id, amount: number) => applyCommand(w, { c: 'addOwnMoney', companyId, amount });

  it('whoever has more than half of it may put some in at any time: it is a cost of theirs, and may come back untaxed', () => {
    const { w, me, other, h } = halves({ leads: 'me' });
    expect(put(w, h, 1_000_000_00)).toEqual(refused('notMajority'));
    transferShares(w, h, other, me, 1);
    const c = w.companies[h]!;
    const before = { cash: balance(w, h), paidIn: c.holding!.paidIn, theirs: (all(w, other, h) / c.sharesOutstanding) * publicWorth(w, c) };
    expect(put(w, h, 1_000_000_00)).toEqual(OK);
    const paid = balance(w, h) - before.cash;
    expect(paid).toBeGreaterThan(900_000_00);
    expect([c.holding!.paidIn - before.paidIn, w.player!.costBasis[h]]).toEqual([paid, paid]);
    // Nobody has their part made smaller cheaply: at the most that it may be worth, the other has no less than before.
    expect((all(w, other, h) / c.sharesOutstanding) * publicWorth(w, c)).toBeGreaterThanOrEqual(before.theirs * (1 - 1e-9));
    sound(w);
  });

  it('also through another holding of theirs; not without the money, for no share, nor while the others vote', () => {
    const { w, me, other, h } = halves({ leads: 'me' });
    const over = mkHolding(w, { ceoId: me, holders: [[me, 100]] }).id;
    transferShares(w, h, other, over, 1_000);
    expect(put(w, h, balance(w, me) + 1)).toEqual(refused('insufficientCash'));
    expect(put(w, h, 0)).toEqual(refused('invalidAmount'));
    expect(put(w, h, 1)).toEqual(refused('belowMinTicket'));
    const m = openMotion(w, h, 'liquidation', other);
    expect(put(w, h, 1_000_000_00)).toEqual(refused('voteOpen'));
    passed(w, m);
    expect(put(w, h, 1_000_000_00)).toEqual(OK);
    // One that is all theirs, and has nothing: at a cent a share.
    const bare = mkHolding(w, { ceoId: me, holders: [[me, 100]] }).id;
    expect(put(w, bare, 1_000_00)).toEqual(OK);
    expect(balance(w, bare)).toBe(1_000_00);
    sound(w);
  });
});

describe('asking somebody to join', () => {
  const family = () => {
    const s = halves({ leads: 'me' });
    const { w, me, h, works } = s;
    const sister = mkPerson(w, { familyId: w.persons[me]!.familyId }).id;
    setExtra(w.persons[sister]!, 'kin', { parents: [], partners: [], children: [] });
    setExtra(w.persons[me]!, 'kin', { ...kinOf(w, me), parents: [sister] });
    transferShares(w, h, s.other, me, 1_000);
    const shares = 2_000;
    transferShares(w, works[0]!, Number(Object.keys(w.companies[works[0]!]!.shares).find((id) => Number(id) !== h)), sister, shares);
    return { ...s, sister, shares };
  };
  const ask = (w: World, h: Id, personId: Id, companyId: Id, shares: number): Command => ({ c: 'askToJoin', holdingId: h, personId, companyId, shares, newShares: termsOf(w, h, companyId, shares, personId) });

  it('who thinks well of the player comes, on the terms they were shown, once the others in it agree', () => {
    const { w, h, works, sister, shares } = family();
    note(w, sister, w.playerId!, 'event', undefined, { weight: 95, cardId: 'nuovaAmicizia' });
    w.day = nextQuarterStart(w.day);
    const cmd = ask(w, h, sister, works[0]!, shares) as Extract<Command, { c: 'askToJoin' }>;
    expect(applyCommand(w, { ...cmd, newShares: cmd.newShares + 1 })).toEqual(refused('termsChanged'));
    expect(applyCommand(w, cmd)).toEqual(OK);
    const [m] = pendingMotions(w, h);
    expect(m).toMatchObject({ kind: 'reshape', payload: { fromId: sister, otherId: h, companyId: works[0] } });
    expect(all(w, sister, works[0]!)).toBe(shares);
  });

  it('who thinks badly of them, or would lose the company they lead, says no: and nothing is done', () => {
    const { w, h, works, sister, shares } = family();
    hates(w, sister);
    w.day = nextQuarterStart(w.day);
    const before = JSON.stringify([w.companies, w.cash]);
    expect(applyCommand(w, ask(w, h, sister, works[0]!, shares))).toEqual(refused('wontJoin'));
    // Asked again, the same.
    expect(applyCommand(w, ask(w, h, sister, works[0]!, shares))).toEqual(refused('wontJoin'));
    expect(JSON.stringify([w.companies, w.cash])).toBe(before);
  });

  it('they judge by what everybody can tell and by what they think of the player: what they know themself they do not give away (R216)', () => {
    for (const [weight, comes] of [[95, true], [0, false], [-90, false]] as const) {
      // She has shares of it, and reads its accounts to the cent; everybody else sees it now dearer, now cheaper than it is. By what she knows she would say now yes, now no.
      const answers = new Set(Array.from({ length: 40 }, (_, seed) => {
        const { w, h, works, sister, shares } = family();
        w.seed = seed;
        if (weight !== 0) note(w, sister, w.playerId!, 'event', undefined, { weight, cardId: 'nuovaAmicizia' });
        w.day = nextQuarterStart(w.day);
        return applyCommand(w, ask(w, h, sister, works[0]!, shares)).ok;
      }));
      expect([...answers], `${weight}`).toEqual([comes]);
    }
  });

  it('what they answer they answer all the quarter, whatever is done for them meanwhile, and a refusal leaves no trace', () => {
    const { w, me, h, works, sister, shares } = family();
    w.day = nextQuarterStart(w.day);
    const answer = () => {
      const before = JSON.stringify(w), result = applyCommand(w, ask(w, h, sister, works[0]!, shares));
      if (!result.ok) expect(JSON.stringify(w)).toBe(before);
      return result;
    };
    expect(answer()).toEqual(refused('wontJoin'));
    for (const days of [0, 1, 30, 50]) {
      w.day += days;
      note(w, sister, me, 'event', undefined, { weight: 60, cardId: 'nuovaAmicizia' });
      expect(answer()).toEqual(refused('wontJoin'));
      // Nor for a part of them, on the same terms.
      expect(applyCommand(w, ask(w, h, sister, works[0]!, 100))).toEqual(refused('wontJoin'));
    }
    w.day = nextQuarterStart(w.day);
    expect(answer()).toEqual(OK);
  });

  it('not a stranger with shares of something else, nor who has not so many', () => {
    const { w, me, h, works, sister, shares } = family();
    const stranger = mkPerson(w).id;
    const elsewhere = mkCompany(w, { ceoId: mkPerson(w).id, stage: 'growth', revenueM: 100_000_00 }).id;
    issueShares(w, elsewhere, stranger, 1_000);
    expect(applyCommand(w, ask(w, h, stranger, elsewhere, 100))).toEqual(refused('notAllowed'));
    expect(applyCommand(w, ask(w, h, sister, works[0]!, shares + 1))).toEqual(refused('insufficientShares'));
    expect(applyCommand(w, ask(w, h, me, works[0]!, 1))).toEqual(refused('notAllowed'));
  });
});

describe('one names a price, the other chooses', () => {
  const blocked = (o: Parameters<typeof halves>[0] = {}) => {
    const s = halves({ leads: 'me', ...o });
    hates(s.w, s.other);
    stepPartnersDay(s.w);
    expect(s.w.companies[s.h]!.holding!.blockedSince).toBe(s.w.day);
    return s;
  };

  it('who names the price cannot win by it: ten thousand of them, against who answers by what they think it is worth', () => {
    const { w: base, me, other, h } = blocked({ companies: 3 });
    const worth = base.companies[h]!;
    let [sum, answered] = [0, 0];
    const truth = throughValue(base, h, (c) => marketValue(base, c)) / worth.sharesOutstanding;
    const w = structuredClone(base);
    for (let i = 0; i < 10_000; i++) {
      // Another world each time, as far as what the other thinks is concerned.
      w.seed = i;
      const price = Math.max(1, Math.round(truth * (0.5 + hash01(i, 1))));
      const { holding } = w.companies[h]!;
      Object.assign(holding!, { buyout: { byId: me, toId: other, pricePerShare: price, openedDay: w.day, until: w.day + 30 }, lastBuyout: w.day });
      const how = answerFor(w, w.companies[h]!);
      if (how !== 'sell' && how !== 'buy') continue;
      answered += 1;
      // The namer buys at the price what the other sells, or sells at it.
      sum += (how === 'sell' ? truth - price : price - truth) / truth;
    }
    expect(answered).toBeGreaterThan(5_000);
    expect(sum / answered).toBeLessThanOrEqual(0);
  }, 60_000);

  it('who has not the money to buy is not made to sell for little', () => {
    const { w, me, other, h } = blocked();
    transfer(w, other, WORLD, balance(w, other), 'costs');
    const { holding } = w.companies[h]!;
    const low = Math.floor(perShare(w, h) * 0.6);
    holding!.buyout = { byId: me, toId: other, pricePerShare: low, openedDay: w.day, until: w.day + 30 };
    expect(answerFor(w, w.companies[h]!)).toBe('noMoney');
    // At what anybody can tell it is worth, or a little below, they do.
    const least = sellsFrom(w, w.companies[h]!);
    expect(least / (publicWorth(w, w.companies[h]!) / w.companies[h]!.sharesOutstanding)).toBeCloseTo(0.97, 2);
    for (const price of [least, least - 1]) {
      holding!.buyout = { ...holding!.buyout!, pricePerShare: price };
      expect(answerFor(w, w.companies[h]!) === 'sell', String(price)).toBe(price === least);
    }
  });

  it('a price never ends in silence: the player is told who chose what, or why nothing came of it, and may name another in three months', () => {
    const { w, other, h } = blocked();
    transfer(w, other, WORLD, balance(w, other), 'costs');
    const { holding } = w.companies[h]!, told = () => w.news.at(-1)!;
    expect(applyCommand(w, names(h, Math.floor(perShare(w, h) * 0.5)))).toEqual(OK);
    for (let day = 0; day < 30 && holding!.buyout !== null; day++) {
      w.day += 1;
      stepPartnersDay(w);
    }
    expect(told()).toMatchObject({ kind: 'buyoutNamed', companyId: h, concernsPlayer: true, data: { how: 'noMoney', mine: 1, otherId: other } });
    const said = w.day;
    w.day = said + 89;
    expect(applyCommand(w, names(h, 100))).toEqual(refused('namedLately'));
    w.day = said + 90;
    expect(applyCommand(w, names(h, sellsFrom(w, w.companies[h]!) + 1))).toEqual(OK);
    // The answer is a yes; but by then the player has spent the money.
    transfer(w, w.playerId!, WORLD, balance(w, w.playerId!), 'costs');
    for (let day = 0; day < 30 && holding!.buyout !== null; day++) {
      w.day += 1;
      stepPartnersDay(w);
    }
    expect(told().data).toMatchObject({ how: 'youShort', mine: 1 });
    // One that is named to them, and that they leave without an answer.
    holding!.buyout = { byId: other, toId: w.playerId!, pricePerShare: 100, openedDay: w.day, until: w.day + 2 };
    w.day += 2;
    stepPartnersDay(w);
    expect([holding!.buyout, told().data]).toMatchObject([null, { how: 'late', mine: 0 }]);
  });

  it('it is carried out at that price, whichever the other chooses, and the group goes on', () => {
    for (const factor of [0.3, 3]) {
      const { w, me, other, h } = blocked();
      const price = Math.max(1, Math.floor(perShare(w, h) * factor));
      expect(applyCommand(w, names(h, price))).toEqual(OK);
      expect(w.companies[h]!.holding!.buyout).toMatchObject({ byId: me, toId: other, pricePerShare: price, until: w.day + 30 });
      expect(w.news.at(-1)).toMatchObject({ kind: 'buyoutNamed', companyId: h });
      const theirs = balance(w, other);
      for (let day = 0; day < 30 && w.companies[h]!.holding!.buyout !== null; day++) {
        w.day += 1;
        stepPartnersDay(w);
      }
      // Dear, and they sell; cheap, and they buy.
      expect([all(w, me, h), all(w, other, h)]).toEqual(factor > 1 ? [10_000, 0] : [0, 10_000]);
      expect(balance(w, other)).toBe(theirs + (factor > 1 ? 1 : -1) * 5_000 * price);
      expect(voiceOf(w, h)).toBe(factor > 1 ? me : other);
      expect(w.companies[h]!.holding!.blockedSince).toBeNull();
      sound(w);
    }
  });

  it('once every three months, only where nobody decides, and only with the money to buy', () => {
    const { w, me, other, h } = blocked();
    expect(applyCommand(w, names(h, 0))).toEqual(refused('invalidAmount'));
    expect(applyCommand(w, names(h, 1_000_000_00_00))).toEqual(refused('insufficientCash'));
    expect(applyCommand(w, names(h, 100))).toEqual(OK);
    expect(applyCommand(w, names(h, 100))).toEqual(refused('alreadyOpen'));
    w.companies[h]!.holding!.buyout = null;
    expect(applyCommand(w, names(h, 100))).toEqual(refused('namedLately'));
    const free = mkHolding(w, { ceoId: me, holders: [[me, 60], [other, 40]] }).id;
    expect(applyCommand(w, names(free, 100))).toEqual(refused('notAllowed'));
    const mine = mkHolding(w, { ceoId: me, holders: [[me, 60]] }).id;
    expect(applyCommand(w, names(mine, 100))).toEqual(refused('nobodyElse'));
  });

  it('whoever is run by the game names one a year at most, though the player may every few months', () => {
    const w = withPlayer('large'), me = w.playerId!, other = mkPerson(w).id;
    const c = mkCompany(w, { stage: 'mature', listed: true, price: 100_00, ceoId: mkPerson(w).id, foundedDay: w.day - 5_000 });
    issueShares(w, c.id, me, 1_000_000);
    const h = mkHolding(w, { ceoId: me, holders: [[me, 500_000], [other, 500_000]], owns: [[c.id, 1]] });
    transfer(w, WORLD, other, 1_000_000_000_00, 'seed');
    h.holding.blockedSince = w.day - 100;
    syncBoard(w, h);
    for (const [ago, isNamed] of [[91, false], [364, false], [365, true]] as const) {
      Object.assign(h.holding, { buyout: null, lastBuyout: w.day - ago });
      stepHoldingsQuarter(w);
      expect(h.holding.buyout !== null, `${ago}`).toBe(isNamed);
    }
  });

  it('the player answers what is named to them, and nobody else', () => {
    const { w, me, other, h } = blocked();
    const { holding } = w.companies[h]!;
    expect(applyCommand(w, { c: 'answerBuyout', holdingId: h, how: 'buy' })).toEqual(refused('notFound'));
    holding!.buyout = { byId: other, toId: me, pricePerShare: 100, openedDay: w.day, until: w.day + 30 };
    expect(applyCommand(w, { c: 'answerBuyout', holdingId: h, how: 'both' as 'buy' })).toEqual(refused('notAllowed'));
    expect(applyCommand(w, { c: 'answerBuyout', holdingId: h, how: 'buy' })).toEqual(OK);
    expect([all(w, me, h), all(w, other, h), holding!.buyout]).toEqual([10_000, 0, null]);
    expect(w.companies[h]!.holding!.blockedSince).toBeNull();
    sound(w);
  });

  it('it is gone the day either of them has no more shares, or is dead, or it has waited its days', () => {
    const { w, me, other, h } = blocked();
    const set = () => (w.companies[h]!.holding!.buyout = { byId: other, toId: me, pricePerShare: 100, openedDay: w.day, until: w.day + 30 });
    set();
    w.day += 30;
    stepPartnersDay(w);
    expect(w.companies[h]!.holding!.buyout).toBeNull();
    set();
    const heir = mkPerson(w).id;
    transferShares(w, h, other, heir, 5_000);
    stepPartnersDay(w);
    expect(w.companies[h]!.holding!.buyout).toBeNull();
    transferShares(w, h, heir, other, 5_000);
    set();
    w.persons[other]!.deathDay = w.day;
    buryDead(w, other);
    advanceDay(w);
    expect(w.companies[h]!.holding!.buyout).toBeNull();
  });
});

describe('on the market', () => {
  /** A holding large and old enough, with two companies, one of them listed. */
  function large({ years = 4 } = {}) {
    const w = withPlayer('large');
    const me = w.playerId!;
    const works = [1, 2].map((n) => {
      const c = mkCompany(w, { stage: 'mature', listed: true, price: 100_00 * n, ceoId: mkPerson(w).id, foundedDay: w.day - 5_000 });
      issueShares(w, c.id, me, 2_000_000);
      return c.id;
    });
    const h = mkHolding(w, { ceoId: me, holders: [[me, 1_000_000]], owns: works.map((id) => [id, 1]), cash: 10_000_000_00 }).id;
    w.companies[h]!.foundedDay = addYears(w.day, -years);
    return { w, me, works, h };
  }

  it('what it takes, each by itself', () => {
    expect(mayList(large().w, large().w.companies[2_000_000_000]!)).toBeNull();
    const young = large({ years: 2 });
    expect(mayList(young.w, young.w.companies[young.h]!)).toBe('tooYoung');
    const small = large();
    for (const id of small.works) small.w.companies[id]!.price = 1_00;
    expect(mayList(small.w, small.w.companies[small.h]!)).toBe('tooSmall');
    const few = large();
    transferShares(few.w, few.works[0]!, few.h, few.me, 2_000_000);
    expect(mayList(few.w, few.w.companies[few.h]!)).toBe('tooFewCompanies');
    const busy = large();
    expect(applyCommand(busy.w, { c: 'askShareholders', companyId: busy.h, kind: 'ipo' })).toEqual(OK);
    expect(pendingMotions(busy.w, busy.h)).toMatchObject([{ kind: 'ipo', threshold: 'twoThirds' }]);
  });

  it('a quarter of it goes to the public, at its price less the discount, and the money to the holding', () => {
    const { w, me, h } = large();
    const c = w.companies[h]!;
    const [through, less, cash] = [throughValue(w, h, (one) => marketValue(w, one)), discountOf(w, c), balance(w, h)];
    executeIpo(w, h);
    expect(c.shares[PUBLIC]! / c.sharesOutstanding).toBeCloseTo(0.25, 5);
    expect([c.listed, c.holding!.listedOn]).toEqual([true, w.day]);
    expect(c.price! * c.shares[me]!).toBeLessThanOrEqual(through);
    expect((c.price! * c.shares[me]!) / through).toBeCloseTo(1 - less, 2);
    expect(balance(w, h) - cash).toBe(c.price! * c.shares[PUBLIC]!);
    sound(w);
  });

  it('two in a line are listed, not three; and the second not before two years', () => {
    const { w, me, h } = large();
    executeIpo(w, h);
    const above = [h];
    for (let level = 0; level < 2; level++) {
      const under = above[0]!;
      const more = mkCompany(w, { stage: 'mature', listed: true, price: 200_00, ceoId: mkPerson(w).id }).id;
      issueShares(w, more, me, 1_000_000);
      const id = mkHolding(w, { ceoId: me, holders: [[me, 1_000_000]], owns: [[under, 0.6], [more, 1]] }).id;
      w.companies[id]!.foundedDay = addYears(w.day, -9);
      above.unshift(id);
    }
    const [top, middle] = above as [Id, Id, Id];
    expect(mayList(w, w.companies[middle]!)).toBe('listedLately');
    w.companies[h]!.holding!.listedOn = addYears(w.day, -2);
    expect(mayList(w, w.companies[middle]!)).toBeNull();
    executeIpo(w, middle);
    w.companies[middle]!.holding!.listedOn = addYears(w.day, -2);
    expect(mayList(w, w.companies[top]!)).toBe('tooManyListed');
  });

  it('a listed holding is never dearer than what it owns, in twenty years, and most days cheaper by about its discount', () => {
    const w = smallWorld(4_601, 0.05);
    const owners = w.companyIds.filter((id) => w.companies[id]!.listed || w.companies[id]!.stage === 'mature').slice(0, 6);
    const head = mkPerson(w).id;
    const listed = [0, 1].map((n) => {
      const c = mkHolding(w, { ceoId: head, holders: [[head, 7_500_000], [PUBLIC, 2_500_000]], owns: owners.filter((_, i) => i % 2 === n).map((id) => [id, 0.6]), cash: 100_000_000_00 });
      Object.assign(c, { listed: true, price: Math.max(1, Math.floor((0.85 * throughValue(w, c.id, (one) => marketValue(w, one))) / c.sharesOutstanding)) });
      c.holding.listedOn = w.day;
      return c.id;
    });
    const parts: number[] = [];
    for (let day = 0; day < 20 * 365; day++) {
      advanceDay(w);
      for (const id of listed) {
        const c = w.companies[id];
        if (c === undefined || !c.listed || c.price === null) continue;
        const through = throughValue(w, id, (one) => marketValue(w, one));
        if (day % 7 === 0) {
          stepHoldingPricesDay(w);
          if (c.price > 1) expect(c.price * c.sharesOutstanding, `day ${day}`).toBeLessThanOrEqual(throughValue(w, id, (one) => marketValue(w, one)) + 1);
          parts.push((c.price * c.sharesOutstanding) / through);
        }
      }
    }
    expect(parts.length).toBeGreaterThan(300);
    const middle = [...parts].sort((a, b) => a - b)[parts.length >> 1]!;
    expect(middle).toBeGreaterThan(0.55);
    expect(middle).toBeLessThan(0.95);
  }, 300_000);

  it('its price takes nothing from the generator of the world', () => {
    const { w, h } = large();
    executeIpo(w, h);
    const rng = JSON.stringify(w.rng), id = w.nextId;
    for (let day = 0; day < 50; day++) {
      w.day += 1;
      stepHoldingPricesDay(w);
    }
    expect([JSON.stringify(w.rng), w.nextId]).toEqual([rng, id]);
    expect(companiesOf(w, h)).toHaveLength(2);
  });
});

it('what they agreed to is carried out for who was asked to join', () => {
  const { w, me, other, h, works } = halves({ leads: 'me' });
  const third = mkPerson(w).id;
  transferShares(w, works[0]!, Number(Object.keys(w.companies[works[0]!]!.shares).find((id) => Number(id) !== h)), third, 1_000);
  note(w, third, me, 'event', undefined, { weight: 95, cardId: 'nuovaAmicizia' });
  syncBoards(w);
  w.day = nextQuarterStart(w.day);
  const newShares = termsOf(w, h, works[0]!, 1_000, third);
  expect(applyCommand(w, { c: 'askToJoin', holdingId: h, personId: third, companyId: works[0]!, shares: 1_000, newShares })).toEqual(OK);
  expect(all(w, h, works[0]!)).toBe(6_000);
  settleReshape(w, passed(w, pendingMotions(w, h).find(({ kind }) => kind === 'reshape')!));
  expect([all(w, third, h), all(w, h, works[0]!)]).toEqual([newShares, 7_000]);
  expect(all(w, other, h)).toBe(5_000);
  sound(w);
});

it('whoever is voted out of the lead of a holding and has no time for the seat they keep there leaves it', () => {
  const { w, other, works, h } = halves({ companies: 1 });
  const c = w.companies[h]!;
  c.stage = 'growth';
  // Somebody who was not there when it was founded: a board is for them.
  w.day += 400;
  transferShares(w, h, w.playerId!, mkPerson(w).id, 1_000);
  syncBoard(w, c);
  const sits = () => rolesOf(w, other).some(({ companyId, kind }) => companyId === h && kind === 'director');
  // They lead a company besides, which takes all the time they have: the seat costs nothing while they lead the holding too.
  w.pack.params.team.attentionLimit = 1_000;
  appointCeo(w, w.companies[works[0]!]!, other, 'founded');
  w.pack.params.team.attentionLimit = attentionOf(w, other);
  expect(sits()).toBe(true);
  appointCeo(w, c, w.playerId!, 'dismissed');
  expect(sits()).toBe(false);
  expect(attentionOf(w, other)).toBeLessThanOrEqual(w.pack.params.team.attentionLimit);
  expect(w.companies[works[0]!]!.ceoId).toBe(other);
});
