/** Who is what to whom; the three questions; who inherits; how relatives live by themselves; and that none of it moves the rest of the world. */
import { beforeAll, describe, expect, it } from 'vitest';
import { addMonths } from '../../src/engine/calendar';
import { companiesOf, issueShares } from '../../src/engine/captable';
import { bearChild } from '../../src/engine/children';
import { setExtra } from '../../src/engine/columns';
import { beginWedding, endWedding, familyGoesOn, stepFamilyYear } from '../../src/engine/household';
import { checkInvariants } from '../../src/engine/invariants';
import { isCloseKin, isInHand, isMinor, isTold, kinOf, relationOf, relativesOf, spendsAsPlayer, spouseOf, stepsFrom } from '../../src/engine/kin';
import { isKinId, KIN_FROM } from '../../src/engine/kinIds';
import { balance, transfer } from '../../src/engine/ledger';
import { leaveScene, prunePeople, rememberThoseWhoDied, tidyMemory } from '../../src/engine/memory';
import { bringKin } from '../../src/engine/people';
import { deserialize, serialize } from '../../src/engine/save';
import { isInOwnHands } from '../../src/engine/success';
import { advanceDay, advanceDays, buryDead } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Id, Relation, World } from '../../src/engine/types';
import { addFamily, mkCompany, mkInvestor, mkPerson, mkWorld, smallWorld, withPlayer } from './helpers';

const yearsAgo = (w: World, n: number) => w.day - Math.ceil(n * 365.2425) - 3;
/** Somebody of so many years, of those parents, with a family of their own if they have none. */
function born(w: World, age: number, parents: Id[] = [], sex: 'm' | 'f' = 'f'): Id {
  const familyId = parents.length === 0 ? null : w.persons[w.playerId!]!.familyId;
  const { id } = bringKin(w, { firstName: `Tizia${age}`, lastName: 'Rossi', sex, birthDay: yearsAgo(w, age), familyId, kin: { parents, partners: [], children: [] } });
  for (const parent of parents) setExtra(w.persons[parent]!, 'kin', { ...kinOf(w, parent), children: [...kinOf(w, parent).children, id] });
  return id;
}
/** A world in which no company is ever founded: there are only the people of the test. */
function quietWorld(seed: number): World {
  const w = mkWorld(seed);
  for (const sector of w.pack.sectors) sector.foundingRate = 0;
  return w;
}
const die = (w: World, id: Id) => {
  w.persons[id]!.deathDay = w.day;
  rememberThoseWhoDied(w, [id]);
  buryDead(w, id);
};
/** Around a player of thirty-five, whose parents are alive, made sixty: a brother with a wife and a daughter, two children, whom they have married, a grandchild. */
function clan() {
  const w = withPlayer('medium', { world: quietWorld(9) });
  const me = w.playerId!;
  const [mother, father] = kinOf(w, me).parents as [Id, Id];
  for (const id of [me, mother, father]) w.persons[id]!.birthDay -= 25 * 365;
  const spouse = born(w, 58, [], 'm'), former = born(w, 61, [], 'm');
  beginWedding(w, me, former);
  const first = born(w, 36, [me, former]);
  endWedding(w, me, 'parted');
  beginWedding(w, me, spouse, { ownWorth: 0, warmth: 50 });
  const second = born(w, 30, [me, spouse], 'm');
  const sonInLaw = born(w, 38, [], 'm'), daughterInLaw = born(w, 29);
  beginWedding(w, first, sonInLaw);
  beginWedding(w, second, daughterInLaw);
  const grandchild = born(w, 7, [first, sonInLaw]);
  const brother = born(w, 55, [mother, father], 'm'), sisterInLaw = born(w, 50);
  beginWedding(w, brother, sisterInLaw);
  const niece = born(w, 25, [brother, sisterInLaw]), nephewInLaw = born(w, 26, [], 'm');
  beginWedding(w, niece, nephewInLaw);
  const stepSon = born(w, 20, [spouse], 'm');
  return { w, me, mother, father, spouse, former, first, second, sonInLaw, daughterInLaw, grandchild, brother, sisterInLaw, niece, nephewInLaw, stepSon };
}

