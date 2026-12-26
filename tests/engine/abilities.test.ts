/** Where the abilities of people come from: family, schooling, inclination and age, in what they can do today and in how far they may go. */
import { describe, expect, it } from 'vitest';
import { abilityOf, averageAbility, bornPotential, originOf, startCareer } from '../../src/engine/abilities';
import type { Abilities } from '../../src/engine/abilities';
import { packColumns } from '../../src/engine/columns';
import { age, createPerson } from '../../src/engine/people';
import { addPlayer } from '../../src/engine/player';
import { addRole } from '../../src/engine/roles';
import { advanceDays } from '../../src/engine/tick';
import { ABILITIES, SCHOOL_LEVELS } from '../../src/engine/types';
import type { Ability, Id, Person, SchoolLevel, World } from '../../src/engine/types';
import { mkCompany, mkWorld, PLAYER, smallWorld } from './helpers';

const YEAR = 365.2425;
const stars = (part: number) => 1 + 4 * part;
const quantile = (xs: number[], q: number) => [...xs].sort((a, b) => a - b)[Math.floor(q * (xs.length - 1))]!;
const mean = (xs: number[]) => xs.reduce((sum, x) => sum + x, 0) / xs.length;
function correlation(xs: number[], ys: number[]): number {
  const [mx, my] = [mean(xs), mean(ys)];
  const sum = (f: (i: number) => number) => xs.reduce((total, _, i) => total + f(i), 0);
  return sum((i) => (xs[i]! - mx) * (ys[i]! - my)) / Math.sqrt(sum((i) => (xs[i]! - mx) ** 2) * sum((i) => (ys[i]! - my) ** 2));
}

/** Somebody of that age with no career, put there without the engine: `n` of them take no time. */
function somebody(w: World, years: number, familyId?: Id): Person {
  const id = w.nextId++;
  return (w.persons[id] = {
    id, firstName: 'Name', lastName: 'Surname', sex: 'f', birthDay: w.day - Math.ceil(years * YEAR) - 2, deathDay: null,
    familyId: familyId ?? w.nextId++, country: 'IT', currency: 'EUR', repIndustry: 0.3, repPublic: 0, isPlayer: false,
  });
}
const five = (w: World, id: Id): Abilities[] => ABILITIES.map((ability) => abilityOf(w, id, ability));

