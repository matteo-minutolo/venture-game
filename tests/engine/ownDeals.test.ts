/** What the partners of a holding keep in mind of a deal between it and who commands it (R223): whoever lost by it says no to the next, and thinks the worse of them. */
import { describe, expect, it } from 'vitest';
import { opinionOf, seenOpinion } from '../../src/engine/bonds';
import { voiceOf } from '../../src/engine/blocs';
import { syncBoard } from '../../src/engine/board';
import { addMonths, nextQuarterStart } from '../../src/engine/calendar';
import { issueShares, multiplyShares, transferShares } from '../../src/engine/captable';
import { applyCommand } from '../../src/engine/commands';
import { publicWorth } from '../../src/engine/fairPrice';
import { openMotion } from '../../src/engine/governance';
import { checkInvariants } from '../../src/engine/invariants';
import { balance, transfer } from '../../src/engine/ledger';
import { endCompany } from '../../src/engine/lifecycle';
import { dealtLately, keepInMind, lostByDeals, noteDealt } from '../../src/engine/ownDeals';
import { stepHoldingsQuarter } from '../../src/engine/partners';
import { changeAtOnce, newContribution, termsOf } from '../../src/engine/reshape';
import { bringKin } from '../../src/engine/people';
import { beginWedding } from '../../src/engine/household';
import { deserialize, serialize } from '../../src/engine/save';
import { advanceDay } from '../../src/engine/tick';
import { ESCROW, PUBLIC, RESHAPES, WORLD } from '../../src/engine/types';
import type { Company, Id, Motion, World } from '../../src/engine/types';
import { actingView, groupPreviewView } from '../../src/engine/views';
import { mkCompany, mkHolding, mkPerson, withPlayer } from './helpers';

const reasonsOf = (w: World, from: Id) => seenOpinion(w, from)?.reasons ?? [];
const me = (w: World) => w.playerId!;
const OK = { ok: true };
const last = ({ holding }: Company) => holding!.deals!.at(-1)!;

/** A holding on which the player decides, with a partner and the public; and two companies that are the player's. */
function scene(partnerId?: (w: World) => Id) {
  const w = withPlayer('large');
  transfer(w, WORLD, me(w), 1_000_000_000_00, 'seed');
  const works = [1, 2].map(() => {
    const c = mkCompany(w, { stage: 'mature', ceoId: mkPerson(w).id, foundedDay: w.day - 4_000 });
    issueShares(w, c.id, me(w), 1_000);
    transfer(w, WORLD, c.id, 1_000_000_000_00, 'seed');
    return c;
  });
  const partner = partnerId?.(w) ?? mkPerson(w).id;
  const h = mkHolding(w, { ceoId: me(w), holders: [[me(w), 600_000], [partner, 400_000]], cash: 1_000_000_000_00 });
  const price = (id: Id) => Math.round(publicWorth(w, w.companies[id]!) / w.companies[id]!.sharesOutstanding);
  /** The player sells to the holding, or buys from it; what the vote came to. */
  const deal = (id: Id, way: 'in' | 'out', shares = 100): Motion => {
    const cmd = { c: 'offerBuyPrivate', companyId: id, sellerId: way === 'in' ? me(w) : h.id, shares, pricePerShare: price(id), ...(way === 'in' && { via: h.id }) } as const;
    expect(applyCommand(w, cmd)).toEqual(OK);
    const m = w.motions[h.pendingMotionIds.at(-1)!]!;
    for (let day = 0; day < 40 && m.status === 'open'; day++) advanceDay(w);
    return m;
  };
  return { w, works, partner, h, deal, price };
}
/** The company is worth so much of what it was, for all that anybody can tell. */
const losesWorth = (w: World, id: Id) => {
  transfer(w, id, WORLD, balance(w, id), 'costs');
  w.day = nextQuarterStart(nextQuarterStart(w.day));
};

