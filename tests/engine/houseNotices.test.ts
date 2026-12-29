/** What the player is told of the great families before it happens, and after: whom a vote would set against them, how far a name can go, what is risky in the cheapest way in, who rises and who falls, and what is kept of it (R288). */
import { beforeEach, describe, expect, it } from 'vitest';
import { addMonths, isoFromDay } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { openMotion } from '../../src/engine/governance';
import { stepGreatHousesYear, tellHouse } from '../../src/engine/greatHouses';
import { endHouse, openToCount } from '../../src/engine/houses';
import { endTie, feudIfDismissed, feudsIfTaken, makeTie, stepTiesMonth, tieBetween, tieTerms } from '../../src/engine/houseTies';
import { addNews, foldPlayerNews } from '../../src/engine/news';
import { bumpPrestige, creditOf, nameLimit, prestigeStars, stepPrestigeYear } from '../../src/engine/prestige';
import { deserialize, problemsInSave, serialize } from '../../src/engine/save';
import { appointCeo } from '../../src/engine/team';
import { balance, transfer } from '../../src/engine/ledger';
import { WORLD } from '../../src/engine/types';
import type { Company, Id, World } from '../../src/engine/types';
import { companyView, housesView, houseView, newsView } from '../../src/engine/views';
import { motionView } from '../../src/engine/views/motions';
import { checkInvariants } from '../../src/engine/invariants';
import { addHouses, mkBoard, mkCompany, mkPerson, smallWorld, withPlayer } from './helpers';

let w: World, me: Id, mine: Id, heads: [Id, Id], ally: Id, foe: Id;
beforeEach(() => {
  w = withPlayer('large', { world: smallWorld(5, 0.05) });
  me = w.playerId!;
  mine = w.dynasty!.familyId;
  ({ heads, ally, foe } = addHouses(w));
});
/** A company of theirs all alone, led by that person: each with so many shares of a hundred. */
function company(ceoId: Id, shares: [Id, number][], change: Partial<Company> = {}): Company {
  const c = mkCompany(w, { stage: 'mature', ceoId, foundedDay: w.day - 9_000, ceoSinceDay: w.day - 3_000, ...change });
  for (const [id, n] of shares) issueShares(w, c.id, id, n);
  return c;
}

describe('before somebody who leads a great family is sent away', () => {
  it('it is said for sure where it is the doing of the player, and so it is', () => {
    w.houseTies = [];
    const c = company(heads[0], [[me, 60], [mkPerson(w).id, 40]]);
    expect(feudIfDismissed(w, c)).toEqual({ familyIds: [ally], isSure: true, tie: null });
    expect(companyView(w, me, c.id).dismissFeud).toEqual({ names: [w.families[ally]!.name], isSure: true, tie: null, years: 15 });
    appointCeo(w, c, null, 'dismissed');
    expect(tieBetween(w, mine, ally)).toMatchObject({ kind: 'feud', why: 'dismissal' });
  });

  it('it is only possible where others weigh more, and nothing is said where it cannot be', () => {
    w.houseTies = [];
    const other = mkPerson(w).id, third = mkPerson(w).id;
    const c = company(heads[0], [[me, 30], [other, 40], [third, 30]]);
    expect(feudIfDismissed(w, c)).toMatchObject({ familyIds: [ally], isSure: false });
    // Whoever has most of it is who does it, whatever the player votes.
    expect(feudIfDismissed(w, company(heads[0], [[me, 30], [other, 70]]))).toBeNull();
    expect(feudIfDismissed(w, company(heads[0], [[other, 60], [third, 40]]))).toBeNull();
    // Of a family only who decides for it: and of none, nobody.
    const { people } = houseView(w, me, ally)!, relative = people.find(({ isHead, isMinor }) => !isHead && !isMinor)!.person.id;
    expect(feudIfDismissed(w, company(relative, [[me, 100]]))).toBeNull();
    expect(feudIfDismissed(w, company(third, [[me, 100]]))).toBeNull();
    expect(feudIfDismissed(w, company(me, [[me, 100]]))).toBeNull();
  });

  it('who weighs the most of all who may vote is told so for sure, if they are for it', () => {
    w.houseTies = [];
    const c = company(heads[0], [[me, 45], [mkPerson(w).id, 30], [mkPerson(w).id, 25]]);
    expect(feudIfDismissed(w, c)).toMatchObject({ isSure: true });
  });

  it('through a holding too; and it says what there is between the two today', () => {
    const c = company(heads[0], [[me, 100]]);
    expect(feudIfDismissed(w, c)!.tie).toBe('alliance');
    expect(feudIfDismissed(w, company(heads[1], [[me, 100]]))!.tie).toBe('feud');
  });

  it('is on the card of the vote', () => {
    w.houseTies = [];
    const c = company(heads[0], [[me, 60], [mkPerson(w).id, 40]]);
    const m = openMotion(w, c.id, 'replaceCeo', me);
    expect(motionView(w, me, m).feud).toEqual({ what: 'dismissal', names: [w.families[ally]!.name], isSure: true, tie: null, years: 15 });
    // It is said to who plays, and to nobody else.
    expect(motionView(w, heads[1], m).feud).toBeUndefined();
    const d = company(mkPerson(w).id, [[me, 60], [mkPerson(w).id, 40]]);
    expect(motionView(w, me, openMotion(w, d.id, 'replaceCeo', me)).feud).toBeUndefined();
  });

  it('says nothing in a game begun before the great families', () => {
    const c = company(heads[0], [[me, 100]]);
    delete w.houses[ally];
    expect(feudIfDismissed(w, c)).toBeNull();
  });
});