describe('people without a career', () => {
  it('starts the young where the owner\'s table says', () => {
    const w = mkWorld(701);
    const best: Record<SchoolLevel, { now: number[]; max: number[] }> = {
      basic: { now: [], max: [] }, diploma: { now: [], max: [] }, degree: { now: [], max: [] }, top: { now: [], max: [] },
    };
    let oneStarInAll = 0;
    const n = 20_000;
    for (let i = 0; i < n; i++) {
      const { id } = createPerson(w, { firstName: 'Name', lastName: 'Surname', birthDay: w.day - Math.ceil((20 + (i % 6)) * YEAR) - 2 });
      const all = five(w, id);
      const { level } = originOf(w, id)!;
      best[level].now.push(stars(Math.max(...all.map((a) => a.now))));
      best[level].max.push(stars(Math.max(...all.map((a) => a.max))));
      if (all.every(({ now }) => Math.round(stars(now) * 2) / 2 === 1)) oneStarInAll += 1;
    }
    const table: Record<SchoolLevel, { now: [number, number]; max: [number, number] }> = {
      basic: { now: [1, 1.75], max: [2, 3.25] }, diploma: { now: [1.5, 2.5], max: [3, 4] },
      degree: { now: [1.5, 2.5], max: [3, 4] }, top: { now: [2.5, 3.5], max: [4, 5] },
    };
    for (const level of SCHOOL_LEVELS) {
      expect(best[level].now.length / n, level).toBeCloseTo(w.pack.params.abilities.birth.levels[level], 1);
      for (const what of ['now', 'max'] as const) {
        const [least, most] = table[level][what];
        expect(quantile(best[level][what], 0.5), `${level}, ${what}`).toBeGreaterThanOrEqual(least - 0.25);
        expect(quantile(best[level][what], 0.5), `${level}, ${what}`).toBeLessThanOrEqual(most + 0.25);
      }
    }
    expect(oneStarInAll / n).toBeLessThan(0.01);
  }, 60_000);

  it('gives five abilities, and nobody a potential below what they can do', () => {
    const w = mkWorld(702);
    const people = Array.from({ length: 6000 }, (_, i) => five(w, somebody(w, 18 + (i % 75)).id));
    for (const all of people) {
      for (const { now, max } of all) {
        expect(now).toBeGreaterThanOrEqual(0);
        expect(now).toBeLessThanOrEqual(max);
        expect(max).toBeLessThanOrEqual(0.98);
      }
    }
    const sameAge = Array.from({ length: 6000 }, () => five(w, somebody(w, 40).id));
    for (const [a, b] of [[0, 1], [1, 4], [2, 3]] as const) {
      const [first, second] = [a, b].map((k) => sameAge.map((all) => all[k]!.max)) as [number[], number[]];
      expect(correlation(first, second)).toBeGreaterThan(0.25);
      expect(correlation(first, second)).toBeLessThan(0.55);
    }
  });

  it('are on average, in a world that has lived, what neither helps nor holds back a company', () => {
    // By the ages of its people alone, as if none had a career. A world just made is younger: see the report of Task 2.
    // One world alone is up to a hundredth off, either way.
    const present = [701, 702, 703, 704, 705, 706, 707, 708].flatMap((seed) => {
      const w = smallWorld(seed, 0.1);
      expect(averageAbility(w)).toBe(0.44);
      return [30, 15, 15].flatMap((years) => {
        advanceDays(w, Math.floor(years * YEAR));
        return Object.values(w.persons)
          .filter((p) => p.deathDay === null && age(w, p) >= 25 && age(w, p) <= 70)
          .flatMap((p) => {
            const copy = { ...p, abilities: undefined };
            return five({ ...w, persons: { [p.id]: copy } }, p.id).map((a) => a.now);
          });
      });
    });
    expect(present.length).toBeGreaterThan(10_000);
    expect(Math.abs(mean(present) - 0.44)).toBeLessThan(0.01);
  }, 300_000);

  it('five stars are rare', () => {
    const w = mkWorld(703);
    const top = 0.9375;
    const n = 100_000;
    let [potential, reached] = [0, 0];
    for (let i = 0; i < n; i++) {
      const all = five(w, somebody(w, 25 + (i % 46)).id);
      potential += all.filter((a) => a.max >= top).length;
      reached += all.filter((a) => a.now >= top).length;
    }
    // Of the potential they were born with: from 45 what is shown of it narrows towards what they do.
    const atTheTop = Array.from({ length: 2 * n }, () => bornPotential(w, somebody(w, 20).id).filter((x) => x >= top).length);
    const born = atTheTop.reduce((sum, x) => sum + x, 0) / 2;
    const two = atTheTop.filter((x) => x >= 2).length / 2;
    expect(5 * n / born).toBeGreaterThan(80);
    expect(5 * n / born).toBeLessThan(140);
    expect(potential).toBeLessThan(born);
    // About 1 in 550, give or take 25 in so many people.
    expect(two / n).toBeLessThan(1 / 450);
    expect(reached / (5 * n)).toBeLessThan(1 / 500);
    for (let i = 0; i < n; i++) {
      const all = five(w, somebody(w, 18 + (i % 12)).id);
      if (all.some((a) => a.now >= top)) throw new Error('five stars before thirty');
    }
  }, 120_000);

  it('schooling, family and, in a game begun before traits, inclination move both values', () => {
    const w = mkWorld(704);
    w.pack.params.traits.reach = 'player';
    const { birth } = w.pack.params.abilities;
    const p = somebody(w, 24);
    // Far from the ends of the range, where the parts add up as they are.
    birth.sdEach = 0;
    birth.sdFamily = 0;
    const seen = (level: SchoolLevel, field: Ability) => {
      p.schooling = { level, field };
      return Object.fromEntries(ABILITIES.map((a) => [a, abilityOf(w, p.id, a)])) as Record<Ability, Abilities>;
    };
    const field: Ability = originOf(w, p.id)!.inclination === 'finance' ? 'product' : 'finance';
    const other = ABILITIES.find((a) => a !== field && a !== originOf(w, p.id)!.inclination)!;
    // Schooling: every ability, and more the one of the field.
    const [diploma, top] = [seen('diploma', field), seen('top', field)];
    expect(top[other].max - diploma[other].max).toBeCloseTo(birth.general.top - birth.general.diploma, 9);
    expect(top[field].max - diploma[field].max).toBeCloseTo(birth.general.top + birth.field.top - birth.general.diploma - birth.field.diploma, 9);
    for (const a of ABILITIES) expect(top[a].now, a).toBeGreaterThan(diploma[a].now + 0.05);
    const elsewhere = seen('top', other);
    expect(top[field].max - elsewhere[field].max).toBeCloseTo(birth.field.top, 9);
    expect(top[field].now).toBeGreaterThan(elsewhere[field].now);
    // Inclination.
    const { inclination } = originOf(w, p.id)!;
    expect(top[inclination!].max - top[other].max).toBeCloseTo(birth.inclination, 9);
    expect(top[inclination!].now).toBeGreaterThan(top[other].now);
    // Family: the same person, of another family, in every ability by as much.
    birth.sdFamily = 0.075;
    const inFamily = Array.from({ length: 40 }, () => {
      p.familyId = w.nextId++;
      return { all: seen('degree', field), origin: originOf(w, p.id)! };
    }).sort((a, b) => a.all[other].max - b.all[other].max);
    const [poor, gifted] = [inFamily[0]!, inFamily.at(-1)!];
    expect(gifted.origin).toEqual(poor.origin);
    const more = gifted.all[other].max - poor.all[other].max;
    expect(more).toBeGreaterThan(0.1);
    for (const a of ABILITIES) {
      expect(gifted.all[a].max - poor.all[a].max, a).toBeCloseTo(more, 9);
      expect(gifted.all[a].now, a).toBeGreaterThan(poor.all[a].now);
    }
  });

  it('a gifted family gets further in its studies too', () => {
    const w = mkWorld(705);
    const levels = Array.from({ length: 3000 }, () => {
      const family = w.nextId++;
      const members = Array.from({ length: 6 }, () => somebody(w, 30, family));
      return members.map((p) => SCHOOL_LEVELS.indexOf(originOf(w, p.id)!.level));
    });
    expect(correlation(levels.map((l) => l[0]!), levels.map((l) => l[1]!))).toBeGreaterThan(0.05);
  });

  it('have the same gift whatever they choose to study, in a game begun before traits', () => {
    const w = mkWorld(704);
    w.pack.params.traits.reach = 'player';
    for (let i = 0; i < 50; i++) {
      const p = somebody(w, 24);
      const { inclination } = originOf(w, p.id)!;
      for (const field of ABILITIES) {
        p.schooling = { level: 'degree', field };
        expect(originOf(w, p.id)).toEqual({ level: 'degree', field, inclination });
      }
    }
  });

  it('grow into their potential with the years, and what is left of it narrows', () => {
    const w = mkWorld(706);
    const p = somebody(w, 18);
    const at = (years: number) => {
      p.birthDay = w.day - Math.ceil(years * YEAR) - 2;
      return abilityOf(w, p.id, 'commercial');
    };
    const born = bornPotential(w, p.id)[ABILITIES.indexOf('commercial')]!;
    for (const [younger, older] of [[18, 22], [22, 30], [30, 45], [45, 60]] as const) expect(at(older).now).toBeGreaterThan(at(younger).now);
    expect(at(44).max).toBe(born);
    expect(at(55).max).toBeCloseTo(at(55).now + (born - at(55).now) * (1 - w.pack.params.abilities.narrowY) ** 10, 12);
    // Beyond the last age of the table it is the potential times the last part there, less a part of itself a year.
    expect(at(80).now).toBeCloseTo(born * w.pack.params.abilities.byAge.at(-1)![1] * 0.992 ** 10, 12);
    expect(at(80).max).toBeGreaterThan(at(80).now);
  });

  it('a relative of somebody at the top is a little ahead, never half a star on average', () => {
    const w = mkWorld(707);
    const [relatives, strangers]: [number[], number[]] = [[], []];
    for (let i = 0; i < 40_000; i++) {
      const family = w.nextId++;
      const [first, second] = [somebody(w, 40, family), somebody(w, 40, family)];
      const [one, other] = [bornPotential(w, first.id), bornPotential(w, second.id)];
      (Math.max(...one) >= 0.9 ? relatives : strangers).push(mean(other));
    }
    expect(relatives.length).toBeGreaterThan(500);
    const ahead = 4 * (mean(relatives) - mean([...relatives, ...strangers]));
    expect(ahead).toBeGreaterThan(0.05);
    expect(ahead).toBeLessThan(0.5);
  });

  it('takes nothing from the generator and no room in the save', () => {
    const w = mkWorld(708);
    const opts = { firstName: 'Anna', lastName: 'Bruni', sex: 'f', birthDay: w.day - 9000 } as const;
    const rng = { ...w.rng };
    const { id } = createPerson(w, opts);
    five(w, id);
    expect(w.rng).toEqual(rng);
    const { persons } = packColumns(w) as { persons: Record<Id, unknown[]> };
    expect(persons[id]).toHaveLength(12);
  });
});

