/** What life brings the player, when, about whom, and what comes of each choice: `lifeEvents.ts` and `lifeFits.ts`. The cards themselves are in lifeCatalogue.test.ts. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { abilityOf } from '../../src/engine/abilities';
import * as bonds from '../../src/engine/bonds';
import { isMonthStart, yearsBetween } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { setExtra } from '../../src/engine/columns';
import { fameOf } from '../../src/engine/fame';
import { checkInvariants } from '../../src/engine/invariants';
import { abilityView } from '../../src/engine/knowledge';
import { balance, totalCash, transfer } from '../../src/engine/ledger';
import type { LifeCardDef, LifeEffect, LifeWho } from '../../src/engine/lifeCatalogue';
import { lifeAttention, lifeRisk, moneyOf, openLifeCards, openOptions, stepLifeDay, tidyLife } from '../../src/engine/lifeEvents';
import { isStillTrue, lessonBetween, strangers, subjectsOf } from '../../src/engine/lifeFits';
import { createPerson } from '../../src/engine/people';
import { applyCommand } from '../../src/engine/player';
import { addRole, attentionOf, removeRole } from '../../src/engine/roles';
import { deserialize, problemsInSave, serialize } from '../../src/engine/save';
import { advanceDay, advanceDays, buryDead } from '../../src/engine/tick';
import { ABILITIES, WORLD } from '../../src/engine/types';
import type { Company, Id, LifeCard, World } from '../../src/engine/types';
import { newsView } from '../../src/engine/views';
import { lifeCardViews } from '../../src/engine/views/life';
import { newWorkId } from '../../src/engine/workIds';
import { loanEndText, lifeNewsText } from '../../src/i18n/lifeEvents';
import { asBeforeCharacters, mkBoard, mkCompany, mkPerson, mkTeam, setSkill, smallWorld, withPlayer } from './helpers';

vi.mock('../../src/engine/bonds', { spy: true });

/** What somebody thinks of the player, for these tests: the sum of what they keep in mind, as it was the day it happened. */
const byNotes = (w: World, from: Id, to: Id) =>
  Math.max(-100, Math.min(100, w.bonds[from]?.find((bond) => bond.to === to)?.notes.reduce((sum, [, , weight]) => sum + weight, 0) ?? 0));
beforeEach(() => {
  vi.mocked(bonds.opinionOf).mockReset().mockImplementation(byNotes);
  // What the cards ask is what the player may know of it (R178).
  vi.mocked(bonds.seenOpinion).mockReset().mockImplementation((w, id) => ({ value: byNotes(w, id, w.playerId!), reasons: [] }));
});

const defOf = (w: World, id: string): LifeCardDef => w.pack.lifeEvents.find((def) => def.id === id)!;
/** That card, open since today. */
function open(w: World, defId: string, personId: Id | null, companyId: Id | null = null): LifeCard {
  const id = newWorkId(w);
  const card = { id, defId, personId, companyId, openedDay: w.day, deadlineDay: w.day + 14, cash: balance(w, w.playerId!) };
  w.player!.lifeCards[id] = card;
  w.player!.lifeLast[defId] = w.day;
  return card;
}
const { lifeEvents: CARDS } = withPlayer('medium').pack;
/** The options that may do such a thing, in any of their ends. */
const cardsOf = (does: (e: LifeEffect) => boolean) => CARDS.flatMap((def) => def.options.flatMap(({ always: sure, good, bad }, option) => ([...sure, ...good, ...bad].some(does) ? [{ def, option }] : [])));
const told = (w: World, kind: string) => w.news.filter((n) => n.kind === kind);
/** Somebody the player has met today, and who thinks that of them. */
function known(w: World, opinion = 0, over: Parameters<typeof mkPerson>[1] = {}): Id {
  const { id } = mkPerson(w, over);
  w.player!.met[id] = w.day;
  if (opinion !== 0) bonds.note(w, id, w.playerId!, 'event', undefined, { weight: opinion, cardId: 'nuovaAmicizia' });
  return id;
}
/** Makes every choice end well, or badly. */
const always = (w: World, ending: 'good' | 'bad') => {
  for (const def of w.pack.lifeEvents) for (const option of def.options) if (option.base < 1) option.base = ending === 'good' ? 0.999999 : 1e-9;
};

