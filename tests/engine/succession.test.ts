/** The player goes on as somebody else: whoever dies, whoever retires, and the first days of who comes after. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { abilityOf } from '../../src/engine/abilities';
import { note, opinionOf, seenOpinion, setTie, tiesOf } from '../../src/engine/bonds';
import { seatsOf, syncBoard } from '../../src/engine/board';
import { addMonths } from '../../src/engine/calendar';
import { issueShares, transferShares } from '../../src/engine/captable';
import { boundUntil } from '../../src/engine/careers';
import { setExtra } from '../../src/engine/columns';
import * as estate from '../../src/engine/estate';
import { divide, slightsOf } from '../../src/engine/estate';
import { settleDeath } from '../../src/engine/people';
import { duesOf, taxParts, worthForTax } from '../../src/engine/estateTax';
import { fameOf } from '../../src/engine/fame';
import { notePaid } from '../../src/engine/founded';
import { ideaQuality } from '../../src/engine/founding';
import { isBoardVoting, openMotion } from '../../src/engine/governance';
import { livingCostM, livingCosts } from '../../src/engine/household';
import { mayTrade } from '../../src/engine/inside';
import { checkInvariants } from '../../src/engine/invariants';
import { applicationBlock, incomeM } from '../../src/engine/jobs';
import { kinOf } from '../../src/engine/kin';
import { balance, totalCash, transfer } from '../../src/engine/ledger';
import { tradableToday } from '../../src/engine/listed';
import { separationTerms } from '../../src/engine/marriage';
import { applyCommand, stepPlayerMonth } from '../../src/engine/player';
import { playerEscrow } from '../../src/engine/playerBooks';
import { canTake, rolesOf } from '../../src/engine/roles';
import { deserialize, serialize } from '../../src/engine/save';
import { isWard } from '../../src/engine/schooling';
import { heirsToPlay, passOn, retirementBlock, retirementTerms } from '../../src/engine/succession';
import { appointCeo } from '../../src/engine/team';
import { advanceDay, advanceDays } from '../../src/engine/tick';
import { giftsOf } from '../../src/engine/abilities';
import { traitsOf } from '../../src/engine/traits';
import { ABILITIES, ESTATE_NEWS, WORLD } from '../../src/engine/types';
import type { Id, NewsKind, World } from '../../src/engine/types';
import { headerView } from '../../src/engine/views';
import { createSimHandler } from '../../src/worker/handler';
import { addCharacter, addFounded, addLegacy, addLife, addWork, mkBoard, mkCompany, mkFund, mkHolding, mkPerson, smallWorld, withPlayer } from './helpers';

vi.mock('../../src/engine/estate', { spy: true });
beforeEach(() => void vi.resetAllMocks());

const world = (seed = 820, scale = 0.02): World => {
  const w = smallWorld(seed, scale);
  // An id that is nobody else's, nor a day, nor a sum: where it stands it is them.
  w.nextId = 798_765_432;
  return withPlayer('large', { world: w });
};
const scene = (seed?: number) => {
  const w = world(seed);
  return { w, me: w.playerId!, ...addLegacy(w) };
};
/** Who is played dies today: the day goes on to its end, and it is asked as whom to go on. */
const die = (w: World): void => {
  w.persons[w.playerId!]!.deathDay = w.day + 1;
  advanceDay(w);
  expect(w.passing).not.toBeNull();
};
const goOnAs = (w: World, personId: Id): void => expect(applyCommand(w, { c: 'chooseHeir', personId })).toEqual({ ok: true });
const aged = (w: World, id: Id, years: number): void => void (w.persons[id]!.birthDay = w.day - Math.ceil(years * 365.2425) - 3);
const said = (w: World, kind: NewsKind) => w.news.filter((n) => n.kind === kind && n.day === w.day);
const whole = (w: World): void => {
  expect(checkInvariants(w)).toEqual([]);
  expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
};

describe('who comes after is who they were the day before', () => {
  const numbers = (w: World, id: Id) => [
    ...ABILITIES.flatMap((ability) => Object.values(abilityOf(w, id, ability))).map((x) => Math.round(x * 10_000) / 10_000), traitsOf(w, id), giftsOf(w, w.persons[id]).map((x) => Math.round(x * 10_000) / 10_000),
  ];
  it.each([30, 50, 70])('at %d, of the family or of the world: what they can do, what they are like, what they were born with', (years) => {
    const { w, son, spouse } = scene();
    // Somebody the world made, whose abilities are worked out from their id: married to the son.
    const { id: ofWorld } = Object.values(w.persons).find((p) => p.id < 1_000_000 && p.abilities === undefined && p.kin === undefined && w.roles[p.id] === undefined)!;
    setExtra(w.persons[ofWorld]!, 'kin', { parents: [w.playerId!], partners: [], children: [] });
    setExtra(w.persons[son]!, 'upbringing', undefined);
    for (const id of [son, ofWorld, spouse]) aged(w, id, years);
    for (const id of [son, ofWorld, spouse]) {
      const copy = structuredClone(w);
      die(copy);
      const before = numbers(copy, id);
      const fame = fameOf(copy, id);
      copy.passing!.playable = [id];
      goOnAs(copy, id);
      expect(numbers(copy, id)).toEqual(before);
      expect(fameOf(copy, id)).toBeGreaterThanOrEqual(fame);
      whole(copy);
    }
  });

  it('has a part of the name, never beyond three stars, and nothing of the abilities', () => {
    for (const [theirs, own, now] of [[0.9, 0.1, 0.34], [1, 0.3, 0.5], [0.2, 0.4, 0.4], [1, 0.8, 0.8]] as const) {
      const { w, me, son } = scene();
      die(w);
      w.persons[me]!.repIndustry = theirs;
      w.persons[son]!.repIndustry = own;
      goOnAs(w, son);
      expect(fameOf(w, son)).toBeCloseTo(now, 6);
    }
  });
});

