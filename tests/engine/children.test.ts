/** The children of the player: how they come, what they take from their parents, and what forms as they grow. */
import { describe, expect, it } from 'vitest';
import { averageGifts, bornPotential, ownStudies, startCareer } from '../../src/engine/abilities';
import { addMonths, yearsBetween, ymd } from '../../src/engine/calendar';
import { adoptable, adoptionBlock, bearChild, bornOf, childBlock, childrenCostM, formTrait, stepChildrenMonth } from '../../src/engine/children';
import { setExtra } from '../../src/engine/columns';
import { gesturesFor } from '../../src/engine/gestures';
import { beginWedding, endWedding, familyAsks } from '../../src/engine/household';
import { checkInvariants } from '../../src/engine/invariants';
import { isMinor, kinOf, minorsOf } from '../../src/engine/kin';
import { isKinId } from '../../src/engine/kinIds';
import { balance } from '../../src/engine/ledger';
import { bornLook, GENES, isLook, lookOf, mixLooks, readLook } from '../../src/engine/looks';
import { bringKin } from '../../src/engine/people';
import { applyCommand } from '../../src/engine/player';
import { richestPersons } from '../../src/engine/rankings';
import { deserialize, serialize } from '../../src/engine/save';
import { wishOf } from '../../src/engine/schooling';
import { advanceDay } from '../../src/engine/tick';
import { inheritTraits, traitsOf, traitsSeen, traitThatForms } from '../../src/engine/traits';
import { ABILITIES } from '../../src/engine/types';
import type { FamilyNews, Id, Person, World } from '../../src/engine/types';
import { adoptionView, fameRankingView, familyView, newsView, personView, rankingsView } from '../../src/engine/views';
import { familyNewsText } from '../../src/i18n/family';
import { mkWorld, smallWorld, withPlayer } from './helpers';

const YEAR = 365.2425;
const STARS = 4;
const mean = (xs: number[]) => xs.reduce((sum, x) => sum + x, 0) / xs.length;
const spread = (xs: number[]) => Math.sqrt(mean(xs.map((x) => (x - mean(xs)) ** 2)));
const last = (w: World, kind: FamilyNews) => w.news.filter((n) => n.kind === kind).at(-1);
const said = (w: World, kind: FamilyNews) => familyNewsText(newsView(w, w.playerId!, 0, 1, true, [kind]).rows[0]!);

/** Somebody of the world, put there without the engine. */
function somebody(w: World, years: number, more: Partial<Person> = {}): Person {
  const id = w.nextId++;
  const familyId = more.familyId ?? w.nextId++;
  w.families[familyId] ??= { id: familyId, name: 'Surname', memberIds: [] };
  return (w.persons[id] = {
    id, firstName: 'Name', lastName: 'Surname', sex: 'f', birthDay: w.day - Math.ceil(years * YEAR) - 2, deathDay: null,
    familyId, country: 'IT', currency: 'EUR', repIndustry: 0.3, repPublic: 0, isPlayer: false, ...more,
  });
}
const withDynasty = (seed: number) => withPlayer('medium', { world: mkWorld(seed) });
/** Two people of those gifts, married to nobody in the eyes of the world, whose children are asked for one by one and let go. */
function childrenOf(w: World, gifts: readonly [number[], number[]], n: number, traits: string[] = []): { born: number[]; gifts: number[] }[] {
  const { seed } = w;
  w.families[9] ??= { id: 9, name: 'Neri', memberIds: [] };
  const parents = gifts.map((own) => somebody(w, 35, { familyId: 9, gifts: own, traits: [...traits] }).id);
  return Array.from({ length: n }, (_, i) => {
    // The first child of these two in as many worlds: in one it would always be the same.
    w.seed = seed + 1_000 * (i + 1);
    const id = bearChild(w, parents, w.day);
    const one = { born: bornPotential(w, id), gifts: w.persons[id]!.gifts! };
    delete w.persons[id];
    for (const parent of parents) delete w.persons[parent]!.kin;
    w.families[9]!.memberIds = [];
    w.seed = seed;
    return one;
  });
}

/** The player married to somebody of another sex, in a world where whoever wants a child has one as soon as may be. */
function couple(opts: { world?: World; fertile?: boolean; sex?: 'm' | 'f'; age?: number } = {}): { w: World; me: Id; spouse: Id } {
  const w = withPlayer('medium', { world: opts.world ?? smallWorld(771, 0.02) });
  if (opts.fertile !== false) w.pack.params.children.chance = [[18, 1], [44, 1], [45, 0]];
  const spouse = bringKin(w, { firstName: 'Bruno', lastName: 'Costa', sex: opts.sex ?? 'm', birthDay: w.day - Math.ceil((opts.age ?? 36) * YEAR), familyId: null, look: bornLook(1, 2, 3), traits: ['leale', 'creativo'] }).id;
  beginWedding(w, w.playerId!, spouse, { ownWorth: 0, warmth: 90 });
  return { w, me: w.playerId!, spouse };
}