describe('when something comes', () => {
  /** What came in so many years, to a player who never answers, or answers the first they are shown the day after. */
  function live(w: World, years: number, answers: boolean): LifeCard[] {
    const came: LifeCard[] = [];
    for (let n = 0; n < years * 365; n++) {
      advanceDay(w);
      const cards = openLifeCards(w);
      expect(cards.length).toBeLessThanOrEqual(1);
      for (const card of cards) {
        if (card.openedDay === w.day) came.push({ ...card });
        else if (answers) expect(applyCommand(w, { c: 'answerLife', cardId: card.id, option: openOptions(w, card).at(-1)! }).ok || balance(w, w.playerId!) < 0).toBe(true);
      }
    }
    return came;
  }

  it('comes at a steady pace, never more than four times a year nor close together nor in the first days, and not on the day of the accounts', () => {
    const w = withPlayer('medium', { world: smallWorld(770, 0.03), age: 30 });
    // Somebody with people around them: who knows nobody has fewer things happen to them.
    for (const opinion of [-60, -40, -15, 0, 5, 10, 20, 20, 35, 50, 60, 70]) {
      const id = known(w, opinion, { birthDay: w.day - 32 * 366, repIndustry: 0.2 });
      if (opinion === -60 || opinion >= 60) bonds.setTie(w, id, opinion < 0 ? 'rival' : 'friend', 'card');
    }
    const start = w.day;
    const came = live(w, 16, true);
    expect(came.length / 16).toBeGreaterThan(2.2);
    expect(came.length / 16).toBeLessThan(4);
    expect(came[0]!.openedDay - start).toBeGreaterThanOrEqual(90);
    came.slice(1).forEach(({ openedDay }, i) => expect(openedDay - came[i]!.openedDay).toBeGreaterThanOrEqual(45));
    // Nor ever a year of silence.
    came.slice(1).forEach(({ openedDay }, i) => expect(openedDay - came[i]!.openedDay).toBeLessThan(366));
    expect(came.filter(({ openedDay }) => isMonthStart(openedDay)).length).toBeLessThan(came.length / 5);
    // None again within eight years, nor ever about the same person.
    came.forEach((card, i) => {
      const before = came.slice(0, i).filter(({ defId }) => defId === card.defId);
      if (defOf(w, card.defId).once) expect(before).toEqual([]);
      for (const { openedDay, personId } of before) {
        expect(yearsBetween(openedDay, card.openedDay)).toBeGreaterThanOrEqual(8);
        if (personId !== null) expect(personId).not.toBe(card.personId);
      }
    });
    expect(new Set(came.map(({ defId }) => defId)).size).toBeGreaterThan(20);
    expect(checkInvariants(w)).toEqual([]);
    expect(problemsInSave(w)).toEqual([]);
  }, 120_000);

  it('brings first what they have never seen, then what they saw longest ago: in forty years at most one in six is of the ten before', () => {
    const w = withPlayer('medium', { world: smallWorld(781, 0.02), age: 25 });
    for (const opinion of [-60, -40, -20, 0, 0, 10, 20, 35, 50, 65]) {
      const id = known(w, opinion, { birthDay: w.day - 25 * 366, repIndustry: 0.2 });
      if (Math.abs(opinion) >= 60) bonds.setTie(w, id, opinion < 0 ? 'rival' : 'friend', 'card');
    }
    // They are all there to the end, for who they are is not what is looked at here.
    w.pack.params.model.mortality = [{ fromAge: 0, probability: 0 }];
    const came = live(w, 40, true);
    const again = came.filter(({ defId, openedDay }, i) => came.slice(0, i).some((one) => one.defId === defId && openedDay - one.openedDay < 3_652));
    expect(came.length).toBeGreaterThan(90);
    expect(again.length / came.length).toBeLessThanOrEqual(1 / 6);
    // Nothing comes back while there is something new: whatever has come twice came again after all that fitted that day had been seen.
    expect(new Set(came.slice(0, 25).map(({ defId }) => defId)).size).toBe(25);
  }, 120_000);

  it('is the same after a reload, whenever it is: what comes, about whom and how it ends', () => {
    const w = withPlayer('medium', { world: smallWorld(771, 0.02) });
    let again = deserialize(serialize(w));
    for (let n = 1; n <= 900; n++) {
      for (const one of [w, again]) {
        for (const card of openLifeCards(one)) if (one.day - card.openedDay === 3) applyCommand(one, { c: 'answerLife', cardId: card.id, option: openOptions(one, card)[0]! });
        advanceDay(one);
      }
      if (n % 7 === 0) again = deserialize(serialize(again));
    }
    expect(told(w, 'lifeSettled').length).toBeGreaterThan(3);
    expect(serialize(again)).toBe(serialize(w));
  }, 60_000);

  it('moves nothing in the rest of the world as long as the player does nothing, and spends none of their money', () => {
    const [none, some] = [0, 3.5].map((perYear) => {
      const w = withPlayer('medium', { world: smallWorld(772, 0.04) });
      w.pack.params.lifeEvents.perYear = perYear;
      advanceDays(w, 4 * 365);
      return w;
    }) as [World, World];
    expect(told(none, 'lifeSettled')).toEqual([]);
    expect(told(some, 'lifeSettled').length).toBeGreaterThan(5);
    // All but who the player is and what is kept in mind of them, and by whom: also by their parents.
    const rest = ({ persons, player, playerId, ...w }: World) =>
      JSON.stringify({ ...w, bonds: null, news: null, playerNewsCount: 0, nextWorkId: 0, pack: null, persons: Object.values(persons).filter(({ id }) => id !== playerId), worth: player!.netWorthHistory, met: Object.keys(player!.met).filter((id) => !persons[playerId!]!.kin!.parents.includes(Number(id))) });
    expect(rest(some) === rest(none)).toBe(true);
  }, 60_000);

  it('brings nothing in a game begun before characters; and once the player has chosen one, not at once', () => {
    const w = asBeforeCharacters(withPlayer('medium', { world: smallWorld(773, 0.02) }));
    advanceDays(w, 500);
    expect(w.player).toMatchObject({ lifeCards: {}, lifeLast: {} });
    expect(w.player).not.toHaveProperty('lifeSince');
    setExtra(w.persons[w.playerId!]!, 'traits', ['schivo', 'avido']);
    const chosen = w.day;
    while (Object.keys(w.player!.lifeLast).length === 0) advanceDay(w);
    expect(w.day - chosen).toBeGreaterThanOrEqual(90);
    expect(w.day - chosen).toBeLessThan(260);
  }, 60_000);

  it('asks for money only of who could spend it three times over', () => {
    const w = withPlayer('modest', { world: smallWorld(774, 0.02), age: 25 });
    transfer(w, w.playerId!, WORLD, balance(w, w.playerId!) - 100_00, 'living');
    w.player!.salaryM = 0;
    w.pack.params.lifestyles = [0, 0, 0];
    // A coffee for a few people, perhaps, and nothing dearer.
    for (const card of live(w, 6, true)) defOf(w, card.defId).options.forEach((_, option) => expect(3 * (moneyOf(w, card, option)?.amount ?? 0), card.defId).toBeLessThanOrEqual(card.cash));
  }, 60_000);
});

