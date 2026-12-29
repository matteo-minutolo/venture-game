/** What the rules of the great families, the views and the screens have agreed on, whoever builds each of them. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { leansTowards, tiltOf, unmoved } from '../../src/engine/bonds';
import { addMonths } from '../../src/engine/calendar';
import { companiesOf, issueShares, transferShares } from '../../src/engine/captable';
import { bearChild } from '../../src/engine/children';
import { setExtra } from '../../src/engine/columns';
import * as estateTax from '../../src/engine/estateTax';
import * as great from '../../src/engine/greatHouses';
import { among, liveYear } from '../../src/engine/houseLives';
import { beginWedding, endWedding } from '../../src/engine/household';
import * as houses from '../../src/engine/houses';
import * as ties from '../../src/engine/houseTies';
import { checkInvariants } from '../../src/engine/invariants';
import { kinOf } from '../../src/engine/kin';
import { GREAT_FROM, GREAT_TO, isFamilyKinId, isHouseKinId, isKinId } from '../../src/engine/kinIds';
import { possibleFounders } from '../../src/engine/lifecycle';
import { reasonsToRemember, tidyMemory } from '../../src/engine/memory';
import { transfer } from '../../src/engine/ledger';
import { bringKin, settleDeath, stepPeopleYear } from '../../src/engine/people';
import { applyCommand } from '../../src/engine/player';
import * as prestige from '../../src/engine/prestige';
import { stepRelativesMonth } from '../../src/engine/relatives';
import { deserialize, serialize } from '../../src/engine/save';
import { passOn } from '../../src/engine/succession';
import { mainReason } from '../../src/engine/sways';
import { rejoinTalent } from '../../src/engine/team';
import { advanceDays, buryDead } from '../../src/engine/tick';
import { HOUSE_BLOCKS, HOUSE_NEWS, WORLD } from '../../src/engine/types';
import type { Id, World } from '../../src/engine/types';
import { housesView, houseView, newsView } from '../../src/engine/views';
import { houseNewsText } from '../../src/i18n/houseNews';
import { houseBlocks } from '../../src/i18n/houses';
import { HOUSE_TOLD } from '../ui/samples/houses';
import { addFamily, addHouses, addPassing, mkCompany, mkEarning, mkPerson, smallWorld, withPlayer } from './helpers';

vi.mock('../../src/engine/estateTax', { spy: true });
vi.mock('../../src/engine/houses', { spy: true });
vi.mock('../../src/engine/houseTies', { spy: true });
vi.mock('../../src/engine/prestige', { spy: true });
beforeEach(() => void vi.resetAllMocks());

const world = (seed = 794) => withPlayer('large', { world: smallWorld(seed, 0.05) });
const scene = () => {
  const w = world();
  return { w, me: w.playerId!, mine: w.dynasty!.familyId, ...addHouses(w) };
};

describe('who is of a great family', () => {
  it('who is played, of that of the dynasty; who is born to one, and who has married into it; nobody else', () => {
    const { w, me, mine, ally, heads: [head], children: [[grown, small]] } = scene();
    const spouse = w.persons[head]!.wed!.to, stranger = w.talent[0]!;
    expect([me, head, spouse, grown, small, stranger].map((id) => houses.houseOf(w, id))).toEqual([mine, ally, ally, ally, ally, null]);
    expect(houses.membersOf(w, ally)).toEqual([head, spouse, grown, small].sort((a, b) => a - b));
    endWedding(w, head, 'parted');
    expect([houses.houseOf(w, spouse), houses.membersOf(w, ally).includes(spouse)]).toEqual([null, false]);
  });

  it('of two joined by a wedding each stays of theirs', () => {
    const { w, ally, foe, children: [[one], [other]] } = scene();
    beginWedding(w, one, other);
    expect([houses.houseOf(w, one), houses.houseOf(w, other)]).toEqual([ally, foe]);
    expect(houses.membersOf(w, ally)).not.toContain(other);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('comes into the world with an id of a range of its own, and moves neither the ids nor the draws of the world, nor those of the family of the player', () => {
    const w = world(), before = structuredClone(w);
    const { children } = addHouses(w);
    for (const id of children.flat()) expect([isHouseKinId(id), isFamilyKinId(id), isKinId(id)]).toEqual([true, true, false]);
    expect([w.nextId, w.dynasty!.nextKinId, w.rng]).toEqual([before.nextId, before.dynasty!.nextKinId, before.rng]);
    expect(w.nextHouseKinId).toBeGreaterThan(GREAT_FROM + 4);
    // Beyond 2^30 a browser keeps them otherwise, and with them every company they lead.
    expect(GREAT_TO).toBeLessThan(2 ** 30);
    // On 1 January too: how many of them there are changes nothing for the others.
    const [many, few] = [structuredClone(w), structuredClone(w)];
    for (let i = 0; i < 30; i++) bringKin(many, { of: 'house', firstName: 'Zeno', lastName: 'Valli', sex: 'm', birthDay: w.day - 80 * 366, familyId: null });
    const died = (one: World) => stepPeopleYear(one).filter((id) => !isHouseKinId(id));
    expect(died(many)).toEqual(died(few));
    expect(many.rng).toEqual(few.rng);
  });

  it('is offered no post on the market, is a founder only once of age, and does not die as a child', () => {
    const { w, children: [[grown, small]] } = scene();
    // The pool is empty, and has room for anybody else.
    const other = w.talent[0]!;
    w.talent = [];
    delete w.roles[grown];
    for (const id of [grown, other]) rejoinTalent(w, id);
    expect(w.talent).toEqual([other]);
    const founders = possibleFounders(w);
    expect([founders.includes(grown), founders.includes(small)]).toEqual([true, false]);
    for (let year = 0; year < 30; year++) {
      w.day += 1;
      expect(stepPeopleYear(w)).not.toContain(small);
    }
  });

  it('is kept while the family is a great one, and lets go of the scene afterwards; the dead are remembered for it', () => {
    const { w, ally, children: [[grown, small]] } = scene();
    expect(reasonsToRemember(w, grown)).toContain('house');
    tidyMemory(w);
    expect(w.persons[grown]).toBeDefined();
    houses.endHouse(w, ally, 'faded');
    expect([w.houses[ally], reasonsToRemember(w, grown).includes('house')]).toEqual([undefined, false]);
    // Not while a parent is there, who would lose them.
    tidyMemory(w);
    expect([w.persons[grown] === undefined, w.persons[small] === undefined]).toEqual([false, false]);
    for (const id of [grown, small]) {
      for (const parent of kinOf(w, id).parents) setExtra(w.persons[parent]!, 'kin', { ...kinOf(w, parent), children: [] });
      setExtra(w.persons[id]!, 'kin', { ...kinOf(w, id), parents: [] });
    }
    tidyMemory(w);
    expect([w.persons[grown], w.persons[small]]).toEqual([undefined, undefined]);
    expect(checkInvariants(w)).toEqual([]);
  });
});

describe('who decides for one', () => {
  it('after a death: whom the will says, or the eldest child of age, before anybody else; with nobody left it is no more, nor what joined it to others', () => {
    const { w, ally, mine, heads: [head], children: [[grown, small]] } = scene();
    const named = structuredClone(w);
    named.wills[head] = { day: w.day, heirId: small, shares: {}, cash: [], rest: [] };
    for (const [one, next] of [[w, grown], [named, small]] as const) {
      one.persons[head]!.deathDay = one.day;
      buryDead(one, head);
      expect(one.houses[ally]!.headId).toBe(next);
      expect(one.wills[head]).toBeUndefined();
    }
    for (const id of [grown, small]) {
      w.persons[id]!.deathDay = w.day;
      buryDead(w, id);
    }
    expect([w.houses[ally], ties.tieBetween(w, mine, ally)]).toEqual([undefined, null]);
  });

  it('who is played for that of the dynasty, and then their heir, whatever their surname', () => {
    const w = world();
    const { spouse } = addFamily(w), mine = w.dynasty!.familyId;
    expect(w.houses[mine]).toMatchObject({ headId: w.playerId });
    passOn(w, spouse, 'retired');
    expect(w.persons[spouse]!.familyId).not.toBe(mine);
    expect([w.houses[mine]!.headId, houses.houseOf(w, spouse), houses.playedHouse(w)]).toEqual([spouse, mine, mine]);
  });

  it('who is played with the surname of another great family works for that of the dynasty alone; the one they were born to keeps its head, its name and its ties (R268)', () => {
    for (const withChild of [false, true]) {
      const { w, me, mine, ally, foe, heads: [head], children: [[pia, small]] } = scene(), mother = w.persons[head]!.wed!.to;
      const before = houses.membersOf(w, ally), others = before.filter((id) => id !== pia), had = structuredClone(w.houses[ally]!), theirTies = structuredClone(ties.tiesWith(w, ally));
      beginWedding(w, me, pia);
      if (withChild) bearChild(w, [me, pia], w.day - 400);
      expect([houses.houseOf(w, pia), houses.membersOf(w, ally)]).toEqual([ally, before]);
      passOn(w, pia, 'chosen');
      const own = [1, 2, 3].map(() => {
        const c = mkEarning(w, 1e10, { stage: 'mature', ceoId: pia, ceoSinceDay: w.day - 800 });
        issueShares(w, c.id, pia, 1_000);
        return c.id;
      });
      expect([houses.houseOf(w, pia), houses.membersOf(w, mine).includes(pia), houses.membersOf(w, ally)]).toEqual([mine, true, others]);
      // Who brought her into the world is still of theirs.
      expect([head, mother, small].map((id) => houses.houseOf(w, id))).toEqual([ally, ally, ally]);
      expect([prestige.creditOf(w, houses.membersOf(w, mine)), houses.countsInGrown(w, houses.membersOf(w, mine))]).toEqual([3, true]);
      const pages = [mine, ally].map((id) => houseView(w, pia, id)!);
      expect(pages.map(({ led }) => own.filter((id) => led.some((one) => one.id === id)).length)).toEqual([3, 0]);
      expect(pages.map(({ people }) => people.some(({ person }) => person.id === pia))).toEqual([true, false]);
      expect([w.houses[ally], ties.tiesWith(w, ally)]).toEqual([had, theirTies]);
      // Whom she marries then comes into the family she is played for; and it is no wedding of the other.
      const again = mkPerson(w).id;
      if (w.persons[pia]!.wed !== undefined) endWedding(w, pia, 'died');
      beginWedding(w, pia, again);
      expect([houses.houseOf(w, again), houses.membersOf(w, mine).includes(again), houses.membersOf(w, ally)]).toEqual([mine, true, others]);
      expect(ties.tieBetween(w, mine, foe)!.kind).toBe('feud');
      expect(checkInvariants(w)).toEqual([]);
    }
  });

  it('the widow of one of theirs stays with them also when the only one who comes from her is played for another', () => {
    const { w, me, ally, heads: [head], children: [[pia, small]] } = scene(), mother = w.persons[head]!.wed!.to;
    // The boy is of another marriage, and decides for the family since his father is dead.
    w.persons[mother]!.kin!.children = [pia];
    w.persons[small]!.kin!.parents = [head];
    w.houses[ally]!.headId = small;
    endWedding(w, head, 'died');
    w.persons[head]!.deathDay = w.day;
    beginWedding(w, me, pia);
    passOn(w, pia, 'chosen');
    expect([houses.houseOf(w, mother), houses.membersOf(w, ally).includes(mother), houses.membersOf(w, ally).includes(pia)]).toEqual([ally, true, false]);
  });

  it('who is played is not counted among the young of the family they were born to, which hurries as one with none', () => {
    const { w, me, ally, heads: [head], children: [[pia, other]] } = scene(), { few } = w.pack.params.dynasty.relatives;
    Object.assign(few, { below: 1, times: 1e6 });
    // Past the age at which one counts as young, free to marry, and no kin of hers that anybody knows of: the life of her brother would be seen to with hers.
    for (const parent of [head, w.persons[head]!.wed!.to]) w.persons[parent]!.kin!.children = [pia];
    w.persons[other]!.kin!.parents = [];
    w.persons[other]!.birthDay = addMonths(w.day, -12 * 45);
    beginWedding(w, me, pia);
    const before = structuredClone(w);
    liveYear(before, ally);
    expect(before.persons[other]!.wed).toBeUndefined();
    passOn(w, pia, 'chosen');
    liveYear(w, ally);
    expect(w.persons[other]!.wed).toBeDefined();
  });

  it('nobody plays two: whoever comes to be played decides no more for another they did', () => {
    const { w, mine, foe, heads: [, head], children: [, [grown]] } = scene();
    passOn(w, head, 'chosen');
    expect([w.houses[mine]!.headId, w.houses[foe]!.headId, houses.houseOf(w, head)]).toEqual([head, grown, mine]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('waits, on the day who is played has died, for who goes on', () => {
    const w = world();
    addPassing(w);
    expect(w.houses[w.dynasty!.familyId]!.headId).toBe(w.passing!.deadId);
    expect(checkInvariants(w)).toEqual([]);
  });
});

describe('who comes from who is played (R270)', () => {
  /** She was born to a great family, and is played for that of the dynasty; with who she has married after, of no family anybody knows. */
  const widow = () => {
    const s = scene(), { w, me, children: [[pia]] } = s;
    beginWedding(w, me, pia);
    passOn(w, pia, 'chosen');
    if (w.persons[pia]!.wed !== undefined) endWedding(w, pia, 'died');
    w.day += 400;
    const again = mkPerson(w).id;
    beginWedding(w, pia, again);
    return { ...s, pia, again };
  };
  const grownUp = (w: World, id: Id) => { w.persons[id]!.birthDay = addMonths(w.day, -12 * 30); return id; };
  const whose = (w: World, ids: readonly Id[]) => ids.map((id) => {
    const house = houses.houseOf(w, id);
    // Who counts for it and what they are said to be of are one thing.
    for (const key of Object.keys(w.houses).map(Number)) expect(houses.membersOf(w, key).includes(id), `${id} ${key}`).toBe(key === house);
    return house;
  });

  it('is of the family that is played from the day they are born, whatever their surname, and stays so when another is played', () => {
    const { w, mine, ally, pia, again } = widow();
    w.houses[ally]!.prestige = 1;
    w.houses[mine]!.prestige = 0;
    const [one, other] = [bearChild(w, [pia, again], w.day), bearChild(w, [pia, again], w.day)];
    expect(w.persons[one]!.familyId).toBe(ally);
    expect(whose(w, [pia, again, one, other])).toEqual([mine, mine, mine, mine]);
    // Nor is the name of the others to their credit.
    expect(w.persons[one]!.repIndustry).toBe(prestige.startingFame(w, one, mine));
    expect(checkInvariants(w)).toEqual([]);
    // Whoever retires is of the family they were born to again, with who they are married to; their children go on being of the other.
    const retired = structuredClone(w);
    passOn(retired, one, 'retired');
    expect(whose(retired, [pia, again, one, other])).toEqual([ally, ally, mine, mine]);
    expect(checkInvariants(retired)).toEqual([]);
    // Whoever dies leaves a widower who is of that of their children.
    w.persons[pia]!.deathDay = w.day;
    buryDead(w, pia);
    passOn(w, one, 'chosen');
    expect(whose(w, [again, one, other])).toEqual([mine, mine, mine]);
  });

  it('also when they are adopted, however old they were', () => {
    const { w, mine, pia, again } = widow();
    const id = bearChild(w, [pia, again], w.day - 3_000);
    setExtra(w.persons[id]!, 'adopted', true);
    expect(whose(w, [id])).toEqual([mine]);
  });

  it('but for who was born to another great family before their parent was played: that one keeps them, and its head', () => {
    const { w, mine, foe, heads: [, head], children: [, [grown, small]] } = scene();
    passOn(w, head, 'chosen');
    expect(whose(w, [head, grown, small])).toEqual([mine, foe, foe]);
    expect(w.houses[foe]!.headId).toBe(grown);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('nobody of them ever decides for the family whose surname they have, nor is named in its wills', () => {
    const { w, ally, foe, heads: [head], children: [[, small]], pia, again } = widow();
    const child = grownUp(w, bearChild(w, [pia, again], w.day));
    setExtra(w.persons[child]!, 'adopted', true);
    expect(houses.headAfter(w, ally, head)).toBe(small);
    w.persons[small]!.deathDay = w.day;
    buryDead(w, small);
    expect([houses.headAfter(w, ally, head), houses.headAfter(w, foe, head)]).toEqual([null, expect.any(Number)]);
  });

  it('a grandchild who comes through them is too, whatever their surname, until they marry into another great family; not who is born to that of the other parent', () => {
    const { w, me, mine, ally, foe, children: [, [theirs]] } = scene();
    const [daughter, son] = [0, 1].map(() => grownUp(w, bearChild(w, [me], w.day))) as [Id, Id], husband = mkPerson(w).id;
    beginWedding(w, daughter, husband);
    const through = grownUp(w, bearChild(w, [husband, daughter], w.day));
    // As one born to them of the surname of the father, whom the rule for all gives to nobody.
    for (const id of [through]) {
      const { familyId, lastName } = w.persons[husband]!;
      w.families[mine]!.memberIds = w.families[mine]!.memberIds.filter((one) => one !== id);
      w.families[familyId]!.memberIds.push(id);
      Object.assign(w.persons[id]!, { familyId, lastName });
    }
    expect(whose(w, [daughter, husband, through])).toEqual([mine, mine, mine]);
    // The widower stays with them, for the child is of it.
    const alone = structuredClone(w);
    endWedding(alone, daughter, 'died');
    alone.persons[daughter]!.deathDay = alone.day;
    buryDead(alone, daughter);
    expect(whose(alone, [husband, through])).toEqual([mine, mine]);
    // With who is nobody's they stay, and bring them in; into another great one they go.
    const [plain, great] = [structuredClone(w), structuredClone(w)], stranger = mkPerson(plain).id;
    beginWedding(plain, through, stranger);
    expect(whose(plain, [through, stranger])).toEqual([mine, mine]);
    beginWedding(great, through, theirs);
    expect(whose(great, [through, theirs])).toEqual([foe, foe]);
    // A child is of theirs whomever they marry; and the child of two of two families of that whose surname they have.
    beginWedding(w, son, theirs);
    const born = bearChild(w, [theirs, son], w.day);
    expect(whose(w, [son, theirs, born])).toEqual([mine, foe, mine]);
    const { lastName } = w.persons[theirs]!;
    w.families[mine]!.memberIds = w.families[mine]!.memberIds.filter((one) => one !== born);
    w.families[foe]!.memberIds.push(born);
    Object.assign(w.persons[born]!, { familyId: foe, lastName });
    expect(whose(w, [born])).toEqual([foe]);
    void ally;
  });

  it('their wedding with somebody of another great family joins that and the family that is played, not the one whose surname they have; and so does what sets them apart', () => {
    const { w, mine, ally, foe, pia, again, children: [, [theirs]] } = widow();
    const child = grownUp(w, bearChild(w, [pia, again], w.day));
    setExtra(w.persons[child]!, 'adopted', true);
    w.houseTies = [];
    beginWedding(w, child, theirs);
    ties.joinByWedding(w, child, theirs);
    expect([ties.tieBetween(w, mine, foe)?.kind, ties.tieBetween(w, ally, foe)]).toEqual(['alliance', null]);
    endWedding(w, child, 'parted');
    expect([ties.tieBetween(w, mine, foe)?.kind, ties.tieBetween(w, ally, foe)]).toEqual(['feud', null]);
  });

  it('and by themselves too they marry into the others, but not into one that is at feud with the family that is played', () => {
    for (const isAtFeud of [false, true]) {
      const { w, mine, ally, foe, pia, again, children: [, [theirs]] } = widow();
      const child = grownUp(w, bearChild(w, [pia, again], w.day)), { sex } = w.persons[theirs]!;
      setExtra(w.persons[child]!, 'adopted', true);
      for (const key of Object.keys(w.houses).map(Number)) if (![mine, ally, foe].includes(key)) delete w.houses[key];
      w.houseTies = [];
      grownUp(w, theirs);
      // What there is between the family whose surname they have and the other is nothing to them.
      if (isAtFeud) ties.makeTie(w, mine, foe, 'feud', 'card'); else ties.makeTie(w, ally, foe, 'feud', 'card');
      expect(among(w, child, sex)).toEqual(isAtFeud ? [] : [theirs]);
      Object.assign(w.pack.params.houses.ways, { ours: 1e6 });
      Object.assign(w.pack.params.dynasty.relatives, { marryY: [[18, 1]], sameSex: w.persons[child]!.sex === sex ? 1 : 0 });
      const from = w.day;
      for (let month = 1; month <= 24 && w.persons[child]!.wed === undefined; month++) { w.day = addMonths(from, month); stepRelativesMonth(w); }
      expect(w.persons[child]!.wed!.to === theirs).toBe(!isAtFeud);
      expect(ties.tieBetween(w, mine, foe)!.kind).toBe(isAtFeud ? 'feud' : 'alliance');
    }
  });

  it('nothing changes in a game begun before the great families', () => {
    const { w, mine, pia, again } = widow();
    const child = bearChild(w, [pia, again], w.day);
    w.pack.params.houses.reach = 'player';
    for (const key of Object.keys(w.houses).map(Number)) if (key !== mine) delete w.houses[key];
    expect(whose(w, [pia, child])).toEqual([mine, null]);
  });
});

