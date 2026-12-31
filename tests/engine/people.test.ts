import { describe, expect, it } from 'vitest';
import { dayFromIso } from '../../src/engine/calendar';
import { assertCapTableConsistent, companiesOf, issueShares } from '../../src/engine/captable';
import { balance, totalCash, transfer } from '../../src/engine/ledger';
import { initialFame } from '../../src/engine/fame';
import { checkInvariants } from '../../src/engine/invariants';
import { age, bringKin, createPerson, netWorth, settleDeath, stepPeopleYear } from '../../src/engine/people';
import { addRole, rolesOf } from '../../src/engine/roles';
import { leaveAllPosts } from '../../src/engine/team';
import { WORLD } from '../../src/engine/types';
import type { Cents, Id, Person, World } from '../../src/engine/types';
import { trueValuation } from '../../src/engine/valuation';
import { asWritten, mkCompany, mkInvestor, mkWorld } from './helpers';

/** The birthday of someone who is exactly `years` old today. */
function bornYearsAgo(w: World, years: number): number {
  return dayFromIso(`${2027 - years}-01-01`) + (w.day - w.startDay);
}

function personAged(w: World, years: number, opts: Partial<Person> = {}): Person {
  const p = createPerson(w, { birthDay: bornYearsAgo(w, years) });
  return Object.assign(p, opts);
}

const allRoles = (w: World) => Object.values(w.roles).flat();

function give(w: World, holderId: Id, cash: Cents): void {
  transfer(w, WORLD, holderId, cash, 'seed');
}

/** What the year does for each of the dead: their things to an heir, their posts to others. */
function die(w: World, p: Person): void {
  p.deathDay = w.day;
  settleDeath(w, p.id);
  leaveAllPosts(w, p.id, 'died');
}

/** Everyone who did not exist among `before`. */
const newcomers = (w: World, before: Id[]) =>
  Object.values(w.persons).filter((p) => !before.includes(p.id));
const ids = (w: World) => Object.values(w.persons).map((p) => p.id);