describe('whom it may be about', () => {
  function scene() {
    const w = withPlayer('medium', { age: 45 });
    const me = w.playerId!;
    setSkill(w.persons[me]!, 0.5);
    return { w, me };
  }
  /** Who may be in a card of that kind, and where. */
  const who = (w: World, kind: LifeWho, over: Partial<LifeCardDef> = {}) =>
    subjectsOf(w, { ...defOf(w, 'compagniDiScuola'), age: [18, 120], who: [kind], ...over }).map(({ personId, companyId }) => [personId, companyId]);

  it('those they have met, by what they are to them; an old acquaintance after five years, or if they knew the family', () => {
    const { w, me } = scene();
    const [ada, ugo, ivo] = [known(w), known(w), known(w)];
    mkPerson(w);
    bonds.setTie(w, ugo, 'friend', 'card');
    bonds.setTie(w, ivo, 'rival', 'card');
    expect([who(w, 'contact'), who(w, 'friend'), who(w, 'rival'), who(w, 'oldContact')]).toEqual([[[ada, null]], [[ugo, null]], [[ivo, null]], []]);
    const lia = known(w);
    bonds.note(w, lia, me, 'familyFriend');
    expect(who(w, 'oldContact')).toEqual([[lia, null]]);
    w.player!.met[ada] = w.day - 6 * 366;
    expect(who(w, 'oldContact')).toEqual([[ada, null], [lia, null]]);
    // Their parents are no acquaintances of theirs.
    const parents = w.persons[me]!.kin!.parents;
    expect(who(w, 'parent').map(([id]) => id)).toEqual(parents.filter((id) => w.persons[id] !== undefined));
    for (const id of parents) w.player!.met[id] = w.day;
    expect(who(w, 'contact')).toEqual([[ada, null], [lia, null]]);
    // By what they think, and by how old they are.
    expect(who(w, 'friend', { opinion: [1, 100] })).toEqual([]);
    expect(who(w, 'friend', { theirAge: [18, 20] })).toEqual([]);
  });

  it('who has something to teach, or to learn: by what the player can see, and never by what is hidden', () => {
    const { w, me } = scene();
    const [good, same, young] = [known(w, 0, { skill: 0.95, birthDay: w.day - 60 * 366 }), known(w), known(w, 0, { skill: 0.05, birthDay: w.persons[me]!.birthDay + 15 * 366 })];
    known(w, 0, { skill: 0.05 });
    expect([who(w, 'mentorToBe'), who(w, 'pupilToBe')]).toEqual([[[good, null]], [[young, null]]]);
    expect(lessonBetween(w, same, me)).toBeNull();
    // Nobody of thirty teaches the trade to who is older.
    known(w, 0, { skill: 0.95, birthDay: w.day - 30 * 366 });
    expect(who(w, 'mentorToBe')).toEqual([[good, null]]);
    // The truth may move as long as what is seen of it does not.
    const seen = () => JSON.stringify(abilityView(w, me, good, 'lead'));
    const before = seen();
    for (const skill of [0.9, 0.93, 0.97, 1]) {
      setSkill(w.persons[good]!, skill);
      if (seen() === before) expect(lessonBetween(w, good, me)).not.toBeNull();
    }
  });

  it('those of a company, with the company they have in common', () => {
    const { w, me } = scene();
    const led: Company = mkCompany(w, { ceoId: me, stage: 'growth' });
    const team = mkTeam(w, led).map(({ id }) => id);
    const [investor, boss, mate, sitter, partner] = [mkPerson(w).id, mkPerson(w).id, mkPerson(w).id, mkPerson(w).id, mkPerson(w).id];
    issueShares(w, led.id, investor, 100);
    const other = mkCompany(w, { ceoId: boss, stage: 'growth' });
    for (const [area, id] of [['finance', me], ['product', mate]] as const) {
      other.execs[area] = { personId: id, sinceDay: w.day, salaryM: 0 };
      addRole(w, { personId: id, companyId: other.id, kind: 'cLevel', area, sinceDay: w.day });
    }
    const third = mkCompany(w, { ceoId: mkPerson(w).id });
    mkBoard(w, third, [me, sitter]);
    const owned = mkCompany(w, { ceoId: mkPerson(w).id });
    issueShares(w, owned.id, me, 50);
    issueShares(w, owned.id, partner, 50);
    expect(who(w, 'employee').sort()).toEqual(team.map((id) => [id, led.id]).sort());
    expect([who(w, 'investor'), who(w, 'boss'), who(w, 'colleague'), who(w, 'director'), who(w, 'partner')])
      .toEqual([[[investor, led.id]], [[boss, other.id]], [[mate, other.id]], [[sitter, third.id]], [[partner, owned.id]]]);
    // Two of them alone have no third to fall out with; and what everybody may buy makes no partners.
    expect(who(w, 'partner', { needs: ['thirdPartner'] })).toEqual([]);
    owned.listed = true;
    expect(who(w, 'partner')).toEqual([]);
    // A card about an acquaintance in a company of the player's.
    const ada = known(w);
    expect(who(w, 'contact', { needs: ['leads', 'team'] }).filter(([id]) => id === ada)).toEqual([[ada, led.id]]);
    // Who left is no longer of theirs; those who worked with them long enough are remembered.
    other.stage = 'mature';
    w.day += 400;
    removeRole(w, mate, other.id, 'cLevel', 'product');
    other.execs.product = null;
    w.player!.met[mate] = w.day;
    expect(who(w, 'colleague')).toEqual([]);
    expect(who(w, 'formerColleague')).toEqual([[mate, null]]);
    expect(isStillTrue(w, defOf(w, 'meritoConteso'), { personId: mate, companyId: other.id })).toBe(false);
  });

  it('who has just inherited shares of a company of theirs', () => {
    const { w, me } = scene();
    const c = mkCompany(w, { ceoId: mkPerson(w).id });
    const old = mkPerson(w, { familyId: 900 });
    const heir = mkPerson(w, { familyId: 900 });
    for (const id of [me, old.id]) issueShares(w, c.id, id, 50);
    w.player!.met[old.id] = w.day;
    expect(who(w, 'heir')).toEqual([]);
    w.day += 10;
    old.deathDay = w.day;
    w.past[old.id] = { ...old, deathDay: w.day, parentIds: [], spouseIds: [], childIds: [], posts: [], wealth: null, fame: 0, why: ['met'] };
    buryDead(w, old.id);
    expect(who(w, 'heir')).toEqual([[heir.id, c.id]]);
    w.day += 3 * 366;
    expect(who(w, 'heir')).toEqual([]);
  });

  it('the player at any age: whoever is older than a card can tell is as old as the oldest', () => {
    const { w, me } = scene();
    known(w);
    const fitting = (years: number) => {
      w.persons[me]!.birthDay = w.day - Math.ceil(years * 365.25);
      return w.pack.lifeEvents.filter((def) => subjectsOf(w, def).length > 0).map(({ id }) => id);
    };
    const oldest = fitting(119);
    expect(oldest.length).toBeGreaterThan(10);
    expect([fitting(130), fitting(300)]).toEqual([oldest, oldest]);
  });

  it('nobody with a real name, nor anybody met by a card', () => {
    const { w } = scene();
    const [ada, boss] = [known(w), mkPerson(w).id];
    mkCompany(w, { ceoId: boss });
    expect([who(w, 'contact'), strangers(w, 'leader')]).toEqual([[[ada, null]], [boss]]);
    w.identities = { personIds: [ada, boss], familyIds: [], drawnNames: {}, taken: { companies: [], people: [] } } as never;
    expect([who(w, 'contact'), strangers(w, 'leader')]).toEqual([[], []]);
  });

  it('nor who has only the surname of a real person, whatever they are to the player; the others still are', () => {
    const { w } = scene();
    const families = [createPerson(w).familyId, createPerson(w).familyId] as const;
    const [ada, bea] = families.map((familyId) => known(w, 60, { familyId })) as [Id, Id];
    const [boss, other] = families.map((familyId) => mkPerson(w, { familyId }).id) as [Id, Id];
    for (const id of [ada, bea]) bonds.setTie(w, id, 'friend', 'card');
    for (const ceoId of [boss, other]) mkCompany(w, { ceoId });
    expect([who(w, 'friend'), strangers(w, 'leader')]).toEqual([[[ada, null], [bea, null]], [boss, other]]);
    w.identities = { packId: 'x', title: 'x', companies: {}, personIds: [], familyIds: [families[0]], drawnNames: {}, taken: { companies: [], people: [] } };
    expect([who(w, 'friend'), strangers(w, 'leader')]).toEqual([[[bea, null]], [other]]);
  });

  it('but a card about one of them that is waiting already is read, answered and closed as any other, and what was lent comes back', () => {
    const make = () => {
      const w = withPlayer('large', { world: smallWorld(760, 0.02) });
      const { familyId } = createPerson(w), friend = known(w, 70, { familyId, birthDay: w.day - 40 * 366 });
      bonds.setTie(w, friend, 'friend', 'card');
      transfer(w, WORLD, friend, 1_000_000_00, 'seed');
      transfer(w, WORLD, w.playerId!, 10_000_000_00, 'seed');
      const card = open(w, 'prestitoAmico', friend);
      w.identities = { packId: 'x', title: 'x', companies: {}, personIds: [], familyIds: [familyId], drawnNames: {}, taken: { companies: [], people: [] } };
      const again = deserialize(serialize(w));
      tidyLife(again);
      expect(problemsInSave(again)).toEqual([]);
      expect(lifeCardViews(again, again.playerId!)).toMatchObject([{ id: card.id, person: { id: friend } }]);
      return { w: again, card, friend };
    };
    const { w, card, friend } = make();
    const lends = openOptions(w, card).find((option) => moneyOf(w, card, option)?.how === 'lend')!;
    expect(applyCommand(w, { c: 'answerLife', cardId: card.id, option: lends })).toEqual({ ok: true });
    const [loan] = Object.values(w.player!.lifeLoans);
    expect(loan).toMatchObject({ personId: friend });
    advanceDays(w, loan!.endDay - w.day);
    expect([w.player!.lifeCards[card.id], w.player!.lifeLoans]).toEqual([undefined, {}]);
    expect(told(w, 'loanEnded')).toMatchObject([{ personId: friend, data: { why: 'over' } }]);
    expect(checkInvariants(w)).toEqual([]);

    const silent = make();
    advanceDays(silent.w, 14);
    expect(silent.w.player!.lifeCards[silent.card.id]).toBeUndefined();
    expect(told(silent.w, 'lifeSettled')).toMatchObject([{ personId: friend, data: { by: 'silence' } }]);
    expect(checkInvariants(silent.w)).toEqual([]);
  });

  it('is not somebody who has much more at hand who asks for a loan, unless they have just lost their post or lead a company in trouble (R188, R195)', () => {
    const asks = (theirs: number, arrange?: (w: World, friend: Id) => void) => {
      const w = withPlayer('large', { world: smallWorld(760, 0.02) });
      transfer(w, WORLD, w.playerId!, 10_000_000_00, 'seed');
      w.pack.lifeEvents = w.pack.lifeEvents.filter(({ id }) => id === 'prestitoAmico');
      const friend = known(w, 70, { birthDay: w.day - 40 * 366 });
      bonds.setTie(w, friend, 'friend', 'card');
      // Nothing of the rest changes with what they have: the player cannot see it.
      transfer(w, WORLD, friend, theirs, 'seed');
      arrange?.(w, friend);
      for (let day = 0; day < 200; day++) {
        w.day += 1;
        stepLifeDay(w);
        const [card] = openLifeCards(w);
        if (card !== undefined) return moneyOf(w, card, 1)!.amount;
      }
      return null;
    };
    const sum = asks(0)!;
    expect(sum).toBeGreaterThan(0);
    const most = sum / withPlayer('large').pack.params.lifeEvents.asked.loanPart;
    expect([asks(Math.floor(0.95 * most)), asks(Math.ceil(1.05 * most))]).toEqual([sum, null]);
    const left = (daysAgo: number) => (w: World, friend: Id) => {
      const c = mkCompany(w);
      w.careers[friend] = [{ companyId: c.id, companyName: c.name, kind: 'cLevel', area: 'finance', from: w.day - 2_000, to: w.day - daysAgo, major: true }];
    };
    const leads = (distressMonths: number) => (w: World, friend: Id) => {
      const c = mkCompany(w, { stage: 'seed', distressMonths });
      c.ceoId = friend;
      w.roles[friend] = [{ personId: friend, companyId: c.id, kind: 'ceo', area: null, sinceDay: w.day - 100 }];
    };
    const rich = Math.ceil(3 * most);
    expect([left(10), left(800), leads(2), leads(0)].map((arrange) => asks(rich, arrange) !== null)).toEqual([true, false, true, false]);
  });

  it('is not somebody rich who asks for money, nor somebody retired who looks for work; and the player lives simply because they must', () => {
    const { w, me } = scene();
    const [poor, rich] = [known(w), known(w)];
    transfer(w, WORLD, rich, 10 * balance(w, me), 'seed');
    expect(who(w, 'contact', { needs: ['theyArePoorer'] })).toEqual([[poor, null]]);
    w.persons[rich]!.birthDay = w.day - 80 * 366;
    expect(who(w, 'contact', { needs: ['theyAreIdle'] })).toEqual([[poor, null]]);
    w.player!.lifestyle = 0;
    expect(who(w, 'contact', { needs: ['livesSimply'] })).toEqual([]);
    transfer(w, me, WORLD, balance(w, me) - 1_000_00, 'living');
    expect(who(w, 'contact', { needs: ['livesSimply'] })).toHaveLength(2);
  });
});

