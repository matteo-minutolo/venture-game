/**
 * What moves a company: the skill of those at its top, the fame of who leads it, the
 * course it holds and the attention of its people, in growth, costs, quality and the
 * price of new shares. Every expected number comes from the pack, never from a literal.
 */
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { dayFromIso, quarterStart } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { loadDataPack, sectorById } from '../../src/engine/datapack';
import { fameSalesM } from '../../src/engine/fame';
import { growthParts, growthPartsFrom, monthlyCosts, stepCompanyMonth } from '../../src/engine/financials';
import { aiEstimateValue, chooseTicket } from '../../src/engine/investors';
import { AVERAGE_STARS, averagePersonStars, employeesSeen, stars } from '../../src/engine/knowledge';
import { balance, transfer } from '../../src/engine/ledger';
import { TEAM_FOR_OLD_GAMES } from '../../src/engine/migrations/team';
import { addRole, attentionOf } from '../../src/engine/roles';
import { openRound } from '../../src/engine/rounds';
import { EXEC_AREAS, hireExec, setCourse, vacate, wantedCourse } from '../../src/engine/team';
import { advanceDay } from '../../src/engine/tick';
import { ABILITIES, WORLD } from '../../src/engine/types';
import type { Ability, Board, Company, Course, ExecArea, Id, Person, World } from '../../src/engine/types';
import { annualRevenue, costFactors, staffFromOutside, staffIn, trueValuation } from '../../src/engine/valuation';
import { ignoreReputation, mkBoard, mkCompany, mkFund, mkInvestor, mkPerson, mkTeam, mkWorld, payTeam, setSkill } from './helpers';

/** The ability that neither helps nor holds back a company. */
const AVERAGE = loadDataPack(rawFittizioIt).params.abilities.centre;
/** The quality that does neither. */
const PLAIN = 0.5;
const REVENUE = 1_000_000_00;

/** A world without cycles, noise or prices of names, where a seed company grows by its traits alone. */
function world(): World {
  const w = mkWorld(1);
  ignoreReputation(w);
  w.pack.params.model.traitWeight.seed = 1;
  w.pack.params.model.noiseSd.seed = 0;
  return w;
}

/**
 * A seed company with revenue, led by somebody average in skill and in fame, with a
 * full team of average people unless `team` is false.
 */
function company(w: World, over: Partial<Company> = {}, team = true) {
  const ceo = mkPerson(w, { skill: AVERAGE, repIndustry: w.pack.params.fame.centre });
  const c = mkCompany(w, { ceoId: ceo.id, revenueM: REVENUE, ...over });
  const execs = team ? mkTeam(w, c, AVERAGE) : [];
  return { c, ceo, execs };
}

/** The person in that post. */
const inPost = (w: World, c: Company, area: ExecArea) => w.persons[c.execs[area]!.personId]!;

/** Makes somebody as good as that at one thing, and leaves the rest as it is. */
function setAbility(person: Person, ability: Ability, value: number): void {
  const index = ABILITIES.indexOf(ability);
  person.abilities![index] = value;
  person.abilities![ABILITIES.length + index] = value;
}

/** The growth of revenue in the month that follows. */
function monthOf(w: World, c: Company): number {
  const before = c.revenueM;
  stepCompanyMonth(w, c);
  return c.revenueM / before - 1;
}

const sectorOf = (w: World, c: Company) => sectorById(w.pack, c.sectorId);
const board = (chairId: Id | null): Board => ({ size: 3, seats: [], chairId, chairSinceDay: chairId === null ? null : 0, investorRights: [] });

/** A Chair for the company, of that fame. */
function chair(w: World, c: Company, fame: number): Id {
  const { id } = mkPerson(w, { repIndustry: fame });
  c.board = board(id);
  c.board.seats.push({ personId: id, kind: 'independent', holderId: null, sinceDay: w.day });
  addRole(w, { personId: id, companyId: c.id, kind: 'chair', area: null, sinceDay: w.day });
  return id;
}

