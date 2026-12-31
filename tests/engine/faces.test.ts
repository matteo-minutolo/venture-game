/** Who lends their face to a company: who would pay the player, who is paid by a company of theirs, for how much and why not; and the ways in which it is not to be a way to take money out of one's own companies (plan of layer 5, Task 4). */
import { describe, expect, it } from 'vitest';
import { agreedWith, bargainRules, beginTalks, likelyOf, mindOf, talksOf } from '../../src/engine/bargain';
import { note, setTie } from '../../src/engine/bonds';
import { meet } from '../../src/engine/careers';
import { addMonths, isoFromDay } from '../../src/engine/calendar';
import { issueShares, transferShares } from '../../src/engine/captable';
import { asksOf, beliefOf, clashOf, facedBy, facesOf, faceAnswer, faceMarket, faceMatter, faceWorth, fitOf, gainOf, isVoted, leftFrom, moreFrom, nextFaceFrom, offersFor, ownMost, signFace, stillOffers } from '../../src/engine/faces';
import { leftOfSales, stepCompanyMonth } from '../../src/engine/financials';
import { checkInvariants } from '../../src/engine/invariants';
import { balance, transfer } from '../../src/engine/ledger';
import { stepLifeDay } from '../../src/engine/lifeEvents';
import { endCompany } from '../../src/engine/lifecycle';
import { applyCommand } from '../../src/engine/player';
import { taxOn } from '../../src/engine/playerBooks';
import { followersAt, partsOfMine, popularityGoal, popularityWith, publicSalesM, stepPublicMonth } from '../../src/engine/publicLife';
import { matterOf } from '../../src/engine/sought';
import { deserialize, serialize } from '../../src/engine/save';
import { passOn } from '../../src/engine/succession';
import { advanceDay, advanceDays, buryDead } from '../../src/engine/tick';
import { PUBLIC, WORLD } from '../../src/engine/types';
import type { Company, Id, World } from '../../src/engine/types';
import { annualProfit, annualRevenue } from '../../src/engine/valuation';
import { bargainView, companyFacesView, newsView, popularView, publicLifeView, soughtView } from '../../src/engine/views';
import { lifeCardViews } from '../../src/engine/views/life';
import { workToday } from '../../src/worker/alerts';
import { addFamily, mkEarning, mkHolding, mkPerson, passed, smallWorld, withPlayer } from './helpers';

const M = 1_000_000_00;
const sound = (w: World) => { expect(checkInvariants(w)).toEqual([]); expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w)); };
/** A small world with public life, in which the player shows themself and is followed by so many. */
function open(followers = 500_000, seed = 798): { w: World; me: Id } {
  const w = withPlayer('large', { world: smallWorld(seed, 0.05) }), me = w.playerId!;
  w.day += 1;
  w.pack.params.publicLife.reach = 'world';
  Object.assign(w.player!.publicLife, { presence: 'bold', followers });
  w.persons[me]!.repPublic = popularityWith(w.pack.params.publicLife, followers);
  return { w, me };
}
/** A grown company, with cash, that sells so much a year; of whoever leads it, but for what is given to others. */
function selling(w: World, sectorId: string, yearly: number, ceoId = mkPerson(w).id, change: Partial<Company> = {}): Company {
  const c = mkEarning(w, Math.round(yearly / 12), { sectorId, ceoId, stage: 'mature', ...change });
  transfer(w, WORLD, c.id, Math.round(yearly / 5), 'seed');
  if (c.sharesOutstanding === 0) issueShares(w, c.id, ceoId, 1_000);
  return c;
}
/** Somebody known by everybody, by so many stars. */
const star = (w: World, stars: number, more = {}): Id => { const { id } = mkPerson(w, more); w.persons[id]!.repPublic = stars / 5; return id; };
/** Every company looks for somebody today. */
const allLook = (w: World) => { w.pack.params.publicLife.market.now = 1; };
const post = (c: Company) => ({ kind: 'face' as const, companyId: c.id });
const sign = (w: World, c: Company, personId: Id, feeM: number) => applyCommand(w, { c: 'signFace', companyId: c.id, personId, feeM });

