/** Whom the player knows: who is in each group, in what order, and nothing that is not theirs to know. */
import { describe, expect, it, vi } from 'vitest';
import * as bonds from '../../src/engine/bonds';
import { note, setTie } from '../../src/engine/bonds';
import { dayFromIso, isoFromDay } from '../../src/engine/calendar';
import { meet } from '../../src/engine/careers';
import { gesturesFor } from '../../src/engine/gestures';
import { applyCommand } from '../../src/engine/player';
import { advanceDay } from '../../src/engine/tick';
import type { Id, TraitId, World } from '../../src/engine/types';
import { peopleView, personView } from '../../src/engine/views';
import { lifeCardViews } from '../../src/engine/views/life';
import { leanViews } from '../../src/engine/views/news';
import type { PeopleGroup, PeopleSort } from '../../src/engine/viewTypes';
import { asBeforeCharacters, mkPerson, smallWorld, withPlayer } from './helpers';

vi.mock('../../src/engine/bonds', { spy: true });

const known = (w: World, group: PeopleGroup = 'all', sort: PeopleSort = 'opinion') => peopleView(w, w.playerId!, group, sort, 0, 400);
const idsOf = (w: World, group: PeopleGroup = 'all', sort: PeopleSort = 'opinion') => known(w, group, sort).rows.map(({ person }) => person.id);

function playing() {
  const w = withPlayer('large', { world: smallWorld(5, 0.05) });
  const people = Array.from({ length: 4 }, () => mkPerson(w).id);
  for (const id of people) meet(w, id);
  return { w, me: w.playerId!, people };
}

describe('why somebody was led by what they think of the player', () => {
  const whyOf = (w: World, who: Id, way: 'helped' | 'hurt', day?: number) => leanViews(w, [{ who, way, why: 'opinion' }], day)[0]!.reason;

  it('is the weightiest of what pulls that way, and nothing that came later', () => {
    const { w, me, people: [one] } = playing();
    for (const id of [me, one!]) w.persons[id]!.traits = [];
    note(w, one!, me, 'votedAgainst');
    note(w, one!, me, 'fairDeal');
    const then = w.day;
    w.day += 30;
    note(w, one!, me, 'savedCompany');
    expect([whyOf(w, one!, 'helped'), whyOf(w, one!, 'hurt')]).toEqual(['savedCompany', 'votedAgainst']);
    expect(whyOf(w, one!, 'helped', then)).toBe('fairDeal');
    expect(leanViews(w, [{ who: one!, way: 'helped', why: 'awe' }])[0]).not.toHaveProperty('reason');
  });

  it('never is their character while the player has not discovered it', () => {
    const { w, me, people: [one] } = playing();
    w.persons[me]!.traits = ['leale', 'paziente'];
    w.persons[one!]!.traits = ['spregiudicato', 'impaziente'];
    w.persons[one!]!.repIndustry = w.persons[one!]!.repPublic = 0;
    w.player!.knownTraits = {};
    expect(whyOf(w, one!, 'hurt')).toBeUndefined();
    w.player!.knownTraits = { [one!]: 2 };
    expect(whyOf(w, one!, 'hurt')).toBe('character');
  });
});

