/** Courses for adults: what they cost, what they leave, and how they end. */
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { abilityOf } from '../../src/engine/abilities';
import { addMonths, dayFromIso } from '../../src/engine/calendar';
import { setExtra } from '../../src/engine/columns';
import { loadDataPack } from '../../src/engine/datapack';
import { sectorYears } from '../../src/engine/founding';
import { checkInvariants } from '../../src/engine/invariants';
import { settleShortfall } from '../../src/engine/insolvency';
import { balance, totalCash, transfer } from '../../src/engine/ledger';
import { applyCommand } from '../../src/engine/player';
import { addRole, attentionOf, focusOf, rolesOf, stepExperienceYear } from '../../src/engine/roles';
import { deserialize, serialize } from '../../src/engine/save';
import { courseOffers, studyOf } from '../../src/engine/study';
import type { CourseOffer } from '../../src/engine/study';
import { advanceDay, buryDead } from '../../src/engine/tick';
import { ABILITIES, WORLD } from '../../src/engine/types';
import type { Ability, PlayerSetup, StudyCommand, World } from '../../src/engine/types';
import { alertsOf } from '../../src/worker/alerts';
import { mkCompany, mkPerson, mkWorld, smallWorld, withPlayer } from './helpers';

const OK = { ok: true };
/** The numbers of each course are tuned: only what comes of them is written here. */
const { courses: COURSES } = loadDataPack(rawFittizioIt).params.study;
const numbersOf = (courseId: string) => COURSES.find(({ id }) => id === courseId)!;
const refused = (error: string) => ({ ok: false, error });

/** A player who lacks no money and spends none on living, in a world of nobody else. */
function rich(setup: Partial<PlayerSetup> = {}, world: World = mkWorld(1)): World {
  const w = withPlayer('medium', { age: 30, ...setup, world });
  w.pack.params.lifestyles = [0, 0, 0];
  w.player!.salaryM = 0;
  transfer(w, WORLD, w.playerId!, 100_000_000_00, 'seed');
  return w;
}
const me = (w: World) => w.persons[w.playerId!]!;
const can = (w: World, ability: Ability) => abilityOf(w, w.playerId!, ability);

const find = (w: World, courseId: string, about: string | null = 'finance'): CourseOffer | undefined =>
  courseOffers(w, w.playerId!).find((offer) => offer.courseId === courseId && (offer.ability ?? offer.sectorId) === about);
const offerOf = (w: World, courseId: string, about?: string): CourseOffer => {
  const offer = find(w, courseId, about);
  if (offer === undefined) throw new Error(`no ${courseId}`);
  return offer;
};
const asCommand = ({ courseId, ability, sectorId, cost, part, raises }: CourseOffer): StudyCommand =>
  ({ c: 'startCourse', courseId, ability, sectorId, cost, part, raises });
const start = (w: World, courseId: string, about?: string) => applyCommand(w, asCommand(offerOf(w, courseId, about)));
const endings = (w: World) => w.news.filter(({ kind }) => kind === 'courseEnded');

/** Goes to the day before the last of the course, then through the last one; returns what they could do just before. */
function finish(w: World): Record<Ability, { now: number; max: number }> {
  w.day = me(w).study!.until - 1;
  const before = Object.fromEntries(ABILITIES.map((ability) => [ability, can(w, ability)])) as Record<Ability, { now: number; max: number }>;
  advanceDay(w);
  expect(me(w).study).toBeUndefined();
  return before;
}
/** Takes the whole course. */
function follow(w: World, courseId: string, about?: string) {
  expect(start(w, courseId, about)).toEqual(OK);
  return finish(w);
}
/** The part of the distance that was closed, from what could be done before to how far it may go after. */
const closed = (w: World, ability: Ability, before: { now: number }) => (can(w, ability).now - before.now) / (can(w, ability).max - before.now);

