/** Where holdings with others in them and what people leave meet: pacts, deals through a relative, and what goes on, or does not, with whoever is played next. */
import { describe, expect, it } from 'vitest';
import { blocOf, byHand, decidedBy, heldBy, holdingsDecidedBy, voiceOf } from '../../src/engine/blocs';
import { note, seenOpinion } from '../../src/engine/bonds';
import { basisOf } from '../../src/engine/basis';
import { addMonths, nextQuarterStart } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { setExtra } from '../../src/engine/columns';
import { applyCommand } from '../../src/engine/commands';
import { publicWorth } from '../../src/engine/fairPrice';
import { dayAfterChoosing, dayAfterRetiring } from '../../src/engine/dayAfter';
import { openMotion } from '../../src/engine/governance';
import { greatDayOf } from '../../src/engine/greatDays';
import { tellFamily } from '../../src/engine/household';
import { checkInvariants } from '../../src/engine/invariants';
import { kinOf } from '../../src/engine/kin';
import { balance, transfer } from '../../src/engine/ledger';
import { keepDay } from '../../src/engine/moments';
import { lostByDeals, noteDealt } from '../../src/engine/ownDeals';
import { stepHoldingsQuarter } from '../../src/engine/partners';
import { changeAtOnce, termsOf } from '../../src/engine/reshape';
import { deserialize, serialize } from '../../src/engine/save';
import { retirementTerms } from '../../src/engine/succession';
import { advanceDay } from '../../src/engine/tick';
import { ESTATE_NEWS, RESHAPES, WORLD } from '../../src/engine/types';
import type { Id, Motion, World } from '../../src/engine/types';
import { greatDayViews, headerView, heirDayView, storyView } from '../../src/engine/views';
import { addFamily, mkCompany, mkHolding, mkPerson, smallWorld, withPlayer } from './helpers';

const M = 1_000_000_00, OK = { ok: true };
const sound = (w: World) => {
  expect(checkInvariants(w)).toEqual([]);
  expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
};

/** The player with a family, a grown son, and a holding: theirs for more than half, with the son and a stranger in it; and two companies that are theirs. */
function scene() {
  const w = withPlayer('large', { world: smallWorld(831, 0.02) }), me = w.playerId!, { son, daughter, spouse } = addFamily(w);
  setExtra(w.persons[son]!, 'upbringing', undefined);
  transfer(w, WORLD, me, 1_000_000 * M, 'seed');
  const stranger = mkPerson(w).id;
  const works = [1, 2].map(() => {
    const c = mkCompany(w, { stage: 'mature', ceoId: mkPerson(w).id, foundedDay: w.day - 4_000 });
    issueShares(w, c.id, me, 1_000);
    transfer(w, WORLD, c.id, 1_000_000 * M, 'seed');
    return c;
  });
  const h = mkHolding(w, { ceoId: me, holders: [[me, 520_000], [son, 80_000], [stranger, 400_000]], cash: 100_000 * M });
  return { w, me, son, daughter, spouse, stranger, works, h };
}
const pact = (w: World, companyId: Id, leadId: Id, ...others: Id[]) => {
  const id = w.nextWorkId++;
  w.pacts = { ...w.pacts, [id]: { id, companyId, leadId, memberIds: [leadId, ...others].sort((a, b) => a - b), since: w.day, until: addMonths(w.day, 60) } };
  return id;
};
/** Shares go from the player to the holding, as if it had been agreed, at what anybody can tell they are worth; then the company is worth next to nothing. */
const soldToIt = (w: World, holdingId: Id, companyId: Id, dealerId: Id) => {
  noteDealt(w, holdingId, companyId, 'in', dealerId, 100, Math.round(publicWorth(w, w.companies[companyId]!) / 10));
  transfer(w, companyId, WORLD, balance(w, companyId), 'costs');
  w.day = nextQuarterStart(nextQuarterStart(w.day));
};
/** What came of asking the holding to buy shares of that company from the player, at the middle. */
const ask = (w: World, holdingId: Id, companyId: Id): Motion => {
  const c = w.companies[companyId]!;
  const m = openMotion(w, holdingId, 'related', w.playerId!, { companyId, fromId: w.playerId!, toId: holdingId, shares: 10, pricePerShare: Math.round(publicWorth(w, c) / c.sharesOutstanding) });
  for (let day = 0; day < 40 && m.status === 'open'; day++) advanceDay(w);
  return m;
};
const die = (w: World): void => {
  w.persons[w.playerId!]!.deathDay = w.day + 1;
  advanceDay(w);
  expect(w.passing).not.toBeNull();
};
const goOnAs = (w: World, personId: Id): void => expect(applyCommand(w, { c: 'chooseHeir', personId })).toEqual(OK);

