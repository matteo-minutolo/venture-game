/** The cards of a family in the lives of who has one: whom each may be about, when they come and when not, and what a choice does to the two and to a child. */
import { describe, expect, it, vi } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { postsChanged } from '../../src/engine/beside';
import { meet } from '../../src/engine/careers';
import * as children from '../../src/engine/children';
import { setExtra } from '../../src/engine/columns';
import { loadDataPack } from '../../src/engine/datapack';
import { beginWedding, endWedding, tellFamily } from '../../src/engine/household';
import { checkInvariants } from '../../src/engine/invariants';
import { kinOf } from '../../src/engine/kin';
import { balance, transfer } from '../../src/engine/ledger';
import { isOfEstate, isOfGroup, isOfHouses } from '../../src/engine/lifeCatalogue';
import type { LifeCardDef } from '../../src/engine/lifeCatalogue';
import { isStillTrue, subjectsOf } from '../../src/engine/lifeFits';
import { bringKin } from '../../src/engine/people';
import { applyCommand } from '../../src/engine/player';
import { problemsInSave } from '../../src/engine/save';
import { advanceDays } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { ConditionId, Id, LifeCard, World } from '../../src/engine/types';
import { newsView } from '../../src/engine/views';
import { lifeCardViews } from '../../src/engine/views/life';
import { changeText } from '../../src/i18n/lifeEvents';
import { withPlayer } from './helpers';

vi.mock('../../src/engine/children', { spy: true });

const { lifeEvents } = loadDataPack(rawFittizioIt);
const cards = lifeEvents.filter((def) => def.theme === 'family' && !isOfGroup(def) && !isOfEstate(def) && !isOfHouses(def));
const cardOf = (id: string) => cards.find((def) => def.id === id)!;

/** Somebody of forty-eight who leads a company, married, with two small children, one at school far away, one who is grown and works there with who they have married, and a grandchild. */
function family(playerAge = 48) {
  const w = withPlayer('large', { age: 48 });
  const me = w.playerId!;
  const born = (years: number) => w.day - Math.ceil(years * 365.2425) - 5;
  w.persons[me]!.birthDay = born(playerAge);
  const bring = (firstName: string, sex: 'm' | 'f', age: number, parents: Id[] = []) => {
    const { id } = bringKin(w, { firstName, lastName: 'Neri', sex, birthDay: born(age), familyId: null, traits: ['leale'], kin: { parents, partners: [], children: [] } });
    for (const parent of parents) setExtra(w.persons[parent]!, 'kin', { ...kinOf(w, parent), children: [...kinOf(w, parent).children, id] });
    return id;
  };
  const spouse = bring('Elio', 'm', playerAge);
  beginWedding(w, me, spouse, { ownWorth: 0, warmth: 50 });
  const [small, other, far] = [7, 9, 15].map((years, i) => bring(['Nina', 'Teo', 'Ida'][i]!, i === 1 ? 'm' : 'f', years, [me, spouse])) as [Id, Id, Id];
  for (const id of [small, other, far]) setExtra(w.persons[id]!, 'upbringing', { school: id === far ? 'abroad' : 'state', since: born(1), named: true, mentorId: null, years: [1, 0, 0] });
  const grown = bring('Leo', 'm', 24, [me, spouse]);
  const inLaw = bring('Rosa', 'f', 24);
  beginWedding(w, grown, inLaw);
  return { w, me, spouse, small, other, far, grown, inLaw, bring };
}
const whom = (w: World, id: string) => subjectsOf(w, cardOf(id)).map(({ personId }) => personId);
const ill = (w: World, id: Id, condition: ConditionId) => setExtra(w.persons[id]!, 'ills', [{ id: condition, since: w.day, until: null, care: 0 }]);
/** Puts that card before the player. */
function show(w: World, defId: string, personId: Id): LifeCard {
  const card: LifeCard = { id: 1, defId, personId, companyId: null, openedDay: w.day, deadlineDay: w.day + 14, cash: 90_000_00 };
  w.player!.lifeCards = { 1: card };
  return card;
}