describe('createPerson', () => {
  it('draws names from the pack and plausible traits', () => {
    const w = mkWorld(1);
    const people = Array.from({ length: 2000 }, () => createPerson(w));
    const { names } = w.pack;
    for (const p of people) {
      expect(p.sex === 'm' ? names.male : names.female).toContain(p.firstName);
      expect(names.last).toContain(p.lastName);
      expect(w.families[p.familyId]).toEqual({
        id: p.familyId, name: p.lastName, memberIds: [p.id],
      });
      expect(age(w, p)).toBeGreaterThanOrEqual(22);
      expect(age(w, p)).toBeLessThanOrEqual(70);
      // Their abilities are worked out from who they are until they have a career (see abilities.test.ts).
      expect(p).not.toHaveProperty('abilities');
      expect(p).not.toHaveProperty('flat');
      expect(p).toMatchObject({
        deathDay: null, repIndustry: initialFame(w, p.id), repPublic: 0, isPlayer: false,
        country: 'IT', currency: 'EUR',
      });
      expect(w.persons[p.id]).toBe(p);
    }
    const women = people.filter((p) => p.sex === 'f').length;
    expect(women).toBeGreaterThan(900);
    expect(women).toBeLessThan(1100);
    const ages = people.map((p) => age(w, p));
    expect([Math.min(...ages), Math.max(...ages)]).toEqual([22, 70]);
    expect(new Set(ids(w)).size).toBe(2000);
    expect(Object.keys(w.families)).toHaveLength(2000);
  });

  it('uses what it is given', () => {
    const w = mkWorld(1);
    const birthDay = dayFromIso('1990-05-05');
    const p = createPerson(w, { sex: 'm', birthDay, lastName: 'Agnelli' });
    expect(p).toMatchObject({ sex: 'm', birthDay, lastName: 'Agnelli' });
    expect(w.families[p.familyId]!.name).toBe('Agnelli');
  });

  it('gives a relative the family name, unless told otherwise', () => {
    const w = mkWorld(1);
    const head = createPerson(w, { lastName: 'Agnelli' });
    const families = Object.keys(w.families).length;
    expect(createPerson(w, { familyId: head.familyId })).toMatchObject({
      familyId: head.familyId, lastName: 'Agnelli',
    });
    expect(createPerson(w, { familyId: head.familyId, lastName: 'Elkann' })).toMatchObject({
      familyId: head.familyId, lastName: 'Elkann',
    });
    expect(Object.keys(w.families)).toHaveLength(families);
    expect(() => createPerson(w, { familyId: 9999 })).toThrowError(/9999/);
  });

  it('puts a relative in their place where the family has somebody who came into the world for a great one, with a higher id', () => {
    const w = mkWorld(5), { id, familyId } = bringKin(w, { of: 'house', firstName: 'Nora', lastName: 'Valli', sex: 'f', birthDay: bornYearsAgo(w, 60), familyId: null });
    const child = createPerson(w, { familyId });
    expect(child.id).toBeLessThan(id);
    expect(w.families[familyId]!.memberIds).toEqual([child.id, id]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('counts age in completed years, stopping at death', () => {
    const w = mkWorld(1);
    const p = createPerson(w, { birthDay: dayFromIso('1980-01-02') });
    expect(age(w, p)).toBe(46);
    p.deathDay = w.day;
    w.day = dayFromIso('2040-01-01');
    expect(age(w, p)).toBe(46);
  });
});

describe('stepPeopleYear', () => {
  const deathsInAYear = (years: number) => {
    const w = mkWorld(2);
    for (let i = 0; i < 1000; i++) personAged(w, years);
    return stepPeopleYear(w).length;
  };

  it('spares almost all the young and takes many of the very old', () => {
    expect(deathsInAYear(30)).toBeLessThan(20);
    expect(deathsInAYear(95)).toBeGreaterThan(150);
    expect(deathsInAYear(95)).toBeLessThan(1000);
    expect(deathsInAYear(105)).toBe(1000);
  });

  it('marks the dead and returns their ids in ascending order, once', () => {
    const w = mkWorld(3);
    for (let i = 0; i < 500; i++) personAged(w, 90);
    const died = stepPeopleYear(w);
    expect(died.length).toBeGreaterThan(0);
    expect(died).toEqual([...died].sort((a, b) => a - b));
    for (const p of Object.values(w.persons)) {
      expect(p.deathDay).toBe(died.includes(p.id) ? w.day : null);
    }
    w.day += 365;
    expect(stepPeopleYear(w).filter((id) => died.includes(id))).toEqual([]);
  });

  it('never takes the player', () => {
    const w = mkWorld(4);
    const player = personAged(w, 110, { isPlayer: true });
    const other = personAged(w, 110);
    expect(stepPeopleYear(w)).toEqual([other.id]);
    expect(player.deathDay).toBeNull();
  });
});

describe('settleDeath', () => {
  it('passes everything to the oldest adult of the family', () => {
    const w = mkWorld(5);
    const dead = personAged(w, 80);
    const { familyId } = dead;
    const relative = (years: number, opts: Partial<Person> = {}) =>
      Object.assign(createPerson(w, { familyId, birthDay: bornYearsAgo(w, years) }), opts);
    relative(70, { deathDay: w.day });
    relative(30);
    const heir = relative(55);
    relative(17);
    personAged(w, 60);
    const company = mkCompany(w);
    issueShares(w, company.id, dead.id, 700);
    issueShares(w, company.id, heir.id, 300);
    give(w, dead.id, 5_000);
    give(w, heir.id, 100);
    const before = ids(w);

    die(w, dead);

    expect(newcomers(w, before)).toEqual([]);
    expect([balance(w, dead.id), balance(w, heir.id)]).toEqual([0, 5_100]);
    expect(companiesOf(w, dead.id)).toEqual([]);
    expect(company.shares).toEqual({ [heir.id]: 1000 });
    assertCapTableConsistent(w, company.id);
    expect(totalCash(w)).toBe(0);
  });

  it('creates an adult heir in the family when nobody is left', () => {
    const w = mkWorld(6);
    const dead = personAged(w, 80);
    createPerson(w, { familyId: dead.familyId, birthDay: bornYearsAgo(w, 10) });
    const first = mkCompany(w);
    const second = mkCompany(w);
    issueShares(w, first.id, dead.id, 10);
    issueShares(w, second.id, dead.id, 20);
    give(w, dead.id, 5_000);
    const before = ids(w);

    die(w, dead);

    const [heir, ...others] = newcomers(w, before);
    expect(others).toEqual([]);
    expect(heir).toMatchObject({
      familyId: dead.familyId, lastName: dead.lastName, deathDay: null,
    });
    expect(age(w, heir!)).toBeGreaterThanOrEqual(25);
    expect(age(w, heir!)).toBeLessThanOrEqual(45);
    expect(balance(w, heir!.id)).toBe(5_000);
    expect(balance(w, dead.id)).toBe(0);
    expect(first.shares).toEqual({ [heir!.id]: 10 });
    expect(second.shares).toEqual({ [heir!.id]: 20 });
    expect(companiesOf(w, dead.id)).toEqual([]);
    expect(totalCash(w)).toBe(0);
  });

  it('passes a negative balance on too, leaving the dead with nothing', () => {
    const w = mkWorld(6);
    const dead = personAged(w, 80);
    const heir = createPerson(w, { familyId: dead.familyId });
    transfer(w, dead.id, WORLD, 400, 'living');
    die(w, dead);
    expect([balance(w, dead.id), balance(w, heir.id)]).toEqual([0, -400]);
    expect(totalCash(w)).toBe(0);
  });

  it('lets an heir who already invests keep their own profile', () => {
    const w = mkWorld(6);
    const dead = personAged(w, 80);
    const heir = createPerson(w, { familyId: dead.familyId });
    mkInvestor(w, dead.id, { ticketMin: 1_00 });
    const own = { ...mkInvestor(w, heir.id, { ticketMin: 2_00 }) };
    die(w, dead);
    expect(w.investorProfiles).toEqual({ [heir.id]: own });
  });

  it('leaves the posts of the dead to `leaveAllPosts`, which finds a new CEO for every company they led', () => {
    const w = mkWorld(7);
    const dead = personAged(w, 80);
    const other = personAged(w, 40);
    const led = [mkCompany(w, { ceoId: dead.id }), mkCompany(w, { ceoId: dead.id })];
    const notLed = mkCompany(w, { ceoId: other.id, board: { size: 3, seats: [], chairId: null, chairSinceDay: null, investorRights: [] } });
    notLed.board!.seats.push({ personId: dead.id, kind: 'independent', holderId: null, sinceDay: 0 });
    addRole(w, { personId: dead.id, companyId: notLed.id, kind: 'director', area: null, sinceDay: 0 });
    w.day += 100;

    // By itself it touches no post.
    dead.deathDay = w.day;
    settleDeath(w, dead.id);
    expect(rolesOf(w, dead.id)).toHaveLength(3);
    expect(led.map((c) => c.ceoId)).toEqual([dead.id, dead.id]);
    leaveAllPosts(w, dead.id, 'died');
    expect(notLed.board!.seats).toEqual([]);

    expect(rolesOf(w, dead.id)).toEqual([]);
    expect(Object.hasOwn(w.roles, dead.id)).toBe(false);
    expect(notLed.ceoId).toBe(other.id);
    expect(led[0]!.ceoId).not.toBe(led[1]!.ceoId);
    for (const c of led) {
      const ceo = w.persons[c.ceoId]!;
      expect(ceo.deathDay).toBeNull();
      expect(ceo.familyId).not.toBe(dead.familyId);
      expect(allRoles(w).filter((r) => r.companyId === c.id)).toEqual([
        { personId: ceo.id, companyId: c.id, kind: 'ceo', area: null, sinceDay: w.day },
      ]);
      expect(c.ceoSinceDay).toBe(w.day);
    }
    expect(notLed.ceoSinceDay).toBe(w.day - 100);
    expect(allRoles(w)).toHaveLength(3);
  });

  it('refuses a living or unknown person', () => {
    const w = mkWorld(8);
    const p = createPerson(w);
    expect(() => settleDeath(w, p.id)).toThrowError(/alive/);
    expect(() => settleDeath(w, 9999)).toThrowError(/9999/);
  });

  it('keeps a whole population coherent over 60 years, deterministically', () => {
    const play = () => {
      const w = mkWorld(9);
      const companies = Array.from({ length: 50 }, () => {
        const ceo = createPerson(w);
        const c = mkCompany(w, { ceoId: ceo.id });
        issueShares(w, c.id, ceo.id, 1000);
        give(w, ceo.id, 1_000_000);
        return c;
      });
      for (let year = 0; year < 60; year++) {
        w.day += 365;
        for (const id of stepPeopleYear(w)) {
          settleDeath(w, id);
          leaveAllPosts(w, id, 'died');
        }
        for (const p of Object.values(w.persons)) {
          if (p.deathDay === null) continue;
          expect([balance(w, p.id), companiesOf(w, p.id)]).toEqual([0, []]);
        }
        for (const c of companies) expect(w.persons[c.ceoId]!.deathDay).toBeNull();
      }
      for (const c of companies) assertCapTableConsistent(w, c.id);
      expect(Object.values(w.persons).some((p) => p.deathDay !== null)).toBe(true);
      expect(allRoles(w)).toHaveLength(50);
      expect(totalCash(w)).toBe(0);
      expect(JSON.parse(JSON.stringify(w))).toStrictEqual(asWritten(w));
      return JSON.stringify(w);
    };
    expect(play()).toBe(play());
  });
});

describe('netWorth', () => {
  it('adds cash, private stakes at true value and listed shares at market price', () => {
    const w = mkWorld(10);
    const p = createPerson(w);
    const other = createPerson(w);
    const idea = mkCompany(w, { stage: 'idea' });
    const listed = mkCompany(w, { listed: true, price: 250 });
    issueShares(w, idea.id, p.id, 1);
    issueShares(w, idea.id, other.id, 2);
    issueShares(w, listed.id, p.id, 40);
    issueShares(w, listed.id, other.id, 60);
    give(w, p.id, 1_000);
    const third = Math.round(trueValuation(w, idea) / 3);
    expect(third).toBeGreaterThan(0);
    expect(netWorth(w, p.id)).toBe(1_000 + third + 40 * 250);
  });

  it('is just the cash of someone with no shares', () => {
    const w = mkWorld(10);
    const p = createPerson(w);
    expect(netWorth(w, p.id)).toBe(0);
    give(w, p.id, 123);
    expect(netWorth(w, p.id)).toBe(123);
  });
});
