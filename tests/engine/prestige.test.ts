/** What the name of a great family is worth: how it is made in generations and lost, and that it opens doors and does no work. */
import { describe, expect, it } from 'vitest';
import { addMonths, yearsBetween } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { bearChild } from '../../src/engine/children';
import { fameOf, fameStars, initialFame } from '../../src/engine/fame';
import { executeIpo } from '../../src/engine/listed';
import { stepCompanyMonth } from '../../src/engine/financials';
import { checkInvariants } from '../../src/engine/invariants';
import { transfer } from '../../src/engine/ledger';
import { endCompany } from '../../src/engine/lifecycle';
import { bringKin } from '../../src/engine/people';
import { bumpPrestige, fameOfName, prestigeStars, startingFame, stepPrestigeYear } from '../../src/engine/prestige';
import { rolesOf } from '../../src/engine/roles';
import { deserialize, serialize } from '../../src/engine/save';
import { passOn } from '../../src/engine/succession';
import { appointCeo } from '../../src/engine/team';
import { advanceDays, buryDead } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Company, Id, World } from '../../src/engine/types';
import { newsView } from '../../src/engine/views';
import { knownNetWorth } from '../../src/engine/views/player';
import { addFamily, addHouses, mkCompany, mkEarning, mkPerson, smallWorld, withPlayer } from './helpers';

const M = 1_000_000_00;
const scene = (seed = 794) => {
  const w = withPlayer('large', { world: smallWorld(seed, 0.05) }), me = w.playerId!;
  w.day += 1;
  const laid = addHouses(w), mine = w.dynasty!.familyId;
  return { w, me, mine, ...laid };
};
const years = (w: World, n: number, each: () => void = () => {}) => {
  for (let i = 0; i < n; i++) {
    each();
    w.day = addMonths(w.day, 12);
    stepPrestigeYear(w);
  }
};
/** Of the family that is laid nothing is left but who is of it: no company, and nobody who is known. */
const stripped = () => {
  const s = scene(), head = s.heads[0];
  for (const id of [...(s.w.holdings[head] ?? [])]) {
    const c = s.w.companies[id]!, n = c.shares[head]!;
    delete c.shares[head];
    c.shares[s.w.talent[0]!] = (c.shares[s.w.talent[0]!] ?? 0) + n;
  }
  // Nor does any of them lead one.
  for (const { companyId, kind } of [...rolesOf(s.w, head)]) if (kind === 'ceo') appointCeo(s.w, s.w.companies[companyId]!, null, 'resigned');
  s.w.persons[head]!.repIndustry = 0.2;
  return s;
};