describe('whom they are about', () => {
  it('each is about whom it says: who one is married to, a child at home and of that age, who is grown, who has married them', () => {
    const { w, spouse, small, other, far, grown, inLaw } = family();
    expect(whom(w, 'noveGialli')).toEqual([spouse]);
    expect(whom(w, 'unPostoInPiu')).toEqual([small]);
    expect(whom(w, 'collezioneDiSassi')).toEqual([other, small]);
    // Who studies abroad brings no worksheet home, but writes of the stars.
    expect(whom(w, 'compitoPiegato')).toEqual([]);
    expect(whom(w, 'campoDelleStelle')).toEqual([far]);
    expect(whom(w, 'mezzaStanza')).toHaveLength(2);
    expect(whom(w, 'cambiareStrada')).toEqual([grown]);
    expect(whom(w, 'stanzaAlSestoPiano')).toEqual([]);
    // Not on the honeymoon, nor while one is still studying.
    expect(whom(w, 'sedieNuove')).toEqual([]);
    w.persons[grown]!.wed!.day = w.persons[inLaw]!.wed!.day = w.day - 366;
    expect(whom(w, 'sedieNuove')).toEqual([inLaw]);
    expect([whom(w, 'giaccaPerIlColloquio'), whom(w, 'bottegaDaAprire')]).toEqual([[grown], [grown]]);
    setExtra(w.persons[grown]!, 'upbringing', { school: 'state', since: w.day - 900, named: true, mentorId: null, years: [13, 0, 0], studies: { level: 'degree', field: 'lead', until: w.day + 300 } });
    expect([whom(w, 'giaccaPerIlColloquio'), whom(w, 'bottegaDaAprire')]).toEqual([[], []]);
    setExtra(w.persons[grown]!, 'upbringing', undefined);
    expect(whom(w, 'orologioNelCassetto')).toEqual([grown]);
    expect(whom(w, 'nipoteConLoZaino')).toEqual([]);
  });

  it('nobody of the family is an acquaintance, a friend or a partner in a card of the others, but for parents; nor is who the player courts, or has left', () => {
    const { w, me, spouse, grown, inLaw, small, bring } = family();
    const former = bring('Ugo', 'm', 50);
    const them = [spouse, grown, inLaw, small, former];
    const about = () => new Set(lifeEvents.filter(({ theme }) => theme !== 'family').flatMap((def) => subjectsOf(w, def).flatMap(({ personId }) => personId ?? [])));
    for (const id of them) {
      meet(w, id);
      w.player!.met[id] = w.day - 3_000;
    }
    // One that none of it is true of yet.
    expect(about()).toContain(former);
    w.persons[me]!.kin!.partners.push(former);
    w.persons[me]!.kin!.former = [former];
    w.persons[former]!.kin = { parents: [], partners: [me], children: [], former: [me] };
    const all = about();
    for (const id of them) expect(all, w.persons[id]!.firstName).not.toContain(id);
    endWedding(w, me, 'parted');
    const loved = bring('Aldo', 'm', 45);
    w.player!.met[loved] = w.day - 3_000;
    expect(about()).toContain(loved);
    w.player!.courtship = { withId: loved, since: w.day, warmth: 40, lately: [] };
    expect(about()).not.toContain(loved);
    expect(whom(w, 'cenaDaiSuoi')).toEqual([loved]);
    expect(whom(w, 'dueIdeeDiVacanza')).toEqual([loved]);
    expect(whom(w, 'noveGialli')).toEqual([]);
  });

  it('how close the two are decides which come, by the word the player is told', () => {
    const { w, me, spouse } = family();
    const at = (warmth: number) => {
      w.persons[me]!.wed!.warmth = warmth;
      return [whom(w, 'orariEBollette'), whom(w, 'dueIdeeDiVacanza')];
    };
    expect(at(5)).toEqual([[spouse], []]);
    expect(at(20)).toEqual([[spouse], [spouse]]);
    expect(at(60)).toEqual([[], [spouse]]);
  });

  it('those of an illness are of who has it; and nobody is asked to dance in the worst months', () => {
    const { w, me, spouse, small } = family();
    const ofIllness = ['qualcheGiornoALetto', 'scalePiuLunghe', 'curePiuLunghe', 'aCasaPerRestare', 'elencoDiCose'];
    const come = () => ofIllness.filter((id) => whom(w, id).length > 0);
    expect(come()).toEqual([]);
    for (const [condition, id] of [['mild', 'qualcheGiornoALetto'], ['ailment', 'scalePiuLunghe'], ['serious', 'curePiuLunghe'], ['lastStretch', 'aCasaPerRestare']] as const) {
      ill(w, spouse, condition);
      expect(come(), condition).toEqual([id]);
      expect(whom(w, 'corsoDiTango'), condition).toEqual(condition === 'serious' || condition === 'lastStretch' ? [] : [spouse]);
    }
    setExtra(w.persons[spouse]!, 'ills', undefined);
    ill(w, me, 'serious');
    expect(come()).toEqual(['elencoDiCose']);
    expect([whom(w, 'corsoDiTango'), whom(w, 'unPostoInPiu')]).toEqual([[], []]);
    setExtra(w.persons[me]!, 'ills', undefined);
    ill(w, small, 'serious');
    expect(whom(w, 'unPostoInPiu')).toEqual([]);
  });

  it('one that is open is taken back when it is no longer true: they are well again, or it has got worse', () => {
    const { w, spouse, me } = family();
    const isTrue = (id: string) => isStillTrue(w, cardOf(id), { personId: spouse, companyId: null });
    ill(w, spouse, 'mild');
    expect([isTrue('qualcheGiornoALetto'), isTrue('corsoDiTango')]).toEqual([true, true]);
    ill(w, spouse, 'serious');
    expect([isTrue('qualcheGiornoALetto'), isTrue('corsoDiTango')]).toEqual([false, false]);
    setExtra(w.persons[spouse]!, 'ills', undefined);
    // How close they are may change while it waits.
    w.persons[me]!.wed!.warmth = 1;
    expect(isTrue('dueIdeeDiVacanza')).toBe(true);
    endWedding(w, me, 'parted');
    expect(isTrue('corsoDiTango')).toBe(false);
  });
});

