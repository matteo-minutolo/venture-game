/** The great families of the world: which they are on the first day of a game, how they live, what they leave to one another, and how they come and go. */
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { addMonths, yearsBetween, ymd } from '../../src/engine/calendar';
import { companiesOf, holdersOf, issueShares, transferShares } from '../../src/engine/captable';
import { setExtra } from '../../src/engine/columns';
import { loadDataPack } from '../../src/engine/datapack';
import { fameOf } from '../../src/engine/fame';
import { beginWedding, endWedding, stepFamilyYear } from '../../src/engine/household';
import { livePast, liveYear } from '../../src/engine/houseLives';
import { countsMost, endHouse, foundHouses, houseOf, isHouse, membersOf, stepHousesMonth } from '../../src/engine/houses';
import { makeTie, tieBetween } from '../../src/engine/houseTies';
import { checkInvariants } from '../../src/engine/invariants';
import { kinOf, spouseOf } from '../../src/engine/kin';
import { isHouseKinId } from '../../src/engine/kinIds';
import { balance, totalCash, transfer } from '../../src/engine/ledger';
import { letGoOfDead, rememberThoseWhoDied, tidyMemory } from '../../src/engine/memory';
import { bringKin } from '../../src/engine/people';
import { bearChild } from '../../src/engine/children';
import { nameSoFar } from '../../src/engine/prestige';
import { deserialize, serialize } from '../../src/engine/save';
import { leaveAllPosts } from '../../src/engine/team';
import { advanceDays, buryDead } from '../../src/engine/tick';
import { PUBLIC, WORLD } from '../../src/engine/types';
import type { Company, Id, World } from '../../src/engine/types';
import { createWorld } from '../../src/engine/worldgen';
import { addFamily, addHouses, mkCompany, mkPerson, PLAYER, smallWorld, withPlayer } from './helpers';

/** A small world that begins with great families, or as one begun before them. */
function born(seed: number, scale: number, reach: 'world' | 'player' = 'world', perScale = 60): World {
  const raw = structuredClone(rawFittizioIt);
  Object.assign(raw.params.houses, { reach, perScale });
  // Without holdings, which are another matter.
  raw.params.holding.reach = 'player';
  for (const sector of raw.sectors as { marketSize: number }[]) sector.marketSize = Math.round(sector.marketSize * scale);
  return createWorld(loadDataPack(raw), { seed, scale });
}
const othersOf = (w: World): Id[] => Object.keys(w.houses).map(Number).filter((id) => id !== w.dynasty?.familyId);
const sound = (w: World) => {
  expect(checkInvariants(w)).toEqual([]);
  expect(serialize(deserialize(serialize(w)))).toBe(serialize(w));
};
const aged = (w: World, id: Id, years: number) => void (w.persons[id]!.birthDay = w.day - Math.ceil(years * 365.2425) - 3);
/** Somebody dies today, as on any day. */
const die = (w: World, id: Id): void => {
  w.persons[id]!.deathDay = w.day;
  rememberThoseWhoDied(w, [id]);
  buryDead(w, id);
  letGoOfDead(w, [id]);
};
const scene = () => {
  const w = withPlayer('large', { world: smallWorld(794, 0.05) });
  w.day += 1;
  return { w, me: w.playerId!, ...addHouses(w) };
};
/** The next first of April, on which they are all looked at. */
const look = (w: World): void => {
  const at = w.day;
  w.day = addMonths(at - ymd(at).d + 1, 4 - ymd(at).m);
  while (w.day <= at) w.day = addMonths(w.day, 12);
  stepHousesMonth(w);
};