describe('before a company is taken', () => {
  it('the families that could vote against it are named, and never as sure', () => {
    w.houseTies = [];
    const buyer = company(me, [[me, 100]]);
    mkBoard(w, buyer, [me, mkPerson(w).id, mkPerson(w).id]);
    const target = company(mkPerson(w).id, [[heads[0], 30], [heads[1], 4], [mkPerson(w).id, 66]], { stage: 'growth' });
    // With less than a part that counts nobody takes offence.
    expect(feudsIfTaken(w, target, buyer.id)).toEqual({ familyIds: [ally], isSure: false, tie: null });
    // Of a buyer that is not theirs to decide for, nothing.
    expect(feudsIfTaken(w, target, company(mkPerson(w).id, [[mkPerson(w).id, 100]]).id)).toBeNull();
    const m = openMotion(w, buyer.id, 'acquire', me, { targetId: target.id, premiumPermille: 200 });
    expect(motionView(w, me, m).feud).toMatchObject({ what: 'takeover', names: [w.families[ally]!.name], isSure: false });
  });

  it('and who votes against another family is told what it would be, if they are taken all the same', () => {
    w.houseTies = [];
    const buyer = company(heads[1], [[heads[1], 100]]), target = company(mkPerson(w).id, [[me, 30], [mkPerson(w).id, 70]], { stage: 'growth' });
    const m = openMotion(w, target.id, 'acquisition', null, { acquirerId: buyer.id, pricePerShare: 100 });
    expect(motionView(w, me, m).feud).toEqual({ what: 'against', names: [w.families[foe]!.name], isSure: true, tie: null, years: 15 });
    const small = company(mkPerson(w).id, [[me, 4], [mkPerson(w).id, 96]], { stage: 'growth' });
    expect(motionView(w, me, openMotion(w, small.id, 'acquisition', null, { acquirerId: buyer.id, pricePerShare: 100 })).feud).toBeUndefined();
  });
});