describe('who would pay the player', () => {
  it('two companies offer different sums, by what each has to gain; and nobody interested is no offer', () => {
    const { w, me } = open();
    allLook(w);
    const large = selling(w, 'moda', 400 * M), small = selling(w, 'alimentare', 30 * M), steel = selling(w, 'industria', 400 * M), broke = selling(w, 'media', 400 * M);
    broke.history.forEach((month) => (month.profit = -1));
    const offers = offersFor(w, me), of = (c: Company) => offers.find((one) => one.c === c)?.payM;
    expect(of(large)).toBeGreaterThan(2 * of(small)!);
    expect([of(steel), of(broke)]).toEqual([undefined, undefined]);
    expect(offers.every(({ payM }, i) => payM > 0 && payM % 50_00 === 0 && (i === 0 || payM <= offers[i - 1]!.payM))).toBe(true);
    // Never more than they would get from it, nor than they would come to.
    for (const { c, payM } of offers) expect(payM * (1 + bargainRules(w).room.advert)).toBeLessThanOrEqual(faceWorth(w, c, me) + 50_00);
    w.pack.params.publicLife.market.now = 0;
    expect(offersFor(w, me)).toEqual([]);
    allLook(w);
    // Whoever is known by few, or stays private, is asked nothing.
    w.player!.publicLife.followers = 300;
    expect(offersFor(w, me)).toEqual([]);
    Object.assign(w.player!.publicLife, { presence: 'reserved', followers: 500_000 });
    expect(offersFor(w, me)).toEqual([]);
    expect(sign(w, large, me, 0)).toEqual({ ok: false, error: 'noInterest' });
  });

  it('in a game begun before there was any of this it is the same for who is played: who would pay them, and whom they may pay', () => {
    const { w, me } = open();
    w.pack.params.publicLife.reach = 'player';
    allLook(w);
    const buyer = selling(w, 'moda', 400 * M), own = selling(w, 'alimentare', 40 * M, me), lia = star(w, 4), { payM } = offersFor(w, me).find(({ c }) => c === buyer)!;
    expect(sign(w, buyer, me, payM)).toEqual({ ok: true });
    expect(sign(w, own, lia, faceAnswer(w, own, lia).payM)).toEqual({ ok: true });
    for (const c of [buyer, own]) expect(publicSalesM(w, c)).toBeGreaterThan(publicSalesM(w, { ...c, faces: [] }));
    sound(w);
  });

  it('more follow, and more is offered: by what they would bring, and not by a table', () => {
    const { w, me } = open(), c = selling(w, 'moda', 2_000 * M);
    const at = (n: number) => { w.player!.publicLife.followers = n; return faceWorth(w, c, me); };
    const all = [5_000, 50_000, 500_000, 3_000_000, 15_000_000].map(at);
    // One that everybody knows already has nothing to do with who is known by few.
    expect(all[0]).toBe(0);
    expect(all.every((x, i) => i === 0 || x >= all[i - 1]!)).toBe(true);
    expect(all[4]).toBeGreaterThan(0);
    // As many as for as many stars, both ways.
    const { publicLife } = w.pack.params;
    for (const n of [0, 100, 5_000, 70_000, 2_999_999, 15_000_000]) expect(Math.abs(followersAt(publicLife, popularityWith(publicLife, n)) - n)).toBeLessThanOrEqual(1);
  });

  it('a contract is for a year, paid on the first of each month and taxed; money sums to the cent on both sides', () => {
    const { w, me } = open();
    allLook(w);
    const c = selling(w, 'moda', 400 * M), { payM } = offersFor(w, me).find((one) => one.c === c)!;
    expect(sign(w, c, me, payM + 50_00)).toEqual({ ok: false, error: 'termsChanged' });
    expect(sign(w, c, me, payM)).toEqual({ ok: true });
    expect(facesOf(c)).toMatchObject([{ personId: me, feeM: payM, paid: 0 }]);
    sound(w);
    const [mine, tax, other] = [balance(w, me), w.player!.taxPaidTotal, structuredClone(w)];
    other.companies[c.id]!.faces = [];
    stepCompanyMonth(w, c);
    stepCompanyMonth(other, other.companies[c.id]!);
    expect(balance(w, me)).toBe(mine + payM - taxOn(w, payM));
    expect(w.player!.taxPaidTotal).toBe(tax + taxOn(w, payM));
    expect(w.player!.publicLife.earned).toBe(payM);
    // It is a cost like any other, and what they bring is in the sales.
    expect(c.revenueM).toBeGreaterThan(other.companies[c.id]!.revenueM);
    expect(c.history.at(-1)!.profit).toBe(c.revenueM - c.costsM);
    expect(c.costsM - other.companies[c.id]!.costsM).toBeGreaterThanOrEqual(payM);
    expect(facesOf(c)[0]!.paid).toBe(payM);
    sound(w);
    // Twelve times, and then it is over: the one above is of a month that was not there.
    advanceDays(w, 400);
    expect(facedBy(w, me)).toEqual([]);
    const over = w.news.filter(({ kind, companyId }) => kind === 'faceOver' && companyId === c.id);
    expect(over.map(({ data }) => data.how)).toEqual(['over']);
    expect(w.player!.publicLife.earned).toBe(13 * payM);
    sound(w);
  });

  it('a company of the world that goes on pays what it would offer that day: more to who is better known by then, and to who had bargained no less, as long as it is worth it', () => {
    const { w, me } = open(300_000), a = selling(w, 'moda', 400 * M), worth = () => faceWorth(w, a, me), first = worth(), told = () => w.news.filter(({ kind }) => kind === 'faceSigned').length;
    const goesOn = () => { applyCommand(w, { c: 'keepFace', companyId: a.id, personId: me, renews: true }); w.day = facesOf(a)[0]!.until; stepPublicMonth(w); return facesOf(a)[0]!.feeM; };
    signFace(w, a.id, me, Math.round(0.9 * first));
    const from = told();
    w.pack.params.publicLife.market.spread = 0;
    const follow = (n: number) => { w.player!.publicLife.followers = n; w.persons[me]!.repPublic = popularityWith(w.pack.params.publicLife, n); };
    follow(3_000_000);
    const more = goesOn();
    expect(more).toBeGreaterThan(first);
    expect(more).toBeLessThanOrEqual(worth());
    expect([told(), publicLifeView(w, me)!.deals[0]!.isRepriced]).toEqual([from + 1, true]);
    // The next year nothing has changed, and nothing is told.
    follow(3_000_000);
    expect([goesOn() >= more, told()]).toEqual([true, from + 1]);
    follow(400_000);
    expect(goesOn()).toBeLessThanOrEqual(worth());
    expect(facesOf(a)[0]!.feeM).toBeLessThan(more);
    // With nobody who follows it is worth nothing to it any more.
    follow(100);
    applyCommand(w, { c: 'keepFace', companyId: a.id, personId: me, renews: true });
    w.day = facesOf(a)[0]!.until;
    stepPublicMonth(w);
    expect(facesOf(a)).toEqual([]);
  });

  it('it goes on if both want it, and not if the company would pay nothing any more', () => {
    const { w, me } = open(), fee = (c: Company) => faceWorth(w, c, me);
    const [a, b] = [selling(w, 'moda', 400 * M), selling(w, 'alimentare', 400 * M)];
    signFace(w, a.id, me, Math.round(0.6 * fee(a)));
    signFace(w, b.id, me, 3 * fee(b));
    for (const c of [a, b]) expect(applyCommand(w, { c: 'keepFace', companyId: c.id, personId: me, renews: true })).toEqual({ ok: true });
    const first = w.day;
    w.day += 40;
    signFace(w, a.id, star(w, 1), 100);
    b.history.forEach((month) => (month.profit = -1));
    w.day = facesOf(a)[0]!.until;
    stepPublicMonth(w);
    // As of the day they began, before whoever came after them.
    expect(facesOf(a)).toMatchObject([{ personId: me, since: first, until: addMonths(w.day, 12), renews: true }, {}]);
    expect(checkInvariants(w)).toEqual([]);
    expect(facesOf(b)).toEqual([]);
    expect(applyCommand(w, { c: 'keepFace', companyId: a.id, personId: me, renews: false })).toEqual({ ok: true });
    expect(facesOf(a)[0]!.renews).toBeUndefined();
    expect(applyCommand(w, { c: 'keepFace', companyId: b.id, personId: me, renews: true })).toEqual({ ok: false, error: 'notFound' });
  });

  it('a company below zero stops paying, and it is over; whoever ends it is not taken again the day after', () => {
    const { w, me } = open();
    allLook(w);
    // The two contracts on the same day.
    w.pack.params.publicLife.cards.offerMonths = 0;
    const [poor, left] = [selling(w, 'moda', 400 * M), selling(w, 'alimentare', 400 * M)];
    signFace(w, poor.id, me, 100_000);
    const { payM } = offersFor(w, me).find(({ c }) => c === left)!;
    expect(sign(w, left, me, payM)).toEqual({ ok: true });
    transfer(w, poor.id, WORLD, balance(w, poor.id) + 1, 'costs');
    stepPublicMonth(w);
    expect(facedBy(w, me)).toEqual([left]);
    expect(w.news.at(-1)).toMatchObject({ kind: 'faceOver', companyId: poor.id, data: { how: 'unpaid' }, concernsPlayer: true });
    expect(applyCommand(w, { c: 'leaveFace', companyId: left.id, personId: me })).toEqual({ ok: true });
    expect(facedBy(w, me)).toEqual([]);
    expect(offersFor(w, me).some(({ c }) => c === left)).toBe(false);
    expect(sign(w, left, me, payM).ok).toBe(false);
    w.pack.params.publicLife.cards.offerMonths = 9;
    sound(w);
  });

  it('one for each sector, three at most; each beyond the first makes them less believed, and more so one of the sector of a company of theirs, which is said before', () => {
    const { w, me } = open(), own = selling(w, 'moda', 50 * M, me);
    allLook(w);
    const [first, second, rival] = [selling(w, 'alimentare', 300 * M), selling(w, 'media', 300 * M), selling(w, 'moda', 300 * M)], twin = selling(w, 'alimentare', 300 * M);
    const { each, clash, start } = w.pack.params.publicLife.credit, belief = (c?: Company) => beliefOf(w, me, c);
    expect([belief(), belief(first), belief(rival)]).toEqual([start, start, start - clash]);
    expect(clashOf(w, rival)).toBe(own);
    const seen = publicLifeView(w, me)!.listening;
    expect(seen.find(({ companyId }) => companyId === rival.id)).toMatchObject({ clash: { companyId: own.id }, beliefAfter: 'fair', untilIso: null, years: 1 });
    signFace(w, first.id, me, 100_000);
    expect(offersFor(w, me).some(({ c }) => c === twin)).toBe(false);
    expect(sign(w, twin, me, 100_000)).toEqual({ ok: false, error: 'faceTaken' });
    const before = faceWorth(w, second, me);
    expect(belief(second)).toBeCloseTo(start - each);
    signFace(w, rival.id, me, 100_000);
    expect(belief()).toBeCloseTo(start - each - clash);
    expect(faceWorth(w, second, me)).toBeLessThan(before);
    signFace(w, second.id, me, 100_000);
    expect(offersFor(w, me)).toEqual([]);
  });
});

describe('how often', () => {
  it('there is one more contract every nine months, whoever has asked for it: whoever proposes themself in the meantime is heard by nobody; and what they do for a company of their own does not count', () => {
    const { w, me } = open(), own = selling(w, 'media', 40 * M, me);
    allLook(w);
    const [first, second] = [selling(w, 'alimentare', 400 * M), selling(w, 'moda', 400 * M)], wants = () => offersFor(w, me).some(({ c }) => c === second);
    expect(sign(w, own, me, 0)).toEqual({ ok: true });
    expect([wants(), stillOffers(w, second.id), nextFaceFrom(w)]).toEqual([true, true, w.day]);
    expect(sign(w, first, me, offersFor(w, me).find(({ c }) => c === first)!.payM)).toEqual({ ok: true });
    const from = addMonths(w.day, w.pack.params.publicLife.cards.offerMonths);
    expect(nextFaceFrom(w)).toBe(from);
    expect([wants(), stillOffers(w, second.id), publicLifeView(w, me)!.listening]).toEqual([false, false, []]);
    expect(sign(w, second, me, 50_00)).toEqual({ ok: false, error: 'noInterest' });
    expect(publicLifeView(w, me)!.listensIso).toBe(isoFromDay(from));
    w.day = from - 1;
    expect(wants()).toBe(false);
    w.day = from;
    expect([wants(), stillOffers(w, second.id), publicLifeView(w, me)!.listensIso]).toEqual([true, true, null]);
  });
});

