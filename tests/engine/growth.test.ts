/** How abilities grow with work and with successes that are real, and how they fade with age. */
import { describe, expect, it } from 'vitest';
import { abilityOf, learn, raisePotential, stepAbilitiesYear } from '../../src/engine/abilities';
import { leaveSeat, setChair } from '../../src/engine/board';
import { addMonths, dayFromIso } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { checkInvariants } from '../../src/engine/invariants';
import { transfer } from '../../src/engine/ledger';
import { endCompany } from '../../src/engine/lifecycle';
import { executeIpo, tradeListed } from '../../src/engine/listed';
import { executeAcquisition } from '../../src/engine/mna';
import { sellPrivate } from '../../src/engine/playerBooks';
import { addRole, clearCompanyRoles, removeRole, stepExperienceYear } from '../../src/engine/roles';
import { deserialize, serialize } from '../../src/engine/save';
import { stepSuccessYear } from '../../src/engine/success';
import { advanceDays } from '../../src/engine/tick';
import { ABILITIES, PUBLIC, WORLD } from '../../src/engine/types';
import type { Ability, Cents, Company, ExecArea, Id, MonthPoint, World } from '../../src/engine/types';
import { mkBoard, mkCompany, mkFund, mkPerson, mkWorld, smallWorld, withPlayer } from './helpers';

const NEW_YEAR = dayFromIso('2028-01-01');
/** Somebody who can do 0.4 in everything and may come to 0.8. */
const rising = (w: World, now = 0.4, max = 0.8, birth = '1995-06-01') =>
  mkPerson(w, { birthDay: dayFromIso(birth), abilities: [...ABILITIES.map(() => now), ...ABILITIES.map(() => max)] });
const nowOf = (w: World, id: Id, ability: Ability = 'lead') => abilityOf(w, id, ability).now;
const maxOf = (w: World, id: Id, ability: Ability = 'lead') => abilityOf(w, id, ability).max;
const all = (w: World, id: Id) => [...w.persons[id]!.abilities!];
const AREAS: ExecArea[] = ['finance', 'operations', 'commercial', 'product'];

/** Fills the four posts, so that the CEO covers none. */
function fill(w: World, c: Company): Id[] {
  return AREAS.map((area) => {
    const { id } = rising(w);
    c.execs[area] = { personId: id, sinceDay: c.ceoSinceDay, salaryM: 0 };
    addRole(w, { personId: id, companyId: c.id, kind: 'cLevel', area, sinceDay: c.ceoSinceDay });
    return id;
  });
}

/** Somebody who chairs, or only sits on, that many boards, and leads a company too if asked. */
function onBoards(w: World, id: Id, n: number, o: { chairs?: boolean; stage?: Company['stage'] } = {}): Company[] {
  return Array.from({ length: n }, () => {
    const c = mkCompany(w, { ceoId: rising(w).id, stage: o.stage ?? 'growth' });
    mkBoard(w, c, [id], o.chairs === true ? id : undefined);
    return c;
  });
}

/** From 1 January 2027 to the next, all that a year teaches. */
function yearAtWork(w: World): void {
  w.day = NEW_YEAR;
  stepExperienceYear(w);
}

