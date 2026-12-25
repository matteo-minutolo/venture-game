/** Those at the top of a company: who is open to a post, who is hired, paid, dismissed and taken away. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { abilityOf } from '../../src/engine/abilities';
import { setChair } from '../../src/engine/board';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { addMonths, dayFromIso } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { loadDataPack, sectorById } from '../../src/engine/datapack';
import { fameOf } from '../../src/engine/fame';
import { monthlyCosts, runwayMonths, stepCompanyMonth } from '../../src/engine/financials';
import { checkInvariants } from '../../src/engine/invariants';
import { abilityStars } from '../../src/engine/knowledge';
import { balance, totalCash, transfer } from '../../src/engine/ledger';
import { endCompany, stepFoundingMonth } from '../../src/engine/lifecycle';
import { settleDeath } from '../../src/engine/people';
import { addRole, attentionOf, rolesOf } from '../../src/engine/roles';
import {
  appeal, appointCeo, areaSkill, EXEC_AREAS, findCandidates, hireBest, hireExec, leadSkill, leaveAllPosts,
  refillTalent, rejoinTalent, salaryFor, shedOverload, stepTeamMonth, teamPayM, vacate,
} from '../../src/engine/team';
import { advanceDays } from '../../src/engine/tick';
import { ABILITIES, WORLD } from '../../src/engine/types';
import type { Ability, Board, Company, ExecArea, Id, MonthPoint, Person, World } from '../../src/engine/types';
import { staffIn, trueValuation } from '../../src/engine/valuation';
import { createWorld } from '../../src/engine/worldgen';
import { mkBoard, mkCompany, mkPerson, mkWorld, setSkill, withPlayer } from './helpers';

// Itself, unless a test puts opinions that are never wrong in its place.
vi.mock('../../src/engine/knowledge', async (original) => {
  const knowledge = await original<typeof import('../../src/engine/knowledge')>();
  return { ...knowledge, abilityStars: vi.fn(knowledge.abilityStars) };
});

const EMPTY_BOARD = (): Board => ({ size: 3, seats: [], chairId: null, investorRights: [] });
const middle = ({ low, high }: { low: number; high: number }) => (low + high) / 2;

/** A world in which nobody leaves by chance, so that each test sees only what it asks for. */
function quiet(w: World = mkWorld(1)): World {
  Object.assign(w.pack.params.team, { quitYearly: 0, ceoQuitYearly: 0, grantProbability: 0 });
  return w;
}

/** Puts the person in the post by hand, as if hired `months` months ago. */
function put(w: World, c: Company, area: ExecArea, personId: Id, salaryM = 0, months = 0): void {
  const sinceDay = addMonths(w.day, -months);
  c.execs[area] = { personId, sinceDay, salaryM };
  addRole(w, { personId, companyId: c.id, kind: 'cLevel', area, sinceDay });
}

/** A full team of new people of that skill. */
function fullTeam(w: World, c: Company, skill = 0.5): Person[] {
  return EXEC_AREAS.map((area) => {
    const person = mkPerson(w, { skill });
    put(w, c, area, person.id);
    return person;
  });
}

/** A seat on the board of another company, taken on that day. */
function seatElsewhere(w: World, personId: Id, sinceDay: number): Company {
  const other = mkCompany(w, { ceoId: mkPerson(w).id, board: EMPTY_BOARD() });
  other.board!.seats.push({ personId, kind: 'independent', holderId: null, sinceDay });
  addRole(w, { personId, companyId: other.id, kind: 'director', area: null, sinceDay });
  return other;
}

/** The last three months of a company that loses `lossM` a month, with `months` months of cash left. */
function burning(w: World, c: Company, lossM: number, months: number): void {
  c.history = [0, 1, 2].map((i): MonthPoint => ({ day: w.day - 90 + 30 * i, revenue: 0, profit: -lossM, cash: 0, valuation: 0 }));
  const cash = Math.round(lossM * months) - balance(w, c.id);
  if (cash >= 0) transfer(w, WORLD, c.id, cash, 'seed');
  else transfer(w, c.id, WORLD, -cash, 'costs');
}

/** People open to a post, of that skill and of average fame. */
function pool(w: World, n: number, skill = 0.5): Id[] {
  const ids = Array.from({ length: n }, () => mkPerson(w, { skill, repIndustry: 0.3 }).id);
  w.talent = [...w.talent, ...ids].sort((a, b) => a - b);
  return ids;
}

const posts = (c: Company) => EXEC_AREAS.map((area) => c.execs[area]?.personId ?? null);