describe('who is what to whom', () => {
  const c = clan();
  it.each<[keyof typeof c, keyof typeof c, Relation | null, Relation | null]>([
    ['me', 'mother', 'parent', 'child'], ['me', 'spouse', 'spouse', 'spouse'], ['me', 'former', 'former', 'former'], ['me', 'first', 'child', 'parent'],
    ['me', 'grandchild', 'grandchild', 'grandparent'], ['mother', 'grandchild', 'descendant', 'ancestor'], ['me', 'brother', 'sibling', 'sibling'], ['me', 'niece', 'nephew', 'uncle'],
    ['first', 'niece', 'cousin', 'cousin'], ['first', 'second', 'sibling', 'sibling'], ['me', 'sonInLaw', 'childInLaw', 'parentInLaw'], ['me', 'sisterInLaw', 'siblingInLaw', 'siblingInLaw'],
    ['me', 'stepSon', 'stepChild', 'stepParent'], ['me', 'nephewInLaw', 'relative', 'relative'], ['first', 'sisterInLaw', 'relative', 'relative'], ['sonInLaw', 'daughterInLaw', null, null],
    ['first', 'former', 'parent', 'child'], ['spouse', 'former', null, null], ['me', 'me', null, null],
  ])('%s and %s', (one, other, there, back) => {
    const [a, b] = [c[one] as Id, c[other] as Id];
    expect([relationOf(c.w, a, b), relationOf(c.w, b, a)]).toEqual([there, back]);
  });

  it('is told of all of them but cousins, strangers and who the player has left; and a deal with any of them is one with themself, for ever', () => {
    const { w, me, former, nephewInLaw } = c;
    const all = Object.keys(w.persons).map(Number);
    expect(all.filter((id) => !isTold(w, id))).toEqual([former]);
    expect(all.every((id) => isInHand(w, id))).toBe(true);
    expect(isInOwnHands(w, me, nephewInLaw)).toBe(true);
    // Another surname: it is not by that.
    expect(w.persons[nephewInLaw]!.familyId).not.toBe(w.persons[me]!.familyId);
    const stranger = mkPerson(w).id;
    expect([isTold(w, stranger), isInHand(w, stranger), relationOf(w, me, stranger)]).toEqual([false, false, null]);
    w.player!.courtship = { withId: stranger, since: w.day, warmth: 5, lately: [] };
    expect(isInHand(w, stranger)).toBe(true);
    w.player!.courtship = null;
  });

  it('lives on the money of the player only who shares their house', () => {
    const { w, me, spouse, first, second, grandchild } = c;
    const child = born(w, 9, [me, spouse]);
    expect([me, spouse, child, first, second, grandchild].map((id) => spendsAsPlayer(w, id))).toEqual([true, true, true, false, false, false]);
  });

  it('counts the steps, and who may marry: cousins, and neither uncles nor nephews (R192)', () => {
    const { w, me, first, niece, nephewInLaw, brother, grandchild, second } = c;
    expect([...stepsFrom(w, me, 1).values()].every((steps) => steps === 1)).toBe(true);
    expect(stepsFrom(w, me, 9).get(nephewInLaw)).toBe(4);
    expect(relativesOf(w, me, 3)).not.toContain(nephewInLaw);
    expect([[first, niece], [me, niece], [second, grandchild], [me, brother], [first, nephewInLaw]].map(([a, b]) => isCloseKin(w, a!, b!))).toEqual([false, true, true, true, false]);
  });

  it('goes on being so once somebody between two has died and is only remembered', () => {
    const { w, me, brother, niece, sonInLaw, first, grandchild } = clan();
    for (const id of [brother, first]) die(w, id);
    tidyMemory(w);
    expect([w.persons[brother], w.persons[first]]).toEqual([undefined, undefined]);
    expect([niece, sonInLaw, grandchild].map((id) => relationOf(w, me, id))).toEqual(['nephew', 'childInLaw', 'grandchild']);
    expect([niece, sonInLaw, grandchild].every((id) => isTold(w, id))).toBe(true);
    expect(checkInvariants(w)).toEqual([]);
  });
});