describe('what passes', () => {
  it('a gain is taxed as if nobody had died: what the shares had cost goes with them', () => {
    const w = world();
    const { son, companyId } = addLegacy(w), me = w.playerId!;
    const c = w.companies[companyId]!;
    c.price = 100_00;
    w.player!.costBasis[companyId] = 300_00;
    const alive = structuredClone(w);
    const taxOf = (one: World) => {
      const before = one.player!.taxPaidTotal, held = one.companies[companyId]!.shares[one.playerId!]!;
      one.companies[companyId]!.price = 100_00;
      const sold = applyCommand(one, { c: 'tradeListed', companyId, side: 'sell', shares: held });
      return sold.ok ? (one.player!.taxPaidTotal - before) / held : sold.error;
    };
    die(w);
    // All of it to the one who goes on.
    goOnAs(w, son);
    advanceDay(alive);
    const hers = w.companies[companyId]!.shares[son]! - 200;
    expect(hers).toBeGreaterThan(0);
    expect(me).not.toBe(son);
    const [ofMe, ofSon] = [taxOf(alive), taxOf(w)];
    expect(typeof ofMe).toBe('number');
    // His 200 had cost 7.50 each, those he has had of his mother 1 each. What dealing costs is no gain.
    const all = 200 + hers;
    const net = 100_00 * (1 - w.pack.params.model.stockMarket.dealingCost);
    expect(ofSon).toBeCloseTo(0.26 * (net - (hers * 1_00 + 1_500_00) / all), 0);
    expect(ofMe).toBeCloseTo(0.26 * (net - 1_00), 0);
  });

  it('the luck of an idea, the premium and every other limit are those of the dynasty', () => {
    const { w, me, son } = scene();
    const c = addFounded(w), sectorId = w.pack.sectors[0]!.id;
    Object.assign(w.player!.founded![c.id]!, { taken: 12_000_00, worked: 9_000_00 });
    const { taken, worked, paidIn, day } = w.player!.founded![c.id]!;
    die(w);
    const dead = structuredClone(w);
    goOnAs(w, son);
    expect(w.player!.founded![c.id]).toMatchObject({ taken, worked, paidIn, day });
    expect(w.player!.earlyBuyers).toEqual(dead.player!.earlyBuyers);
    for (const key of ['abilities', 'schooling', 'traits'] as const) setExtra(w.persons[son]!, key, structuredClone(dead.persons[me]![key]));
    w.careers = {};
    delete w.roles[son];
    dead.careers = {};
    delete dead.roles[me];
    dead.persons[me]!.studied = [];
    expect(ideaQuality(w, son, sectorId)).toBe(ideaQuality(dead, me, sectorId));
  });

  it('a promise larger than the inheritance is cut to it, and it is told who will have less', () => {
    const { w, son, daughter } = scene();
    const c = addFounded(w);
    // Of ten thousand, no more than three hundred go to him.
    w.wills[w.playerId!]!.shares[c.id] = [[son, 30], [daughter, 970]];
    die(w);
    whole(w);
    goOnAs(w, son);
    const held = w.companies[c.id]!.shares[son]!;
    expect(held).toBeLessThan(301);
    // What was due to who leads it they had had the day after the founding.
    expect(w.player!.founded![c.id]!).toMatchObject({ pool: held });
    whole(w);
    advanceDay(w);
    whole(w);

    const again = scene(), young = addFounded(again.w);
    aged(again.w, again.me, 64);
    aged(again.w, again.son, 30);
    setExtra(again.w.persons[again.son]!, 'upbringing', undefined);
    again.w.wills[again.me]!.shares[young.id] = [[again.son, 30], [again.daughter, 970]];
    // On the very day of the founding they are still to be given.
    expect(applyCommand(again.w, { c: 'retire', heirId: again.son, tax: retirementTerms(again.w)!.tax })).toEqual({ ok: true });
    expect(again.w.player!.founded![young.id]).toMatchObject({ lead: { sharesDue: 300 } });
    expect(again.w.player!.founded![young.id]).not.toHaveProperty('pool');
    expect(said(again.w, 'promiseCut')).toMatchObject([{ personId: young.ceoId, companyId: young.id }]);
    whole(again.w);
  });

  it('shares the heir had paid for themself, in a company of the founder, are the founder’s now; and nobody promises anything to themself', () => {
    const { w, son } = scene();
    const c = addFounded(w), founded = w.player!.founded![c.id]!;
    issueShares(w, c.id, son, 1_000);
    founded.payers = { [son]: { shares: 1_000, paid: 5_000_00 } };
    founded.paidIn += 5_000_00;
    founded.lead!.personId = son;
    die(w);
    goOnAs(w, son);
    expect(founded).toMatchObject({ own: 52_500_00 });
    expect(founded).not.toHaveProperty('payers');
    expect(founded.lead).toEqual({ personId: son, payM: 2_000_00 });
    whole(w);
  });

  it('a board whose vote is ended by another heir on the day somebody is chosen follows the shares that day, and the game can be saved', () => {
    const ended = { groups: 0, companies: 0 };
    for (const kind of ['electChair', 'ceoPay', 'course'] as const) for (const said of ['yes', 'no'] as const) for (const isGroup of [false, true]) {
      // Of a holding the board sees to its chair and seats alone.
      if (isGroup && kind !== 'electChair') continue;
      const { w, me, son } = scene();
      const [fund, other] = [mkFund(w).id, mkFund(w).id];
      const holders: [Id, number][] = [[me, 8_000], [fund, 2_000]];
      const c = isGroup ? mkHolding(w, { ceoId: me, holders }) : mkCompany(w, { stage: 'growth', ceoId: mkPerson(w).id, foundedDay: w.day - 3_000 });
      if (!isGroup) for (const [id, n] of holders) issueShares(w, c.id, id, n);
      syncBoard(w, c, { direct: true });
      if (c.board === null) continue;
      const seats = c.board.seats.filter(({ holderId }) => holderId !== me);
      const m = openMotion(w, c.id, kind, null, kind === 'course' ? { course: 0 } : kind === 'ceoPay' ? { payM: 5_000_00 } : { personId: seats.at(-1)!.personId });
      // While it votes, the seat of who has sold stays where it is.
      transferShares(w, c.id, fund, other, 2_000);
      for (const { personId } of seats) m.votes[personId] = said;
      // Everybody has been asked already.
      w.day += 3;
      die(w);
      if (m.status !== 'open') continue;
      goOnAs(w, son);
      if (!isBoardVoting(w, c)) ended[isGroup ? 'groups' : 'companies'] += 1;
      whole(w);
    }
    expect(Math.min(ended.groups, ended.companies)).toBeGreaterThan(0);
  });

  it('somebody born with a little less than nothing for an ability is who they were, and the game opens again', () => {
    const { w, son } = scene();
    const person = w.persons[son]!, rest = { ...person };
    delete rest.gifts;
    // Of the world, and so with what they were born with worked out and not written: one in seven hundred is out of the scale by a little.
    const found = Array.from({ length: 20_000 }, (_unused, i) => 500_000 + i).find((id) => giftsOf(w, { ...rest, id, familyId: id }).some((gift) => gift < 0 || gift > 1));
    expect(found).toBeDefined();
    setExtra(person, 'gifts', giftsOf(w, { ...rest, id: found!, familyId: found! }));
    const can = () => ABILITIES.flatMap((ability) => Object.values(abilityOf(w, son, ability))), before = can();
    die(w);
    goOnAs(w, son);
    can().forEach((x, i) => expect(x).toBeCloseTo(before[i]!, 3));
    whole(w);
  });

  it.each(['dead', 'retired'] as const)('shares the heir had bought from the founder brought nothing into the company: the game goes on, and opens again, once the founder is %s', (how) => {
    const { w, me, son } = scene();
    const c = addFounded(w), founded = w.player!.founded![c.id]!, before = founded.own;
    aged(w, me, 66);
    transfer(w, WORLD, son, 80_000_00, 'seed');
    transfer(w, son, me, 60_000_00, 'purchase');
    transferShares(w, c.id, me, son, 2_000);
    notePaid(w, c.id, son, 2_000, 60_000_00);
    expect(founded.payers).toEqual({ [son]: { shares: 2_000, paid: 60_000_00 } });
    if (how === 'retired') expect(applyCommand(w, { c: 'retire', heirId: son, tax: retirementTerms(w)!.tax })).toEqual({ ok: true });
    else {
      die(w);
      goOnAs(w, son);
    }
    expect(founded).toMatchObject({ own: Math.min(before + 60_000_00, founded.paidIn) });
    expect(founded.own).toBeLessThanOrEqual(founded.paidIn);
    whole(w);
    expect(deserialize(serialize(w)).player!.founded![c.id]).toMatchObject({ own: founded.own });
  });

  it('a game saved with more of the founder\'s in a company than was paid in opens, with no more than that', () => {
    const { w } = scene();
    const c = addFounded(w), { paidIn } = w.player!.founded![c.id]!;
    const saved = serialize(w).replace(`"own":${paidIn}`, `"own":${paidIn + 60_000_00}`);
    expect(saved).toContain(`"own":${paidIn + 60_000_00}`);
    expect(deserialize(saved).player!.founded![c.id]).toMatchObject({ own: paidIn, paidIn });
  });

  it('nobody who has inherited shares of an idea sells them sooner than the founder could', () => {
    const { w, son, daughter } = scene();
    // Today's numbers have none, and may have again.
    w.pack.params.founder.lock.monthsMost = 12;
    const c = addFounded(w);
    die(w);
    goOnAs(w, son);
    transfer(w, WORLD, son, 1_000_000_00, 'seed');
    expect(w.companies[c.id]!.shares[daughter]).toBeGreaterThan(100);
    expect(applyCommand(w, { c: 'offerBuyPrivate', companyId: c.id, sellerId: daughter, shares: 10, pricePerShare: 50_00 })).toEqual({ ok: false, error: 'sharesLocked' });
    expect(applyCommand(w, { c: 'listForSale', companyId: c.id, shares: 10, pricePerShare: 50_00 })).toEqual({ ok: false, error: 'sharesLocked' });
  });

  it('money lent comes back to the heir, but for what was lent to them', () => {
    const { w, son } = scene();
    const { loan } = addLife(w);
    const own = structuredClone(w.player!.lifeLoans[loan]!);
    w.player!.lifeLoans[loan + 500] = { ...own, id: loan + 500, personId: son };
    w.nextWorkId = loan + 501;
    die(w);
    goOnAs(w, son);
    expect(Object.keys(w.player!.lifeLoans)).toEqual([String(loan)]);
    whole(w);
  });

  it('a low price that the dead had asked for binds the heir, and so does what they had traded that day', () => {
    const { w, me, son, companyId } = scene();
    const c = w.companies[companyId]!;
    w.rounds[7] = { id: 7, companyId, label: 'A', targetAmount: 1_000_00, pricePerShare: 1_00, minTicket: 1_00, openedDay: w.day, closesDay: w.day + 20, commitments: {}, status: 'open', raised: 0, seatOffered: false, seatRequests: [], askedBelow: me };
    const free = tradableToday(w, son, c);
    w.tradedToday[`${me}:${companyId}`] = 3;
    w.tradedToday[`${son}:${companyId}`] = 2;
    passOn(w, son, 'chosen');
    expect(w.rounds[7]!.askedBelow).toBe(son);
    expect(w.tradedToday).toEqual({ [`${son}:${companyId}`]: 5 });
    expect(tradableToday(w, son, c)).toBe(free - 5);
  });

  it('who thought well of the dead, or was much against them, knows the heir and has a part of it in mind; and no more people than there may be', () => {
    const { w, me, son } = scene();
    const [well, badly, little] = [mkPerson(w).id, mkPerson(w).id, mkPerson(w).id];
    for (const [id, weight] of [[well, 60], [badly, -90], [little, 12]] as const) note(w, id, me, 'event', undefined, { weight, cardId: 'nuovaAmicizia' });
    setTie(w, well, 'friend', 'card');
    die(w);
    const [good, bad] = [seenOpinion(w, well)!.value, seenOpinion(w, badly)!.value];
    goOnAs(w, son);
    const noteOf = (id: Id) => w.bonds[id]?.find(({ to }) => to === son)?.notes;
    expect(noteOf(well)).toEqual([['heirOf', w.day, Math.min(25, Math.round(good * 0.33)), null]]);
    expect(noteOf(badly)).toEqual([['heirOf', w.day, -Math.min(25, Math.round(-bad * 0.33)), null]]);
    expect([noteOf(little), w.player!.met[little]]).toEqual([undefined, undefined]);
    expect([w.player!.met[well], tiesOf(w, son)]).toEqual([w.day, []]);
    // With them those who knew her family, as anybody who begins has some.
    const now = Object.values(w.bonds).flat().filter(({ to, notes }) => to === son && notes.some(([kind]) => kind === 'heirOf')).length;
    expect(now).toBeGreaterThanOrEqual(2);
    expect(said(w, 'contactsPassed')).toMatchObject([{ data: { n: now } }]);
    expect(Object.values(w.bonds).flat().some(({ to }) => to === me)).toBe(false);

    const full = scene();
    const most = full.w.pack.params.bonds.people;
    const many = Array.from({ length: most }, () => mkPerson(full.w).id);
    for (const id of many) note(full.w, id, full.me, 'event', undefined, { weight: 50, cardId: 'nuovaAmicizia' });
    const own = Array.from({ length: 5 }, () => mkPerson(full.w).id);
    for (const id of own) note(full.w, id, full.son, 'hired');
    die(full.w);
    goOnAs(full.w, full.son);
    whole(full.w);
    for (const id of own) expect(full.w.bonds[id]!.some(({ to }) => to === full.son)).toBe(true);
  });

  it('who had far less than the heir holds it against them: it is told, and it may be the end of an understanding', () => {
    const { w, me, son, daughter, spouse } = scene();
    aged(w, daughter, 30);
    setExtra(w.persons[daughter]!, 'upbringing', undefined);
    transfer(w, WORLD, me, 50_000_000_00, 'seed');
    note(w, daughter, son, 'event', undefined, { weight: -45, cardId: 'nuovaAmicizia' });
    w.wills[me] = { day: w.day, heirId: son, shares: {}, cash: [], rest: [[son, 1000]] };
    die(w);
    goOnAs(w, son);
    expect(said(w, 'slighted').map(({ personId }) => personId)).toEqual(expect.arrayContaining([daughter, spouse]));
    expect(seenOpinion(w, daughter)!.reasons.some(({ kind, value }) => kind === 'slighted' && value < 0)).toBe(true);
    expect(tiesOf(w, son)).toContainEqual({ personId: daughter, tie: 'rival' });
    whole(w);
  });

  it('no cent is made or lost; and the tax the heir has paid that day is among those of the dynasty', () => {
    const { w, son } = scene();
    addLife(w);
    w.wills = {};
    transfer(w, WORLD, w.playerId!, 40_000_000_00, 'seed');
    const before = totalCash(w);
    die(w);
    const { taxPaidTotal } = w.player!;
    const { tax } = w.passing!.parts.find(({ personId }) => personId === son)!;
    goOnAs(w, son);
    expect(totalCash(w)).toBe(before);
    const left = w.taxDue.filter(({ personId, fromId }) => personId === son && fromId === w.dynasty!.founderId).reduce((sum, due) => sum + due.left, 0);
    expect(tax).toBeGreaterThan(100_000_00);
    expect(w.player!.taxPaidTotal - taxPaidTotal).toBe(tax - left);
    expect(said(w, 'estateTax')).toMatchObject([{ data: { tax } }]);
    expect(w.persons[w.dynasty!.heads[0]!.personId]).toBeUndefined();
  });
});