describe('a pact on a holding that others are in', () => {
  it('counts on every level under it, through what each has by themself and through holdings', () => {
    const { w, me, son, stranger, works: [a] } = scene();
    const own = mkHolding(w, { ceoId: son, holders: [[son, 1_000]] });
    const top = mkHolding(w, { ceoId: me, holders: [[me, 400], [son, 100], [own.id, 100], [stranger, 400]] });
    const low = mkHolding(w, { ceoId: stranger, holders: [[top.id, 600], [stranger, 400]], owns: [[a!.id, 1]] });
    // Nobody has more than half, and it is for who leads it to decide, for they have the most with somebody else.
    expect([decidedBy(w, top, me), voiceOf(w, own.id)]).toEqual([400, son]);
    pact(w, top.id, me, son);
    expect(blocOf(w, top)).toEqual({ [me]: 600, [stranger]: 400 });
    expect([voiceOf(w, top.id), voiceOf(w, low.id), blocOf(w, a!)]).toEqual([me, me, { [me]: 1_000 }]);
    expect(holdingsDecidedBy(w, me)).toEqual([...w.holdingIds].filter((id) => voiceOf(w, id) === me));
    // In the hands of each there is what was there: it is a pact on votes.
    expect(byHand(w, top)).toEqual({ [me]: 400, [son]: 200, [stranger]: 400 });
    expect([decidedBy(w, top, me), heldBy(w, top, me), decidedBy(w, top, son), heldBy(w, top, son)]).toEqual([600, 400, 0, 200]);
  });

  it('keeps nobody from thinking the worse of who has made them lose: who is in it votes with them, and holds it against them', () => {
    const { w, me, son, stranger, works: [a], h } = scene();
    pact(w, h.id, me, son);
    soldToIt(w, h.id, a!.id, me);
    stepHoldingsQuarter(w);
    for (const id of [son, stranger]) expect(w.bonds[id]!.find(({ to }) => to === me)!.notes.map(([kind]) => kind)).toContain('ownDeal');
    expect(w.bonds[me]?.some(({ notes }) => notes.some(([kind]) => kind === 'ownDeal')) ?? false).toBe(false);
  });
});

describe('a deal with the holding through a relative (R223)', () => {
  it('is one of who decides for it: the others remember it, and the relative does not hold their own against anybody', () => {
    const { w, me, son, stranger, works: [a, b], h } = scene();
    soldToIt(w, h.id, a!.id, son);
    expect(h.holding.deals).toMatchObject([{ withId: me, who: [stranger] }]);
    stepHoldingsQuarter(w);
    const holds = (id: Id) => w.bonds[id]?.some(({ to, notes }) => to === me && notes.some(([kind]) => kind === 'ownDeal')) ?? false;
    expect([holds(stranger), holds(son)]).toEqual([true, false]);
    const m = ask(w, h.id, b!.id);
    expect([m.status, m.votes[stranger]]).toEqual(['rejected', 'no']);
    sound(w);
  });

  it('with somebody else who is in it, it is nobody’s but theirs', () => {
    const { w, stranger, works: [a, b], h } = scene();
    soldToIt(w, h.id, a!.id, stranger);
    expect(h.holding.deals).toBeUndefined();
    expect(ask(w, h.id, b!.id).status).toBe('passed');
  });

  it('so is what a relative brings in when they are asked to', () => {
    const { w, me, son, stranger, works: [a], h } = scene();
    issueShares(w, a!.id, son, 100);
    changeAtOnce(w, me, { what: RESHAPES.indexOf('contribute'), companyId: a!.id, otherId: h.id, fromId: son, shares: 1, newShares: 0 }, termsOf(w, h.id, a!.id, 1, son), 0);
    expect(h.holding.deals).toMatchObject([{ companyId: a!.id, way: 'in', withId: me, who: [stranger] }]);
  });
});