describe('who rises and who falls', () => {
  it('is told of all of them, also beyond the first and when much has been told already', () => {
    const { news } = w.pack.params.houses;
    w.houseTies = [];
    Object.assign(news, { first: 0, aYear: 0 });
    const n = w.news.length;
    tellHouse(w, 'houseHead', ally, { how: 'died' }, { personId: heads[0] });
    expect(w.news.length).toBe(n);
    tellHouse(w, 'houseRose', ally, { why: 'rich' });
    endHouse(w, foe, 'faded');
    expect(w.news.slice(n).map(({ kind, concernsPlayer }) => [kind, concernsPlayer])).toEqual([['houseRose', false], ['houseFell', false]]);
  });

  it('and takes nothing from the others that are told in a year', () => {
    const { news } = w.pack.params.houses;
    w.houseTies = [];
    // Those of the scene are told already.
    Object.assign(news, { first: 100, aYear: 1 + w.news.filter(({ kind }) => kind === 'allianceMade' || kind === 'feudBegun').length });
    tellHouse(w, 'houseRose', ally, { why: 'rich' });
    const n = w.news.length;
    tellHouse(w, 'houseHead', ally, { how: 'died' }, { personId: heads[0] });
    tellHouse(w, 'houseHead', ally, { how: 'died' }, { personId: heads[0] });
    expect(w.news.length).toBe(n + 1);
  });

  it('what the log lets go of the families is kept for many years, and nothing else changes in it', () => {
    w.houseTies = [];
    const fill = (one: World, n: number) => { for (let i = 0; i < n; i++) addNews(one, { kind: 'doubled', companyId: null, personId: null, data: { name: `${i}` } }, false); };
    tellHouse(w, 'houseRose', ally, { why: 'rich' });
    const told = w.news.at(-1)!, twin = structuredClone(w);
    // The same without them being kept: what is left of all the rest is what it was.
    fill(w, 5_100);
    fill(twin, 5_100);
    expect(w.news).not.toContainEqual(told);
    expect(w.news).toEqual(twin.news);
    expect(w.houseNews).toEqual([told]);
    expect(newsView(w, me, 0, 10, false, ['houseRose', 'houseFell']).rows.map(({ data }) => data.houseId)).toEqual([ally]);
    // Among all the others it is as gone as any of its day.
    expect(newsView(w, me, 0, 10_000, false).rows.map(({ kind }) => kind)).not.toContain('houseRose');
    expect(deserialize(serialize(w)).houseNews).toEqual(w.houseNews);
    expect(checkInvariants(w)).toEqual([]);
    const { keptYears } = w.pack.params.houses.news;
    w.day = addMonths(w.day, 12 * keptYears - 12);
    stepGreatHousesYear(w);
    expect(w.houseNews).toHaveLength(1);
    w.day = addMonths(w.day, 24);
    stepGreatHousesYear(w);
    expect(w.houseNews).toEqual([]);
  });

  it('so is what was about the player’s own, once their log is folded after ten years', () => {
    w.houseTies = [];
    makeTie(w, mine, foe, 'feud', 'takeover');
    const told = w.news.at(-1)!;
    expect(told).toMatchObject({ kind: 'feudBegun', concernsPlayer: true });
    w.day = addMonths(w.day, 12 * 12);
    foldPlayerNews(w);
    expect(w.news).not.toContainEqual(told);
    expect(w.houseNews).toContainEqual(told);
    expect(newsView(w, me, 0, 10, true, ['feudBegun']).rows[0]).toMatchObject({ kind: 'feudBegun', concernsPlayer: true });
    expect(houseView(w, me, foe)!.tie).not.toBeNull();
  });

  it.each([null, {}, [{ kind: 'houseRose' }], [{ id: -1, day: 1e9, kind: 'houseRose', companyId: null, personId: null, data: {}, concernsPlayer: false }]])('a save with %j in their place does not open', (houseNews) => {
    expect(problemsInSave({ ...w, houseNews } as unknown as World).join()).toContain('houseNews');
  });
});

describe('where it would cost least to come to count', () => {
  it('is nowhere that somebody has half of it or more; and it takes more than who has the most', () => {
    const [half, other] = [mkPerson(w).id, mkPerson(w).id], weighs = { marketShare: 0.9, listed: true, price: 1 };
    const closed = company(half, [[half, 50], [other, 50]], weighs), open = company(half, [[half, 45], [other, 30], [mkPerson(w).id, 25]], weighs), spread = company(half, [[half, 10], ...Array.from({ length: 9 }, (): [Id, number] => [mkPerson(w).id, 10])], weighs);
    const parts = new Map(openToCount(w).map(({ companyId, part }) => [companyId, part]));
    expect([parts.get(closed.id), parts.get(open.id), parts.get(spread.id)]).toEqual([undefined, 0.45, 0.2]);
  });
});

describe('how far a name can go', () => {
  it('is what the companies of today take it to, and never beyond', () => {
    expect(houseView(w, me, mine)!.nameLimit).toBeNull();
    const good = { history: Array.from({ length: 24 }, (_, i) => ({ day: w.day - 30 * (24 - i), revenue: 1e9, profit: 1e8, cash: 1e9, valuation: 1e10 })) };
    const own = company(mkPerson(w).id, [[me, 60], [mkPerson(w).id, 40]], { ...good, revenueM: 1e9, costsM: 8e8 });
    const one = houseView(w, me, mine)!.nameLimit!;
    expect(one).toBe(2);
    expect(nameLimit(w, [me])).toBe(one);
    // As it is played, for a century: it comes near, and stops there.
    w.houses[mine]!.prestige = 0;
    expect(creditOf(w, [me])).toBeGreaterThan(0);
    for (let i = 0; i < 300; i++) stepPrestigeYear(w);
    expect(prestigeStars(w, mine)).toBe(one);
    appointCeo(w, own, me, 'founded');
    expect(houseView(w, me, mine)!.nameLimit).toBe(3.5);
    expect(houseView(w, me, ally)!.nameLimit).toBeUndefined();
    bumpPrestige(w, mine, 1);
    expect(houseView(w, me, mine)!.nameLimit).toBe(3.5);
  });
});