describe('what waits for an answer', () => {
  /** With everything open that there may be. */
  const busy = (seed: number) => {
    const w = world(seed);
    addCharacter(w);
    const family = addLegacy(w), me = w.playerId!;
    const led = addWork(w);
    addFounded(w);
    addLife(w);
    transfer(w, WORLD, me, 3_000_000_00, 'seed');
    const one = mkCompany(w, { stage: 'growth', ceoId: mkPerson(w).id }), seller = mkPerson(w).id;
    issueShares(w, one.id, seller, 1_000);
    issueShares(w, one.id, me, 600);
    syncBoard(w, one);
    expect(applyCommand(w, { c: 'offerBuyPrivate', companyId: one.id, sellerId: seller, shares: 10, pricePerShare: 1_00 })).toEqual({ ok: true });
    expect(applyCommand(w, { c: 'listForSale', companyId: one.id, shares: 10, pricePerShare: 5_00 })).toEqual({ ok: true });
    w.player!.bids[w.nextId] = { id: w.nextId, companyId: one.id, buyerId: seller, shares: 5, pricePerShare: 1_00, openedDay: w.day, expiresDay: w.day + 30 };
    w.nextId += 1;
    for (const c of [led, one]) if (c.board !== null && c.pendingMotionIds.length === 0) openMotion(w, c.id, 'dividend', me, { total: 100 });
    return { w, me, ...family, led, one };
  };
  /** Where that number stands, as a value, as a key or in one, with the ids of everything taken for `*`. */
  function whereIs(what: unknown, id: Id, at = ''): string[] {
    if (what === id) return [at];
    if (typeof what !== 'object' || what === null) return [];
    return Object.entries(what).flatMap(([key, value]) => {
      const where = Array.isArray(what) || /^-?\d+$/.test(key) ? `${at}.*` : key.includes(':') ? `${at}.*:*` : `${at}.${key}`;
      return [...(key.split(':').includes(String(id)) ? [`${where}#`] : []), ...whereIs(value, id, where)];
    });
  }
  /** What goes on naming the dead, and binds nobody: the table says so (`remembered`). */
  const REMEMBERED = [
    /^\.past\./, /^\.persons\.\*\.kin\./, /^\.dynasty\.(founderId|heads\.\*\.personId)$/, /^\.news\./, /^\.stories\./, /^\.gifts\.\*\.from$/, /^\.taxDue\.\*\.fromId$/, /^\.player\.careerHistory\.\*\.personId$/,
    /^\.motions\.\*\.(proposerId|payload\.\w+)$/, /^\.motions\.\*\.votes\.\*#$/, /^\.motions\.\*\.leans\./,
  ];

  it('names nobody who is no more: every place where the dead still stand is one that remembers', () => {
    for (const seed of [821, 822, 823]) {
      const { w, me, son, daughter } = busy(seed);
      expect(whereIs(w, me).length).toBeGreaterThan(30);
      die(w);
      goOnAs(w, seed % 2 === 0 ? son : daughter);
      whole(w);
      expect([...new Set(whereIs(w, me))].filter((at) => !REMEMBERED.some((one) => one.test(at)))).toEqual([]);
    }
  }, 60_000);

  it('is closed in one message, with the money that comes back, before anything is divided', async () => {
    const { divide } = await vi.importActual<typeof estate>('../../src/engine/estate');
    const { w, me } = busy(824);
    vi.mocked(estate.divide).mockImplementation((v, id) => {
      expect([v.player!.offers, v.player!.listings, v.player!.bids, v.player!.jobOffers, v.player!.applications, v.player!.lifeCards]).toEqual([{}, {}, {}, {}, {}, {}]);
      return divide(v, id);
    });
    die(w);
    expect(said(w, 'affairsClosed')).toMatchObject([{ personId: me, data: { sum: 10_00 } }]);
    // A bid may have lapsed that very day by itself.
    expect(said(w, 'pendingCancelled').filter(({ data }) => data.what !== 'bid')).toEqual([]);
    for (const kind of ['jobOfferClosed', 'lifeClosed', 'courseEnded', 'courtshipEnded', 'relativeDied'] as const) expect(said(w, kind), kind).toEqual([]);
  });

  it('is told in the order in which one asks: first who is gone, then what is closed and what is theirs; and of a seat only that it is theirs now', () => {
    for (const retires of [false, true]) {
      const { w, me, son } = scene(846);
      aged(w, me, 64);
      setExtra(w.persons[son]!, 'upbringing', undefined);
      aged(w, son, 34);
      const c = mkCompany(w, { ceoId: me });
      issueShares(w, c.id, me, 900);
      issueShares(w, c.id, mkPerson(w).id, 100);
      mkBoard(w, c, [mkPerson(w).id, mkPerson(w).id]);
      syncBoard(w, c);
      const seats = seatsOf(c, me);
      expect(seats).toBeGreaterThan(0);
      w.day += 1;
      w.wills[me] = { day: w.day, heirId: son, shares: {}, cash: [], rest: [[son, 1000]] };
      const from = w.news.length;
      if (retires) expect(applyCommand(w, { c: 'retire', heirId: son, tax: retirementTerms(w)!.tax })).toEqual({ ok: true });
      else {
        die(w);
        expect(w.news.slice(from).some(({ kind }) => kind === 'seatChanged')).toBe(false);
        goOnAs(w, son);
      }
      const kinds = w.news.slice(from).map(({ kind }) => kind).filter((kind) => ESTATE_NEWS.includes(kind as never) || kind === 'seatChanged');
      expect(kinds[0]).toBe(retires ? 'headRetired' : 'headDied');
      expect(kinds.filter((kind) => kind === kinds[0])).toHaveLength(1);
      expect(kinds).toContain('leaderless');
      expect(kinds).toContain('seatsPassed');
      expect(kinds).not.toContain('seatChanged');
      expect(w.playerNewsCount).toBe(w.news.filter(({ concernsPlayer }) => concernsPlayer).length);
      expect(seatsOf(c, son)).toBeGreaterThan(0);
      whole(w);
    }
  }, 60_000);

  it('is asked while time stands still; without an answer it is the first; and the same after a reload', () => {
    const { w, son, daughter, spouse } = busy(825);
    w.wills[w.playerId!]!.heirId = null;
    die(w);
    whole(w);
    expect(w.passing!.playable.slice(0, 2)).toEqual([son, daughter]);
    expect(w.passing!.playable).not.toContain(w.dynasty!.founderId);
    expect(applyCommand(w, { c: 'chooseHeir', personId: mkPerson(w).id })).toEqual({ ok: false, error: 'notAnHeir' });
    const asked = deserialize(serialize(w)), left = deserialize(serialize(w));
    goOnAs(w, son);
    goOnAs(asked, son);
    advanceDay(left);
    for (const one of [w, asked]) advanceDay(one);
    expect(JSON.stringify(asked)).toBe(JSON.stringify(w));
    expect(JSON.stringify(left)).toBe(JSON.stringify(w));
    expect(applyCommand(w, { c: 'chooseHeir', personId: spouse })).toEqual({ ok: false, error: 'notAllowed' });
  });

  it('whoever the will says is offered first, then children of age, the others, who they were married to; and of a relative who has had nothing only if nobody has', () => {
    const { w, me, son, daughter, spouse } = scene();
    expect(heirsToPlay(w, me, [])[0]).toBe(daughter);
    w.wills = {};
    const near = heirsToPlay(w, me, []);
    expect(near.slice(0, 3)).toEqual([son, daughter, spouse]);
    expect(heirsToPlay(w, me, [{ personId: daughter, cash: 5, shares: [], value: 5, tax: 0 }, { personId: spouse, cash: 0, shares: [], value: 0, tax: 0 }])).toEqual([daughter]);
    w.identities = { packId: 'x', title: 'x', companies: {}, personIds: [son], familyIds: [], drawnNames: {}, taken: { companies: [], people: [] } };
    expect(heirsToPlay(w, me, [])).not.toContain(son);
  });
});