describe('what a choice in the life of the player surely does', () => {
  it('is said beforehand of every card, and only what is sure; how much, never', () => {
    const { w, me, people: [one] } = playing();
    setTie(w, one!, 'friend', 'card');
    let told = 0;
    for (const def of w.pack.lifeEvents) {
      const personId = def.who.length === 0 ? null : one!;
      w.player!.lifeCards = { 1: { id: 1, defId: def.id, personId, companyId: null, openedDay: w.day, deadlineDay: w.day + 14, cash: 80_000_00 } };
      for (const { option, stakes } of lifeCardViews(w, me)[0]!.options) {
        const { always, good, bad, base } = def.options[option]!;
        const isLoan = always.some(({ k }) => k === 'loan');
        const ways = isLoan ? [always] : base < 1 ? [[...always, ...good], [...always, ...bad]] : [[...always, ...good]];
        const surely = (k: string) => ways.every((effects) => effects.some((e) => e.k === k));
        // A trait is for life: never without a word, and never promised where it only may be.
        expect(stakes.includes('trait'), `${def.id} ${option}`).toBe(surely('trait'));
        expect((stakes.includes('talk') || stakes.includes('fame')) && !surely('fame'), `${def.id} ${option}`).toBe(false);
        // Where it can only fall it is said that it does, and not that people talk: at times it falls because one keeps quiet.
        const falls = ways.every((effects) => effects.reduce((sum, e) => (e.k === 'fame' ? sum + e.delta : sum), 0) < 0);
        expect([stakes.includes('fame'), stakes.includes('talk') && falls], `${def.id} ${option}`).toEqual([falls, false]);
        // A rivalry lasts for years: where it only may come it is said that it may.
        const rivals = ways.map((effects) => effects.some((e) => e.k === 'tie' && e.tie === 'rival'));
        expect([stakes.includes('rival'), stakes.includes('mayRival')], `${def.id} ${option}`).toEqual([rivals.every(Boolean), rivals.includes(true) && rivals.includes(false)]);
        if (stakes.includes('esteem')) expect(ways.every((effects) => effects.some((e) => e.k === 'opinion' && e.delta < 0)), `${def.id} ${option}`).toBe(true);
        told += stakes.length;
      }
    }
    expect(told).toBeGreaterThan(40);
    const article = { id: 1, defId: 'articoloScomodo', personId: one!, companyId: null, openedDay: w.day, deadlineDay: w.day + 14, cash: 80_000_00 };
    w.player!.lifeCards = { 1: article };
    expect(lifeCardViews(w, me)[0]!.options.map(({ stakes }) => stakes.includes('mayRival'))).toEqual([false, false, true]);
    const secret = w.pack.lifeEvents.find(({ id }) => id === 'segretoRaccontato')!;
    w.player!.lifeCards = { 1: { id: 1, defId: secret.id, personId: one!, companyId: null, openedDay: w.day, deadlineDay: w.day + 14, cash: 80_000_00 } };
    expect(lifeCardViews(w, me)[0]!.options.find(({ option }) => option === 2)!.stakes).toEqual(expect.arrayContaining(['ends', 'trait']));
  });
});

describe('what may be asked', () => {
  it('says from which day on they may be asked again, and what they have to think to teach', () => {
    const { w, me, people: [one] } = playing();
    const time = () => personView(w, me, one!)!.gestures.find(({ how }) => how === 'time')!;
    applyCommand(w, { c: 'approach', personId: one!, how: 'time', ability: null, via: null, cost: time().cost });
    const { againIso, block } = time();
    expect(block).toBe('askedLately');
    // On that very day, and not on the one before.
    w.day = dayFromIso(againIso!) - 1;
    expect(time().block).toBe('askedLately');
    w.day += 1;
    expect(time().block).toBeNull();
    expect(time()).not.toHaveProperty('againIso');
  });
});

describe('what the news tell of relations', () => {
  it('is at most three lines a month, and every tie made is in the story of the player', { timeout: 120_000 }, () => {
    const { w, me, people } = playing();
    const months = new Map<string, number>();
    const seen = new Set<Id>();
    for (let n = 0; n < 3 * 365; n++) {
      // Somebody who asks as much as they may, of whoever they may.
      for (const id of people) for (const { how, ability, via, cost, block } of gesturesFor(w, id)) {
        if (block === null) applyCommand(w, { c: 'approach', personId: id, how, ability, via, cost });
      }
      advanceDay(w);
      for (const { id, kind, day } of w.news) {
        if ((kind !== 'tieChanged' && kind !== 'approached') || seen.has(id)) continue;
        seen.add(id);
        const month = isoFromDay(day).slice(0, 7);
        months.set(month, (months.get(month) ?? 0) + 1);
      }
    }
    expect(seen.size).toBeGreaterThan(3);
    expect(Math.max(...months.values())).toBeLessThanOrEqual(3);
    setTie(w, people[0]!, null, 'card');
    setTie(w, people[0]!, 'friend', 'card');
    expect(personView(w, me, me)!.life).toContainEqual(expect.objectContaining({ kind: 'friend', personId: people[0] }));
  });
});