describe('growth', () => {
  it('is worked out alike from the truth and from what somebody makes of it', () => {
    const w = world();
    const { c } = company(w);
    const seen = { quality: 0.8, lead: 0.7, commercial: 0.2, fame: 0.6 };
    const { qualityGrowth, ceoGrowth } = w.pack.params.model;
    const parts = growthPartsFrom(w, c, seen);
    expect(parts.quality).toBeCloseTo(qualityGrowth * (0.8 - PLAIN), 12);
    expect(parts.ceo).toBeCloseTo(ceoGrowth * (0.7 - AVERAGE), 12);
    expect(parts.commercial).toBeCloseTo(w.pack.params.team.effects.commercialGrowth * (0.2 - AVERAGE), 12);
    expect(parts.fame).toBeCloseTo(fameSalesM(w, 0.6) - fameSalesM(w, w.pack.params.fame.centre), 12);
    expect(parts.course).toBe(growthParts(w, c).course);
  });

  it('a better commercial executive sells more', () => {
    const { commercialGrowth } = world().pack.params.team.effects;
    const [good, poor] = [0.9, 0.1].map((skill) => {
      const w = world();
      const { c } = company(w);
      setSkill(inPost(w, c, 'commercial'), skill);
      return { w, c, part: growthParts(w, c).commercial };
    });
    expect(good!.part - poor!.part).toBeCloseTo(commercialGrowth * 0.8, 12);
    expect(commercialGrowth).toBeGreaterThan(0);
    stepCompanyMonth(good!.w, good!.c);
    stepCompanyMonth(poor!.w, poor!.c);
    const more = good!.c.revenueM - poor!.c.revenueM;
    expect(Math.abs(more - REVENUE * commercialGrowth * 0.8)).toBeLessThanOrEqual(1);
  });

  it('a famous CEO or Chair brings customers', () => {
    const led = (fame: number) => {
      const w = world();
      const { c, ceo } = company(w);
      ceo.repIndustry = fame;
      return { w, c };
    };
    const [famous, plain] = [led(1), led(0.3)];
    const { chairFameWeight } = famous.w.pack.params.team.effects;
    const more = fameSalesM(famous.w, 1) - fameSalesM(famous.w, 0.3);
    expect(more).toBeGreaterThan(0);
    expect(growthParts(famous.w, famous.c).fame - growthParts(plain.w, plain.c).fame).toBeCloseTo(more, 12);
    // A leader of average fame leaves a company where it would be: only the differences move the world.
    expect(plain.w.pack.params.fame.centre).toBe(0.3);
    expect(growthParts(plain.w, plain.c).fame).toBe(0);
    // A famous Chair counts for their part of the lead fame.
    chair(plain.w, plain.c, 0.5);
    expect(growthParts(plain.w, plain.c).fame).toBeCloseTo(fameSalesM(plain.w, 0.3 + chairFameWeight * 0.2) - fameSalesM(plain.w, 0.3), 12);
    const other = led(0.3);
    expect(monthOf(famous.w, famous.c) - monthOf(other.w, other.c)).toBeCloseTo(more, 7);
  });

  it('a year of sales follows the table of the owner: 0, 10, 20, 30, 50 per cent more than under a leader of one star', () => {
    const { effects } = loadDataPack(rawFittizioIt).params.team;
    expect(effects.fameSalesY).toEqual([0, 0.1, 0.2, 0.3, 0.5]);
    /** What the sales of a young company grow by in a year, led by somebody of that fame; nobody becomes better known meanwhile. */
    const year = (fame: number) => {
      const w = world();
      const { c, ceo } = company(w, { revenueM: 10 * REVENUE });
      ceo.repIndustry = fame;
      for (let month = 0; month < 12; month++) stepCompanyMonth(w, c);
      return c.revenueM / (10 * REVENUE);
    };
    const unknown = year(0);
    for (const [stars, more] of [[1, 0], [1.5, 0.05], [2, 0.1], [3, 0.2], [4, 0.3], [4.5, 0.4], [5, 0.5]] as const) {
      const measured = year((stars - 1) / 4) / unknown - 1;
      expect(Math.abs(measured - more), `${stars} stars: ${measured}`).toBeLessThan(0.02);
    }
  });

  it('the course trades growth for cash', () => {
    const on = (course: Course) => {
      const w = world();
      const { c } = company(w, { course, employees: 20 });
      return { w, c, costs: monthlyCosts(w, c, sectorOf(w, c)), part: growthParts(w, c).course };
    };
    const [growth, profit] = [on('growth'), on('profit')];
    const { course } = growth.w.pack.params.team;
    expect(course.growth.growthM).toBeGreaterThan(course.profit.growthM);
    expect(course.growth.costs).toBeGreaterThan(course.profit.costs);
    expect(growth.part - profit.part).toBeCloseTo(course.growth.growthM - course.profit.growthM, 12);
    expect(growth.costs / profit.costs).toBeCloseTo(course.growth.costs / course.profit.costs, 8);
    expect(monthOf(growth.w, growth.c) - monthOf(profit.w, profit.c))
      .toBeCloseTo(course.growth.growthM - course.profit.growthM, 7);
    // A company that sells nothing yet has nothing to push.
    const idle = on('growth');
    idle.c.revenueM = 0;
    expect(growthParts(idle.w, idle.c).course).toBe(0);
    idle.w.pack.params.model.traitWeight.seed = 0;
    idle.c.revenueM = REVENUE;
    expect(growthParts(idle.w, idle.c).course).toBe(0);
  });

  it('a boom multiplies what good people add, a giant halves it, the course is untouched', () => {
    /** Growth of the month: what a good commercial executive adds, and what the course adds. */
    const added = (change: (w: World, c: Company) => void) => {
      const month = (skill: number, course: Course) => {
        const w = world();
        const history = Array.from({ length: 12 }, () => ({
          day: w.day, revenue: REVENUE, profit: 0, cash: 0, valuation: 0,
        }));
        const { c } = company(w, { course, history });
        setSkill(inPost(w, c, 'commercial'), skill);
        change(w, c);
        return monthOf(w, c);
      };
      const base = month(AVERAGE, 'balance');
      return { people: month(0.9, 'balance') - base, course: month(AVERAGE, 'growth') - base };
    };
    const { pack } = world();
    const { edgeInBoom } = pack.params.model.cycle;
    const quiet = added(() => {});
    const boom = added((w, c) => { w.markets[c.sectorId]!.heat = 1; });
    const giant = added((w, c) => { w.pack.params.model.edgeHalvedAtRevenueY = annualRevenue(c); });

    expect(quiet.people).toBeCloseTo(pack.params.team.effects.commercialGrowth * (0.9 - AVERAGE), 7);
    expect(edgeInBoom).toBeGreaterThan(0);
    expect(boom.people / quiet.people).toBeCloseTo(1 + edgeInBoom, 5);
    expect(giant.people / quiet.people).toBeCloseTo(0.5, 5);
    const { growthM } = pack.params.team.course.growth;
    for (const { course } of [quiet, boom, giant]) expect(course).toBeCloseTo(growthM, 7);
  });

  it('attention above 100 weakens the CEO', () => {
    const w = world();
    const { c, ceo } = company(w, {}, false);
    setSkill(ceo, 0.8);
    const { ceoGrowth } = w.pack.params.model;
    expect(attentionOf(w, ceo.id)).toBe(100);
    expect(growthParts(w, c).ceo).toBeCloseTo(ceoGrowth * (0.8 - AVERAGE), 12);
    // A chair and three seats elsewhere: 25 points more.
    for (const kind of ['chair', 'director', 'director', 'director'] as const) {
      const other = mkCompany(w, { ceoId: mkPerson(w).id });
      addRole(w, { personId: ceo.id, companyId: other.id, kind, area: null, sinceDay: w.day });
    }
    expect(attentionOf(w, ceo.id)).toBe(125);
    expect(growthParts(w, c).ceo).toBeCloseTo(ceoGrowth * (0.8 * 0.8 - AVERAGE), 12);
  });

  it('for a young company people can count more than the idea', () => {
    const { model, team: { effects } } = loadDataPack(rawFittizioIt).params;
    // The best against the worst in everything: skill from 0.1 to 0.9, fame from one star to four.
    const people = (model.ceoGrowth + effects.commercialGrowth) * 0.8 + (1 + effects.fameSalesY[3]) ** (1 / 12) - 1;
    expect(people).toBeGreaterThan(model.qualityGrowth * 0.8);
    expect(model.traitWeight.seed).toBeGreaterThan(0);
  });
});