describe('on the first day of a game', () => {
  it('the world is the same but for them: nobody has a share or a cent more or less, and nothing was drawn', () => {
    for (const seed of [3, 4]) {
      const [w, plain] = [born(seed, 0.2), born(seed, 0.2, 'player')];
      expect(othersOf(plain)).toEqual([]);
      expect(othersOf(w).length).toBeGreaterThan(3);
      expect([w.rng, w.nextId, w.cash, w.companies, w.holdings, w.roles, w.news, w.talent, w.day]).toEqual([plain.rng, plain.nextId, plain.cash, plain.companies, plain.holdings, plain.roles, plain.news, plain.talent, plain.day]);
      // Whoever was there is who they were, but for whom they are kin to.
      for (const key in plain.persons) {
        const { kin, wed, ...now } = w.persons[Number(key)]!;
        // The name of a great family makes one better known.
        expect({ ...now, repPublic: 0 }).toEqual({ ...plain.persons[Number(key)], repPublic: 0 });
        expect(isHouse(w, now.familyId) || (kin === undefined && wed === undefined)).toBe(true);
      }
      expect(Object.keys(w.persons).filter((key) => plain.persons[Number(key)] === undefined).every((key) => isHouseKinId(Number(key)))).toBe(true);
      sound(w);
    }
  }, 60_000);

  it('they are those who count for more than anybody in a company that has grown, are among the richest or have a name, one of a family, and no more than there is room for', () => {
    const [all, few] = [born(3, 0.2, 'world', 100), born(3, 0.2, 'world', 20)];
    expect(othersOf(few)).toHaveLength(4);
    expect(othersOf(all).length).toBeGreaterThan(4);
    for (const familyId of othersOf(all)) {
      const { headId, since, prestige } = all.houses[familyId]!;
      expect(all.persons[headId]!.familyId).toBe(familyId);
      expect(Object.values(all.companies).some((c) => (c.listed || c.stage === 'mature') && countsMost(all, c, [headId]))).toBe(true);
      expect(since).toBeLessThanOrEqual(all.day);
      // Worth what it has done until then, and nothing else.
      expect(prestige).toBeGreaterThan(0);
      expect(prestige).toBeCloseTo(nameSoFar(all, familyId, since), 9);
    }
    // The few are the first of the many.
    const heads = (w: World) => othersOf(w).map((id) => w.houses[id]!.headId);
    expect(heads(all)).toEqual(expect.arrayContaining(heads(few)));
  });

  it('they have the relatives they would have by then, with nothing of their own, and most go on', () => {
    const w = born(5, 0.3), houses = othersOf(w), members = houses.map((id) => membersOf(w, id));
    const isNew = (id: Id) => isHouseKinId(id);
    expect(members.flat().filter(isNew).every((id) => balance(w, id) === 0 && companiesOf(w, id).length === 0 && w.roles[id] === undefined)).toBe(true);
    expect(members.filter((all) => all.some((id) => kinOf(w, id).parents.length > 0)).length).toBeGreaterThan(houses.length / 2);
    for (const id of members.flat()) {
      const { parents } = kinOf(w, id), { birthDay } = w.persons[id]!;
      if (spouseOf(w, id) !== null) expect(yearsBetween(birthDay, w.persons[id]!.wed!.day)).toBeGreaterThanOrEqual(18);
      for (const parent of parents) expect([yearsBetween(w.persons[parent]!.birthDay, birthDay) >= 18, kinOf(w, parent).children.includes(id)]).toEqual([true, true]);
      expect(birthDay).toBeLessThan(w.day);
    }
  });

  it('none is of who has a real name', () => {
    const w = born(3, 0.2, 'player'), names = born(3, 0.2);
    const real = othersOf(names).map((id) => names.houses[id]!.headId), [first, second] = real as [Id, Id];
    w.pack.params.houses.reach = 'world';
    w.identities = { packId: 'x', title: 'x', companies: {}, personIds: [first], familyIds: [w.persons[second]!.familyId], drawnNames: {}, taken: { companies: [], people: [] } };
    foundHouses(w);
    expect(othersOf(w).length).toBeGreaterThan(0);
    for (const id of [first, second]) expect([isHouse(w, w.persons[id]!.familyId), w.persons[id]!.kin]).toEqual([false, undefined]);
  });
});