describe('what there is between two of them', () => {
  it('is one for a pair, whoever is named first; another kind takes its place, the same lasts for as long again', () => {
    const { w, ally, foe, mine } = scene();
    expect([ties.tieBetween(w, mine, ally), ties.tieBetween(w, ally, mine)?.kind]).toEqual([ties.tieBetween(w, ally, mine), 'alliance']);
    const { since } = ties.tieBetween(w, mine, foe)!;
    w.day += 400;
    ties.makeTie(w, foe, mine, 'feud', 'slight');
    expect(since).toBeLessThan(w.day);
    expect(ties.tieBetween(w, mine, foe)).toMatchObject({ since: w.day, why: 'slight' });
    expect(ties.tieBetween(w, mine, foe)!.until).toBeGreaterThan(w.day + 14 * 365);
    ties.makeTie(w, foe, mine, 'alliance', 'wedding');
    expect(ties.tieBetween(w, mine, foe)).toMatchObject({ since: w.day, kind: 'alliance', why: 'wedding' });
    expect(w.houseTies).toHaveLength(2);
    expect([ties.makeTie(w, mine, mine, 'feud', 'card'), ties.makeTie(w, mine, 424_242, 'feud', 'card')]).toEqual([false, false]);
  });

  it('has an end, and it is told', () => {
    const { w, me, mine, foe } = scene();
    ties.tieBetween(w, mine, foe)!.until = w.day + 1;
    advanceDays(w, 40);
    expect(ties.tieBetween(w, mine, foe)).toBeNull();
    expect(newsView(w, me, 0, 1, true, ['houseTieOver']).rows[0]!.data).toMatchObject({ tie: 'feud', how: 'time' });
  });

  it('adds to how inclined one is towards the player, by the lean alone and never beyond the whole; but not to who thinks the opposite, clearly', () => {
    const { w, me, heads: [friend, foe], children: [[son]] } = scene();
    const { lean, ownMind } = w.pack.params.houses.ties;
    const without = structuredClone(w);
    without.houseTies = [];
    for (const [id, way] of [[friend, 1], [foe, -1], [son, 1]] as const) expect(tiltOf(w, id, me) - tiltOf(without, id, me)).toBeCloseTo(way * lean, 12);
    expect([ties.houseLean(w, foe, me, ownMind), ties.houseLean(w, foe, me, ownMind - 1), ties.houseLean(w, friend, me, -ownMind)]).toEqual([0, -lean, 0]);
    // With its relatives and with strangers there is nothing; and it counts for nothing where nobody is inclined.
    expect([ties.houseLean(w, friend, son), ties.houseLean(w, w.talent[0]!, me)]).toEqual([0, 0]);
    expect(unmoved(() => tiltOf(w, friend, me))).toBe(0);
  });

  it('counts between two of the world as well, in what was asked already', () => {
    const { w, ally, foe, heads: [one, other], companyIds: [companyId] } = scene();
    const before = leansTowards(w, one, other, 'vote', companyId);
    ties.makeTie(w, ally, foe, 'feud', 'dismissal');
    expect(before - leansTowards(w, one, other, 'vote', companyId)).toBeCloseTo(w.pack.params.bonds.moves.vote * w.pack.params.houses.ties.lean, 12);
  });

  it('is said as the reason where it is what pulls the most', () => {
    expect(mainReason({ opinion: 0.1, awe: 0, house: 0.25 }, 1)).toBe('house');
    expect(mainReason({ opinion: 0.3, awe: 0.1, house: 0.25 }, 1)).toBe('opinion');
    expect(mainReason({ opinion: 0.3, awe: 0.1, house: -0.25 }, -1)).toBe('house');
    expect(mainReason({ opinion: 0.3, awe: 0.1, house: 0 }, -1)).toBeNull();
    expect(mainReason({ opinion: 0, awe: 0.1, house: 0 }, 1, false)).toBeNull();
  });
});