describe('the courses on offer', () => {
  it('are one for each thing that each teaches, in the order of the pack, of the abilities and of the sectors', () => {
    const w = rich();
    const offers = courseOffers(w, w.playerId!);
    const { courses } = w.pack.params.study;
    expect(offers.map(({ courseId, ability, sectorId }) => [courseId, ability, sectorId])).toEqual(courses.flatMap(({ id, teaches }) =>
      (teaches === 'sector' ? w.pack.sectors.map((sector) => [id, null, sector.id]) : ABILITIES.filter((a) => teaches.includes(a)).map((a) => [id, a, null]))));
    expect(offers.filter(({ courseId }) => courseId === 'coach').map(({ ability }) => ability)).toEqual(['lead']);
    expect(find(w, 'breve')).toEqual({
      courseId: 'breve', ability: 'finance', sectorId: null, cost: 3_000_00, months: 3, attention: numbersOf('breve').attention, after: numbersOf('breve').attention, focus: 1, focusAfter: 1,
      part: 1, gives: 'little', nearLimit: false, raises: false, level: null, block: null,
    });
  });

  it('are only those about a sector where abilities do not grow, and any other is refused', () => {
    const w = rich();
    w.pack.params.abilities.grows = false;
    expect(new Set(courseOffers(w, w.playerId!).map(({ courseId }) => courseId))).toEqual(new Set(['settore']));
    expect(applyCommand(w, { c: 'startCourse', courseId: 'breve', ability: 'finance', sectorId: null, cost: 3_000_00, part: 1, raises: false })).toEqual(refused('notAllowed'));
    expect(start(w, 'settore', w.pack.sectors[0]!.id)).toEqual(OK);
  });

  it('are none for nobody, for anybody else, or once the game is over', () => {
    const w = rich();
    const boss = mkCompany(w).ceoId;
    expect([courseOffers(w, WORLD), courseOffers(w, boss)]).toEqual([[], []]);
    w.player!.gameOver = true;
    expect(courseOffers(w, w.playerId!)).toEqual([]);
  });

  it('say the attention they will take, which is the one they take, and what the posts are worth with it', () => {
    const w = rich();
    mkCompany(w, { ceoId: w.playerId! });
    const offer = offerOf(w, 'master');
    const { attention } = numbersOf('master');
    expect(offer).toMatchObject({ attention, after: 100 + attention, focus: 1, focusAfter: 100 / (100 + attention) });
    expect(start(w, 'master')).toEqual(OK);
    expect([attentionOf(w, w.playerId!), focusOf(w, w.playerId!)]).toEqual([offer.after, offer.focusAfter]);
    // Whoever left it for another would have the attention of the other alone.
    expect(find(w, 'breve')).toMatchObject({ after: 100 + numbersOf('breve').attention, focus: offer.focusAfter, block: 'alreadyStudying' });
    finish(w);
    expect([attentionOf(w, w.playerId!), focusOf(w, w.playerId!)]).toEqual([100, 1]);
  });

  it('change nothing by being looked at', () => {
    const w = rich();
    const before = JSON.stringify(w);
    courseOffers(w, w.playerId!);
    expect(JSON.stringify(w)).toBe(before);
  });
});