describe('the customers that somebody known brings', () => {
  /** That company alone, month after month, with nothing left to chance. */
  const go = (w: World, c: Company, months: number, each = () => {}) => {
    for (const stage in w.pack.params.model.noiseSd) w.pack.params.model.noiseSd[stage as Company['stage']] = 0;
    for (let i = 0; i < months; i++) { each(); w.day = addMonths(w.day, 1); stepCompanyMonth(w, c); stepPublicMonth(w); }
    return annualRevenue(c);
  };
  /** The same company in the same world with those faces, and without. */
  const beside = (stars: number[], years: number, leaves?: number) => {
    const of = (faces: boolean) => {
      const { w, me } = open(), c = selling(w, 'moda', 20 * M, mkPerson(w).id, { stage: 'growth' }), ids = stars.map((n) => star(w, n));
      w.player!.publicLife.presence = 'reserved';
      transfer(w, WORLD, c.id, 1_000 * M, 'seed');
      if (faces) c.faces = ids.map((personId) => ({ personId, feeM: 0, since: w.day, until: 1e6, paid: 0 }));
      const sales = Array.from({ length: years }, (_, y) => { if (y === leaves) c.faces = []; return go(w, c, 12); });
      return { w, me, c, sales };
    };
    const [some, none] = [of(true), of(false)];
    return { ...some, ratio: some.sales.map((x, i) => x / none.sales[i]!) };
  };

  it('come within a year, and stay as long as there is whom they know: after ten years a small company with the three best has not a third more than without', () => {
    const { ratio, c } = beside([5, 5, 5], 10);
    // The first year they are coming, the second they are all there.
    expect(ratio[0]).toBeGreaterThan(1.03);
    expect(ratio[1]).toBeGreaterThan(ratio[0]!);
    expect(Math.max(...ratio)).toBeLessThanOrEqual(1.3);
    expect(Math.abs(ratio[9]! / ratio[2]! - 1)).toBeLessThan(0.05);
    expect(c.drawn).toBeGreaterThan(0);
  });

  it('and leave once nobody is there any more, most of them within a year', () => {
    const { ratio, c } = beside([5, 5, 5], 6, 2);
    expect(ratio[1]).toBeGreaterThan(1.1);
    expect(ratio[3]! - 1).toBeLessThan(0.5 * (ratio[1]! - 1));
    expect(Math.abs(ratio[5]! - 1)).toBeLessThan(0.03);
    expect(c.drawn === undefined || c.drawn < 0.02).toBe(true);
  });

  it('are counted month after month, and saved', () => {
    const { w, me } = open(), c = selling(w, 'moda', 20 * M, me);
    signFace(w, c.id, star(w, 5), 0);
    advanceDays(w, 40);
    const { drawn } = c;
    expect(drawn).toBeGreaterThan(0);
    advanceDays(w, 31);
    expect(c.drawn).toBeGreaterThan(drawn!);
    sound(w);
  });

  it('it is the same of who is played, known by everybody, and leads it; private, nothing of it is there', () => {
    const of = (presence: 'bold' | 'reserved') => {
      const { w, me } = open(), c = selling(w, 'moda', 20 * M, me, { stage: 'growth' });
      transfer(w, WORLD, c.id, 1_000 * M, 'seed');
      Object.assign(w.pack.params.publicLife.pace, { growY: 0, fadeY: 0 });
      w.player!.publicLife.presence = presence;
      w.persons[me]!.repPublic = 0.9;
      return { c, sales: [1, 9].map((years) => go(w, c, 12 * years)) };
    };
    const [bold, reserved] = [of('bold'), of('reserved')], ratio = bold.sales.map((x, i) => x / reserved.sales[i]!);
    expect(ratio[0]).toBeGreaterThan(1.02);
    expect(Math.max(...ratio)).toBeLessThanOrEqual(1.3);
    expect(bold.c.drawn).toBeGreaterThan(0);
    expect(reserved.c.drawn).toBeUndefined();
  });
});

describe('bargaining on it, where the player is paid', () => {
  const offer = (seed = 798) => {
    const { w, me } = open(500_000, seed);
    allLook(w);
    const c = selling(w, 'moda', 400 * M), { payM } = offersFor(w, me).find((one) => one.c === c)!;
    return { w, me, c, payM, name: (terms: number) => applyCommand(w, { c: 'nameTerms', post: post(c), personId: me, payM: terms, sharesPermille: 0 }) };
  };

  it('goes upwards: more than is offered, never less; a little is likely, a lot is risky', () => {
    const { w, me, c, payM, name } = offer(), matter = matterOf(w, post(c), me)!, asks = (part: number) => likelyOf(w, matter, { payM: Math.round(part * payM), sharesPermille: 0 });
    expect(matter).toMatchObject({ kind: 'advert', otherId: c.ceoId, first: { payM, sharesPermille: 0 }, isPaid: true });
    expect([name(payM), name(payM - 50_00)]).toEqual([{ ok: false, error: 'invalidAmount' }, { ok: false, error: 'invalidAmount' }]);
    const words = [1.01, 1.1, 1.2, 1.4, 1.8, 3].map(asks);
    expect([words[0], words.at(-1)]).toEqual(['likely', 'risky']);
    const RANK = { likely: 0, open: 1, risky: 2 };
    expect(words.every((word, i) => i === 0 || RANK[word] >= RANK[words[i - 1]!])).toBe(true);
    const view = bargainView(w, me, post(c), me, { payM: Math.round(1.1 * payM), sharesPermille: 0 })!;
    expect(view).toMatchObject({ first: { payM }, theirs: { payM }, least: { payM }, block: null, roundsLeft: 2 });
    expect(view.most.payM).toBeGreaterThan(payM);
    expect(view.likely).not.toBeNull();
  });

  it('they say yes, come some of the way, or leave; never beyond what they have in mind, nor beyond what it is worth to them; and what they say is what is signed', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 12; seed++) {
      const { w, me, c, payM, name } = offer(seed), room = bargainRules(w).room.advert, most = payM * (1 + room * mindOf(w, matterOf(w, post(c), me)!)), worth = faceWorth(w, c, me);
      const asked = Math.round(payM * (1 + (seed % 4) * 0.2 + 0.05));
      expect(name(asked)).toEqual({ ok: true });
      const { theirs, how } = talksOf(w, post(c), me) ?? { theirs: { payM: 0 }, how: 'over' };
      if (how === 'over') {
        seen.add('left');
        expect(sign(w, c, me, payM).ok).toBe(false);
        expect(applyCommand(w, { c: 'nameTerms', post: post(c), personId: me, payM: asked, sharesPermille: 0 })).toEqual({ ok: false, error: 'talksShut' });
        // It is who leads the company who minds.
        expect(w.bonds[c.ceoId]!.some(({ to, notes }) => to === me && notes.some(([kind]) => kind === 'hardDeal'))).toBe(true);
        continue;
      }
      seen.add(theirs.payM === asked ? 'yes' : 'halfway');
      expect(theirs.payM).toBeGreaterThanOrEqual(payM);
      expect(theirs.payM).toBeLessThanOrEqual(Math.max(payM, most));
      expect(theirs.payM).toBeLessThanOrEqual(worth);
      expect(sign(w, c, me, payM + (theirs.payM === payM ? 50_00 : 0))).toEqual({ ok: false, error: 'termsChanged' });
      expect(sign(w, c, me, theirs.payM)).toEqual({ ok: true });
      expect(w.player!.talks).toBeUndefined();
      sound(w);
    }
    expect([...seen].sort()).toEqual(['halfway', 'left', 'yes']);
  }, 60_000);
});

