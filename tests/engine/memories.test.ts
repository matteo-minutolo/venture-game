/** What is left of a life together: a bond that never fades between who is family, a childhood that is remembered for long, the moments lived together, and the days one does not forget. */
import { beforeEach, describe, expect, it } from 'vitest';
import { note, opinionOf, seenFeeling, seenOpinion } from '../../src/engine/bonds';
import { addMonths, isoFromDay } from '../../src/engine/calendar';
import { meet } from '../../src/engine/careers';
import { bearChild, formTrait } from '../../src/engine/children';
import { setExtra } from '../../src/engine/columns';
import { greatDayOf, livesAtHome } from '../../src/engine/greatDays';
import { beginWedding, endWedding, tellFamily } from '../../src/engine/household';
import { checkInvariants } from '../../src/engine/invariants';
import { kinOf } from '../../src/engine/kin';
import { transfer } from '../../src/engine/ledger';
import { tidyMemory } from '../../src/engine/memory';
import { MOST_MOMENTS } from '../../src/engine/moments';
import { bringKin } from '../../src/engine/people';
import { applyCommand } from '../../src/engine/player';
import { deserialize, problemsInSave, serialize } from '../../src/engine/save';
import { advanceDay, advanceDays, buryDead } from '../../src/engine/tick';
import { traitsOf } from '../../src/engine/traits';
import { WORLD } from '../../src/engine/types';
import type { FamilyNews, Id, World } from '../../src/engine/types';
import { characterView, familyView, personView } from '../../src/engine/views';
import { lifeCardViews, opinionView } from '../../src/engine/views/life';
import { familyNewsText } from '../../src/i18n/family';
import { newsView } from '../../src/engine/views';
import { alertsOf, workAfterCommand, workToday } from '../../src/worker/alerts';
import { mkPerson, mkWorld, withPlayer } from './helpers';

/** Somebody of forty-five, married, with a child of nine, one who is twenty-three, and a parent. */
function family() {
  const w = withPlayer('large', { world: mkWorld(9), age: 45 });
  const me = w.playerId!;
  transfer(w, WORLD, me, 50_000_000_00, 'seed');
  const mother = mkPerson(w, { familyId: w.persons[me]!.familyId, birthDay: w.day - 72 * 366, kin: { parents: [], partners: [], children: [me] } }).id;
  setExtra(w.persons[me]!, 'kin', { parents: [mother], partners: [], children: [] });
  const spouse = bringKin(w, { firstName: 'Elio', lastName: 'Neri', sex: 'm', birthDay: w.day - 46 * 366, familyId: null, traits: ['paziente'] }).id;
  beginWedding(w, me, spouse, { ownWorth: 0, warmth: 60 });
  const [small, grown] = [9, 23].map((age) => bearChild(w, [me, spouse], w.day - age * 366)) as [Id, Id];
  setExtra(w.persons[small]!, 'upbringing', { school: 'state', since: w.day - 900, named: true, mentorId: null, years: [3, 0, 0] });
  for (const id of [mother, spouse, grown]) meet(w, id);
  for (const id of [me, mother, spouse, small, grown]) w.persons[id]!.traits = [];
  return { w, me, mother, spouse, small, grown };
}
let s: ReturnType<typeof family>;
beforeEach(() => { s = family(); });
const reasons = (w: World, id: Id) => opinionView(w, w.playerId!, id)!.reasons.map(({ kind, value }) => [kind, value]);
const sound = (w: World) => {
  expect(checkInvariants(w)).toEqual([]);
  expect(problemsInSave(w)).toEqual([]);
  expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
};
/** Puts that card before the player, who chooses, or lets it go. */
function live(w: World, defId: string, personId: Id, option: number | null): void {
  w.player!.lifeCards = { 1: { id: 1, defId, personId, companyId: null, openedDay: w.day, deadlineDay: w.day + 1, cash: 90_000_00, theirM: 2_000_00 } };
  w.player!.lifeLast[defId] = w.player!.lifeLast[`${defId}:${personId}`] = w.day;
  if (option === null) advanceDay(w);
  else expect(applyCommand(w, { c: 'answerLife', cardId: 1, option })).toEqual({ ok: true });
}