describe('what a choice does', () => {
  it('to the two: they are closer or further, it is told in words, and what is sure is said before', () => {
    const { w, me, spouse } = family();
    transfer(w, WORLD, me, 900_000_00, 'seed');
    show(w, 'unaSeraPerDue', spouse);
    const before = w.persons[me]!.wed!.warmth!;
    expect(applyCommand(w, { c: 'answerLife', cardId: 1, option: 2 })).toEqual({ ok: true });
    const by = w.persons[me]!.wed!.warmth! - before;
    expect(by).toBeGreaterThanOrEqual(13);
    const [told] = newsView(w, me, 0, 1, true, ['lifeSettled']).rows;
    expect(told!.changed).toEqual([{ what: 'close', by }]);
    expect(changeText(told!.changed![0]!, 'Elio')).toBe('Fra te e Elio c’è molto più calore.');
    expect([changeText({ what: 'close', by: -3 }, 'Elio'), changeText({ what: 'close', by: -8 }, 'Elio')]).toEqual(['Fra te e Elio c’è un po’ più di freddo.', 'Fra te e Elio c’è più freddo.']);
    // Of who one is married to it is never an opinion.
    expect(w.bonds[spouse]?.some(({ notes }) => notes.some(([kind]) => kind === 'event')) ?? false).toBe(false);
    show(w, 'corsoDiTango', spouse);
    expect(lifeCardViews(w, me)[0]).toMatchObject({ theme: 'family', tie: 'spouse' });
    expect(checkInvariants(w)).toEqual([]);
  });

  it('to a child: what they think of the player, and perhaps how they grow', () => {
    const { w, me, small } = family();
    transfer(w, WORLD, me, 900_000_00, 'seed');
    let formed = 0;
    for (let i = 0; i < 12; i++) {
      w.day += 1;
      show(w, 'alberoNellaRecita', small);
      vi.mocked(children.formTrait).mockClear();
      w.bonds = {};
      expect(applyCommand(w, { c: 'answerLife', cardId: 1, option: 2 })).toEqual({ ok: true });
      expect(w.bonds[small]![0]!.notes[0]).toMatchObject(['event', w.day, expect.any(Number), null, 'alberoNellaRecita']);
      if (vi.mocked(children.formTrait).mock.calls.length > 0) {
        expect(children.formTrait).toHaveBeenCalledExactlyOnceWith(w, small, 'creativo', { why: 'card', def: 'alberoNellaRecita' });
        formed++;
      }
    }
    expect(formed).toBeGreaterThan(2);
    expect(formed).toBeLessThan(12);
  });
});