describe('costs and quality', () => {
  it('operations and finance cut costs', () => {
    const costs = (area: ExecArea | null, skill = 0.9) => {
      const w = world();
      const { c } = company(w, { employees: 20 });
      if (area !== null) setSkill(inPost(w, c, area), skill);
      return monthlyCosts(w, c, sectorOf(w, c));
    };
    const w = world();
    const { effects } = w.pack.params.team;
    const { model } = w.pack.params;
    const sector = w.pack.sectors[0]!;
    const overhead = model.overheadM.seed * (1 + model.capitalOverhead * sector.capitalIntensity);
    const base = costs(null);
    expect(effects.operationsCosts).toBeGreaterThan(0);
    expect(effects.financeOverhead).toBeGreaterThan(0);
    expect(Math.abs(costs('operations') - base * (1 - effects.operationsCosts * (0.9 - AVERAGE)))).toBeLessThanOrEqual(1);
    // Finance saves on the overhead alone: staff and what varies with revenue cost the same.
    expect(Math.abs(base - costs('finance') - overhead * effects.financeOverhead * (0.9 - AVERAGE))).toBeLessThanOrEqual(1);
    expect(costs('commercial')).toBe(base);
    expect(costs('product')).toBe(base);
  });

  it('an outsider\'s count of the staff says nothing of the team or of the course, nor of a change in them', () => {
    const w = world();
    const { c, execs } = company(w, { course: 'profit', employees: 370, stage: 'growth' });
    issueShares(w, c.id, c.ceoId, 1_000);
    const holder = c.ceoId;
    const outsider = mkPerson(w).id;
    for (const person of execs) setSkill(person, 0.8);
    // Each paid by what everybody thinks of them, as in a world.
    payTeam(w, c);
    // A year of months, so that there are accounts of before the quarter.
    for (let month = 0; month < 4; month++) {
      stepCompanyMonth(w, c);
      w.day += 31;
    }
    const seen = () => [employeesSeen(w, WORLD, c), employeesSeen(w, outsider, c)];
    const before = seen();
    expect(before[0]!.exact).toBe(false);
    // The staff the accounts they read paid for, counted by who knows the team and the course as they are now.
    const past = c.history.filter((point) => point.day <= quarterStart(w.day)).at(-1)!;
    const truth = staffIn(w, c, past);
    // The operations executive turns out poor; the finance one too; one leaves; the course changes; the CEO is paid more.
    setSkill(inPost(w, c, 'operations'), 0.2);
    expect(seen()).toEqual(before);
    setSkill(inPost(w, c, 'finance'), 0.2);
    expect(seen()).toEqual(before);
    vacate(w, c, 'commercial', 'dismissed');
    expect(seen()).toEqual(before);
    c.course = 'growth';
    expect(seen()).toEqual(before);
    c.ceoPayM += 50_000_00;
    c.execs.product!.salaryM += 50_000_00;
    expect(seen()).toEqual(before);
    // Whoever holds shares reads the true figure all along.
    expect(employeesSeen(w, holder, c)).toEqual({ count: c.employees, exact: true });
    // And it is still an honest estimate: within what an outsider's figures are off by, and the rounding.
    const { outsiderFinancialError } = w.pack.params.knowledge;
    expect(before[0]!.count / truth).toBeGreaterThan(1 / (1 + outsiderFinancialError));
    expect(before[0]!.count / truth).toBeLessThan(1 + outsiderFinancialError);
  });

  it('from outside the staff is counted as in the ordinary company of the stage: its team, its pay, its course', () => {
    const count = (course: Course, skill: number, pay: 'ordinary' | 'none') => {
      const w = world();
      const { c, execs } = company(w, { course, employees: 370, stage: 'growth' });
      for (const person of execs) setSkill(person, skill);
      if (pay === 'ordinary') {
        const { ceoPayM, execSalaryM } = w.pack.params.team;
        c.ceoPayM = ceoPayM.growth;
        for (const area of EXEC_AREAS) c.execs[area]!.salaryM = execSalaryM.growth;
      }
      stepCompanyMonth(w, c);
      // The accounts of the month paid for the staff it ended with.
      return { w, c, employees: c.employees, point: c.history.at(-1)! };
    };
    // With nothing to tell it from the ordinary company of its stage, the count is the true one.
    expect(world().pack.params.team.courseByStage.growth).toBe('balance');
    const plain = count('balance', AVERAGE, 'ordinary');
    expect(Math.abs(staffFromOutside(plain.w, plain.c, plain.point) - plain.employees)).toBeLessThanOrEqual(1);
    // Executives who cost nothing are read as fewer staff: the pay of the ordinary ones is taken off all the same.
    // (Without a board the CEO sets their own pay each month, close to that of the stage.)
    const unpaid = count('balance', AVERAGE, 'none');
    const { execSalaryM, postsByStage } = unpaid.w.pack.params.team;
    const taken = (postsByStage.growth * execSalaryM.growth) / unpaid.w.pack.params.model.employeeCostM;
    expect(taken).toBeGreaterThan(5);
    expect(Math.abs(staffFromOutside(unpaid.w, unpaid.c, unpaid.point) - (unpaid.employees - taken))).toBeLessThanOrEqual(1);
    // What the team and the course did to the costs is read as staff: the count is off, by less than the blur.
    for (const [course, skill] of [['growth', 0.1], ['profit', 0.9]] as const) {
      const { w, c, employees, point } = count(course, skill, 'ordinary');
      const off = staffFromOutside(w, c, point) / employees;
      expect(off).not.toBe(1);
      expect(off).toBeGreaterThan(1 / (1 + w.pack.params.knowledge.outsiderFinancialError));
      expect(off).toBeLessThan(1 + w.pack.params.knowledge.outsiderFinancialError);
    }
  });

  it('the staff is still read back from the costs, whatever the team and the course', () => {
    for (const [course, skill] of [['growth', 0.9], ['profit', 0.1], ['balance', 0.5]] as const) {
      const w = world();
      const { c, execs } = company(w, { course, employees: 37 });
      for (const person of execs) setSkill(person, skill);
      stepCompanyMonth(w, c);
      expect(c.employees).toBeGreaterThan(1);
      expect(Math.abs(staffIn(w, c, c.history.at(-1)!) - c.employees)).toBeLessThanOrEqual(1);
    }
  });

  it('product raises quality over time', () => {
    const w = world();
    const { productDriftM, productFadeM } = w.pack.params.team.effects;
    const { c } = company(w);
    setSkill(inPost(w, c, 'product'), 1);
    for (let i = 0; i < 12; i++) stepCompanyMonth(w, c);
    expect(productDriftM).toBeGreaterThan(0);
    // What is added each month, less what fades of what was added before.
    const work = (months: number) => (productDriftM / productFadeM) * (1 - AVERAGE) * (1 - (1 - productFadeM) ** months);
    expect(c.quality).toBeCloseTo(PLAIN + work(12), 12);
    expect(c.polish).toBeCloseTo(work(12), 12);
    // It comes to a limit, and goes back to the idea once somebody average is there.
    for (let i = 0; i < 240; i++) stepCompanyMonth(w, c);
    expect(c.quality).toBeCloseTo(Math.min(0.98, PLAIN + (1 - AVERAGE) * productDriftM / productFadeM), 6);
    setSkill(inPost(w, c, 'product'), AVERAGE);
    for (let i = 0; i < 240; i++) stepCompanyMonth(w, c);
    expect(c.quality).toBeCloseTo(PLAIN, 6);

    const top = company(w, { quality: 0.979 });
    setSkill(inPost(w, top.c, 'product'), 1);
    for (let i = 0; i < 12; i++) stepCompanyMonth(w, top.c);
    expect(top.c.quality).toBe(0.98);
    const bottom = company(w, { quality: 0.021 });
    setSkill(inPost(w, bottom.c, 'product'), 0);
    for (let i = 0; i < 12; i++) stepCompanyMonth(w, bottom.c);
    expect(bottom.c.quality).toBe(0.02);
  });
});

