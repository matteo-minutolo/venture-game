/** What people keep in mind of each other: written from now on, read by nobody yet. */
import { expect, it } from 'vitest';
import { closeBondsOf, MOST_BONDS, MOST_NOTES, note } from '../../src/engine/bonds';
import { checkInvariants } from '../../src/engine/invariants';
import { buryDead } from '../../src/engine/tick';
import { mkPerson, withPlayer } from './helpers';

const scene = () => {
  const w = withPlayer('medium');
  return { w, me: w.playerId!, other: mkPerson(w).id };
};

it('a note opens a bond from who has it to whom it is about, and the player has met them', () => {
  const { w, me, other } = scene();
  note(w, other, me, 'familyFriend');
  expect(w.bonds).toEqual({ [other]: [{ to: me, since: w.day, notes: [['familyFriend', w.day, expect.any(Number), null]] }] });
  expect(w.bonds[other]![0]!.notes[0]![2]).toBeGreaterThan(0);
  expect(w.player!.met[other]).toBe(w.day);
  w.day += 10;
  note(w, other, me, 'dismissed', 77);
  const [bond] = w.bonds[other]!;
  expect(bond!.since).toBe(w.day - 10);
  expect(bond!.notes[1]).toEqual(['dismissed', w.day, expect.any(Number), 77]);
  expect(bond!.notes[1]![2]).toBeLessThan(0);
  expect(checkInvariants(w)).toEqual([]);
});

it('nobody keeps anything in mind of themself, of the dead or of who is not there, nor do they', () => {
  const { w, me, other } = scene();
  w.persons[other]!.deathDay = w.day;
  for (const [from, to] of [[me, me], [other, me], [me, other], [me, 9999], [9999, me]] as const) note(w, from, to, 'hired');
  expect(w.bonds).toEqual({});
});

it('never keeps more than so many notes of one person, nor more than so many people: the weakest go first', () => {
  const { w, me, other } = scene();
  note(w, other, me, 'savedCompany');
  for (let i = 0; i < 2 * MOST_NOTES; i++) note(w, other, me, 'votedWith');
  expect(w.bonds[other]![0]!.notes).toHaveLength(MOST_NOTES);
  expect(w.bonds[other]![0]!.notes.map(([kind]) => kind)).toContain('savedCompany');
  const first = mkPerson(w).id;
  note(w, me, first, 'votedWith');
  w.bonds[me]![0]!.tie = 'friend';
  w.bonds[me]![0]!.tieSince = w.day;
  for (let i = 0; i < MOST_BONDS + 5; i++) note(w, me, mkPerson(w).id, 'votedWith');
  expect(w.bonds[me]).toHaveLength(MOST_BONDS);
  // Who is a friend stays.
  expect(w.bonds[me]!.some(({ to }) => to === first)).toBe(true);
});

it('ends on both sides the day somebody dies, with what was known of them', () => {
  const { w, me, other } = scene();
  const third = mkPerson(w).id;
  note(w, other, me, 'familyFriend');
  note(w, me, other, 'hired');
  note(w, me, third, 'hired');
  w.player!.knownTraits = { [other]: 1, [third]: 2 };
  w.persons[other]!.deathDay = w.day;
  buryDead(w, other);
  expect(w.bonds).toEqual({ [me]: [expect.objectContaining({ to: third })] });
  expect(w.player!.knownTraits).toEqual({ [third]: 2 });
  expect(checkInvariants(w)).toEqual(['the player has met ' + other + ': dead or missing']);
  closeBondsOf(w, third);
  expect(w.bonds).toEqual({});
});