describe('what somebody is born with', () => {
  it('the child of two geniuses starts half a star ahead, no more', () => {
    const w = withDynasty(740);
    const average = averageGifts(w);
    const [best, plain] = [childrenOf(w, [average.map((x) => x + 0.4), average.map((x) => x + 0.4)], 20_000), childrenOf(w, [average, average], 20_000)];
    ABILITIES.forEach((ability, k) => {
      const ahead = STARS * (mean(best.map(({ born }) => born[k]!)) - mean(plain.map(({ born }) => born[k]!)));
      expect(ahead, ability).toBeGreaterThan(0.4);
      // Half a star, and what chance does to the average of so many.
      expect(ahead, ability).toBeLessThan(0.51);
    });
    // And what two people of little talent pass on is as little.
    const least = childrenOf(w, [average.map(() => 0.05), average.map(() => 0.05)], 5_000);
    expect(STARS * (mean(least.map(({ gifts }) => gifts[0]!)) - average[0]!)).toBeGreaterThan(-0.55);
  }, 120_000);

  it('nor does the character of their parents take them further: what it is worth is within the same half star', () => {
    const w = withDynasty(741);
    const average = averageGifts(w);
    const high = average.map((x) => x + 0.4);
    const plain = childrenOf(w, [average, average], 20_000);
    const best = childrenOf(w, [high, high], 20_000, ['creativo', 'impaziente']);
    const k = ABILITIES.indexOf('product');
    expect(STARS * (mean(best.map(({ born }) => born[k]!)) - mean(plain.map(({ born }) => born[k]!)))).toBeLessThan(0.52);
  }, 120_000);

  it('ten generations of the best married to the best do not climb', () => {
    const w = withDynasty(742);
    const average = averageGifts(w)[0]!;
    let [mother, father] = [0, 1].map(() => averageGifts(w).map((x) => x + 0.1)) as [number[], number[]];
    const edges = Array.from({ length: 10 }, () => {
      const all = childrenOf(w, [mother, father], 2_000).map(({ gifts }) => gifts);
      // The two best of them, by all they were born with.
      [mother, father] = [...all].sort((a, b) => mean(b) - mean(a)).slice(0, 2) as [number[], number[]];
      return mean(all.map((gifts) => gifts[0]!)) - average;
    });
    expect(Math.abs(edges[9]! - edges[1]!)).toBeLessThan(0.02);
    for (const edge of edges) expect(edge).toBeLessThan(0.135);
  }, 120_000);

  it.each(['world', 'player'] as const)('the population stays as it was with everybody replaced by children, for ten generations (%s)', (reach) => {
    const w = withDynasty(743);
    w.pack.params.traits.reach = reach;
    w.families[9] = { id: 9, name: 'Neri', memberIds: [] };
    const n = 6_000;
    let people = Array.from({ length: n }, () => somebody(w, 20).id);
    const all = (ids: Id[]) => ids.map((id) => bornPotential(w, id));
    const first = all(people);
    for (let generation = 0; generation < 10; generation++) {
      const next = people.map((id, i) => {
        // Everybody with somebody of the other half, never the same two families again.
        const child = bearChild(w, [id, people[(i + n / 2 + generation) % n]!], w.day);
        for (const { at, chance } of w.pack.params.children.traits) {
          const trait = traitThatForms(w, child, at, chance, kinOf(w, child).parents);
          if (trait !== null) formTrait(w, child, trait);
        }
        return child;
      });
      for (const id of people) delete w.persons[id];
      w.families[9]!.memberIds = [];
      people = next;
    }
    const tenth = all(people);
    ABILITIES.forEach((ability, k) => {
      const [before, after] = [first, tenth].map((list) => list.map((born) => born[k]!)) as [number[], number[]];
      expect(Math.abs(mean(after) - mean(before)), `${ability}: average`).toBeLessThan(0.01);
      expect(Math.abs(spread(after) - spread(before)), `${ability}: spread`).toBeLessThan(0.01);
    });
  }, 180_000);

  it('what a parent became does not count: trained, and raised three times, they have the same child', () => {
    const child = (isRaised: boolean) => {
      const { w, me, spouse } = couple({ world: mkWorld(744) });
      const parent = w.persons[spouse]!;
      if (isRaised) {
        startCareer(w, spouse);
        parent.abilities = parent.abilities!.map(() => 0.97);
        setExtra(parent, 'raises', { n: 3, day: w.day });
        setExtra(parent, 'schooling', { level: 'top', field: 'finance' });
        setExtra(parent, 'traits', [...parent.traits!, 'ispirato']);
        w.persons[me]!.abilities = w.persons[me]!.abilities!.map(() => 0.97);
      }
      const { gifts, traits, look } = w.persons[bearChild(w, [me, spouse], w.day)]!;
      return { gifts, traits, look };
    };
    expect(child(true)).toEqual(child(false));
  });

  it('is asked of anybody: written of who was born in a family, worked out for the others, average for who is not there', () => {
    const w = withDynasty(745);
    const stranger = somebody(w, 30).id;
    expect(bornOf(w, stranger)).not.toEqual(averageGifts(w));
    const studied = bornOf(w, stranger);
    w.persons[stranger]!.schooling = { level: 'top', field: 'lead' };
    expect(bornOf(w, stranger)).toEqual(studied);
    expect(bornOf(w, 123_456)).toEqual(averageGifts(w));
    const many = Array.from({ length: 20_000 }, () => bornOf(w, somebody(w, 30).id));
    ABILITIES.forEach((ability, k) => expect(Math.abs(mean(many.map((gifts) => gifts[k]!)) - averageGifts(w)[k]!), ability).toBeLessThan(0.004));
  });

  it('where traits move nobody\'s abilities, those of a child move theirs no more (R193)', () => {
    const w = withDynasty(746);
    w.families[9] = { id: 9, name: 'Neri', memberIds: [] };
    w.pack.params.traits.reach = 'player';
    const id = bearChild(w, [somebody(w, 30, { familyId: 9 }).id], w.day);
    const before = bornPotential(w, id);
    w.persons[id]!.traits = ['creativo', 'schietto'];
    expect(bornPotential(w, id)).toEqual(before);
  });
});

