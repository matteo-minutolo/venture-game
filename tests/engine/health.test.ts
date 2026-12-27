/** What the player and who lives with them feel, how they are looked after, and how it ends: never without a sign, as often as for anybody, and with nothing that tells it before. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { addMonths, monthsBetween, yearsBetween } from '../../src/engine/calendar';
import { setExtra } from '../../src/engine/columns';
import { careCostM, endIn, healthAttention, ownsDeath, PLAYED, stepHealthMonth, waitsForCare } from '../../src/engine/health';
import { beginWedding, endWedding, familyAsks, livingCosts } from '../../src/engine/household';
import { checkInvariants } from '../../src/engine/invariants';
import { kinOf } from '../../src/engine/kin';
import { transfer } from '../../src/engine/ledger';
import { bringKin, yearlyMortality } from '../../src/engine/people';
import { applyCommand } from '../../src/engine/player';
import { attentionOf } from '../../src/engine/roles';
import { deserialize, serialize } from '../../src/engine/save';
import { passOn } from '../../src/engine/succession';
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
    beginWedding(w, me, id, { ownWorth: 0, warmth: 50 });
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

  it('no illness is longer than the longest that heals: the months tell nobody how it ends', () => {
    const w2 = quietWorld(37);
    const me = w2.playerId!;
    const start = w2.day;
    const months = { healed: [] as number[], last: [] as number[] };
    for (let n = 0; n < 120; n++) {
      w2.day = start;
      const id = born(w2, 72);
      beginWedding(w2, me, id, { ownWorth: 0, warmth: 50 });
      let since: Day | undefined;
      for (let dead = false; !dead;) {
        w2.day = addMonths(w2.day, 1);
        dead = stepHealthMonth(w2).includes(id);
        const ills = w2.persons[id]!.ills ?? [];
        const now = ills.find((ill) => ill.id === 'serious')?.since;
        if (since !== undefined && now !== since) (ills.some((ill) => ill.id === 'lastStretch') ? months.last : months.healed).push(monthsBetween(since, w2.day));
        since = now;
        w2.news = [];
        w2.playerNewsCount = 0;
      }
      endWedding(w2, me, 'died');
      setExtra(w2.persons[me]!, 'kin', { ...kinOf(w2, me), partners: [] });
    }
    expect([months.healed.length > 60, months.last.length > 110]).toEqual([true, true]);
    expect(Math.max(...months.healed)).toBeLessThanOrEqual(18);
    expect(Math.max(...months.last)).toBeLessThanOrEqual(18);
  }, 60_000);

  it('of who lives with the player every month of care counts: each more saves more, and never fewer', () => {
    /** The first illness of each, with the best care in the months that `cares` says; who of them came to the last stretch. */
    const taken = (cares: (month: number, isLast: boolean) => boolean) => {
      const w2 = quietWorld(38);
      // Many die, and care saves many: it is the way it counts that is looked at.
      w2.pack.params.model.mortality = [{ fromAge: 0, probability: 0.7 }];
      w2.pack.params.health.care[2].last = 0.2;
      const me = w2.playerId!;
      const start = w2.day;
      const found = new Set<number>();
      for (let n = 0; n < 400; n++) {
        w2.day = start;
        const id = born(w2, 78);
        beginWedding(w2, me, id, { ownWorth: 0, warmth: 50 });
        setExtra(w2.persons[id]!, 'ills', [{ id: 'serious', since: w2.day, until: addMonths(w2.day, 12), care: 0 }]);
        // As if a month to come, four after that, had fallen on them.
        for (let month = 1; month <= 12; month++) {
          w2.persons[id]!.ills!.find((ill) => ill.id === 'serious')!.care = cares(month, month === 12) ? 2 : 0;
          w2.day = addMonths(w2.day, 1);
          stepHealthMonth(w2);
          if (w2.persons[id]!.ills?.some((ill) => ill.id === 'serious') !== true) break;
        }
        if (w2.persons[id]!.ills?.some((ill) => ill.id === 'lastStretch') === true) found.add(n);
        endWedding(w2, me, 'died');
        setExtra(w2.persons[me]!, 'kin', { ...kinOf(w2, me), partners: [] });
        w2.news = [];
        w2.playerNewsCount = 0;
      }
      return found;
    };
    const [none, lastOnly, half, all] = [taken(() => false), taken((_, isLast) => isLast), taken((month) => month <= 6), taken(() => true)];
    for (const [fewer, more] of [[none, lastOnly], [lastOnly, half], [half, all]] as const) for (const n of more) expect(fewer.has(n)).toBe(true);
    expect(none.size).toBeGreaterThan(40);
    // One month in twelve is worth a twelfth: hardly anything.
    expect(lastOnly.size / none.size).toBeGreaterThan(0.8);
    expect(half.size / none.size).toBeCloseTo(0.6, 0);
    expect([half.size < lastOnly.size, all.size < half.size]).toEqual([true, true]);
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