describe('what a relative leaves', () => {
  const rich = (w: World, id: Id, cash = 5_000_00) => transfer(w, WORLD, id, cash, 'seed');

  it('goes to who they were married to and to their children; never to the player (the parts are in estate.test.ts)', () => {
    const { w, me, first, sonInLaw, grandchild } = clan();
    const mine = balance(w, me);
    rich(w, first);
    die(w, first);
    expect([balance(w, sonInLaw), balance(w, grandchild)]).toEqual([2_500_00, 2_500_00]);
    die(w, sonInLaw);
    expect(balance(w, grandchild)).toBe(5_000_00);
    expect(balance(w, me)).toBe(mine);
  });

  it('goes back to the world if there is nobody, however much it is: no heir is made up', () => {
    const { w, former, first } = clan();
    const alone = born(w, 40);
    rich(w, alone, 90_000_000_00);
    const people = Object.keys(w.persons).length;
    die(w, alone);
    expect(balance(w, alone)).toBe(0);
    expect(Object.keys(w.persons)).toHaveLength(people);
    // The child the player had with who they have left is theirs too.
    rich(w, former);
    die(w, former);
    expect(balance(w, first)).toBe(5_000_00);
  });

  it('shares must be somebody’s: with nobody to have them they are bought by somebody who is no relative (R231), without a draw or an id of the world', () => {
    const { w } = clan();
    const alone = born(w, 40);
    const c = mkCompany(w);
    issueShares(w, c.id, alone, 10);
    const [rng, nextId] = [{ ...w.rng }, w.nextId];
    die(w, alone);
    const [buyer] = Object.keys(c.shares).map(Number);
    expect(isKinId(buyer!)).toBe(true);
    expect(w.persons[buyer!]!.familyId).not.toBe(w.persons[alone]!.familyId);
    expect(relationOf(w, w.playerId!, buyer!)).toBeNull();
    expect(companiesOf(w, alone)).toEqual([]);
    expect(w.nextId - nextId).toBe(0);
    expect(w.rng).toEqual(rng);
  });

  it('a child does not take the place of who looked for companies', () => {
    const { w, first, sonInLaw, grandchild } = clan();
    die(w, sonInLaw);
    mkInvestor(w, first);
    die(w, first);
    expect(isMinor(w, grandchild)).toBe(true);
    expect(w.investorProfiles).toEqual({});
  });
});

describe('who leaves the scene', () => {
  it('who has married a child stays, and nobody is left married to nobody', () => {
    const { w, first, sonInLaw } = clan();
    tidyMemory(w);
    expect(w.persons[sonInLaw]).toBeDefined();
    expect(checkInvariants(w)).toEqual([]);
    leaveScene(w, sonInLaw);
    expect(spouseOf(w, first)).toBeNull();
    expect(checkInvariants(w)).toEqual([]);
  });

  it('more relatives than are kept: the furthest go, by couples and whole, never who is one step away or has a part', () => {
    const { w, me, niece, nephewInLaw, brother, first, second, spouse, grandchild, stepSon } = clan();
    const company = mkCompany(w);
    issueShares(w, company.id, nephewInLaw, 10);
    w.pack.params.dynasty.living = 5;
    stepFamilyYear(w);
    tidyMemory(w);
    const isThere = (id: Id) => w.persons[id] !== undefined || w.past[id] !== undefined;
    // The brother has none, but what his daughter is to the player is known by him.
    expect([first, second, spouse, niece, nephewInLaw, brother].map(isThere)).toEqual([true, true, true, true, true, true]);
    expect([grandchild, stepSon].map(isThere)).toEqual([false, false]);
    // The company is only there to have shares: nobody leads it.
    expect(checkInvariants(w).filter((problem) => !problem.startsWith('company'))).toEqual([]);
    expect(relationOf(w, me, niece)).toBe('nephew');
  });

  it('the dead far from the line are forgotten after their years, and those of the line and beside it never', () => {
    const { w, brother, niece, nephewInLaw, first, sonInLaw, grandchild } = clan();
    for (const id of [brother, niece, nephewInLaw, first, sonInLaw, grandchild]) die(w, id);
    tidyMemory(w);
    w.news = [];
    w.playerNewsCount = 0;
    w.day += 31 * 366;
    prunePeople(w);
    expect([brother, first, grandchild, sonInLaw].map((id) => w.past[id] !== undefined)).toEqual([true, true, true, true]);
    expect([niece, nephewInLaw].map((id) => w.past[id] !== undefined)).toEqual([false, false]);
  });
});