describe('how they live', () => {
  it('takes no draw and no id of the world, and is the same after a reload', () => {
    const w = born(3, 0.2), again = deserialize(serialize(w)), { rng, nextId } = structuredClone(w);
    for (const one of [w, again]) for (const familyId of othersOf(one)) for (let year = 0; year < 25; year++) {
      one.day += 365;
      liveYear(one, familyId);
    }
    expect([w.rng, w.nextId]).toEqual([rng, nextId]);
    expect(serialize(again)).toBe(serialize(w));
    expect(w.nextHouseKinId).toBeGreaterThan(born(3, 0.2).nextHouseKinId);
  });

  it('one who comes to lead one has lived until then, by the same years; whoever has relatives already has those', () => {
    const w = born(3, 0.1, 'player'), day = w.day;
    const lives = Array.from({ length: 200 }, (_, i) => {
      const { id, familyId } = mkPerson(w, { birthDay: w.day - 60 * 366 - i, sex: i % 2 === 0 ? 'm' : 'f' });
      livePast(w, id);
      const children = kinOf(w, id).children.length, spouse = spouseOf(w, id);
      const before = w.nextHouseKinId;
      livePast(w, id);
      expect(w.nextHouseKinId - before).toBe(0);
      const grand = w.families[familyId]!.memberIds.some((one: Id) => kinOf(w, one).parents.some((parent) => kinOf(w, parent).parents.includes(id)));
      // Each has lived alone, as in a family of their own.
      w.families[familyId]!.memberIds = [];
      return { children, wed: spouse !== null, grand };
    });
    expect(w.day).toBe(day);
    const { id: alone } = mkPerson(w, { birthDay: w.day - 60 * 366, kin: { parents: [], partners: [], children: [] } }), next = w.nextHouseKinId;
    livePast(w, alone);
    expect([w.nextHouseKinId, spouseOf(w, alone)]).toEqual([next, null]);
    const mean = lives.reduce((sum, { children }) => sum + children, 0) / lives.length;
    // Enough to go on, and no more: some have none.
    expect(mean, String(mean)).toBeGreaterThan(1.3);
    expect(mean).toBeLessThan(3.2);
    expect([lives.filter(({ wed }) => wed).length / 200 > 0.75, lives.some(({ children }) => children === 0), lives.some(({ grand }) => grand)]).toEqual([true, true, true]);
  }, 30_000);

  it('each in a month of the year that is always the same, and nobody twice', () => {
    const { w, ally, foe } = scene();
    Object.assign(w.pack.params.houses, { reach: 'world', perScale: 0 });
    const lived: Record<Id, number[]> = { [ally]: [], [foe]: [] };
    // Everybody marries as soon as it is asked, and parts from nobody: whoever is alone in a month and not in the next has lived it.
    w.pack.params.dynasty.relatives.marryY = [[18, 1]];
    for (const familyId of [ally, foe]) for (let i = 0; i < 24; i++) {
      const one = structuredClone(w), alone = w.families[familyId]!.memberIds.find((id) => spouseOf(w, id) === null && yearsBetween(w.persons[id]!.birthDay, w.day) >= 18)!;
      one.day = addMonths(w.day - ymd(w.day).d + 1, i);
      stepHousesMonth(one);
      if (spouseOf(one, alone) !== null) lived[familyId]!.push(ymd(one.day).m);
    }
    for (const familyId of [ally, foe]) expect(lived[familyId]).toEqual([(familyId % 12) + 1, (familyId % 12) + 1]);
  });

  it('two of two great families marry: they are allies, and the children are of one of the two, always the same', () => {
    const { w, ally, foe, children: [[one], [other]] } = scene();
    w.houseTies = [];
    for (const id of [one, other]) aged(w, id, 27);
    [w.persons[one]!.sex, w.persons[other]!.sex] = ['f', 'm'];
    w.pack.params.houses.ways.among = 1;
    for (let year = 0; year < 14 && spouseOf(w, one) === null; year++) {
      w.day += 365;
      liveYear(w, ally);
    }
    expect(spouseOf(w, one)).toBe(other);
    expect(tieBetween(w, ally, foe)).toMatchObject({ kind: 'alliance', why: 'wedding', personIds: [one, other] });
    aged(w, one, 28);
    w.pack.params.dynasty.relatives.childY = [[18, 1]];
    // One of the two lives the year for both.
    const second = w.persons[Math.max(one, other)]!.familyId, twin = structuredClone(w);
    for (let year = 0; year < 6; year++) {
      twin.day += 365;
      liveYear(twin, second);
    }
    expect(kinOf(twin, one).children).toEqual([]);
    for (let year = 0; year < 6; year++) {
      w.day += 365;
      for (const familyId of [ally, foe]) liveYear(w, familyId);
    }
    const born = kinOf(w, one).children.map((id) => w.persons[id]!);
    expect(born.length).toBeGreaterThan(1);
    expect(new Set(born.map(({ familyId }) => familyId)).size).toBe(1);
    expect([ally, foe]).toContain(born[0]!.familyId);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('nobody marries into a family theirs is at feud with, nor their own', () => {
    const { w, ally, foe, children: [[one], [other]] } = scene();
    [w.persons[one]!.sex, w.persons[other]!.sex] = ['f', 'm'];
    for (const id of [one, other]) aged(w, id, 27);
    w.pack.params.houses.ways.among = 1;
    w.pack.params.dynasty.relatives.marryY = [[18, 1]];
    makeTie(w, ally, foe, 'feud', 'takeover');
    liveYear(w, ally);
    expect(spouseOf(w, one)).not.toBeNull();
    expect(spouseOf(w, one)).not.toBe(other);
  });

  it('nothing happens to who is married to who is played, or courted by them, or has a real name', () => {
    const { w, me, ally, children: [[grown]] } = scene();
    w.pack.params.dynasty.relatives.marryY = [[18, 1]];
    const { daughter } = addFamily(w);
    void daughter;
    const twin = structuredClone(w);
    beginWedding(twin, me, grown);
    const kin = twin.nextHouseKinId;
    aged(twin, grown, 30);
    twin.families[ally]!.memberIds = [grown];
    twin.pack.params.dynasty.relatives.partY = 1;
    liveYear(twin, ally);
    expect([spouseOf(twin, grown), twin.nextHouseKinId]).toEqual([me, kin]);
    // Nor to whom they court.
    endWedding(twin, me, 'parted');
    twin.player!.courtship = { withId: grown, since: twin.day, warmth: 50, lately: [] };
    liveYear(twin, ally);
    expect([spouseOf(twin, grown), twin.nextHouseKinId]).toEqual([null, kin]);
    aged(w, grown, 30);
    w.families[ally]!.memberIds = [grown];
    w.identities = { packId: 'x', title: 'x', companies: {}, personIds: [grown], familyIds: [], drawnNames: {}, taken: { companies: [], people: [] } };
    liveYear(w, ally);
    expect(spouseOf(w, grown)).toBeNull();
    delete w.identities;
    liveYear(w, ally);
    expect(spouseOf(w, grown)).not.toBeNull();
  });
});

describe('what one of them leaves', () => {
  it('is of who they were married to and of their children, all of the family still, and the eldest of age leads it', () => {
    const { w, ally, heads: [head], children: [[grown, small]], companyIds: [companyId] } = scene();
    const spouse = spouseOf(w, head)!, held = w.companies[companyId]!.shares[head]!, money = totalCash(w);
    die(w, head);
    expect(w.houses[ally]!.headId).toBe(grown);
    const has = (id: Id) => w.companies[companyId]!.shares[id] ?? 0;
    expect(has(spouse) + has(grown) + has(small)).toBe(held);
    expect([has(spouse) > 0, has(grown) > 0, has(small) > 0]).toEqual([true, true, true]);
    // A widow is of the family of her children, until she marries somebody else or has none.
    expect([houseOf(w, spouse), membersOf(w, ally)]).toEqual([ally, [spouse, grown, small].sort((a, b) => a - b)]);
    expect([w.taxDue.some(({ fromId }) => fromId === head) || w.news.length > 0, totalCash(w)]).toEqual([true, money]);
    expect(checkInvariants(w)).toEqual([]);
    const twin = structuredClone(w), other = mkPerson(twin).id;
    beginWedding(twin, spouse, other);
    expect(houseOf(twin, spouse)).toBeNull();
    die(w, spouse);
    for (const id of [grown, small]) expect(has(id)).toBeGreaterThan(0.4 * held);
    die(w, grown);
    expect(w.houses[ally]!.headId).toBe(small);
    die(w, small);
    expect(isHouse(w, ally)).toBe(false);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('who has parted from one of them is of it no more, with children or without', () => {
    const { w, heads: [head] } = scene(), spouse = spouseOf(w, head)!;
    endWedding(w, head, 'parted');
    expect(houseOf(w, spouse)).toBeNull();
    die(w, head);
    expect(houseOf(w, spouse)).toBeNull();
  });
});

describe('who counts for more than anybody', () => {
  const held = (shares: number[], change: Partial<Company> = {}) => {
    const w = withPlayer('large'), ids = shares.map(() => mkPerson(w, { familyId: w.nextId + 1 }).id), c = mkCompany(w, { stage: 'mature', ceoId: ids[0]!, ...change });
    shares.forEach((n, i) => { if (n > 0) issueShares(w, c.id, ids[i]!, n); });
    return { w, c, ids };
  };
  it('has a fifth of the votes at least, and nobody has more', () => {
    const counts = (shares: number[], who: number[] = [0]): boolean => { const { w, c, ids } = held(shares); return countsMost(w, c, who.map((i) => ids[i]!)); };
    expect([counts([20, 19, 19, 19, 23 - 4, 4]), counts([19, 18, 18, 18, 18, 9])]).toEqual([true, false]);
    expect([counts([30, 31, 39]), counts([51, 49]), counts([50, 50]), counts([0, 100])]).toEqual([false, true, true, false]);
    // All of the family together.
    expect([counts([15, 20, 25, 40], [0, 1]), counts([22, 20, 25, 33], [0, 1])]).toEqual([false, true]);
  });

  it('nor does the public have more, however much is in its hands: each votes as they like', () => {
    const { w, c, ids: [one] } = held([25, 10], { listed: true });
    issueShares(w, c.id, PUBLIC, 65);
    expect(countsMost(w, c, [one!])).toBe(true);
  });

  it('may become a great family by it, and is one as long as it lasts', () => {
    const { w, c, ids: [one, other, , most] } = held([25, 20, 18, 37]);
    Object.assign(w.pack.params.houses, { reach: 'world', perScale: 1e6, most: 5 });
    w.persons[other!]!.repIndustry = 1;
    w.persons[one!]!.repIndustry = 1;
    look(w);
    // Of the fourth nobody has heard, and nobody is as rich.
    expect([isHouse(w, w.persons[one!]!.familyId), isHouse(w, w.persons[other!]!.familyId)]).toEqual([false, false]);
    transferShares(w, c.id, most!, PUBLIC, 37);
    // Of one that weighs too little in its sector neither is anybody a great family.
    const { weight } = w.pack.params.houses.rise;
    c.marketShare = weight / 2;
    look(w);
    expect(isHouse(w, w.persons[one!]!.familyId)).toBe(false);
    c.marketShare = weight;
    look(w);
    expect([isHouse(w, w.persons[one!]!.familyId), isHouse(w, w.persons[other!]!.familyId)]).toEqual([true, false]);
    w.persons[one!]!.repIndustry = 0;
    w.houses[w.persons[one!]!.familyId]!.prestige = 0;
    w.pack.params.houses.rise.richest = 0;
    look(w);
    expect(w.houses[w.persons[one!]!.familyId]!.fadingSince).toBeUndefined();
    transferShares(w, c.id, one!, PUBLIC, 6);
    look(w);
    expect(w.houses[w.persons[one!]!.familyId]!.fadingSince).toBe(w.day);
  });
});

describe('how they come and go', () => {
  it('with nothing left to hold it up it is one no more after ten years, unless something does again', () => {
    const { w, ally, heads: [head], companyIds: [companyId] } = scene(), c = w.companies[companyId]!;
    // Nobody else comes, and nothing else happens.
    Object.assign(w.pack.params.houses, { reach: 'world', perScale: 0, rise: { votes: 0.2, weight: 0.0025, richest: 1, stars: 5 }, fall: { years: 10, weight: 0 } });
    look(w);
    expect(w.houses[ally]).not.toHaveProperty('fadingSince');
    const held = c.shares[head]!, buyer = mkPerson(w).id;
    transferShares(w, companyId, head, buyer, held);
    const from = w.day;
    // In a month of others nobody looks.
    w.day = addMonths(w.day, 1);
    stepHousesMonth(w);
    expect(w.houses[ally]).not.toHaveProperty('fadingSince');
    look(w);
    expect(w.houses[ally]!.fadingSince).toBeGreaterThanOrEqual(from);
    transferShares(w, companyId, buyer, head, held);
    look(w);
    expect(w.houses[ally]).not.toHaveProperty('fadingSince');
    // Together is enough: of heirs each has a part.
    const [grown] = kinOf(w, head).children as [Id];
    transferShares(w, companyId, head, grown, Math.floor(held / 2));
    look(w);
    expect(w.houses[ally]).not.toHaveProperty('fadingSince');
    for (const id of [head, grown]) transferShares(w, companyId, id, buyer, c.shares[id]!);
    for (let year = 0; year < 10; year++) {
      look(w);
      expect(isHouse(w, ally), `after ${year}`).toBe(true);
    }
    look(w);
    expect(isHouse(w, ally)).toBe(false);
    expect(w.houseTies.some(({ a, b }) => a === ally || b === ally)).toBe(false);
  });

  it('once a year who deserves it most comes to be one, if there is room; never the player, nor theirs', () => {
    const { w, me } = scene();
    const { son, spouse } = addFamily(w);
    setExtra(w.persons[son]!, 'upbringing', undefined);
    // Two of one family who have the most: of the two only who has more.
    const rich = mkPerson(w, { familyId: w.nextId + 1 }), sister = mkPerson(w, { familyId: rich.familyId });
    for (const [id, cash] of [[rich.id, 9e13], [sister.id, 8e13], [spouse, 7e13]] as const) transfer(w, WORLD, id, cash, 'seed');
    for (const [id, revenueM] of [[rich.id, 800_000_000_00], [sister.id, 700_000_000_00]] as const) issueShares(w, mkCompany(w, { stage: 'mature', revenueM, marketShare: 0.1, ceoId: id }).id, id, 1_000);
    for (const id of [me, son, spouse]) {
      const c = mkCompany(w, { stage: 'mature', revenueM: 900_000_000_00, marketShare: 0.1, ceoId: id });
      issueShares(w, c.id, id, 1_000);
    }
    const before = othersOf(w);
    Object.assign(w.pack.params.houses, { reach: 'world', perScale: (before.length + 1) / w.scale });
    w.day = addMonths(w.day - ymd(w.day).d + 1, 15 - ymd(w.day).m);
    stepHousesMonth(w);
    expect([ymd(w.day).m, othersOf(w)]).toEqual([3, before]);
    w.day = addMonths(w.day, 1);
    // With room for more, too, of a family there is one.
    const twin = structuredClone(w);
    twin.pack.params.houses.perScale = 100 / w.scale;
    stepHousesMonth(twin);
    expect(twin.houses[rich.familyId]).toMatchObject({ headId: rich.id });
    stepHousesMonth(w);
    const all = othersOf(w).filter((id) => !before.includes(id)), risen = rich.familyId;
    expect(all).toEqual([risen]);
    expect(w.houses[risen]).toMatchObject({ headId: rich.id });
    // With room for all, still none of who has to do with the player.
    w.pack.params.houses.perScale = 100 / w.scale;
    stepHousesMonth(w);
    expect(othersOf(w).length).toBeGreaterThan(before.length + 1);
    for (const id of [me, son, spouse]) expect(othersOf(w)).not.toContain(w.persons[id]!.familyId);
    for (const id of all) expect(w.houses[id]).toMatchObject({ since: w.day });
    expect(checkInvariants(w)).toEqual([]);
  });

  it('who decides for a great family never leaves the scene for being a far relative of who is played: another would have to decide first', () => {
    const { w, me, ally, heads: [head], children: [[grown]] } = scene();
    const child = bearChild(w, [me], w.day - 25 * 366), kept = grown!;
    if (spouseOf(w, kept) === null) beginWedding(w, child, kept);
    expect(spouseOf(w, child)).toBe(kept);
    // Nothing in any company, and no money: anybody else of so far would go.
    leaveAllPosts(w, head!, 'resigned');
    for (const id of [head!, spouseOf(w, head!)!]) {
      for (const companyId of [...companiesOf(w, id)]) transferShares(w, companyId, id, PUBLIC, w.companies[companyId]!.shares[id]!);
      if (balance(w, id) > 0) transfer(w, id, WORLD, balance(w, id), 'living');
    }
    w.pack.params.dynasty.living = 1;
    stepFamilyYear(w);
    expect(w.persons[head!]).toBeDefined();
    expect(w.houses[ally]!.headId).toBe(head);
    expect(membersOf(w, ally)).toContain(head);
  });

  it('beyond so many living the furthest branches leave the scene, whole, but not where somebody has a part in something, or a parent who stays', () => {
    const { w, ally, heads: [head], children: [[grown, small]] } = scene(), { lastName } = w.persons[head]!;
    const add = (parents: Id[], years: number) => {
      const { id } = bringKin(w, { of: 'house', firstName: 'Zeno', lastName, sex: 'm', birthDay: w.day - years * 366, familyId: ally, kin: { parents, partners: [], children: [] } });
      for (const parent of parents) setExtra(w.persons[parent]!, 'kin', { ...kinOf(w, parent), children: [...kinOf(w, parent).children, id] });
      return id;
    };
    // The head has four brothers, whose parents are no more: of each there are two children, and a grandchild.
    const old = add([], 88), brothers = [75, 70, 68, 66].map((years) => add([old], years));
    setExtra(w.persons[old]!, 'kin', { ...kinOf(w, old), children: [head, ...brothers] });
    setExtra(w.persons[head]!, 'kin', { ...kinOf(w, head), parents: [old] });
    const [eldest, ...branches] = brothers.map((id) => { const two = [add([id], 40), add([id], 38)]; return [id, ...two, add([two[0]!], 9)]; });
    const all = [old, head, spouseOf(w, head)!, grown, small, ...eldest!, ...branches.flat()].sort((a, b) => a - b), near = all.filter((id) => ![...eldest!, ...branches.flat(), old].includes(id));
    expect(membersOf(w, ally)).toEqual(all);
    const linesLost = () => Object.keys(w.persons).map(Number).flatMap((id) => kinOf(w, id).children).filter((id) => w.persons[id] === undefined && w.past[id] === undefined);
    // Their mother is there, and would lose them.
    tidyMemory(w);
    expect(membersOf(w, ally)).toEqual(all);
    die(w, old);
    const listed = w.companyIds.find((id) => w.companies[id]!.listed)!;
    transferShares(w, listed, holdersOf(w, listed)[0]!.holderId, branches[0]![2]!, 1);
    // Of who has married into another great family nobody is left without.
    const foe = othersOf(w).find((id) => id !== ally && w.families[id]!.memberIds.some((one) => spouseOf(w, one) === null && w.day - w.persons[one]!.birthDay > 20 * 366))!;
    const other = w.families[foe]!.memberIds.find((one) => spouseOf(w, one) === null && w.day - w.persons[one]!.birthDay > 20 * 366)!;
    // The last of theirs: nobody else would keep them there.
    for (const parent of kinOf(w, other).parents) setExtra(w.persons[parent]!, 'kin', { ...kinOf(w, parent), children: kinOf(w, parent).children.filter((id) => id !== other) });
    setExtra(w.persons[other]!, 'kin', { parents: [], partners: [], children: [] });
    beginWedding(w, branches[1]![2]!, other);
    // Nobody goes while there is room for all.
    const { members: most } = w.pack.params.houses;
    w.pack.params.houses.members = all.length;
    tidyMemory(w);
    expect(membersOf(w, ally)).toEqual(all.filter((id) => id !== old));
    // Nor more than there have to: the eldest of those as far, and who comes from him.
    w.pack.params.houses.members = all.length - 2;
    tidyMemory(w);
    expect(membersOf(w, ally)).toEqual(all.filter((id) => id !== old && !eldest!.includes(id)));
    w.pack.params.houses.members = most;
    tidyMemory(w);
    expect(membersOf(w, ally)).toEqual([...near, ...branches[0]!, ...branches[1]!].sort((a, b) => a - b));
    expect(linesLost()).toEqual([]);
    expect(checkInvariants(w)).toEqual([]);
    // Who comes from the head stays, however few there should be, and also with nothing left.
    w.pack.params.houses.members = 2;
    for (const id of companiesOf(w, head)) transferShares(w, id, head, mkPerson(w).id, w.companies[id]!.shares[head]!);
    leaveAllPosts(w, head, 'resigned');
    w.cash[head] = 0;
    tidyMemory(w);
    for (const id of near) expect(w.persons[id], String(id)).toBeDefined();
  });

  it('once it is a great one no more a child still goes only when no parent is there to lose them', () => {
    const { w, ally, heads: [head], children: [[grown, small]] } = scene(), spouse = spouseOf(w, head)!;
    endHouse(w, ally, 'faded');
    tidyMemory(w);
    // The head has a company still; nobody else of them has anything.
    for (const id of [head, spouse, grown, small]) expect(w.persons[id], String(id)).toBeDefined();
    expect(checkInvariants(w)).toEqual([]);
    for (const id of companiesOf(w, head)) transferShares(w, id, head, mkPerson(w).id, w.companies[id]!.shares[head]!);
    leaveAllPosts(w, head, 'resigned');
    for (const id of [head, spouse, grown, small]) transfer(w, id, WORLD, balance(w, id), 'living');
    for (const id of [head, spouse]) die(w, id);
    tidyMemory(w);
    expect([w.persons[grown], w.persons[small]]).toEqual([undefined, undefined]);
  });

  it('with as many as are kept they have no more children, unless there are few young', () => {
    const bears = (most: number, below: number): boolean => {
      const { w, ally } = scene(), { relatives } = w.pack.params.dynasty;
      Object.assign(relatives, { childY: [[18, 1]], most: 9, few: { ...relatives.few, below } });
      w.pack.params.houses.members = most;
      w.day += 400;
      liveYear(w, ally);
      return membersOf(w, ally).filter((id) => w.persons[id]!.birthDay > w.day - 60).length > 0;
    };
    expect([bears(40, 0), bears(2, 0), bears(2, 9)]).toEqual([true, false, true]);
  });

  it('the dead are remembered for it for sixty years, or as long as somebody alive comes from them', () => {
    const { w, ally, heads: [head], children: [[grown, small]] } = scene(), spouse = spouseOf(w, head)!;
    die(w, small);
    die(w, head);
    for (const id of [small, head, spouse, grown]) if (w.past[id] !== undefined) w.past[id].why = ['house'];
    const { rememberedYears } = w.pack.params.houses;
    w.day += 366 * (rememberedYears - 1);
    tidyMemory(w);
    expect([w.past[small], w.past[head]].map((one) => one?.why)).toEqual([['house'], ['house']]);
    w.day += 2 * 366;
    tidyMemory(w);
    expect([w.past[small] === undefined || !w.past[small].why.includes('house'), w.past[head]?.why]).toEqual([true, ['house']]);
    expect(isHouse(w, ally)).toBe(true);
  });
});

it('in a game begun before them none comes, and none of the world lives', () => {
  const w = withPlayer('large', { world: smallWorld(794, 0.05) });
  w.pack.params.houses.reach = 'player';
  const { ally } = addHouses(w), next = w.nextHouseKinId, before = structuredClone(w.houses);
  for (let month = 0; month < 24; month++) {
    w.day = addMonths(w.day - ymd(w.day).d + 1, 1);
    stepHousesMonth(w);
  }
  expect([w.houses, w.nextHouseKinId, isHouse(w, ally)]).toEqual([before, next, true]);
});

it('forty years of a small world of them: it holds together every year, they divide, some go and others come, and there are never too many', () => {
  const w = born(8, 0.1, 'world', 80), first = new Set(othersOf(w)), ever = new Set(first);
  const room = Math.round(80 * 0.1);
  for (let year = 0; year < 40; year++) {
    advanceDays(w, 365);
    expect(checkInvariants(w), `year ${year}`).toEqual([]);
    const now = othersOf(w);
    now.forEach((id) => ever.add(id));
    expect(now.length).toBeLessThanOrEqual(room);
    for (const id of now) expect(membersOf(w, id).length).toBeLessThanOrEqual(20);
  }
  expect(othersOf(w).length).toBeGreaterThan(0);
  // Many are led by somebody else than on the first day, and some of these were born to them.
  expect(othersOf(w).filter((id) => first.has(id) && isHouseKinId(w.houses[id]!.headId)).length).toBeGreaterThan(0);
  expect(Object.values(w.persons).some((p) => isHouseKinId(p.id) && companiesOf(w, p.id).length > 0)).toBe(true);
  sound(w);
}, 120_000);

it('with somebody who plays, too', () => {
  const w = withPlayer('large', { world: born(9, 0.05, 'world', 100) });
  void PLAYER;
  advanceDays(w, 3 * 366);
  expect(checkInvariants(w)).toEqual([]);
  expect(othersOf(w).every((id) => fameOf(w, w.houses[id]!.headId) >= 0)).toBe(true);
});

describe('a family that who is played has married into (R253)', () => {
  /** So many years, month by month and nothing else, of that family of the world; how many of it there are at the end, and how many weddings there have been. */
  const lived = (how: 'elsewhere' | 'into' | 'parted' | 'child', seed: number) => {
    const { w, me, ally, children: [[grown, small]] } = scene();
    w.seed = seed;
    w.pack.params.houses.members = 40;
    const other = bringKin(w, { firstName: 'Ivo', lastName: 'Riva', sex: 'm', birthDay: w.persons[me]!.birthDay, familyId: null }).id;
    if (how === 'child') {
      const { son } = addFamily(w);
      beginWedding(w, son, grown);
    } else {
      beginWedding(w, me, how === 'elsewhere' ? other : grown);
      if (how === 'parted') endWedding(w, me, 'parted');
    }
    const from = w.day;
    for (let month = 1; month <= 12 * 45; month++) {
      w.day = addMonths(from - (ymd(from).d - 1), month);
      stepHousesMonth(w);
    }
    const born = w.families[ally]!.memberIds.filter((id) => w.persons[id]?.deathDay === null);
    return { alive: born.length, wed: spouseOf(w, small) !== null || kinOf(w, small).partners.length > 0, w, grown, me };
  };

  it('goes on living: its people marry and have children as if it had been somebody else, for forty-five years; and after a separation, who had been married to them too', () => {
    const seeds = Array.from({ length: 12 }, (_, i) => 50 + i), of = (how: Parameters<typeof lived>[0]) => seeds.map((seed) => lived(how, seed));
    const sum = (all: { alive: number }[]) => all.reduce((n, { alive }) => n + alive, 0);
    const [elsewhere, into, parted, child] = [of('elsewhere'), of('into'), of('parted'), of('child')];
    expect(sum(elsewhere)).toBeGreaterThan(seeds.length * 4);
    // One of the two who could go on with it has their children with who is played: the other has theirs as before. Without, there were three of them for ever.
    for (const all of [into, child]) {
      expect(sum(all)).toBeGreaterThan(0.5 * sum(elsewhere));
      expect(all.filter(({ wed }) => wed).length).toBeGreaterThan(seeds.length / 2);
    }
    expect(sum(parted)).toBeGreaterThan(0.8 * sum(elsewhere));
    expect(parted.some(({ w, grown }) => kinOf(w, grown).partners.length > 1)).toBe(true);
    // Who is played, and who they are married to, are never married to others by the world.
    for (const { w, me, grown } of into) expect([spouseOf(w, me), spouseOf(w, grown)]).toEqual([grown, me]);
    // Nor is who a child of theirs has married: only the family of who is played says how that goes.
    for (const { w, grown } of child) expect(spouseOf(w, grown)).not.toBeNull();
    expect(child.every(({ w, grown }) => kinOf(w, grown).partners.length === 1 && kinOf(w, grown).children.length === 0)).toBe(true);
  }, 120_000);

  it('does not marry again a parent of who is played, nor sees to anybody of their line', () => {
    const { w, me, ally, heads: [head], children: [[grown]] } = scene(), { son } = addFamily(w);
    w.pack.params.dynasty.relatives.marryY = [[18, 1]];
    endWedding(w, head, 'parted');
    w.persons[me]!.kin!.parents = [head];
    w.persons[head]!.kin!.children.push(me);
    const kin = w.nextHouseKinId;
    aged(w, grown, 27);
    aged(w, head, 50);
    // A sister of who is played by now, and a son: relatives.ts says how they live.
    w.families[ally]!.memberIds.push(son);
    liveYear(w, ally);
    expect([head, grown, son].map((id) => spouseOf(w, id))).toEqual([null, null, null]);
    expect(w.nextHouseKinId).toBe(kin);
    // Once nobody is played any more, they live as all the others.
    w.player!.gameOver = true;
    liveYear(w, ally);
    expect(spouseOf(w, grown)).not.toBeNull();
  }, 60_000);
});
