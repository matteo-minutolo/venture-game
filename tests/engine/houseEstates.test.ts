/** What the great families of the world leave: the wills of their heads, what heirs who have divided do with it together, and how they part. Nothing here is of who is played, nor of who has a real name. */
import { describe, expect, it } from 'vitest';
import { blocOf, voiceOf } from '../../src/engine/blocs';
import { controllerOf, syncBoard } from '../../src/engine/board';
import { addMonths, ymd } from '../../src/engine/calendar';
import { companiesOf, holdersOf, issueShares, transferShares } from '../../src/engine/captable';
import { bearChild } from '../../src/engine/children';
import { setExtra } from '../../src/engine/columns';
import { worthForTax } from '../../src/engine/estateTax';
import { stepGroupsMonth } from '../../src/engine/groups';
import { stepGreatHousesMonth } from '../../src/engine/greatHouses';
import { stepHouseEstatesMonth, stepHouseEstatesOf } from '../../src/engine/houseEstates';
import { beginWedding, endWedding } from '../../src/engine/household';
import { carriesOn, endHouse, houseOf } from '../../src/engine/houses';
import { makeTie } from '../../src/engine/houseTies';
import { checkInvariants } from '../../src/engine/invariants';
import { kinOf, spouseOf } from '../../src/engine/kin';
import { isHouseKinId } from '../../src/engine/kinIds';
import { balance, totalCash, transfer } from '../../src/engine/ledger';
import { tidyLegacy } from '../../src/engine/legacy';
import { leaveScene, letGoOfDead, rememberThoseWhoDied } from '../../src/engine/memory';
import { pactOf, pactsOn } from '../../src/engine/pacts';
import { bringKin } from '../../src/engine/people';
import { deserialize, serialize } from '../../src/engine/save';
import { leaveAllPosts } from '../../src/engine/team';
import { advanceDays, buryDead } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Id, World } from '../../src/engine/types';
import { companyView, estateView, headerView, houseView, housesView, newsView, personView } from '../../src/engine/views';
import { addHouses, addLegacy, mkEarning, mkHolding, mkPerson, smallWorld, withPlayer } from './helpers';

const M = 1_000_000_00;
const sum = (all: readonly number[]) => all.reduce((total, one) => total + one, 0);
const aged = (w: World, id: Id, years: number) => void (w.persons[id]!.birthDay = w.day - Math.ceil(years * 365.2425) - 3);
const start = smallWorld(794, 0.05);
/** A world with two great families, `ally` the first: a head of fifty-five, who they are married to, a daughter of twenty-four and a son of nine; and the head decides for a listed company. */
function scene(seed?: number) {
  const w = withPlayer('large', { world: structuredClone(start) });
  w.day += 1;
  if (seed !== undefined) w.seed = seed;
  const all = addHouses(w), familyId = all.ally, headId = all.heads[0], [daughter, son] = all.children[0];
  return { w, ...all, familyId, headId, daughter, son, spouse: spouseOf(w, headId)! };
}
/** One more child of the head, of so many years. */
function child(w: World, headId: Id, age: number): Id {
  const { familyId, lastName } = w.persons[headId]!, spouse = spouseOf(w, headId)!;
  const { id } = bringKin(w, { of: 'house', firstName: `Ivo${age}`, lastName, sex: 'm', birthDay: w.day - Math.ceil(age * 365.2425) - 3, familyId, kin: { parents: [headId, spouse], partners: [], children: [] } });
  for (const parent of [headId, spouse]) setExtra(w.persons[parent]!, 'kin', { ...kinOf(w, parent), children: [...kinOf(w, parent).children, id] });
  return id;
}
const die = (w: World, id: Id): void => {
  w.persons[id]!.deathDay = w.day;
  rememberThoseWhoDied(w, [id]);
  buryDead(w, id);
  letGoOfDead(w, [id]);
};
const sound = (w: World) => {
  expect(checkInvariants(w)).toEqual([]);
  expect(serialize(deserialize(serialize(w)))).toBe(serialize(w));
};
const decides = (w: World, companyId: Id) => (w.companies[companyId]!.holding ? voiceOf(w, companyId) : controllerOf(blocOf(w, w.companies[companyId]!), w.companies[companyId]!.sharesOutstanding));
/** The first of the seeds from there on for which it is so. */
function seedWhere(is: (seed: number) => boolean, from = 1): number {
  for (let seed = from; seed < from + 400; seed++) if (is(seed)) return seed;
  throw new Error('never');
}
const willOf = (seed: number) => {
  const { w, familyId, headId } = scene(seed);
  stepHouseEstatesOf(w, familyId);
  return w.wills[headId];
};