describe('starting a course', () => {
  it('is paid whole at once, and lasts its months', () => {
    const w = rich();
    const [had, all] = [balance(w, w.playerId!), totalCash(w)];
    expect(start(w, 'specializzazione')).toEqual(OK);
    expect(had - balance(w, w.playerId!)).toBe(15_000_00);
    expect(totalCash(w)).toBe(all);
    expect(studyOf(w, w.playerId!)).toEqual({
      courseId: 'specializzazione', ability: 'finance', sectorId: null, from: w.day, until: addMonths(w.day, 9), attention: numbersOf('specializzazione').attention, cost: 15_000_00,
    });
    expect(checkInvariants(w)).toEqual([]);
  });

  it('is refused while following another, and to who has not the money', () => {
    const w = rich();
    start(w, 'breve');
    expect(start(w, 'breve', 'lead')).toEqual(refused('alreadyStudying'));
    const poor = rich();
    transfer(poor, poor.playerId!, WORLD, balance(poor, poor.playerId!) - 2_999_99, 'living');
    expect(find(poor, 'breve')!.block).toBe('insufficientCash');
    expect(start(poor, 'breve')).toEqual(refused('insufficientCash'));
    expect(balance(poor, poor.playerId!)).toBe(2_999_99);
    transfer(poor, WORLD, poor.playerId!, 1, 'seed');
    expect(start(poor, 'breve')).toEqual(OK);
  });

  it('is refused on terms that are not those of today', () => {
    const w = rich();
    const seen = offerOf(w, 'master');
    for (const change of [{ cost: 45_000_01 }, { part: 0.5 }, { raises: false }]) {
      expect(applyCommand(w, asCommand({ ...seen, ...change }))).toEqual(refused('termsChanged'));
    }
    // Between the screen and the click a birthday has gone by: it would raise nothing any more.
    me(w).birthDay = addMonths(w.day, -40 * 12);
    expect(applyCommand(w, asCommand(seen))).toEqual(refused('termsChanged'));
    expect([me(w).study, endings(w)]).toEqual([undefined, []]);
  });

  it('is refused for what is no course, or not one about that', () => {
    const w = rich();
    const seen = asCommand(offerOf(w, 'breve'));
    const sector = w.pack.sectors[0]!.id;
    for (const change of [{ courseId: 'magia' }, { courseId: 'coach' }, { ability: null }, { ability: null, sectorId: sector }, { sectorId: sector }, { ability: 'toString' }, { courseId: null }]) {
      expect(applyCommand(w, { ...seen, ...change } as StudyCommand), JSON.stringify(change)).toEqual(refused('notAllowed'));
    }
  });
});

describe('the lesson', () => {
  it('comes on the last day and not before, in that ability alone, and is told in stars', () => {
    const w = rich();
    start(w, 'master');
    const atStart = can(w, 'finance');
    const before = finish(w);
    expect(before.finance.now).toBeGreaterThanOrEqual(atStart.now);
    expect(closed(w, 'finance', before.finance)).toBeCloseTo(numbersOf('master').lesson, 2);
    for (const ability of ABILITIES) if (ability !== 'finance') expect(can(w, ability)).toEqual(before[ability]);
    expect(me(w).studied).toEqual([{ courseId: 'master', ability: 'finance', sectorId: null, day: w.day }]);
    const stars = (x: number) => Math.round((1 + 4 * x) * 2) / 2;
    expect(endings(w)).toMatchObject([{ day: w.day, companyId: null, personId: w.playerId, concernsPlayer: true }]);
    expect(endings(w)[0]!.data).toEqual({
      courseId: 'master', ability: 'finance', outcome: 'finished', before: stars(before.finance.now), after: stars(can(w, 'finance').now), upTo: expect.any(Number),
    });
    expect(checkInvariants(w)).toEqual([]);
  });

  it('is whole the first time, half the second, and then there is nothing to learn; about something else it is whole again', () => {
    const w = rich();
    // How many times one course teaches is a number that is tuned: here twice.
    w.pack.params.study.parts = [1, 0.5];
    w.pack.params.study.courses[0]!.lesson = 0.4;
    const parts = [1, 2].map(() => closed(w, 'finance', follow(w, 'breve').finance));
    expect(parts[0]).toBeCloseTo(0.4, 2);
    expect(parts[1]).toBeCloseTo(0.2, 2);
    expect(find(w, 'breve')).toMatchObject({ part: 0, block: 'nothingToLearn' });
    expect(start(w, 'breve')).toEqual(refused('nothingToLearn'));
    expect(find(w, 'breve', 'lead')).toMatchObject({ part: 1, block: null });
    expect(find(w, 'specializzazione')).toMatchObject({ part: 1, block: null });
  });

  it('is half for whoever will be sixty by its end, as the offer says', () => {
    const w = rich({ age: 59 });
    w.pack.params.study.courses[0]!.lesson = 0.4;
    me(w).birthDay = addMonths(w.day, -60 * 12 + 4);
    expect([find(w, 'breve')!.part, find(w, 'specializzazione')!.part]).toEqual([1, 0.5]);
    me(w).birthDay = addMonths(w.day, -60 * 12 + 2);
    expect(find(w, 'breve')!.part).toBe(0.5);
    expect(closed(w, 'finance', follow(w, 'breve').finance)).toBeCloseTo(0.2, 1);
  });

  it('of a sector is a year there to who founds, half the second time', () => {
    const w = rich();
    w.pack.params.study.parts = [1, 0.5];
    const [one, other] = w.pack.sectors.map(({ id }) => id) as [string, string];
    const years = () => [sectorYears(w, w.playerId!, one), sectorYears(w, w.playerId!, other)];
    start(w, 'settore', one);
    expect(years()).toEqual([0, 0]);
    const before = finish(w);
    expect(years()).toEqual([1, 0]);
    for (const ability of ABILITIES) expect(can(w, ability)).toEqual(before[ability]);
    expect(endings(w)[0]!.data).toEqual({ courseId: 'settore', sectorId: one, outcome: 'finished' });
    follow(w, 'settore', one);
    expect(years()).toEqual([1.5, 0]);
    expect(find(w, 'settore', one)!.block).toBe('nothingToLearn');
  });
});