describe('what they take from their parents', () => {
  it('a trait from one of the two and one of their own, never opposites, none that only life gives', () => {
    const w = withDynasty(747);
    const parents = [somebody(w, 30, { traits: ['prudente', 'leale', 'temprato'] }).id, somebody(w, 30, { traits: ['creativo', 'avido'] }).id];
    let fromThem = 0;
    const seen = new Set<string>();
    for (let id = 1; id <= 4_000; id++) {
      const traits = inheritTraits(w, id, parents);
      expect(traits).toHaveLength(2);
      const defs = traits.map((one) => w.pack.traits.find((def) => def.id === one)!);
      expect(defs.every(({ opposite }) => opposite !== null && !traits.includes(opposite))).toBe(true);
      expect(traits.some((one) => ['prudente', 'leale', 'creativo', 'avido'].includes(one))).toBe(true);
      if (['prudente', 'leale', 'creativo', 'avido'].includes(traits[0]!)) fromThem += 1;
      for (const one of traits) seen.add(one);
    }
    // Which of the two others would discover first is not always the same.
    expect(fromThem / 4_000).toBeGreaterThan(0.45);
    expect(fromThem / 4_000).toBeLessThan(0.75);
    expect(seen.size).toBe(28);
    // Of nobody known, both are their own.
    expect(inheritTraits(w, 77, [])).toHaveLength(2);
  });

  it('a face between those of the two, or that of either where there is no middle', () => {
    const at = (id: string) => GENES.findIndex((gene) => gene.id === id);
    const [light, dark] = [['skin', 1], ['skin', 8]].map(([, step], i) => {
      const look = bornLook(i, i + 1, i + 1);
      return look.slice(0, 6) + GENES.map((gene) => (gene.id === 'skin' ? step as number : i === 0 ? 0 : gene.steps - 1).toString(36)).join('');
    }) as [string, string];
    const all = Array.from({ length: 3_000 }, (_, id) => readLook(mixLooks(7, light, dark, id)));
    for (const { genes } of all) {
      expect([0, 7]).toContain(genes[at('hairColour')]);
      expect([0, 13]).toContain(genes[at('style')]);
      expect(genes[at('skin')]).toBeGreaterThanOrEqual(0);
      expect(genes[at('skin')]).toBeLessThanOrEqual(9);
    }
    expect(mean(all.map(({ genes }) => genes[at('skin')]!))).toBeCloseTo(4.5, 0);
    expect(new Set(all.map(({ seed }) => seed)).size).toBeGreaterThan(2_900);
    // Of two alike, nobody is more than a step from them.
    for (let id = 0; id < 500; id++) {
      const { genes } = readLook(mixLooks(7, light, light, id));
      const own = readLook(light).genes;
      genes.forEach((step, i) => expect(Math.abs(step - own[i]!)).toBeLessThanOrEqual(1));
    }
    expect(isLook(mixLooks(7, light, dark, 5))).toBe(true);
    expect(mixLooks(7, light, dark, 5)).toBe(mixLooks(7, light, dark, 5));
  });

  it('they look like their parents more than like others', () => {
    const w = withDynasty(748);
    w.families[9] = { id: 9, name: 'Neri', memberIds: [] };
    const near = (a: Id, b: Id) => {
      const [x, y] = [a, b].map((id) => readLook(lookOf(w, id)).genes);
      return x!.filter((step, i) => Math.abs(step - y![i]!) <= 1).length;
    };
    let [mine, others] = [0, 0];
    for (let i = 0; i < 300; i++) {
      const [mother, father, stranger] = [somebody(w, 30, { familyId: 9 }).id, somebody(w, 30).id, somebody(w, 30).id];
      const child = bearChild(w, [mother, father], w.day);
      mine += near(child, mother) + near(child, father);
      others += 2 * near(child, stranger);
    }
    expect(mine).toBeGreaterThan(1.2 * others);
  });

  it('the family and the surname of the player, or of who is of the dynasty; and all are written as each other\'s', () => {
    const { w, me, spouse } = couple();
    const id = bearChild(w, [spouse, me], w.day);
    const child = w.persons[id]!;
    expect(isKinId(id)).toBe(true);
    expect([child.lastName, child.familyId]).toEqual(['Bruni', w.persons[me]!.familyId]);
    expect(kinOf(w, id)).toEqual({ parents: [spouse, me], partners: [], children: [] });
    expect([kinOf(w, me).children, kinOf(w, spouse).children]).toEqual([[id], [id]]);
    expect([child.upbringing, child.firstName === 'Anna' || child.firstName === 'Bruno', w.news.some((n) => n.kind === 'childCame')]).toEqual([undefined, false, false]);
    const grandchild = bearChild(w, [somebody(w, 30, { familyId: w.families[w.persons[spouse]!.familyId]!.id }).id, id], w.day);
    expect(w.persons[grandchild]!.lastName).toBe('Bruni');
    expect(new Set([child.firstName, w.persons[grandchild]!.firstName]).size).toBe(2);
  });

  it('never the name of a real person', () => {
    const { w, me, spouse } = couple();
    const plain = w.persons[bearChild(w, [me, spouse], w.day)]!;
    const again = couple();
    again.w.identities = { packId: 'x', title: 'x', companies: {}, personIds: [], familyIds: [], drawnNames: {}, taken: { companies: [], people: [`${plain.firstName} Bruni`] } };
    expect(again.w.persons[bearChild(again.w, [again.me, again.spouse], again.w.day)]!.firstName).not.toBe(plain.firstName);
  });
});