describe('a career', () => {
  it('says the same before and after writing it down', () => {
    const w = mkWorld(709);
    for (let years = 18; years < 90; years += 3) {
      const { id } = somebody(w, years);
      const before = five(w, id);
      startCareer(w, id);
      five(w, id).forEach(({ now, max }, k) => {
        expect(Math.abs(now - before[k]!.now)).toBeLessThan(1e-4);
        expect(Math.abs(max - before[k]!.max)).toBeLessThan(1e-4);
        expect(now).toBeLessThanOrEqual(max);
      });
      const { persons } = packColumns(w) as { persons: Record<Id, unknown[]> };
      expect(persons[id]).toHaveLength(13);
      expect(JSON.stringify(persons[id]![12]).length + 1).toBeLessThanOrEqual(90);
      // Once, for good: the years that follow are written there by who counts them.
      const written = [...w.persons[id]!.abilities!];
      w.day += 4000;
      startCareer(w, id);
      expect(w.persons[id]!.abilities).toEqual(written);
      w.day -= 4000;
    }
  });

  it('begins with the first post, whatever it is', () => {
    const w = mkWorld(710);
    const people = [somebody(w, 50), somebody(w, 30), somebody(w, 60)] as const;
    const [ceo, finance, director] = people;
    const c = mkCompany(w, { ceoId: ceo.id });
    expect(ceo.abilities).toHaveLength(10);
    addRole(w, { personId: finance.id, companyId: c.id, kind: 'cLevel', area: 'finance', sinceDay: w.day });
    expect(finance.abilities).toHaveLength(10);
    addRole(w, { personId: director.id, companyId: c.id, kind: 'director', area: null, sinceDay: w.day });
    expect(director.abilities).toHaveLength(10);
  });

  it('of nobody is that of somebody average', () => {
    const w = mkWorld(711);
    expect(abilityOf(w, null, 'lead')).toEqual({ now: 0.44, max: 0.44 });
    expect(abilityOf(w, 987_654, 'product')).toEqual({ now: 0.44, max: 0.44 });
  });
});