describe('the evening degree', () => {
  it('leads one level up in what was studied, never to the best schools', () => {
    const w = rich();
    setExtra(me(w), 'schooling', { level: 'basic', field: 'lead' });
    expect(find(w, 'serale')!.level).toBe('diploma');
    follow(w, 'serale');
    expect(me(w).schooling).toEqual({ level: 'diploma', field: 'finance' });
    expect(endings(w)[0]!.data).toMatchObject({ level: 'diploma' });
    follow(w, 'serale', 'product');
    expect(me(w).schooling).toEqual({ level: 'degree', field: 'product' });
    for (const level of ['degree', 'top'] as const) {
      me(w).schooling!.level = level;
      expect(find(w, 'serale', 'lead')).toMatchObject({ level: null, block: 'levelReached' });
      expect(start(w, 'serale', 'lead')).toEqual(refused('levelReached'));
    }
  });
});

describe('how far somebody may go', () => {
  /** What a quarter of a star is worth to who may go that far: less in the upper half, as for a success. */
  const quarter = (max: number, part = 1) => part * 0.0625 * Math.min(1, (1 - max) / 0.5);

  it('grows by a quarter of a star with a master, and with nothing shorter', () => {
    const w = rich();
    expect(courseOffers(w, w.playerId!).filter(({ raises }) => raises).map(({ courseId }) => courseId)).toEqual([...ABILITIES.map(() => 'master'), ...ABILITIES.map(() => 'serale')]);
    const { max } = follow(w, 'master').finance;
    expect(can(w, 'finance').max - max).toBeCloseTo(quarter(max), 3);
    expect(me(w).raises).toEqual({ n: 1, day: w.day });
    const before = follow(w, 'specializzazione').finance;
    expect(can(w, 'finance').max).toBe(before.max);
  });

  it('does not beyond forty, by the last day of the course', () => {
    const w = rich();
    me(w).birthDay = addMonths(w.day, -41 * 12 + 18) + 1;
    expect(find(w, 'master')!.raises).toBe(true);
    me(w).birthDay = addMonths(w.day, -41 * 12 + 18);
    expect(find(w, 'master')!.raises).toBe(false);
    const { max } = follow(w, 'master').finance;
    expect(can(w, 'finance').max).toBe(max);
    expect(me(w).raises).toBeUndefined();
  });

  it('does not in the years of rest after a raise, nor after the third of a life, and the offer says so before', () => {
    const w = rich({ age: 20 });
    follow(w, 'master');
    expect(find(w, 'master', 'lead')!.raises).toBe(false);
    const { max } = follow(w, 'master', 'lead').lead;
    expect(can(w, 'lead').max).toBe(max);
    // Three years and a half of rest: by the end of the next they will be five.
    setExtra(me(w), 'raises', { n: 2, day: addMonths(w.day, -42) });
    expect(find(w, 'master', 'product')!.raises).toBe(true);
    const third = follow(w, 'master', 'product').product;
    expect(can(w, 'product').max).toBeGreaterThan(third.max);
    expect(me(w).raises!.n).toBe(3);
    w.day = addMonths(w.day, 12 * 6);
    expect(find(w, 'master', 'commercial')!.raises).toBe(false);
    const { max: last } = follow(w, 'master', 'commercial').commercial;
    expect(can(w, 'commercial').max).toBeLessThanOrEqual(last);
  });

  it('grows by half as much the second time', () => {
    const w = rich({ age: 20 });
    w.pack.params.study.parts = [1, 0.5];
    follow(w, 'master');
    setExtra(me(w), 'raises', undefined);
    const { max } = follow(w, 'master').finance;
    expect(can(w, 'finance').max - max).toBeCloseTo(quarter(max, 0.5), 3);
  });

  it('is told by an offer exactly as it then turns out, whatever the age and the raises before', () => {
    for (const age of [20, 37, 38, 39, 40]) for (const n of [0, 1, 2, 3]) for (const months of [30, 41, 42, 43, 70]) {
      const w = rich({ age });
      if (n > 0) setExtra(me(w), 'raises', { n, day: addMonths(w.day, -months) });
      const { raises } = offerOf(w, 'master');
      const before = me(w).raises?.n ?? 0;
      follow(w, 'master');
      expect((me(w).raises?.n ?? 0) > before, `${age} years, ${n} raises, ${months} months`).toBe(raises);
    }
  }, 30_000);
});