describe('the wills of their heads', () => {
  it('about half of them write one, more of the patient and fewer of the impatient; and some leave the shares to one, others to all', () => {
    const written = Array.from({ length: 200 }, (_, seed) => willOf(seed + 1)).filter((will) => will !== undefined);
    expect(written.length).toBeGreaterThan(70);
    expect(written.length).toBeLessThan(130);
    const toOne = written.filter(({ rest }) => rest.length > 0).length;
    expect([toOne > 0.25 * written.length, toOne < 0.75 * written.length]).toEqual([true, true]);
    const part = (trait: string) => Array.from({ length: 200 }, (_, seed) => {
      const { w, familyId, headId } = scene(seed + 1);
      setExtra(w.persons[headId]!, 'traits', [trait]);
      stepHouseEstatesOf(w, familyId);
      return Number(w.wills[headId] !== undefined);
    });
    expect(sum(part('paziente'))).toBeGreaterThan(sum(part('impaziente')) + 60);
  }, 240_000);

  it('it names a child of age of the family, who then decides for it; and is changed as the family does', () => {
    const { w, familyId, headId, daughter, spouse } = scene(seedWhere((seed) => (willOf(seed)?.rest.length ?? 0) > 0));
    stepHouseEstatesOf(w, familyId);
    expect(w.wills[headId]).toEqual({ day: w.day, heirId: daughter, shares: {}, cash: expect.arrayContaining([[spouse, expect.any(Number)]]) as unknown, rest: [[daughter, 1000]] });
    sound(w);
    const { day } = w.wills[headId]!;
    w.day += 366;
    stepHouseEstatesOf(w, familyId);
    // As long as nothing changes it is the one there was.
    expect(w.wills[headId]!.day).toBe(day);
    const brother = child(w, headId, 30);
    stepHouseEstatesOf(w, familyId);
    expect(w.wills[headId]!.cash.map(([id]) => id)).toContain(w.wills[headId]!.heirId === daughter ? brother : daughter);
    const { heirId } = w.wills[headId]!, had = companiesOf(w, headId);
    die(w, headId);
    expect(w.houses[familyId]!.headId).toBe(heirId);
    expect(w.wills).toEqual({});
    for (const id of had) expect(w.companies[id]!.shares[heirId!]).toBeGreaterThan(0);
  });

  it('nobody writes one who is young, or has no child of age, or has a real name, or is married to who is played', () => {
    const seed = seedWhere((one) => willOf(one) !== undefined);
    const none = (change: (one: ReturnType<typeof scene>) => void) => {
      const one = scene(seed);
      change(one);
      stepHouseEstatesOf(one.w, one.familyId);
      expect(one.w.wills).toEqual({});
    };
    none(({ w, headId }) => aged(w, headId, 40));
    none(({ w, daughter }) => aged(w, daughter, 15));
    none(({ w, headId, familyId }) => (w.identities = { packId: 'x', title: 'x', companies: {}, personIds: [headId], familyIds: [familyId], drawnNames: {}, taken: { companies: [], people: [] } }));
    none(({ w, headId }) => {
      endWedding(w, headId, 'died');
      beginWedding(w, w.playerId!, headId);
    });
    // Whoever is only of a family the player has married into has their own affairs, and sees to them (R253), as long as somebody of age goes on with the name (R292).
    const inLaw = scene(seed);
    child(inLaw.w, inLaw.headId, 22);
    beginWedding(inLaw.w, inLaw.w.playerId!, inLaw.daughter);
    stepHouseEstatesOf(inLaw.w, inLaw.familyId);
    expect(Object.keys(inLaw.w.wills)).toEqual([String(inLaw.headId)]);
    const { w } = scene(seed);
    stepHouseEstatesOf(w, w.dynasty!.familyId);
    expect(w.wills).toEqual({});
  });

  it('one is no more once who wrote it has left the scene, with a family that is great no more', () => {
    const { w, familyId, headId } = scene(seedWhere((seed) => willOf(seed) !== undefined));
    stepHouseEstatesOf(w, familyId);
    endHouse(w, familyId, 'faded');
    for (const id of companiesOf(w, headId)) transferShares(w, id, headId, mkPerson(w).id, w.companies[id]!.shares[headId]!);
    leaveAllPosts(w, headId, 'resigned');
    expect(w.wills[headId]).toBeDefined();
    leaveScene(w, headId);
    expect(w.wills).toEqual({});
    expect(checkInvariants(w).filter((problem) => problem.includes('will'))).toEqual([]);
  });

  it('nobody can tell that there is one, nor what it says', () => {
    const { w, familyId, headId, daughter, companyIds } = scene(seedWhere((seed) => willOf(seed) !== undefined));
    const other = structuredClone(w);
    stepHouseEstatesOf(w, familyId);
    expect(w.wills[headId]).toBeDefined();
    const seen = (one: World) => {
      const me = one.playerId!, copy = deserialize(serialize(one));
      return [housesView(copy, me), houseView(copy, me, familyId), personView(copy, me, headId), personView(copy, me, daughter), companyView(copy, me, companyIds[0]), newsView(copy, me, 0, 100, false), headerView(copy, me), estateView(copy, me)].map((view) => JSON.stringify(view));
    };
    expect(seen(w)).toEqual(seen(other));
  });
});