describe('experience', () => {
  it('closes a tenth of the distance in a year at the head of a company', () => {
    const w = mkWorld(1);
    const boss = rising(w).id;
    const [finance] = fill(w, mkCompany(w, { ceoId: boss, stage: 'growth' })) as [Id];
    yearAtWork(w);
    expect(nowOf(w, boss)).toBeCloseTo(0.44, 9);
    expect(nowOf(w, boss, 'finance')).toBe(0.4);
    // An executive in their own area, and a little in leading.
    expect(nowOf(w, finance, 'finance')).toBeCloseTo(0.448, 9);
    expect(nowOf(w, finance)).toBeCloseTo(0.408, 9);
    expect(nowOf(w, finance, 'product')).toBe(0.4);
    expect(maxOf(w, boss)).toBe(0.8);
  });

  it('is half as much again in a young company or one in trouble, and half with twice the work one can do', () => {
    const w = mkWorld(1);
    const [young, troubled] = [rising(w).id, rising(w).id];
    fill(w, mkCompany(w, { ceoId: young, stage: 'early' }));
    fill(w, mkCompany(w, { ceoId: troubled, stage: 'mature', distressMonths: 2 }));
    yearAtWork(w);
    expect(nowOf(w, young)).toBeCloseTo(0.46, 9);
    expect(nowOf(w, troubled)).toBeCloseTo(0.46, 9);

    const v = mkWorld(1);
    v.pack.params.team.attention.ceo = 200;
    const loaded = rising(v).id;
    fill(v, mkCompany(v, { ceoId: loaded, stage: 'growth' }));
    yearAtWork(v);
    expect(nowOf(v, loaded)).toBeCloseTo(0.42, 9);
  });

  it('teaches the CEO the areas they cover, the Chair more than a director', () => {
    const w = mkWorld(1);
    const [boss, chair, director] = [rising(w).id, rising(w).id, rising(w).id];
    // Four empty posts are 40 points more: exactly as much as anybody can do.
    const c = mkCompany(w, { ceoId: boss, stage: 'growth' });
    mkBoard(w, c, [chair, director], chair);
    yearAtWork(w);
    for (const area of AREAS) expect(nowOf(w, boss, area), area).toBeCloseTo(0.42, 9);
    expect(nowOf(w, chair)).toBeCloseTo(0.42, 9);
    expect(nowOf(w, director)).toBeCloseTo(0.408, 9);
    expect(nowOf(w, director, 'finance')).toBe(0.4);
  });

  it('leaving in June gives half a year, and ten posts of a day give nothing', () => {
    const w = mkWorld(1);
    const [boss, often] = [rising(w).id, rising(w).id];
    const c = mkCompany(w, { ceoId: boss, stage: 'growth' });
    fill(w, c);
    const other = mkCompany(w, { stage: 'growth' });
    for (let i = 0; i < 10; i++) {
      addRole(w, { personId: often, companyId: other.id, kind: 'cLevel', area: 'product', sinceDay: w.day });
      w.day += 1;
      removeRole(w, often, other.id, 'cLevel', 'product');
    }
    // Ten days of a year, no more.
    expect(nowOf(w, often, 'product') - 0.4).toBeLessThanOrEqual(0.4 * 0.12 * 10 / 365);
    w.day = dayFromIso('2027-07-02');
    clearCompanyRoles(w, c);
    expect(nowOf(w, boss)).toBeCloseTo(0.4 + 0.04 * 182 / 365, 3);
    const left = nowOf(w, boss);
    // Nothing more on 1 January.
    w.day = NEW_YEAR;
    stepExperienceYear(w);
    expect(nowOf(w, boss)).toBe(left);
  });

  it('counts each day once: who leaves on 1 January, or in March after a year that was counted', () => {
    const whole = (leave: (w: World, c: Company, boss: Id) => void) => {
      const w = mkWorld(1);
      const boss = rising(w).id;
      const c = mkCompany(w, { ceoId: boss, stage: 'growth' });
      fill(w, c);
      yearAtWork(w);
      leave(w, c, boss);
      return nowOf(w, boss);
    };
    expect(whole((w, c) => clearCompanyRoles(w, c))).toBeCloseTo(0.44, 9);
    expect(whole((w, c) => {
      w.day = dayFromIso('2028-03-01');
      clearCompanyRoles(w, c);
    })).toBeCloseTo(0.44 + 0.036 * 60 / 366, 3);
  });

  it('taking and leaving the chair of the same board a hundred times teaches one year', () => {
    const w = mkWorld(1);
    const [one, other] = [rising(w).id, rising(w).id];
    const c = mkCompany(w, { ceoId: rising(w).id, stage: 'growth' });
    mkBoard(w, c, [one, other], one);
    w.day = dayFromIso('2027-12-01');
    for (let i = 0; i < 100; i++) setChair(w, c, i % 2 === 0 ? other : one);
    expect(nowOf(w, one)).toBe(0.4);
    yearAtWork(w);
    // A year of a seat, and the last month of it as the Chair they are again: never more.
    expect(nowOf(w, one)).toBeCloseTo(0.4 + 0.4 * (0.02 + 0.03 * 31 / 365), 4);
    expect(nowOf(w, other)).toBeCloseTo(0.408, 9);
  });

  it('many posts never teach in a year more than leading one company, to the player and to anybody else', () => {
    for (const player of [true, false]) {
      const led = (n: number, o: { chairs?: boolean; stage?: Company['stage'] }, leads = false) => {
        const w = player ? withPlayer('large') : mkWorld(1);
        const id = player ? w.playerId! : rising(w).id;
        w.persons[id]!.abilities = [...ABILITIES.map(() => 0.4), ...ABILITIES.map(() => 0.8)];
        if (leads) fill(w, mkCompany(w, { ceoId: id, stage: o.stage ?? 'growth' }));
        onBoards(w, id, n, o);
        yearAtWork(w);
        return nowOf(w, id);
      };
      for (const stage of ['growth', 'seed'] as const) {
        const ceo = led(0, { stage }, true);
        expect(ceo).toBeCloseTo(stage === 'seed' ? 0.46 : 0.44, 9);
        expect(led(10, { stage, chairs: true })).toBe(ceo);
        expect(led(20, { stage })).toBe(ceo);
        // Beside leading a company there is no time left to learn it better.
        expect(led(4, { stage, chairs: true }, true)).toBe(ceo);
        // The first at its own rate, each of the others by the attention it takes: a sixth, or a twelfth, of a CEO's.
        const [chair, seat] = [{ stage, chairs: true }, { stage }];
        const ofCeo = (part: number) => 0.4 + (ceo - 0.4) * part;
        expect(led(1, chair)).toBeCloseTo(ofCeo(0.5), 3);
        expect(led(2, chair)).toBeCloseTo(ofCeo(0.5 + 1 / 6), 3);
        expect(led(3, chair)).toBeCloseTo(ofCeo(0.5 + 2 / 6), 3);
        expect(led(1, seat)).toBeCloseTo(ofCeo(0.2), 3);
        expect(led(4, seat)).toBeCloseTo(ofCeo(0.2 + 3 / 12), 3);
      }
    }
  });

  it('nor by leaving them one at a time, in whatever order, and the year is not lost by leaving either', () => {
    for (const order of [1, -1]) {
      const w = mkWorld(1);
      const { id } = rising(w);
      const boards = [...onBoards(w, id, 5, { chairs: true }), ...onBoards(w, id, 8)];
      // The last leaves before the year ends.
      w.day = dayFromIso('2027-12-10');
      for (const c of order === 1 ? boards : boards.reverse()) {
        leaveSeat(w, c, id);
        w.day += 1;
      }
      const left = nowOf(w, id);
      expect(left).toBeLessThanOrEqual(0.44);
      // A little less: thirteen lessons are each rounded down, and each closes a part of the distance left.
      expect(left).toBeGreaterThan(0.435);
    }
  });

  it('who leads a company and sits on its board learns one year, whichever they leave first', () => {
    const w = mkWorld(1);
    const boss = rising(w).id;
    const c = mkCompany(w, { ceoId: boss, stage: 'growth' });
    fill(w, c);
    mkBoard(w, c, [boss], boss);
    w.day = dayFromIso('2027-12-31');
    clearCompanyRoles(w, c);
    expect(nowOf(w, boss)).toBeCloseTo(0.4 + 0.04 * 364 / 365, 3);
  });

  it('counts the months a new world lives before the game begins', () => {
    const w = mkWorld(1);
    const boss = rising(w).id;
    fill(w, mkCompany(w, { ceoId: boss, stage: 'growth' }));
    w.startDay = dayFromIso('2029-01-01');
    yearAtWork(w);
    expect(nowOf(w, boss)).toBeCloseTo(0.44, 9);
  });

  it('nothing moves a price that day: what a year teaches leaves no trace on companies', () => {
    const w = mkWorld(1);
    const boss = rising(w).id;
    const c = mkCompany(w, { ceoId: boss, stage: 'growth' });
    fill(w, c);
    const before = JSON.stringify(w.companies);
    yearAtWork(w);
    stepSuccessYear(w);
    stepAbilitiesYear(w);
    expect(JSON.stringify(w.companies)).toBe(before);
    expect(nowOf(w, boss)).toBeGreaterThan(0.4);

    const v = smallWorld(3, 0.05);
    const id = v.companies[v.companyIds[0]!]!.ceoId;
    const [first, distance] = [nowOf(v, id), maxOf(v, id) - nowOf(v, id)];
    advanceDays(v, 366);
    if (v.companies[v.companyIds[0]!]!.ceoId === id && distance > 0.01) expect(nowOf(v, id)).toBeGreaterThan(first);
    expect(checkInvariants(v)).toEqual([]);
  });
});