describe('the world does not move', () => {
  const others = (w: World) => Object.fromEntries(Object.entries(w.persons).filter(([id]) => Number(id) < KIN_FROM && Number(id) !== w.playerId));

  it('for all the people met and left over the years, and for a family that grows: nobody of the world leaves earlier or later', () => {
    const [plain, lively] = [false, true].map((isLively) => {
      const w = withPlayer('medium', { world: smallWorld(771, 0.03) });
      if (isLively) addFamily(w);
      for (let i = 0; i < 4 * 366; i++) {
        advanceDay(w);
        // Somebody new three times a month: met, courted by nobody, and of no family.
        if (isLively && i % 10 === 0) bringKin(w, { firstName: 'Ada', lastName: 'Neri', sex: 'f', birthDay: yearsAgo(w, 30), familyId: null });
      }
      return w;
    }) as [World, World];
    expect(familyGoesOn(lively)).toBe(true);
    expect([lively.rng, lively.nextId]).toEqual([plain.rng, plain.nextId]);
    expect(JSON.stringify(lively.companies)).toBe(JSON.stringify(plain.companies));
    expect(Object.keys(others(lively))).toEqual(Object.keys(others(plain)));
    expect(others(lively)).toEqual(others(plain));
    // And they are gone themselves, but for those of the last year.
    expect(Object.values(lively.persons).filter(({ firstName, id }) => firstName === 'Ada' && isKinId(id)).length).toBeLessThan(45);
  }, 90_000);

  it('for who marries somebody of it: they go on taking the draw of each year, and every other death is on its day', () => {
    const [plain, wed] = [false, true].map((isWed) => {
      const w = withPlayer('medium', { world: smallWorld(772, 0.03) });
      const idle = Object.values(w.persons).find((p) => p.id !== w.playerId && p.kin === undefined && w.roles[p.id] === undefined && w.holdings[p.id] === undefined
        && w.investorProfiles[p.id] === undefined && !w.talent.includes(p.id))!.id;
      if (isWed) beginWedding(w, w.playerId!, idle, { ownWorth: 0, warmth: 60 });
      const died: Id[] = [];
      for (let i = 0; i < 366; i++) {
        const before = Object.keys(w.persons);
        advanceDay(w);
        died.push(...before.map(Number).filter((id) => w.past[id] !== undefined && id !== idle));
      }
      return { w, died };
    });
    expect(wed!.died).toEqual(plain!.died);
    expect(wed!.w.companyIds).toEqual(plain!.w.companyIds);
  }, 60_000);
});