describe('who is in the advertising of a company of the player’s', () => {
  it('brings customers, by how much better known they are than it is; the second and the third bring less, whoever came first', () => {
    const { w, me } = open(), c = selling(w, 'moda', 20 * M, me), [four, three, two] = [star(w, 4), star(w, 3), star(w, 2)];
    w.persons[me]!.repPublic = 0;
    const base = publicSalesM(w, c);
    const with_ = (...ids: Id[]) => { c.faces = ids.map((personId) => ({ personId, feeM: 0, since: w.day, until: w.day + 365, paid: 0 })); return publicSalesM(w, c) - base; };
    const alone = [four, three, two].map((id) => with_(id));
    expect(alone.every((x, i) => x > 0 && (i === 0 || x < alone[i - 1]!))).toBe(true);
    expect(with_(four, three)).toBeCloseTo(alone[0]! + alone[1]! / 2, 10);
    expect(with_(three, four)).toBeCloseTo(with_(four, three), 12);
    expect(with_(four, three, two)).toBeCloseTo(alone[0]! + alone[1]! / 2 + alone[2]! / 4, 10);
    // One that sells nothing to the public has next to nothing of it; nor has one that everybody knows already.
    const [steel, giant] = [selling(w, 'industria', 20 * M, me), selling(w, 'moda', 9_000 * M, me)];
    expect(moreFrom(w, steel, three).high).toBeLessThan(0.1 * moreFrom(w, c, three).high + 0.002);
    expect(moreFrom(w, giant, three)).toEqual({ low: 0, high: 0 });
    // Nor one whose head everybody in business knows: fame and this are never more than fame at its most.
    w.persons[me]!.repIndustry = 1;
    expect(moreFrom(w, c, four)).toEqual({ low: 0, high: 0 });
    expect(with_(four)).toBe(0);
  });

  it('what is told before is what one may expect: within it nine times in ten', () => {
    const { w, me } = open();
    let [inside, all] = [0, 0];
    for (const sectorId of ['moda', 'alimentare', 'turismo', 'distribuzione']) for (const yearly of [5, 40, 300]) for (const stage of ['growth', 'mature'] as const) for (const stars of [2.5, 4]) {
      const c = selling(w, sectorId, yearly * M, me, { stage, marketShare: 0 }), id = star(w, stars), told = moreFrom(w, c, id);
      // One that sells as much is grown within the month.
      if (told.high === 0 || (stage === 'growth' && yearly === 300)) continue;
      // The same months, with them and without: nothing else of the world moves.
      const sales = [false, true].map((isThere) => {
        const now = structuredClone(w), own = now.companies[c.id]!;
        if (isThere) own.faces = [{ personId: id, feeM: 0, since: w.day, until: w.day + 400, paid: 0 }];
        for (let month = 0; month < 12; month++) { now.day += 30; stepCompanyMonth(now, own); }
        return own.revenueM;
      }) as [number, number];
      all++;
      const more = sales[1] / sales[0] - 1;
      if (more >= told.low && more <= told.high) inside++;
    }
    expect(all).toBeGreaterThan(30);
    expect(inside / all).toBeGreaterThanOrEqual(0.9);
  }, 60_000);

  it('whoever is followed by a few thousand brings nearly nothing to a company of the player’s, and by ten thousand all that they would; to any other it is worth what it was, and what they ask has not moved', () => {
    const { w, me } = open(), c = selling(w, 'moda', 5 * M, me), other = selling(w, 'moda', 5 * M), rules = w.pack.params.publicLife;
    const by = (n: number) => { const id = star(w, 1); w.persons[id]!.repPublic = popularityWith(rules, n); return id; };
    const [few, some, many] = [by(4_000), by(7_500), by(10_000)], part = (id: Id) => gainOf(w, c, id) / gainOf(w, other, id);
    expect(part(few)).toBe(0);
    expect(moreFrom(w, c, few)).toEqual({ low: 0, high: 0 });
    expect(part(some)).toBeCloseTo(0.25, 1);
    expect(part(many)).toBeGreaterThan(0.99);
    expect(gainOf(w, other, few)).toBeGreaterThan(0);
    // They would be signed elsewhere for as much, and ask no less here for bringing nothing.
    for (const sectorId of ['alimentare', 'media']) selling(w, sectorId, 60 * M);
    expect(asksOf(w, few, c)).toBeGreaterThanOrEqual(50_00);
    // Who is played is worth to their own what they were.
    w.player!.publicLife.followers = 4_000;
    expect(gainOf(w, c, me)).toBeGreaterThan(0);
  });

  it('what would be left of it to a grown company is no less than is told, and nearer to it than by what is left of all that it sells', () => {
    const { w, me } = open(), off = (told: { low: number; high: number }, is: number) => Math.abs(Math.log(is / Math.sqrt(told.low * told.high)));
    for (const stage in w.pack.params.model.noiseSd) w.pack.params.model.noiseSd[stage as Company['stage']] = 0;
    // Those of the world, whose staff is what they need.
    const all = w.companyIds.map((id) => w.companies[id]!).filter((c) => (w.pack.params.publicLife.clients.sectors[c.sectorId] ?? 0) >= 0.8 && annualRevenue(c) > 10 * M);
    let [count, noLess, by, byAll] = [0, 0, 0, 0];
    for (const c of all) {
      c.ceoId = me;
      const id = star(w, 3.5), more = moreFrom(w, c, id), told = leftFrom(w, c, more), year = [false, true].map((isThere) => {
        const now = structuredClone(w), own = now.companies[c.id]!, from = own.history.length;
        if (isThere) own.faces = [{ personId: id, feeM: 0, since: w.day, until: w.day + 900, paid: 0 }];
        for (let month = 0; month < 12; month++) { now.day = addMonths(now.day, 1); stepCompanyMonth(now, own); stepPublicMonth(now); }
        return own.history.slice(Math.min(from, own.history.length - 12)).reduce((sum, { profit }) => sum + profit, 0);
      }), is = year[1]! - year[0]!;
      expect([told.low > 0, told.low < told.high, leftOfSales(w, c) < 0.5]).toEqual([true, true, true]);
      count++;
      if (is >= 0.9 * told.low) noLess++;
      const mean = annualProfit(c);
      if (mean > 0) { by += off(told, is); byAll += off({ low: more.low * mean, high: more.high * mean }, is); }
    }
    expect(count).toBeGreaterThan(4);
    expect(noLess / count).toBeGreaterThanOrEqual(0.8);
    expect(by).toBeLessThan(byAll);
    expect(leftFrom(w, selling(w, 'moda', 0, me, { stage: 'idea', revenueM: 0 }), { low: 0.1, high: 0.2 })).toEqual({ low: 0, high: 0 });
  }, 60_000);

  it('asks by what the companies that would want them most would pay: a friend less; and to who names less than that they answer as to be hired', () => {
    const { w, me } = open(), c = selling(w, 'moda', 60 * M, me), lia = star(w, 3.5), asks = () => asksOf(w, lia, c), before = asks();
    selling(w, 'alimentare', 700 * M);
    selling(w, 'media', 700 * M);
    const wanted = asks();
    expect(wanted).toBeGreaterThan(before);
    meet(w, lia);
    setTie(w, lia, 'friend', 'card');
    expect(asks()).toBeLessThan(0.85 * wanted);
    setTie(w, lia, null, 'card');
    const { payM, why } = faceAnswer(w, c, lia), matter = matterOf(w, post(c), lia)!;
    expect(why).toBeNull();
    expect(matter).toMatchObject({ otherId: lia, first: { payM } });
    expect(matter.isPaid).toBeUndefined();
    expect(applyCommand(w, { c: 'nameTerms', post: post(c), personId: lia, payM: Math.round(0.97 * payM), sharesPermille: 0 })).toEqual({ ok: true });
    const agreed = agreedWith(w, post(c), lia)!.payM;
    expect(agreed).toBeLessThan(payM);
    expect(sign(w, c, lia, payM)).toEqual({ ok: false, error: 'termsChanged' });
    expect(sign(w, c, lia, agreed)).toEqual({ ok: true });
    expect(facesOf(c)).toMatchObject([{ personId: lia, feeM: agreed }]);
    const had = balance(w, lia);
    stepCompanyMonth(w, c);
    expect(balance(w, lia)).toBeGreaterThan(had);
    sound(w);
  });

  it('who works for a rival says no, and why; so does who lends it to one, to enough of them, or is here already; or will hear no more of it', () => {
    const { w, me } = open(), c = selling(w, 'moda', 60 * M, me), rival = selling(w, 'moda', 60 * M, star(w, 3)), lia = star(w, 3), why = (id: Id) => faceAnswer(w, c, id).why;
    expect([why(rival.ceoId), why(lia)]).toEqual(['worksForRival', null]);
    signFace(w, rival.id, lia, 100);
    expect(why(lia)).toBe('faceElsewhere');
    expect(sign(w, c, lia, faceAnswer(w, c, lia).payM)).toEqual({ ok: false, error: 'faceTaken' });
    const busy = star(w, 3);
    for (const sectorId of ['media', 'turismo', 'alimentare']) signFace(w, selling(w, sectorId, 60 * M).id, busy, 100);
    expect(why(busy)).toBe('facesEnough');
    const here = star(w, 3), foe = star(w, 3);
    signFace(w, c.id, here, 100);
    expect(why(here)).toBe('alreadyThere');
    meet(w, foe);
    setTie(w, foe, 'rival', 'card');
    expect(why(foe)).toBe('rival');
    expect(applyCommand(w, { c: 'leaveFace', companyId: c.id, personId: here })).toEqual({ ok: true });
    expect(why(here)).toBe('noDeal');
    // Unknown, or under age: nobody.
    expect(faceMatter(w, post(c), mkPerson(w).id)).toBeNull();
    const child = star(w, 3, { birthDay: w.day - 15 * 366 });
    expect([faceMatter(w, post(c), child), faceWorth(w, c, child), sign(w, c, child, 0)]).toEqual([null, 0, { ok: false, error: 'candidateGone' }]);
  });

  it('goes with what is sold by where they have worked; and is no more than three, and not out of an empty till', () => {
    const { w, me } = open(), c = selling(w, 'moda', 60 * M, me), lia = star(w, 3);
    expect(fitOf(w, lia, 'moda')).toBe('fair');
    expect(fitOf(w, selling(w, 'moda', M).ceoId, 'moda')).toBe('good');
    expect(fitOf(w, selling(w, 'industria', M).ceoId, 'moda')).toBe('little');
    expect(fitOf(w, selling(w, 'alimentare', M).ceoId, 'moda')).toBe('fair');
    transfer(w, c.id, WORLD, balance(w, c.id), 'costs');
    expect(sign(w, c, lia, faceAnswer(w, c, lia).payM)).toEqual({ ok: false, error: 'noCash' });
    transfer(w, WORLD, c.id, 10 * M, 'seed');
    for (let i = 0; i < 3; i++) { const id = star(w, 3); expect(sign(w, c, id, faceAnswer(w, c, id).payM)).toEqual({ ok: true }); }
    expect(sign(w, c, lia, faceAnswer(w, c, lia).payM)).toEqual({ ok: false, error: 'facesFull' });
    expect(companyFacesView(w, me, c.id)).toMatchObject({ block: 'facesFull', own: null, sells: 'good', most: 3, years: 1 });
  });

  it('of somebody with a real name it is said that there is a contract, and nothing else', () => {
    const { w, me } = open(), c = selling(w, 'moda', 60 * M, me), lia = star(w, 4);
    w.identities = { packId: 'x', title: 'x', companies: {}, personIds: [lia], familyIds: [], drawnNames: {}, taken: { companies: [], people: [] } };
    const from = w.news.length;
    expect(sign(w, c, lia, faceAnswer(w, c, lia).payM)).toEqual({ ok: true });
    advanceDays(w, 420);
    const said = w.news.slice(from).filter(({ personId, data }) => personId === lia || data.name === 'x');
    expect(said.map(({ kind, data }) => [kind, data.how])).toEqual([['faceSigned', undefined], ['faceOver', 'over']]);
    // The others may have signed something too: nothing of who has a real name.
    expect(newsView(w, me, 0, 200, false, ['faceSigned']).rows.filter(({ companyId }) => companyId === c.id)).toHaveLength(1);
  });
});

