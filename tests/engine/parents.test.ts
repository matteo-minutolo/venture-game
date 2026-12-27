/** The player's parents are among those they know from the start: what they think of them, and what an event changes of it, is told as of anybody else. */
import { expect, it } from 'vitest';
import { note, opinionOf, seenOpinion, setTie, tieWith } from '../../src/engine/bonds';
import { gesturesFor } from '../../src/engine/gestures';
import { checkInvariants } from '../../src/engine/invariants';
import { transfer } from '../../src/engine/ledger';
import { subjectsOf } from '../../src/engine/lifeFits';
import { applyCommand } from '../../src/engine/player';
import { WORLD } from '../../src/engine/types';
import type { Id, World } from '../../src/engine/types';
import { newWorkId } from '../../src/engine/workIds';
import { LOOK, mkPerson, withPlayer } from './helpers';

/** A new game, and one of the living parents. */
const born = () => {
  const w = withPlayer('large');
  transfer(w, WORLD, w.playerId!, 10_000_000_00, 'seed');
  const parent = w.persons[w.playerId!]!.kin!.parents.find((id) => w.persons[id]?.deathDay === null)!;
  return { w, me: w.playerId!, parent };
};
/** An event, settled so, about that person; what it says has changed of what they think, and what it was to do. */
const settled = (w: World, defId: string, personId: Id, option: number, ending: 'good' | 'bad') => {
  const { always, good, bad, base } = w.pack.lifeEvents.find(({ id }) => id === defId)!.options[option]!;
  if (base < 1) w.pack.lifeEvents.find(({ id }) => id === defId)!.options[option]!.base = ending === 'good' ? 0.999999 : 1e-9;
  const id = newWorkId(w);
  w.player!.lifeCards[id] = { id, defId, personId, companyId: null, openedDay: w.day, deadlineDay: w.day + 14, cash: 80_000_00 };
  expect(applyCommand(w, { c: 'answerLife', cardId: id, option })).toEqual({ ok: true });
  const { data } = w.news.filter(({ kind }) => kind === 'lifeSettled').at(-1)!;
  const told = Number(/esteem:(-?\d+)/.exec(String(data.changed ?? ''))?.[1] ?? 0);
  const meant = [...always, ...(data.result === 'bad' ? bad : data.result === 'lent' ? [] : good)].reduce((sum, e) => (e.k === 'opinion' ? sum + e.delta : sum), 0);
  return { told, meant };
};
/** One trait that pleases, two that do not, and none. */
const TRAITS = [['generoso'], ['avido', 'schietto'], []];

it('they have been met on the first day of a new game, and have an opinion that begins from what they are and from character', () => {
  const { w, me, parent } = born();
  for (const id of w.persons[me]!.kin!.parents) expect(w.player!.met[id]).toBe(w.persons[id] === undefined ? undefined : w.day);
  w.persons[parent]!.traits = [];
  const thinks = (traits: string[]) => { w.persons[me]!.traits = traits; return seenOpinion(w, parent)!.value; };
  const { parent: own } = w.pack.params.bonds.kin;
  expect(TRAITS.map(thinks)).toEqual([own + 15, own - 15, own]);
  expect(gesturesFor(w, parent).map(({ how }) => how)).toContain('time');
  expect(checkInvariants(w)).toEqual([]);
});

it('of a game begun before characters, on the day the character is chosen and not before', () => {
  const { w, me, parent } = born();
  w.pack.params.traits.reach = 'player';
  delete w.persons[me]!.traits;
  w.player!.met = {};
  expect(seenOpinion(w, parent)).toBeNull();
  w.day += 100;
  expect(applyCommand(w, { c: 'chooseCharacter', look: LOOK, traits: ['generoso', 'schivo'] })).toEqual({ ok: true });
  expect(w.player!.met[parent]).toBe(w.day);
  expect(seenOpinion(w, parent)!.value).toBeGreaterThan(0);
});

it('the first event about somebody never says the opposite of what it has changed: a parent, or who is met by it', () => {
  let [n, most] = [0, 0];
  const { w: world, me, parent } = born();
  const stranger = mkPerson(world, { traits: [] }).id;
  const ofParents = world.pack.lifeEvents.filter(({ who }) => who.includes('parent'));
  expect(ofParents.length).toBeGreaterThan(5);
  for (const traits of TRAITS) for (const def of ofParents) for (let option = 0; option < def.options.length; option++) for (const ending of ['good', 'bad'] as const) for (const about of [parent, stranger]) {
    const w = structuredClone(world);
    const { trait } = def.options[option]!;
    w.persons[me]!.traits = [...traits, ...(trait === undefined || traits.includes(trait) ? [] : [trait])];
    const { told, meant } = settled(w, def.id, about, option, ending);
    // The good that the hard to like do counts a little less, the bad a little more: the same way, and by no more than that.
    expect(Math.sign(told), `${def.id} ${option} ${ending} ${traits}`).toBe(Math.sign(meant));
    expect(Math.abs(told - meant)).toBeLessThanOrEqual(1 + 0.5 * Math.abs(meant));
    if (meant !== 0) expect(w.player!.met[about]).toBe(w.day);
    n += 1;
    most = Math.max(most, Math.abs(meant));
  }
  expect(n).toBeGreaterThan(200);
  expect(most).toBeGreaterThan(10);
}, 60_000);

it('whatever happens they stay parents: neither friends nor rivals by themselves', () => {
  const { w, me, parent } = born();
  w.persons[me]!.traits = ['avido'];
  for (const kind of ['pushedOut', 'dismissed', 'brokeWord'] as const) note(w, parent, me, kind);
  expect(opinionOf(w, parent, me)).toBeLessThan(-50);
  expect(tieWith(w, parent)).toBeNull();
  // They may teach all the same.
  expect(setTie(w, parent, 'mentor', 'gesture', 'finance')).toBe(true);
});

it('a card that says they have never really talked leaves out who has had an event, or spent time, with the player', () => {
  const { w, me } = born();
  const def = w.pack.lifeEvents.find(({ id }) => id === 'incontroInTreno')!;
  const [one, other, third] = [0, 1, 2].map(() => mkPerson(w, { traits: [], birthDay: w.day - 40 * 366 }).id) as [Id, Id, Id];
  for (const id of [one, other, third]) w.player!.met[id] = w.day;
  const who = () => subjectsOf(w, def).map(({ personId }) => personId).filter((id) => [one, other, third].includes(id!));
  expect(who()).toEqual([one, other, third]);
  w.player!.lifeLast[`giovediSera:${one}`] = w.day;
  note(w, other, me, 'timeTogether');
  expect(who()).toEqual([third]);
});
