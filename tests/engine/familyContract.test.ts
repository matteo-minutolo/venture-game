/** What the rules of families, the views and the screens have agreed on, whoever builds each of them; and who closes what is left open. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { abilityOf } from '../../src/engine/abilities';
import * as children from '../../src/engine/children';
import { setExtra } from '../../src/engine/columns';
import * as health from '../../src/engine/health';
import { beginWedding, endWedding, familyAsks, livingCostM, livingCosts, tellFamily } from '../../src/engine/household';
import { checkInvariants } from '../../src/engine/invariants';
import { incomeM } from '../../src/engine/jobs';
import * as kin from '../../src/engine/kin';
import { KIN_FROM } from '../../src/engine/kinIds';
import { balance, transfer } from '../../src/engine/ledger';
import * as marriage from '../../src/engine/marriage';
import { rememberDeath, tidyMemory } from '../../src/engine/memory';
import { foldPlayerNews } from '../../src/engine/news';
import { bringKin, stepPeopleYear, stepSpendingYear } from '../../src/engine/people';
import * as placing from '../../src/engine/placing';
import { applyCommand } from '../../src/engine/player';
import { attentionOf } from '../../src/engine/roles';
import { deserialize, serialize } from '../../src/engine/save';
import * as schooling from '../../src/engine/schooling';
import { isInOwnHands } from '../../src/engine/success';
import { isOpenToPosts, rejoinTalent } from '../../src/engine/team';
import { advanceDay, advanceDays, buryDead } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { FamilyCommand, FamilyNews, Id, World } from '../../src/engine/types';
import { characterView, decisionsView, familyView, headerView, newsView, personView, treeView } from '../../src/engine/views';
import { familyNewsText } from '../../src/i18n/family';
import { alertsOf } from '../../src/worker/alerts';
import { addFamily, addLife, asBeforeCharacters, mkPerson, mkWorld, smallWorld, withPlayer } from './helpers';

vi.mock('../../src/engine/children', { spy: true });
vi.mock('../../src/engine/health', { spy: true });
vi.mock('../../src/engine/marriage', { spy: true });
vi.mock('../../src/engine/placing', { spy: true });
vi.mock('../../src/engine/schooling', { spy: true });
beforeEach(() => void vi.resetAllMocks());

const scene = () => {
  const w = withPlayer('medium', { world: smallWorld(770, 0.02) });
  return { w, me: w.playerId!, ...addFamily(w) };
};
/** Somebody the player courts, and is not married any more. */
const courting = () => {
  const s = scene();
  endWedding(s.w, s.me, 'parted');
  const loved = bringKin(s.w, { firstName: 'Elio', lastName: 'Neri', sex: 'm', birthDay: s.w.day - 14_000, familyId: null }).id;
  s.w.player!.courtship = { withId: loved, since: s.w.day - 90, warmth: 44, lately: [] };
  return { ...s, loved };
};
const last = (w: World, kind: FamilyNews) => w.news.filter((n) => n.kind === kind).at(-1);
const said = (w: World, kind: FamilyNews) => familyNewsText(newsView(w, w.playerId!, 0, 1, true, [kind]).rows[0]!);