describe('what somebody leaves', () => {
  const reach = (w: World, to: 'world' | 'player') => (w.pack.params.estate.reach = to);
  it('goes by the rules of estates for whom the pack says, once a game has begun, and also when nobody plays it any more; never for real people', () => {
    const { w, heads: [head], children: [[grown]] } = scene();
    const stranger = w.talent[0]!, ruled = (id: Id) => estateTax.estateRules(w, w.persons[id]!) !== null;
    w.day += 1;
    for (const [to, isAll] of [['player', false], ['world', true]] as const) {
      reach(w, to);
      expect([ruled(w.playerId!), ruled(head), ruled(grown), ruled(stranger)], to).toEqual([true, isAll, isAll, isAll]);
    }
    w.player!.gameOver = true;
    expect([ruled(head), ruled(stranger)]).toEqual([true, true]);
    w.identities = { personIds: [head], familyIds: [] } as unknown as World['identities'];
    expect(ruled(head)).toBe(false);
    w.day = w.startDay;
    expect(ruled(stranger)).toBe(false);
  });

  it('of a great family is divided among who they were married to and their children, to the cent, and the seats follow the same day', () => {
    const { w, heads: [head], children: [[grown, small]], companyIds: [companyId] } = scene();
    reach(w, 'world');
    w.day += 1;
    const held = w.companies[companyId]!.shares[head]!, spouse = w.persons[head]!.wed!.to;
    w.persons[head]!.deathDay = w.day;
    const parts = buryDead(w, head);
    expect(parts.map(({ personId }) => personId).sort()).toEqual([spouse, grown, small].sort());
    expect(parts.reduce((sum, { shares }) => sum + (shares.find(([id]) => id === companyId)?.[1] ?? 0), 0)).toBe(held);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('is taxed as what the player leaves: each heir on what they have themself, nothing up to so much and one rate above (R271)', () => {
    const { w, heads: [head], children: [[grown, small]] } = scene(), M = 1_000_000_00, spouse = w.persons[head]!.wed!.to;
    w.day += 1;
    for (const id of companiesOf(w, head)) transferShares(w, id, head, mkPerson(w).id, w.companies[id]!.shares[head]!);
    transfer(w, head, WORLD, w.cash[head] ?? 0, 'living');
    transfer(w, WORLD, head, 12 * M, 'seed');
    w.wills[head] = { day: w.day, heirId: grown, shares: {}, cash: [[grown, 834], [small, 83], [spouse, 83]], rest: [[grown, 1000]] };
    w.persons[head]!.deathDay = w.day;
    const parts = buryDead(w, head), of = (id: Id) => parts.find(({ personId }) => personId === id)!;
    expect(w.pack.params.estate.tax).toMatchObject({ exemptEach: M, rate: 0.05 });
    expect([of(small).tax, of(spouse).tax, of(grown).tax]).toEqual([0, 0, Math.round(0.05 * (of(grown).value - M))]);
    expect(of(grown).value).toBeGreaterThan(10 * M);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('with nobody left is sold (R231); and whoever comes to buy what nobody has the cash for is of the range of the great families, and of none of them', () => {
    const { w, heads: [head], children: [both] } = scene();
    // Of what is listed the public has it: of something else somebody must.
    const c = mkCompany(w, { stage: 'mature', revenueM: 1_000_000_00, ceoId: w.talent[0]! });
    issueShares(w, c.id, head, 1_000);
    expect(companiesOf(w, head)).toContain(c.id);
    reach(w, 'world');
    w.day += 1;
    const spouse = w.persons[head]!.wed!.to;
    for (const id of [...both, spouse]) {
      w.persons[id]!.deathDay = w.day;
      settleDeath(w, id);
      endWedding(w, id, 'died');
    }
    setExtra(w.persons[head]!, 'kin', { parents: [], partners: [spouse], children: [] });
    // Nobody goes about looking for companies.
    w.investorProfiles = {};
    const next = w.nextHouseKinId, { nextId } = w;
    w.persons[head]!.deathDay = w.day;
    settleDeath(w, head);
    // Themself, and a family of their own.
    expect([w.nextHouseKinId, w.nextId]).toEqual([next + 2, nextId]);
    expect([companiesOf(w, head), companiesOf(w, next)]).toEqual([[], [c.id]]);
    expect(houses.houseOf(w, next)).toBeNull();
    expect(w.persons[next]!.familyId).not.toBe(w.persons[head]!.familyId);
  });
});

describe('the hooks', () => {
  it('each month, once, how they live and what joins them; each year, once and before fame moves, what their names are worth', () => {
    const { w } = scene();
    vi.clearAllMocks();
    advanceDays(w, 366);
    expect([houses.stepHousesMonth, ties.stepTiesMonth, prestige.stepPrestigeYear, houses.forgetOldHouses].map((step) => vi.mocked(step).mock.calls.length)).toEqual([12, 12, 1, 1]);
    expect(checkInvariants(w)).toEqual([]);
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
  }, 60_000);

  it('not in the years before a game begins, played while the world is made', () => {
    const { w } = scene();
    w.startDay = w.day + 400;
    vi.clearAllMocks();
    advanceDays(w, 380);
    expect([houses.stepHousesMonth, ties.stepTiesMonth, prestige.stepPrestigeYear].map((step) => vi.mocked(step).mock.calls.length)).toEqual([0, 0, 0]);
  }, 60_000);

  it('goes on in a world that nobody plays, where who is left by a death is a widow', () => {
    const w = smallWorld(797, 0.05), head = w.persons[w.companies[w.companyIds.find((id) => w.companies[id]!.listed)!]!.ceoId]!;
    const { id: spouse } = bringKin(w, { of: 'house', firstName: 'Nora', lastName: 'Valli', sex: 'f', birthDay: w.day - 20_000, familyId: null });
    beginWedding(w, head.id, spouse);
    w.houses[head.familyId] = { headId: head.id, since: w.day, prestige: 0.5 };
    expect([w.player, w.dynasty, checkInvariants(w)]).toEqual([null, null, []]);
    w.persons[spouse]!.deathDay = w.day;
    buryDead(w, spouse);
    expect(head.wed).toBeUndefined();
    advanceDays(w, 40);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('who comes into the world for a family asks what fame its name gives, and so does who comes after its head', () => {
    const w = world();
    vi.mocked(prestige.startingFame).mockReturnValueOnce(0.4);
    const { son } = addFamily(w);
    expect(Object.values(w.persons).some(({ repIndustry }) => repIndustry === 0.4)).toBe(true);
    vi.mocked(prestige.fameOfName).mockReturnValueOnce(0.45);
    passOn(w, son, 'retired');
    expect(w.persons[son]!.repIndustry).toBe(0.45);
  });

  it('with nobody to go on as, that of the dynasty is one no more', () => {
    const { w, mine } = scene();
    w.dynasty!.ended = w.day;
    houses.endHouse(w, mine, 'died');
    expect([w.houses[mine], w.houseTies]).toEqual([undefined, []]);
  });
});

describe('the commands', () => {
  it('are answered by one module, and not once the family goes on no more; who is under age speaks for nobody', () => {
    const { w, me, ally, foe } = scene();
    for (const cmd of [{ c: 'proposeAlliance', familyId: ally }, { c: 'offerPeace', familyId: foe, cost: 5 }] as const) {
      vi.mocked(ties.carryOutTie).mockReturnValueOnce({ ok: true });
      expect(applyCommand(w, cmd)).toEqual({ ok: true });
      expect(ties.carryOutTie).toHaveBeenLastCalledWith(w, me, cmd);
    }
    const before = JSON.stringify(w);
    for (const [cmd, error] of [
      [{ c: 'proposeAlliance', familyId: 424_242 }, 'notAHouse'], [{ c: 'proposeAlliance', familyId: w.dynasty!.familyId }, 'notAHouse'], [{ c: 'proposeAlliance', familyId: ally }, 'houseTied'],
      [{ c: 'offerPeace', familyId: ally, cost: 0 }, 'noFeud'],
    ] as const) expect(applyCommand(w, cmd), JSON.stringify(cmd)).toEqual({ ok: false, error });
    expect(JSON.stringify(w)).toBe(before);
    w.persons[me]!.birthDay = w.day - 12 * 366;
    expect(applyCommand(w, { c: 'proposeAlliance', familyId: foe })).toEqual({ ok: false, error: 'notOfAge' });
  });
});

describe('what is told', () => {
  it('has words for each thing there is, however it goes, and for each refusal', () => {
    expect([...new Set(HOUSE_TOLD.map(({ kind }) => kind))].sort()).toEqual([...HOUSE_NEWS].sort());
    for (const { kind, about, data } of HOUSE_TOLD) expect(houseNewsText({ kind, about, data }), JSON.stringify([kind, data])).toMatch(/^[^{}|]+\.$/);
    expect(houseNewsText({ kind: 'feudBegun', about: null, data: { why: 'unheardOf', house: 'A', with: 'B' } })).toBeNull();
    expect(Object.keys(houseBlocks).sort()).toEqual([...HOUSE_BLOCKS].sort());
  });

  it('of those that are none of the player’s business only of the first, and so many times a year; of theirs, and of those tied to them, always', () => {
    const { w, me, ally, foe, mine } = scene();
    w.news = [];
    w.playerNewsCount = 0;
    w.houseTies = [];
    const { nextId } = w, { aYear } = w.pack.params.houses.news, count = () => newsView(w, me, 0, 99, false, ['houseHead']).rows.length;
    for (let i = 0; i < aYear + 5; i++) great.tellHouse(w, 'houseHead', ally, { how: 'died' });
    expect(count()).toBe(aYear);
    ties.makeTie(w, mine, foe, 'feud', 'card');
    great.tellHouse(w, 'houseHead', foe, { how: 'died' });
    expect(count()).toBe(aYear + 1);
    Object.assign(w.pack.params.houses.news, { aYear: 99, first: 1 });
    great.tellHouse(w, 'houseHead', ally, { how: 'died' });
    expect(count()).toBe(aYear + 1 + Number(w.houses[ally]!.prestige >= w.houses[mine]!.prestige));
    expect(w.nextId).toBe(nextId);
  });

  it('how much their own name is worth, to the player alone', () => {
    const { w, me, mine, heads: [head] } = scene();
    prestige.bumpPrestige(w, mine, 0.3);
    expect(newsView(w, me, 0, 1, true, ['prestigeChanged']).rows[0]!.data).toMatchObject({ stars: 4, way: 'up' });
    expect(newsView(w, head, 0, 9, false, ['prestigeChanged']).rows).toEqual([]);
    prestige.bumpPrestige(w, mine, -9);
    expect([prestige.prestigeOf(w, mine), prestige.prestigeStars(w, mine)]).toEqual([0, 1]);
  });
});

describe('the pages', () => {
  it('list them by what is asked, with that of the player apart, and nothing hidden', () => {
    const { w, me, mine, ally, foe, heads: [head], children: [[grown, small]], companyIds } = scene();
    // Only the two that are laid, and that of who is played.
    for (const id of Object.keys(w.houses).map(Number)) if (![mine, ally, foe].includes(id)) houses.endHouse(w, id, 'faded');
    const { total, mine: own, rows, areThereOthers } = housesView(w, me, 'companies');
    expect([total, areThereOthers, own!.familyId, rows.map(({ familyId }) => familyId).sort()]).toEqual([2, true, mine, [ally, foe].sort()]);
    expect(rows.find(({ familyId }) => familyId === foe)!.tie).toMatchObject({ kind: 'feud', why: 'takeover', isMine: true });
    expect([housesView(w, me, 'name', 1, 1).rows.length, housesView(w, me, 'x' as 'name', -5, 9e9).rows.length]).toEqual([1, 2]);
    const page = houseView(w, me, ally)!;
    expect(page.led.map(({ id }) => id)).toContain(companyIds[0]);
    expect(page.people.map(({ person, relation, isMinor }) => [person.id, relation, isMinor])).toEqual(expect.arrayContaining([[head, 'self', false], [grown, 'child', false], [small, 'child', true]]));
    expect(houseView(w, me, 424_242)).toBeNull();
    // What is theirs to know alone is nowhere: with a will, other gifts and other traits, the pages are the same.
    const other = structuredClone(w);
    other.wills[head] = { day: w.day, heirId: small, shares: {}, cash: [[small, 1000]], rest: [] };
    setExtra(other.persons[grown]!, 'gifts', [0.9, 0.9, 0.9, 0.9, 0.9]);
    expect([housesView(other, me), houseView(other, me, ally)]).toEqual([housesView(w, me), houseView(w, me, ally)]);
  });
});