describe('what was known does not go with who dies or retires (R225)', () => {
  it('the heir does not trade on it until the post itself would let go', () => {
    const w = world(826);
    const led = addWork(w), { son } = addLegacy(w);
    const me = w.playerId!;
    delete led.challenge;
    transfer(w, WORLD, me, 1_000_000_00, 'seed');
    expect(mayTrade(w, me, led).ok).toBe(false);
    expect(mayTrade(w, son, led).ok).toBe(true);
    die(w);
    goOnAs(w, son);
    expect(w.player!.bound).toMatchObject([{ companyId: led.id, kind: 'ceo', card: {} }]);
    expect(mayTrade(w, son, led)).toMatchObject({ ok: false, why: 'setbackSettled', left: true });
    const until = boundUntil(w, w.day);
    while (w.day < until + 31) advanceDay(w);
    expect(w.player).not.toHaveProperty('bound');
    expect(mayTrade(w, son, w.companies[led.id] ?? led)).toMatchObject({ ok: true });
  }, 30_000);

  it('nor what they had decided about a setback that the accounts do not show yet; but who had enough of them has nothing against the heir', () => {
    const w = world(826), led = addWork(w), { son } = addLegacy(w), me = w.playerId!;
    delete led.challenge;
    const [card] = Object.values(w.setbacks);
    expect(applyCommand(w, { c: 'answerSetback', setbackId: card!.id, option: 0 })).toEqual({ ok: true });
    transfer(w, WORLD, me, 1_000_000_00, 'seed');
    expect(applyCommand(w, { c: 'resign', post: { companyId: led.id, kind: 'ceo', area: null } })).toEqual({ ok: true });
    expect(applicationBlock(w, me, { companyId: led.id, kind: 'cLevel', area: 'finance' })).not.toBeNull();
    die(w);
    goOnAs(w, son);
    expect(mayTrade(w, son, led)).toMatchObject({ ok: false, why: 'setbackSettled' });
    expect(said(w, 'headDied')).toHaveLength(1);
    // The company had just lost his mother: he may ask there all the same.
    led.execs.finance = null;
    expect(applicationBlock(w, son, { companyId: led.id, kind: 'cLevel', area: 'finance' })).toBeNull();
  });

  it('nor what is on the table of a board', () => {
    const { w, me, son, companyId } = scene();
    const c = w.companies[companyId]!;
    transferShares(w, companyId, Number(Object.keys(c.shares).find((id) => Number(id) !== me && c.shares[Number(id)]! > c.sharesOutstanding / 3) ?? Object.keys(c.shares)[0]), me, 10);
    c.board!.seats[0] = { ...c.board!.seats[0]!, kind: 'independent', holderId: null };
    const m = openMotion(w, companyId, 'acquire', null, { targetId: w.companyIds.find((id) => id !== companyId)!, premiumPermille: 100 });
    m.playerKnows = true;
    die(w);
    goOnAs(w, son);
    expect(m.playerKnows).toBe(true);
  });
});