describe('a choice', () => {
  const scene = (ending: 'good' | 'bad') => {
    const w = withPlayer('medium', { world: smallWorld(775, 0.02) });
    always(w, ending);
    const person = known(w, 40, { lastName: 'Riva' });
    return { w, me: w.playerId!, person };
  };
  const answer = (w: World, card: LifeCard, option: number) => applyCommand(w, { c: 'answerLife', cardId: card.id, option });

  it('is one of those shown, on a card that is there, with the money for it', () => {
    const { w, me, person } = scene('good');
    w.persons[me]!.traits = ['schivo'];
    const card = open(w, 'corsoSerale', person);
    const before = serialize(w);
    expect(applyCommand(w, { c: 'answerLife', cardId: 99, option: 0 })).toEqual({ ok: false, error: 'notFound' });
    for (const option of [3, 4, -1, 0.5, 'x' as never]) expect(answer(w, card, option)).toEqual({ ok: false, error: 'notAllowed' });
    expect(serialize(w)).toBe(before);
    transfer(w, me, WORLD, balance(w, me), 'living');
    expect(answer(w, card, 1)).toEqual({ ok: false, error: 'insufficientCash' });
    expect(answer(w, card, 2)).toEqual({ ok: true });
    expect(w.player!.lifeCards).toEqual({});
  });

  it('does what it says, and is told: money, time, what they think, what is learnt', () => {
    const { w, me, person } = scene('good');
    const card = open(w, 'corsoSerale', person);
    const money = moneyOf(w, card, 1)!;
    const [cash, finance] = [balance(w, me), abilityOf(w, me, 'finance').now];
    answer(w, card, 1);
    expect(cash - balance(w, me)).toBe(money.amount);
    expect(money.amount).toBe(2_500_00);
    expect(lifeAttention(w, me)).toBe(10);
    expect(abilityOf(w, me, 'finance').now).toBeGreaterThan(finance);
    expect(w.bonds[person]![0]!.notes.at(-1)).toEqual(['event', w.day, 10, null, 'corsoSerale']);
    expect(told(w, 'lifeSettled').at(-1)).toMatchObject({ personId: person, data: { def: 'corsoSerale', option: 1, result: 'good', by: 'player', spent: money.amount } });
    expect(lifeNewsText(newsView(w, me, 0, 1, true, ['lifeSettled']).rows[0]!)).toContain('Arrivate in fondo insieme');
    // Three months later their time is theirs again.
    advanceDays(w, 93);
    expect(w.player!.lifeBusy).toEqual([]);
  });

  it('makes them known, and brings somebody new; badly if there is nobody left to meet', () => {
    const { w, me } = scene('good');
    const met = Object.keys(w.player!.met).length;
    answer(w, open(w, 'compagniDiScuola', null), 1);
    expect(Object.keys(w.player!.met)).toHaveLength(met + 1);
    const { metId, met: name } = told(w, 'lifeSettled').at(-1)!.data;
    expect(name).toBe(`${w.persons[Number(metId)]!.firstName} ${w.persons[Number(metId)]!.lastName}`);
    expect(w.companyIds.some((id) => w.companies[id]!.ceoId === metId)).toBe(true);
    const fame = fameOf(w, me);
    answer(w, open(w, 'compagniDiScuola', null), 2);
    expect(fameOf(w, me)).toBeGreaterThan(fame);
    for (const id of strangers(w, 'leader')) w.player!.met[id] = w.day;
    answer(w, open(w, 'compagniDiScuola', null), 1);
    expect(told(w, 'lifeSettled').at(-1)!.data).toMatchObject({ result: 'bad' });
    expect(told(w, 'lifeSettled').at(-1)!.data).not.toHaveProperty('metId');
  });

  it('makes a mentor, who teaches what they do better; ends a friendship and leaves a mark', () => {
    const { w, me } = scene('good');
    setSkill(w.persons[me]!, 0.3);
    const wise = known(w, 40);
    w.persons[wise]!.abilities = [0.3, 0.98, 0.3, 0.3, 0.3, 1, 1, 1, 1, 1];
    answer(w, open(w, 'maestroPropone', wise), 1);
    expect(bonds.tieWith(w, wise)).toEqual({ tie: 'mentor', since: w.day, teaches: 'finance' });
    const friend = known(w, 70);
    bonds.setTie(w, friend, 'friend', 'card');
    const traits = w.persons[me]!.traits!.length;
    answer(w, open(w, 'segretoRaccontato', friend), 2);
    expect(bonds.tieWith(w, friend)).toBeNull();
    expect(w.persons[me]!.traits).toHaveLength(traits + 1);
    expect(told(w, 'traitGained').at(-1)!.data).toEqual({ trait: 'disilluso', why: 'betrayal' });
    expect(checkInvariants(w)).toEqual([]);
    expect(problemsInSave(w)).toEqual([]);
  });

  it('makes a rival for good of who is betrayed, for sure or when it is found out, and of nobody else', () => {
    const betrayals = cardsOf((e) => e.k === 'tie' && e.tie === 'rival');
    expect(betrayals.map(({ def, option }) => `${def.id}:${option}`)).toEqual(expect.arrayContaining(['postoPerUnoSolo:2', 'cosaDettaSottovoce:2', 'quadroConteso:2', 'articoloScomodo:2']));
    for (const { def, option } of betrayals) {
      const { w, person } = scene('bad');
      w.bonds[person] = [{ to: w.playerId!, since: w.day, notes: [['event', w.day, def.opinion![1], null, 'nuovaAmicizia']] }];
      const card = open(w, def.id, person);
      expect(answer(w, card, option), def.id).toEqual({ ok: true });
      expect(bonds.tieWith(w, person)?.tie, def.id).toBe('rival');
      expect(byNotes(w, person, w.playerId!), def.id).toBeLessThanOrEqual(-50);
      expect(told(w, 'tieChanged').filter(({ personId }) => personId === person), def.id).toHaveLength(1);
      expect(checkInvariants(w)).toEqual([]);
      expect(problemsInSave(w)).toEqual([]);
    }
    // The same article, when nobody finds out.
    const { w, person } = scene('good');
    answer(w, open(w, 'articoloScomodo', person), 2);
    expect(bonds.tieWith(w, person)).toBeNull();
  }, 30_000);

  it('is the prudent one for who says nothing in two weeks, whatever a wait may change', () => {
    const { w, me, person } = scene('good');
    open(w, 'corsoSerale', person);
    const cash = balance(w, me);
    for (let n = 1; n < 14; n++) {
      w.day++;
      stepLifeDay(w);
    }
    expect(openLifeCards(w)).toHaveLength(1);
    w.day++;
    stepLifeDay(w);
    expect(openLifeCards(w)).toEqual([]);
    expect(told(w, 'lifeSettled').at(-1)!.data).toMatchObject({ option: 0, by: 'silence' });
    expect(balance(w, me)).toBe(cash);
  });

  it('ends the same whenever it is made: waiting or opening the game again finds no better day', () => {
    const w = withPlayer('medium', { world: smallWorld(776, 0.02) });
    const person = known(w, 40);
    const card = open(w, 'corsoSerale', person);
    const ends = [0, 1, 5, 13].map((wait) => {
      const other = structuredClone(w);
      other.day += wait;
      answer(other, card, 1);
      return told(other, 'lifeSettled').at(-1)!.data.result;
    });
    expect(new Set(ends).size).toBe(1);
  });

  it('is told in a word, never in a number: how likely it is to end well', () => {
    const { w, person } = scene('good');
    const card = open(w, 'corsoSerale', person);
    const { options } = defOf(w, 'corsoSerale');
    expect([0.3, 0.5, 0.7, 1].map((base) => {
      options[1]!.base = base;
      return lifeRisk(w, card, 1);
    })).toEqual(['risky', 'open', 'likely', 'sure']);
  });
});