describe('pay', () => {
  it('pays salaries through the ledger, and counts them in the accounts', () => {
    const w = quiet();
    const ceo = mkPerson(w);
    const finance = mkPerson(w);
    // With a board that somebody sits on, the pay of the CEO is what the board has set.
    const c = mkCompany(w, { ceoId: ceo.id, ceoPayM: 300_000, revenueM: 20_000_00, employees: 4 });
    mkBoard(w, c, [mkPerson(w).id]);
    put(w, c, 'finance', finance.id, 400_000);
    transfer(w, WORLD, c.id, 1_000_000_00, 'seed');
    const before = balance(w, c.id);
    expect(teamPayM(c)).toBe(700_000);

    stepCompanyMonth(w, c);

    expect(c.costsM).toBe(monthlyCosts(w, c, sectorById(w.pack, c.sectorId)) + 700_000);
    expect(balance(w, c.id) - before).toBe(c.revenueM - c.costsM);
    expect(c.history.at(-1)!.profit).toBe(c.revenueM - c.costsM);
    // 70% of a salary is spent at once.
    expect(w.pack.params.team.livingShare).toBe(0.7);
    expect(balance(w, finance.id)).toBe(120_000);
    expect(balance(w, ceo.id)).toBe(90_000);
    expect(totalCash(w)).toBe(0);
  });

  it('lets the CEO of a company without a board take the pay of the stage, and nobody be paid for leading nothing', () => {
    const w = quiet();
    const ceo = mkPerson(w);
    const c = mkCompany(w, { ceoId: ceo.id, stage: 'early', ceoPayM: 1 });
    const headless = mkCompany(w, { stage: 'early', ceoPayM: 0 });
    stepCompanyMonth(w, c);
    stepCompanyMonth(w, headless);
    expect(c.ceoPayM).toBe(salaryFor(w, c, ceo.id, 'ceo'));
    expect(c.ceoPayM).toBeGreaterThan(0);
    expect(balance(w, ceo.id)).toBe(c.ceoPayM - Math.round(0.7 * c.ceoPayM));
    expect(headless.ceoPayM).toBe(0);
    expect(headless.costsM).toBe(monthlyCosts(w, headless, sectorById(w.pack, headless.sectorId)));
    expect(totalCash(w)).toBe(0);
  });

  it('an outsider still counts the staff roughly right', () => {
    const w = quiet();
    const ceo = mkPerson(w);
    const c = mkCompany(w, { ceoId: ceo.id, stage: 'growth', revenueM: 400_000_00, employees: 40 });
    fullTeam(w, c).forEach((_, i) => (c.execs[EXEC_AREAS[i]!]!.salaryM = 1_000_000));
    stepCompanyMonth(w, c);
    expect(teamPayM(c)).toBeGreaterThan(4_000_000);
    expect(Math.abs(staffIn(w, c, c.history.at(-1)!) - c.employees)).toBeLessThanOrEqual(1);
  });

  it('prices a post by the public stars, not by the truth', () => {
    const w = quiet();
    // So wide a public opinion that a poor person and a good one may look the same.
    w.pack.params.knowledge.outsiderStarsHalfWidth = 2.5;
    const c = mkCompany(w, { stage: 'growth' });
    const poor = Array.from({ length: 60 }, () => mkPerson(w, { skill: 0.2 }).id);
    const good = Array.from({ length: 60 }, () => mkPerson(w, { skill: 0.9 }).id);
    const seen = (id: Id) => JSON.stringify((['lead', 'finance'] as const).map((ability) => abilityStars(w, WORLD, id, ability)));
    const twin = poor.map((a) => [a, good.find((b) => seen(b) === seen(a))] as const).find(([, b]) => b !== undefined);
    expect(twin).toBeDefined();
    const [a, b] = twin!;
    for (const post of ['ceo', 'finance'] as const) {
      expect(salaryFor(w, c, a, post)).toBe(salaryFor(w, c, b!, post));
    }
    // The figure of the stage for three stars, 15% more or less for each star.
    const { execSalaryM, salaryPerStar } = w.pack.params.team;
    for (const id of [...poor, ...good]) {
      const stars = middle(abilityStars(w, WORLD, id, 'product'));
      expect(salaryFor(w, c, id, 'product')).toBe(Math.round(execSalaryM.growth * (1 + salaryPerStar * (stars - 3))));
    }
    const looks = (id: Id) => middle(abilityStars(w, WORLD, id, 'product'));
    const byStars = [...poor, ...good].sort((x, y) => looks(x) - looks(y));
    expect(salaryFor(w, c, byStars.at(-1)!, 'product')).toBeGreaterThan(salaryFor(w, c, byStars[0]!, 'product'));
  });
});

describe('prices', () => {
  it('a new CEO moves no price that day', () => {
    for (const skill of [0.02, 0.5, 0.98]) {
      const w = quiet();
      const history = Array.from({ length: 24 }, (_, i): MonthPoint => ({
        day: w.day - 30 * (24 - i), revenue: 50_000_00, profit: 5_000_00, cash: 0, valuation: 0,
      }));
      const young = mkCompany(w, { ceoId: mkPerson(w).id, stage: 'early', revenueM: 50_000_00, employees: 5, history: [...history], nameFactor: 1.3 });
      const listed = mkCompany(w, {
        ceoId: mkPerson(w).id, stage: 'mature', listed: true, price: 12_34, marketView: 1.1,
        revenueM: 50_000_00, employees: 5, history: [...history],
      });
      for (const c of [young, listed]) {
        issueShares(w, c.id, mkPerson(w).id, 1_000_000);
        const before = { value: trueValuation(w, c), nameFactor: c.nameFactor, marketView: c.marketView, maturity: c.maturity, price: c.price };
        const ceo = appointCeo(w, c, mkPerson(w, { skill }).id, 'dismissed');
        expect(c.ceoId).toBe(ceo.id);
        expect({ value: trueValuation(w, c), nameFactor: c.nameFactor, marketView: c.marketView, maturity: c.maturity, price: c.price })
          .toEqual(before);
        // Whoever comes by the company's own choice changes nothing either.
        appointCeo(w, c, null, 'resigned');
        hireExec(w, c, 'finance', mkPerson(w, { skill }).id);
        vacate(w, c, 'finance', 'dismissed');
        leaveAllPosts(w, c.ceoId, 'died');
        expect({ value: trueValuation(w, c), nameFactor: c.nameFactor, marketView: c.marketView, maturity: c.maturity, price: c.price })
          .toEqual(before);
      }
      // The market then changes its mind about the name by its monthly step, and no faster.
      const { monthlyStep } = w.pack.params.model.reputation;
      const was = young.nameFactor;
      stepCompanyMonth(w, young);
      expect(Math.abs(Math.log(young.nameFactor / was))).toBeLessThanOrEqual(monthlyStep + 1e-12);
    }
  });
});