describe('a child who is played', () => {
  const young = () => {
    const s = scene(827);
    die(s.w);
    goOnAs(s.w, s.daughter);
    return s;
  };

  it('owns, sells and votes, takes no post and is offered none, whoever asks', () => {
    const { w, daughter, companyId } = young();
    for (const kind of ['ceo', 'cLevel', 'chair', 'director'] as const) expect(canTake(w, daughter, kind, companyId)).toBe(false);
    const alone = w.companies[companyId]!;
    for (const [id, n] of Object.entries(alone.shares)) if (Number(id) !== daughter && n > 10) transferShares(w, companyId, Number(id), daughter, n - 10);
    syncBoard(w, alone);
    const seats = alone.board!.seats.filter(({ holderId }) => holderId === daughter);
    expect(seats.length).toBeGreaterThan(0);
    expect(seats.every(({ personId }) => personId !== daughter)).toBe(true);
    expect(() => appointCeo(w, alone, daughter, 'dismissed')).toThrow('cannot take');
    expect(applyCommand(w, { c: 'proposeMotion', companyId: alone.id, kind: 'replaceCeo', personId: daughter }).ok).toBe(false);
    w.pack.params.jobs.offersPerYear = 100;
    for (let month = 0; month < 14; month++) {
      advanceDays(w, 30);
      expect([w.player!.jobOffers, rolesOf(w, daughter)]).toEqual([{}, []]);
    }
    whole(w);
  }, 60_000);

  it('lives on money they have promised elsewhere too: it is taken back for what living costs', () => {
    const { w, daughter } = young();
    const c = mkCompany(w), seller = mkPerson(w).id;
    issueShares(w, c.id, seller, 1_000);
    transfer(w, WORLD, daughter, Math.max(0, 50_000_00 - balance(w, daughter)), 'seed');
    const all = balance(w, daughter);
    expect(applyCommand(w, { c: 'offerBuyPrivate', companyId: c.id, sellerId: seller, shares: 1, pricePerShare: all })).toEqual({ ok: true });
    const costs = livingCostM(w);
    stepPlayerMonth(w);
    expect([balance(w, daughter), w.player!.offers]).toEqual([all - costs, {}]);
    expect(said(w, 'pendingCancelled').map(({ data }) => data.reason)).toEqual(['living']);
  });

  it('does not go bankrupt before eighteen, however poor: living costs what there is; then they earn as who begins', () => {
    const { w, daughter } = young();
    transfer(w, WORLD, daughter, 100_00, 'seed');
    transfer(w, daughter, WORLD, balance(w, daughter) - 100_00, 'living');
    for (const companyId of [...w.holdings[daughter] ?? []]) transferShares(w, companyId, daughter, mkPerson(w).id, w.companies[companyId]!.shares[daughter]!);
    Object.assign(w.player!, { costBasis: {}, costDay: {}, received: {} });
    aged(w, daughter, 14);
    while (w.day < addMonths(w.persons[daughter]!.birthDay, 12 * 18) - 31) {
      advanceDays(w, 30);
      expect([w.player!.gameOver, w.player!.negativeMonths, balance(w, daughter) >= 0, incomeM(w, daughter).generic]).toEqual([false, 0, true, 0]);
    }
    expect(balance(w, daughter)).toBe(0);
    // To the school of everybody, and nobody has to say so.
    expect(w.persons[daughter]!.upbringing!.school).toBe('state');
    advanceDays(w, 65);
    expect(incomeM(w, daughter).generic).toBe(w.pack.params.starts.modest.salary);
    whole(w);
  }, 60_000);
});