describe('whether anybody has ever made them an offer', () => {
  it('is told of who is played: a card that has come, or a contract; not what was earned by who came before', () => {
    const { w, me } = open(), had = () => publicLifeView(w, me)!.hasHadOffers;
    expect([had(), publicLifeView(w, me)!.isAdded]).toEqual([false, undefined]);
    w.player!.lifeLast.unVoltoPerUnAnno = w.day;
    expect(had()).toBe(true);
    w.player!.lifeLast = {};
    signFace(w, selling(w, 'moda', 60 * M).id, me, 100_00);
    expect(had()).toBe(true);
    const { son } = addFamily(w);
    w.player!.publicLife.earned = 5_000_00;
    passOn(w, son, 'retired');
    expect(publicLifeView(w, son)!.hasHadOffers).toBe(false);
    w.pack.params.publicLife.reach = 'player';
    expect(publicLifeView(w, son)!.isAdded).toBe(true);
  });

  it('a company of theirs that sells nothing yet says so', () => {
    const { w, me } = open(), idea = selling(w, 'moda', 0, me, { stage: 'idea', revenueM: 0 }), c = selling(w, 'moda', 20 * M, me);
    expect([companyFacesView(w, me, idea.id)!.isUnsold, companyFacesView(w, me, c.id)!.isUnsold]).toEqual([true, undefined]);
  });
});