describe('the years', () => {
  /** What a year without a post does to somebody of that age. */
  function yearIdle(birth: string, player = false): World {
    const w = player ? withPlayer('medium') : mkWorld(1);
    const p = player ? w.persons[w.playerId!]! : rising(w, 0.4, 0.8, birth);
    p.birthDay = dayFromIso(birth);
    p.abilities = [...ABILITIES.map(() => 0.4), ...ABILITIES.map(() => 0.8)];
    w.day = NEW_YEAR;
    stepAbilitiesYear(w);
    return w;
  }
  const first = (w: World) => Object.values(w.persons)[0]!.id;

  it('people of the game without a post go on elsewhere until 45', () => {
    const w = yearIdle('1990-06-01');
    for (const ability of ABILITIES) expect(nowOf(w, first(w), ability)).toBeCloseTo(0.432, 9);
    const older = yearIdle('1982-06-01');
    expect(nowOf(older, first(older))).toBe(0.4);
  });

  it('who has no post stays as they are', () => {
    const young = yearIdle('2000-06-01', true);
    expect(nowOf(young, young.playerId!)).toBeCloseTo(0.42, 9);
    const w = yearIdle('1987-06-01', true);
    for (let year = 2029; year <= 2053; year++) {
      w.day = dayFromIso(`${year}-01-01`);
      stepAbilitiesYear(w);
    }
    for (const ability of ABILITIES) expect(nowOf(w, w.playerId!, ability)).toBe(0.4);
    expect(maxOf(w, w.playerId!)).toBeLessThan(0.7);
  });

  it('the distance narrows from 45 and ability falls from 70', () => {
    // 45 last June: the first narrowing is at 46.
    const at = (birth: string) => {
      const w = yearIdle(birth);
      return [nowOf(w, first(w)), maxOf(w, first(w))];
    };
    expect(at('1982-06-01')).toEqual([0.4, 0.8]);
    expect(at('1981-06-01')).toEqual([0.4, 0.79]);
    expect(at('1957-06-01')).toEqual([0.4, 0.79]);
    expect(at('1956-06-01')).toEqual([0.3968, 0.79]);
  });
});