describe('heirs who have divided', () => {
  /** The head dies without a will, and leaves a company in which no heir alone has more than half; three of the children are of age. */
  function divided(seed: number, change: (one: ReturnType<typeof scene>, all: Id[]) => void = () => {}) {
    const one = scene(seed), { w, headId, daughter } = one;
    const all = [daughter, child(w, headId, 22), child(w, headId, 20)];
    // Nearly all of it: a part goes to who is not of age, and has no say.
    const c = w.companies[one.companyIds[0]]!;
    for (const { holderId, shares } of holdersOf(w, c.id)) if (holderId !== headId) transferShares(w, c.id, holderId, headId, Math.floor(0.8 * shares));
    syncBoard(w, c);
    change(one, all);
    die(w, headId);
    return { ...one, all, companyId: one.companyIds[0] };
  }
  const agrees = (seed: number) => { const { w, companyId } = divided(seed); return pactsOn(w, companyId).length > 0; };

  it('agree to nothing in a company with a real name (R268)', () => {
    const seed = seedWhere(agrees);
    const { w, companyId } = divided(seed, (one) => (one.w.identities = { packId: 'x', title: 'x', companies: { [one.companyIds[0]]: {} as never }, personIds: [], familyIds: [], drawnNames: {}, taken: { companies: [], people: [] } }));
    expect(pactsOn(w, companyId)).toEqual([]);
  }, 60_000);

  it('may agree to vote as one, led by who decides for the family now: together they go on deciding for what none of them has alone', () => {
    const n = 60, yes = Array.from({ length: n }, (_, i) => Number(agrees(i + 1)));
    const { pacts } = start.pack.params.houses.ways;
    expect(Math.abs(sum(yes) / n - pacts)).toBeLessThan(0.2);
    const seed = seedWhere(agrees), { w, familyId, companyId, all, son } = divided(seed), [pact] = pactsOn(w, companyId);
    expect(pact!.leadId).toBe(w.houses[familyId]!.headId);
    expect(decides(w, companyId)).toBe(pact!.leadId);
    // Nobody who is not of age agrees to anything.
    expect(all.every((id) => pact!.memberIds.includes(id))).toBe(true);
    expect(pact!.memberIds).not.toContain(son);
    sound(w);
    const apart = divided(seedWhere((one) => !agrees(one)));
    expect(decides(apart.w, companyId)).toBeNull();
    // It goes on by itself, and nothing of it is told to who is played.
    advanceDays(w, 40);
    expect(pactOf(w, w.companies[companyId]!, all[0]!)?.id).toBe(pact!.id);
    expect(w.news.filter(({ kind }) => kind.startsWith('pact'))).toEqual([]);
  }, 120_000);

  it('do not, where one has it all, or somebody holds it against another, or has a real name', () => {
    const seed = seedWhere(agrees);
    const toOne = divided(seed, ({ w, headId }, [first]) => void (w.wills[headId] = { day: w.day, heirId: first!, shares: {}, cash: [], rest: [[first!, 1000]] }));
    expect([pactsOn(toOne.w, toOne.companyId), decides(toOne.w, toOne.companyId)]).toEqual([[], toOne.all[0]]);
    const real = divided(seed, ({ w }, all) => (w.identities = { packId: 'x', title: 'x', companies: {}, personIds: all.slice(1), familyIds: [], drawnNames: {}, taken: { companies: [], people: [] } }));
    for (const pact of pactsOn(real.w, real.companyId)) for (const id of real.all.slice(1)) expect(pact.memberIds).not.toContain(id);
  });

  it('it is told of the first families that what they had is divided, and among how many', () => {
    const { w, familyId } = divided(3);
    expect(w.news.filter(({ kind }) => kind === 'houseDivided').map(({ data }) => [data.houseId, data.n])).toEqual([[familyId, 5]]);
  });

  it('a feud between the families of two of them ends it, and so does a quarrel, now and then', () => {
    const seed = seedWhere(agrees), { w, familyId, foe, companyId, all } = divided(seed);
    // One of them is of another great family by now.
    w.persons[all[1]!]!.familyId = foe;
    w.families[familyId]!.memberIds = w.families[familyId]!.memberIds.filter((id) => id !== all[1]);
    w.families[foe]!.memberIds.push(all[1]!);
    makeTie(w, familyId, foe, 'feud', 'separation', [all[0]!, all[1]!]);
    stepHouseEstatesOf(w, familyId);
    expect(pactsOn(w, companyId)).toEqual([]);
    const later = divided(seed), { prestige } = later.w.houses[familyId]!;
    let years = 0;
    while (pactsOn(later.w, companyId).length > 0 && years++ < 200) {
      later.w.day = addMonths(later.w.day, 12);
      stepHouseEstatesOf(later.w, familyId);
    }
    expect([years > 0, years < 200]).toEqual([true, true]);
    expect(later.w.houses[familyId]!.prestige).toBeLessThan(prestige);
  });
});