describe('the ability of the post', () => {
  const real = vi.mocked(abilityStars).getMockImplementation()!;
  afterEach(() => { vi.mocked(abilityStars).mockImplementation(real); });

  /** Everybody tells exactly what a person can do, ability by ability: what the post asks for is then plain to see. */
  function seeEverything(): void {
    vi.mocked(abilityStars).mockImplementation((w, _observer, personId, ability) => {
      const stars = 1 + 4 * abilityOf(w, personId, ability).now;
      return { low: stars, high: stars };
    });
  }

  /** Somebody good at one thing and poor at the others. */
  function goodAt(w: World, ability: Ability, good = 0.9, poor = 0.1): Person {
    const now = ABILITIES.map((a) => (a === ability ? good : poor));
    return mkPerson(w, { abilities: [...now, ...now] });
  }

  it('pays and hires by the ability of the post', () => {
    seeEverything();
    const w = quiet();
    const c = mkCompany(w, { ceoId: mkPerson(w).id, stage: 'mature' });
    // A company that nobody refuses.
    w.pack.params.team.appeal.slack = 1;
    const { execSalaryM, ceoPayM, salaryPerStar } = w.pack.params.team;
    w.talent = ABILITIES.map((ability) => goodAt(w, ability).id);
    const [lead, ...specialists] = w.talent;
    for (const [i, area] of EXEC_AREAS.entries()) {
      const person = specialists[i]!;
      expect(salaryFor(w, c, person, area)).toBe(Math.round(execSalaryM.mature * (1 + salaryPerStar * 1.6)));
      expect(salaryFor(w, c, person, 'ceo')).toBe(Math.round(ceoPayM.mature * (1 + salaryPerStar * -1.6)));
      expect(hireBest(w, c, area)!.personId).toBe(person);
    }
    expect(salaryFor(w, c, lead!, 'ceo')).toBe(Math.round(ceoPayM.mature * (1 + salaryPerStar * 1.6)));
    // Leading is another trade: whoever can do it is preferred to the best at anything else.
    expect(appointCeo(w, c, null, 'resigned').id).toBe(lead);
  });

  it('dismisses who is poor at the post they hold, however good at the rest', () => {
    seeEverything();
    const w = quiet();
    const c = mkCompany(w, { ceoId: mkPerson(w).id });
    burning(w, c, 10_000_00, 6);
    const misplaced = goodAt(w, 'lead');
    const right = goodAt(w, 'product');
    put(w, c, 'finance', misplaced.id, 0, 13);
    put(w, c, 'product', right.id, 0, 13);
    stepTeamMonth(w, c);
    expect(posts(c)).toEqual([null, null, null, right.id]);
  });

  it('asks everybody\'s opinion for the pay, and that of whoever chooses for a hire', () => {
    const w = quiet();
    const c = mkCompany(w, { ceoId: mkPerson(w).id });
    burning(w, c, 10_000_00, 24);
    const [id] = pool(w, 1);
    vi.mocked(abilityStars).mockClear();
    expect(hireBest(w, c, 'operations')!.personId).toBe(id);
    const asked = vi.mocked(abilityStars).mock.calls.map(([, observer, person, ability]) => [observer, person, ability]);
    expect(asked).toContainEqual([c.ceoId, id, 'operations']);
    expect(asked).toContainEqual([WORLD, id, 'operations']);
    expect(asked.every(([, , ability]) => ability === 'operations')).toBe(true);
  });

  it('a refusal says no more than the public stars do', () => {
    const w = quiet();
    const c = mkCompany(w, { ceoId: mkPerson(w).id });
    burning(w, c, 10_000_00, 0);
    const ids = pool(w, 5);
    const told = (post: ExecArea | 'ceo', skill: number, id: Id) => {
      setSkill(w.persons[id]!, skill);
      return JSON.stringify(abilityStars(w, WORLD, id, post === 'ceo' ? 'lead' : post));
    };
    for (const post of [...EXEC_AREAS, 'ceo'] as const) {
      for (const id of ids) {
        // Two abilities that look the same from outside, with what the company can ask for between them.
        const looks = told(post, 0.6, id);
        const alike = [0.45, 0.48, 0.52, 0.55, 0.65, 0.68, 0.72].filter((skill) => told(post, skill, id) === looks);
        expect(alike.length).toBeGreaterThan(0);
        w.talent = [id];
        for (const skill of alike) {
          w.pack.params.team.appeal.slack = (0.6 + skill) / 2 - appeal(w, c);
          const found = [0.6, skill].map((truth) => {
            setSkill(w.persons[id]!, truth);
            return findCandidates(w, c, post);
          });
          expect(found[0]).toEqual(found[1]);
        }
      }
    }
  });

  it('takes who comes by the middle of the public stars, in a game where abilities grow', () => {
    const w = quiet();
    const c = mkCompany(w, { ceoId: mkPerson(w).id });
    burning(w, c, 10_000_00, 0);
    for (const skill of [0.1, 0.35, 0.6, 0.85]) {
      const [id] = pool(w, 1, skill);
      w.talent = [id!];
      const looks = (middle(abilityStars(w, WORLD, id!, 'commercial')) - 1) / 4;
      w.pack.params.team.appeal.slack = looks - appeal(w, c) + 1e-9;
      expect(findCandidates(w, c, 'commercial')).toEqual([id]);
      w.pack.params.team.appeal.slack -= 2e-9;
      expect(findCandidates(w, c, 'commercial')).toEqual([]);
    }
  });

  it('and by the truth, as ever, in one where they do not', () => {
    const w = quiet();
    w.pack.params.abilities.grows = false;
    const c = mkCompany(w, { ceoId: mkPerson(w).id });
    burning(w, c, 10_000_00, 0);
    for (const skill of [0.1, 0.35, 0.6, 0.85]) {
      const [id] = pool(w, 1, skill);
      w.talent = [id!];
      w.pack.params.team.appeal.slack = skill - appeal(w, c) + 1e-9;
      expect(findCandidates(w, c, 'commercial')).toEqual([id]);
      w.pack.params.team.appeal.slack -= 2e-9;
      expect(findCandidates(w, c, 'commercial')).toEqual([]);
    }
  });
});