describe('when they come', () => {
  const lastDays = (w: World) => Object.entries(w.player!.lifeLast).filter(([key]) => cards.some(({ id }) => id === key));

  it('no more than two a year, none for a month after one of the family has died, and among the others', () => {
    const { w, me } = family();
    transfer(w, WORLD, me, 50_000_000_00, 'seed');
    const came: [day: number, id: string, isFamily: boolean][] = [];
    const known = new Map<string, number>();
    for (let i = 0; i < 365 * 6; i++) {
      advanceDays(w, 1);
      // As long as it lasts: they are the same age all along.
      for (const id in w.persons) w.persons[id]!.birthDay += 1;
      w.persons[me]!.wed!.warmth = 50;
      delete w.persons[me]!.wed!.coldSince;
      for (const [key, day] of Object.entries(w.player!.lifeLast)) {
        if (key.includes(':') || known.get(key) === day) continue;
        known.set(key, day);
        came.push([day, key, cards.some(({ id }) => id === key)]);
      }
    }
    const ofFamily = came.filter(([, , isFamily]) => isFamily).map(([day]) => day);
    expect(ofFamily.length).toBeGreaterThanOrEqual(5);
    expect(came.length - ofFamily.length).toBeGreaterThanOrEqual(6);
    for (const day of ofFamily) expect(ofFamily.filter((one) => one > day - 365 && one <= day).length).toBeLessThanOrEqual(2);
    expect(problemsInSave(w)).toEqual([]);
  }, 60_000);

  it('nothing in the thirty days after a death, of a relative or of who the player courted', () => {
    const { w, me, spouse } = family();
    transfer(w, WORLD, me, 50_000_000_00, 'seed');
    // Something would come every month, of the family or not.
    w.pack.lifeEvents = [...lifeEvents.filter(({ who }) => who.length === 0), ...cards];
    Object.assign(w.pack.params.lifeEvents, { perYear: 12, restDays: 1, firstDays: 1 });
    w.pack.params.dynasty.cardsAYear = 50;
    const run = (death: 'relative' | 'loved' | 'left') => {
      const other = structuredClone(w);
      let came = 0;
      for (let i = 0; i < 24; i++) {
        if (death === 'relative') tellFamily(other, 'relativeDied', spouse, { relation: 'relative', age: 80 });
        if (death === 'loved') tellFamily(other, 'courtshipEnded', spouse, { why: 'died' });
        if (death === 'left') tellFamily(other, 'courtshipEnded', spouse, { why: 'them' });
        const before = Object.keys(other.player!.lifeLast).length;
        advanceDays(other, 28);
        came += Object.keys(other.player!.lifeLast).length - before;
      }
      return came;
    };
    expect([run('relative'), run('loved')]).toEqual([0, 0]);
    expect(run('left')).toBeGreaterThan(2);
  }, 30_000);

  it('in a game begun before families, not until the player has begun one', () => {
    const w = withPlayer('large');
    transfer(w, WORLD, w.playerId!, 50_000_000_00, 'seed');
    w.pack.lifeEvents = [cardOf('tettoCheGocciola')];
    Object.assign(w.pack.params.lifeEvents, { perYear: 12, restDays: 1, firstDays: 1 });
    const comes = (reach: 'world' | 'player', loves: boolean) => {
      const other = structuredClone(w);
      other.pack.params.dynasty.reach = reach;
      if (loves) {
        const { id } = bringKin(other, { firstName: 'Elio', lastName: 'Neri', sex: 'm', birthDay: other.day - 13_000, familyId: null });
        beginWedding(other, other.playerId!, id, { warmth: 50 });
      }
      advanceDays(other, 200);
      return lastDays(other).length;
    };
    expect([comes('player', false), comes('player', true), comes('world', false)]).toEqual([0, 1, 1]);
    expect(balance(w, w.playerId!)).toBeGreaterThan(0);
  });
});