describe('a bond that does not wear out', () => {
  it('a child, a parent and who one is married to think well of the player for being that, for ever', () => {
    const { w, mother, spouse, small, grown } = s;
    for (const id of [mother, spouse, small, grown]) expect(reasons(w, id)).toEqual([['kin', 30]]);
    // Of a child it is told also before they are somebody the player has met.
    expect(w.player!.met[small]).toBeUndefined();
    w.day = addMonths(w.day, 12 * 30);
    for (const id of [mother, spouse, small, grown]) expect(opinionOf(w, id, w.playerId!)).toBe(30);
  });

  it('is no more for who the player has separated from, and is nothing for a relative by marriage or an acquaintance', () => {
    const { w, me, spouse, grown } = s;
    const inLaw = bringKin(w, { firstName: 'Rosa', lastName: 'Riva', sex: 'f', birthDay: w.day - 9_000, familyId: null, traits: [] }).id;
    beginWedding(w, grown, inLaw);
    meet(w, inLaw);
    const friend = mkPerson(w, { traits: [] }).id;
    meet(w, friend);
    endWedding(w, me, 'parted');
    for (const id of [spouse, inLaw, friend]) expect(reasons(w, id)).toEqual([]);
  });

  it('adds to what they have lived, and does not hide it', () => {
    const { w, me, grown } = s;
    note(w, grown, me, 'event', undefined, { weight: -20, cardId: 'cambiareStrada' });
    expect(reasons(w, grown)).toEqual([['kin', 30], ['event', -20]]);
    expect([seenOpinion(w, grown)!.value, seenFeeling(w, grown)]).toEqual([10, -20]);
  });

  it('what a child has lived with a parent before eighteen fades far more slowly', () => {
    const { w, me, small, mother } = s;
    note(w, small, me, 'event', undefined, { weight: 20, cardId: 'disegnoSulMuro' });
    const friend = mkPerson(w, { traits: [] }).id;
    note(w, friend, me, 'event', undefined, { weight: 20, cardId: 'nuovaAmicizia' });
    const after = (years: number) => { const other = structuredClone(w); other.day = addMonths(w.day, 12 * years); return [seenFeeling(other, small), seenFeeling(other, friend)]; };
    expect(after(5)).toEqual([18, 10]);
    // They are twenty-nine, and still remember.
    expect(after(20)).toEqual([10, 0]);
    expect(after(41)).toEqual([0, 0]);
    // What happens once they are grown up fades as anything else; so does what a parent keeps in mind of a child who is.
    w.day = addMonths(w.day, 12 * 12);
    w.bonds = {};
    note(w, small, me, 'event', undefined, { weight: 20, cardId: 'stanzaAlSestoPiano' });
    note(w, mother, me, 'event', undefined, { weight: 20, cardId: 'tettoCheGocciola' });
    w.day = addMonths(w.day, 12 * 10);
    expect([seenFeeling(w, small), seenFeeling(w, mother)]).toEqual([0, 0]);
  });
});