describe('the way in', () => {
  /** Neither has anything in common with the player, and each has a part of one company more: one just born, and one that has grown. */
  function doors() {
    w.houseTies = [];
    for (const id of [ally, foe]) for (const { id: companyId } of houseView(w, me, id)!.led) w.companies[companyId]!.price = 1e12;
    const born = company(mkPerson(w).id, [[heads[0], 50], [mkPerson(w).id, 50]], { stage: 'idea', revenueM: 0, foundedDay: w.day - 10 }), grown = company(mkPerson(w).id, [[heads[1], 50], [mkPerson(w).id, 50]], { stage: 'mature' });
    transfer(w, WORLD, grown.id, 1e11, 'seed');
    return { born, grown };
  }
  it('says of the cheapest that it is just born, and beside it the cheapest that has grown', () => {
    const { born, grown } = doors(), { begin } = houseView(w, me, mine)!;
    expect(begin!.nearest).toMatchObject({ familyId: ally, company: { id: born.id }, isYoung: true });
    expect(begin!.grown).toMatchObject({ familyId: foe, company: { id: grown.id } });
    expect(begin!.nearest!.cost).toBeLessThan(begin!.grown!.cost);
    // Where the cheapest has grown there is nothing to add.
    born.stage = 'mature';
    expect(houseView(w, me, mine)!.begin).toMatchObject({ nearest: { company: { id: born.id } } });
    expect(houseView(w, me, mine)!.begin!.nearest!.isYoung).toBeUndefined();
    expect(houseView(w, me, mine)!.begin!.grown).toBeUndefined();
  });

  it('and whether somebody of theirs could be met and married today', () => {
    doors();
    const free = () => houseView(w, me, mine)!.begin!.nearest!.hasFree;
    // A daughter of twenty-four, of nobody.
    w.persons[me]!.birthDay = w.day - 10_000;
    expect(free()).toBe(true);
    for (const { person } of houseView(w, me, ally)!.people) w.persons[person.id]!.birthDay = w.day - 5_000;
    expect(free()).toBe(false);
  });
});

describe('after ten years as partners', () => {
  it('it is told once that an alliance may be asked, and the list says it for as long as it is so', () => {
    w.houseTies = [];
    const c = company(mkPerson(w).id, [[me, 20], [heads[0], 20], [mkPerson(w).id, 60]]);
    const since = addMonths(w.day, -12 * 10 + 1);
    for (const id of [me, heads[0]]) w.heldSince[`${id}:${c.id}`] = since;
    const row = () => housesView(w, me).rows.find(({ familyId }) => familyId === ally)!;
    const told = () => w.news.filter(({ kind }) => kind === 'mayAlly');
    const step = () => { w.day = addMonths(w.day, 1); w.day -= new Date(w.day * 86_400_000).getUTCDate() - 1; stepTiesMonth(w); };
    expect(row().mayAlly).toBeUndefined();
    for (let i = 0; i < 4; i++) step();
    expect(tieTerms(w, me, ally).alliance).toBeNull();
    expect(row().mayAlly).toBe(true);
    expect(told()).toHaveLength(1);
    expect(told()[0]).toMatchObject({ concernsPlayer: true, data: { houseId: ally, company: c.name } });
    makeTie(w, mine, ally, 'alliance', 'asked');
    expect(row().mayAlly).toBeUndefined();
  });
});

describe('what peace costs', () => {
  it('is a round sum, the same that is paid', () => {
    const tie = tieBetween(w, mine, foe)!;
    tie.since = addMonths(w.day, -24);
    transfer(w, WORLD, heads[1], 1_234_567_890_12, 'seed');
    transfer(w, WORLD, me, 1e12, 'seed');
    const { cost } = tieTerms(w, me, foe).peace!;
    expect(String(cost)).toMatch(/^\d{3}0+$/);
    expect(cost % 100_00).toBe(0);
    expect(balance(w, me)).toBeGreaterThan(cost);
    endTie(w, tie, 'peace');
    expect(isoFromDay(w.day)).toMatch(/^\d{4}/);
  });
});

it('of the player’s own family it is said how much of what it has is theirs', () => {
  const { mine: own, rows } = housesView(w, me);
  expect(own!.own).toBeDefined();
  expect(own!.own!.low).toBeLessThanOrEqual(own!.worth.high);
  expect(rows.every((row) => row.own === undefined)).toBe(true);
});