describe('a good head of the product against a poor one', () => {
  /** What two companies the same in all else grow by in each of the first years, good over poor: the ninetieth and the tenth of a hundred of those at work. */
  const years = (w0 = world) => [0.66, 0.29].map((skill) => {
    const w = w0();
    const { c } = company(w);
    setSkill(inPost(w, c, 'product'), skill);
    const sales = [c.revenueM];
    for (let month = 1; month <= 36; month++) {
      stepCompanyMonth(w, c);
      if (month % 12 === 0) sales.push(c.revenueM);
    }
    return sales.slice(1).map((s, i) => s / sales[i]!);
  });

  it('shows from the second year: a tenth to a fifth more on a year of sales, and little in the first', () => {
    const [good, poor] = years();
    const more = good!.map((growth, i) => growth / poor![i]! - 1);
    expect(more[0]).toBeLessThan(0.1);
    for (const later of more.slice(1)) {
      expect(later).toBeGreaterThan(0.1);
      expect(later).toBeLessThan(0.2);
    }
  });
});

describe('each ability counts in its own post alone', () => {
  /** Every figure of the company that the ability of somebody moves. */
  function figures(w: World, c: Company) {
    const { ceo, commercial, quality, fame, course } = growthParts(w, c);
    const { onOverhead, onAll } = costFactors(w, c);
    const roundPrice = openRound(w, c.id, 500_000_00).pricePerShare;
    stepCompanyMonth(w, c);
    return { ceo, commercial, onOverhead, onAll, roundPrice, product: c.polish, others: [quality, fame, course] };
  }
  type Figure = keyof ReturnType<typeof figures>;

  const FIGURES: Record<ExecArea, Figure[]> = {
    finance: ['onOverhead', 'roundPrice'], operations: ['onAll'], commercial: ['commercial'], product: ['product'],
  };

  /** The figures of a company where one person, the CEO or an executive, is good or poor at one thing. */
  function seen(post: ExecArea | 'ceo', team: boolean, ability: Ability, value: number) {
    const w = world();
    const history = Array.from({ length: 12 }, () => ({ day: w.day, revenue: REVENUE, profit: 0, cash: 0, valuation: 0 }));
    const { c, ceo } = company(w, { history }, team);
    issueShares(w, c.id, ceo.id, 1_000_000);
    setAbility(post === 'ceo' ? ceo : inPost(w, c, post), ability, value);
    return figures(w, c);
  }

  const cases: [string, ExecArea | 'ceo', boolean, Ability, Figure[]][] = ABILITIES.flatMap((ability) => [
    // The CEO of a company with every post filled counts for how they lead, and for nothing else.
    [`the CEO, ${ability}`, 'ceo', true, ability, ability === 'lead' ? ['ceo'] : []] as [string, 'ceo', true, Ability, Figure[]],
    // With every post empty, for what each of them asks.
    [`the CEO alone, ${ability}`, 'ceo', false, ability, ability === 'lead' ? ['ceo'] : FIGURES[ability]] as [string, 'ceo', false, Ability, Figure[]],
    ...EXEC_AREAS.map((area): [string, ExecArea, true, Ability, Figure[]] =>
      [`who looks after ${area}, ${ability}`, area, true, ability, ability === area ? FIGURES[area] : []]),
  ]);

  it.each(cases)('%s', (_name, post, team, ability, moved) => {
    const [good, poor] = [seen(post, team, ability, 0.9), seen(post, team, ability, 0.1)];
    const changed = (Object.keys(good) as Figure[]).filter((key) => JSON.stringify(good[key]) !== JSON.stringify(poor[key]));
    expect(changed.sort()).toEqual([...moved].sort());
  });

  it('a great head of finance may be a poor CEO', () => {
    const w = world();
    const { effects } = w.pack.params.team;
    const { c, ceo } = company(w);
    const plain = { overhead: costFactors(w, c).onOverhead, ceo: growthParts(w, c).ceo };
    expect(plain).toEqual({ overhead: 1, ceo: 0 });
    for (const person of [ceo, inPost(w, c, 'finance')]) {
      setAbility(person, 'finance', 0.9);
      setAbility(person, 'lead', 0.3);
    }
    expect(costFactors(w, c).onOverhead).toBeCloseTo(1 - effects.financeOverhead * (0.9 - AVERAGE), 12);
    expect(growthParts(w, c).ceo).toBeCloseTo(w.pack.params.model.ceoGrowth * (0.3 - AVERAGE), 12);
    expect(growthParts(w, c).ceo).toBeLessThan(0);
  });

  it('an empty post is worth what the CEO can do in that area', () => {
    const [good, poor] = [0.9, 0.1].map((operations) => {
      const w = world();
      const { c, ceo } = company(w, {}, false);
      setAbility(ceo, 'operations', operations);
      return { all: costFactors(w, c).onAll, ceo: growthParts(w, c).ceo, vacant: w.pack.params.team.vacantEffect, effects: w.pack.params.team.effects };
    });
    expect(poor!.all - good!.all).toBeCloseTo(good!.effects.operationsCosts * good!.vacant * 0.8, 12);
    expect(good!.ceo).toBe(poor!.ceo);
  });

  it('the figure around which abilities count is that of the pack, and it is not the one of a product', () => {
    const w = world();
    const { c } = company(w);
    const parts = growthParts(w, c);
    expect([parts.ceo, parts.commercial, parts.quality]).toEqual([0, 0, 0]);
    w.pack.params.abilities.centre = 0.5;
    const { model, team: { effects } } = w.pack.params;
    const moved = growthParts(w, c);
    expect(moved.ceo).toBeCloseTo(model.ceoGrowth * (AVERAGE - 0.5), 12);
    expect(moved.commercial).toBeCloseTo(effects.commercialGrowth * (AVERAGE - 0.5), 12);
    expect(moved.quality).toBe(0);
  });
});