describe('the moments lived together', () => {
  it('stay on the card for ever, with the day, what was chosen and how it ended; who chose nothing is told so', () => {
    const { w, me, small } = s;
    const day = w.day;
    live(w, 'disegnoSulMuro', small, 2);
    live(w, 'primaBicicletta', small, null);
    const all = personView(w, me, small)!.moments;
    expect(all).toMatchObject([
      { cardId: 'disegnoSulMuro', option: 2, mine: true, year: 2027, dateIso: isoFromDay(day), companyName: null }, { cardId: 'primaBicicletta', option: 0, mine: false },
    ]);
    expect(all.every(({ result }) => result === 'good' || result === 'bad')).toBe(true);
    sound(w);
    w.day = addMonths(w.day, 12 * 60);
    tidyMemory(w);
    expect(personView(w, me, small)!.moments).toEqual(all);
    // To nobody else.
    expect(personView(w, small, small)!.moments).toEqual([]);
  });

  it('are at most twelve for each, those that counted most, in order', () => {
    const { w, me, small } = s;
    const light = 'domandaDellaSera', heavy = 'alberoNellaRecita';
    for (let i = 0; i < 20; i++) {
      live(w, i % 2 === 0 ? light : heavy, small, 1);
      advanceDays(w, 40);
    }
    const kept = w.player!.moments![small]!;
    expect(kept).toHaveLength(MOST_MOMENTS);
    expect(kept.filter(([, id]) => id === heavy)).toHaveLength(10);
    expect(kept.map(([day]) => day)).toEqual([...kept.map(([day]) => day)].sort((a, b) => a - b));
    expect(personView(w, me, small)!.moments).toHaveLength(MOST_MOMENTS);
    sound(w);
  }, 30_000);

  it('of money lent there is one, when it is over', () => {
    const { w, me } = s;
    w.pack.params.lifeEvents.perYear = 0;
    const friend = mkPerson(w).id;
    transfer(w, WORLD, friend, 900_000_00, 'seed');
    const { options } = w.pack.lifeEvents.find(({ id }) => id === 'prestitoAmico')!;
    live(w, 'prestitoAmico', friend, options.findIndex(({ always }) => always.some(({ k }) => k === 'loan')));
    expect(w.player!.moments).toBeUndefined();
    while (Object.keys(w.player!.lifeLoans).length > 0) advanceDay(w);
    expect(personView(w, me, friend)!.moments).toMatchObject([{ cardId: 'prestitoAmico', mine: true }]);
    sound(w);
  });

  it('are still there of who has died, as long as somebody remembers them, and go with them', () => {
    const { w, me, mother } = s;
    live(w, 'tettoCheGocciola', mother, 1);
    w.persons[mother]!.deathDay = w.day;
    buryDead(w, mother);
    tidyMemory(w);
    expect(personView(w, me, mother)).toMatchObject({ alive: false, moments: [{ cardId: 'tettoCheGocciola' }] });
    sound(w);
    const friend = mkPerson(w).id;
    w.player!.moments![friend] = [[w.day, 'nuovaAmicizia', 0, 1, 1, 5, null]];
    delete w.persons[friend];
    tidyMemory(w);
    expect(Object.keys(w.player!.moments!)).toEqual([String(mother)]);
  });

  it('that are not whole are refused', () => {
    const { w, small } = s;
    live(w, 'disegnoSulMuro', small, 2);
    const spoiled: ((all: unknown[][]) => void)[] = [
      (all) => (all[0]![0] = w.day + 1), (all) => (all[0]![1] = 'nulla'), (all) => (all[0]![2] = 9), (all) => (all[0]![3] = 2), (all) => (all[0]![5] = -1), (all) => (all[0]![6] = 'x'), (all) => all.pop(),
      (all) => all[0]!.pop(), (all) => all.push(...Array.from({ length: 12 }, () => all[0]!)),
    ];
    for (const spoil of spoiled) {
      const raw = JSON.parse(serialize(w)) as { player: { moments: Record<string, unknown[][]> } };
      const holder = (raw as unknown as { world?: typeof raw }).world ?? raw;
      spoil(holder.player.moments[small]!);
      expect(() => deserialize(JSON.stringify(raw)), String(spoil)).toThrow('moments');
    }
  });
});