describe('the pool of people open to a post', () => {
  it('drops who died, grew old or found a post, and is filled up to one person for every two companies', () => {
    const w = quiet();
    for (let i = 0; i < 5; i++) mkCompany(w, { ceoId: mkPerson(w).id });
    const [dead, old, busy, free] = pool(w, 4);
    w.persons[dead!]!.deathDay = w.day;
    w.families[0]!.memberIds = w.families[0]!.memberIds.filter((id) => id !== dead);
    w.persons[old!]!.birthDay = dayFromIso('1950-01-01');
    put(w, w.companies[w.companyIds[0]!]!, 'finance', busy!);
    const before = Object.keys(w.persons).length;

    refillTalent(w);

    expect(w.talent[0]).toBe(free);
    expect(Object.keys(w.persons)).toHaveLength(before + 2);
    expect(w.talent).toEqual([...w.talent].sort((a, b) => a - b));
    expect(w.talent).toHaveLength(3);
    expect(checkInvariants(w)).toEqual([]);
    // Full: nobody is added.
    refillTalent(w);
    expect(Object.keys(w.persons)).toHaveLength(before + 2);
  });

  it('takes back those who leave a post, unless it already holds twice its target', () => {
    const w = quiet();
    const c = mkCompany(w, { ceoId: mkPerson(w).id });
    const [first, second, third] = [mkPerson(w), mkPerson(w), mkPerson(w)];
    put(w, c, 'finance', first.id);
    put(w, c, 'product', second.id);
    put(w, c, 'commercial', third.id);
    // One company: a target of one person, room for two.
    vacate(w, c, 'product', 'resigned');
    vacate(w, c, 'finance', 'resigned');
    vacate(w, c, 'commercial', 'resigned');
    expect(w.talent).toEqual([first.id, second.id]);
    // Nobody is there twice, and neither the player nor the dead ever.
    rejoinTalent(w, first.id);
    expect(w.talent).toEqual([first.id, second.id]);
  });

  it('gets back those who led or worked in a company that ends', () => {
    const w = quiet();
    for (let i = 0; i < 3; i++) mkCompany(w, { ceoId: mkPerson(w).id });
    const ceo = mkPerson(w);
    const c = mkCompany(w, { ceoId: ceo.id });
    const [exec] = fullTeam(w, c);
    issueShares(w, c.id, ceo.id, 100);
    endCompany(w, c.id, 'liquidated');
    expect(w.talent).toContain(ceo.id);
    expect(w.talent).toContain(exec!.id);
    expect(rolesOf(w, ceo.id)).toEqual([]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('gives no founder who already works at the top of a company', () => {
    const w = quiet(mkWorld(3));
    const c = mkCompany(w, { ceoId: mkPerson(w).id });
    const exec = mkPerson(w);
    put(w, c, 'finance', exec.id);
    Object.assign(w.pack.params.model.founding, { existingFounderProbability: 1 });
    for (const sector of w.pack.sectors) sector.foundingRate = 24;
    stepFoundingMonth(w);
    const founders = new Set(Object.values(w.companies).flatMap((company) => Object.keys(company.shares).map(Number)));
    expect(founders.size).toBeGreaterThan(0);
    expect(founders.has(exec.id)).toBe(false);
    expect(founders.has(c.ceoId)).toBe(false);
  });
});

describe('hiring', () => {
  it('fills one empty post a month when there is cash for it', () => {
    const w = quiet();
    const c = mkCompany(w, { ceoId: mkPerson(w).id, stage: 'early' });
    burning(w, c, 10_000_00, 12);
    pool(w, 5);
    expect(runwayMonths(w, c)).toBe(12);

    stepTeamMonth(w, c);

    const { commercial } = c.execs;
    expect(posts(c)).toEqual([null, null, commercial!.personId, null]);
    expect(commercial).toEqual({ personId: commercial!.personId, sinceDay: w.day, salaryM: salaryFor(w, c, commercial!.personId, 'commercial') });
    expect(w.talent).toHaveLength(4);
    expect(w.talent).not.toContain(commercial!.personId);
    expect(rolesOf(w, commercial!.personId)).toEqual([
      { personId: commercial!.personId, companyId: c.id, kind: 'cLevel', area: 'commercial', sinceDay: w.day },
    ]);
    // The next month the next post of the order, and no more than the stage wants.
    stepTeamMonth(w, c);
    stepTeamMonth(w, c);
    expect(posts(c).filter((id) => id !== null)).toHaveLength(w.pack.params.team.postsByStage.early);
    expect(c.execs.product).not.toBeNull();
    expect(checkInvariants(w)).toEqual([]);
  });

  it('hires nobody with two months of cash and a loss, and with a profit hires all the same', () => {
    const w = quiet();
    const short = mkCompany(w, { ceoId: mkPerson(w).id });
    burning(w, short, 10_000_00, 4);
    const earning = mkCompany(w, { ceoId: mkPerson(w).id });
    earning.history = [{ day: w.day - 30, revenue: 100, profit: 50, cash: 0, valuation: 0 }];
    pool(w, 5);
    stepTeamMonth(w, short);
    expect(posts(short)).toEqual([null, null, null, null]);
    stepTeamMonth(w, earning);
    expect(earning.execs.commercial).not.toBeNull();
  });

  it('takes whoever looks best to the CEO, the lowest id among equals', () => {
    const w = quiet();
    const c = mkCompany(w, { ceoId: mkPerson(w).id });
    burning(w, c, 10_000_00, 24);
    const ids = pool(w, 5, 0.3);
    const looks = (id: Id) => middle(abilityStars(w, c.ceoId, id, 'commercial'));
    const best = ids.find((id) => looks(id) === Math.max(...ids.map(looks)));
    stepTeamMonth(w, c);
    expect(c.execs.commercial!.personId).toBe(best);
  });

  it('the best refuse a weak company', () => {
    const w = quiet();
    const ceo = mkPerson(w, { repIndustry: 0.3 });
    const c = mkCompany(w, { ceoId: ceo.id });
    burning(w, c, 10_000_00, 0);
    const { byStage, slack, perFame, perRunwayYear } = w.pack.params.team.appeal;
    expect([byStage.seed, slack, perFame]).toEqual([0.35, 0.25, 0.5]);
    expect(appeal(w, c)).toBe(0.35);
    pool(w, 5, 0.9);
    expect(findCandidates(w, c, 'commercial')).toEqual([]);
    expect(findCandidates(w, c, 'ceo')).toEqual([]);
    // A famous leader brings them.
    ceo.repIndustry = 0.95;
    expect(appeal(w, c)).toBeCloseTo(0.35 + 0.5 * 0.65, 12);
    expect(findCandidates(w, c, 'commercial')).toHaveLength(5);
    expect(findCandidates(w, c, 'commercial')).toEqual([...w.talent]);
    // Cash counts too, up to two years of it.
    ceo.repIndustry = 0.3;
    burning(w, c, 10_000_00, 60);
    expect(appeal(w, c)).toBeCloseTo(0.35 + 2 * perRunwayYear, 12);
  });

  it('looks at five people of the pool at most, and never at who is dead or has too much to do', () => {
    const w = quiet();
    const c = mkCompany(w, { ceoId: mkPerson(w).id });
    burning(w, c, 10_000_00, 24);
    const ids = pool(w, 40);
    const found = findCandidates(w, c, 'finance');
    expect(found).toHaveLength(5);
    expect(found).toEqual([...found].sort((a, b) => a - b));
    expect(new Set(found).size).toBe(5);
    // Over many searches everybody is looked at.
    const all = new Set(found);
    for (let i = 0; i < 60; i++) for (const id of findCandidates(w, c, 'finance')) all.add(id);
    expect(all.size).toBe(40);
    for (const id of ids.slice(0, 20)) w.persons[id]!.deathDay = w.day;
    // Eleven seats elsewhere: 55 points, no room for a post of 50.
    for (let i = 0; i < 11; i++) for (const id of ids.slice(20, 30)) seatElsewhere(w, id, w.day);
    for (let i = 0; i < 30; i++) {
      for (const id of findCandidates(w, c, 'finance')) expect(ids.indexOf(id)).toBeGreaterThanOrEqual(30);
    }
  });

  it('may give shares to who joins a private company that is not yet mature, and never when a world is made', () => {
    const w = quiet();
    Object.assign(w.pack.params.team, { grantProbability: 1 });
    const [min, max] = w.pack.params.team.grantPart;
    const founder = mkPerson(w);
    const young = mkCompany(w, { ceoId: founder.id, stage: 'growth' });
    const mature = mkCompany(w, { ceoId: mkPerson(w).id, stage: 'mature' });
    const listed = mkCompany(w, { ceoId: mkPerson(w).id, stage: 'growth', listed: true, price: 100 });
    for (const c of [young, mature, listed]) issueShares(w, c.id, founder.id, 1_000_000);
    const [a, b, c2, d] = [mkPerson(w), mkPerson(w), mkPerson(w), mkPerson(w)];

    hireExec(w, young, 'finance', a.id);
    const part = young.shares[a.id]! / young.sharesOutstanding;
    expect(part).toBeGreaterThanOrEqual(min - 1e-6);
    expect(part).toBeLessThanOrEqual(max + 1e-6);
    expect(young.shares[founder.id]).toBe(1_000_000);
    hireExec(w, young, 'product', b.id, false);
    expect(young.shares[b.id]).toBeUndefined();
    hireExec(w, mature, 'finance', c2.id);
    hireExec(w, listed, 'finance', d.id);
    expect(mature.sharesOutstanding).toBe(1_000_000);
    expect(listed.sharesOutstanding).toBe(1_000_000);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('gives its executives no more than a part of the company in any twelve months', () => {
    const w = quiet();
    // Every hire gets the most a hire may get: one per cent.
    Object.assign(w.pack.params.team, { grantProbability: 1, grantPart: [0.01, 0.01] });
    expect(w.pack.params.team.grantYearlyCap).toBe(0.02);
    const founder = mkPerson(w);
    const c = mkCompany(w, { ceoId: founder.id, stage: 'growth' });
    issueShares(w, c.id, founder.id, 1_000_000);
    const granted = () => c.sharesOutstanding - 1_000_000;
    const hire = (area: ExecArea) => {
      const person = mkPerson(w);
      hireExec(w, c, area, person.id);
      return c.shares[person.id] ?? 0;
    };
    expect(hire('finance')).toBe(10_101);
    expect(hire('operations')).toBeGreaterThan(10_101);
    // The third gets what is left of the two per cent, less than a fortieth of a full grant, and the fourth nothing.
    const third = hire('commercial');
    expect(third).toBeGreaterThan(0);
    expect(third).toBeLessThan(250);
    expect(granted() / c.sharesOutstanding).toBeLessThanOrEqual(0.02);
    expect((granted() + 1) / (c.sharesOutstanding + 1)).toBeGreaterThan(0.02);
    expect(hire('product')).toBe(0);
    expect(c.grants.map((g) => g.day)).toEqual([w.day, w.day, w.day]);
    // A year on there is room again, and what was given longer ago is forgotten.
    w.day += 365;
    vacate(w, c, 'product', 'resigned');
    expect(hire('product')).toBeGreaterThan(10_000);
    expect(c.grants).toHaveLength(1);
    expect(checkInvariants(w)).toEqual([]);
    // Without a cap, as before.
    w.pack.params.team.grantYearlyCap = 1;
    for (const area of ['finance', 'operations', 'commercial'] as const) {
      vacate(w, c, area, 'resigned');
      expect(hire(area)).toBeGreaterThan(10_000);
    }
  });
});

describe('what the people at the top are worth', () => {
  it('an empty post is covered by the CEO at 60%', () => {
    const w = quiet();
    const c = mkCompany(w, { ceoId: mkPerson(w, { skill: 0.8 }).id });
    expect(w.pack.params.team.vacantEffect).toBe(0.6);
    expect(areaSkill(w, c, 'finance')).toBeCloseTo(0.48, 12);
    expect(leadSkill(w, c)).toBe(0.8);
    put(w, c, 'finance', mkPerson(w, { skill: 0.7 }).id);
    expect(areaSkill(w, c, 'finance')).toBe(0.7);
    expect(areaSkill(w, c, 'product')).toBeCloseTo(0.48, 12);
    // A company led by nobody is led as by somebody average.
    const nobody = mkCompany(w);
    expect(leadSkill(w, nobody)).toBe(w.pack.params.abilities.centre);
    expect(areaSkill(w, nobody, 'finance')).toBeCloseTo(0.6 * w.pack.params.abilities.centre, 12);
  });

  it('an overloaded person is worth less in every operative post', () => {
    const w = withPlayer('medium', { world: quiet() });
    const me = w.playerId!;
    const skill = abilityOf(w, me, 'lead').now;
    const first = mkCompany(w, { ceoId: me });
    const second = mkCompany(w, { ceoId: me });
    fullTeam(w, first);
    fullTeam(w, second);
    expect(attentionOf(w, me)).toBe(120);
    expect(leadSkill(w, first)).toBeCloseTo((skill * 100) / 120, 12);
    expect(leadSkill(w, second)).toBeCloseTo((skill * 100) / 120, 12);
    // The excess is the player's to bear: nothing is taken from them, and the world is in order.
    shedOverload(w, me);
    expect(attentionOf(w, me)).toBe(120);
    expect(checkInvariants(w)).toEqual([]);
  });
});

describe('leaving', () => {
  /** A company whose CEO holds shares, and so sees the executives from within. */
  function owned(w: World, overrides: Partial<Company> = {}): Company {
    const ceo = mkPerson(w);
    const c = mkCompany(w, { ceoId: ceo.id, ...overrides });
    issueShares(w, c.id, ceo.id, 1_000);
    burning(w, c, 10_000_00, 6);
    return c;
  }

  it('dismisses who looks poor after a year, and it costs them fame', () => {
    const w = quiet();
    const c = owned(w);
    const poor = mkPerson(w, { skill: 0.02 });
    const fresh = mkPerson(w, { skill: 0.02 });
    const fine = mkPerson(w, { skill: 0.9 });
    put(w, c, 'commercial', poor.id, 0, 13);
    put(w, c, 'product', fresh.id, 0, 11);
    put(w, c, 'finance', fine.id, 0, 40);
    expect(middle(abilityStars(w, c.ceoId, poor.id, 'commercial'))).toBeLessThan(2);
    const fame = fameOf(w, poor.id);

    stepTeamMonth(w, c);

    expect(c.execs.commercial).toBeNull();
    expect(fameOf(w, poor.id)).toBeCloseTo(fame - 0.03, 12);
    expect(w.talent).toEqual([poor.id]);
    expect(rolesOf(w, poor.id)).toEqual([]);
    // Not before a year, and not who looks well; nobody is hired in the month somebody goes.
    expect(c.execs.product!.personId).toBe(fresh.id);
    expect(c.execs.finance!.personId).toBe(fine.id);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('lets the best paid go when cash is short, which costs them no fame', () => {
    const w = quiet();
    const c = owned(w);
    burning(w, c, 10_000_00, 2);
    const [cheap, dear] = [mkPerson(w), mkPerson(w)];
    put(w, c, 'finance', cheap.id, 300_000);
    put(w, c, 'product', dear.id, 500_000);
    const fame = fameOf(w, dear.id);
    stepTeamMonth(w, c);
    expect(posts(c)).toEqual([cheap.id, null, null, null]);
    expect(fameOf(w, dear.id)).toBe(fame);
    stepTeamMonth(w, c);
    expect(posts(c)).toEqual([null, null, null, null]);
    stepTeamMonth(w, c);
    expect(w.talent).toEqual([cheap.id, dear.id]);
  });

  it('an executive may be taken by a more attractive company', () => {
    const w = quiet(mkWorld(2));
    Object.assign(w.pack.params.team, { quitYearly: 12, poachShare: 1 });
    const weak = owned(w);
    const strong = mkCompany(w, { ceoId: mkPerson(w).id, stage: 'growth' });
    const person = mkPerson(w, { skill: 0.6 });
    put(w, weak, 'commercial', person.id, 400_000);
    expect(appeal(w, strong)).toBeGreaterThan(appeal(w, weak));

    stepTeamMonth(w, weak);

    expect(weak.execs.commercial).toBeNull();
    expect(strong.execs.commercial).toMatchObject({ personId: person.id, sinceDay: w.day });
    expect(strong.execs.commercial!.salaryM).toBe(salaryFor(w, strong, person.id, 'commercial'));
    expect(rolesOf(w, person.id)).toEqual([
      { personId: person.id, companyId: strong.id, kind: 'cLevel', area: 'commercial', sinceDay: w.day },
    ]);
    expect(w.talent).toEqual([]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('or resigns for nowhere: held against them only if the company is in trouble', () => {
    for (const [months, lost] of [[6, 0], [2, 0.05]] as const) {
      const w = quiet();
      Object.assign(w.pack.params.team, { quitYearly: 12, poachShare: 0, layoffRunwayMonths: 0 });
      const c = owned(w);
      burning(w, c, 10_000_00, months);
      const person = mkPerson(w);
      put(w, c, 'finance', person.id);
      const fame = fameOf(w, person.id);
      stepTeamMonth(w, c);
      expect(c.execs.finance).toBeNull();
      expect(fameOf(w, person.id)).toBeCloseTo(fame - lost, 12);
      expect(w.talent).toEqual([person.id]);
    }
  });

  it('a CEO may resign, and those of the age leave on 1 January', () => {
    const w = quiet();
    Object.assign(w.pack.params.team, { ceoQuitYearly: 12 });
    const c = owned(w);
    const was = c.ceoId;
    stepTeamMonth(w, c);
    expect(c.ceoId).not.toBe(was);
    expect(w.news.at(-1)).toMatchObject({ kind: 'ceoChanged', companyId: c.id, personId: c.ceoId, data: { how: 'resigned' } });
    expect(w.talent).toContain(was);

    const year = quiet();
    expect(year.day).toBe(dayFromIso('2027-01-01'));
    const old = mkPerson(year, { birthDay: dayFromIso('1954-12-31') });
    const young = mkPerson(year, { birthDay: dayFromIso('1955-01-02') });
    const led = mkCompany(year, { ceoId: old.id });
    put(year, led, 'finance', mkPerson(year, { birthDay: dayFromIso('1950-06-01') }).id);
    const other = mkCompany(year, { ceoId: young.id });
    burning(year, led, 10_000_00, 6);
    burning(year, other, 10_000_00, 6);
    stepTeamMonth(year, led);
    stepTeamMonth(year, other);
    expect(led.ceoId).not.toBe(old.id);
    expect(led.execs.finance).toBeNull();
    expect(other.ceoId).toBe(young.id);
    expect(year.news.find((n) => n.kind === 'ceoChanged')!.data.how).toBe('retired');
    // Too old for another post.
    expect(year.talent).toEqual([]);
    expect(checkInvariants(year)).toEqual([]);
    // In any other month they stay.
    const later = quiet();
    later.day += 31;
    const stays = mkCompany(later, { ceoId: mkPerson(later, { birthDay: dayFromIso('1940-01-01') }).id });
    burning(later, stays, 10_000_00, 6);
    const ceo = stays.ceoId;
    stepTeamMonth(later, stays);
    expect(stays.ceoId).toBe(ceo);
  });

  it('tells of an executive who comes or goes only to who holds shares', () => {
    const w = withPlayer('medium', { world: quiet() });
    const mine = mkCompany(w, { ceoId: mkPerson(w).id });
    const theirs = mkCompany(w, { ceoId: mkPerson(w).id });
    issueShares(w, mine.id, w.playerId!, 10);
    for (const c of [mine, theirs]) {
      hireExec(w, c, 'finance', mkPerson(w).id);
      vacate(w, c, 'finance', 'laidOff');
    }
    const told = w.news.filter((n) => n.kind === 'execHired' || n.kind === 'execLeft');
    expect(told.map((n) => [n.kind, n.companyId, n.data.area, n.data.how])).toEqual([
      ['execHired', mine.id, 'finance', undefined], ['execLeft', mine.id, 'finance', 'laidOff'],
    ]);
    expect(told.every((n) => n.concernsPlayer && typeof n.data.name === 'string')).toBe(true);
  });
});

describe('the CEO', () => {
  it('is chosen among those who would come by whoever holds most, and the one who goes pays for a dismissal', () => {
    const w = quiet();
    const founder = mkPerson(w);
    const c = mkCompany(w, { ceoId: founder.id });
    // Enough companies for the pool to have room for who leaves.
    for (let i = 0; i < 5; i++) mkCompany(w, { ceoId: mkPerson(w).id });
    issueShares(w, c.id, founder.id, 1_000);
    burning(w, c, 10_000_00, 24);
    const ids = pool(w, 5, 0.4);
    const looks = (id: Id) => middle(abilityStars(w, founder.id, id, 'lead'));
    const best = ids.find((id) => looks(id) === Math.max(...ids.map(looks)));
    const fame = fameOf(w, founder.id);
    const news = w.news.length;

    const ceo = appointCeo(w, c, null, 'dismissed');

    expect(ceo.id).toBe(best);
    expect(c).toMatchObject({ ceoId: ceo.id, ceoSinceDay: w.day });
    expect(rolesOf(w, founder.id)).toEqual([]);
    expect(fameOf(w, founder.id)).toBeCloseTo(fame - 0.08, 12);
    // Shares stay theirs, and they are open to a post.
    expect(c.shares[founder.id]).toBe(1_000);
    expect(w.talent).toContain(founder.id);
    expect(w.talent).not.toContain(ceo.id);
    expect(w.news.slice(news)).toMatchObject([
      { kind: 'ceoChanged', companyId: c.id, personId: ceo.id, data: { name: `${ceo.firstName} ${ceo.lastName}`, how: 'dismissed' } },
    ]);
    expect(w.stories[c.id]!.at(-1)).toMatchObject({ kind: 'ceo', ref: ceo.id, day: w.day });
    expect(() => appointCeo(w, c, ceo.id, 'dismissed')).toThrowError(/already leads/);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('may be one of the company\'s own executives, who leaves the post they had', () => {
    const w = quiet();
    const c = mkCompany(w, { ceoId: mkPerson(w).id });
    const team = fullTeam(w, c);
    // Chairing five boards elsewhere, as many as one may be sent to, the first could not also lead: 50 + 70.
    const busy = team[0]!;
    for (let i = 0; i < 5; i++) expect(setChair(w, seatElsewhere(w, busy.id, w.day), busy.id)).toBe(true);
    const found = findCandidates(w, c, 'ceo');
    expect(found).toEqual(team.slice(1).map((p) => p.id));
    const ceo = appointCeo(w, c, null, 'resigned');
    expect(found).toContain(ceo.id);
    expect(posts(c).filter((id) => id !== null)).toHaveLength(3);
    expect(posts(c)).not.toContain(ceo.id);
    expect(rolesOf(w, ceo.id)).toEqual([{ personId: ceo.id, companyId: c.id, kind: 'ceo', area: null, sinceDay: w.day }]);
    expect(attentionOf(w, ceo.id)).toBe(70);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('cannot be, nor can an executive, somebody named who is dead, unknown or has no attention left for the post', () => {
    const w = quiet();
    const c = mkCompany(w, { ceoId: mkPerson(w).id });
    const before = JSON.stringify(w);
    const dead = mkPerson(w, { deathDay: w.day }).id;
    // Leads another company alone: all of their attention is there.
    const busy = mkPerson(w).id;
    mkCompany(w, { ceoId: busy });
    const made = JSON.stringify(w);
    for (const id of [dead, busy, 9_999]) {
      expect(() => appointCeo(w, c, id, 'resigned'), `CEO ${id}`).toThrowError(/cannot take the post/);
      expect(() => hireExec(w, c, 'finance', id), `executive ${id}`).toThrowError(/cannot take the post/);
    }
    // Refused before anything is touched.
    expect(JSON.stringify(w)).toBe(made);
    expect(made).not.toBe(before);
    // Somebody free can be named, and so can the player, who answers for their own attention.
    const free = mkPerson(w).id;
    expect(hireExec(w, c, 'finance', free, false).personId).toBe(free);
    const player = mkPerson(w, { isPlayer: true }).id;
    w.playerId = player;
    mkCompany(w, { ceoId: player });
    expect(appointCeo(w, c, player, 'resigned').id).toBe(player);
    // One of its own executives may rise, leaving the post they had.
    expect(appointCeo(w, c, free, 'resigned').id).toBe(free);
    expect(c.execs.finance).toBeNull();
  });

  it('a death empties every post and the company finds another CEO', () => {
    const w = quiet();
    const ceo = mkPerson(w);
    const c = mkCompany(w, { ceoId: ceo.id, foundedDay: w.day - 400 });
    const elsewhere = mkCompany(w, { ceoId: mkPerson(w).id });
    const exec = mkPerson(w);
    put(w, elsewhere, 'product', exec.id);
    const seat = seatElsewhere(w, ceo.id, w.day - 10);
    seat.board!.chairId = ceo.id;
    w.roles[ceo.id] = w.roles[ceo.id]!.map((r) => (r.kind === 'director' ? { ...r, kind: 'chair' as const } : r));
    const [idle] = pool(w, 1, 0.98);
    for (const person of [ceo, exec, w.persons[idle!]!]) person.deathDay = w.day;
    w.day += 5;

    for (const person of [ceo, exec, w.persons[idle!]!]) {
      settleDeath(w, person.id);
      leaveAllPosts(w, person.id, 'died');
    }

    expect(c.ceoId).not.toBe(ceo.id);
    expect(w.persons[c.ceoId]!.deathDay).toBeNull();
    expect(rolesOf(w, ceo.id)).toEqual([]);
    expect(c.ceoSinceDay).toBe(w.day);
    expect(elsewhere.execs.product).toBeNull();
    expect(seat.board).toMatchObject({ seats: [], chairId: null });
    expect(w.talent).toEqual([]);
    expect(w.news.find((n) => n.kind === 'ceoChanged')!.data.how).toBe('died');
    expect(checkInvariants(w)).toEqual([]);
  });

  it('is never somebody who died the same day and is still to be buried', () => {
    const w = quiet();
    const c = mkCompany(w, { ceoId: mkPerson(w).id });
    burning(w, c, 10_000_00, 24);
    const ids = pool(w, 3, 0.4);
    for (const id of ids) w.persons[id]!.deathDay = w.day;
    const dying = mkPerson(w, { deathDay: w.day });
    put(w, c, 'finance', dying.id);
    expect(findCandidates(w, c, 'ceo')).toEqual([]);
    const ceo = appointCeo(w, c, null, 'died');
    expect(ceo.deathDay).toBeNull();
    expect(ids).not.toContain(ceo.id);
  });
});

describe('the limit of attention', () => {
  it('a person of the world never goes above 100', () => {
    const w = quiet();
    const ceo = mkPerson(w);
    const c = mkCompany(w, { ceoId: ceo.id });
    fullTeam(w, c);
    const seats = [3, 1, 2].map((day) => seatElsewhere(w, ceo.id, w.day - 10 + day));
    const [newest, oldest, between] = seats;
    expect(attentionOf(w, ceo.id)).toBe(75);

    vacate(w, c, 'finance', 'resigned');
    vacate(w, c, 'operations', 'resigned');
    expect(attentionOf(w, ceo.id)).toBe(95);
    vacate(w, c, 'commercial', 'resigned');
    // 105: the newest seat goes first.
    expect(attentionOf(w, ceo.id)).toBe(100);
    expect([newest, between, oldest].map((s) => s!.board!.seats.length)).toEqual([0, 1, 1]);
    vacate(w, c, 'product', 'resigned');

    expect(attentionOf(w, ceo.id)).toBe(100);
    expect(seats.map((s) => s.board!.seats.length)).toEqual([0, 0, 0]);
    expect(rolesOf(w, ceo.id)).toEqual([{ personId: ceo.id, companyId: c.id, kind: 'ceo', area: null, sinceDay: c.ceoSinceDay }]);
    expect(checkInvariants(w)).toEqual([]);

    // Alone at the head of a company with no team: exactly 100, and they keep the post.
    const alone = mkPerson(w);
    const solo = mkCompany(w, { ceoId: alone.id });
    shedOverload(w, alone.id);
    expect(attentionOf(w, alone.id)).toBe(100);
    expect(solo.ceoId).toBe(alone.id);
  });

  it('is an invariant of the world', () => {
    const w = quiet();
    const ceo = mkPerson(w);
    mkCompany(w, { ceoId: ceo.id });
    seatElsewhere(w, ceo.id, w.day);
    expect(checkInvariants(w)).toEqual([`roles of ${ceo.id}: 105 points of attention`]);
    shedOverload(w, ceo.id);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('an empty pool leaves posts empty or makes new people, and ends', () => {
    const w = quiet();
    Object.assign(w.pack.params.team, { talentPerCompany: 0 });
    const c = mkCompany(w, { ceoId: mkPerson(w).id });
    burning(w, c, 10_000_00, 24);
    refillTalent(w);
    expect(w.talent).toEqual([]);
    stepTeamMonth(w, c);
    expect(posts(c)).toEqual([null, null, null, null]);
    const before = Object.keys(w.persons).length;
    const ceo = appointCeo(w, c, null, 'resigned');
    expect(ceo.deathDay).toBeNull();
    expect(Object.keys(w.persons)).toHaveLength(before + 1);
    expect(checkInvariants(w)).toEqual([]);
  });
});

describe('a whole world', () => {
  const pack = loadDataPack(rawFittizioIt);

  it('worlds are born with teams', () => {
    const w = createWorld(pack, { seed: 3, scale: 0.1 });
    const companies = Object.values(w.companies);
    const filled = (c: Company) => posts(c).filter((id) => id !== null);
    expect(companies.some((c) => c.stage === 'growth' && filled(c).length === 4)).toBe(true);
    expect(companies.filter((c) => c.stage === 'idea').every((c) => filled(c).length === 0)).toBe(true);
    expect(checkInvariants(w)).toEqual([]);
    for (const c of companies) {
      for (const id of filled(c)) {
        expect(w.persons[id!]!.deathDay).toBeNull();
        expect(rolesOf(w, id!).filter((r) => r.kind === 'ceo' || r.kind === 'cLevel')).toHaveLength(1);
      }
    }
    expect(w.talent.length).toBeGreaterThan(0);
    expect(totalCash(w)).toBe(0);
  });

  it('goes on for years with everybody paid, nobody overloaded and the pool in order', () => {
    const w = createWorld(pack, { seed: 11, scale: 0.05 });
    for (let month = 0; month < 30; month++) {
      advanceDays(w, 30);
      expect(checkInvariants(w)).toEqual([]);
      expect(totalCash(w)).toBe(0);
    }
    const paid = Object.values(w.companies).filter((c) => teamPayM(c) > 0);
    expect(paid.length).toBeGreaterThan(0);
    // Pay is in the accounts of the month.
    for (const c of paid) expect(c.costsM).toBeGreaterThanOrEqual(teamPayM(c));
    const how = new Set(w.news.filter((n) => n.kind === 'ceoChanged').map((n) => n.data.how));
    expect(how.size).toBeGreaterThan(0);
  });
});