describe('a branch each', () => {
  /** A holding of the head over two companies worth as much, all of it left to two children of age, by halves. */
  function group(seed: number) {
    const one = scene(seed), { w, headId, daughter, son, spouse } = one;
    const brother = child(w, headId, 26), others = mkPerson(w).id;
    const works = [2 * M, 2 * M].map((revenue) => { const c = mkEarning(w, revenue, { ceoId: mkPerson(w).id }); issueShares(w, c.id, headId, 800); issueShares(w, c.id, others, 200); return c.id; });
    const h = mkHolding(w, { ceoId: headId, holders: [[headId, 1_000]], owns: works.map((id) => [id, 0.8]), cash: 20 * M });
    w.wills[headId] = { day: w.day, heirId: daughter, shares: { [h.id]: [[daughter, 500], [brother, 500]] }, cash: [], rest: [] };
    die(w, headId);
    return { ...one, brother, h, works, son, spouse };
  }
  /** A year in which they fall out, and what they had together can be parted. */
  const parted = () => {
    for (let seed = 1; seed < 300; seed++) {
      const one = group(seed), before = totalCash(one.w);
      stepHouseEstatesOf(one.w, one.familyId);
      if ((one.h.shares[one.brother] ?? 0) === 0 || (one.h.shares[one.daughter] ?? 0) === 0) return { ...one, before };
    }
    throw new Error('they never part');
  };

  it('who falls out over a holding parts with a company of it, at the measure of everybody, and each decides for their own', () => {
    const { w, daughter, brother, h, works, before } = parted();
    expect(totalCash(w)).toBe(before);
    const who = works.map((id) => decides(w, id));
    expect(new Set(who)).toEqual(new Set([daughter, brother]));
    expect(holdersOf(w, h.id)).toHaveLength(1);
    // What one took out is worth what they gave back.
    const [theirs, left] = [works[who.indexOf((h.shares[daughter] ?? 0) > 0 ? brother : daughter)]!, works[who.indexOf((h.shares[daughter] ?? 0) > 0 ? daughter : brother)]!];
    expect(worthForTax(w, theirs, 1_000) / worthForTax(w, left, 1_000)).toBeGreaterThan(0.5);
    sound(w);
  }, 120_000);

  it('so do a widow who is of the family no more and his brothers; but not partners who are nothing to one another, who have ways of their own', () => {
    /** Halves of a holding: a son of the head has one, and the other is of who he has nothing to do with, or of who was married to his dead brother. */
    const halves = (isKin: boolean) => {
      for (let seed = 1; seed < 200; seed++) {
        const one = scene(seed), { w, headId, familyId } = one, brother = child(w, headId, 40), dead = child(w, headId, 42);
        const widow = bringKin(w, { of: 'house', firstName: 'Ida', lastName: 'Sarti', sex: 'f', birthDay: w.day - 41 * 366, familyId: null }).id;
        beginWedding(w, dead, widow);
        die(w, dead);
        expect(houseOf(w, widow)).toBeNull();
        const works = [2 * M, 2 * M].map((revenue) => { const c = mkEarning(w, revenue, { ceoId: mkPerson(w).id }); issueShares(w, c.id, mkPerson(w).id, 1_000); return c.id; });
        const h = mkHolding(w, { ceoId: brother, holders: [[brother, 510], [isKin ? widow : mkPerson(w).id, 490]], owns: works.map((id) => [id, 0.8]), cash: 40 * M });
        w.day += 1;
        stepHouseEstatesOf(w, familyId);
        if (holdersOf(w, h.id).length === 1) return true;
      }
      return false;
    };
    expect([halves(true), halves(false)]).toEqual([true, false]);
  }, 200_000);

  it('until then one holding stays one, whoever has it, and who has more than half of it leads it', () => {
    const one = scene(5), { w, headId, daughter } = one, brother = child(w, headId, 26);
    const works = mkEarning(w, 2 * M, { ceoId: mkPerson(w).id });
    issueShares(w, works.id, headId, 1_000);
    const h = mkHolding(w, { ceoId: headId, holders: [[headId, 1_000]], owns: [[works.id, 0.9]], cash: 1 * M });
    w.wills[headId] = { day: w.day, heirId: daughter, shares: { [h.id]: [[daughter, 600], [brother, 400]] }, cash: [], rest: [] };
    die(w, headId);
    expect([h.shares[daughter], h.shares[brother], h.ceoId, voiceOf(w, h.id)]).toEqual([600, 400, daughter, daughter]);
  });
});