describe('it is no way to take money out of one’s own companies', () => {
  /** The player and somebody else, by so many shares of a thousand, of a company the player leads. */
  const shared = (w: World, me: Id, mine = 600, other = mkPerson(w).id, yearly = 80 * M) => {
    const c = selling(w, 'moda', yearly, me);
    if (mine < 1_000) transferShares(w, c.id, me, other, 1_000 - mine);
    return { c, other };
  };

  it('oneself at half of what another would ask, and never more than it is worth to the company; for nothing, always', () => {
    const { w, me } = open(3_000_000), { c } = shared(w, me, 1_000), most = ownMost(w, c), elsewhere = selling(w, 'moda', 80 * M);
    for (const sectorId of ['alimentare', 'media']) selling(w, sectorId, 900 * M);
    expect(most).toBeGreaterThan(0);
    expect(ownMost(w, c)).toBeLessThanOrEqual(0.5 * asksOf(w, me, elsewhere) / 0.5 + 50_00);
    // They are known for leading it already: they add half of what somebody else as well known would.
    const led = structuredClone(w);
    led.companies[c.id]!.ceoId = mkPerson(led).id;
    expect(gainOf(w, c, me) / gainOf(led, led.companies[c.id]!, me)).toBeCloseTo(0.5, 1);
    expect(12 * ownMost(w, c)).toBeLessThanOrEqual(gainOf(w, c, me));
    expect(ownMost(w, c)).toBeLessThanOrEqual(faceWorth(w, c, me));
    expect(sign(w, c, me, ownMost(w, c) + 1)).toEqual({ ok: false, error: 'ownTooDear' });
    const free = structuredClone(w);
    expect(sign(free, free.companies[c.id]!, me, 0)).toEqual({ ok: true });
    // All theirs: nobody is asked.
    expect(isVoted(w, c, me)).toBe(false);
    expect(sign(w, c, me, ownMost(w, c))).toEqual({ ok: true });
    expect(publicSalesM(w, c)).toBeGreaterThan(publicSalesM(w, { ...c, faces: [] }));
    sound(w);
  });

  it('where others have shares they vote on it, and they alone: more than half of theirs', () => {
    const { w, me } = open(3_000_000), { c, other } = shared(w, me, 900), most = ownMost(w, c);
    expect(companyFacesView(w, me, c.id)!.own).toMatchObject({ most, isVoted: true });
    expect(sign(w, c, me, most)).toEqual({ ok: true });
    expect(facesOf(c)).toEqual([]);
    const motion = w.motions[c.pendingMotionIds.at(-1)!]!;
    expect(motion).toMatchObject({ kind: 'face', proposerId: me, body: 'assembly', payload: { personId: me, feeM: most }, status: 'open' });
    // Nine shares in ten say nothing.
    expect(applyCommand(w, { c: 'castVote', motionId: motion.id, vote: 'yes' })).toEqual({ ok: false, error: 'conflict' });
    expect(sign(w, c, me, most)).toEqual({ ok: false, error: 'alreadyOpen' });
    sound(w);
    advanceDays(w, 2);
    expect(motion.status).toBe('passed');
    expect(Object.keys(motion.votes).map(Number)).toEqual([other]);
    expect(facesOf(c)).toMatchObject([{ personId: me, feeM: most }]);
    sound(w);
  });

  it('and they say no to what costs more than it brings, and it is not asked again at once', () => {
    const { w, me } = open(3_000_000), { c } = shared(w, me), most = ownMost(w, c);
    expect(sign(w, c, me, most)).toEqual({ ok: true });
    const motion = w.motions[c.pendingMotionIds.at(-1)!]!;
    // Before they have voted nobody follows the player any more.
    w.player!.publicLife.followers = 1_000;
    // Four shares in ten say no, and are all there are to ask.
    advanceDays(w, 2);
    expect(motion.status).toBe('rejected');
    expect(facesOf(c)).toEqual([]);
    w.player!.publicLife.followers = 3_000_000;
    expect(sign(w, c, me, ownMost(w, c))).toEqual({ ok: false, error: 'cooldown' });
  });

  it('goes on for another year by the same rule: not if it is worth so much no more, nor if the others would not have it', () => {
    for (const [followers, isOver] of [[3_000_000, false], [1_000, true]] as const) {
      const { w, me } = open(3_000_000), { c } = shared(w, me);
      signFace(w, c.id, me, Math.floor(0.7 * ownMost(w, c)));
      applyCommand(w, { c: 'keepFace', companyId: c.id, personId: me, renews: true });
      w.day = facesOf(c)[0]!.until;
      w.player!.publicLife.followers = followers;
      stepPublicMonth(w);
      expect(facesOf(c).length).toBe(isOver ? 0 : 1);
    }
  });

  it('a relative at everybody’s price, bargained as with anybody, and by a vote; never beyond what they are worth to it', () => {
    const { w, me } = open(), { son, spouse } = addFamily(w), { c } = shared(w, me);
    for (const sectorId of ['alimentare', 'media']) selling(w, sectorId, 300 * M);
    for (const id of [son, spouse]) w.persons[id]!.repPublic = 0.7;
    const stranger = star(w, 3.5);
    for (const id of [son, spouse]) {
      expect(isVoted(w, c, id)).toBe(true);
      const asked = asksOf(w, id, c);
      expect(asked).toBeLessThanOrEqual(faceWorth(w, c, id));
      expect(asked).toBeLessThanOrEqual(1.4 * asksOf(w, stranger, c));
    }
    expect(isVoted(w, c, stranger)).toBe(false);
    const { payM } = faceAnswer(w, c, spouse);
    expect(sign(w, c, spouse, payM)).toEqual({ ok: true });
    expect(facesOf(c)).toEqual([]);
    expect(w.motions[c.pendingMotionIds.at(-1)!]).toMatchObject({ kind: 'face', payload: { personId: spouse, feeM: payM } });
  });

  it('a company in the red, or that sells nothing to anybody, pays nothing to who decides for it; and one of theirs led by somebody else pays by the same rule', () => {
    const { w, me } = open(3_000_000), { c } = shared(w, me, 1_000), hired = selling(w, 'media', 80 * M), idea = selling(w, 'moda', 0, me, { stage: 'idea', revenueM: 0 });
    c.history.forEach((month) => (month.profit = -1));
    expect([ownMost(w, c), ownMost(w, idea)]).toEqual([0, 0]);
    expect(sign(w, c, me, 50_00)).toEqual({ ok: false, error: 'ownTooDear' });
    // Theirs, with somebody hired to lead it: it makes no offers, and may not be sold what is theirs already at the price of another.
    transferShares(w, hired.id, hired.ceoId, me, 800);
    allLook(w);
    expect(offersFor(w, me).some((one) => one.c === hired)).toBe(false);
    expect(stillOffers(w, hired.id)).toBe(false);
    expect(sign(w, hired, me, ownMost(w, hired) + 50_00)).toEqual({ ok: false, error: 'ownTooDear' });
    expect(sign(w, hired, me, ownMost(w, hired))).toEqual({ ok: true });
    expect(hired.pendingMotionIds.map((id) => w.motions[id]!.kind)).toContain('face');
    // And the same through a holding of theirs.
    const under = selling(w, 'turismo', 80 * M);
    mkHolding(w, { ceoId: me, holders: [[me, 1_000]], owns: [[under.id, 0.7]] });
    expect(offersFor(w, me).some((one) => one.c === under)).toBe(false);
    expect(isVoted(w, under, me)).toBe(true);
  });

  it('two companies of theirs do not pay each other’s face: whoever leads one is at their side in the other', () => {
    const { w, me } = open(3_000_000), { spouse } = addFamily(w), a = shared(w, me).c, b = selling(w, 'media', 80 * M, spouse);
    w.persons[spouse]!.repPublic = 0.8;
    allLook(w);
    // The spouse leads the other: neither does it make offers to the player, nor is the spouse a stranger here.
    expect(offersFor(w, me).some(({ c }) => c === b)).toBe(false);
    expect([isVoted(w, a, spouse), asksOf(w, spouse, a) <= faceWorth(w, a, spouse), ownMost(w, b) <= faceWorth(w, b, me)]).toEqual([true, true, true]);
    // Of the other nobody else has anything: nobody to ask, and no more than it is worth to it.
    expect(isVoted(w, b, me)).toBe(false);
    const stranger = mkPerson(w).id;
    transferShares(w, b.id, spouse, stranger, 100);
    expect(isVoted(w, b, me)).toBe(true);
  });

  it('a company of a friend pays what any other would', () => {
    const { w, me } = open(), c = selling(w, 'moda', 300 * M), before = faceWorth(w, c, me);
    allLook(w);
    const first = offersFor(w, me).find((one) => one.c === c)!.payM;
    meet(w, c.ceoId);
    setTie(w, c.ceoId, 'friend', 'card');
    expect([faceWorth(w, c, me), offersFor(w, me).find((one) => one.c === c)!.payM]).toEqual([before, first]);
  });

  it('signed with a company that is then bought by the player, or paid to who then comes to be played: no more than it is worth to it from then on', () => {
    const { w, me } = open(3_000_000), c = selling(w, 'media', 80 * M), worth = faceWorth(w, c, me);
    signFace(w, c.id, me, 4 * worth);
    stepPublicMonth(w);
    expect(facesOf(c)[0]!.feeM).toBe(4 * worth);
    transferShares(w, c.id, c.ceoId, me, 800);
    stepPublicMonth(w);
    expect(facesOf(c)[0]!.nowM).toBeLessThanOrEqual(worth);
    // An heir who lent their face to a company of the family, at the price of who was well known.
    const { son } = addFamily(w), own = shared(w, me, 600, mkPerson(w).id).c;
    w.persons[son]!.repPublic = 0.8;
    signFace(w, own.id, son, 500_000_00);
    passOn(w, son, 'retired');
    stepPublicMonth(w);
    // Private from the first day, with nobody who follows them: the company has nothing to pay for.
    expect(facesOf(own).map(({ nowM }) => nowM)).toEqual([0]);
    sound(w);
  });

  it('a cut is told once, lasts as long as its reason, and what was agreed is still what was agreed', () => {
    const { w, me } = open(3_000_000), { c } = shared(w, me, 1_000), agreed = Math.floor(0.7 * faceWorth(w, c, me)), from = w.news.length, follow = (n: number) => { w.player!.publicLife.followers = n; stepPublicMonth(w); };
    signFace(w, c.id, me, agreed);
    const told = () => w.news.slice(from).filter(({ kind }) => kind === 'faceCut');
    stepPublicMonth(w);
    expect([facesOf(c)[0]!.nowM, told()]).toEqual([undefined, []]);
    follow(300_000);
    const cut = facesOf(c)[0]!.nowM!;
    expect(cut).toBeLessThan(agreed);
    expect(told().map(({ data, companyId, concernsPlayer }) => [companyId, data.feeM, concernsPlayer])).toEqual([[c.id, cut, true]]);
    stepCompanyMonth(w, c);
    expect([facesOf(c)[0]!.paid, w.player!.publicLife.earned]).toEqual([cut, cut]);
    expect(publicLifeView(w, me)!.deals).toMatchObject([{ feeM: cut, agreedM: agreed }]);
    follow(200_000);
    follow(3_000_000);
    expect(facesOf(c)[0]).toMatchObject({ feeM: agreed, nowM: agreed });
    expect(publicLifeView(w, me)!.deals[0]!.agreedM).toBeUndefined();
    follow(200_000);
    expect(told()).toHaveLength(1);
    sound(w);
  });

  it('nobody goes on for another year for nothing who was to be paid', () => {
    const { w, me } = open(), { spouse } = addFamily(w), { c } = shared(w, me, 1_000);
    w.persons[spouse]!.repPublic = 0.7;
    w.pack.params.publicLife.market.spread = 0;
    const { payM } = faceAnswer(w, c, spouse);
    for (const isRed of [false, true]) {
      c.faces = [];
      signFace(w, c.id, spouse, payM);
      expect(applyCommand(w, { c: 'keepFace', companyId: c.id, personId: spouse, renews: true })).toEqual({ ok: true });
      if (isRed) c.history.forEach((month) => (month.profit = -1));
      w.day += 40;
      stepPublicMonth(w);
      expect(facesOf(c)[0]!.nowM ?? payM).toBe(isRed ? 0 : payM);
      w.day = facesOf(c)[0]!.until;
      stepPublicMonth(w);
      expect(facesOf(c)).toHaveLength(isRed ? 0 : 1);
    }
  });

  it('closed, bought or broke, it pays nobody any more; and the player is told', () => {
    const { w, me } = open(), [a, b] = [selling(w, 'media', 80 * M), selling(w, 'moda', 80 * M, me)], lia = star(w, 3);
    signFace(w, a.id, me, 100);
    signFace(w, b.id, lia, 100);
    endCompany(w, a.id, 'bankrupt');
    expect(w.news.filter(({ kind }) => kind === 'faceOver').map(({ data, companyId }) => [companyId, data.how])).toEqual([[a.id, 'gone']]);
    w.persons[lia]!.deathDay = w.day;
    buryDead(w, lia);
    expect(facesOf(b)).toEqual([]);
    expect(w.news.filter(({ kind }) => kind === 'faceOver')).toHaveLength(2);
    endCompany(w, b.id, 'liquidated');
    expect(facedBy(w, me)).toEqual([]);
  });

  it('who dies on a 1 January among many others is the face of nobody any more, of one company or of two; the others still are', () => {
    const { w, me } = open(), [a, b, c] = [selling(w, 'media', 80 * M), selling(w, 'moda', 80 * M, me), selling(w, 'moda', 80 * M)];
    // At that age nobody lives another year, and at any other everybody does.
    w.pack.params.model.mortality = [{ fromAge: 0, probability: 0 }, { fromAge: 100, probability: 1 }];
    while (!isoFromDay(w.day).endsWith('-10-01')) advanceDay(w);
    for (const { id } of [a, b, c]) transfer(w, WORLD, id, 50 * M, 'seed');
    const old = () => star(w, 3, { birthDay: w.day - 101 * 366 }), [first, second, third, young] = [old(), old(), old(), star(w, 3)];
    for (const [company, id] of [[a, first], [a, young], [b, second], [c, first]] as const) signFace(w, company.id, id, 100);
    while (!isoFromDay(w.day).endsWith('-01-01')) advanceDay(w);
    expect([first, second, third, young].map((id) => w.persons[id]?.deathDay === null)).toEqual([false, false, false, true]);
    expect([a, b, c].map((one) => facesOf(w.companies[one.id]!).map(({ personId }) => personId))).toEqual([[young], [], []]);
    expect(w.news.filter(({ kind, data }) => kind === 'faceOver' && data.how === 'gone').map(({ companyId, personId }) => [companyId, personId])).toEqual([[b.id, second]]);
    sound(w);
  });

  it('what is voted is not done where the player leads it no more, or who was named has gone elsewhere', () => {
    const { w, me } = open(3_000_000), { c } = shared(w, me);
    expect(sign(w, c, me, ownMost(w, c))).toEqual({ ok: true });
    const motion = passed(w, w.motions[c.pendingMotionIds.at(-1)!]!);
    motion.reported = false;
    c.pendingMotionIds.push(motion.id);
    const stranger = mkPerson(w).id;
    transferShares(w, c.id, me, stranger, 600);
    c.ceoId = stranger;
    advanceDay(w);
    expect([motion.status, motion.voidWhy, facesOf(c)]).toEqual(['void', 'ceoChanged', []]);
  });

  it('of a listed one the public votes, by what it brings', () => {
    const { w, me } = open(3_000_000), c = selling(w, 'moda', 80 * M, me);
    transferShares(w, c.id, me, PUBLIC, 450);
    Object.assign(c, { listed: true, price: 1_000_00 });
    expect(sign(w, c, me, ownMost(w, c))).toEqual({ ok: true });
    const motion = w.motions[c.pendingMotionIds.at(-1)!]!;
    advanceDays(w, 40);
    expect([motion.status, motion.votes[PUBLIC]]).toEqual(['passed', 'yes']);
  });
});