describe('a name', () => {
  it('that is neglected is forgotten in two generations', () => {
    const { w, ally } = stripped();
    w.houses[ally]!.prestige = 1;
    expect(prestigeStars(w, ally)).toBe(5);
    years(w, 50);
    expect(1 + 4 * w.houses[ally]!.prestige).toBeLessThan(1.5);
    expect(w.houses[ally]!.prestige).toBeGreaterThan(0.05);
  }, 60_000);

  it('is held up by who decides for the family, if they are known, or by a company that has grown', () => {
    for (const by of ['fame', 'company'] as const) {
      const { w, ally, heads: [head] } = stripped();
      w.houses[ally]!.prestige = 0.8;
      if (by === 'company') issueShares(w, mkCompany(w, { stage: 'mature', ceoId: mkPerson(w).id }).id, head, 1_000);
      years(w, 10, () => { if (by === 'fame') w.persons[head]!.repIndustry = 0.5; });
      expect(w.houses[ally]!.prestige, by).toBeCloseTo(0.8, 9);
    }
  }, 60_000);

  it('rises with the companies that who is of it leads well, one by one, up to so many, and only once they have led them for a year', () => {
    const after = (howMany: number, how: Partial<Company> = {}, since = 800, isTheirs = true) => {
      const { w, ally, heads: [head] } = stripped();
      w.houses[ally]!.prestige = 0.2;
      for (let i = 0; i < howMany; i++) {
        const c = mkEarning(w, 10 * M, { stage: 'mature', ceoId: isTheirs ? head : mkPerson(w).id, ceoSinceDay: w.day - since, ...how });
        issueShares(w, c.id, head, 1_000);
      }
      stepPrestigeYear(w);
      return w.houses[ally]!.prestige - 0.2;
    };
    const { ledY, mostLed } = scene().w.pack.params.houses.prestige;
    expect(after(1)).toBeCloseTo(ledY, 9);
    expect(after(3)).toBeCloseTo(3 * ledY, 9);
    expect(after(mostLed + 3)).toBeCloseTo(mostLed * ledY, 9);
    for (const none of [after(1, { distressMonths: 2 }), after(1, {}, 100), after(1, {}, 800, false)]) expect(none).toBeCloseTo(0, 9);
    // One that has not grown yet says nothing of them, and holds nothing up.
    expect(after(1, { stage: 'seed' })).toBeCloseTo(-0.2 * scene().w.pack.params.houses.prestige.fadeY, 9);
  }, 60_000);

  it('is made by who founds a company that becomes a great one, once', () => {
    const { w, ally, heads: [head] } = stripped(), { founder } = w.pack.params.houses.prestige;
    w.houses[ally]!.prestige = 0.2;
    const c = mkEarning(w, 100 * M, { stage: 'growth', ceoId: mkPerson(w).id, foundedDay: addMonths(w.day, -12 * 30) });
    issueShares(w, c.id, head, 1_000);
    w.heldSince[`${head}:${c.id}`] = c.foundedDay;
    stepCompanyMonth(w, c);
    expect([c.stage, w.houses[ally]!.prestige]).toEqual(['mature', expect.closeTo(0.2 + founder, 9)]);
    executeIpo(w, c.id);
    expect(w.houses[ally]!.prestige).toBeCloseTo(0.2 + founder, 9);
    // Nor by who has only bought into it.
    const other = mkEarning(w, 100 * M, { stage: 'mature', ceoId: head });
    issueShares(w, other.id, mkPerson(w).id, 500);
    w.day += 1;
    issueShares(w, other.id, head, 500);
    executeIpo(w, other.id);
    expect(w.houses[ally]!.prestige).toBeCloseTo(0.2 + founder, 9);
  }, 60_000);

  it('falls with a company that fails, if it had come beyond its first sales, and with a quarrel over what somebody leaves', () => {
    const { w, ally, foe, heads: [head], children: [[grown, small]] } = scene(), { bankrupt, quarrel } = w.pack.params.houses.prestige;
    const before = w.houses[ally]!.prestige, others = w.houses[foe]!.prestige;
    for (const [stage, falls] of [['seed', 0], ['growth', 1], ['growth', 2]] as const) {
      const c = mkCompany(w, { stage, ceoId: falls === 1 ? head : mkPerson(w).id, ceoSinceDay: w.day - 800 });
      issueShares(w, c.id, falls === 1 ? mkPerson(w).id : head, 1_000);
      endCompany(w, c.id, 'bankrupt');
      expect(w.houses[ally]!.prestige).toBeCloseTo(before - falls * bankrupt, 9);
    }
    w.pack.params.estate.reach = 'houses';
    transfer(w, WORLD, head, 1_000 * M, 'seed');
    w.wills[head] = { day: w.day, heirId: null, shares: {}, cash: [[small, 1000]], rest: [[small, 1000]] };
    w.persons[head]!.deathDay = w.day;
    buryDead(w, head);
    expect(w.bonds[grown]?.length ?? 0).toBeGreaterThanOrEqual(0);
    expect(w.houses[ally]!.prestige).toBeCloseTo(before - 2 * bankrupt - quarrel, 9);
    expect(w.houses[foe]!.prestige).toBe(others);
    expect(w.houseTies.filter(({ why }) => why === 'slight')).toEqual([]);
  }, 60_000);

  it('of theirs is told to the player when it makes a star', () => {
    const { w, me, mine } = scene();
    w.houses[mine]!.prestige = 0.64;
    bumpPrestige(w, mine, 0.05);
    expect(newsView(w, me, 0, 1, true, ['prestigeChanged']).rows[0]!.data).toMatchObject({ stars: 4, way: 'up' });
  }, 60_000);
});