describe('money lent', () => {
  function lent(ending: 'good' | 'bad') {
    const w = withPlayer('medium', { world: smallWorld(777, 0.02) });
    w.pack.params.lifeEvents.perYear = 0;
    always(w, ending);
    const me = w.playerId!;
    const friend = known(w, 70, { lastName: 'Riva' });
    bonds.setTie(w, friend, 'friend', 'card');
    const cash = balance(w, me);
    const card = open(w, 'prestitoAmico', friend);
    applyCommand(w, { c: 'answerLife', cardId: card.id, option: 1 });
    const [loan] = Object.values(w.player!.lifeLoans);
    return { w, me, friend, cash, loan: loan! };
  }
  /** The day it is due, and nothing else in between. */
  const due = (w: World, day: number) => {
    w.day = day;
    stepLifeDay(w);
  };

  it('goes to who asked, and what comes back depends on the choice, a year later', () => {
    for (const [ending, part, words] of [['good', 1, 'ti restituisce tutto'], ['bad', 0.3, 'restituisce una parte']] as const) {
      const { w, me, friend, cash, loan } = lent(ending);
      expect(cash - balance(w, me)).toBe(loan.sum);
      expect(balance(w, friend)).toBe(loan.sum);
      expect(told(w, 'lifeSettled').at(-1)!.data).toMatchObject({ result: 'lent', lent: loan.sum });
      expect(yearsBetween(loan.openedDay, loan.endDay)).toBe(1);
      due(w, loan.endDay - 1);
      expect(w.player!.lifeLoans).not.toEqual({});
      due(w, loan.endDay);
      expect(w.player!.lifeLoans).toEqual({});
      expect(cash - balance(w, me)).toBe(loan.sum - Math.round(part * loan.sum));
      expect(loanEndText(newsView(w, me, 0, 1, true, ['loanEnded']).rows[0]!)).toContain(words);
      expect(totalCash(w)).toBe(0);
    }
  });

  it('comes back as far as they have it: never do they go below zero, and the player is told how much it is', () => {
    for (const left of [120_00, 0]) {
      const { w, me, friend, loan } = lent('good');
      transfer(w, friend, WORLD, balance(w, friend) - left, 'living');
      const before = balance(w, me);
      due(w, loan.endDay);
      expect([balance(w, friend), balance(w, me) - before]).toEqual([0, left]);
      expect(told(w, 'loanEnded').at(-1)!.data).toMatchObject({ result: 'short', back: left, sum: loan.sum });
      expect(loanEndText(newsView(w, me, 0, 1, true, ['loanEnded']).rows[0]!)).toMatch(left > 0 ? /120.*di più non ha/ : /non ha più niente/);
      expect(checkInvariants(w)).toEqual([]);
    }
  });

  it('ends as the day of the card says, and not as that of the answer', () => {
    const w = withPlayer('medium', { world: smallWorld(778, 0.02) });
    const friend = known(w, 70);
    bonds.setTie(w, friend, 'friend', 'card');
    const card = open(w, 'prestitoAmico', friend);
    const ends = [0, 2, 9, 13].map((wait) => {
      const other = structuredClone(w);
      other.day += wait;
      applyCommand(other, { c: 'answerLife', cardId: card.id, option: 1 });
      due(other, Object.values(other.player!.lifeLoans)[0]!.endDay);
      return told(other, 'loanEnded').at(-1)!.data.result;
    });
    expect(new Set(ends).size).toBe(1);
  });
});