describe('the offers that come by themselves', () => {
  /** What comes to somebody so popular in so many years, answering as told; the world stands still but for what companies look for. */
  function lived(years: number, followers: number, option: number, seed = 798, hasWords = true) {
    const { w, me } = open(followers, seed), days: number[] = [], cards: string[] = [], from: (number | null)[] = [];
    let fees = 0;
    w.player!.lifeSince = w.day - 400;
    // Of public life the offers alone: what the other occasions do to the profile is theirs (publicCards.test.ts).
    w.pack.lifeEvents = w.pack.lifeEvents.filter(({ theme, needs }) => theme !== 'public' || needs.includes('offerWaits')).filter(({ sameAs }) => hasWords || sameAs === undefined);
    for (let day = 0; day < years * 365; day++) {
      w.day += 1;
      stepLifeDay(w);
      for (const card of Object.values(w.player!.lifeCards)) {
        const isOffer = card.feeM !== undefined;
        if (isOffer) { days.push(w.day); cards.push(card.defId); from.push(card.companyId); fees += 12 * card.feeM!; }
        const { options } = lifeCardViews(w, me)[0]!;
        applyCommand(w, { c: 'answerLife', cardId: card.id, option: isOffer ? option : options.find(({ block }) => block === null)!.option });
        for (const c of facedBy(w, me)) c.faces = [];
      }
    }
    return { w, days, cards, from, fees };
  }

  it('are told in at least six ways, never the same twice in a row; and are the same offers, on the same days, as if there were only two', () => {
    for (const seed of [798, 5, 33]) {
      const { cards, w, ...rest } = lived(25, 3_000_000, 0, seed), { cards: two, w: other, ...asBefore } = lived(25, 3_000_000, 0, seed, false);
      expect(cards.length).toBeGreaterThanOrEqual(12);
      expect(new Set(cards).size).toBeGreaterThanOrEqual(6);
      expect(cards.filter((id, i) => id === cards[i - 1])).toEqual([]);
      expect(rest).toEqual(asBefore);
      const firstOf = (id: string) => w.pack.lifeEvents.find((def) => def.id === id)!.sameAs ?? id;
      expect(cards.map(firstOf)).toEqual(two);
      // Nothing else of a life goes another way for it.
      expect(Object.keys(w.player!.lifeLast).filter((id) => firstOf(id.split(':')[0]!) === id.split(':')[0]).length).toBeGreaterThan(0);
      expect(w.news.filter(({ kind }) => kind === 'lifeSettled').map(({ day, data }) => [day, firstOf(String(data.def)), data.option])).toEqual(other.news.filter(({ kind }) => kind === 'lifeSettled').map(({ day, data }) => [day, data.def, data.option]));
    }
  }, 240_000);

  it('never stop time more than twice a year, nor two within nine months; and may be let go by without harm', () => {
    const { w, days, cards } = lived(12, 3_000_000, 0);
    expect(days.length).toBeGreaterThanOrEqual(5);
    expect(days.every((day, i) => days.filter((other) => other >= day && other < day + 365).length <= 2 && (i === 0 || day >= addMonths(days[i - 1]!, 9)))).toBe(true);
    expect(new Set(cards).size).toBeGreaterThan(2);
    expect(w.player!.publicLife).toMatchObject({ followers: 3_000_000, credit: 0.7, earned: 0 });
    expect(facedBy(w, w.playerId!)).toEqual([]);
  }, 60_000);

  it('say who, how much, until when and what it would do; and are signed as they are, or begin to be talked about', () => {
    for (const option of [2, 1]) {
      const { w, me } = open(3_000_000);
      Object.assign(w.pack, { lifeEvents: w.pack.lifeEvents.filter(({ needs }) => needs.includes('offerWaits')) });
      w.pack.params.lifeEvents = { ...w.pack.params.lifeEvents, restDays: 1, firstDays: 1, perYear: 12 };
      while (Object.keys(w.player!.lifeCards).length === 0) { w.day += 1; stepLifeDay(w); }
      const [view] = lifeCardViews(w, me), [card] = Object.values(w.player!.lifeCards);
      expect(view).toMatchObject({ theme: 'public', person: null, company: { id: card!.companyId }, offer: { companyId: card!.companyId, payM: card!.feeM, years: 1, untilIso: view!.deadlineIso }, prudent: 0 });
      expect(card!.feeM).toBeGreaterThan(0);
      sound(w);
      expect(applyCommand(w, { c: 'answerLife', cardId: card!.id, option })).toEqual({ ok: true });
      if (option === 2) expect(facedBy(w, me).map((c) => [c.id, facesOf(c)[0]!.feeM])).toEqual([[card!.companyId, card!.feeM]]);
      else {
        expect(publicLifeView(w, me)!.offers).toMatchObject([{ companyId: card!.companyId, payM: card!.feeM }]);
        expect(bargainView(w, me, { kind: 'face', companyId: card!.companyId! }, me)).toMatchObject({ theirs: { payM: card!.feeM }, block: null });
      }
      sound(w);
    }
  });

  it('come from no company the player is already talking with; and the one of the card is not among those to propose oneself to', () => {
    const cardOf = (talksWithBest: boolean) => {
      const { w, me } = open(3_000_000);
      allLook(w);
      Object.assign(w.pack, { lifeEvents: w.pack.lifeEvents.filter(({ theme }) => theme === 'public') });
      w.pack.params.lifeEvents = { ...w.pack.params.lifeEvents, restDays: 1, firstDays: 1, perYear: 12 };
      while (Object.keys(w.player!.lifeCards).length === 0) {
        w.day += 1;
        const [best] = offersFor(w, me);
        if (talksWithBest && best !== undefined && w.player!.talks === undefined) beginTalks(w, best.c.id, me, { payM: best.payM, sharesPermille: 0 });
        stepLifeDay(w);
      }
      return { view: publicLifeView(w, me)!, companyId: Object.values(w.player!.lifeCards)[0]!.companyId! };
    };
    const free = cardOf(false), busy = cardOf(true), ids = busy.view.offers.map((one) => one.companyId);
    expect(free.view.offers.map((one) => one.companyId)).toEqual([free.companyId]);
    expect(free.view.listening.length).toBeGreaterThan(0);
    expect(free.view.listening.some((one) => one.companyId === free.companyId)).toBe(false);
    expect(ids).toHaveLength(2);
    expect(ids[1]).toBe(busy.companyId);
    expect(ids[0]).not.toBe(ids[1]);
  });

  it('of a company with a real name it is marked on the card, on the offer, on the contract and in the news, for the words to say nothing of what it thinks; of an invented one it is not', () => {
    for (const isReal of [false, true]) {
      const { w, me } = open(3_000_000), marks: unknown[] = [];
      Object.assign(w.pack, { lifeEvents: w.pack.lifeEvents.filter(({ theme }) => theme === 'public') });
      w.pack.params.lifeEvents = { ...w.pack.params.lifeEvents, restDays: 1, firstDays: 1, perYear: 12 };
      if (isReal) w.identities = { packId: 'x', title: 'x', companies: Object.fromEntries(w.companyIds.map((id) => [id, { city: null, logo: null }])), personIds: [], familyIds: [], drawnNames: {}, taken: { companies: [], people: [] } };
      while (Object.keys(w.player!.lifeCards).length === 0) { w.day += 1; stepLifeDay(w); }
      const [card] = Object.values(w.player!.lifeCards), [view] = lifeCardViews(w, me);
      marks.push(view!.company!.isReal, view!.offer!.isReal, publicLifeView(w, me)!.offers[0]!.isReal, workToday(w).cards[0]!.isReal);
      expect(applyCommand(w, { c: 'answerLife', cardId: card!.id, option: 2 })).toEqual({ ok: true });
      marks.push(publicLifeView(w, me)!.deals[0]!.isReal, ...newsView(w, me, 0, 10, true, ['lifeSettled', 'faceSigned']).rows.map((row) => row.isReal));
      expect(marks).toHaveLength(7);
      expect(new Set(marks)).toEqual(new Set([isReal ? true : undefined]));
    }
  });

  it('is taken back if the company can offer it no more', () => {
    const { w } = open(3_000_000);
    Object.assign(w.pack, { lifeEvents: w.pack.lifeEvents.filter(({ needs }) => needs.includes('offerWaits')) });
    w.pack.params.lifeEvents = { ...w.pack.params.lifeEvents, restDays: 1, firstDays: 1, perYear: 12 };
    while (Object.keys(w.player!.lifeCards).length === 0) { w.day += 1; stepLifeDay(w); }
    const c = w.companies[Object.values(w.player!.lifeCards)[0]!.companyId!]!;
    transfer(w, c.id, WORLD, Math.max(0, balance(w, c.id)) + 1, 'costs');
    applyCommand(w, { c: 'setLifestyle', level: 2 });
    applyCommand(w, { c: 'setLifestyle', level: 1 });
    expect(w.player!.lifeCards).toEqual({});
    expect(w.news.at(-1)).toMatchObject({ kind: 'lifeClosed', data: { why: 'changed' } });
  });
});