/** Three years of months whose sales are, each year, those. */
const threeYears = (w: World, yearly: [Cents, Cents, Cents]): MonthPoint[] =>
  Array.from({ length: 36 }, (_, i) => ({
    day: addMonths(w.day, i - 35), revenue: yearly[Math.floor(i / 12)]! / 12, profit: 0, cash: 0, valuation: 0,
  }));
const MILLION = 1_000_000_00;

/** A world on a 1 January with a company that has tripled its sales in two years under the same people. */
function tripled(yearly: [Cents, Cents, Cents] = [1.2 * MILLION, 2.4 * MILLION, 3.6 * MILLION], sinceIso = '2024-06-01', world = mkWorld(1)) {
  const w = world;
  w.day = NEW_YEAR;
  const since = dayFromIso(sinceIso);
  const boss = rising(w, 0.4, 0.6).id;
  const c = mkCompany(w, { ceoId: boss, stage: 'growth', foundedDay: dayFromIso('2020-01-01'), ceoSinceDay: since, history: threeYears(w, yearly) });
  return { w, c, boss, execs: fill(w, c) };
}

describe('a company that grew', () => {
  it('that tripled in two years raises its CEO by half a star, once in five years, three times at most, less near the top', () => {
    const { w, c, boss } = tripled();
    stepSuccessYear(w);
    expect(maxOf(w, boss)).toBeCloseTo(0.7, 9);
    // It closes a fifth of the distance too.
    expect(nowOf(w, boss)).toBeCloseTo(0.46, 9);
    expect(maxOf(w, boss, 'finance')).toBe(0.6);
    expect(w.persons[boss]!.raises).toEqual({ n: 1, day: w.day });
    const seen = [maxOf(w, boss)];
    for (let year = 2029; year <= 2050; year++) {
      w.day = dayFromIso(`${year}-01-01`);
      c.history = threeYears(w, [1.2 * MILLION, 2.4 * MILLION, 3.6 * MILLION]);
      const before = maxOf(w, boss);
      stepSuccessYear(w);
      if (maxOf(w, boss) !== before) seen.push(maxOf(w, boss));
      expect(maxOf(w, boss) !== before, String(year)).toBe(year === 2033 || year === 2038);
    }
    expect(seen).toHaveLength(3);
    expect(seen[1]! - seen[0]!).toBeCloseTo(0.125 * 0.6, 4);
    expect(seen[2]! - seen[1]!).toBeLessThan(seen[1]! - seen[0]!);
    expect(w.persons[boss]!.raises!.n).toBe(3);
  });

  it('that did so together with ten others teaches whoever chairs them all what one does', () => {
    const learnt = (n: number) => {
      const w = mkWorld(1);
      const { id } = rising(w);
      for (let i = 0; i < n; i++) {
        const { c } = tripled(undefined, undefined, w);
        mkBoard(w, c, [id], id);
        c.board!.seats[0]!.sinceDay = c.ceoSinceDay;
        c.board!.chairSinceDay = c.ceoSinceDay;
      }
      stepSuccessYear(w);
      return nowOf(w, id);
    };
    expect(learnt(1)).toBeGreaterThan(0.4);
    expect(learnt(10)).toBe(learnt(1));
  });

  it('raises its executives in their own area, and its Chair by half as much', () => {
    const { w, c, execs } = tripled();
    const [chair, director] = [rising(w, 0.4, 0.5).id, rising(w, 0.4, 0.5).id];
    mkBoard(w, c, [chair, director], chair);
    for (const seat of c.board!.seats) seat.sinceDay = c.ceoSinceDay;
    c.board!.chairSinceDay = c.ceoSinceDay;
    stepSuccessYear(w);
    AREAS.forEach((area, i) => {
      expect(maxOf(w, execs[i]!, area), area).toBeCloseTo(0.85, 9);
      expect(maxOf(w, execs[i]!), area).toBe(0.8);
    });
    expect(maxOf(w, chair)).toBeCloseTo(0.5625, 9);
    expect(maxOf(w, director)).toBe(0.5);
  });

  it('not for a price that rose, nor for size that was bought, nor for two good months, nor for whoever has just come', () => {
    const raised = ({ w, boss }: { w: World; boss: Id }, change?: (w: World) => void) => {
      change?.(w);
      stepSuccessYear(w);
      return maxOf(w, boss) > 0.6;
    };
    expect(raised(tripled())).toBe(true);
    expect(raised(tripled([3 * MILLION, 3.1 * MILLION, 3.2 * MILLION]), (w) => {
      const c = w.companies[w.companyIds[0]!]!;
      Object.assign(c, { listed: true, price: 100_00 });
      c.history.forEach((p, i) => (p.valuation = (1 + i) * MILLION));
    })).toBe(false);
    const bought = tripled();
    bought.w.stories[bought.c.id] = [{ day: dayFromIso('2026-03-01'), kind: 'bought', ref: null, label: null }];
    expect(raised(bought)).toBe(false);
    const long = tripled();
    long.w.stories[long.c.id] = [{ day: dayFromIso('2023-03-01'), kind: 'bought', ref: null, label: null }];
    expect(raised(long)).toBe(true);
    const months = tripled([1.2 * MILLION, 1.2 * MILLION, 1.2 * MILLION]);
    for (const p of months.c.history.slice(-2)) p.revenue = 5 * MILLION;
    expect(raised(months)).toBe(false);
    expect(raised(tripled([2 * MILLION, 1 * MILLION, 6 * MILLION]))).toBe(false);
    expect(raised(tripled([0.3 * MILLION, 0.6 * MILLION, 1.2 * MILLION]))).toBe(false);
    expect(raised(tripled(undefined, '2025-06-01'))).toBe(false);
  });

  it('counts on the day it is listed or sold well, once, and not if it goes to a company of theirs', () => {
    const listed = tripled();
    issueShares(listed.w, listed.c.id, listed.boss, 1_000_000);
    executeIpo(listed.w, listed.c.id);
    expect(maxOf(listed.w, listed.boss)).toBeCloseTo(0.7, 9);
    stepSuccessYear(listed.w);
    expect(maxOf(listed.w, listed.boss)).toBeCloseTo(0.7, 9);

    const sold = (theirs: boolean) => {
      const { w, c, boss } = tripled();
      issueShares(w, c.id, boss, 1_000_000);
      const buyer = mkCompany(w, { ceoId: theirs ? boss : rising(w).id, stage: 'mature' });
      transfer(w, WORLD, buyer.id, 1e13, 'seed');
      expect(executeAcquisition(w, c.id, buyer.id, 1_000_00)).toBe(true);
      return maxOf(w, boss);
    };
    expect(sold(false)).toBeCloseTo(0.7, 9);
    expect(sold(true)).toBe(0.6);
  });

  it('a bankruptcy teaches, and raises nothing but what it changes in the character of who led', () => {
    const { w, c, boss, execs } = tripled();
    // It is 1 January: the days in the post since then are none, and only the failure counts.
    endCompany(w, c.id, 'bankrupt');
    // A quarter of a star at leading, for which they lose as much at selling (`temprato`).
    const hardened = 0.25 / 4;
    expect(w.persons[boss]!.traits).toEqual(['temprato']);
    expect(nowOf(w, boss)).toBeCloseTo(0.42 + hardened, 9);
    expect(nowOf(w, execs[0]!, 'finance')).toBeCloseTo(0.44, 9);
    expect(maxOf(w, boss)).toBeCloseTo(0.6 + hardened, 9);
    expect(w.persons[boss]!.raises).toBeUndefined();
  });

  it('a bankruptcy teaches who ran the company, not who only chaired it: ten chairs would teach ten times', () => {
    const w = mkWorld(1);
    const { id } = rising(w);
    w.day = NEW_YEAR;
    for (const c of onBoards(w, id, 10, { chairs: true })) endCompany(w, c.id, 'bankrupt');
    expect(nowOf(w, id)).toBe(0.4);
  });
});