describe('who may have a child, and when', () => {
  it('two who are married and could; as many as there may be', () => {
    const alone = withPlayer('medium', { world: smallWorld(772, 0.02) });
    expect(childBlock(alone)).toBe('notWed');
    expect(applyCommand(alone, { c: 'tryForChild', on: true })).toEqual({ ok: false, error: 'notWed' });
    expect(adoptionBlock(alone)).toBeNull();
    const { w, me, spouse } = couple();
    expect(childBlock(w)).toBeNull();
    expect(childBlock(couple({ sex: 'f' }).w)).toBe('onlyAdoption');
    // The age that counts is that of the mother.
    expect(childBlock(couple({ age: 70 }).w)).toBeNull();
    w.persons[me]!.birthDay = w.day - Math.ceil(45.1 * YEAR);
    expect(childBlock(w)).toBe('onlyAdoption');
    w.persons[me]!.birthDay = w.day - Math.ceil(30 * YEAR);
    for (let i = 0; i < 6; i++) bearChild(w, [me, spouse], w.day);
    expect([childBlock(w), adoptionBlock(w)]).toEqual(['enoughChildren', 'enoughChildren']);
    expect(familyView(w, me)!.child).toEqual({ wants: false, wishedIso: null, block: 'enoughChildren' });
    expect(adoptionView(w, me).block).toBe('enoughChildren');
  });

  it('is asked for once, and may be put off', () => {
    const { w } = couple();
    expect(applyCommand(w, { c: 'tryForChild', on: false })).toEqual({ ok: false, error: 'alreadySo' });
    expect(applyCommand(w, { c: 'tryForChild', on: true })).toEqual({ ok: true });
    expect(w.player!.wantsChild).toBe(w.day);
    expect(applyCommand(w, { c: 'tryForChild', on: true })).toEqual({ ok: false, error: 'alreadySo' });
    expect(applyCommand(w, { c: 'tryForChild', on: false })).toEqual({ ok: true });
    expect('wantsChild' in w.player!).toBe(false);
  });

  it('comes on a first of the month, nine months later at the soonest, is told and may be given another name', () => {
    const { w, me, spouse } = couple();
    applyCommand(w, { c: 'tryForChild', on: true });
    const asked = w.day;
    while (kinOf(w, me).children.length === 0 && w.day < asked + 400) advanceDay(w);
    expect(w.day).toBe(addMonths(asked, 9));
    const [id] = kinOf(w, me).children as [Id];
    const child = w.persons[id]!;
    expect(child.birthDay).toBe(w.day);
    expect(child.upbringing).toEqual({ school: 'state', since: addMonths(w.day, 72), mentorId: null, years: [0, 0, 0] });
    expect('wantsChild' in w.player!).toBe(false);
    expect(last(w, 'childCame')).toMatchObject({ personId: id, concernsPlayer: true, data: { how: 'born', otherId: spouse, other: 'Bruno Costa' } });
    expect(said(w, 'childCame')).toBe(`È nat${child.sex === 'f' ? 'a' : 'o'} ${child.firstName} Bruni, tu${child.sex === 'f' ? 'a figlia' : 'o figlio'}.`);
    expect(familyAsks(w)).toEqual([{ kind: 'name', personId: id, since: w.day, until: w.day + 60 }]);
    // Nobody can tell yet what a baby is like; once it shows, it is no secret at home.
    expect([traitsSeen(w, me, id), familyView(w, me)!.children[0]!.traits]).toEqual([{ known: [], more: false }, []]);
    const grown = structuredClone(w);
    grown.day = addMonths(w.day, 12 * 4 + 1);
    expect(traitsSeen(grown, me, id)).toEqual({ known: traitsOf(w, id), more: false });
    expect(checkInvariants(w)).toEqual([]);
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
    const name = (firstName: string, personId = id) => applyCommand(w, { c: 'nameChild', personId, firstName });
    expect([name(''), name('x'.repeat(31)), name('Ada', spouse)]).toEqual([{ ok: false, error: 'invalidName' }, { ok: false, error: 'invalidName' }, { ok: false, error: 'notYours' }]);
    expect(name('  Zoe ')).toEqual({ ok: true });
    expect(child.firstName).toBe('Zoe');
    expect(said(w, 'childCame')).toContain('Zoe Bruni');
    expect(name('Ada')).toEqual({ ok: false, error: 'alreadySo' });
    expect(familyAsks(w)).toEqual([]);
  });

  it('a name can be given for sixty days, and never that of a real person', () => {
    const { w, me, spouse } = couple();
    w.identities = { packId: 'x', title: 'x', companies: {}, personIds: [], familyIds: [], drawnNames: {}, taken: { companies: [], people: ['Ada Bruni'] } };
    const id = bearChild(w, [me, spouse], w.day);
    setExtra(w.persons[id]!, 'upbringing', { school: 'state', since: addMonths(w.day, 72), mentorId: null, years: [0, 0, 0] });
    expect(applyCommand(w, { c: 'nameChild', personId: id, firstName: 'Ada' })).toEqual({ ok: false, error: 'nameTaken' });
    w.day += 60;
    expect(applyCommand(w, { c: 'nameChild', personId: id, firstName: 'Zoe' })).toEqual({ ok: false, error: 'tooLate' });
  });

  it('comes as often as the age of the mother says, whatever the money and the fame', () => {
    const inAYear = (years: number, rich = false) => {
      const w = withPlayer('medium', { world: mkWorld(773) });
      const me = w.playerId!;
      if (rich) w.persons[me]!.repIndustry = 0.9;
      const spouse = bringKin(w, { firstName: 'Bruno', lastName: 'Costa', sex: 'm', birthDay: w.day - 14_000, familyId: null }).id;
      beginWedding(w, me, spouse, { ownWorth: 0, warmth: 90 });
      const start = w.day;
      let born = 0;
      const n = 1_500;
      for (let i = 0; i < n; i++) {
        w.seed = i;
        w.day = start;
        w.persons[me]!.birthDay = w.day - Math.ceil(years * YEAR);
        w.player!.wantsChild = addMonths(w.day, -9);
        for (let month = 0; month < 12 && w.player!.wantsChild !== undefined; month++) {
          stepChildrenMonth(w);
          w.day = addMonths(w.day, 1);
        }
        if (w.player!.wantsChild === undefined) born += 1;
        for (const id of kinOf(w, me).children) delete w.persons[id];
        for (const id of [me, spouse]) setExtra(w.persons[id]!, 'kin', { ...kinOf(w, id), children: [] });
        w.families[w.persons[me]!.familyId]!.memberIds = [me];
        w.news = [];
      }
      return born / n;
    };
    expect(inAYear(26)).toBeCloseTo(0.5, 1);
    expect(inAYear(38)).toBeGreaterThan(0.24);
    expect(inAYear(38)).toBeLessThan(0.34);
    expect(inAYear(26, true)).toBe(inAYear(26));
  }, 60_000);

  it('the wish goes with the marriage, and with the age', () => {
    const { w, me } = couple();
    applyCommand(w, { c: 'tryForChild', on: true });
    endWedding(w, me, 'parted');
    expect('wantsChild' in w.player!).toBe(false);
    const later = couple({ fertile: false });
    applyCommand(later.w, { c: 'tryForChild', on: true });
    later.w.persons[later.me]!.birthDay = later.w.day - Math.ceil(46 * YEAR);
    stepChildrenMonth(later.w);
    expect('wantsChild' in later.w.player!).toBe(false);
  });
});