describe('the great days', () => {
  const notice = (w: World) => alertsOf(w).notices.find(({ kind }) => kind === 'greatDay');
  const last = (w: World, kind: FamilyNews) => familyNewsText(newsView(w, w.playerId!, 0, 1, true, [kind]).rows[0]!);

  it('are a death near the player, their wedding, a birth, the wedding of a child and a grandchild, and nothing else', () => {
    const kinds = (kind: FamilyNews, data: Record<string, string>) => greatDayOf({ kind, data });
    expect(['parent', 'child', 'spouse', 'sibling', 'grandparent', 'grandchild'].map((relation) => kinds('relativeDied', { relation }))).toEqual(Array(6).fill('death'));
    expect(['uncle', 'cousin', 'former', 'siblingInLaw', 'relative'].map((relation) => kinds('relativeDied', { relation }))).toEqual(Array(5).fill(null));
    expect([kinds('courtshipEnded', { why: 'died' }), kinds('courtshipEnded', { why: 'them' })]).toEqual(['death', null]);
    expect([kinds('married', { by: 'player' }), kinds('married', { by: 'relative', relation: 'child' }), kinds('married', { by: 'relative', relation: 'nephew' })]).toEqual(['myWedding', 'childWedding', null]);
    expect([kinds('childCame', { how: 'born' }), kinds('childCame', { how: 'adopted' }), kinds('childCame', { how: 'relative', relation: 'grandchild' }), kinds('childCame', { how: 'relative', relation: 'nephew' })])
      .toEqual(['birth', 'birth', 'grandchild', null]);
    expect(kinds('cameOfAge', {})).toBeNull();
  });

  it('a death stops time under the same switch as the events of a life, says who they were and how old, and is in the life of the player', () => {
    const { w, me, mother } = s;
    w.persons[mother]!.deathDay = w.day;
    buryDead(w, mother);
    expect(alertsOf(w).stops).toBe(true);
    expect(notice(w)).toMatchObject({ stops: true, days: [{ kind: 'death', person: { id: mother }, relation: 'parent', age: 72, how: null, other: null }], rows: [{ kind: 'relativeDied' }] });
    // Once, and not among the rest.
    expect(alertsOf(w).notices.some(({ kind }) => kind === 'lifeNews')).toBe(false);
    expect(familyView(w, me)!.greatDays).toHaveLength(1);
    expect(applyCommand(w, { c: 'setLifePause', on: false })).toEqual({ ok: true });
    expect([alertsOf(w).stops, notice(w)]).toMatchObject([false, { stops: false }]);
    expect(personView(w, me, me)!.life.at(-1)).toMatchObject({ kind: 'lost', personId: mother, relation: 'parent', sex: 'f', n: 72 });
    advanceDays(w, 6);
    expect(familyView(w, me)!.greatDays).toHaveLength(1);
    advanceDays(w, 1);
    expect(familyView(w, me)!.greatDays).toEqual([]);
  });

  it('a wedding of theirs is told when they marry; that of a child, and a grandchild, by what they are to the player', () => {
    const { w, me, grown } = s;
    endWedding(w, me, 'parted');
    const loved = bringKin(w, { firstName: 'Aldo', lastName: 'Riva', sex: 'm', birthDay: w.day - 16_000, familyId: null }).id;
    w.player!.courtship = { withId: loved, since: addMonths(w.day, -20), warmth: 90, lately: [] };
    const before = workToday(w);
    expect(applyCommand(w, { c: 'marry', cost: w.pack.params.marriage.wedding[w.player!.lifestyle] })).toEqual({ ok: true });
    expect(workAfterCommand(w, before)).toMatchObject([{ kind: 'greatDay', days: [{ kind: 'myWedding', person: { id: loved }, relation: 'spouse' }] }]);
    advanceDay(w);
    const inLaw = bringKin(w, { firstName: 'Rosa', lastName: 'Riva', sex: 'f', birthDay: w.day - 9_000, familyId: null }).id;
    beginWedding(w, grown, inLaw);
    tellFamily(w, 'married', grown, { by: 'relative' }, inLaw);
    const child = bearChild(w, [grown, inLaw], w.day);
    tellFamily(w, 'childCame', child, { how: 'relative' }, grown);
    expect(notice(w)).toMatchObject({ days: [{ kind: 'grandchild', person: { id: child }, other: { id: grown }, relation: 'grandchild' }, { kind: 'childWedding', person: { id: grown }, other: { id: inLaw }, relation: 'child' }] });
    const life = personView(w, me, me)!.life;
    expect(life.map(({ kind }) => kind)).toEqual(expect.arrayContaining(['wed', 'childWed', 'grandchild']));
    expect(life.find(({ kind }) => kind === 'grandchild')).toMatchObject({ personId: child, relation: 'grandchild', sex: w.persons[child]!.sex });
    // Of nobody else are these lines.
    expect(personView(w, me, grown)!.life.some(({ kind }) => kind === 'childWed' || kind === 'lost')).toBe(false);
    sound(w);
  });

  it('whom the player courted is mourned too', () => {
    const { w, me } = s;
    endWedding(w, me, 'parted');
    const loved = bringKin(w, { firstName: 'Aldo', lastName: 'Riva', sex: 'm', birthDay: w.day - 16_000, familyId: null }).id;
    w.player!.courtship = { withId: loved, since: w.day - 90, warmth: 40, lately: [] };
    meet(w, loved);
    w.persons[loved]!.deathDay = w.day;
    buryDead(w, loved);
    expect(notice(w)).toMatchObject({ days: [{ kind: 'death', person: { id: loved }, relation: 'courted', age: 43 }] });
  });

  it('a trait that forms in a child is told, with where it comes from as far as the player can tell', () => {
    const { w, me, small } = s;
    formTrait(w, small, 'creativo', { why: 'card', def: 'disegnoSulMuro' });
    expect(w.news.at(-1)).toMatchObject({ kind: 'traitFormed', personId: small, data: { trait: 'creativo', why: 'card', def: 'disegnoSulMuro' } });
    expect(last(w, 'traitFormed')).toMatch(/creativ[oa]\. È per quello che avete vissuto insieme\.$/);
    formTrait(w, small, 'creativo', { why: 'own' });
    formTrait(w, small, 'leale', { why: 'home', like: me });
    expect(w.news.filter(({ kind }) => kind === 'traitFormed')).toHaveLength(2);
    expect(last(w, 'traitFormed')).toContain('Ha preso da Anna Bruni.');
    expect(traitsOf(w, small)).toEqual(['creativo', 'leale']);
  });
});