describe('who is played, once they may die', () => {
  beforeEach(() => void (PLAYED.mayDie = true));
  afterEach(() => void (PLAYED.mayDie = false));

  /** Whole lives of the player from thirty on, each with the draws of another seed. */
  function played(howMany: number, care: Care = 0, from = 30): (Life & { felt: number })[] {
    const w = quietWorld(41), me = w.playerId!, start = w.day;
    return Array.from({ length: howMany }, (_, n) => {
      Object.assign(w, { day: start, seed: 5_000 + n, news: [], playerNewsCount: 0 });
      w.persons[me]!.birthDay = start - Math.ceil(from * 365.2425) - 3;
      setExtra(w.persons[me]!, 'ills', undefined);
      w.player!.lifeBusy = [{ points: 60, until: 9_999_999, defId: null, personId: null }];
      let [serious, last, felt] = [0, 0, 0];
      for (let isDead = false; !isDead;) {
        w.day = addMonths(w.day, 1);
        w.player!.strain = { inARow: 0, inAll: 0 };
        isDead = stepHealthMonth(w).includes(me);
        w.persons[me]!.deathDay = null;
        for (const ill of w.persons[me]!.ills ?? []) {
          if (ill.id === 'serious') [serious, ill.care, felt] = [ill.since, care, felt + 1];
          if (ill.id === 'lastStretch') last = ill.since;
        }
        Object.assign(w, { news: [], playerNewsCount: 0 });
      }
      return { id: me, from: start, died: w.day, age: yearsBetween(w.persons[me]!.birthDay, w.day), signs: { serious, last }, felt };
    });
  }

  it.each([0, 1, 2] as const)('nobody is taken without a sign, whatever care they have had: %d', (care) => {
    for (const { died, age, signs } of played(250, care)) {
      expect(died - signs.serious).toBeGreaterThanOrEqual(age >= 90 ? 58 : 180);
      expect(signs.last).toBeGreaterThan(signs.serious);
      expect(died).toBeGreaterThan(signs.last);
    }
  }, 60_000);

  it('they live as long as anybody, and care gives months and not decades', () => {
    const [plain, best] = [played(250), played(250, 2)], others = lives(quietWorld(42), 250);
    expect(Math.abs(mean(plain.map(({ age }) => age)) - mean(others.map(({ age }) => age)))).toBeLessThan(2.5);
    const gained = mean(best.map(({ died }, i) => died - plain[i]!.died)) / 365.2425;
    expect(gained).toBeGreaterThan(0.4);
    expect(gained).toBeLessThan(3);
    // But for a few who, healed sooner, are free to fall ill again.
    expect(best.filter(({ died }, i) => died >= plain[i]!.died).length / best.length).toBeGreaterThan(0.95);
  }, 60_000);

  it('who has years promised is not seriously ill in them, however old; and is as anybody after', () => {
    for (let seed = 0; seed < 40; seed++) {
      const w = quietWorld(43), me = w.playerId!;
      w.seed = 9_000 + seed;
      w.persons[me]!.birthDay = w.day - 160 * 366;
      w.dynasty!.grace = { until: addMonths(w.day, 60) };
      setExtra(w.persons[me]!, 'ills', [{ id: 'serious', since: w.day, until: addMonths(w.day, 3), care: 0 }]);
      let months = 0;
      for (let isDead = false; !isDead; months++) {
        w.day = addMonths(w.day, 1);
        isDead = stepHealthMonth(w).includes(me);
        const ids = (w.persons[me]!.ills ?? []).map(({ id }) => id);
        if (months >= 3 && months < 59) expect(ids.filter((id) => id === 'serious' || id === 'lastStretch')).toEqual([]);
      }
      expect(months).toBeGreaterThanOrEqual(62);
      expect(months).toBeLessThan(75);
    }
  }, 60_000);

  it('what had begun when they left everything goes on to its end, though they are played no more', () => {
    const w = quietWorld(44), me = w.playerId!, heir = born(w, 40, { parents: [me] });
    setExtra(w.persons[me]!, 'kin', { ...kinOf(w, me), children: [heir] });
    setExtra(w.persons[me]!, 'ills', [{ id: 'lastStretch', since: w.day - 40, until: addMonths(w.day, 2), care: 0 }]);
    w.persons[me]!.birthDay = w.day - 70 * 366;
    passOn(w, heir, 'retired');
    expect(ownsDeath(w, me)).toBe(true);
    advanceDays(w, addMonths(w.day, 2) - w.day);
    expect([w.persons[me], w.past[me]?.deathDay]).toEqual([undefined, w.day]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('it is said that care gives both, and never when it ends', () => {
    const w = quietWorld(45), me = w.playerId!;
    setExtra(w.persons[me]!, 'ills', [{ id: 'serious', since: w.day, until: addMonths(w.day, 8), care: 0 }]);
    const text = JSON.stringify(familyView(w, me)!.health);
    expect(text).toContain('"buys":"both"');
    expect(text).not.toContain('until');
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
    beginWedding(w, w.playerId!, spouse, { ownWorth: 0, warmth: 50 });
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

  it('of the player care buys time: they heal sooner and have back part of their attention; and slowing down does it for nothing', () => {
    const run = (care: Care, points: number) => {
      const w = quietWorld(39);
      const me = w.playerId!;
      w.pack.params.health.conditions.mild.perYear = 0;
      w.player!.lifeBusy = points === 0 ? [] : [{ points, until: w.day + 900, defId: null, personId: null }];
      setExtra(w.persons[me]!, 'ills', [{ id: 'serious', since: w.day, until: addMonths(w.day, 12), care: 0 }]);
      const from = w.day;
      expect(applyCommand(w, { c: 'chooseCare', personId: me, care, costM: w.pack.params.health.care[care].costM })).toEqual({ ok: true });
      const taken = healthAttention(w, me);
      while (w.persons[me]!.ills !== undefined) {
        w.day = addMonths(w.day, 1);
        stepHealthMonth(w);
      }
      return { months: monthsBetween(from, w.day), taken };
    };
    expect([run(0, 60), run(1, 60), run(2, 60)]).toEqual([{ months: 12, taken: 20 }, { months: 9, taken: 15 }, { months: 7, taken: 10 }]);
    expect(run(0, 40).months).toBe(10);
    expect(run(2, 0).months).toBe(6);
  });

  it('for the last stretch nothing is sold: no choice, no cost, whatever was paid before', () => {
    const { w, spouse, me } = withIllSpouse();
    setExtra(w.persons[spouse]!, 'ills', [{ id: 'lastStretch', since: w.day, until: addMonths(w.day, 3), care: 0 }]);
    expect(applyCommand(w, { c: 'chooseCare', personId: spouse, care: 2, costM: 15_000_00 })).toEqual({ ok: false, error: 'notFound' });
    expect([familyAsks(w), careCostM(w)]).toEqual([[], 0]);
    expect(familyView(w, me)!.health).toMatchObject([{ person: { id: spouse }, conditions: [{ condition: 'lastStretch', care: null, rest: null }] }]);
  });

  it('what care buys is said, to the player and of the others', () => {
    const { w, me } = withIllSpouse();
    setExtra(w.persons[me]!, 'ills', [{ id: 'serious', since: w.day, until: addMonths(w.day, 8), care: 0 }]);
    const { health } = familyView(w, me)!;
    expect(health.map(({ conditions: [one] }) => [one!.care!.buys, one!.care!.attention, one!.rest])).toEqual([['time', [20, 15, 10], { upTo: 40, isResting: true }], ['odds', null, null]]);
  });

  it('whoever leaves the player while so ill goes on being so, at their own expense, to the end', () => {
    const { w, spouse, me } = withIllSpouse();
    setExtra(w.persons[spouse]!, 'ills', [{ id: 'lastStretch', since: w.day, until: addMonths(w.day, 3), care: 0 }]);
    endWedding(w, me, 'parted');
    expect([w.persons[spouse]!.ills?.length, careCostM(w), ownsDeath(w, spouse)]).toEqual([1, 0, true]);
    advanceDays(w, 100);
    expect(w.persons[spouse]).toBeUndefined();
    expect(w.past[spouse]).toBeDefined();
    expect(checkInvariants(w)).toEqual([]);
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
      if (isWed) beginWedding(w, w.playerId!, id, { ownWorth: 0, warmth: 60 });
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
    beginWedding(start, start.playerId!, born(start, 93), { ownWorth: 0, warmth: 50 });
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