describe('a great sale of the player', () => {
  const SHARES = 1_000_000;
  /** The player, worth 1.2 million, with all the shares of a company, paid 100,000 four years ago. */
  function owner({ cost = 100_000_00, days = 4 * 365 }: { cost?: Cents; days?: number } = {}) {
    const w = withPlayer('medium');
    const player = w.playerId!;
    w.persons[player]!.abilities = [...ABILITIES.map(() => 0.4), ...ABILITIES.map(() => 0.6)];
    w.day = NEW_YEAR;
    const c = mkCompany(w, { ceoId: mkPerson(w).id, stage: 'early' });
    issueShares(w, c.id, player, SHARES);
    Object.assign(w.player!, { costBasis: { [c.id]: cost }, costDay: { [c.id]: w.day - days } });
    const fund = mkFund(w).id;
    transfer(w, WORLD, fund, 1e12, 'seed');
    return { w, player, c, fund };
  }
  const FINANCE = 0.6 + 0.125 * 0.8;
  const max = (w: World) => maxOf(w, w.playerId!, 'finance');

  it('counts, a small one, a quick one, one to a company of one\'s own do not', () => {
    const great = owner();
    sellPrivate(great.w, great.c.id, great.fund, SHARES, 1_00 * 5);
    expect(max(great.w)).toBeCloseTo(FINANCE, 9);
    expect(nowOf(great.w, great.player, 'finance')).toBeCloseTo(0.46, 9);
    expect(maxOf(great.w, great.player)).toBe(0.6);
    expect(great.w.persons[great.player]!.raises).toEqual({ n: 1, day: great.w.day });

    // Five times the cost, but of ten thousand shares: less than the least gain.
    const small = owner();
    sellPrivate(small.w, small.c.id, small.fund, 10_000, 5_00);
    const rich = owner();
    transfer(rich.w, WORLD, rich.player, 100 * MILLION, 'seed');
    sellPrivate(rich.w, rich.c.id, rich.fund, SHARES, 5_00);
    const quick = owner({ days: 700 });
    sellPrivate(quick.w, quick.c.id, quick.fund, SHARES, 5_00);
    const cheap = owner({ cost: 2 * MILLION });
    sellPrivate(cheap.w, cheap.c.id, cheap.fund, SHARES, 5_00);
    const unknown = owner();
    unknown.w.player!.costDay = {};
    sellPrivate(unknown.w, unknown.c.id, unknown.fund, SHARES, 5_00);
    for (const { w, player } of [small, rich, quick, cheap, unknown]) {
      expect(all(w, player)).toEqual([...ABILITIES.map(() => 0.4), ...ABILITIES.map(() => 0.6)]);
      expect(w.persons[player]!.raises).toBeUndefined();
    }
  });

  it('is no success between one\'s own hands: a company, one held through another, a relative, a fund of the family', () => {
    type Seller = ReturnType<typeof owner>;
    const rich = (w: World, id: Id) => {
      transfer(w, WORLD, id, 1e12, 'seed');
      return id;
    };
    const buyers: Record<string, (s: Seller) => Id> = {
      'a company where they hold one share': ({ w, player, fund }) => {
        const buyer = mkCompany(w, { ceoId: mkPerson(w).id });
        issueShares(w, buyer.id, fund, 999);
        issueShares(w, buyer.id, player, 1);
        return rich(w, buyer.id);
      },
      'a company they lead': ({ w, player }) => rich(w, mkCompany(w, { ceoId: player }).id),
      'a company whose board they sit on': ({ w, player }) => {
        const buyer = mkCompany(w, { ceoId: mkPerson(w).id });
        mkBoard(w, buyer, [mkPerson(w).id, player]);
        return rich(w, buyer.id);
      },
      'a company of a company of theirs': ({ w, player }) => {
        const [middle, buyer] = [mkCompany(w, { ceoId: mkPerson(w).id }), mkCompany(w, { ceoId: mkPerson(w).id })];
        issueShares(w, middle.id, player, 1000);
        issueShares(w, buyer.id, middle.id, 1000);
        return rich(w, buyer.id);
      },
      'a relative': ({ w, player }) => rich(w, mkPerson(w, { familyId: w.persons[player]!.familyId }).id),
      'a company of a relative': ({ w, player }) => {
        const buyer = mkCompany(w, { ceoId: mkPerson(w).id });
        issueShares(w, buyer.id, mkPerson(w, { familyId: w.persons[player]!.familyId }).id, 1000);
        return rich(w, buyer.id);
      },
      'a fund of the family': ({ w, player }) => rich(w, mkFund(w, { familyId: w.persons[player]!.familyId }).id),
    };
    for (const [name, buyerOf] of Object.entries(buyers)) {
      const s = owner();
      sellPrivate(s.w, s.c.id, buyerOf(s), SHARES, 5_00);
      expect(max(s.w), name).toBe(0.6);
      // The same when the whole company is bought.
      const whole = owner();
      const buyer = buyerOf(whole);
      if (whole.w.persons[buyer] !== undefined) continue;
      expect(executeAcquisition(whole.w, whole.c.id, buyer, 5_00), name).toBe(true);
      expect(max(whole.w), name).toBe(0.6);
    }
    // Two strangers who own each other: neither is theirs, and the question ends.
    const s = owner();
    const [one, other] = [mkCompany(s.w, { ceoId: mkPerson(s.w).id }), mkCompany(s.w, { ceoId: mkPerson(s.w).id })];
    issueShares(s.w, one.id, other.id, 10);
    issueShares(s.w, other.id, one.id, 10);
    sellPrivate(s.w, s.c.id, rich(s.w, one.id), SHARES, 5_00);
    expect(max(s.w)).toBeCloseTo(FINANCE, 9);
  });

  it('hides no money in an offer to make a sale look greater', () => {
    const { w, player, c, fund } = owner();
    transfer(w, WORLD, player, 100 * MILLION, 'seed');
    const id = w.nextId++;
    w.player!.offers[id] = { id, companyId: c.id, sellerId: fund, shares: 100, pricePerShare: MILLION, openedDay: w.day } as never;
    transfer(w, player, WORLD, 100 * MILLION, 'living');
    sellPrivate(w, c.id, fund, SHARES, 5_00);
    expect(max(w)).toBe(0.6);
  });

  it('counts when the whole company is bought, and on the market', () => {
    const bought = owner();
    expect(executeAcquisition(bought.w, bought.c.id, bought.fund, 5_00)).toBe(true);
    expect(max(bought.w)).toBeCloseTo(FINANCE, 9);

    const { w, player, c } = owner();
    Object.assign(c, { listed: true, price: 5_00 });
    issueShares(w, c.id, PUBLIC, SHARES);
    w.pack.params.listedDailyVolumeCap = 1;
    expect(tradeListed(w, player, c.id, 'sell', SHARES)).toBe('ok');
    expect(max(w)).toBeCloseTo(FINANCE, 9);
  });

  it('selling in ten lots gives no more than one raise', () => {
    const { w, player, c, fund } = owner();
    for (let i = 0; i < 10; i++) sellPrivate(w, c.id, fund, SHARES / 10, 60_00);
    expect(max(w)).toBeCloseTo(FINANCE, 9);
    expect(nowOf(w, player, 'finance')).toBeCloseTo(0.46, 9);
    expect(w.persons[player]!.raises!.n).toBe(1);
  });
});