describe('who it is', () => {
  /** All that makes them who they are, from the first day to the last. */
  const who = (w: World, id: Id) => {
    const { sex, look, gifts, traits, firstName } = w.persons[id]!;
    return { sex, look, gifts, traits, firstName, wish: wishOf(w, id), studies: ownStudies(w, id), at8: traitThatForms(w, id, 8, 1, []), born: bornPotential(w, id) };
  };
  const adoptOne = (w: World, index: number) => applyCommand(w, { c: 'adopt', year: ymd(w.day).y, index, cost: w.pack.params.children.adoption.cost });
  const without = <T extends object>(all: T, key: keyof T) => Object.fromEntries(Object.entries(all).filter(([one]) => one !== key));

  it('does not change for what the player does the day before they are born, however often they reload', () => {
    const born = (does: (w: World) => void, howMany = 1) => {
      const { w, me } = couple({ world: smallWorld(777, 0.02) });
      const mine: Id[] = [];
      for (let i = 0; i < howMany; i++) {
        applyCommand(w, { c: 'tryForChild', on: true });
        const due = addMonths(w.day, 9);
        while (w.day < due - 1) advanceDay(w);
        does(w);
        const before = kinOf(w, me).children;
        for (let day = 0; day < 800 && kinOf(w, me).children.length === before.length; day++) advanceDay(w);
        mine.push(kinOf(w, me).children.at(-1)!);
      }
      return mine.map((id) => who(w, id));
    };
    const plain = born(() => undefined, 2);
    // Two brothers are two people.
    expect(without(plain[0]!, 'sex')).not.toEqual(without(plain[1]!, 'sex'));
    for (const does of [
      (w: World) => void adoptOne(w, 0),
      (w: World) => void [adoptOne(w, 2), adoptOne(w, 1)],
      // Put off by months: it is still the same child who comes.
      (w: World) => void [applyCommand(w, { c: 'tryForChild', on: false }), applyCommand(w, { c: 'tryForChild', on: true })],
      (w: World) => void bringKin(w, { firstName: 'Ada', lastName: 'Neri', sex: 'f', birthDay: w.day - 9_000, familyId: null }),
    ]) expect(born(does)).toEqual([plain[0]]);
  }, 120_000);

  it('three children on offer are three people, whichever is taken and in whatever order', () => {
    const taken = (order: number[], bearsFirst = false) => {
      const { w, me, spouse } = couple({ world: smallWorld(778, 0.02) });
      if (bearsFirst) bearChild(w, [me, spouse], w.day);
      const all = new Map(order.map((index) => {
        expect(adoptOne(w, index)).toEqual({ ok: true });
        return [index, who(w, kinOf(w, me).children.at(-1)!)];
      }));
      return [0, 1, 2].map((index) => all.get(index));
    };
    const [a, b, c] = taken([0, 1, 2]);
    expect(taken([2, 1, 0])).toEqual([a, b, c]);
    expect(taken([1], true)[1]).toEqual(b);
    expect(new Set([a, b, c].map((one) => JSON.stringify(one!.gifts))).size).toBe(3);
    expect(new Set([a, b, c].map((one) => JSON.stringify(one!.look))).size).toBe(3);
  });
});