describe('relatives live by themselves', () => {
  /** Three hundred years of nothing but the family, in a few worlds: in one alone a line may grow to two hundred, or die out by chance. */
  const lived = (seed: number) => {
    const w = withPlayer('medium', { world: quietWorld(seed) });
    addFamily(w);
    transfer(w, WORLD, w.playerId!, 100_000_000_000_00, 'seed');
    const seen = new Set<Id>();
    const living: number[] = [], told: number[] = [];
    for (let year = 0; year < 300; year++) {
      // Who is played does not die in the meantime: it is of the others that it is asked how they live.
      w.dynasty!.grace = { until: addMonths(w.day, 24), came: true };
      for (let i = 0; i < 365; i++) advanceDay(w);
      for (const key in w.persons) if (isKinId(Number(key))) seen.add(Number(key));
      living.push(Object.keys(w.persons).length);
      const isOfRelatives = ({ kind, data }: World['news'][number]) => (kind === 'childCame' && data.how === 'relative') || ((kind === 'married' || kind === 'parted') && data.by === 'relative');
      told.push(w.news.filter((entry) => entry.day > w.day - 365 && isOfRelatives(entry)).length);
    }
    return { w, seen: seen.size, living, told };
  };
  let all: ReturnType<typeof lived>[] = [];
  beforeAll(() => void (all = [12, 13, 14, 15, 16].map(lived)), 180_000);

  it('they marry and have children for three hundred years: some lines last, and none fills the save', () => {
    expect(all.reduce((sum, { seen }) => sum + seen, 0)).toBeGreaterThan(250);
    expect(all.filter(({ living }) => living.at(-1)! > 5).length).toBeGreaterThanOrEqual(2);
    for (const { w, living } of all) {
      expect(Math.max(...living)).toBeLessThanOrEqual(50);
      expect(Object.keys(w.past).length).toBeLessThanOrEqual(500);
      const text = JSON.parse(serialize(w)) as Record<string, unknown>;
      const weight = ['persons', 'past', 'families', 'news'].reduce((sum, part) => sum + JSON.stringify(text[part]).length, 0);
      expect(weight).toBeLessThan(120_000);
      expect(checkInvariants(w)).toEqual([]);
      expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
    }
  });

  it('a line with few young people left marries and has children more easily; one with enough of them as ever', () => {
    const born = (few: { below: number; times: number; more: number }, children: number) => {
      let n = 0;
      for (let seed = 30; seed < 42; seed++) {
        const w = withPlayer('medium', { world: quietWorld(seed) });
        w.pack.params.dynasty.relatives.few = few;
        const me = w.playerId!;
        transfer(w, WORLD, me, 100_000_000_00, 'seed');
        for (let i = 0; i < children; i++) bearChild(w, [me], w.day - 24 * 366 - i * 200);
        const { nextKinId } = w.dynasty!;
        advanceDays(w, 8 * 365);
        n += w.dynasty!.nextKinId - nextKinId;
      }
      return n;
    };
    const { few } = withPlayer('medium', { world: quietWorld(1) }).pack.params.dynasty.relatives;
    const none = { below: 0, times: 1, more: 0 };
    expect(born(few, 1)).toBeGreaterThan(1.3 * born(none, 1));
    // As long as they are enough: here nobody dies, or grows old.
    expect(born({ ...few, below: 5 }, 8)).toBe(born(none, 8));
  }, 60_000);

  it('the player hears of a few things a year', () => {
    for (const { w, told } of all) {
      // A year of the calendar is not one of these: a part of two.
      expect(Math.max(...told)).toBeLessThanOrEqual(2 * w.pack.params.dynasty.noticesAYear);
      expect(told.reduce((sum, n) => sum + n, 0) / told.length).toBeLessThan(4);
    }
  });

  it('nobody who is not of age has married, and no two who are too close', () => {
    for (const { w } of all) {
      for (const { id, wed } of Object.values(w.persons)) if (wed !== undefined) expect([isMinor(w, id), isCloseKin(w, id, wed.to)]).toEqual([false, false]);
    }
  });

  it('is the same after a reload in the middle', () => {
    const start = withPlayer('medium', { world: quietWorld(13) });
    addFamily(start);
    transfer(start, WORLD, start.playerId!, 100_000_000_000_00, 'seed');
    let again = structuredClone(start);
    for (let i = 0; i < 40; i++) {
      advanceDays(start, 367);
      advanceDays(again, 367);
      again = deserialize(serialize(again));
    }
    expect(JSON.stringify(again)).toBe(JSON.stringify(start));
  }, 60_000);
});
