/** What the partners of a holding keep in mind of a deal between it and who commands it (R223): whoever lost by it says no to the next, and thinks the worse of them. */
import { describe, expect, it } from 'vitest';
import { opinionOf, seenOpinion } from '../../src/engine/bonds';
import { syncBoard } from '../../src/engine/board';
import { addMonths, nextQuarterStart } from '../../src/engine/calendar';
import { issueShares, multiplyShares, transferShares } from '../../src/engine/captable';
import { applyCommand } from '../../src/engine/commands';
import { publicWorth } from '../../src/engine/fairPrice';
import { openMotion } from '../../src/engine/governance';
import { checkInvariants } from '../../src/engine/invariants';
import { balance, transfer } from '../../src/engine/ledger';
import { endCompany } from '../../src/engine/lifecycle';
import { stepHoldingsQuarter } from '../../src/engine/partners';
import { termsOf } from '../../src/engine/reshape';
import { deserialize, serialize } from '../../src/engine/save';
import { advanceDay } from '../../src/engine/tick';
import { PUBLIC, RESHAPES, WORLD } from '../../src/engine/types';
import type { Id, Motion, World } from '../../src/engine/types';
import { actingView, groupPreviewView } from '../../src/engine/views';
import { mkCompany, mkHolding, mkPerson, withPlayer } from './helpers';

const reasonsOf = (w: World, from: Id) => seenOpinion(w, from)?.reasons ?? [];
const me = (w: World) => w.playerId!;
const OK = { ok: true };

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
  const h = mkHolding(w, { ceoId: me(w), holders: [[me(w), 600_000], [partner, 400_000]], cash: 100_000_000_000_00 });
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
    expect(h.holding.lastDeal).toMatchObject({ companyId: a!.id, way: 'in', shares: 100, withId: me(w) });
    losesWorth(w, a!.id);
    expect(price(a!.id)).toBeLessThan(0.9 * before);
    const day = h.holding.lastDeal!.day;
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
    even.h.holding.lastDeal!.value = Math.round(even.h.holding.lastDeal!.value * 1.02);
    expect(even.deal(even.works[1]!.id, 'in').status).toBe('passed');
    even.h.holding.lastDeal!.value = Math.round(even.h.holding.lastDeal!.value * 1.1);
    expect(even.deal(even.works[1]!.id, 'in').status).toBe('rejected');
  });

  it('nor when somebody else commands it; the public remembers too, and so does who sold too cheap', () => {
    const { w, works: [a, b], h, deal } = scene(() => PUBLIC);
    Object.assign(h, { listed: true, price: 100_000_00 });
    h.holding.listedOn = w.day;
    transferShares(w, a!.id, me(w), h.id, 200);
    expect(deal(a!.id, 'out').status).toBe('passed');
    expect(h.holding.lastDeal).toMatchObject({ way: 'out' });
    transfer(w, WORLD, a!.id, 1_000_000_000_00, 'seed');
    w.day = nextQuarterStart(nextQuarterStart(w.day));
    expect(deal(b!.id, 'in').status).toBe('rejected');
    h.holding.lastDeal!.withId = mkPerson(w).id;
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
    expect(split.h.holding.lastDeal!.shares).toBe(1_000);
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
    expect(h.holding.lastDeal).toBeUndefined();
  });
});

it('a preview says from which day the same shares may go back, two years after they came', () => {
  const { w, works: [a], h, deal } = scene();
  expect(deal(a!.id, 'in').status).toBe('passed');
  const { day } = h.holding.lastDeal!;
  const shown = groupPreviewView(w, me(w), { c: 'takeBranch', holdingId: h.id, subId: a!.id, shares: 1 })!;
  expect(shown.refusal).toBe('dealtLately');
  const back = new Date(Date.UTC(2000, 0, 1 + day + 730)).toISOString().slice(0, 10);
  expect(shown.backIso).toBe(back);
  // They may sell it more, and have none of it back.
  const acting = actingView(w, me(w), a!.id, h.id)!;
  expect([acting.backIn, acting.backOut]).toEqual([undefined, back]);
});