describe('what is open', () => {
  it('is taken back when it is no longer true, and the player is told', () => {
    const w = withPlayer('medium', { world: smallWorld(779, 0.02) });
    const c = mkCompany(w, { ceoId: w.playerId!, stage: 'growth' });
    const [first] = mkTeam(w, c);
    const card = open(w, 'orariLeggeri', first!.id, c.id);
    tidyLife(w);
    expect(openLifeCards(w)).toEqual([card]);
    removeRole(w, first!.id, c.id, 'cLevel', 'finance');
    c.execs.finance = null;
    tidyLife(w);
    expect(openLifeCards(w)).toEqual([]);
    expect(told(w, 'lifeClosed').at(-1)).toMatchObject({ personId: first!.id, data: { why: 'changed' } });
    expect(w.bonds[first!.id]).toBeUndefined();
  });

  it('is not taken back for what passes: what they think, what they have, how busy the player is', () => {
    const w = withPlayer('medium', { world: smallWorld(780, 0.02) });
    const friend = known(w, 70);
    bonds.setTie(w, friend, 'friend', 'card');
    open(w, 'prestitoAmico', friend);
    transfer(w, WORLD, friend, 1e12, 'seed');
    bonds.note(w, friend, w.playerId!, 'dismissed');
    tidyLife(w);
    expect(openLifeCards(w)).toHaveLength(1);
  });

  it('weighs on what the player does while it lasts, and says nothing of the whole year in what they learn from it', () => {
    const w = withPlayer('medium');
    const me = w.playerId!;
    mkCompany(w, { ceoId: me, stage: 'growth' });
    const plain = structuredClone(w);
    w.player!.lifeBusy = [{ points: 20, until: w.day + 900, defId: 'corsoSerale', personId: null }];
    expect(attentionOf(w, me)).toBe(attentionOf(plain, me) + 20);
    for (const one of [w, plain]) {
      one.pack.params.lifeEvents.perYear = 0;
      advanceDays(one, 366);
    }
    expect(abilityOf(w, me, 'lead').now).toBe(abilityOf(plain, me, 'lead').now);
  });
});

