/** What the player and who lives with them feel, how they are looked after, and how it ends: never without a sign, as often as for anybody, and with nothing that tells it before. */
import { describe, expect, it } from 'vitest';
import { addMonths, yearsBetween } from '../../src/engine/calendar';
import { setExtra } from '../../src/engine/columns';
import { careCostM, endIn, healthAttention, ownsDeath, stepHealthMonth, waitsForCare } from '../../src/engine/health';
import { beginWedding, endWedding, familyAsks, livingCosts } from '../../src/engine/household';
import { checkInvariants } from '../../src/engine/invariants';
import { kinOf } from '../../src/engine/kin';
import { transfer } from '../../src/engine/ledger';
import { bringKin, yearlyMortality } from '../../src/engine/people';
import { applyCommand } from '../../src/engine/player';
import { attentionOf } from '../../src/engine/roles';
import { deserialize, serialize } from '../../src/engine/save';
import { advanceDay, advanceDays } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Care, Day, Id, World } from '../../src/engine/types';
import { familyView, headerView, personView } from '../../src/engine/views';
import { mkWorld, smallWorld, withPlayer } from './helpers';

function quietWorld(seed: number): World {
  const base = mkWorld(seed);
  for (const sector of base.pack.sectors) sector.foundingRate = 0;
  const w = withPlayer('medium', { world: base });
  transfer(w, WORLD, w.playerId!, 100_000_000_000_00, 'seed');
  return w;
}
const born = (w: World, age: number, kin?: { parents: Id[] }): Id => bringKin(w, {
  firstName: 'Bruno', lastName: 'Costa', sex: 'm', birthDay: w.day - Math.ceil(age * 365.2425) - 3, familyId: null, ...(kin !== undefined && { kin: { parents: kin.parents, partners: [], children: [] } }),
}).id;

interface Life { id: Id; from: Day; died: Day; age: number; signs: { serious: Day; last: Day } }
/** Whole lives, one after the other, of who the player marries at thirty: month by month, with that care whenever there is one to choose. */
function lives(w: World, howMany: number, care: Care = 0): Life[] {
  const me = w.playerId!;
  const found: Life[] = [];
  const start = w.day;
  for (let n = 0; n < howMany; n++) {
    w.day = start;
    const id = born(w, 30);
    beginWedding(w, me, id, { jointWorth: 0, warmth: 50 });
    let serious = 0;
    let dead = false;
    while (!dead) {
      w.day = addMonths(w.day, 1);
      dead = stepHealthMonth(w).includes(id);
      for (const ill of w.persons[id]!.ills ?? []) {
        if (ill.id === 'serious') {
          serious = ill.since;
          ill.care = care;
        }
      }
      w.news = [];
      w.playerNewsCount = 0;
    }
    const last = w.persons[id]!.ills!.find((ill) => ill.id === 'lastStretch')!.since;
    found.push({ id, from: start, died: w.day, age: yearsBetween(w.persons[id]!.birthDay, w.day), signs: { serious, last } });
    endWedding(w, me, 'died');
    setExtra(w.persons[me]!, 'kin', { ...kinOf(w, me), partners: [] });
  }
  w.day = start;
  return found;
}
const mean = (all: number[]) => all.reduce((sum, x) => sum + x, 0) / all.length;

describe('how it ends', () => {
  const w = quietWorld(31);
  const all = lives(w, 250);

  it('nobody is taken without a sign: half a year before, and two months for who is ninety', () => {
    for (const { died, age, signs } of all) {
      expect(died - signs.serious).toBeGreaterThanOrEqual(age >= 90 ? 60 : 180);
      expect(signs.last).toBeGreaterThan(signs.serious);
      expect(died).toBeGreaterThan(signs.last);
    }
  });

  it('the day is that of their first month, as drawn from the table: the signs neither bring it nearer nor put it off', () => {
    let same = 0;
    for (const { id, from, died } of all) {
      const months = Array.from({ length: 12 * 80 }, (_, k) => addMonths(from, k + 1));
      // Of who has just come nobody can have been ill long enough before.
      const first = months.find((day, k) => {
        const end = endIn(w, id, day);
        return end !== null && k + 1 > end.serious + end.last;
      });
      if (first === died) same++;
    }
    expect(same / all.length).toBeGreaterThan(0.97);
  });

  it('and the months are those of the table: a hundred thousand people of each age, within a few in a hundred', () => {
    const id = all[0]!.id;
    const person = w.persons[id]!;
    for (const [age, months] of [[50, 72], [60, 30], [70, 12], [80, 6], [90, 3], [100, 3]] as const) {
      const days = Array.from({ length: months }, (_, k) => addMonths(person.birthDay, 12 * age + 1 + k));
      const people = 100_000;
      let hits = 0;
      for (let n = 0; n < people; n++) {
        // Another person each time, of the same age: all is drawn from the id.
        w.persons[1_000_000 + n] = person;
        for (const day of days) if (endIn(w, 1_000_000 + n, day) !== null) hits++;
        delete w.persons[1_000_000 + n];
      }
      const yearly = 1 - (1 - hits / (months * people)) ** 12;
      const off = Math.abs(yearly / yearlyMortality(w, age) - 1);
      expect(off, `${age}: ${yearly}`).toBeLessThan(0.07);
    }
  }, 90_000);

  it('the best care gives months, not decades: between half a year and two', () => {
    const [plain, best] = [lives(quietWorld(32), 250), lives(quietWorld(32), 250, 2)];
    // The same people, the same draws: only care is different.
    const gained = mean(best.map(({ died }, i) => died - plain[i]!.died)) / 365.2425;
    expect(gained).toBeGreaterThan(0.5);
    expect(gained).toBeLessThan(2.5);
    expect(best.every(({ died }, i) => died >= plain[i]!.died)).toBe(true);
  }, 60_000);

  it('the player heals each time, however old, and is not ill all the time', () => {
    const w2 = quietWorld(33);
    const me = w2.playerId!;
    w2.persons[me]!.birthDay -= 90 * 366;
    let ill = 0;
    for (let month = 0; month < 600; month++) {
      w2.day = addMonths(w2.day, 1);
      expect(stepHealthMonth(w2)).toEqual([]);
      const ids = (w2.persons[me]!.ills ?? []).map(({ id }) => id);
      expect(ids).not.toContain('lastStretch');
      if (ids.includes('serious')) ill++;
    }
    expect(ill).toBeGreaterThan(10);
    expect(ill / 600).toBeLessThan(0.5);
    expect(w2.persons[me]!.ills!.filter(({ id }) => id === 'ailment')).toHaveLength(2);
  });
});