describe('what is given to the next generation', () => {
  /** The holding of a head, over two companies, given its turn until a branch goes to somebody else or years have gone. */
  function gives(change: (one: ReturnType<typeof scene>) => void) {
    const one = scene(9), { w, headId } = one;
    w.pack.params.holding.reach = 'world';
    Object.assign(w.pack.params.holding.groups, { gift: 1, quarrel: 0, end: 0, fold: 0, split: 0, list: 0, branch: 0, found: 0, pact: 0 });
    change(one);
    const works = [1 * M, 1 * M].map((revenue) => { const c = mkEarning(w, revenue, { ceoId: mkPerson(w).id }); issueShares(w, c.id, headId, 1_000); return c.id; });
    const h = mkHolding(w, { ceoId: headId, holders: [[headId, 1_000]], owns: works.map((id) => [id, 1]), cash: 5 * M });
    transfer(w, WORLD, headId, 80 * M, 'seed');
    const [people, rng, cash] = [Object.keys(w.persons).length, { ...w.rng }, balance(w, headId)];
    stepGroupsMonth(w, (id) => id === h.id);
    return { ...one, works, h, isSame: Object.keys(w.persons).length === people && JSON.stringify(w.rng) === JSON.stringify(rng), paid: cash - balance(w, headId) };
  }

  it('of a great family goes to a child there is, and is taxed as what they will leave: it is a gift like any other', () => {
    const { w, headId, daughter, works, paid } = gives(() => {});
    const given = works.find((id) => (w.companies[id]!.shares[daughter] ?? 0) > 0)!;
    expect(w.companies[given]!.shares[daughter]).toBe(1_000);
    expect(w.gifts).toMatchObject([{ from: headId, to: daughter, day: w.day, companyId: given, shares: 1_000, value: worthForTax(w, given, 1_000) }]);
    expect(w.gifts[0]!.tax).toBeGreaterThan(0);
    expect(paid).toBe(w.gifts[0]!.tax);
    sound(w);
  });

  it('with no child of age nothing is given, and nobody is made up', () => {
    const { w, daughter, works, h, isSame } = gives((one) => aged(one.w, one.daughter, 14));
    expect(works.map((id) => w.companies[id]!.shares[h.id])).toEqual([1_000, 1_000]);
    expect([companiesOf(w, daughter), w.gifts, isSame]).toEqual([[], [], true]);
  });
});