describe('whom the player knows', () => {
  it('are those they have met and their kin, living; each group counts its own', () => {
    const { w, people: [friend, rival, mentor] } = playing();
    setTie(w, friend!, 'friend', 'card');
    setTie(w, rival!, 'rival', 'card');
    setTie(w, mentor!, 'mentor', 'card', 'finance');
    const { counts, rows, total } = known(w);
    expect([idsOf(w, 'friends'), idsOf(w, 'rivals'), idsOf(w, 'mentors')]).toEqual([[friend], [rival], [mentor]]);
    expect(rows.find(({ person }) => person.id === friend)).toMatchObject({ tie: 'friend' });
    // The parents of the player, and those who have known the family for years, from the first day.
    expect(counts.family).toBe(2);
    // And whoever is nothing else to them is there too, or could not be found.
    expect(counts.contacts).toBe(11);
    expect(known(w, 'family').rows.map(({ tie }) => tie)).toEqual(['relative', 'relative']);
    expect(counts.all).toBe(total);
    for (const group of Object.keys(counts) as PeopleGroup[]) expect(known(w, group).total, group).toBe(counts[group]);
  });

  it('are told with the first reason of what they think, and the same number as on their card', () => {
    const { w, me, people: [one] } = playing();
    note(w, one!, me, 'savedCompany');
    note(w, one!, me, 'votedAgainst');
    const row = known(w).rows.find(({ person }) => person.id === one)!;
    const { opinion } = personView(w, me, one!)!;
    expect(row.opinion).toBe(opinion!.value);
    expect(row.reason).toEqual(opinion!.reasons[0]);
    expect(row.reason!.kind).toBe('savedCompany');
    expect(opinion!.reasons.reduce((sum, { value }) => sum + value, 0)).toBe(opinion!.value);
  });

  it('never tell a trait that has not been discovered: with the traits turned nothing changes, number, reasons nor order', () => {
    const seen = (traits: TraitId[]) => {
      const { w, me, people } = playing();
      w.persons[me]!.traits = ['leale', 'generoso', 'paziente'];
      for (const id of people) w.persons[id]!.traits = traits;
      w.player!.knownTraits = {};
      const { rows } = known(w);
      return JSON.stringify([rows, people.map((id) => personView(w, me, id)!.opinion)]);
    };
    expect(seen(['spregiudicato', 'avido', 'impaziente'])).toBe(seen(['leale', 'generoso', 'paziente']));
  });

  it('who has died is not among them any more', () => {
    const { w, people: [one] } = playing();
    expect(idsOf(w)).toContain(one);
    w.persons[one!]!.deathDay = w.day;
    expect(idsOf(w)).not.toContain(one);
  });

  it('come by what they think of the player, by name or by how long they have known each other', () => {
    const { w, people: [one, other, third] } = playing();
    const thinks: Record<Id, number> = { [one!]: -40, [other!]: 55, [third!]: 0 };
    for (const id of [one!, other!]) setTie(w, id, 'pupil', 'card');
    vi.mocked(bonds.seenOpinion).mockImplementation((_, from) => ({ value: thinks[from] ?? 0, reasons: [] }));
    const order = idsOf(w);
    expect(order[0]).toBe(other);
    expect(order.at(-1)).toBe(one);
    vi.mocked(bonds.seenOpinion).mockReset();
    const names = known(w, 'all', 'name').rows.map(({ person }) => person.name);
    expect(names).toEqual([...names].sort(new Intl.Collator('it').compare));
    w.player!.met[third!] = w.day - 900;
    const days = known(w, 'contacts', 'known').rows.map(({ metIso }) => metIso);
    // First who had known the family for years: no day is told.
    expect(days.filter((day) => day === null)).toHaveLength(10);
    expect(days).toEqual([...days].sort((a, b) => (a ?? '').localeCompare(b ?? '')));
    expect(idsOf(w, 'all', 'known').indexOf(third!)).toBeLessThan(idsOf(w, 'all', 'known').indexOf(one!));
  });

  it('are given a page at a time, and to nobody else', () => {
    const { w, me } = playing();
    const all = idsOf(w);
    expect(peopleView(w, me, 'all', 'opinion', 2, 3).rows.map(({ person }) => person.id)).toEqual(all.slice(2, 5));
    expect(peopleView(w, me, 'all', 'opinion', -1, 0).rows).toEqual([]);
    expect(peopleView(w, all[0]!, 'all', 'opinion', 0, 400)).toMatchObject({ total: 0, rows: [] });
  });

  it('are there in a game begun before characters too, without opinions nor ties until the player has chosen one', () => {
    const { w, people: [one] } = playing();
    setTie(w, one!, 'friend', 'card');
    asBeforeCharacters(w);
    const { counts, rows } = known(w);
    expect(counts.friends).toBe(0);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every(({ opinion, reason }) => opinion === null && reason === null)).toBe(true);
  });
});