describe('what is felt meanwhile', () => {
  it('who has more to do than anybody can for a year is tired, until they slow down', () => {
    const w = quietWorld(34);
    const me = w.playerId!;
    w.pack.params.health.conditions.mild.perYear = 0;
    w.player!.lifeBusy = [{ points: 100, until: w.day + 700, defId: null, personId: null }, { points: 10, until: w.day + 700, defId: null, personId: null }];
    for (let i = 0; i < 11; i++) {
      w.day = addMonths(w.day, 1);
      stepHealthMonth(w);
    }
    expect(w.persons[me]!.ills).toBeUndefined();
    w.day = addMonths(w.day, 1);
    stepHealthMonth(w);
    expect(w.persons[me]!.ills).toEqual([{ id: 'tired', since: w.day, until: null, care: 0 }]);
    expect(w.player!.strain).toEqual({ inARow: 12, inAll: 12 });
    expect([healthAttention(w, me), attentionOf(w, me)]).toEqual([5, 115]);
    // Being tired is not what makes them go on being so.
    w.player!.lifeBusy.pop();
    w.day = addMonths(w.day, 1);
    stepHealthMonth(w);
    expect(w.persons[me]!.ills).toBeUndefined();
    expect(w.player!.strain).toEqual({ inARow: 0, inAll: 12 });
    expect(w.news.filter(({ kind }) => kind === 'healthChanged').map(({ data }) => [data.condition, data.how, data.mine])).toEqual([['tired', 'began', 1], ['tired', 'over', 1]]);
  });

  const withIllSpouse = () => {
    const w = quietWorld(35);
    const spouse = born(w, 50);
    beginWedding(w, w.playerId!, spouse, { jointWorth: 0, warmth: 50 });
    setExtra(w.persons[spouse]!, 'ills', [{ id: 'serious', since: w.day, until: addMonths(w.day, 8), care: 0 }]);
    return { w, spouse, me: w.playerId! };
  };

  it('the care is asked for a month, chosen, paid each month, and changed', () => {
    const { w, spouse, me } = withIllSpouse();
    expect(familyAsks(w)).toEqual([{ kind: 'care', personId: spouse, since: w.day, until: addMonths(w.day, 1) }]);
    expect(applyCommand(w, { c: 'chooseCare', personId: spouse, care: 1, costM: 2 })).toEqual({ ok: false, error: 'termsChanged' });
    expect(applyCommand(w, { c: 'chooseCare', personId: me, care: 1, costM: 3_000_00 })).toEqual({ ok: false, error: 'notFound' });
    expect(applyCommand(w, { c: 'chooseCare', personId: kinOf(w, me).parents[0]!, care: 1, costM: 3_000_00 })).toEqual({ ok: false, error: 'notYours' });
    expect(applyCommand(w, { c: 'chooseCare', personId: spouse, care: 3 as Care, costM: 0 })).toEqual({ ok: false, error: 'notAllowed' });
    expect(careCostM(w)).toBe(0);
    expect(applyCommand(w, { c: 'chooseCare', personId: spouse, care: 1, costM: 3_000_00 })).toEqual({ ok: true });
    expect([careCostM(w), livingCosts(w).care, waitsForCare(w)]).toEqual([3_000_00, 3_000_00, []]);
    expect(applyCommand(w, { c: 'chooseCare', personId: spouse, care: 1, costM: 3_000_00 })).toEqual({ ok: false, error: 'alreadySo' });
    transfer(w, me, WORLD, 100_000_000_000_00, 'living');
    transfer(w, me, WORLD, w.cash[me]! - 100, 'living');
    expect(applyCommand(w, { c: 'chooseCare', personId: spouse, care: 2, costM: 15_000_00 })).toEqual({ ok: false, error: 'insufficientCash' });
    // Ordinary care may be a choice too, and then it is not asked again.
    expect(applyCommand(w, { c: 'chooseCare', personId: spouse, care: 0, costM: 0 })).toEqual({ ok: true });
    expect(familyAsks(w)).toEqual([]);
    expect(checkInvariants(w)).toEqual([]);
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
  });

  it('nobody can tell from what is shown who will heal: two worlds, one of each, are the same until the day', () => {
    // The same illness, of the same length; in one a month to come falls on them.
    const { w, spouse, me } = withIllSpouse();
    const other = structuredClone(w);
    other.persons[spouse]!.ills![0]!.until = addMonths(w.day, 17);
    const seen = (world: World) => JSON.stringify([familyView(world, me), personView(world, me, spouse), headerView(world, me)]);
    expect(seen(other)).toBe(seen(w));
    expect(seen(w)).not.toMatch(/until"/);
  });
});

describe('who lives apart', () => {
  it('in a new game a parent is seriously ill before they die, half a year before; and now and then heals', () => {
    let [died, healed] = [0, 0];
    for (let seed = 1; seed <= 40; seed++) {
      const w = quietWorld(400 + seed);
      const [mother, father] = kinOf(w, w.playerId!).parents as [Id, Id];
      for (const id of [mother, father]) if (w.persons[id] !== undefined) w.persons[id]!.birthDay = w.day - 82 * 366;
      const ill = new Map<Id, Day>();
      for (let i = 0; i < 6 * 366; i++) {
        advanceDay(w);
        for (const id of [mother, father]) {
          const since = w.persons[id]?.ills?.find((one) => one.id === 'serious')?.since;
          if (since !== undefined) ill.set(id, since);
          else if (ill.has(id) && w.persons[id] !== undefined) {
            healed++;
            ill.delete(id);
          }
          if (w.past[id]?.deathDay !== w.day) continue;
          died++;
          expect(w.day - ill.get(id)!).toBeGreaterThanOrEqual(180);
        }
      }
    }
    expect(died).toBeGreaterThan(15);
    expect(healed).toBeGreaterThan(5);
  }, 60_000);

  it('in a game begun before there is none, and they die on the day they would have', () => {
    const run = (reach: 'world' | 'player') => {
      const w = quietWorld(441);
      w.pack.params.dynasty.reach = reach;
      const parents = kinOf(w, w.playerId!).parents;
      for (const id of parents) if (w.persons[id] !== undefined) w.persons[id]!.birthDay = w.day - 84 * 366;
      let signs = 0;
      for (let i = 0; i < 12 * 366; i++) {
        advanceDay(w);
        signs += parents.filter((id) => w.persons[id]?.ills !== undefined).length;
      }
      return { days: parents.map((id) => w.past[id]?.deathDay), signs };
    };
    const [now, before] = [run('world'), run('player')];
    expect(now.days).toEqual(before.days);
    expect(before.signs).toBe(0);
    expect(now.signs).toBeGreaterThan(0);
  });
});

describe('the rest', () => {
  it('goes on the same whatever happens at home: a spouse from the world takes their draw, and it is thrown away', () => {
    const [plain, wed] = [false, true].map((isWed) => {
      const w = withPlayer('medium', { world: smallWorld(773, 0.02) });
      const old = Object.values(w.persons).filter((p) => p.kin === undefined && w.roles[p.id] === undefined && w.holdings[p.id] === undefined && w.investorProfiles[p.id] === undefined && !w.talent.includes(p.id));
      const { id } = old[0]!;
      w.persons[id]!.birthDay = w.day - 95 * 366;
      if (isWed) beginWedding(w, w.playerId!, id, { jointWorth: 0, warmth: 60 });
      expect(ownsDeath(w, id)).toBe(isWed);
      // Until the first 1 January on which one of the two is no more there.
      advanceDays(w, 366);
      return { w, id };
    });
    expect(wed!.w.rng).toEqual(plain!.w.rng);
    expect(JSON.stringify(wed!.w.companies)).toBe(JSON.stringify(plain!.w.companies));
  });

  it('is the same after a reload at each step', () => {
    const start = quietWorld(36);
    beginWedding(start, start.playerId!, born(start, 93), { jointWorth: 0, warmth: 50 });
    let again = structuredClone(start);
    for (let i = 0; i < 90; i++) {
      advanceDays(start, 31);
      advanceDays(again, 31);
      again = deserialize(serialize(again));
      expect(JSON.stringify(again)).toBe(JSON.stringify(start));
    }
    expect(Object.values(start.past).some(({ firstName }) => firstName === 'Bruno')).toBe(true);
  }, 60_000);
});