describe('adopting', () => {
  const adopt = (w: World, index: number, more: object = {}) =>
    applyCommand(w, { c: 'adopt', year: ymd(w.day).y, index, cost: w.pack.params.children.adoption.cost, ...more });

  it('three children a year, the same all year and after a reload, from newborn to eight', () => {
    const w = withPlayer('medium', { world: smallWorld(774, 0.02) });
    const offers = adoptable(w);
    expect(offers.map(({ index }) => index)).toEqual([0, 1, 2]);
    expect(adoptable(deserialize(serialize(w)))).toEqual(offers);
    const first = w.day;
    for (w.day = first; ymd(w.day).y === ymd(first).y; w.day += 1) {
      for (const { birthDay } of offers) {
        expect(yearsBetween(birthDay, w.day)).toBeGreaterThanOrEqual(0);
        expect(yearsBetween(birthDay, w.day)).toBeLessThanOrEqual(8);
      }
      if (ymd(w.day).m % 4 === 0 && ymd(w.day).d === 1) expect(adoptable(w)).toEqual(offers);
    }
    expect(adoptable(w)).not.toEqual(offers);
    // Nothing of what they can do is known to anybody.
    expect(JSON.stringify(adoptionView(w, w.playerId!))).not.toMatch(/gift|ability|trait/);
  });

  it('brings home who was shown, with the surname of the player, alone or with who they are married to', () => {
    for (const isWed of [false, true]) {
      const { w, me, spouse } = couple({ world: smallWorld(774, 0.02), sex: 'f' });
      if (!isWed) endWedding(w, me, 'parted');
      const before = balance(w, me);
      const [offer, other, third] = adoptable(w);
      expect(adopt(w, 0)).toEqual({ ok: true });
      expect(before - balance(w, me)).toBe(6_000_00);
      const [id] = kinOf(w, me).children as [Id];
      const child = w.persons[id]!;
      expect(child).toMatchObject({ firstName: offer!.firstName, sex: offer!.sex, birthDay: offer!.birthDay, look: offer!.look, lastName: 'Bruni' });
      expect(kinOf(w, id).parents).toEqual(isWed ? [me, spouse] : [me]);
      expect(child.upbringing).toMatchObject({ named: true, school: 'state' });
      expect(last(w, 'childCame')).toMatchObject({ personId: id, data: { how: 'adopted' } });
      expect(familyAsks(w).some(({ kind }) => kind === 'name')).toBe(false);
      expect(adoptable(w)).toEqual([other, third]);
      expect(adopt(w, 0)).toEqual({ ok: false, error: 'notFound' });
      expect(checkInvariants(w)).toEqual([]);
      expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
    }
  });

  it('what they are born with owes nothing to who adopts them', () => {
    const gifts = (high: boolean) => {
      const { w, me } = couple({ world: smallWorld(774, 0.02) });
      if (high) setExtra(w.persons[me]!, 'gifts', [0.95, 0.95, 0.95, 0.95, 0.95]);
      adopt(w, 1);
      return w.persons[kinOf(w, me).children[0]!]!.gifts;
    };
    expect(gifts(true)).toEqual(gifts(false));
  });

  it('is refused on terms that are not those, without the money, and beyond how many there may be', () => {
    const w = withPlayer('medium', { world: smallWorld(774, 0.02) });
    expect(adopt(w, 0, { cost: 1 })).toEqual({ ok: false, error: 'termsChanged' });
    expect(adopt(w, 0, { year: 1999 })).toEqual({ ok: false, error: 'termsChanged' });
    expect(adopt(w, 3)).toEqual({ ok: false, error: 'notFound' });
    expect(adopt(w, 0.5)).toEqual({ ok: false, error: 'notFound' });
    w.pack.params.children.adoption.cost = balance(w, w.playerId!) + 1;
    expect(adopt(w, 0)).toEqual({ ok: false, error: 'insufficientCash' });
  });
});

