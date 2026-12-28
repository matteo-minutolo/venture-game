/** Who of a great family of the world comes to lead its companies: whom, when, how early, and what comes of it for the company. */
import { describe, expect, it } from 'vitest';
import { personLeft } from '../../src/engine/beside';
import { addMonths, ymd } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { setExtra } from '../../src/engine/columns';
import { beginWedding } from '../../src/engine/household';
import { stepHousesMonth } from '../../src/engine/houses';
import { familyLeader, isHasty, stepAside } from '../../src/engine/houseWork';
import { checkInvariants } from '../../src/engine/invariants';
import { transfer } from '../../src/engine/ledger';
import { bringKin } from '../../src/engine/people';
import { deserialize, serialize } from '../../src/engine/save';
import { abilityStars } from '../../src/engine/knowledge';
import { appointCeo, candidatesFor } from '../../src/engine/team';
import { advanceDay, buryDead } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Company, Id, World } from '../../src/engine/types';
import { mkCompany, mkPerson, withPlayer } from './helpers';

const M = 1_000_000_00;
interface Scene { w: World; c: Company; head: Id; familyId: Id; child: (years: number, good?: number) => Id; rest: Id[] }
const able = (w: World, id: Id, good: number): void => setExtra(w.persons[id]!, 'abilities', Array(10).fill(0).map((_, i) => (i < 5 ? good : Math.max(good, 0.6))));
/** A company that earns, of a great family whose head leads it and has it all, or that part of it; people of three stars look for a post. `early`: the part of the heads who do not wait. */
function scene({ early = 0, part = 1, years = 60, change = {} }: { early?: number; part?: number; years?: number; change?: Partial<Company> } = {}): Scene {
  const w = withPlayer('large');
  w.pack.params.houses.ways.early = early;
  const head = mkPerson(w, { skill: 0.5 }).id, person = w.persons[head]!, { familyId } = person;
  person.birthDay = w.day - Math.ceil(years * 365.2425);
  setExtra(person, 'traits', []);
  setExtra(person, 'kin', { parents: [], partners: [], children: [] });
  w.houses[familyId] = { headId: head, since: w.day - 3000, prestige: 0.6 };
  const c = mkCompany(w, { stage: 'mature', ceoId: head, revenueM: M, costsM: 0.8 * M, employees: 50, foundedDay: w.day - 9000, ...change });
  issueShares(w, c.id, head, Math.round(10_000 * part));
  if (part < 1) issueShares(w, c.id, mkPerson(w).id, Math.round(10_000 * (1 - part)));
  transfer(w, WORLD, c.id, 60 * M, 'seed');
  for (let i = 0; i < 24; i++) c.history.push({ day: addMonths(w.day, i - 24), revenue: M, profit: 0.2 * M, cash: 60 * M, valuation: 0 });
  const rest = Array.from({ length: 20 }, () => { const { id } = mkPerson(w, { skill: 0.5 }); able(w, id, 0.5); return id; });
  w.talent.push(...rest);
  const child = (age: number, good = 0.5): Id => {
    const { id } = bringKin(w, { of: 'house', firstName: 'Pia', lastName: person.lastName, sex: 'f', birthDay: w.day - Math.ceil(age * 365.2425), familyId, traits: [], kin: { parents: [head], partners: [], children: [] } });
    person.kin!.children.push(id);
    able(w, id, good);
    return id;
  };
  return { w, c, head, familyId, child, rest };
}