describe('rounds', () => {
  /** A company with shares and a year of accounts, whose finance executive has that skill. */
  function raising(finance: number) {
    const w = world();
    const history = Array.from({ length: 12 }, () => ({
      day: w.day, revenue: REVENUE, profit: 0, cash: 0, valuation: 0,
    }));
    const { c, ceo } = company(w, { history });
    issueShares(w, c.id, ceo.id, 1_000_000);
    setSkill(inPost(w, c, 'finance'), finance);
    return { w, c, ceo };
  }

  it('a good finance executive gets a better price in a round', () => {
    const [good, plain] = [raising(0.9), raising(AVERAGE)];
    const { financeRoundPrice } = good.w.pack.params.team.effects;
    expect(financeRoundPrice).toBeGreaterThan(0);
    expect(trueValuation(good.w, good.c)).toBe(trueValuation(plain.w, plain.c));
    const [high, low] = [openRound(good.w, good.c.id, 500_000_00), openRound(plain.w, plain.c.id, 500_000_00)];
    expect(low.pricePerShare).toBeGreaterThan(100);
    expect(Math.abs(high.pricePerShare - low.pricePerShare * (1 + financeRoundPrice * (0.9 - AVERAGE)))).toBeLessThanOrEqual(1);
    expect(trueValuation(good.w, good.c)).toBe(trueValuation(plain.w, plain.c));
  });

  it('investors lean towards famous leaders', () => {
    const { w, c, ceo } = raising(AVERAGE);
    const { perStar } = w.pack.params.model.investing;
    const { fameConviction } = w.pack.params.team.effects;
    const fund = mkFund(w);
    transfer(w, WORLD, fund.id, 10_000_000_00, 'seed');
    const profile = mkInvestor(w, fund.id);
    const round = openRound(w, c.id, 500_000_00);

    // What the investor would pay for a share of a company led by somebody of average fame.
    const seen = [stars(w, fund.id, c, 'quality'), stars(w, fund.id, c, 'ceo')];
    const average = seen.reduce((sum, { low, high }) => sum + (low + high) / 2, 0) / seen.length;
    const conviction = 1 + perStar * (average - (AVERAGE_STARS + averagePersonStars(w)) / 2);
    const plain = (aiEstimateValue(w, fund.id, c.id) / c.sharesOutstanding) * conviction;
    expect(fameConviction * 0.6 / conviction).toBeGreaterThan(0.02);
    // Just too dear for them, with nothing asked beyond the price.
    round.pricePerShare = Math.ceil(plain * 1.01);
    expect(ceo.repIndustry).toBe(w.pack.params.fame.centre);
    expect(chooseTicket(w, profile, round, 0)).toBeNull();
    ceo.repIndustry = 0.9;
    expect(chooseTicket(w, profile, round, 0)).not.toBeNull();
    // Fame below the centre puts them off as much.
    round.pricePerShare = Math.floor(plain * 0.99);
    ceo.repIndustry = w.pack.params.fame.centre;
    expect(chooseTicket(w, profile, round, 0)).not.toBeNull();
    ceo.repIndustry = 0;
    expect(chooseTicket(w, profile, round, 0)).toBeNull();
  });
});

