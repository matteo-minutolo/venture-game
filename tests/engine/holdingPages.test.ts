/** What the pages of a holding promise before something is done, against what is then done: a dividend, one born under another, going public, the tax on a sale, and who founded it. */
import { describe, expect, it } from 'vitest';
import { syncBoards } from '../../src/engine/board';
import { isoFromDay, ymd } from '../../src/engine/calendar';
import { saleRate } from '../../src/engine/books';
import { companiesOf, issueShares, transferShares } from '../../src/engine/captable';
import { appointCeo } from '../../src/engine/team';
import { publicWorth } from '../../src/engine/fairPrice';
import { previewOf } from '../../src/engine/groupPreview';
import { holdingCostsM } from '../../src/engine/holdings';
import { checkInvariants } from '../../src/engine/invariants';
import { balance, transfer } from '../../src/engine/ledger';
import { executeIpo } from '../../src/engine/listed';
import { applyCommand } from '../../src/engine/player';
import { advanceDay } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Id, World } from '../../src/engine/types';
import { actingView, companyView, foundersOf, groupPreviewView, groupsView, holdingTermsView, payOutView, viaView } from '../../src/engine/views';
import { mkEarning, mkHolding, mkPerson, withPlayer } from './helpers';

/** With all of some companies, and a holding over them; time enough has gone by for its own founding to be of another day. */
function start(works = 3) {
  const w = withPlayer('large'), me = w.playerId!;
  transfer(w, WORLD, me, 5_000_000_000, 'seed');
  const ids = Array.from({ length: works }, (_, i) => {
    const c = mkEarning(w, (i + 1) * 100_000_00);
    c.foundedDay = w.day - 4_000;
    issueShares(w, c.id, me, 10_000);
    w.heldSince[`${me}:${c.id}`] = c.foundedDay;
    w.player!.costBasis[c.id] = 100_000_00;
    w.player!.costDay[c.id] = w.day - 900;
    return c.id;
  });
  syncBoards(w);
  const found = (name: string, shares: Id[], under?: Id): Id => {
    const result = applyCommand(w, { c: 'foundHolding', name, capital: 100_000_00, shares: shares.map((id) => [id, w.companies[id]!.shares[under ?? me]!]), logo: null, ...(under !== undefined && { under }) });
    expect(result).toMatchObject({ ok: true });
    return w.holdingIds.at(-1)!;
  };
  return { w, me, ids, found };
}
const taxOf = (w: World, id: Id) => (id === w.playerId ? w.player!.taxPaidTotal : w.companies[id]!.holding!.taxPaid);