describe('the rest of the engine', () => {
  it('each family has its month, and in a year each has had one; none of it in a world with the family of the player alone', () => {
    const { w, familyId, headId } = scene(seedWhere((seed) => willOf(seed) !== undefined));
    const turns: number[] = [];
    for (let i = 0; i < 12; i++) {
      w.wills = {};
      w.day = addMonths(w.day - ymd(w.day).d + 1, 1);
      stepHouseEstatesMonth(w);
      if (w.wills[headId] !== undefined) turns.push(ymd(w.day).m);
    }
    expect(turns).toEqual([(familyId % 12) + 1]);
    w.wills = {};
    w.pack.params.houses.reach = 'player';
    for (let i = 0; i < 12; i++) {
      w.day = addMonths(w.day, 1);
      stepGreatHousesMonth(w);
    }
    expect(w.wills).toEqual({});
  });

  it('pacts are found by company, whoever writes them and however they end', () => {
    const { w } = scene(), one = addLegacy(w), c = w.companies[one.companyId]!;
    expect(pactsOn(w, c.id).map(({ id }) => id)).toEqual([one.pact]);
    expect(pactOf(w, c, one.son)?.id).toBe(one.pact);
    transferShares(w, c.id, one.son, mkPerson(w).id, c.shares[one.son]!);
    syncBoard(w, c);
    tidyLegacy(w);
    expect([pactsOn(w, c.id), pactOf(w, c, w.playerId!)]).toEqual([[], null]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('once the game of who is played is over what is theirs is no more; what is of the others goes on', () => {
    const { w, familyId, headId, daughter, companyIds } = scene(seedWhere((seed) => willOf(seed) !== undefined));
    const { son, pact } = addLegacy(w), brother = child(w, headId, 26);
    stepHouseEstatesOf(w, familyId);
    for (const id of [daughter, brother]) transferShares(w, companyIds[0], headId, id, 10);
    const theirs = w.nextWorkId++;
    w.pacts = { ...w.pacts, [theirs]: { id: theirs, companyId: companyIds[0], leadId: daughter, memberIds: [daughter, brother].sort((a, b) => a - b), since: w.day, until: w.day + 900 } };
    w.taxDue.push({ personId: daughter, fromId: headId, left: 5_00, parts: 1, nextDay: w.day + 30 });
    w.gifts.push({ from: headId, to: daughter, day: w.day, companyId: null, shares: 0, value: 5_00, tax: 0 });
    w.player!.gameOver = true;
    tidyLegacy(w);
    expect(Object.keys(w.wills).map(Number)).toEqual([headId]);
    expect([Object.keys(w.pacts).map(Number), pact in w.pacts]).toEqual([[theirs], false]);
    expect([w.taxDue.map(({ personId }) => personId), w.gifts.map(({ from }) => from)]).toEqual([[daughter], [headId]]);
    expect(son in w.persons).toBe(true);
    expect(isHouseKinId(daughter)).toBe(true);
  });
});

describe('who goes on with the name', () => {
  /** The daughter is married to who is played; the head has as much money as shares, and dies. */
  function dowry(change: (one: ReturnType<typeof scene>) => void = () => {}) {
    const one = scene(), { w, headId, daughter } = one;
    beginWedding(w, w.playerId!, daughter);
    transfer(w, WORLD, headId, 90 * M, 'seed');
    change(one);
    const cash = balance(w, headId), before = new Map([one.spouse, daughter, one.son].map((id) => [id, balance(w, id)])), had = companiesOf(w, headId);
    const held = had.map((id) => [id, w.companies[id]!.shares[headId]!] as const);
    die(w, headId);
    return { ...one, cash, held, got: (id: Id) => balance(w, id) - before.get(id)!, parts: (id: Id) => held.map(([companyId, all]) => (w.companies[companyId]!.shares[id] ?? 0) / all) };
  }

  it('has the companies of a great family: who has married into another has their part of the money, and nobody holds it against anybody', () => {
    const { w, daughter, son, spouse, cash, got, parts, familyId, held } = dowry(), before = w.houseTies.length;
    expect(held.length).toBeGreaterThan(0);
    expect(parts(daughter).every((part) => part === 0)).toBe(true);
    for (const id of [son, spouse]) for (const part of parts(id)) expect(part).toBeCloseTo(0.5, 2);
    // A third of the money, the tax on it taken.
    expect(got(daughter)).toBeGreaterThan((cash / 3) * 0.94);
    expect(got(daughter)).toBeLessThanOrEqual(Math.ceil(cash / 3));
    expect((w.bonds[daughter] ?? []).flatMap(({ notes }) => notes.map(([kind]) => kind))).not.toContain('slighted');
    expect(w.houseTies.length).toBe(before);
    // Whoever decides next is who goes on with it, and with nobody of age but her it is she.
    expect(w.houses[familyId]!.headId).toBe(daughter);
    const grown = dowry((one) => void child(one.w, one.headId, 22));
    expect(grown.w.houses[grown.familyId]!.headId).not.toBe(grown.daughter);
    sound(w);
  });

  it('nor does a will of theirs name who has gone, though the eldest and the best', () => {
    for (let seed = 1; seed < 40; seed++) {
      const { w, familyId, headId, daughter } = scene(seed), other = child(w, headId, 22);
      beginWedding(w, w.playerId!, daughter);
      stepHouseEstatesOf(w, familyId);
      const will = w.wills[headId];
      if (will === undefined) continue;
      expect(will.heirId).toBe(other);
      expect(will.rest.map(([id]) => id)).not.toContain(daughter);
    }
  });

  it('those who come from who has gone have what they would have had: money, and no company', () => {
    const { w, son, spouse, parts, daughter } = dowry((one) => {
      const grandchild = bearChild(one.w, [one.w.playerId!, one.daughter], one.w.day - 9 * 366);
      expect(one.w.persons[grandchild]!.familyId).toBe(one.w.dynasty!.familyId);
      die(one.w, one.daughter);
    });
    const [grandchild] = kinOf(w, w.playerId!).children.slice(-1) as [Id];
    expect(balance(w, grandchild)).toBeGreaterThan(20 * M);
    expect(companiesOf(w, grandchild)).toEqual([]);
    for (const id of [son, spouse]) for (const part of parts(id)) expect(part).toBeCloseTo(0.5, 2);
    expect(w.persons[daughter]?.deathDay ?? 0).not.toBeNull();
  });

  it('with nobody else left it all goes to them; it is the same in a family that is great no more; and in a game begun before the great ones nothing is different', () => {
    const alone = dowry(({ w, son, spouse, headId }) => { die(w, son); die(w, spouse); expect(spouseOf(w, headId)).toBeNull(); });
    expect(alone.parts(alone.daughter).every((part) => part === 1)).toBe(true);
    const fallen = dowry(({ w, familyId }) => endHouse(w, familyId, 'faded'));
    expect(fallen.parts(fallen.daughter).every((part) => part === 0)).toBe(true);
    for (const id of [fallen.son, fallen.spouse]) for (const part of fallen.parts(id)) expect(part).toBeCloseTo(0.5, 2);
    const old = dowry(({ w }) => void (w.pack.params.houses.reach = 'player'));
    for (const id of [old.daughter, old.son, old.spouse]) for (const part of old.parts(id)) expect(part).toBeCloseTo(1 / 3, 1);
  });

  it('who has married into a family leaves what they have in it: also once it is great no more, a widow does not leave her companies to nobody but her husband', () => {
    for (const isGreat of [true, false]) {
      const { w, familyId, headId, spouse, daughter, son } = scene();
      expect(w.persons[spouse]!.familyId).not.toBe(familyId);
      const [companyId] = companiesOf(w, headId) as [Id], n = w.companies[companyId]!.shares[headId]!;
      transferShares(w, companyId, headId, spouse, n);
      if (!isGreat) endHouse(w, familyId, 'faded');
      die(w, spouse);
      for (const id of [headId, daughter, son]) expect(w.companies[companyId]!.shares[id]! / n).toBeCloseTo(1 / 3, 1);
    }
  });

  it('of a couple of two great families it is told by the name of their children', () => {
    const { w, familyId, foe, headId, daughter, children: [, [theirs]] } = scene();
    if (spouseOf(w, theirs) !== null) endWedding(w, theirs, 'parted');
    beginWedding(w, daughter, theirs);
    expect([carriesOn(w, familyId, daughter), carriesOn(w, foe, theirs)]).toEqual([true, true]);
    bearChild(w, [theirs, daughter], w.day - 400, 'house');
    expect([carriesOn(w, familyId, daughter), carriesOn(w, foe, theirs), carriesOn(w, familyId, headId)]).toEqual([false, true, true]);
  });
});