it('gives no more for answering everything for one thing alone, over ten years', () => {
  // The most fame and the most learning that the cards may bring to whoever takes always what gives most of it.
  const { pack } = withPlayer('medium');
  const mean = (def: LifeCardDef, what: 'fame' | 'learn') => Math.max(...def.options.map(({ base, always: sure, good, bad }) => {
    const sum = (effects: typeof sure) => effects.reduce((total, e) => total + (e.k === 'fame' && what === 'fame' ? e.delta : e.k === 'learn' && what === 'learn' ? e.part : 0), 0);
    return sum(sure) + base * sum(good) + (1 - base) * sum(bad);
  }));
  // The most that came in ten years, in sixty games: as many as that, any of those for an age that the years reach.
  const inTenYears = (what: 'fame' | 'learn', from: number) => {
    const all = pack.lifeEvents.filter(({ age: [least, most] }) => least <= from + 10 && most >= from);
    return 36 * all.reduce((sum, def) => sum + mean(def, what), 0) / all.length;
  };
  for (let from = 18; from <= 110; from += 2) {
    expect(inTenYears('fame', from), `from ${from}`).toBeLessThan(0.1);
    expect(inTenYears('learn', from), `from ${from}`).toBeLessThan(0.15);
  }
});

describe('what a choice has really changed is written beside how it ended', () => {
  /** Every choice of every card, one after the other in a world of its own, and what is told of it. */
  const each = (spoil: (w: World) => void) => {
    const world = withPlayer('large');
    transfer(world, WORLD, world.playerId!, 10_000_000_00, 'seed');
    return world.pack.lifeEvents.flatMap((def) => def.options.flatMap((option, i) => (['good', 'bad'] as const).map((ending) => {
      const w = structuredClone(world);
      always(w, ending);
      w.persons[w.playerId!]!.traits = option.trait === undefined ? [] : [option.trait];
      spoil(w);
      const id = known(w, 10);
      const c = mkCompany(w, { ceoId: id });
      const card = open(w, def.id, def.who.length === 0 ? null : id, c.id);
      const before = { fame: w.persons[w.playerId!]!.repIndustry, opinion: byNotes(w, id, w.playerId!), now: ABILITIES.map((ability) => abilityOf(w, w.playerId!, ability).now) };
      expect(applyCommand(w, { c: 'answerLife', cardId: card.id, option: i })).toEqual({ ok: true });
      const entry = told(w, 'lifeSettled').at(-1)!;
      const changed = Object.fromEntries(String(entry.data.changed ?? '').split(',').filter(Boolean).map((part) => [part.slice(0, part.lastIndexOf(':')), part.slice(part.lastIndexOf(':') + 1)]));
      const effects = [...option.always, ...(entry.data.result === 'lent' ? [] : entry.data.result === 'good' ? option.good : option.bad)];
      return { w, id, before, entry, changed, effects };
    })));
  };
  const stars = (x: number) => Math.round(400 * x);

  it('as much as it is, and nothing that has not', () => {
    const all = each(() => {});
    for (const { w, id, before, changed, entry } of all) {
      const me = w.persons[w.playerId!]!;
      const isAboutThem = entry.personId !== null;
      expect(Number(changed.esteem ?? 0)).toBe(isAboutThem ? byNotes(w, id, me.id) - before.opinion : 0);
      expect(Number(changed.fame ?? 0)).toBe(stars(me.repIndustry) - stars(before.fame));
      ABILITIES.forEach((ability, i) => expect(Number(changed[`learn:${ability}`] ?? 0)).toBe(stars(abilityOf(w, me.id, ability).now) - stars(before.now[i]!)));
      expect(Object.values(changed)).not.toContain('0');
    }
    for (const what of ['esteem', 'fame', 'trait']) expect(all.some(({ changed }) => what in changed)).toBe(true);
    expect(all.some(({ changed }) => Object.keys(changed).some((key) => key.startsWith('learn:')))).toBe(true);
    // Told to the player, in the page of the news too.
    const { w, entry } = all.find(({ entry: { data } }) => data.changed !== undefined)!;
    expect(newsView(w, w.playerId!, 0, 20, true).rows.find(({ id }) => id === entry.id)!.data.changed).toBe(entry.data.changed);
  }, 60_000);

  it('so not a trait there is no room for, nor a lesson with nothing left to learn, nor fame below the least', () => {
    const full = each((w) => {
      const me = w.persons[w.playerId!]!;
      me.traits = [...me.traits!, ...w.pack.traits.filter(({ opposite }) => opposite === null).map(({ id }) => id).slice(0, w.pack.params.traits.gainsMost)];
      me.abilities = Array(10).fill(0.5);
      me.repIndustry = 0;
    });
    const promised = (kind: string) => full.filter(({ effects }) => effects.some(({ k }) => k === kind));
    expect(promised('trait').length).toBeGreaterThan(0);
    expect(promised('trait').every(({ changed }) => !('trait' in changed))).toBe(true);
    expect(promised('learn').length).toBeGreaterThan(0);
    expect(full.every(({ changed }) => !Object.keys(changed).some((key) => key.startsWith('learn:')))).toBe(true);
    expect(full.every(({ changed }) => Number(changed.fame ?? 0) >= 0)).toBe(true);
  }, 60_000);

  it('and of money lent, when its months are over', () => {
    const w = withPlayer('large', { world: smallWorld(760, 0.02) });
    transfer(w, WORLD, w.playerId!, 10_000_000_00, 'seed');
    always(w, 'bad');
    const id = known(w, 10, { birthDay: w.day - 40 * 366 });
    const def = defOf(w, 'prestitoAmico');
    const option = def.options.findIndex(({ always: all }) => all.some(({ k }) => k === 'loan'));
    const card = open(w, def.id, id);
    applyCommand(w, { c: 'answerLife', cardId: card.id, option });
    const [loan] = Object.values(w.player!.lifeLoans);
    w.persons[id]!.birthDay = w.day - 40 * 366;
    w.day = loan!.endDay;
    const before = byNotes(w, id, w.playerId!);
    stepLifeDay(w);
    const entry = told(w, 'loanEnded').at(-1)!;
    const by = byNotes(w, id, w.playerId!) - before;
    expect(entry.data.changed).toBe(by === 0 ? undefined : `esteem:${by}`);
    expect(by).not.toBe(0);
  });
});