describe('growing up', () => {
  it('a trait forms at eight, perhaps another at sixteen, and at eighteen the player is told', () => {
    let two = 0;
    const n = 40;
    for (let seed = 0; seed < n; seed++) {
      const { w, me, spouse } = couple({ world: mkWorld(800 + seed) });
      const id = bearChild(w, [me, spouse], w.day);
      const born = w.day;
      const howMany: number[] = [];
      for (let month = 1; month <= 12 * 18; month++) {
        w.day = addMonths(born, month);
        stepChildrenMonth(w);
        howMany[Math.floor(month / 12)] = traitsOf(w, id).length;
      }
      expect(howMany.slice(1, 8)).toEqual([2, 2, 2, 2, 2, 2, 2]);
      expect(howMany.slice(8, 16)).toEqual(Array(8).fill(3));
      if (howMany[17] === 4) two += 1;
      expect(howMany[18]).toBeLessThanOrEqual(4);
      expect(w.news.filter(({ kind }) => kind === 'cameOfAge').map(({ personId }) => personId)).toEqual([id]);
      expect(w.player!.met[id]).toBe(w.day);
      expect(traitsSeen(w, me, id).more).toBe(false);
    }
    expect(two / n).toBeGreaterThan(0.25);
    expect(two / n).toBeLessThan(0.75);
  });

  it('for the children of relatives too, of whom the player is told nothing', () => {
    const { w, me, spouse } = couple({ world: mkWorld(790) });
    const born = w.day - Math.ceil(30 * YEAR);
    const son = bearChild(w, [me, spouse], born);
    const id = bearChild(w, [son], addMonths(w.day, -12 * 8));
    // STUB of Task 2 in kin.ts knows one step only: then nobody asks of them.
    stepChildrenMonth(w);
    expect(traitsOf(w, id).length).toBeGreaterThanOrEqual(2);
    expect(w.news.some(({ personId }) => personId === id)).toBe(false);
  });

  it('something that happens may form one: never the opposite of what they are, nor more than four', () => {
    const { w, me, spouse } = couple({ world: mkWorld(791) });
    const id = bearChild(w, [me, spouse], addMonths(w.day, -12 * 9));
    setExtra(w.persons[id]!, 'traits', ['prudente', 'leale']);
    for (const trait of ['temerario', 'leale', 'temprato', 'nulla']) formTrait(w, id, trait);
    expect(traitsOf(w, id)).toEqual(['prudente', 'leale']);
    for (const trait of ['creativo', 'avido', 'schivo']) formTrait(w, id, trait);
    expect(traitsOf(w, id)).toEqual(['prudente', 'leale', 'creativo', 'avido']);
    expect(traitsSeen(w, me, id).known).toHaveLength(4);
  });

  it('they cost by way of life, as long as they are under age', () => {
    const { w, me, spouse } = couple({ world: mkWorld(792) });
    bearChild(w, [me, spouse], w.day);
    bearChild(w, [me, spouse], w.day - Math.ceil(17.9 * YEAR));
    bearChild(w, [me, spouse], w.day - Math.ceil(18.1 * YEAR));
    w.player!.lifestyle = 0;
    expect(childrenCostM(w)).toBe(400_00);
    w.player!.lifestyle = 2;
    expect(childrenCostM(w)).toBe(2_500_00);
    w.playerId = null;
    expect(childrenCostM(w)).toBe(0);
  });
});