describe('the commands', () => {
  it('are each answered by one module', () => {
    const { w, me, daughter, son } = scene();
    const asked: [FamilyCommand, unknown][] = [
      [{ c: 'meetSomebody', place: 'town', quarter: w.day, sex: 'f', index: 0, cost: 0 }, marriage.carryOutMarriage], [{ c: 'court', gesture: 'evening', cost: 0 }, marriage.carryOutMarriage],
      [{ c: 'marry', cost: 0 }, marriage.carryOutMarriage], [{ c: 'separate', settlement: 0, shares: [] }, marriage.carryOutMarriage],
      [{ c: 'tryForChild', on: true }, children.carryOutChild], [{ c: 'adopt', year: 2027, index: 0, cost: 0 }, children.carryOutChild],
      [{ c: 'nameChild', personId: daughter, firstName: 'Ada' }, children.carryOutChild],
      [{ c: 'chooseSchool', personId: daughter, school: 'state', costY: 0 }, schooling.carryOutSchooling],
      [{ c: 'chooseStudies', personId: son, level: 'degree', field: 'lead', cost: 0 }, schooling.carryOutSchooling],
      [{ c: 'chooseMentor', personId: son, mentorId: null }, schooling.carryOutSchooling],
      [{ c: 'putToWork', personId: son, post: { companyId: 1, kind: 'ceo', area: null }, payM: 0 }, placing.carryOutPlacing],
      [{ c: 'chooseCare', personId: me, care: 1, costM: 0 }, health.carryOutHealth],
    ];
    for (const [cmd, answers] of asked) {
      vi.mocked(answers as typeof marriage.carryOutMarriage).mockReturnValueOnce({ ok: false, error: 'alreadySo' });
      expect(applyCommand(w, cmd), cmd.c).toEqual({ ok: false, error: 'alreadySo' });
      expect(answers).toHaveBeenLastCalledWith(w, me, cmd);
    }
  });

  it('none is for a game begun before characters, until the player has one (R160)', () => {
    const w = asBeforeCharacters(withPlayer('medium'));
    expect(applyCommand(w, { c: 'tryForChild', on: true })).toEqual({ ok: false, error: 'notAllowed' });
    expect(children.carryOutChild).not.toHaveBeenCalled();
    expect(familyView(w, w.playerId!)).toBeNull();
    advanceDays(w, 40);
    expect(marriage.stepMarriageMonth).not.toHaveBeenCalled();
    expect(health.stepHealthMonth).not.toHaveBeenCalled();
  });

  it('a courtship ends when the player says so', () => {
    const { w, loved } = courting();
    expect(applyCommand(w, { c: 'endCourtship' })).toEqual({ ok: true });
    expect(w.player!.courtship).toBeNull();
    expect(last(w, 'courtshipEnded')).toMatchObject({ personId: loved, concernsPlayer: true, data: { why: 'player' } });
    expect(said(w, 'courtshipEnded')).toBe('Tu e Elio Neri non vi frequentate più.');
    expect(applyCommand(w, { c: 'endCourtship' })).toEqual({ ok: false, error: 'courtsNobody' });
  });
});