describe('what the pages read', () => {
  it('whom to look for: everybody known, real names too, best first; what they bring, what they ask, and why not; never what they have in mind', () => {
    const { w, me } = open(), c = selling(w, 'moda', 60 * M, me), rival = selling(w, 'moda', 60 * M, star(w, 5)), lia = star(w, 4.5);
    const ask = (more = {}) => soughtView(w, me, { post: post(c), among: 'market', name: '', sort: 'ability', onlyComing: false, offset: 0, limit: 100, ...more });
    const page = ask();
    expect(page.total).toBe(page.rows.length);
    expect(page.coming).toBeLessThan(page.total);
    const row = (id: Id) => page.rows.find(({ person }) => person.id === id)!;
    expect(row(lia)).toMatchObject({ sharesPermille: 0, answer: { comes: true }, face: { popularity: 4.5, belief: 'high', fit: 'fair' } });
    expect(row(rival.ceoId).answer).toEqual({ comes: false, why: 'worksForRival', unless: {} });
    expect(page.rows.every(({ face }, i) => i === 0 || face!.more.high <= page.rows[i - 1]!.face!.more.high)).toBe(true);
    expect(ask({ onlyComing: true }).total).toBe(page.coming);
    expect(ask({ sort: 'pay' }).rows[0]!.payM).toBeLessThanOrEqual(page.rows[0]!.payM);
    expect(ask({ name: w.persons[lia]!.lastName }).rows.map(({ person }) => person.id)).toContain(lia);
    expect(ask({ among: 'known' }).total).toBeLessThanOrEqual(page.total);
    expect(JSON.stringify([page, companyFacesView(w, me, c.id), publicLifeView(w, me)])).not.toMatch(/mind|worth/);
    expect(companyFacesView(w, me, rival.id)).toBeNull();
    // The same whoever asks first, and as it is signed.
    expect(row(lia).payM).toBe(faceAnswer(w, c, lia, faceMarket(w)).payM);
  });

  it('of who has a real name a refusal says neither what they think of the player nor what stands between them; and the engine decides as of anybody', () => {
    const { w, me } = open(), c = selling(w, 'moda', 60 * M, me), foes = [star(w, 4), star(w, 4)], [real, invented] = foes as [Id, Id], cold = star(w, 4), asking = { among: 'market', name: '', sort: 'ability', onlyComing: false, offset: 0, limit: 100 } as const;
    w.pack.params.search!.dislike.never = 0.5;
    for (const id of [...foes, cold]) meet(w, id);
    for (const id of foes) setTie(w, id, 'rival', 'card');
    w.identities = { packId: 'x', title: 'x', companies: {}, personIds: [real, cold], familyIds: [], drawnNames: {}, taken: { companies: [], people: [] } };
    expect(foes.map((id) => faceAnswer(w, c, id).why)).toEqual(['rival', 'rival']);
    c.execs.commercial = null;
    for (const asked of [post(c), { kind: 'cLevel', companyId: c.id, area: 'commercial' }] as const) {
      const row = (id: Id) => soughtView(w, me, { ...asking, post: asked, name: `${w.persons[id]!.firstName} ${w.persons[id]!.lastName}`, among: 'known' }).rows.find(({ person }) => person.id === id)!;
      for (const id of [real, cold]) expect(row(id), asked.kind).toMatchObject({ opinion: null, tie: null, answer: { comes: false, why: 'unavailable', unless: {} } });
      expect(row(invented), asked.kind).toMatchObject({ tie: 'rival', answer: { comes: false, why: 'rival' } });
      expect(row(invented).opinion).not.toBeNull();
    }
    // Nor does their place, sorted by what they think of the player: whatever that is, they stand where who is not known to think anything does.
    const order = () => soughtView(w, me, { ...asking, post: post(c), sort: 'opinion', among: 'known' }).rows.map(({ person }) => person.id), was = order();
    note(w, real, me, 'savedCompany');
    note(w, cold, me, 'lostMoney');
    note(w, real, me, 'madeRich');
    expect(order()).toEqual(was);
    const hired = () => soughtView(w, me, { ...asking, post: { kind: 'cLevel', companyId: c.id, area: 'commercial' }, sort: 'opinion', among: 'known' }).rows.map(({ person }) => person.id), stood = hired();
    for (let i = 0; i < 3; i++) note(w, cold, me, 'lostMoney');
    expect(hired()).toEqual(stood);
    // Nor do the reasons of an answer to a bargain, whoever is asked.
    w.pack.params.search!.dislike.never = -1;
    const [lia, pia] = [star(w, 4), star(w, 4)];
    w.identities!.personIds.push(lia);
    for (const id of [lia, pia]) { meet(w, id); note(w, id, me, 'savedCompany'); note(w, id, me, 'madeRich'); }
    const says = (id: Id) => { const { helps, hinders } = bargainView(w, me, post(c), id)!.why; return [...helps, ...hinders]; };
    for (const what of ['opinion', 'character']) expect(says(lia)).not.toContain(what);
    expect(says(pia)).toContain('opinion');
  });

  it('why one is known, and where each presence would lead; what it brings to their company; and their place among all', () => {
    const { w, me } = open(20_000), c = selling(w, 'moda', 60 * M, me);
    const { company, fame, rich, house, shown } = partsOfMine(w);
    expect(1 - (1 - company) * (1 - fame) * (1 - rich) * (1 - house) * (1 - shown)).toBeCloseTo(popularityGoal(w).get(me)!, 10);
    const view = publicLifeView(w, me)!;
    expect(view.towards.reserved).toBe(0);
    expect(view.towards.bold).toBeGreaterThan(view.towards.normal);
    expect(view.clients).toMatchObject({ companyId: c.id, partY: expect.any(Number) });
    expect(popularView(w, me).mine).toBeGreaterThan(0);
    w.persons[me]!.repPublic = 0;
    expect(publicLifeView(w, me)!.moves[0]).toMatchObject({ way: 'up' });
    w.persons[me]!.repPublic = 1;
    expect(publicLifeView(w, me)!.moves).toEqual([{ why: 'time', way: 'down' }]);
    Object.assign(w.player!.publicLife, { presence: 'normal', before: { presence: 'bold', until: w.day + 9 } });
    expect(publicLifeView(w, me)!.moves).toEqual([{ why: 'shown', way: 'down' }]);
  });
});
