/** The family the player comes from: two parents who have nothing and take nothing from the world, and people in business who know them. */
import { prunePeople } from '../../src/engine/memory';
import { describe, expect, it } from 'vitest';
import { isMajor } from '../../src/engine/careers';
import { fameStars } from '../../src/engine/fame';
import { checkInvariants } from '../../src/engine/invariants';
import { balance, totalCash } from '../../src/engine/ledger';
import { GENES, isLook, lookOf, readLook } from '../../src/engine/looks';
import { isInHand, isTold, spendsAsPlayer } from '../../src/engine/kin';
import { age, whoIs } from '../../src/engine/people';
import { addPlayer } from '../../src/engine/player';
import { rolesOf } from '../../src/engine/roles';
import { deserialize, serialize } from '../../src/engine/save';
import { advanceDays, buryDead } from '../../src/engine/tick';
import type { CharacterChoice, FamilyKind, Id, Past, Person, PlayerSetup, World } from '../../src/engine/types';
import { personView } from '../../src/engine/views';
import { LOOK, mkWorld, PLAYER, smallWorld } from './helpers';

const CHOICE: CharacterChoice = {
  place: 2, look: LOOK, family: 'unknown', trade: null, schooling: { level: 'basic', field: 'finance' }, traits: ['metodico', 'generoso'],
};
const setupOf = (family: FamilyKind, years = 35): PlayerSetup =>
  ({ ...PLAYER, age: years, character: { ...CHOICE, family, trade: family === 'business' ? 'lead' : null } });
function born(setup: PlayerSetup, w: World = mkWorld(1)) {
  addPlayer(w, setup);
  const me = w.persons[w.playerId!]!;
  return { w, me, parents: me.kin!.parents.map((id) => whoIs(w, id)!) as [Person | Past, Person | Past] };
}
const isAlive = (p: Person | Past): p is Person => p.deathDay === null;

describe('the parents', () => {
  it('are two, of the same new family, and each knows who is whose', () => {
    const { w, me, parents: [mother, father] } = born(setupOf('comfortable'));
    expect([mother.sex, father.sex]).toEqual(['f', 'm']);
    for (const [one, other] of [[mother, father], [father, mother]] as const) {
      expect(one).toMatchObject({ lastName: 'Bruni', familyId: me.familyId, look: expect.any(String) as string });
      expect((one as Person).kin).toEqual({ parents: [], partners: [other.id], children: [me.id] });
      expect(fameStars((one as Person).repIndustry)).toBe(1.5);
      expect([isTold(w, one.id), isInHand(w, one.id), spendsAsPlayer(w, one.id)]).toEqual([true, true, false]);
    }
    expect(personView(w, me.id, me.id)!.family.relatives.map(({ id, tie }) => [id, tie]).sort()).toEqual([[mother.id, 'parent'], [father.id, 'parent']]);
    expect(personView(w, me.id, father.id)!.family.relatives).toContainEqual(expect.objectContaining({ id: me.id, tie: 'child' }));
  });

  it('hold no secret for their child, as long as they live', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const { w, me, parents } = born(setupOf('unknown', 60), mkWorld(seed));
      for (const p of parents) {
        const view = personView(w, me.id, p.id)!;
        expect(view.moreTraits).toBe(false);
        expect(view.traits.length > 0).toBe(isAlive(p));
      }
      expect(checkInvariants(w)).toEqual([]);
    }
  });

  it('have nothing: no money, no post, and nobody can hire them', () => {
    const { w, parents } = born(setupOf('famous'), smallWorld(5, 0.05));
    for (const { id } of parents) expect([balance(w, id), rolesOf(w, id), w.holdings[id], w.talent.includes(id)]).toEqual([0, [], undefined, false]);
    expect(totalCash(w)).toBe(0);
  });

  it('were between 24 and 38 when the player was born, whatever the age; whoever would be 85 is remembered already', () => {
    let gone = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const { w, me, parents } = born(setupOf('unknown', 18 + (seed % 53)), mkWorld(seed));
      for (const p of parents) {
        const then = age(w, { birthDay: p.birthDay, deathDay: me.birthDay });
        expect(then).toBeGreaterThanOrEqual(24);
        expect(then).toBeLessThanOrEqual(38);
        expect(isAlive(p)).toBe(age(w, { birthDay: p.birthDay, deathDay: null }) < 85);
        if (isAlive(p)) continue;
        gone++;
        expect(p).toMatchObject({ why: ['kin'], childIds: [me.id], wealth: null, posts: [], look: expect.any(String) as string });
        expect(p.deathDay).toBeGreaterThan(me.birthDay);
        expect(age(w, p)).toBeGreaterThanOrEqual(70);
        expect(w.persons[p.id]).toBeUndefined();
        expect(personView(w, me.id, me.id)!.family.relatives).toContainEqual(expect.objectContaining({ id: p.id, tie: 'parent', isDead: true }));
      }
      expect(checkInvariants(w)).toEqual([]);
      expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
    }
    expect(gone).toBeGreaterThan(5);
  }, 30_000);

  it('have the face the player has taken from them: each gene is that of one of the two, the skin close to both', () => {
    const mine = readLook(LOOK).genes;
    const shared = [0, 0];
    for (let seed = 1; seed <= 40; seed++) {
      const { w, parents } = born(setupOf('unknown', 30), mkWorld(seed));
      const theirs = parents.map(({ id }) => lookOf(w, id));
      for (const look of theirs) expect(isLook(look)).toBe(true);
      const genes = theirs.map((look) => readLook(look).genes);
      GENES.forEach(({ id }, i) => {
        expect(genes.some((all) => all[i] === mine[i]), id).toBe(true);
        genes.forEach((all, n) => (shared[n]! += Number(all[i] === mine[i])));
        if (id === 'skin') for (const all of genes) expect(Math.abs(all[i]! - mine[i]!)).toBeLessThanOrEqual(1);
      });
      expect(theirs[0]).not.toBe(theirs[1]);
    }
    for (const n of shared) expect(n / (40 * GENES.length)).toBeGreaterThan(0.5);
  });

  it('do not have the full name of the player, nor that of a real person of the file', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const w = mkWorld(seed);
      w.pack.names.male = ['Anna', 'Ugo'];
      w.pack.names.female = ['Anna', 'Ada', 'Pia'];
      w.identities = { packId: 'x', title: 'x', companies: {}, personIds: [], familyIds: [], drawnNames: {}, taken: { companies: [], people: ['Ada Bruni'] } };
      const { parents: [mother, father] } = born(setupOf('unknown'), w);
      expect([mother.firstName, father.firstName]).toEqual(['Pia', 'Ugo']);
    }
  });

  it('die owing nothing and leaving nothing, and are remembered with their face', () => {
    const { w, me, parents: [mother, father] } = born(setupOf('famous'), smallWorld(5, 0.05));
    const cash = balance(w, me.id);
    for (const [one, left] of [[mother, 1], [father, 0]] as const) {
      const look = lookOf(w, one.id);
      w.persons[one.id]!.deathDay = w.day;
      buryDead(w, one.id);
      expect(w.families[me.familyId]!.memberIds).toHaveLength(1 + left);
      expect([balance(w, one.id), balance(w, me.id), totalCash(w)]).toEqual([0, cash, 0]);
      expect(lookOf(w, one.id)).toBe(look);
    }
    // As at the end of the day on which people die.
    prunePeople(w);
    expect(checkInvariants(w)).toEqual([]);
  });
});