describe('the hooks', () => {
  it('each first of the month the heart, the children, their school and last the health', () => {
    const { w } = scene();
    advanceDays(w, 31);
    const order = [marriage.stepMarriageMonth, children.stepChildrenMonth, schooling.stepSchoolingMonth, health.stepHealthMonth].map((step) => {
      expect(step).toHaveBeenCalledExactlyOnceWith(w);
      return vi.mocked(step).mock.invocationCallOrder[0]!;
    });
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it('what the family costs is part of what living costs, wherever that is asked', () => {
    const { w, me } = scene();
    vi.mocked(marriage.spouseCostM).mockReturnValue(1_000_00);
    vi.mocked(children.childrenCostM).mockReturnValue(200_00);
    vi.mocked(schooling.schoolingCostM).mockReturnValue(30_00);
    // The specialists that the spouse sees.
    expect(livingCosts(w)).toEqual({ own: 4_000_00, spouse: 1_000_00, children: 200_00, schools: 30_00, care: 3_000_00, house: 0, profile: 0 });
    expect(livingCostM(w)).toBe(8_230_00);
    expect(characterView(w, me)!.livingM).toBe(8_230_00);
    expect(familyView(w, me)!.costs.total).toBe(8_230_00);
    const { net, generic } = incomeM(w, me);
    const before = balance(w, me);
    for (let i = 0; i < 31; i++) advanceDay(w);
    expect(balance(w, me) - before).toBe(net + (generic ?? 0) - 8_230_00);
  });

  it('illness takes attention from the player and from nobody else', () => {
    const { w, me, spouse } = scene();
    expect([attentionOf(w, me), attentionOf(w, spouse)]).toEqual([3, 0]);
  });

  it('who dies of a day that is not the first of the year is remembered, buried and let go the same day', () => {
    const { w, me, spouse } = scene();
    vi.mocked(health.stepHealthMonth).mockImplementation(() => {
      w.persons[spouse]!.deathDay = w.day;
      return [spouse];
    });
    advanceDays(w, 31);
    expect(w.persons[spouse]).toBeUndefined();
    expect(w.past[spouse]).toMatchObject({ firstName: 'Bruno', deathDay: w.day });
    expect(w.persons[me]!.wed).toBeUndefined();
    expect(kin.relationOf(w, me, spouse)).toBe('spouse');
    expect(checkInvariants(w)).toEqual([]);
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
  });

  it('of who health decides the death, the draw of the year is taken and does nothing', () => {
    const [free, owned] = [false, true].map((isOwned) => {
      const w = mkWorld(3);
      const people = Array.from({ length: 200 }, () => mkPerson(w, { birthDay: w.day - 85 * 366 }).id);
      if (isOwned) vi.mocked(health.ownsDeath).mockReturnValue(true);
      return { w, people, died: stepPeopleYear(w) };
    });
    expect(free!.died.length).toBeGreaterThan(5);
    expect(owned!.died).toEqual([]);
    expect(owned!.w.rng).toEqual(free!.w.rng);
  });

  it('nobody who has come into the world for the family takes a draw of it, is looked for by a company, or founds one', () => {
    const { w, son, daughter, spouse } = scene();
    const before = { ...w.rng };
    for (const id in w.persons) if (Number(id) < KIN_FROM) w.persons[id]!.deathDay ??= w.day;
    stepPeopleYear(w);
    expect(w.rng).toEqual(before);
    for (const id of [son, spouse]) {
      rejoinTalent(w, id);
      expect(w.talent).not.toContain(id);
    }
    expect([isOpenToPosts(w, son), isOpenToPosts(w, daughter)]).toEqual([true, false]);
  });

  it('what somebody was born with is what is written, and studies and traits come on top', () => {
    const { w, son } = scene();
    const now = abilityOf(w, son, 'product').max;
    w.persons[son]!.gifts = w.persons[son]!.gifts!.map((gift) => gift - 0.1);
    expect(now - abilityOf(w, son, 'product').max).toBeCloseTo(0.1, 5);
  });

  it('a post too high teaches faster for a while, and only there', () => {
    const { w, son } = scene();
    const companyId = w.companyIds[0]!;
    setExtra(w.persons[son]!, 'placed', { companyId, until: w.day + 10 });
    expect(placing.placedLesson(w, son)).toBe(1);
    w.roles[son] = [{ personId: son, companyId, kind: 'cLevel', area: 'finance', sinceDay: w.day }];
    expect(placing.placedLesson(w, son)).toBe(1.5);
    w.day += 10;
    expect(placing.placedLesson(w, son)).toBe(1);
  });
});

describe('who is whose', () => {
  it('one step away, in life and in memory; and who may not marry whom', () => {
    const { w, me, spouse, former, son, daughter } = scene();
    expect([spouse, former, son, daughter].map((id) => kin.relationOf(w, me, id))).toEqual(['spouse', 'former', 'child', 'child']);
    expect(kin.relationOf(w, son, me)).toBe('parent');
    expect(kin.relationOf(w, me, w.companies[w.companyIds[0]!]!.ceoId)).toBeNull();
    expect(kin.householdOf(w)).toEqual([me, spouse, daughter]);
    expect([kin.isCloseKin(w, son, daughter), kin.isCloseKin(w, me, son), kin.isCloseKin(w, spouse, former), kin.isCloseKin(w, spouse, son)]).toEqual([true, true, false, false]);
    w.persons[me]!.deathDay = null;
    // Married again, they are former no more.
    endWedding(w, me, 'parted');
    beginWedding(w, me, former);
    expect(kin.relationOf(w, me, former)).toBe('spouse');
    expect(kin.relationOf(w, me, spouse)).toBe('former');
    expect(w.persons[me]!.kin!.partners).toEqual([former, spouse]);
  });

  it('the three questions are asked where they count: who is told of, what stays in the family, and who lives on the money of the player', () => {
    const { w, me, spouse } = scene();
    const stranger = mkPerson(w).id;
    transfer(w, WORLD, stranger, 90_000_000_00, 'seed');
    const relative = mkPerson(w, { familyId: w.persons[me]!.familyId }).id;
    transfer(w, WORLD, relative, 90_000_000_00, 'seed');
    expect([isInOwnHands(w, me, relative), isInOwnHands(w, me, stranger)]).toEqual([true, false]);
    transfer(w, WORLD, spouse, 90_000_000_00, 'seed');
    w.startDay -= 60 * 366;
    stepSpendingYear(w);
    expect(balance(w, spouse)).toBe(90_000_000_00);
    expect(balance(w, stranger)).toBeLessThan(90_000_000_00);
    expect(balance(w, relative)).toBe(balance(w, stranger));
    w.persons[relative]!.deathDay = w.day;
    expect(rememberDeath(w, relative, null, ['kin']).why).toEqual(['kin']);
  });
});

describe('who closes what is open', () => {
  const die = (w: World, id: Id) => {
    w.persons[id]!.deathDay = w.day;
    buryDead(w, id);
  };

  it('of who dies: a marriage, the child wanted, a master, a separation', () => {
    const { w, me, spouse, former, daughter } = scene();
    w.persons[daughter]!.upbringing!.mentorId = former;
    die(w, former);
    expect(w.persons[daughter]!.upbringing!.mentorId).toBeNull();
    expect(w.player!.parted).toEqual({});
    expect(last(w, 'relativeDied')).toMatchObject({ personId: former, data: { relation: 'former', age: 44 } });
    expect(said(w, 'relativeDied')).toBe('È morto tuo ex marito, Ugo Prati. Aveva 44 anni.');
    die(w, spouse);
    expect([w.persons[me]!.wed, w.player!.wantsChild, w.persons[me]!.kin!.former]).toEqual([undefined, undefined, [former]]);
    expect(said(w, 'relativeDied')).toBe('È morto tuo marito, Bruno Costa. Aveva 41 anni.');
    tidyMemory(w);
    expect(checkInvariants(w)).toEqual([]);
    for (const id of [spouse, former]) expect(personView(w, me, id)!.alive).toBe(false);
    expect(kin.relationOf(w, me, former)).toBe('former');
  });

  it('of who dies while the player courts them, and of who marries somebody else', () => {
    const { w, loved } = courting();
    die(w, loved);
    expect(w.player!.courtship).toBeNull();
    expect(said(w, 'courtshipEnded')).toBe('Elio Neri non c’è più. Vi frequentavate.');
    expect(last(w, 'relativeDied')).toBeUndefined();
    const again = courting();
    beginWedding(again.w, again.loved, mkPerson(again.w).id);
    advanceDay(again.w);
    expect(again.w.player!.courtship).toBeNull();
    expect(last(again.w, 'courtshipEnded')).toMatchObject({ data: { why: 'married' } });
  });

  it('once the game is over nothing waits, and nobody is told', () => {
    const { w } = courting();
    const { daughter } = { daughter: kin.minorsOf(w)[0]! };
    w.player!.gameOver = true;
    advanceDay(w);
    const { courtship, wantsChild, parted } = w.player!;
    expect([courtship, wantsChild, parted, w.persons[daughter]!.upbringing]).toEqual([null, undefined, undefined, undefined]);
    expect(last(w, 'courtshipEnded')).toBeUndefined();
    expect(checkInvariants(w)).toEqual([]);
  });

  it('a finished game goes on being saved when a child comes of age in it', () => {
    const { w, daughter, son } = scene();
    w.persons[daughter]!.birthDay = w.day - 17 * 366;
    w.player!.gameOver = true;
    advanceDays(w, 3 * 366);
    expect(checkInvariants(w)).toEqual([]);
    expect(() => deserialize(serialize(w))).not.toThrow();
    for (const id of [daughter, son]) expect((w.persons[id] ?? { upbringing: undefined }).upbringing).toBeUndefined();
  });

  it('who teaches a child who is of age and still studies dies, and leaves nobody named', () => {
    const { w, son } = scene();
    const master = mkPerson(w).id;
    w.persons[son]!.upbringing!.mentorId = master;
    tidyMemory(w);
    expect(w.persons[master]).toBeDefined();
    die(w, master);
    expect(w.persons[son]!.upbringing).toMatchObject({ mentorId: null, studies: { field: 'finance' } });
    tidyMemory(w);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('keeps those that what is open names, and forgets a separation after its years', () => {
    const { w, loved, former } = courting();
    const idle = mkPerson(w, { repIndustry: 0 }).id;
    w.player!.parted![former] = w.day - 2_000;
    w.companyIds.length = 0;
    w.companies = {};
    tidyMemory(w);
    expect(w.persons[loved]).toBeDefined();
    expect(w.persons[idle]).toBeUndefined();
    w.day += 400;
    applyCommand(w, { c: 'setLifestyle', level: 1 });
    expect(w.player!.parted).toBeUndefined();
  });

  it('of who had finished courses, they are remembered (R181)', () => {
    const { w } = scene();
    const { id } = mkPerson(w, { studied: [{ courseId: 'breve', ability: 'lead', sectorId: null, day: w.day - 5 }] });
    w.persons[id]!.deathDay = w.day;
    rememberDeath(w, id, null, ['player']);
    delete w.persons[id];
    w.families[w.past[id]!.familyId]!.memberIds = [];
    expect(deserialize(serialize(w)).past[id]!.studied).toEqual([{ courseId: 'breve', ability: 'lead', sectorId: null, day: w.day - 5 }]);
    w.past[id]!.studied![0]!.courseId = 'boh';
    expect(() => deserialize(serialize(w))).toThrow('no such course');
  });
});

describe('what waits for a choice, and what is told', () => {
  it('is counted at the top, stops time as life does, and is told the day it comes up', () => {
    const { w, me, daughter } = scene();
    expect(familyAsks(w)).toEqual([{ kind: 'school', personId: daughter, since: w.day, until: w.day + 30 }]);
    const { pendingFamily, pendingDecisions } = headerView(w, me);
    expect([pendingFamily, pendingDecisions]).toEqual([1, 1]);
    const notice = () => alertsOf(w).notices.find(({ kind }) => kind === 'family');
    expect(notice()).toMatchObject({ stops: true, asks: [{ kind: 'school', person: { id: daughter } }] });
    expect(alertsOf(w).stops).toBe(true);
    applyCommand(w, { c: 'setLifePause', on: false });
    expect([alertsOf(w).stops, decisionsView(w, me).pauseOnLife]).toEqual([false, false]);
    advanceDay(w);
    expect(notice()).toBeUndefined();
    expect(headerView(w, me).pendingFamily).toBe(1);
  });

  it('a proposal, a marriage that is cold and a name to give', () => {
    const { w, spouse, me, daughter } = scene();
    delete w.persons[daughter]!.upbringing!.asks;
    w.persons[me]!.wed!.coldSince = w.day - 30;
    const baby = bringKin(w, { firstName: 'Zoe', lastName: 'Bruni', sex: 'f', birthDay: w.day, familyId: w.persons[me]!.familyId, kin: { parents: [me, spouse], partners: [], children: [] } }).id;
    w.persons[me]!.kin!.children.push(baby);
    setExtra(w.persons[baby]!, 'upbringing', { school: 'state', since: w.day + 2_200, mentorId: null, years: [0, 0, 0] });
    expect(familyAsks(w).map(({ kind, personId }) => [kind, personId])).toEqual([['cold', spouse], ['name', baby]]);
    expect(checkInvariants(w)).toEqual([]);
    w.persons[baby]!.upbringing!.named = true;
    expect(familyAsks(w)).toHaveLength(1);
    const { w: other, loved } = courting();
    other.player!.courtship!.proposed = other.day;
    expect(familyAsks(other).map(({ kind, personId }) => [kind, personId])).toContainEqual(['proposal', loved]);
  });

  it('takes no id of the world; weddings, births and deaths are kept for ever, a cold is not', () => {
    const { w, me, spouse, son, daughter } = scene();
    const { nextId } = w;
    tellFamily(w, 'married', spouse, { by: 'player' });
    tellFamily(w, 'childCame', daughter, { how: 'born' }, spouse);
    tellFamily(w, 'cameOfAge', son, {});
    tellFamily(w, 'healthChanged', me, { condition: 'mild', how: 'began', mine: 1 });
    tellFamily(w, 'healthChanged', me, { condition: 'serious', how: 'began', mine: 1 });
    expect(w.nextId).toBe(nextId);
    w.day += 11 * 366;
    foldPlayerNews(w);
    expect(w.news.filter(({ concernsPlayer }) => concernsPlayer).map(({ kind, data }) => [kind, data.condition])).toEqual([['married', undefined], ['childCame', undefined], ['healthChanged', 'serious']]);
  });

  it('so much of it is kept, and no more: the latest', () => {
    const { w, son } = scene();
    for (let i = 0; i < 400; i++) tellFamily(w, 'childCame', son, { how: 'relative' });
    w.day += 11 * 366;
    foldPlayerNews(w);
    expect(w.news.filter(({ kind }) => kind === 'childCame')).toHaveLength(150);
  });

  it('nobody but the player reads any of it', () => {
    const { w, me, spouse } = scene();
    addLife(w);
    tellFamily(w, 'married', spouse, { by: 'player' });
    expect(newsView(w, spouse, 0, 50, false, ['married']).total).toBe(0);
    expect(newsView(w, me, 0, 50, false, ['married']).total).toBe(1);
    expect(familyView(w, spouse)).toBeNull();
    // How close they are, and how an illness ends, is in no answer.
    const answers = JSON.stringify([familyView(w, me), treeView(w, me, me, 4), personView(w, me, spouse), headerView(w, me)]);
    expect(answers).not.toMatch(/warmth|until"|gifts|ownWorth/);
  });
});