describe('brothers and sisters still at school (R224)', () => {
  it('go on what they were left; when it is over, to the school of everybody, unless who is played pays', () => {
    const { w, son, daughter } = scene(828);
    w.persons[daughter]!.birthDay = w.day - Math.ceil(9.5 * 365.2425);
    const { asks: _asks, ...rest } = w.persons[daughter]!.upbringing!;
    setExtra(w.persons[daughter]!, 'upbringing', { ...rest, school: 'private' });
    expect(_asks).toBeDefined();
    die(w);
    goOnAs(w, son);
    expect(isWard(w, daughter)).toBe(true);
    // Of the tax still due relatives pay ahead what they can: that is not asked here.
    w.taxDue = [];
    const costY = w.pack.params.upbringing.schools.private.costY, costM = Math.round(costY / 12);
    const rich = structuredClone(w);
    transfer(rich, WORLD, daughter, 10 * costY, 'seed');
    const before = balance(rich, daughter);
    advanceDays(rich, 31);
    expect([livingCosts(rich).schools, balance(rich, daughter)]).toEqual([0, before - costM]);

    transfer(w, daughter, WORLD, balance(w, daughter), 'living');
    advanceDays(w, 31);
    expect(w.persons[daughter]!.upbringing).toMatchObject({ school: 'state', asks: expect.any(Number) as number });
    expect(livingCosts(w).schools).toBe(0);
    expect(applyCommand(w, { c: 'chooseSchool', personId: daughter, school: 'private', costY })).toEqual({ ok: true });
    expect(w.persons[daughter]!.upbringing).toMatchObject({ school: 'private', helped: true });
    expect(livingCosts(w).schools).toBe(costM);
    advanceDays(w, 31);
    expect(w.persons[daughter]!.upbringing!.school).toBe('private');
    expect(applyCommand(w, { c: 'chooseSchool', personId: daughter, school: 'state', costY: 0 })).toEqual({ ok: true });
    expect(w.persons[daughter]!.upbringing).not.toHaveProperty('helped');
    whole(w);
  }, 30_000);

  it('come of age, choose what to study and finish, and the game goes on being saved', () => {
    const { w, son, daughter } = scene(829);
    aged(w, daughter, 17.6);
    const { upbringing } = w.persons[daughter]!;
    delete upbringing!.asks;
    die(w);
    goOnAs(w, son);
    transfer(w, WORLD, son, 5_000_000_00, 'seed');
    for (let month = 0; month < 80; month++) {
      advanceDays(w, 30);
      expect(checkInvariants(w), `month ${month}`).toEqual([]);
    }
    for (const id of [son, daughter]) expect(w.persons[id]).not.toHaveProperty('upbringing');
  }, 60_000);
});