it('who could not think better of the player says so, instead of nothing', () => {
  const { w, me, grown } = family();
  w.bonds[grown] = [{ to: me, since: w.day, notes: [['event', w.day, 100, null, 'cambiareStrada'], ['event', w.day, 100, null, 'cambiareStrada']] }];
  show(w, 'stanzaAlSestoPiano', grown);
  expect(applyCommand(w, { c: 'answerLife', cardId: 1, option: 1 })).toEqual({ ok: true });
  const [told] = newsView(w, me, 0, 1, true, ['lifeSettled']).rows;
  expect(told!.changed).toContainEqual({ what: 'full' });
  expect(changeText({ what: 'full' }, 'Leo')).toBe('Leo ti vuole già un gran bene.');
});

/** So that no card is written that could never come: each to somebody in one of these lives. */
it('each card can come to somebody', () => {
  const found = new Set<string>();
  const look = (w: World) => cards.forEach((def: LifeCardDef) => subjectsOf(w, def).length > 0 && found.add(def.id));
  for (const age of [48, 72]) {
    const { w, me, spouse, far, grown, inLaw, bring } = family(age);
    look(w);
    w.persons[inLaw]!.wed!.day = w.day - 366;
    look(w);
    // At home, all of them; poor and rich; of every closeness; with every illness.
    w.persons[far]!.upbringing!.school = 'state';
    look(w);
    for (const birth of [12, 14, 17]) { w.persons[far]!.birthDay = w.day - birth * 366; look(w); }
    for (const warmth of [5, 30, 50, 90]) { w.persons[me]!.wed!.warmth = warmth; look(w); }
    for (const condition of ['mild', 'ailment', 'serious', 'lastStretch'] as const) { ill(w, spouse, condition); look(w); }
    setExtra(w.persons[spouse]!, 'ills', undefined);
    ill(w, me, 'mild');
    look(w);
    setExtra(w.persons[me]!, 'ills', undefined);
    const nephew = bring('Pia', 'f', 19, [grown, inLaw]);
    look(w);
    expect(whom(w, 'nipoteConLoZaino')).toEqual([nephew]);
    // They lead a company, and their son is among its executives.
    const c = { id: 77_777, ceoId: me, stage: 'growth', listed: false, execs: { finance: { personId: grown } }, shares: {}, board: null } as unknown as World['companies'][number];
    w.companies[c.id] = c;
    w.roles[me] = [{ personId: me, companyId: c.id, kind: 'ceo', area: null, sinceDay: w.day }];
    w.roles[grown] = [{ personId: grown, companyId: c.id, kind: 'cLevel', area: 'finance', sinceDay: w.day }];
    for (const id of [me, grown]) postsChanged(w, id);
    expect(whom(w, 'parenteInRiunione')).toEqual([grown]);
    look(w);
    setExtra(w.persons[me]!, 'ills', [{ id: 'serious', since: w.day - 20, until: w.day + 400, care: 1, chosen: true }]);
    look(w);
    setExtra(w.persons[me]!, 'ills', undefined);
    delete w.roles[grown];
    postsChanged(w, grown);
    endWedding(w, grown, 'parted');
    look(w);
    endWedding(w, me, 'parted');
    w.player!.courtship = { withId: bring('Aldo', 'm', age), since: w.day, warmth: 50, lately: [] };
    look(w);
  }
  expect(cards.map(({ id }) => id).filter((id) => !found.has(id))).toEqual([]);
});