describe('what goes on with whoever is played next', () => {
  it('the partners’ no to who made them lose, if it is the heir who decides', () => {
    for (const how of ['by themself', 'through the heir'] as const) {
      const { w, me, son, daughter, spouse, stranger, works: [a, b], h } = scene();
      soldToIt(w, h.id, a!.id, how === 'by themself' ? me : son);
      w.wills[me] = { day: w.day, heirId: son, shares: {}, cash: [], rest: [[son, 1000]] };
      void [daughter, spouse];
      die(w);
      goOnAs(w, son);
      expect(voiceOf(w, h.id)).toBe(son);
      expect(h.holding.deals).toMatchObject([{ withId: son, who: [stranger] }]);
      sound(w);
      const m = ask(w, h.id, b!.id);
      expect([m.status, m.votes[stranger]]).toEqual(['rejected', 'no']);
    }
  });

  it('for what is left of the five years and no longer, whether they have died or retired (R238)', () => {
    for (const how of ['dies', 'retires'] as const) for (const years of [2, 6]) {
      const { w, me, son, stranger, works: [a, b], h } = scene();
      soldToIt(w, h.id, a!.id, me);
      const [deal] = h.holding.deals!;
      expect(deal!.who).toEqual([son, stranger].sort((x, y) => x - y));
      deal!.day = w.day - 2 * 366;
      w.wills[me] = { day: w.day, heirId: son, shares: {}, cash: [], rest: [[son, 1000]] };
      if (how === 'dies') {
        die(w);
        goOnAs(w, son);
      } else {
        w.persons[me]!.birthDay = w.day - 70 * 366;
        expect(applyCommand(w, { c: 'retire', heirId: son, tax: retirementTerms(w)!.tax })).toEqual(OK);
      }
      expect([w.playerId, voiceOf(w, h.id)]).toEqual([son, son]);
      expect(h.holding.deals).toMatchObject([{ withId: son, who: [stranger] }]);
      sound(w);
      h.holding.deals![0]!.day -= (years - 2) * 366;
      const m = ask(w, h.id, b!.id);
      expect([m.status, m.votes[stranger]], `${how} ${years}`).toEqual(years === 2 ? ['rejected', 'no'] : ['passed', 'yes']);
    }
  }, 60_000);

  it('and what they had lost themself by a deal of somebody else’s: the heir says no in their place; what only the heir had lost is nobody’s any more', () => {
    const { w, me, son, stranger, works: [a, b], h } = scene();
    const theirs = mkHolding(w, { ceoId: stranger, holders: [[stranger, 600], [me, 400]], cash: 100_000 * M });
    const ofTwo = mkHolding(w, { ceoId: me, holders: [[me, 600], [son, 400]], cash: 100_000 * M });
    issueShares(w, b!.id, stranger, 200);
    noteDealt(w, ofTwo.id, a!.id, 'in', me, 100, Math.round(publicWorth(w, a!) / 10));
    expect(ofTwo.holding.deals).toMatchObject([{ withId: me, who: [son] }]);
    soldToIt(w, theirs.id, a!.id, stranger);
    expect(theirs.holding.deals).toMatchObject([{ withId: stranger, who: [me] }]);
    w.wills[me] = { day: w.day, heirId: son, shares: {}, cash: [], rest: [[son, 1000]] };
    die(w);
    goOnAs(w, son);
    expect(theirs.holding.deals).toMatchObject([{ withId: stranger, who: [son] }]);
    expect([lostByDeals(w, theirs, son), lostByDeals(w, h, stranger)]).toEqual([true, false]);
    expect(ofTwo.holding).not.toHaveProperty('deals');
    sound(w);
  });

  it('and what is shown before of the day after is the day after: the same memory, the same figures with an offer of the holding still open, and nothing changed by looking', () => {
    for (const how of ['dies', 'retires'] as const) {
      const { w, me, son, stranger, works: [a, b], h } = scene();
      issueShares(w, b!.id, stranger, 200);
      soldToIt(w, h.id, a!.id, me);
      w.persons[me]!.birthDay = w.day - 70 * 366;
      w.wills[me] = { day: w.day, heirId: son, shares: {}, cash: [], rest: [[son, 1000]] };
      expect(applyCommand(w, { c: 'offerBuyPrivate', companyId: b!.id, sellerId: stranger, shares: 1, pricePerShare: Math.round(publicWorth(w, b!) / b!.sharesOutstanding), via: h.id })).toEqual(OK);
      if (how === 'dies') die(w);
      const before = JSON.stringify(w), day = heirDayView(w, me, son)!, after = how === 'dies' ? dayAfterChoosing(w, son)! : dayAfterRetiring(w, son)!.after;
      expect(lostByDeals(after, after.companies[h.id]!, stranger)).toBe(true);
      expect(JSON.stringify(w)).toBe(before);
      expect([w.playerId, h.holding.deals![0]!.withId]).toEqual([me, me]);
      if (how === 'dies') goOnAs(w, son);
      else expect(applyCommand(w, { c: 'retire', heirId: son, tax: retirementTerms(w)!.tax })).toEqual(OK);
      expect(h.holding.deals).toMatchObject([{ withId: son, who: [stranger] }]);
      expect(after.companies[h.id]!.holding).toEqual(h.holding);
      const { netWorth, cash } = headerView(w, son);
      expect([day.worth, day.cash]).toEqual([netWorth, cash]);
      sound(w);
    }
  }, 60_000);

  it('not a price that was named, or that waited for their answer: it is over, and it is said with all the rest that is', () => {
    for (const mine of [true, false]) {
      const { w, me, son, stranger } = scene();
      // Two halves, and one of the two cannot stand the other.
      const h = mkHolding(w, { ceoId: me, holders: [[me, 500], [stranger, 500]] });
      note(w, stranger, me, 'pushedOut');
      h.holding.blockedSince = w.day;
      h.holding.buyout = { byId: mine ? me : stranger, toId: mine ? stranger : me, pricePerShare: 1_00, openedDay: w.day, until: w.day + 30 };
      die(w);
      expect(h.holding.buyout).toBeNull();
      expect(w.news.filter(({ kind, day }) => kind === 'affairsClosed' && day === w.day)).toHaveLength(1);
      goOnAs(w, son);
      expect(w.news.some(({ kind }) => kind === 'buyoutNamed')).toBe(false);
      expect((ESTATE_NEWS as readonly string[]).includes('affairsClosed')).toBe(true);
      sound(w);
    }
  });

  it.each(['a death', 'a retirement'] as const)('not what who was played had lived with others, which is of their story; nor what the children of the heir had done before: after %s', (how) => {
    const { w, me, son, daughter } = scene();
    for (let day = 0; day < 20; day++) advanceDay(w);
    w.player!.moments = {};
    keepDay(w, daughter, 'school', { detail: 'first state' });
    keepDay(w, son, 'firstJob', { detail: 'ceo', otherId: null });
    for (let i = 0; i < 12; i++) keepDay(w, daughter, 'studies', { detail: 'degree finance', day: w.day - i });
    // The heir has a grown child, who has gone to live by themself long ago and has a post.
    const grown = mkPerson(w, { birthDay: w.day - 40 * 366 }), before = structuredClone(w.player!.moments!);
    if (how === 'a death') {
      die(w);
      w.passing!.playable = [son];
      goOnAs(w, son);
    } else {
      w.persons[me]!.birthDay = w.day - 66 * 366;
      expect(applyCommand(w, { c: 'retire', heirId: son, tax: retirementTerms(w)!.tax })).toEqual(OK);
    }
    setExtra(w.persons[son]!, 'kin', { ...kinOf(w, son), children: [grown.id] });
    expect(w.player!.moments).toBeUndefined();
    const kept = w.dynasty!.heads[0]!.moments!;
    expect(Object.values(kept).flat()).toHaveLength(12);
    // The first job counts for more than a school.
    expect(kept[son]).toEqual(before[son]);
    for (const all of Object.values(kept)) expect(all).toEqual([...all].sort(([a], [b]) => a - b));
    expect(w.dynasty!.heads[1]).not.toHaveProperty('moments');
    // The book tells them, what counted most first, of whom it was.
    const [first, second] = storyView(w, son)!.chapters;
    expect(first!.lived.map(({ person }) => person.id)).toEqual([son, ...Array.from({ length: 11 }, () => daughter)]);
    expect(first!.lived[0]!.moment).toMatchObject({ day: 'firstJob', detail: 'ceo' });
    expect(second!.lived).toEqual([]);
    for (let day = 0; day < 40; day++) advanceDay(w);
    expect(w.player!.moments ?? {}).not.toHaveProperty(String(grown.id));
    // Of one who leaves home from now on the day is written, and is in the book of who is played while they are.
    grown.birthDay = addMonths(w.day, -12 * 28);
    for (let day = 0; day < 40; day++) advanceDay(w);
    expect(w.player!.moments![grown.id]!.map(([, kind]) => kind)).toEqual(['ownHome']);
    expect(storyView(w, son)!.chapters[1]!.lived.map(({ person }) => person.id)).toEqual([grown.id]);
    sound(w);
  });

  it('nor the great days of the one before: a wedding of the mother’s is not one of the son’s', () => {
    const { w, son, spouse } = scene();
    tellFamily(w, 'married', spouse, { by: 'player' });
    expect(greatDayOf(w.news.at(-1)!)).toBe('myWedding');
    expect(greatDayViews(w, w.playerId!, 30).map(({ kind }) => kind)).toEqual(['myWedding']);
    die(w);
    goOnAs(w, son);
    expect(greatDayViews(w, son, 30)).toEqual([]);
  });
});