describe('the course', () => {
  /** An idea that burns `loss` a month and has cash for `months` months. */
  function burning(w: World, months: number, over: Partial<Company> = {}) {
    const loss = 100_000_00;
    const history = Array.from({ length: 3 }, () => ({
      day: w.day, revenue: 0, profit: -loss, cash: 0, valuation: 0,
    }));
    const { c } = company(w, { stage: 'idea', revenueM: 0, course: 'growth', history, ...over }, false);
    transfer(w, WORLD, c.id, months * loss, 'seed');
    return c;
  }

  it('is that of the stage while there is cash, and a step towards profit when it is short', () => {
    const w = world();
    const { courseByStage, courseCashMonths } = w.pack.params.team;
    expect(courseByStage.idea).toBe('growth');
    const rich = burning(w, courseCashMonths + 1);
    expect(wantedCourse(w, rich)).toBe('growth');
    const short = burning(w, courseCashMonths - 2);
    expect(wantedCourse(w, short)).toBe('balance');
    short.course = 'balance';
    expect(wantedCourse(w, short)).toBe('profit');
    short.course = 'profit';
    expect(wantedCourse(w, short)).toBe('profit');
    // While it is raising, the money is on its way: it holds the course of its stage.
    issueShares(w, short.id, short.ceoId, 1_000);
    openRound(w, short.id, 100_000_00);
    expect(wantedCourse(w, short)).toBe('growth');
    for (const stage of ['seed', 'early', 'growth', 'mature', 'decline'] as const) {
      expect(wantedCourse(w, burning(w, 100, { stage }))).toBe(courseByStage[stage]);
    }
  });

  it('a company without a board changes course by itself when cash is short', () => {
    const w = world();
    w.pack.params.model.founding.existingFounderProbability = 0;
    for (const sector of w.pack.sectors) sector.foundingRate = 0;
    w.day = dayFromIso('2027-03-31');
    // Investors have just said no: it cannot count on a round. And it has kept its course for a year:
    // one taken in the last two quarters could not be changed yet (matters.test.ts).
    const long = { lastFailedRoundDay: w.day, courseSinceDay: w.day - 365 };
    const c = burning(w, 4, long);
    const governed = burning(w, 4, long);
    const director = mkPerson(w).id;
    mkBoard(w, governed, [director]);
    advanceDay(w);
    expect(c.course).toBe('balance');
    // With a board, the course is the board's to change: it is asked today, and has not voted yet.
    expect(governed.course).toBe('growth');
    expect(Object.values(w.motions).filter((m) => m.kind === 'course')).toMatchObject([
      { companyId: governed.id, body: 'board', payload: { course: 1 } },
    ]);
    expect(balance(w, c.id)).toBeGreaterThan(0);
  });

  it('tells who holds shares that it changed, and nobody when it did not', () => {
    const w = world();
    const { c } = company(w, { course: 'growth' });
    const { id: player } = mkPerson(w, { isPlayer: true });
    w.playerId = player;
    setCourse(w, c, 'balance');
    expect(c.course).toBe('balance');
    expect(w.news).toEqual([]);
    issueShares(w, c.id, player, 100);
    setCourse(w, c, 'balance');
    expect(w.news).toEqual([]);
    const { nextId, rng } = structuredClone(w);
    setCourse(w, c, 'profit');
    expect(c.course).toBe('profit');
    expect(w.news).toMatchObject([
      { kind: 'courseChanged', companyId: c.id, concernsPlayer: true, data: { name: c.name, course: 'profit' } },
    ]);
    // Telling the player takes nothing from the world: what follows is the same with or without them.
    expect([w.nextId, w.rng]).toEqual([nextId, rng]);
    expect(w.news[0]!.id).toBeLessThan(0);
    expect(w.playerNewsCount).toBe(1);
    // Another change, or the same on another day or in another company, is another piece of news.
    setCourse(w, c, 'growth');
    const other = company(w, { course: 'growth' }).c;
    issueShares(w, other.id, player, 100);
    setCourse(w, other, 'profit');
    w.day += 1;
    setCourse(w, c, 'profit');
    expect(new Set(w.news.map((n) => n.id)).size).toBe(4);
    expect(w.news.every((n) => Number.isSafeInteger(n.id))).toBe(true);
  });
});