describe('a potential that was raised', () => {
  it('never passes the top, and what is written opens again', () => {
    const w = withPlayer('medium');
    const player = w.persons[w.playerId!]!;
    player.abilities = [...ABILITIES.map(() => 0.9), ...ABILITIES.map(() => 0.97)];
    expect(raisePotential(w, player.id, 'finance')).toBe(true);
    expect(maxOf(w, player.id, 'finance')).toBeCloseTo(0.9775, 9);
    expect(raisePotential(w, player.id, 'lead')).toBe(false);
    learn(w, player.id, 'finance', 5);
    expect(nowOf(w, player.id, 'finance')).toBe(maxOf(w, player.id, 'finance'));
    expect(checkInvariants(w).filter((problem) => problem.startsWith('person'))).toEqual([]);
    expect(deserialize(serialize(w)).persons[player.id]).toEqual(player);
    player.abilities[0] = 0.99;
    player.raises!.n = 4;
    expect(checkInvariants(w).filter((problem) => problem.startsWith('person'))).toHaveLength(2);
  });

  it('is written down for somebody without a career, and not for the dead', () => {
    const w = mkWorld(1);
    const p = mkPerson(w);
    delete p.abilities;
    const before = maxOf(w, p.id, 'finance');
    expect(raisePotential(w, p.id, 'finance')).toBe(true);
    expect(maxOf(w, p.id, 'finance')).toBeGreaterThan(before);
    const dead = mkPerson(w, { deathDay: w.day });
    const abilities = all(w, dead.id);
    expect(raisePotential(w, dead.id, 'finance')).toBe(false);
    learn(w, dead.id, 'finance', 1);
    expect(all(w, dead.id)).toEqual(abilities);
  });
});

describe('a game where abilities do not grow', () => {
  it('stays still for ten years', () => {
    const w = smallWorld(4, 0.03);
    // As the migration of version 7 leaves it.
    Object.assign(w.pack.params.abilities, { grows: false, centre: 0.5 });
    for (const p of Object.values(w.persons)) {
      p.flat = 0.5 + (p.id % 7) / 100;
      delete p.abilities;
    }
    const before = new Map(Object.values(w.persons).map((p) => [p.id, p.flat]));
    advanceDays(w, 3653);
    let still = 0;
    for (const p of Object.values(w.persons)) {
      expect(p.abilities).toBeUndefined();
      expect(p.raises).toBeUndefined();
      if (!before.has(p.id)) continue;
      expect(p.flat).toBe(before.get(p.id));
      still += 1;
    }
    expect(still).toBeGreaterThan(20);
    expect(checkInvariants(w)).toEqual([]);
  }, 60_000);
});