describe('when the company needs somebody', () => {
  it('a child comes before anybody is looked for, and nothing is drawn', () => {
    const { w, c, child } = scene({ early: 1 }), pia = child(30), { rng } = structuredClone(w);
    expect(appointCeo(w, c, null, 'resigned').id).toBe(pia);
    expect(w.rng).toEqual(rng);
    expect(w.talent).not.toContain(pia);
    expect(checkInvariants(w)).toEqual([]);
    expect(serialize(deserialize(serialize(w)))).toBe(serialize(w));
  });

  it('the best of them, as they look to who decides; the eldest of two alike', () => {
    let ties = 0;
    for (let seed = 0; seed < 60; seed++) {
      const { w, c, head, child } = scene({ early: 1 });
      w.seed = 700 + seed;
      const all = [30, 41, 35, 38].map((age) => child(age, 0.95)), mid = (id: Id) => { const { low, high } = abilityStars(w, head, id, 'lead'); return (low + high) / 2; };
      const best = Math.max(...all.map(mid)), alike = all.filter((id) => mid(id) === best);
      if (alike.length > 1) ties += 1;
      expect(familyLeader(w, c)).toBe(alike.sort((a, b) => w.persons[a]!.birthDay - w.persons[b]!.birthDay)[0]);
    }
    expect(ties).toBeGreaterThan(5);
  });

  it('not who is more than a star below whoever else would come, but for who does not wait', () => {
    // As far as a parent can see, who sees no better than anybody.
    const comes = (early: number, good: number): number => Array.from({ length: 60 }, (_, seed) => {
      const { w, c, head, child } = scene({ early });
      w.seed = 500 + seed;
      const pia = child(30, good), mid = (id: Id) => { const { low, high } = abilityStars(w, head, id, 'lead'); return (low + high) / 2; };
      const [other] = candidatesFor(w, c, 'ceo', head), leads = familyLeader(w, c) === pia;
      if (early === 0) expect(leads).toBe(mid(other!) - mid(pia) <= 1);
      return Number(leads);
    }).reduce((sum, one) => sum + one, 0);
    expect(comes(0, 0.1)).toBeLessThan(15);
    expect(comes(0, 0.7)).toBeGreaterThan(50);
    expect(comes(1, 0.1)).toBe(60);
  });

  it('nor who is under twenty-five, is no more, has led it before or has another post like it', () => {
    const { w, c, child } = scene({ early: 1 });
    child(24);
    const [gone, before, busy] = [child(30), child(31), child(32)];
    w.persons[gone]!.deathDay = w.day - 10;
    w.careers[before] = [{ companyId: c.id, name: c.name, kind: 'ceo', area: null, from: w.day - 900, to: w.day - 100 } as never];
    const other = mkCompany(w, { stage: 'growth', ceoId: mkPerson(w).id });
    issueShares(w, other.id, busy, 100);
    appointCeo(w, other, busy, 'resigned');
    expect(familyLeader(w, c)).toBeNull();
    const pia = child(26);
    expect(familyLeader(w, c)).toBe(pia);
  });

  it('only where somebody of a great family of the world decides alone, in a company that has grown', () => {
    const chosen = (s: Scene): Id | null => { s.w.pack.params.houses.ways.early = 1; s.child(30); return familyLeader(s.w, s.c); };
    expect(chosen(scene({ part: 0.51 }))).not.toBeNull();
    expect(chosen(scene({ part: 0.5 }))).toBeNull();
    expect(chosen(scene({ change: { stage: 'growth' } }))).toBeNull();
    const [old, plain, real, mine] = [scene(), scene(), scene(), scene()];
    old.w.pack.params.houses.reach = 'player';
    delete plain.w.houses[plain.familyId];
    real.w.identities = { personIds: [real.head], familyIds: [], companyIds: [], taken: { people: [], companies: [] } } as never;
    mine.w.dynasty!.familyId = mine.familyId;
    for (const s of [old, plain, real, mine]) expect(chosen(s)).toBeNull();
  });

  it('whoever has had the shares of a parent who led it, and is fit, leads it in their place', () => {
    const { w, c, head, child } = scene({ early: 1 }), pia = child(35);
    w.persons[head]!.deathDay = w.day;
    buryDead(w, head);
    expect(c.shares[pia]).toBeGreaterThan(c.sharesOutstanding / 2);
    expect(c.ceoId).toBe(pia);
  });
});