describe('a family is nobody else\'s business', () => {
  const others = (w: World) => {
    const mine = new Set([w.playerId!, ...Object.keys(w.persons).map(Number).filter(isKinId)]);
    const persons = Object.values(w.persons).filter(({ id }) => !mine.has(id));
    return JSON.stringify({ rng: w.rng, nextId: w.nextId, companies: w.companies, funds: w.funds, persons, talent: w.talent, markets: w.markets, roles: w.roles, rounds: w.rounds });
  };

  it('a wedding and three births do not move the world', () => {
    const [plain, full] = [false, true].map((hasFamily) => {
      const w = withPlayer('large', { world: smallWorld(775, 0.05) });
      w.pack.params.children.chance = [[18, 1], [44, 1], [45, 0]];
      // What living costs is the only thing that tells the two apart.
      w.pack.params.children.livingM = [0, 0, 0];
      if (hasFamily) beginWedding(w, w.playerId!, bringKin(w, { firstName: 'Bruno', lastName: 'Costa', sex: 'm', birthDay: w.day - 14_000, familyId: null }).id, { ownWorth: 0, warmth: 90 });
      for (let day = 0; day < 850; day++) {
        if (hasFamily && w.player!.wantsChild === undefined) applyCommand(w, { c: 'tryForChild', on: true });
        advanceDay(w);
      }
      return w;
    });
    expect(kinOf(full!, full!.playerId!).children).toHaveLength(3);
    expect(others(full!)).toBe(others(plain!));
  }, 180_000);

  it('a minor is nowhere to be hired, chosen or counted, for eighteen years', () => {
    const { w, me, spouse } = couple({ world: smallWorld(776, 0.02) });
    w.player!.lifestyle = 0;
    w.pack.params.lifestyles = [0, 0, 0];
    w.pack.params.children.livingM = [0, 0, 0];
    const id = bearChild(w, [me, spouse], w.day);
    setExtra(w.persons[id]!, 'upbringing', { school: 'state', since: addMonths(w.day, 72), mentorId: null, years: [0, 0, 0] });
    const end = addMonths(w.day, 12 * 18);
    while (w.day < end - 1) {
      advanceDay(w);
      if (ymd(w.day).d !== 2) continue;
      expect(isMinor(w, id)).toBe(true);
      expect(w.persons[id]!.deathDay).toBeNull();
      expect(w.talent).not.toContain(id);
      expect([w.roles[id], w.investorProfiles[id], w.holdings[id], w.careers[id]]).toEqual([undefined, undefined, undefined, undefined]);
      // A card may be about them, and they keep in mind what the player did: that is all they are known for, and nothing is asked of them.
      expect(gesturesFor(w, id)).toEqual([]);
      const named = JSON.stringify([w.companies, w.rounds, w.motions, w.player!.jobOffers]);
      expect(named).not.toContain(String(id));
    }
    expect(minorsOf(w)).toEqual([id]);
    expect(checkInvariants(w)).toEqual([]);
  }, 300_000);

  it('a minor is in no ranking, of fame or of wealth, and nobody has heard of them', () => {
    const { w, me, spouse } = couple({ world: smallWorld(776, 0.02) });
    const before = [fameRankingView(w, me, Infinity).total, rankingsView(w, me, 'persons', Infinity).total];
    const id = bearChild(w, [me, spouse], w.day);
    Object.assign(w.persons[id]!, { repIndustry: 0.9 });
    w.cash[id] = 900_000_000_00;
    expect([fameRankingView(w, me, Infinity).total, rankingsView(w, me, 'persons', Infinity).total]).toEqual(before);
    for (const { rows } of [fameRankingView(w, me, 1e6), rankingsView(w, me, 'persons', 1e6)]) expect(rows.some((row) => row.id === id)).toBe(false);
    expect(richestPersons(w, 1e6).some(({ personId }) => personId === id)).toBe(false);
    expect(personView(w, me, id)).toMatchObject({ fameStars: 1, wealth: null });
    w.persons[id]!.birthDay = w.day - Math.ceil(18.1 * YEAR);
    expect(fameRankingView(w, me, Infinity).total).toBe(before[0]! + 1);
    expect(personView(w, me, id)!.fameStars).toBeGreaterThan(4);
  });

  it('a birth is the same after a reload', () => {
    const play = (reloads: boolean) => {
      let w = couple({ fertile: false }).w;
      applyCommand(w, { c: 'tryForChild', on: true });
      for (let day = 0; day < 1_800; day++) {
        advanceDay(w);
        if (reloads && day % 97 === 0) w = deserialize(serialize(w));
      }
      return w;
    };
    const [one, other] = [play(false), play(true)];
    expect(kinOf(one, one.playerId!).children.length).toBeGreaterThan(0);
    expect(JSON.stringify(other)).toBe(JSON.stringify(one));
  }, 120_000);
});