describe('who is at home', () => {
  it('until they are grown and go: married, gone to live by themselves, or old enough', () => {
    const { w, me, small, grown } = s;
    expect([livesAtHome(w, small), livesAtHome(w, grown)]).toEqual([true, true]);
    expect(familyView(w, me)!.children.map(({ isHome, spouse, post }) => [isHome, spouse, post])).toEqual([[true, null, null], [true, null, null]]);
    const wed = structuredClone(w), old = structuredClone(w);
    const inLaw = bringKin(wed, { firstName: 'Rosa', lastName: 'Riva', sex: 'f', birthDay: wed.day - 9_000, familyId: null }).id;
    beginWedding(wed, grown, inLaw);
    expect(familyView(wed, me)!.children.find(({ person }) => person.id === grown)).toMatchObject({ isHome: false, spouse: { id: inLaw } });
    old.day = addMonths(old.day, 12 * 6);
    expect(livesAtHome(old, grown)).toBe(false);
    // Who studies is at home for as long as it takes, but not if they have taken a room.
    const studies = structuredClone(old);
    setExtra(studies.persons[grown]!, 'upbringing', { school: 'state', since: w.day - 900, named: true, mentorId: null, years: [13, 0, 0], studies: { level: 'top', field: 'lead', until: old.day + 300 } });
    expect(livesAtHome(studies, grown)).toBe(true);
    live(w, 'stanzaAlSestoPiano', grown, 1);
    expect(livesAtHome(w, grown)).toBe(false);
    setExtra(w.persons[grown]!, 'upbringing', { school: 'state', since: w.day - 900, named: true, mentorId: null, years: [13, 0, 0], studies: { level: 'degree', field: 'lead', until: w.day + 300 } });
    expect(livesAtHome(w, grown)).toBe(false);
    expect(kinOf(w, me).children).toHaveLength(2);
  });

  it('what else the page asks for: since when a child is wished for, what comes in, how a separation is taken, which relative a card is about', () => {
    const { w, me, grown } = s;
    w.player!.wantsChild = w.day;
    const view = familyView(w, me)!;
    expect(view.child).toMatchObject({ wants: true, wishedIso: isoFromDay(w.day) });
    expect(view.spouse!.separation.esteem).toBe(-30);
    expect(view.incomeM).toBeGreaterThanOrEqual(0);
    expect(characterView(w, me)).not.toBeNull();
    const inLaw = bringKin(w, { firstName: 'Rosa', lastName: 'Riva', sex: 'f', birthDay: w.day - 9_000, familyId: null }).id;
    beginWedding(w, grown, inLaw);
    w.player!.lifeCards = { 1: { id: 1, defId: 'sedieNuove', personId: inLaw, companyId: null, openedDay: w.day, deadlineDay: w.day + 14, cash: 90_000_00 } };
    expect(lifeCardViews(w, me)[0]).toMatchObject({ tie: 'relative', relation: 'childInLaw' });
  });
});