describe('retiring', () => {
  const ready = (seed = 830) => {
    const s = scene(seed);
    aged(s.w, s.me, 64);
    setExtra(s.w.persons[s.son]!, 'upbringing', undefined);
    aged(s.w, s.son, 34);
    transfer(s.w, WORLD, s.me, 5_000_000_00, 'seed');
    return s;
  };

  it('from sixty on, to an heir of age, with no debts, on the terms shown', () => {
    const { w, me, son, daughter } = ready();
    const terms = retirementTerms(w)!;
    expect(terms.heirs).toContain(son);
    expect(terms.heirs).not.toContain(daughter);
    const before = JSON.stringify(w);
    expect(applyCommand(w, { c: 'retire', heirId: daughter, tax: terms.tax })).toEqual({ ok: false, error: 'notAnHeir' });
    expect(applyCommand(w, { c: 'retire', heirId: son, tax: terms.tax + 1 })).toEqual({ ok: false, error: 'termsChanged' });
    aged(w, me, 58);
    expect([retirementBlock(w), applyCommand(w, { c: 'retire', heirId: son, tax: terms.tax })]).toEqual(['notOldEnough', { ok: false, error: 'notOldEnough' }]);
    aged(w, me, 64);
    const poor = structuredClone(w);
    transfer(poor, me, WORLD, balance(poor, me) + 1, 'living');
    expect([retirementBlock(poor), retirementTerms(poor)]).toEqual(['insufficientCash', null]);
    // Nor with a tax still due that is more than all they have; and they keep nothing of what it takes.
    const owing = structuredClone(w);
    owing.taxDue.push({ personId: me, fromId: 1, left: 10_000_000_000_00, parts: 5, nextDay: w.day + 100 });
    expect([retirementBlock(owing), retirementTerms(owing)]).toEqual(['insufficientCash', null]);
    const all = balance(owing, me) + (owing.holdings[me] ?? []).reduce((sum, id) => sum + worthForTax(owing, id, owing.companies[id]!.shares[me]!), 0);
    owing.taxDue.at(-1)!.left = all - 1_000_00 - duesOf({ ...owing, taxDue: owing.taxDue.slice(0, -1) }, me);
    expect(retirementTerms(owing)!.keeps).toBeLessThanOrEqual(1_000_00 + playerEscrow(owing));
    w.persons[me]!.birthDay = (JSON.parse(before) as World).persons[me]!.birthDay;
    expect(JSON.stringify(w)).toBe(before);
  });

  it('keeps what they live on for ten years; the rest goes as if they had died, and they live on as anybody else', () => {
    const { w, me, son, spouse, pact } = ready();
    addCharacterPosts(w, me);
    const friend = mkPerson(w).id;
    note(w, friend, me, 'event', undefined, { weight: 70, cardId: 'nuovaAmicizia' });
    setTie(w, friend, 'friend', 'card');
    const total = totalCash(w), { tax, keeps } = retirementTerms(w)!;
    const { deeds } = w.persons[me]!;
    expect(applyCommand(w, { c: 'retire', heirId: son, tax })).toEqual({ ok: true });
    expect([w.playerId, w.passing, w.dynasty!.heads.map(({ personId, why, to }) => [personId, why, to])]).toEqual([son, null, [[me, 'founded', w.day], [son, 'retired', null]]]);
    expect(keeps).toBe(120 * w.pack.params.lifestyles[w.player!.lifestyle]);
    expect([balance(w, me), w.holdings[me], rolesOf(w, me), w.pacts[pact], totalCash(w)]).toEqual([keeps, undefined, [], undefined, total]);
    const retired = w.persons[me]!;
    expect(retired).toMatchObject({ isPlayer: false, deathDay: null, wed: { to: spouse } });
    expect(Object.keys(retired.wed!)).toEqual(['to', 'day']);
    expect(retired.deeds).toEqual(deeds);
    expect(w.bonds[friend]!.find(({ to }) => to === me)).not.toHaveProperty('tie');
    expect([opinionOf(w, friend, son) > 0, said(w, 'headRetired').length, said(w, 'headDied').length]).toEqual([true, 1, 0]);
    whole(w);
    advanceDays(w, 400);
    whole(w);
    expect(w.persons[me]).toBeDefined();
  }, 60_000);

  it('what somebody has had of who retires counts with what they are left later: there is not another million untaxed; nor is anybody slighted twice', () => {
    const { w, me, son } = ready();
    w.wills = {};
    transfer(w, WORLD, me, 30_000_000_00, 'seed');
    const { parts } = retirementTerms(w)!, { tax: theirs, value } = parts.find(({ personId }) => personId === son)!;
    expect(value).toBeGreaterThan(1_000_000_00);
    expect(applyCommand(w, { c: 'retire', heirId: son, tax: parts.reduce((sum, { tax }) => sum + tax, 0) })).toEqual({ ok: true });
    expect(w.gifts).toContainEqual({ from: me, to: son, day: w.day, companyId: null, shares: 0, value: value - theirs, tax: theirs });
    whole(w);
    // Of what each is left later all is taxed, where they have had their million already.
    w.persons[me]!.deathDay = w.day;
    const last = divide(w, me);
    expect(slightsOf(w, me, last)).toEqual([]);
    taxParts(w, me, last);
    for (const part of last) {
      const had = w.gifts.filter(({ from, to }) => from === me && to === part.personId).reduce((sum, one) => sum + one.value + one.tax, 0);
      if (had > 1_000_000_00) expect(Math.abs(part.tax - 0.05 * part.value)).toBeLessThanOrEqual(1);
    }
    expect(last.some(({ personId, tax }) => personId === son && tax > 0)).toBe(true);
  });

  it('nobody is slighted twice by the same person: what was divided on the day they retired is not reckoned again on the day they die', () => {
    const { w, me, son, spouse } = ready();
    w.wills = { [me]: { day: w.day, heirId: son, shares: {}, cash: [], rest: [[son, 1000]] } };
    transfer(w, WORLD, me, 30_000_000_00, 'seed');
    // One of before they retired was reckoned on that day too.
    w.gifts.push({ from: me, to: son, day: w.day - 30, companyId: null, shares: 0, value: 5_000_000_00, tax: 0 });
    const notes = () => (w.bonds[spouse] ?? []).flatMap(({ notes: all }) => all.filter(([kind]) => kind === 'slighted')).length;
    expect(applyCommand(w, { c: 'retire', heirId: son, tax: retirementTerms(w)!.tax })).toEqual({ ok: true });
    expect(notes()).toBe(1);
    w.day += 40;
    w.persons[me]!.deathDay = w.day;
    expect(slightsOf(w, me, divide(w, me))).toEqual([]);
    settleDeath(w, me);
    expect(notes()).toBe(1);
  });

  it('who retired and dies owing more than they have: all who had something of them answer for it, each in proportion, and who is played is told that it is theirs to pay', () => {
    const { w, me, son } = ready();
    w.wills = {};
    transfer(w, WORLD, me, 50_000_000_00, 'seed');
    expect(applyCommand(w, { c: 'retire', heirId: son, tax: retirementTerms(w)!.tax })).toEqual({ ok: true });
    w.taxDue = [{ personId: me, fromId: 1, left: 20_000_000_00, parts: 5, nextDay: w.day + 100 }];
    w.day += 40;
    w.persons[me]!.deathDay = w.day;
    const had = new Map<Id, number>();
    for (const { from, to, value } of w.gifts) if (from === me) had.set(to, (had.get(to) ?? 0) + value);
    const beyond = 20_000_000_00 - balance(w, me), all = [...had.values()].reduce((sum, one) => sum + one, 0);
    settleDeath(w, me);
    const asked = w.taxDue.filter(({ fromId }) => fromId === me);
    expect(asked.reduce((sum, { left }) => sum + left, 0)).toBe(beyond);
    expect(asked.map(({ personId }) => personId).sort()).toEqual([...had.keys()].sort());
    for (const { personId, left } of asked) expect(Math.abs(left - (beyond * had.get(personId)!) / all)).toBeLessThanOrEqual(1);
    const mine = asked.find(({ personId }) => personId === son)!.left;
    expect(said(w, 'giftAnswers').map(({ personId, data }) => [personId, data])).toEqual([[me, { owed: mine, n: 5 }]]);
  });

  it('is once for each: who has been played is not played again, whoever dies or retires', () => {
    const { w, me, son, spouse } = ready();
    expect(applyCommand(w, { c: 'retire', heirId: son, tax: retirementTerms(w)!.tax })).toEqual({ ok: true });
    aged(w, son, 61);
    aged(w, me, 91);
    transfer(w, WORLD, son, 5_000_000_00, 'seed');
    w.wills[son] = { day: w.day, heirId: me, shares: {}, cash: [], rest: [[me, 1000]] };
    const { heirs, parts } = retirementTerms(w)!;
    expect(parts.map(({ personId }) => personId)).toEqual([me]);
    expect(heirs).not.toContain(me);
    expect(heirs).toContain(spouse);
    expect(applyCommand(w, { c: 'retire', heirId: me, tax: retirementTerms(w)!.tax })).toEqual({ ok: false, error: 'notAnHeir' });
  }, 60_000);

  it('gives back what came with a post too little ago, as resigning does; who dies has chosen nothing', () => {
    for (const how of ['retire', 'die'] as const) {
      const { w, me, son } = ready(831);
      const c = Object.values(w.companies).find((one) => !one.listed && one.stage === 'growth' && one.ceoId !== me)!;
      appointCeo(w, c, me, 'dismissed');
      issueShares(w, c.id, me, 500);
      c.grants.push({ day: w.day - 20, shares: 500, to: me });
      w.player!.everHeld[c.id] = w.day - 20;
      const all = c.sharesOutstanding;
      if (how === 'retire') expect(applyCommand(w, { c: 'retire', heirId: son, tax: retirementTerms(w)!.tax })).toEqual({ ok: true });
      else {
        die(w);
        goOnAs(w, son);
      }
      expect(c.sharesOutstanding, how).toBe(how === 'retire' ? all - 500 : all);
      expect(c.grants.some(({ to }) => to === me)).toBe(false);
      whole(w);
    }
  });

  it('gives neither a second daily limit nor a way out of what they knew', () => {
    const { w, me, son, companyId } = ready(832);
    const c = w.companies[companyId]!;
    c.price = 1_00;
    const most = tradableToday(w, me, c);
    expect(applyCommand(w, { c: 'tradeListed', companyId, side: 'buy', shares: most })).toEqual({ ok: true });
    expect(applyCommand(w, { c: 'retire', heirId: son, tax: retirementTerms(w)!.tax })).toEqual({ ok: true });
    expect(tradableToday(w, son, c)).toBe(0);
  });
});

