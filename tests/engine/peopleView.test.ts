/** Whom the player knows: who is in each group, in what order, and nothing that is not theirs to know. */
import { describe, expect, it, vi } from 'vitest';
import * as bonds from '../../src/engine/bonds';
import { setTie } from '../../src/engine/bonds';
import { meet } from '../../src/engine/careers';
import type { Id, World } from '../../src/engine/types';
import { peopleView } from '../../src/engine/views';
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

describe('whom the player knows', () => {
  it('are those they have met and their kin, living; each group counts its own', () => {
    const { w, people: [friend, rival, mentor] } = playing();
    setTie(w, friend!, 'friend', 'card');
    setTie(w, rival!, 'rival', 'card');
    setTie(w, mentor!, 'mentor', 'card', 'finance');
    const { counts, rows, total } = known(w);
    expect([idsOf(w, 'friends'), idsOf(w, 'rivals'), idsOf(w, 'mentors')]).toEqual([[friend], [rival], [mentor]]);
    expect(rows.find(({ person }) => person.id === friend)).toMatchObject({ tie: 'friend', opinion: 0, reason: null });
    // The parents of the player, and those who have known the family for years, from the first day.
    expect(counts.family).toBe(2);
    expect(counts.contacts).toBe(10);
    expect(known(w, 'family').rows.map(({ tie }) => tie)).toEqual(['relative', 'relative']);
    expect(counts.all).toBe(total);
    for (const group of Object.keys(counts) as PeopleGroup[]) expect(known(w, group).total, group).toBe(counts[group]);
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
    vi.mocked(bonds.opinionOf).mockImplementation((_, from) => thinks[from] ?? 0);
    const order = idsOf(w);
    expect(order[0]).toBe(other);
    expect(order.at(-1)).toBe(one);
    vi.mocked(bonds.opinionOf).mockReset();
    const names = known(w, 'all', 'name').rows.map(({ person }) => person.name);
    expect(names).toEqual([...names].sort(new Intl.Collator('it').compare));
    w.player!.met[third!] = w.day - 900;
    const days = known(w, 'contacts', 'known').rows.map(({ metIso }) => metIso);
    expect(days).toEqual([...days].sort());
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