describe('prices', () => {
  it('nothing here moves a price at once', () => {
    const w = mkWorld(1);
    const history = Array.from({ length: 12 }, () => ({
      day: w.day, revenue: REVENUE, profit: 100_000_00, cash: 0, valuation: 0,
    }));
    const { c, ceo } = company(w, { history, nameFactor: 1.2, marketView: 0.9, course: 'growth' }, false);
    issueShares(w, c.id, ceo.id, 1_000_000);
    transfer(w, WORLD, c.id, 5_000_000_00, 'seed');
    const seen = () => [trueValuation(w, c), c.nameFactor, c.marketView, c.maturity, c.price];
    const before = seen();
    expect(before[0]).toBeGreaterThan(0);
    for (const area of EXEC_AREAS) {
      hireExec(w, c, area, mkPerson(w, { skill: 0.95, repIndustry: 0.9 }).id, false);
      expect(seen()).toEqual(before);
    }
    setCourse(w, c, 'profit');
    expect(seen()).toEqual(before);
    chair(w, c, 0.95);
    expect(seen()).toEqual(before);
    c.board!.chairId = null;
    expect(seen()).toEqual(before);
  });
});

describe('an old game', () => {
  it('in an old game the team moves nothing', () => {
    /** The same company in the same world; `withTeam` gives it the best of everything. */
    const twin = (withTeam: boolean) => {
      const w = world();
      w.pack.params.team = { ...structuredClone(TEAM_FOR_OLD_GAMES), board: w.pack.params.team.board };
      // The noise of a month is there, and the same for both.
      w.pack.params.model.noiseSd.seed = rawNoise;
      const history = Array.from({ length: 12 }, () => ({
        day: w.day, revenue: REVENUE, profit: 0, cash: 0, valuation: 0,
      }));
      const { c, ceo } = company(w, { history, employees: 20 }, false);
      issueShares(w, c.id, ceo.id, 1_000_000);
      const people = EXEC_AREAS.map(() => mkPerson(w, { skill: 0.9 }));
      const famous = mkPerson(w, { repIndustry: 0.95 });
      if (withTeam) {
        EXEC_AREAS.forEach((area, i) => {
          c.execs[area] = { personId: people[i]!.id, sinceDay: w.day, salaryM: 0 };
          addRole(w, { personId: people[i]!.id, companyId: c.id, kind: 'cLevel', area, sinceDay: w.day });
        });
        c.board = board(famous.id);
        addRole(w, { personId: famous.id, companyId: c.id, kind: 'chair', area: null, sinceDay: w.day });
        c.course = 'growth';
        ceo.repIndustry = 0.9;
      }
      const round = openRound(w, c.id, 500_000_00);
      const profile = mkInvestor(w, mkFund(w).id);
      transfer(w, WORLD, profile.holderId, 10_000_000_00, 'seed');
      const ticket = chooseTicket(w, profile, round, 1);
      for (let i = 0; i < 6; i++) stepCompanyMonth(w, c);
      return { c, round, ticket, rng: w.rng };
    };
    const rawNoise = loadDataPack(rawFittizioIt).params.model.noiseSd.seed;
    expect(rawNoise).toBeGreaterThan(0);
    const [led, alone] = [twin(true), twin(false)];
    expect(led.c.revenueM).toBe(alone.c.revenueM);
    expect(led.c.costsM).toBe(alone.c.costsM);
    expect(led.c.history).toEqual(alone.c.history);
    expect(led.c.quality).toBe(alone.c.quality);
    expect(led.c.employees).toBe(alone.c.employees);
    expect(led.round.pricePerShare).toBe(alone.round.pricePerShare);
    expect(led.ticket).toBe(alone.ticket);
    expect(led.rng).toEqual(alone.rng);
    expect(led.c.revenueM).not.toBe(REVENUE);
  });
});