describe('of a relative whose holding is closed', () => {
  it('what its shares had cost goes first to the cash that comes back, and the rest to the shares (R217), as for who is played', () => {
    const { w, son, works: [a] } = scene();
    const own = mkHolding(w, { ceoId: son, holders: [[son, 1_000]], owns: [[a!.id, 0.5]], cash: 10 * M });
    setExtra(w.persons[son]!, 'basis', { [own.id]: 15 * M });
    const had = balance(w, son);
    changeAtOnce(w, son, { what: RESHAPES.indexOf('dissolve'), companyId: own.id, otherId: son, fromId: son, shares: 0, newShares: 0 }, 0, 0);
    // Ten of their fifteen come back untaxed, and five are what the shares have cost.
    expect(balance(w, son) - had).toBe(10 * M);
    expect(basisOf(w, son, a!.id)).toBe(5 * M);
    expect(w.persons[son]!.basis).not.toHaveProperty(String(own.id));
  });
});

it('an heir who thinks ill of nobody is still family: what one is by birth is no reason that passes', () => {
  const { w, son, daughter } = scene();
  const kinOfThem = (seenOpinion(w, daughter)?.reasons ?? []).find(({ kind }) => kind === 'kin')?.value ?? 0;
  expect(kinOfThem).toBeGreaterThan(0);
  die(w);
  goOnAs(w, son);
  expect(w.bonds[daughter]?.find(({ to }) => to === son)?.notes.some(([kind]) => kind === 'heirOf') ?? false).toBe(false);
});