describe('who does not wait', () => {
  it('steps aside at fifty-five for a child of twenty-five, ready or not; whoever waits does not', () => {
    const led = ({ early = 1, years = 55, age = 25, change = {} }: { early?: number; years?: number; age?: number; change?: Partial<Company> } = {}): boolean => {
      const s = scene({ early, years, change }), pia = s.child(age, 0.1);
      stepAside(s.w, s.head);
      expect(checkInvariants(s.w)).toEqual([]);
      return s.c.ceoId === pia;
    };
    expect(led()).toBe(true);
    expect([led({ early: 0 }), led({ years: 54 }), led({ age: 24 }), led({ change: { distressMonths: 2 } })]).toEqual([false, false, false, false]);
  });

  it('nor does who waits, however good the child; nor is anybody put out who leads it for them, nor anything done by who has to do with the player', () => {
    for (let seed = 0; seed < 20; seed++) {
      const { w, c, head, child } = scene();
      w.seed = 300 + seed;
      child(30, 0.95);
      stepAside(w, head);
      expect(c.ceoId).toBe(head);
    }
    const { w, c, head, child, rest } = scene({ early: 1 });
    child(30, 0.95);
    appointCeo(w, c, rest[0]!, 'resigned');
    stepAside(w, head);
    expect(c.ceoId).toBe(rest[0]);
    const near = scene({ early: 1 });
    near.child(30);
    beginWedding(near.w, near.w.playerId!, near.head, { ownWorth: 0, warmth: 90 });
    stepAside(near.w, near.head);
    expect(near.c.ceoId).toBe(near.head);
  });

  it('once a year, in the month of the family, one company at a time', () => {
    const { w, c, head, familyId, child } = scene({ early: 1 });
    child(30);
    child(28);
    const second = mkCompany(w, { stage: 'mature', ceoId: head, revenueM: M, costsM: 0.8 * M, employees: 50 });
    issueShares(w, second.id, head, 10_000);
    transfer(w, WORLD, second.id, 60 * M, 'seed');
    Object.assign(w.pack.params.houses, { reach: 'world', perScale: 0 });
    w.pack.params.dynasty.relatives.marryY = [[18, 0]];
    const leads = () => [c, second].filter(({ ceoId }) => ceoId === head).length, months: number[] = [];
    for (let m = 1; m <= 12; m++) {
      const before = leads();
      w.day = addMonths(w.day - ymd(w.day).d + 1, 1);
      stepHousesMonth(w);
      if (leads() < before) months.push(ymd(w.day).m);
    }
    expect(months).toEqual([(familyId % 12) + 1]);
    expect(leads()).toBe(1);
  });

  it('is one head in four, always the same; twice as many of the impatient, and half of the patient', () => {
    const { w } = scene({ early: 0.25 });
    const part = (traits: string[]): number => {
      let n = 0;
      for (let id = 1; id <= 4000; id++) {
        w.persons[id] = { ...w.persons[w.playerId!]!, id, isPlayer: false, traits: traits as never };
        personLeft(w, id);
        if (isHasty(w, id)) n += 1;
      }
      return n / 4000;
    };
    expect(part([])).toBeCloseTo(0.25, 1);
    expect(part(['impaziente'])).toBeCloseTo(0.5, 1);
    expect(part(['paziente'])).toBeCloseTo(0.125, 1);
  });

  it('pays for it by the abilities of who leads and by nothing else: it sells less than with whoever else would have come', () => {
    let [cost, gifted] = [0, 0];
    const n = 50;
    for (let seed = 0; seed < n; seed++) {
      const [early, found, same] = (['child', 'other', 'alike'] as const).map((which) => {
        const { w, c, child, rest } = scene({ early: 1 });
        w.seed = 900 + seed;
        w.pack.params.team.ceoQuitYearly = 0;
        const pia = child(26, which === 'alike' ? 0.5 : 0.12);
        appointCeo(w, c, which === 'other' ? candidatesFor(w, c, 'ceo', WORLD).find((id) => rest.includes(id))! : pia, 'resigned');
        expect(w.persons[pia]!.placed).toBeUndefined();
        for (let day = 0; day < 731; day++) advanceDay(w);
        return c.history.slice(-12).reduce((sum, { revenue }) => sum + revenue, 0);
      });
      if (early! < found!) cost += 1;
      if (early! < same!) gifted += 1;
    }
    expect([cost, gifted].every((times) => times >= 40), `${cost} ${gifted}`).toBe(true);
  }, 300_000);
});