describe('who knows the family', () => {
  const contactsOf = (w: World): Id[] => Object.keys(w.bonds).map(Number);
  const large = smallWorld(5, 0.2);
  const world = () => structuredClone(large);

  it.each<[FamilyKind, number]>([['unknown', 0], ['comfortable', 3], ['business', 6], ['famous', 10]])('of the family «%s» are %i, with a post where everybody knows it', (family, n) => {
    const { w, me } = born(setupOf(family), world());
    const contacts = contactsOf(w);
    expect(contacts).toHaveLength(n);
    for (const id of contacts) {
      expect(w.bonds[id]).toEqual([{ to: me.id, since: w.day, notes: [['familyFriend', w.day, 25, null]] }]);
      expect(w.player!.met[id]).toBe(w.day);
      expect(rolesOf(w, id).some(({ kind, companyId }) => kind !== 'shareholder' && isMajor(w.companies[companyId]!))).toBe(true);
    }
    expect(w.bonds[me.id]).toBeUndefined();
    // And their parents, who are of another kind.
    expect(Object.keys(w.player!.met).map(Number).filter((id) => !me.kin!.parents.includes(id))).toEqual(contacts);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('are the same people first, whichever family: choosing again finds nobody better', () => {
    const [few, some, many] = (['comfortable', 'business', 'famous'] as const).map((family) => contactsOf(born(setupOf(family), world()).w));
    expect(some).toEqual(expect.arrayContaining(few!));
    expect(many).toEqual(expect.arrayContaining(some!));
  });

  it('are as many as there are in a world with few', () => {
    expect(contactsOf(born(setupOf('famous')).w)).toEqual([]);
  });

  it('lead nothing, chair nothing and own nothing: nobody who may have the name of a real person', () => {
    const { w } = born(setupOf('famous'), world());
    for (const id of contactsOf(w)) {
      expect(w.holdings[id]).toBeUndefined();
      expect(rolesOf(w, id).filter(({ kind }) => kind !== 'cLevel' && kind !== 'director')).toEqual([]);
    }
  });
});

describe('the rest of the world', () => {
  /** All but the player, their parents, and what is kept of and for them. */
  function others(world: World): string {
    const { player, bonds, families, persons, past, cash, houses, ...rest } = structuredClone(world);
    // Their family has as much of a name as they come from.
    void [player, bonds, cash, houses];
    const { familyId, kin } = persons[world.playerId!]!;
    for (const id of [world.playerId!, ...kin!.parents]) for (const all of [persons, past]) delete all[id];
    delete families[familyId];
    return JSON.stringify([rest, families, persons, past]);
  }

  it('on the first day is the same whoever is chosen', () => {
    const [first, ...all] = [setupOf('famous', 25), setupOf('business', 70), setupOf('unknown', 18), { ...PLAYER, start: 'large' as const }]
      .map((setup) => others(born(setup, smallWorld(5, 0.1)).w));
    for (const one of all) expect(one).toBe(first);
  }, 30_000);

  it('goes on the same whether the parents live, die or are dead already, and they found nothing', () => {
    // Nobody knows either player, and neither does anything.
    const lives = [20, 68].map((years) => born(setupOf('unknown', years), smallWorld(5, 0.1)));
    for (const { w, parents } of lives) {
      advanceDays(w, 3 * 366);
      for (const { id } of parents) expect([w.holdings[id], w.roles[id], w.talent.includes(id)]).toEqual([undefined, undefined, false]);
    }
    const [young, old] = lives.map(({ w }) => w);
    expect(Object.values(young!.past).filter(({ why }) => why.includes('kin'))).toHaveLength(0);
    expect(Object.values(old!.past).filter(({ why }) => why.includes('kin')).length).toBeGreaterThan(0);
    const companies = (w: World) => JSON.stringify([w.rng, w.nextId, w.companies, w.funds, w.talent]);
    expect(companies(young!)).toBe(companies(old!));
  }, 60_000);
});