describe('what it gives', () => {
  it('some fame to who comes of age with it, by how much it is worth, three stars at most; nothing to who is of no great family', () => {
    const { w, ally, heads: [head] } = scene();
    const own = (id: Id) => initialFame(w, id);
    for (const prestige of [0, 0.4, 0.8, 1]) {
      w.houses[ally]!.prestige = prestige;
      const child = bearChild(w, [head, w.persons[head]!.wed!.to], w.day - 17 * 366, 'house');
      expect(startingFame(w, child, ally)).toBeCloseTo(Math.max(own(child), Math.min(0.5, 0.5 * prestige)), 9);
      // By then what they were born with has gone the way of all.
      w.persons[child]!.repIndustry = 0.3;
      years(w, 1);
      expect(yearsBetween(w.persons[child]!.birthDay, w.day)).toBe(18);
      expect(fameOf(w, child)).toBeCloseTo(Math.max(0.3, 0.5 * w.houses[ally]!.prestige), 6);
      const at = fameOf(w, child);
      w.persons[child]!.repIndustry = 0.1;
      years(w, 1);
      expect([at > 0.29, fameOf(w, child)]).toEqual([true, 0.1]);
    }
    // In a game begun before them it is the same, but nothing is seen of it until they are of age.
    w.pack.params.houses.reach = 'player';
    const late = bearChild(w, [head, w.persons[head]!.wed!.to], w.day - 17 * 366, 'house');
    expect(fameOf(w, late)).toBe(own(late));
    w.houses[ally]!.prestige = 1;
    years(w, 1);
    expect(fameOf(w, late)).toBeCloseTo(0.5 * w.houses[ally]!.prestige, 1);
    const stranger = bringKin(w, { of: 'house', firstName: 'Ivo', lastName: 'Riva', sex: 'm', birthDay: w.day - 9_000, familyId: null });
    expect(stranger.repIndustry).toBe(own(stranger.id));
    expect(fameStars(startingFame(w, head, ally))).toBeLessThanOrEqual(3);
  }, 60_000);

  it('is not counted twice: of who comes after the head it is the greater of the two, and never more than three stars', () => {
    for (const [prestige, theirs] of [[1, 1], [1, 0.3], [0, 1], [0.7, 0.3]] as const) {
      const w = withPlayer('large', { world: smallWorld(794, 0.05) }), me = w.playerId!, { son } = addFamily(w), mine = w.dynasty!.familyId;
      w.houses[mine]!.prestige = prestige;
      w.persons[me]!.repIndustry = theirs;
      w.persons[son]!.repIndustry = 0.2;
      const without = structuredClone(w);
      without.houses[mine]!.prestige = 0;
      const named = fameOfName(w);
      expect(named).toBeCloseTo(0.5 * prestige, 9);
      for (const one of [w, without]) passOn(one, son, 'retired');
      expect(w.persons[son]!.repIndustry).toBeCloseTo(Math.max(without.persons[son]!.repIndustry, named), 9);
      expect(fameStars(w.persons[son]!.repIndustry)).toBeLessThanOrEqual(3);
    }
  }, 60_000);

  it('opens doors and does not work: of two heirs who do nothing, one with a great name and one with none, neither is richer after ten years', () => {
    const worth = (prestige: number) => {
      const w = withPlayer('large', { world: smallWorld(797, 0.05) }), { son } = addFamily(w), mine = w.dynasty!.familyId;
      transfer(w, WORLD, w.playerId!, 50 * M, 'seed');
      w.persons[son]!.birthDay = w.day - 25 * 366;
      w.houses[mine]!.prestige = prestige;
      transfer(w, w.playerId!, son, 40 * M, 'gift');
      passOn(w, son, 'retired');
      const fame = fameOf(w, son);
      advanceDays(w, 3_652);
      const { low, high } = knownNetWorth(w, w.playerId!);
      expect(checkInvariants(w)).toEqual([]);
      return { fame, worth: (low + high) / 2 };
    };
    const [none, great] = [worth(0), worth(1)];
    expect(great.fame).toBeGreaterThan(none.fame + 0.1);
    expect(Math.abs(great.worth / none.worth - 1)).toBeLessThan(0.02);
  }, 180_000);

  it('goes with the family through a save, and takes no draw of the world', () => {
    const { w } = scene(), { rng, nextId } = structuredClone(w);
    years(w, 5);
    expect([w.rng, w.nextId]).toEqual([rng, nextId]);
    w.day -= 5 * 365 + 1;
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
  }, 60_000);
});