describe('whoever has lost by a deal of the holding with who commands it', () => {
  it('says no to the next for five years, whatever its price, and to no other', () => {
    const { w, works: [a, b], partner, h, deal, price } = scene();
    const before = price(a!.id);
    expect(deal(a!.id, 'in').status).toBe('passed');
    expect(last(h)).toMatchObject({ companyId: a!.id, way: 'in', shares: 100, withId: me(w) });
    losesWorth(w, a!.id);
    expect(price(a!.id)).toBeLessThan(0.9 * before);
    const day = last(h).day;
    // At the middle, and of another company: it is of the two of them that they think.
    expect([deal(b!.id, 'in').status, w.motions[w.motionIds.at(-1)!]!.votes[partner]]).toEqual(['rejected', 'no']);
    // With a stranger it is another matter.
    const stranger = mkPerson(w, { familyId: w.nextId++ }).id;
    transferShares(w, b!.id, me(w), stranger, 100);
    const other = openMotion(w, h.id, 'related', me(w), { companyId: b!.id, fromId: stranger, toId: h.id, shares: 10, pricePerShare: price(b!.id) });
    advanceDay(w);
    expect(other.votes[partner]).toBe('yes');
    // And a change of the group with who commands it is one of the kind.
    const change = openMotion(w, h.id, 'reshape', me(w), { what: RESHAPES.indexOf('contribute'), companyId: b!.id, otherId: h.id, shares: 10, newShares: termsOf(w, h.id, b!.id, 10, me(w)), fromId: me(w) });
    advanceDay(w);
    expect(change.votes[partner]).toBe('no');
    while (h.pendingMotionIds.length > 0) advanceDay(w);
    expect(checkInvariants(w)).toEqual([]);
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
    // Five years later it is forgotten.
    w.day = addMonths(day, 60) + 1;
    expect(deal(b!.id, 'in').status).toBe('passed');
  });

  it('not who has gained by it, nor who came after, nor for what is within the three hundredths of any price', () => {
    const gained = scene();
    expect(gained.deal(gained.works[0]!.id, 'in').status).toBe('passed');
    transfer(gained.w, WORLD, gained.works[0]!.id, 1_000_000_000_00, 'seed');
    gained.w.day = nextQuarterStart(nextQuarterStart(gained.w.day));
    expect(gained.deal(gained.works[1]!.id, 'in').status).toBe('passed');

    const after = scene();
    expect(after.deal(after.works[0]!.id, 'in').status).toBe('passed');
    losesWorth(after.w, after.works[0]!.id);
    const late = mkPerson(after.w).id;
    transferShares(after.w, after.h.id, after.partner, late, 400_000);
    syncBoard(after.w, after.h);
    expect(after.deal(after.works[1]!.id, 'in').status).toBe('passed');

    const even = scene();
    expect(even.deal(even.works[0]!.id, 'in').status).toBe('passed');
    last(even.h).value = Math.round(last(even.h).value * 1.02);
    expect(even.deal(even.works[1]!.id, 'in').status).toBe('passed');
    last(even.h).value = Math.round(last(even.h).value * 1.5);
    expect(even.deal(even.works[1]!.id, 'in').status).toBe('rejected');
  });

  it('nor when somebody else commands it; the public remembers too, and so does who sold too cheap', () => {
    const { w, works: [a, b], h, deal } = scene(() => PUBLIC);
    Object.assign(h, { listed: true, price: 100_000_00 });
    h.holding.listedOn = w.day;
    transferShares(w, a!.id, me(w), h.id, 200);
    expect(deal(a!.id, 'out').status).toBe('passed');
    expect(last(h)).toMatchObject({ way: 'out' });
    transfer(w, WORLD, a!.id, 1_000_000_000_00, 'seed');
    w.day = nextQuarterStart(nextQuarterStart(w.day));
    expect(deal(b!.id, 'in').status).toBe('rejected');
    last(h).withId = mkPerson(w).id;
    expect(deal(b!.id, 'in').status).toBe('passed');
  });

  it('a company that has failed was worth nothing; shares that are split are as many times more', () => {
    const failed = scene();
    failed.deal(failed.works[0]!.id, 'in');
    endCompany(failed.w, failed.works[0]!.id, 'bankrupt');
    expect(failed.deal(failed.works[1]!.id, 'in').status).toBe('rejected');
    const split = scene();
    split.deal(split.works[0]!.id, 'in');
    multiplyShares(split.w, split.works[0]!.id, 10);
    expect(last(split.h).shares).toBe(1_000);
    expect(split.deal(split.works[1]!.id, 'in').status).toBe('passed');
  });

  it('thinks the worse of the player, once, with a reason that has its words', () => {
    const { w, works: [a], partner, h, deal } = scene();
    deal(a!.id, 'in');
    stepHoldingsQuarter(w);
    const before = opinionOf(w, partner, me(w));
    expect(reasonsOf(w, partner).some(({ kind }) => kind === 'ownDeal')).toBe(false);
    losesWorth(w, a!.id);
    stepHoldingsQuarter(w);
    const after = opinionOf(w, partner, me(w));
    expect(after).toBeLessThan(before - 5);
    expect(reasonsOf(w, partner)).toContainEqual(expect.objectContaining({ kind: 'ownDeal', companyId: h.id }));
    stepHoldingsQuarter(w);
    expect(opinionOf(w, partner, me(w))).toBe(after);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('where nobody else is in it there is nothing to remember', () => {
    const { w, works: [a], partner, h } = scene();
    transferShares(w, h.id, partner, me(w), 400_000);
    syncBoard(w, h);
    expect(applyCommand(w, { c: 'contribute', holdingId: h.id, companyId: a!.id, shares: 100, newShares: termsOf(w, h.id, a!.id, 100, me(w)) })).toEqual(OK);
    expect(h.holding.deals).toBeUndefined();
  });
});

describe('nobody gets round it (R240)', () => {
  it('by a tiny deal after the one that went badly, nor by many of them', () => {
    for (const howMany of [1, 12]) {
      const { w, works: [a, b], h, deal } = scene();
      expect(deal(a!.id, 'in', 300).status).toBe('passed');
      for (let i = 0; i < howMany; i++) expect(deal(b!.id, 'in', 1).status).toBe('passed');
      losesWorth(w, a!.id);
      expect(deal(b!.id, 'in').status).toBe('rejected');
      expect(h.holding.deals!.length).toBeLessThanOrEqual(8);
      expect(h.holding.deals).toContainEqual(expect.objectContaining({ companyId: a!.id, shares: 300 }));
      expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
    }
  }, 60_000);

  it('by putting the holding into another', () => {
    const { w, works: [a, b], partner, h, deal } = scene();
    deal(a!.id, 'in');
    losesWorth(w, a!.id);
    const into = mkHolding(w, { ceoId: me(w), holders: [[me(w), 1_000_000]], cash: 1_000_000_000_00 });
    changeAtOnce(w, me(w), { what: RESHAPES.indexOf('merge'), companyId: h.id, otherId: into.id, shares: 0, newShares: 0, fromId: h.id }, 2_000_000, 0);
    expect([w.companies[h.id], (into.shares[partner] ?? 0) > 0]).toEqual([undefined, true]);
    expect(dealtLately(w, into.id, a!.id, 'out')).toBe(true);
    const m = openMotion(w, into.id, 'related', me(w), { companyId: b!.id, fromId: me(w), toId: into.id, shares: 10, pricePerShare: 1 });
    advanceDay(w);
    expect([lostByDeals(w, into, partner), m.votes[partner]]).toEqual([true, 'no']);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('by another holding: one beneath, where the partners of the one above are asked, or one beside with the same partner', () => {
    const { w, works: [a, b], partner, h, deal, price } = scene();
    const low = mkHolding(w, { ceoId: me(w), holders: [[h.id, 1_000_000]], cash: 1_000_000_000_00 });
    const beside = mkHolding(w, { ceoId: me(w), holders: [[me(w), 600_000], [partner, 400_000]], cash: 1_000_000_000_00 });
    for (const one of [low, beside]) syncBoard(w, one);
    const sell = (id: Id, holdingId: Id) => {
      expect(applyCommand(w, { c: 'offerBuyPrivate', companyId: id, sellerId: me(w), shares: 10, pricePerShare: price(id), via: holdingId })).toEqual(OK);
      const m = w.motions[w.companies[holdingId]!.pendingMotionIds.at(-1)!]!;
      for (let day = 0; day < 40 && m.status === 'open'; day++) advanceDay(w);
      return [m.status, m.votes[partner]];
    };
    // Of all that there is under theirs they have their part, and their say.
    expect(sell(b!.id, low.id)).toEqual(['passed', 'yes']);
    expect(low.holding.deals).toMatchObject([{ companyId: b!.id, who: [partner] }]);
    deal(a!.id, 'in');
    losesWorth(w, a!.id);
    expect([sell(b!.id, low.id), sell(b!.id, beside.id)]).toEqual([['rejected', 'no'], ['rejected', 'no']]);
    // Nor do the same shares come back by the one beside.
    expect(applyCommand(w, { c: 'offerBuyPrivate', companyId: a!.id, sellerId: h.id, shares: 1, pricePerShare: 1 })).toEqual({ ok: false, error: 'dealtLately' });
    changeAtOnce(w, me(w), newContribution({ companyId: a!.id, holdingId: low.id, shares: 50, newShares: 1, fromId: h.id }), 1, 0);
    expect([dealtLately(w, low.id, a!.id, 'out'), dealtLately(w, beside.id, a!.id, 'out')]).toEqual([true, true]);
    expect(checkInvariants(w)).toEqual([]);
  }, 60_000);

  it('by a relative: what they sell to the holding is kept in mind as if the player had, and does not go back for two years', () => {
    const { w, works: [a, b], partner, h, deal, price } = scene();
    const spouse = bringKin(w, { firstName: 'Bruno', lastName: 'Costa', sex: 'm', birthDay: w.day - 40 * 366, familyId: null }).id;
    beginWedding(w, me(w), spouse, { ownWorth: 0, warmth: 80 });
    transferShares(w, a!.id, me(w), spouse, 300);
    expect(applyCommand(w, { c: 'offerBuyPrivate', companyId: a!.id, sellerId: spouse, shares: 200, pricePerShare: price(a!.id), via: h.id })).toEqual(OK);
    // The others agree first; then the relative answers, and to so much more they say yes.
    for (let day = 0; day < 60 && Object.keys(w.player!.offers).length === 0; day++) advanceDay(w);
    const [offer] = Object.values(w.player!.offers);
    transfer(w, h.id, ESCROW, offer!.shares * offer!.pricePerShare, 'purchase');
    offer!.pricePerShare *= 2;
    for (let day = 0; day < 60 && (a!.shares[h.id] ?? 0) === 0; day++) advanceDay(w);
    expect(a!.shares[h.id]).toBe(200);
    expect(last(h)).toMatchObject({ companyId: a!.id, way: 'in', shares: 200, withId: me(w), who: [partner] });
    expect(dealtLately(w, h.id, a!.id, 'out')).toBe(true);
    losesWorth(w, a!.id);
    expect(deal(b!.id, 'in').status).toBe('rejected');
    expect(checkInvariants(w)).toEqual([]);
    // And what has gone out to the player does not come back from a relative.
    h.holding.dealt = { [b!.id]: { out: w.day } };
    transferShares(w, b!.id, me(w), spouse, 100);
    expect(applyCommand(w, { c: 'offerBuyPrivate', companyId: b!.id, sellerId: spouse, shares: 10, pricePerShare: price(b!.id), via: h.id })).toEqual({ ok: false, error: 'dealtLately' });
  }, 60_000);

  it('nor by having only relatives in it: they are not asked, but whoever has lost holds it against the player, and who dealt does not', () => {
    for (const dealer of ['me', 'brother'] as const) {
      const { w, works: [a] } = scene();
      const [brother, sister] = [1, 2].map(() => mkPerson(w, { familyId: w.persons[me(w)]!.familyId }).id) as [Id, Id];
      const h = mkHolding(w, { ceoId: me(w), holders: [[me(w), 600_000], [brother, 200_000], [sister, 200_000]], cash: 1_000_000_000_00 });
      syncBoard(w, h);
      noteDealt(w, h.id, a!.id, 'in', dealer === 'me' ? me(w) : brother, 100, Math.round(publicWorth(w, a!) / 10));
      expect(last(h)).toMatchObject({ withId: me(w), who: dealer === 'me' ? [brother, sister] : [sister] });
      losesWorth(w, a!.id);
      stepHoldingsQuarter(w);
      const holds = (id: Id) => w.bonds[id]?.some(({ to, notes }) => to === me(w) && notes.some(([kind]) => kind === 'ownDeal')) ?? false;
      expect([holds(brother), holds(sister)]).toEqual([dealer === 'me', true]);
      expect(checkInvariants(w)).toEqual([]);
    }
  });

  it('nor by whoever comes to decide for a holding that was a partner: what it had lost they remember, as it was before (R223)', () => {
    for (const nobody of [false, true]) {
      const { w, works: [a, b] } = scene();
      const [before, after] = [mkPerson(w).id, mkPerson(w).id];
      const between = mkHolding(w, { ceoId: nobody ? after : before, holders: nobody ? [[before, 500], [after, 500]] : [[before, 1_000]] });
      const h = mkHolding(w, { ceoId: me(w), holders: [[me(w), 600_000], [between.id, 400_000]], cash: 1_000_000_000_00 });
      if (nobody) between.holding.blockedSince = w.day;
      for (const one of [between, h]) syncBoard(w, one);
      expect(voiceOf(w, between.id)).toBe(nobody ? null : before);
      noteDealt(w, h.id, a!.id, 'in', me(w), 100, Math.round(publicWorth(w, a!) / 10));
      expect(last(h).who).toEqual(nobody ? [between.id] : [before, between.id]);
      losesWorth(w, a!.id);
      between.holding.blockedSince = null;
      transferShares(w, between.id, before, after, nobody ? 500 : 1_000);
      expect([voiceOf(w, between.id), lostByDeals(w, h, after)]).toEqual([after, true]);
      const m = openMotion(w, h.id, 'related', me(w), { companyId: b!.id, fromId: me(w), toId: h.id, shares: 10, pricePerShare: Math.round(publicWorth(w, b!) / b!.sharesOutstanding) });
      stepHoldingsQuarter(w);
      advanceDay(w);
      expect(m.votes[after]).toBe('no');
      expect(w.bonds[after]?.some(({ to, notes }) => to === me(w) && notes.some(([kind]) => kind === 'ownDeal'))).toBe(true);
    }
  });

  it('new shares that a holding buys of a company of theirs are kept in mind too, and may go where they like', () => {
    const { w, works: [a], partner, h } = scene();
    keepInMind(w, h.id, a!.id, 'in', a!.id, 50, 1_000_00);
    expect(last(h)).toMatchObject({ companyId: a!.id, who: [partner] });
    expect([h.holding.dealt, dealtLately(w, h.id, a!.id, 'out')]).toEqual([undefined, false]);
    const stranger = mkCompany(w, { ceoId: mkPerson(w, { familyId: w.nextId++ }).id });
    keepInMind(w, h.id, stranger.id, 'in', stranger.id, 50, 1_000_00);
    expect(h.holding.deals).toHaveLength(1);
  });
});

describe('a merger is a deal of who decides for both, where the partners are not the same (R247)', () => {
  /** Another holding of the player's, over so many shares of a company, with that partner in it for so much. */
  const over = (w: World, companyId: Id, partnerId: Id | null = null, theirs = 0) => {
    const { id } = mkHolding(w, { ceoId: me(w), holders: [[me(w), 1_000 - theirs], ...(partnerId === null || theirs === 0 ? [] : [[partnerId, theirs] as [Id, number]])], cash: 0 });
    transferShares(w, companyId, me(w), id, 900);
    syncBoard(w, w.companies[id]!);
    return w.companies[id] as Company & { holding: NonNullable<Company['holding']> };
  };
  /** Asks for it, and lets them answer: how it ended for each that was asked. */
  const merging = (w: World, fromId: Id, intoId: Id): string[] => {
    const before = w.motionIds.length;
    expect(applyCommand(w, { c: 'mergeHoldings', fromId, intoId })).toEqual(OK);
    for (let day = 0; day < 90 && w.companies[fromId] !== undefined && w.motionIds.slice(before).some((id) => w.motions[id]!.status === 'open'); day++) advanceDay(w);
    return w.motionIds.slice(before).map((id) => w.motions[id]!).filter(({ kind }) => kind === 'reshape').map(({ status }) => status);
  };

  it('whoever has lost by one before says no to it, whichever of the two goes into the other', () => {
    for (const into of ['theirs', 'mine'] as const) {
      const { w, works: [a, b], partner, h, deal } = scene();
      expect(deal(a!.id, 'in').status).toBe('passed');
      losesWorth(w, a!.id);
      const own = over(w, b!.id);
      expect(merging(w, ...(into === 'theirs' ? [own.id, h.id] as const : [h.id, own.id] as const)), into).toEqual(['rejected']);
      expect([w.companies[own.id] !== undefined, w.companies[h.id] !== undefined, w.motions[w.motionIds.at(-1)!]!.votes[partner]]).toEqual([true, true, 'no']);
    }
  });

  it('what comes in by it is kept in mind as if it had been brought in, by who had no part of it', () => {
    for (const into of ['theirs', 'mine'] as const) {
      const { w, works: [a, b], partner, h, deal } = scene();
      const own = over(w, a!.id);
      expect(merging(w, ...(into === 'theirs' ? [own.id, h.id] as const : [h.id, own.id] as const)), into).toEqual(['passed']);
      const left = (w.companies[h.id] ?? w.companies[own.id])!;
      expect(left.holding!.deals, into).toMatchObject([{ companyId: a!.id, way: 'in', shares: 900, withId: me(w), who: [partner] }]);
      expect(checkInvariants(w)).toEqual([]);
      expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
      losesWorth(w, a!.id);
      stepHoldingsQuarter(w);
      expect([lostByDeals(w, left, partner), reasonsOf(w, partner).some(({ kind }) => kind === 'ownDeal')]).toEqual([true, true]);
      if (into === 'mine') continue;
      // Nor by another merger, nor in the plain way.
      expect(deal(b!.id, 'in').status).toBe('rejected');
      expect(merging(w, over(w, b!.id).id, h.id)).toEqual(['rejected']);
    }
  });

  it('its shares do not go back within two years, nor come back by one if they have gone out', () => {
    const { w, works: [a, b], h, deal, price } = scene();
    expect(merging(w, over(w, a!.id).id, h.id)).toEqual(['passed']);
    expect(applyCommand(w, { c: 'offerBuyPrivate', companyId: a!.id, sellerId: h.id, shares: 10, pricePerShare: price(a!.id) })).toEqual({ ok: false, error: 'dealtLately' });
    w.day = addMonths(w.day, 25);
    expect(dealtLately(w, h.id, a!.id, 'out')).toBe(false);
    // How it has gone meanwhile is another matter.
    delete h.holding.deals;
    expect(deal(a!.id, 'out').status).toBe('passed');
    const own = over(w, b!.id);
    transferShares(w, a!.id, me(w), own.id, 50);
    const merge = { c: 'mergeHoldings', fromId: own.id, intoId: h.id } as const;
    expect(applyCommand(w, merge)).toEqual({ ok: false, error: 'dealtLately' });
    const shown = groupPreviewView(w, me(w), merge)!;
    expect([shown.refusal, shown.backIso! > '2000']).toEqual(['dealtLately', true]);
    w.day = addMonths(w.day, 25);
    expect(groupPreviewView(w, me(w), merge)!.refusal).toBeNull();
  });

  it('between two with the same partners, each with as much of both, it is free: nothing is written, and nobody says no for the past', () => {
    const { w, works: [a, b], partner, h, deal } = scene();
    expect(deal(a!.id, 'in').status).toBe('passed');
    losesWorth(w, a!.id);
    const other = over(w, b!.id, partner, 400);
    expect(merging(w, other.id, h.id)).toEqual(['passed', 'passed']);
    expect([h.holding.deals!.map(({ companyId }) => companyId), h.holding.dealt![b!.id]]).toEqual([[a!.id], undefined]);
  });

  it('with the same partner, but for much less of the one, it is not', () => {
    const { w, works: [, b], partner, h } = scene(), little = over(w, b!.id, partner, 20);
    expect(merging(w, little.id, h.id)).toEqual(['passed', 'passed']);
    // What each of the two had is new to who had less of it.
    expect(h.holding.deals).toMatchObject([{ companyId: b!.id, who: [partner] }]);
  });

  it('nor where one is decided for by a relative; with somebody else it is nobody’s but theirs', () => {
    for (const who of ['spouse', 'stranger'] as const) {
      const { w, works: [a], partner, h } = scene();
      const id = who === 'stranger' ? mkPerson(w, { familyId: w.nextId++ }).id : bringKin(w, { firstName: 'Bruno', lastName: 'Costa', sex: 'm', birthDay: w.day - 40 * 366, familyId: null }).id;
      if (who === 'spouse') beginWedding(w, me(w), id, { ownWorth: 0, warmth: 80 });
      const theirs = mkHolding(w, { ceoId: id, holders: [[id, 1_000]], cash: 0 });
      transferShares(w, a!.id, me(w), theirs.id, 900);
      changeAtOnce(w, me(w), { what: RESHAPES.indexOf('merge'), companyId: theirs.id, otherId: h.id, shares: 0, newShares: 0, fromId: theirs.id }, 100_000, 0);
      expect(h.holding.deals ?? [], who).toMatchObject(who === 'spouse' ? [{ companyId: a!.id, withId: me(w), who: [partner] }] : []);
    }
  });
});

describe('what is lost counts from a fiftieth of what the holding is worth (R247)', () => {
  /** After a deal by which so much of the holding, as a part of it, is lost; and as many again of the same. */
  const lost = (part: number, times = 1) => {
    const s = scene(), { w, works: [a, b], partner, h } = s;
    for (let i = 0; i < times; i++) {
      const c = i % 2 === 0 ? a! : b!;
      noteDealt(w, h.id, c.id, 'in', me(w), 1, s.price(c.id));
      last(h).value = Math.round(s.price(c.id) + part * publicWorth(w, h));
    }
    stepHoldingsQuarter(w);
    return { ...s, partner, resents: () => reasonsOf(w, partner).filter(({ kind }) => kind === 'ownDeal').length };
  };

  it('on both sides of it, for the vote and for the opinion', () => {
    const [less, more] = [lost(0.0199), lost(0.0201)];
    expect([less, more].map(({ w, h, partner, resents }) => [lostByDeals(w, h, partner), resents()])).toEqual([[false, 0], [true, 1]]);
    expect(less.deal(less.works[1]!.id, 'in').status).toBe('passed');
    expect(more.deal(more.works[1]!.id, 'in').status).toBe('rejected');
    expect(more.w.pack.params.holding.lossPart).toBe(0.02);
  });

  it('many small ones add up; and what they hold against the player is felt once, until as much again is lost', () => {
    const { w, h, partner, resents, price, works: [a] } = lost(0.007, 3);
    expect([lostByDeals(w, h, partner), h.holding.deals!.every(({ felt }) => felt === true)]).toEqual([true, true]);
    const before = resents(), opinion = opinionOf(w, partner, me(w));
    expect(before).toBeGreaterThan(0);
    // One more of little changes nothing of what they think.
    noteDealt(w, h.id, a!.id, 'in', me(w), 1, price(a!.id));
    last(h).value = Math.round(price(a!.id) + 0.007 * publicWorth(w, h));
    stepHoldingsQuarter(w);
    expect([opinionOf(w, partner, me(w)), last(h).felt]).toEqual([opinion, undefined]);
    // Two are not enough.
    const two = lost(0.007, 2);
    expect([lostByDeals(two.w, two.h, two.partner), two.resents()]).toEqual([false, 0]);
  });

  it('of several holdings of the same person they are counted together', () => {
    const { w, works: [a], partner, h, price } = lost(0.012);
    const beside = mkHolding(w, { ceoId: me(w), holders: [[me(w), 600_000], [partner, 400_000]], cash: 1_000_000_000_00 });
    syncBoard(w, beside);
    expect(lostByDeals(w, beside, partner)).toBe(false);
    noteDealt(w, beside.id, a!.id, 'in', me(w), 1, price(a!.id));
    last(beside).value = Math.round(price(a!.id) + 0.012 * publicWorth(w, beside));
    expect([lostByDeals(w, beside, partner), lostByDeals(w, h, partner)]).toEqual([true, true]);
  });
});

it('a preview says from which day the same shares may go back, two years after they came', () => {
  const { w, works: [a], h, deal } = scene();
  expect(deal(a!.id, 'in').status).toBe('passed');
  const { day } = last(h);
  const shown = groupPreviewView(w, me(w), { c: 'takeBranch', holdingId: h.id, subId: a!.id, shares: 1 })!;
  expect(shown.refusal).toBe('dealtLately');
  const back = new Date(Date.UTC(2000, 0, 1 + day + 730)).toISOString().slice(0, 10);
  expect(shown.backIso).toBe(back);
  // They may sell it more, and have none of it back.
  const acting = actingView(w, me(w), a!.id, h.id)!;
  expect([acting.backIn, acting.backOut]).toEqual([undefined, back]);
});