it('courses raise nothing in a world where no success would', () => {
  const w = rich();
  w.pack.params.abilities.success.raise = 0;
  expect(find(w, 'master')!.raises).toBe(false);
  follow(w, 'master');
  expect(checkInvariants(w)).toEqual([]);
});

describe('leaving a course', () => {
  it('loses the money and the lesson, and starting again gains nothing', () => {
    const w = rich();
    const before = ABILITIES.map((ability) => can(w, ability));
    const had = balance(w, w.playerId!);
    for (let i = 1; i <= 5; i++) {
      expect(start(w, 'breve')).toEqual(OK);
      w.day += 80;
      expect(applyCommand(w, { c: 'leaveCourse' })).toEqual(OK);
      expect(had - balance(w, w.playerId!)).toBe(i * 3_000_00);
    }
    expect(ABILITIES.map((ability) => can(w, ability))).toEqual(before);
    expect([me(w).study, me(w).studied]).toEqual([undefined, undefined]);
    expect(find(w, 'breve')!.part).toBe(1);
    expect(endings(w)).toHaveLength(5);
    expect(endings(w)[0]!.data).toEqual({ courseId: 'breve', ability: 'finance', outcome: 'left' });
  });

  it('is refused to who follows none', () => {
    expect(applyCommand(rich(), { c: 'leaveCourse' })).toEqual(refused('notFound'));
  });
});