describe('the player', () => {
  const at = (seed: number, years: number, change?: (w: World) => void) => {
    const w = mkWorld(seed);
    change?.(w);
    const id = addPlayer(w, { ...PLAYER, age: years });
    return { w, id, all: five(w, id) };
  };

  it('starts the same in every world', () => {
    const lead = Array.from({ length: 20 }, (_, i) => at(701 + i, 35).all[0]!);
    for (const one of lead) expect(one).toEqual(lead[0]);
    // The rest is the same too, but for which of the others they are inclined to.
    const rest = Array.from({ length: 20 }, (_, i) => at(701 + i, 35).all.slice(1).map((a) => a.max).sort());
    for (const one of rest) expect(one).toEqual(rest[0]);
    expect(new Set(Array.from({ length: 20 }, (_, i) => originOf(at(701 + i, 35).w, at(701 + i, 35).id)!.inclination)).size).toBeGreaterThan(1);
  });

  it('is good and not yet excellent: about three stars at 35, between two and two and a half at 22', () => {
    const grown = at(701, 35).all[0]!;
    expect(Math.abs(stars(grown.now) - 3)).toBeLessThan(0.3);
    expect(stars(grown.max)).toBeGreaterThan(3.5);
    expect(stars(grown.max)).toBeLessThan(4);
    const young = at(701, 22).all;
    for (const { now } of young) {
      expect(stars(now)).toBeGreaterThan(1.9);
      expect(stars(now)).toBeLessThan(2.6);
    }
    expect(young[0]!.max).toBe(grown.max);
  });

  it('is made by their schooling and their age like everybody else', () => {
    const [poor, rich] = (['basic', 'top'] as const).map((level) => at(701, 25, (w) => (w.pack.params.abilities.player.level = level)).all);
    ABILITIES.forEach((ability, k) => {
      expect(rich![k]!.now, ability).toBeGreaterThan(poor![k]!.now);
      expect(rich![k]!.max, ability).toBeGreaterThan(poor![k]!.max);
      expect(at(701, 60).all[k]!.now, ability).toBeGreaterThan(at(701, 25).all[k]!.now);
      expect(at(701, 60).all[k]!.max, ability).toBeLessThan(at(701, 25).all[k]!.max);
    });
  });
});