/** They lead a company that works. */
function addCharacterPosts(w: World, me: Id): void {
  const c = Object.values(w.companies).find((one) => one.stage === 'growth' && one.ceoId !== me && one.pendingMotionIds.length === 0)!;
  appointCeo(w, c, me, 'retired');
}

describe('a marriage of the heir', () => {
  it('is a happy one from that day, and what was inherited is no growth, nor is a tax still due', () => {
    const { w, me, son } = scene(835);
    const wife = mkPerson(w, { sex: 'f' }).id;
    setExtra(w.persons[son]!, 'upbringing', undefined);
    for (const [id, to] of [[son, wife], [wife, son]] as const) {
      setExtra(w.persons[id]!, 'kin', { ...kinOf(w, id), partners: [to] });
      setExtra(w.persons[id]!, 'wed', { to, day: w.day - 800 });
    }
    transfer(w, WORLD, me, 9_000_000_00, 'seed');
    die(w);
    goOnAs(w, son);
    expect(w.persons[son]!.wed).toMatchObject({ warmth: expect.any(Number) as number, lately: [] });
    expect(w.persons[son]!.wed!.warmth).toBeGreaterThan(55);
    expect(separationTerms(w)).toMatchObject({ grown: 0, settlement: 0 });
    // Paying what is due makes them no poorer.
    for (const { left } of w.taxDue.filter(({ personId }) => personId === son)) transfer(w, son, WORLD, left, 'tax');
    w.taxDue = [];
    expect(separationTerms(w)!.grown).toBe(0);
    whole(w);
  });
});

it('the house costs a part of the cash above so much, from the second of those played on', () => {
  const { w, son } = scene();
  w.wills = {};
  transfer(w, WORLD, w.playerId!, 100_000_000_00, 'seed');
  expect(livingCosts(w).house).toBe(0);
  die(w);
  goOnAs(w, son);
  expect(livingCosts(w).house).toBe(Math.round(0.02 / 12 * (balance(w, son) - 5_000_000_00)));
});

it('the day after everything is as it was: the same pages, the same date, and it says what is theirs and what waits', () => {
  const { w, son } = scene(836);
  die(w);
  let value: unknown;
  const handler = createSimHandler((message) => {
    if (message.t === 'loadError') throw new Error(JSON.stringify(message));
    if (message.t !== 'reply') return;
    if (!message.ok) throw new Error(message.error);
    value = message.value;
  });
  handler.handle({ t: 'load', world: w });
  const ask = (q: string, ...args: unknown[]) => {
    handler.handle({ t: 'query', rid: 1, q, args });
    return value as never;
  };
  expect(ask('passing')).toMatchObject({ choices: expect.any(Array) as unknown[] });
  handler.handle({ t: 'command', rid: 2, cmd: { c: 'chooseHeir', personId: son } });
  expect(value).toEqual({ ok: true });
  const now = handler.world!;
  expect(headerView(now, son)).toMatchObject({ day: w.day, gameOver: false });
  expect(headerView(now, son)).not.toHaveProperty('choosing');
  expect(ask('character')).toMatchObject({ id: son });
  for (const q of ['overview', 'portfolio', 'deals', 'decisions', 'career', 'family', 'story', 'courses', 'openPosts', 'founding', 'rules', 'groups', 'holdingTerms', 'via']) expect(() => ask(q), q).not.toThrow();
  const page = ask('news', 0, 12, true, []) as { rows: { kind: string }[] };
  expect(page.rows.map(({ kind }) => kind)).toEqual(expect.arrayContaining(['headDied', 'inherited']));
  handler.handle({ t: 'speed', speed: 'max' });
  handler.runSlice(5, () => performance.now());
  expect(handler.world!.day).toBeGreaterThan(w.day);
});