describe('a course that is open', () => {
  it('when the game ends is closed and told, and the game still opens years later', () => {
    const w = rich();
    start(w, 'master');
    transfer(w, w.playerId!, WORLD, balance(w, w.playerId!) + 1_000_00, 'living');
    settleShortfall(w);
    expect(w.player!.gameOver).toBe(true);
    expect(me(w).study).toBeUndefined();
    expect(endings(w).map(({ data }) => data.outcome)).toEqual(['left']);
    w.day += 2_000;
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
  });

  it('when its student dies is closed, whoever they are', () => {
    const w = rich({}, smallWorld(5, 0.05));
    const other = mkPerson(w);
    setExtra(other, 'study', { courseId: 'master', ability: 'finance', sectorId: null, from: w.day, until: w.day + 500 });
    start(w, 'master');
    for (const { id } of [me(w), other]) {
      w.persons[id]!.deathDay = w.day;
      buryDead(w, id);
      expect(w.persons[id]!.study).toBeUndefined();
    }
    // Nobody is told of the studies of others.
    expect(endings(w).map(({ personId }) => personId)).toEqual([w.playerId]);
  }, 30_000);

  it('goes on across a save, and ends the same', () => {
    const w = rich({}, smallWorld(5, 0.05));
    start(w, 'breve');
    for (let i = 0; i < 40; i++) advanceDay(w);
    const opened = deserialize(serialize(w));
    expect(JSON.stringify(opened)).toBe(JSON.stringify(w));
    for (const one of [w, opened]) while (me(one).study !== undefined) advanceDay(one);
    expect(endings(w)).toHaveLength(1);
    expect(JSON.stringify(opened)).toBe(JSON.stringify(w));
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
  }, 30_000);

  it('may end on the day a post begins: the post finds all their attention', () => {
    const w = rich();
    const c = mkCompany(w);
    start(w, 'master');
    w.day = me(w).study!.until - 1;
    const focus = focusOf(w, w.playerId!);
    advanceDay(w);
    addRole(w, { personId: w.playerId!, companyId: c.id, kind: 'director', area: null, sinceDay: w.day });
    expect(attentionOf(w, w.playerId!)).toBe(w.pack.params.team.attention.director);
    expect(rolesOf(w, w.playerId!)).toHaveLength(1);
    const { stops, notices } = alertsOf(w, focus);
    expect(stops).toBe(false);
    expect(notices).toContainEqual({ kind: 'courseEnded', course: endings(w)[0]!.data });
  });

  it('weighs on the month that begins on its last day, as on the others', () => {
    /** A month's revenue of a company led by a player whose course ends that many days after the first of the month; null for no course. */
    const revenue = (late: number | null) => {
      const w = rich();
      w.day = dayFromIso('2027-02-28');
      const c = mkCompany(w, { ceoId: w.playerId!, revenueM: 1_000_000_00, stage: 'growth' });
      advanceDay(w);
      w.day = dayFromIso('2027-03-31');
      if (late !== null) setExtra(me(w), 'study', { courseId: 'master', ability: 'finance', sectorId: null, from: w.day - 500, until: w.day + 1 + late });
      advanceDay(w);
      return c.revenueM;
    };
    expect(revenue(0)).toBe(revenue(5));
    expect(revenue(0)).toBeLessThan(revenue(null));
  });
});

describe('the attention a course has taken', () => {
  /** What a year at the head of a company has taught in leading, to who has or has not followed a course from that day. */
  function year(from: string | null, courseId = 'breve'): number {
    const w = rich();
    w.day = dayFromIso('2027-01-01');
    mkCompany(w, { ceoId: w.playerId! });
    if (from !== null) {
      w.day = dayFromIso(from);
      const { months } = w.pack.params.study.courses.find(({ id }) => id === courseId)!;
      const until = addMonths(w.day, months);
      const study = { courseId, ability: 'finance', sectorId: null } as const;
      if (until < dayFromIso('2028-01-01')) setExtra(me(w), 'studied', [{ ...study, day: until }]);
      else setExtra(me(w), 'study', { ...study, from: w.day, until });
    }
    w.day = dayFromIso('2028-01-01');
    const before = can(w, 'lead');
    stepExperienceYear(w);
    return closed(w, 'lead', before);
  }

  it('makes a year at work teach less, for as long as it lasted, whether or not it is over', () => {
    const whole = year(null);
    const focus = (courseId: string) => 100 / (100 + numbersOf(courseId).attention);
    // Three months of twelve with less than all their attention; two of twelve; all the year.
    expect(year('2027-02-01') / whole).toBeCloseTo(1 - (89 / 365) * (1 - focus('breve')), 2);
    expect(year('2027-11-01') / whole).toBeCloseTo(1 - (61 / 365) * (1 - focus('breve')), 2);
    expect(year('2027-01-01', 'master') / whole).toBeCloseTo(focus('master'), 2);
  });
});