describe('a holding born under another', () => {
  it('has what the other gave it, and is all of that one', () => {
    const { w, me, ids, found } = start(), top = found('Bruni Holding', ids);
    const terms = holdingTermsView(w, me, top)!;
    expect(terms.mother).toEqual({ id: top, name: 'Bruni Holding', isShared: false });
    // The one it goes under is never offered, and what is in it is.
    expect(terms.companies.map(({ companyId }) => companyId).sort()).toEqual([...ids].sort());
    const before = balance(w, me), sub = found('Bruni Tecnica', ids.slice(0, 2), top);
    expect(before - balance(w, me)).toBe(terms.cost + 100_000_00);
    expect([companiesOf(w, sub).sort(), companiesOf(w, top).sort()]).toEqual([ids.slice(0, 2), [ids[2]!, sub]]);
    expect(Object.keys(w.companies[sub]!.shares).map(Number)).toEqual([top]);
    expect(groupsView(w, me).map(({ rootId }) => rootId)).toEqual([top]);
    expect(viaView(w, me).find(({ holdingId }) => holdingId === sub)!.boardFrom).toBeNull();
    // What its companies had cost went along, and nobody was taxed.
    expect(w.companies[sub]!.holding!.books.costBasis[ids[0]!]).toBe(100_000_00);
    expect([taxOf(w, me), taxOf(w, top)]).toEqual([0, 0]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('is refused under one of others, one shared, or one too far down, and nothing is spent', () => {
    const { w, me, ids, found } = start(), top = found('Bruni Holding', ids.slice(0, 1));
    const ask = (under: Id, shares: [Id, number][] = []) => applyCommand(w, { c: 'foundHolding', name: 'Prova', capital: 100_000_00, shares, logo: null, under });
    const cash = balance(w, me);
    expect(ask(mkHolding(w, { ceoId: mkPerson(w).id, holders: [[mkPerson(w).id, 100]] }).id)).toEqual({ ok: false, error: 'notInCharge' });
    expect(ask(ids[0]!)).toEqual({ ok: false, error: 'notAHolding' });
    // Those shares are the player's, and not of the one above.
    expect(ask(top, [[ids[1]!, 10_000]]).ok).toBe(false);
    const shared = mkHolding(w, { ceoId: me, holders: [[me, 700_000], [mkPerson(w).id, 300_000]] }).id;
    expect(ask(shared)).toEqual({ ok: false, error: 'notAllowed' });
    expect(holdingTermsView(w, me, shared)).toMatchObject({ mother: { isShared: true }, companies: [] });
    expect(balance(w, me)).toBe(cash);
    let last = top;
    for (const name of ['Due', 'Tre', 'Quattro', 'Cinque']) last = found(name, [], last);
    expect(ask(last)).toEqual({ ok: false, error: 'tooManyLevels' });
  });
});

describe('who founded it', () => {
  it('has a name whoever it is, on the page of every company and holding', () => {
    const { w, me, ids, found } = start(), top = found('Bruni Holding', ids), sub = found('Bruni Tecnica', ids.slice(0, 1), top);
    // One that was there on the day founded it; one that came later was given the shares of who did.
    expect(foundersOf(w, w.companies[sub]!)).toEqual([{ id: top, name: 'Bruni Holding', kind: 'company' }]);
    for (const id of [top, ids[0]!, ids[2]!]) expect(foundersOf(w, w.companies[id]!), String(id)).toEqual([{ id: me, name: 'Anna Bruni', kind: 'person' }]);
    for (const id of [...w.companyIds, ...w.holdingIds]) for (const { name } of companyView(w, me, id).founders) expect(name).toMatch(/\S/);
  });
});

describe('a dividend of a holding', () => {
  it('is what was shown, tax and all, for each part that may be asked for', () => {
    for (const payout of [0.25, 0.5, 1]) for (const under of [false, true]) {
      const { w, me, ids, found } = start(), top = found('Bruni Holding', ids), c = under ? found('Bruni Tecnica', [], top) : top;
      // More than was put in, so that a part of it is a profit; and a loss in the year, which says nothing of what it has.
      transfer(w, WORLD, c, 58_200_000_00, 'seed');
      w.companies[c]!.history = [];
      const shown = payOutView(w, me, c, payout)!, holder = under ? top : me, before = { cash: balance(w, holder), tax: taxOf(w, holder), its: balance(w, c) };
      expect(shown.to.map(({ id, isMe }) => [id, isMe])).toEqual([[holder, !under]]);
      expect(applyCommand(w, { c: 'askDividend', companyId: c, payout })).toEqual({ ok: true });
      expect(shown.to[0]).toMatchObject({ net: balance(w, holder) - before.cash, tax: taxOf(w, holder) - before.tax, gross: shown.total });
      expect([shown.total, shown.keeps]).toEqual([before.its - balance(w, c), balance(w, c)]);
      expect(shown.to[0]!.tax).toBeGreaterThan(0);
      // Once a year: there is nothing more to offer.
      expect(payOutView(w, me, c, payout)).toBeNull();
    }
  });

  it('is offered to nobody where there is nothing to pay, nor to who may not read its accounts', () => {
    const { w, me, ids, found } = start(), top = found('Bruni Holding', ids);
    transfer(w, top, WORLD, balance(w, top) - 1_000_00, 'costs');
    expect([payOutView(w, me, top, 1), companyView(w, me, top).mandate!.dividend]).toEqual([null, 'noCash']);
    const other = mkHolding(w, { ceoId: mkPerson(w).id, holders: [[mkPerson(w).id, 100]], cash: 10_000_000_00 }).id;
    expect(payOutView(w, me, other, 1)).toBeNull();
  });
});

describe('what is said beforehand', () => {
  it('of going public is what comes of it', () => {
    const { w, me, ids, found } = start(), top = found('Bruni Holding', ids);
    const said = companyView(w, me, top).holding!.ifListed!;
    expect(said).toMatchObject({ float: 0.25, before: 1, staysMine: true, hasPrivate: true });
    executeIpo(w, top);
    const page = companyView(w, me, top);
    expect(page.row!.myStake).toBeCloseTo(said.after, 4);
    // There is no way back while there are private companies in it.
    expect([page.holding!.ifListed, page.holding!.deeds.dissolve, page.holding!.isMine]).toEqual([null, 'hasPrivate', true]);
  });

  it('of the tax on a sale is the day from which it is less, and why', () => {
    const { w, me, ids, found } = start(), top = found('Bruni Holding', ids), { books } = w.companies[top]!.holding!;
    const taxNow = (id: Id) => actingView(w, me, id, top)!.saleTax, day = w.day;
    books.costDay[ids[0]!] = day - 300;
    books.costDay[ids[1]!] = day - 365;
    transferShares(w, ids[2]!, top, mkPerson(w).id, 9_500);
    expect([ids[0]!, ids[1]!, ids[2]!].map((id) => taxNow(id).why)).toEqual(['young', 'lasting', 'small']);
    expect([taxNow(ids[1]!).fromIso, taxNow(ids[2]!).fromIso]).toEqual([null, null]);
    w.day = day + 64;
    expect(saleRate(w, top, ids[0]!)).toBe(0.26);
    w.day = day + 65;
    expect([saleRate(w, top, ids[0]!), taxNow(ids[0]!).why]).toEqual([0.012, 'lasting']);
  });

  it('of uniting two never names one that is above or under it, and names the one above for dissolving', () => {
    const { w, me, ids, found } = start(), top = found('Bruni Holding', ids), sub = found('Bruni Tecnica', [], top), other = found('Bruni Casa', []);
    const page = (id: Id) => companyView(w, me, id).holding!;
    expect(page(sub).mergeWith.map(({ holdingId }) => holdingId)).toEqual([other]);
    expect(page(sub).over).toEqual([{ holdingId: top, name: 'Bruni Holding' }]);
    expect(page(top).mergeWith.map(({ holdingId }) => holdingId)).toEqual([other]);
  });
});

describe('letting somebody in, and leaving', () => {
  /** A holding with a small thing in it, and somebody with much of that same thing. */
  const withGuest = () => {
    const { w, me, ids, found } = start(), [a] = ids as [Id], guest = mkPerson(w).id, top = found('Bruni Holding', ids.slice(0, 1));
    transferShares(w, a, top, guest, 9_900);
    w.day += 1;
    return { w, me, a, top, guest };
  };

  it('says that the player would command no more, and that there would be others in it', () => {
    const { w, me, a, top, guest } = withGuest();
    const seen = groupPreviewView(w, me, { c: 'askToJoin', holdingId: top, personId: guest, companyId: a, shares: 9_900, newShares: 0 })!;
    const node = (views: typeof seen.before) => views.flatMap(({ nodes }) => nodes).find(({ id }) => id === top)!;
    expect(node(seen.before)).toMatchObject({ isMine: true, mine: 1 });
    expect(node(seen.after!)).toMatchObject({ isMine: false, decides: { id: guest } });
    expect(node(seen.after!).mine).toBeLessThan(0.5);
    expect(seen.opened).toEqual([{ holdingId: top, name: 'Bruni Holding', hasBoard: true }]);
    expect(seen.hands).toEqual([]);
  });

  it('says of them, and not of the player, that they have a post there and may not trade', () => {
    const { w, me, a, top, guest } = withGuest();
    appointCeo(w, w.companies[a]!, guest, 'founded');
    w.companies[a]!.listed = true;
    w.companies[a]!.price = 100;
    w.day += 60;
    const ask = { c: 'askToJoin', holdingId: top, personId: guest, companyId: a, shares: 9_900, newShares: 0 } as const;
    expect(previewOf(w, me, ask).block).toBe('partnerBarred');
    expect(applyCommand(w, ask)).toEqual({ ok: false, error: 'partnerBarred' });
  });

  it('says what comes into the hands of who leaves with a branch', () => {
    const { w, me, ids, found } = start(), top = found('Bruni Holding', ids);
    transferShares(w, top, me, mkPerson(w).id, 300_000);
    const cmd = { c: 'takeBranch', holdingId: top, subId: ids[0]!, shares: 100_000 } as const, seen = groupPreviewView(w, me, cmd)!;
    expect(seen.refusal).toBeNull();
    expect(seen.hands.find(({ companyId }) => companyId === ids[0])).toEqual({ companyId: ids[0], name: w.companies[ids[0]!]!.name, before: 0, after: seen.newShares, whole: 10_000, wholeAfter: 10_000 });
    expect(seen.hands.find(({ companyId }) => companyId === top)).toMatchObject({ before: 700_000, after: 600_000, whole: 1_000_000, wholeAfter: 900_000 });
  });
});

describe('a holding short of money', () => {
  /** Month after month, as far as holdings go. */
  const toMonthStart = (w: World) => { do advanceDay(w); while (ymd(w.day).d !== 1); };
  const told = (w: World, id: Id) => w.news.filter(({ kind, companyId }) => kind === 'shortOfCash' && companyId === id);

  it('says it before, with the day on which it has to sell, and sells on that day and not before', () => {
    const { w, me, ids, found } = start(), top = found('Bruni Holding', ids.slice(0, 1)), costsM = holdingCostsM(w, 1);
    // The company itself has enough to go on.
    transfer(w, WORLD, ids[0]!, 100_000_000_00, 'seed');
    transfer(w, top, WORLD, balance(w, top) - Math.round(7.5 * costsM), 'costs');
    expect(companyView(w, me, top).holding!.red).toBeNull();
    toMonthStart(w);
    toMonthStart(w);
    const red = companyView(w, me, top).holding!.red!;
    expect(red).toMatchObject({ sells: true, owed: 0, forYear: 12 * costsM - balance(w, top) });
    expect(told(w, top)).toMatchObject([{ concernsPlayer: true, data: { holding: 'sells' } }]);
    expect(isoFromDay(Number(told(w, top)[0]!.data.until))).toBe(red.dayIso);
    const has = () => w.companies[ids[0]!]!.shares[top], before = has();
    while (isoFromDay(w.day + 1) < red.dayIso) advanceDay(w);
    // Once a quarter, and in the last month again.
    expect([balance(w, top) >= 0, has(), told(w, top).length]).toEqual([true, before, 3]);
    expect(told(w, top).every(({ data }) => isoFromDay(Number(data.until)) === red.dayIso)).toBe(true);
    toMonthStart(w);
    expect(isoFromDay(w.day)).toBe(red.dayIso);
    expect(has()).toBeLessThan(before!);
  });

  it('says of an empty one the day on which it fails', () => {
    const { w, me, found } = start(1), top = found('Casa Bruni', []);
    transfer(w, top, WORLD, balance(w, top) - Math.round(6.5 * holdingCostsM(w, 0)), 'costs');
    toMonthStart(w);
    const { dayIso, sells } = companyView(w, me, top).holding!.red!;
    expect([sells, told(w, top)[0]!.data.holding]).toEqual([false, 'fails']);
    while (w.companies[top] !== undefined) toMonthStart(w);
    expect(isoFromDay(w.day)).toBe(dayIso);
  });

  it('says nothing of one of others, nor of one with money enough', () => {
    const { w, ids, found } = start(), top = found('Bruni Holding', ids), other = mkHolding(w, { ceoId: mkPerson(w).id, holders: [[mkPerson(w).id, 100]] }).id;
    toMonthStart(w);
    expect([told(w, top), told(w, other)]).toEqual([[], []]);
    expect(companyView(w, w.playerId!, other).holding!.red).toBeNull();
  });
});

describe('small things that a real game has shown', () => {
  it('one with little in it does not end up with hundreds of millions of shares when its only holder brings more', () => {
    const { w, ids, found } = start(), top = found('Bruni Holding', ids), sub = found('Bruni Tecnica', ids.slice(0, 2), top);
    expect(w.companies[sub]!.sharesOutstanding).toBeLessThanOrEqual(4_000_000);
    expect(publicWorth(w, w.companies[sub]!) / w.companies[sub]!.sharesOutstanding).toBeGreaterThan(1_00);
  });

  it('what a holding sells is on its own page too', () => {
    const { w, me, ids, found } = start(), top = found('Bruni Holding', ids);
    w.news.push({ id: 999_999, day: w.day, kind: 'playerTrade', companyId: ids[0]!, personId: null, data: { side: 'sell', shares: 10, pricePerShare: 100, viaId: top }, concernsPlayer: true });
    for (const id of [top, ids[0]!]) expect(companyView(w, me, id).news[0], String(id)).toMatchObject({ kind: 'playerTrade', companyId: ids[0] });
  });

  it('to dissolve one in good health costs no fame', () => {
    const { w, me, ids, found } = start(), top = found('Bruni Holding', ids), before = w.persons[me]!.repIndustry;
    expect(applyCommand(w, { c: 'dissolveHolding', holdingId: top })).toEqual({ ok: true });
    expect(w.persons[me]!.repIndustry).toBe(before);
    expect(w.news.at(-2)?.data.marks).toBeUndefined();
  });
});