describe('a game where abilities do not grow', () => {
  const old = (seed: number) => {
    const w = mkWorld(seed);
    Object.assign(w.pack.params.abilities, { grows: false, centre: 0.5 });
    return w;
  };

  it('gives new people one ability for all five, drawn as it always was, and no more to come', () => {
    const w = old(712);
    const opts = { firstName: 'Anna', lastName: 'Bruni', sex: 'f', birthDay: w.day - 9000 } as const;
    const ids = Array.from({ length: 500 }, () => createPerson(w, opts).id);
    const values = ids.map((id) => w.persons[id]!.flat!);
    expect(Math.abs(mean(values) - 0.5)).toBeLessThan(0.03);
    expect(Math.min(...values)).toBeLessThan(0.2);
    for (const [i, id] of ids.entries()) {
      for (const one of five(w, id)) expect(one).toEqual({ now: values[i], max: values[i] });
      expect(originOf(w, id)).toBeNull();
      startCareer(w, id);
      expect(w.persons[id]!.abilities).toBeUndefined();
    }
    w.day += 30 * 365;
    expect(abilityOf(w, ids[0]!, 'finance').now).toBe(values[0]);
  });

  it('and the player that of somebody average, without a draw', () => {
    const w = old(713);
    const rng = { ...w.rng };
    const id = addPlayer(w, PLAYER);
    expect(w.rng).toEqual(rng);
    expect(w.persons[id]).toMatchObject({ flat: 0.5 });
    expect(w.persons[id]!.schooling).toBeUndefined();
    expect(five(w, id)).toEqual(ABILITIES.map(() => ({ now: 0.5, max: 0.5 })));
  });
});
