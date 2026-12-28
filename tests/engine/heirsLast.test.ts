/** Who inherits where no will says it goes on being who it was: whatever the world forgets, and whoever marries, in a game of before too. */
import { readdirSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, it } from 'vitest';
import { applyCommand } from '../../src/engine/commands';
import { setExtra } from '../../src/engine/columns';
import { divide } from '../../src/engine/estate';
import { beginWedding } from '../../src/engine/household';
import { foundOf, kinOf, relationOf } from '../../src/engine/kin';
import { transfer } from '../../src/engine/ledger';
import { forgetDistant } from '../../src/engine/relatives';
import { deserialize, serialize } from '../../src/engine/save';
import { advanceDays } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import { familyView, storyView, treeView } from '../../src/engine/views';
import type { Id, World } from '../../src/engine/types';
import { addFamily, mkPerson, smallWorld, withPlayer } from './helpers';

/** By whom, and how much of all the cash: as if they had died today. */
const parts = (w: World) => {
  const all = divide(w, w.playerId!), total = all.reduce((sum, { value }) => sum + value, 0);
  return all.map(({ personId, value }) => [personId, Math.round((1000 * value) / total)]).sort(([a], [b]) => a! - b!);
};
const aged = (w: World, years: number) => { w.persons[w.playerId!]!.birthDay = w.day - years * 366; };

it('of two found to come from who is played, in a save of version 12, each has half of it for ten years, though they marry and have children', () => {
  const folder = new URL('../fixtures/', import.meta.url), [name] = readdirSync(folder).filter((one) => one.startsWith('v12-'));
  const w = deserialize(gunzipSync(readFileSync(new URL(name!, folder))).toString('utf8')), me = w.playerId!;
  setExtra(w.persons[me]!, 'kin', { parents: [], partners: [], children: [] });
  w.dynasty!.grace = {};
  aged(w, 100);
  advanceDays(w, 35);
  // Asked before anybody has been found, and of the same world: whoever comes is there all the same.
  expect(foundOf(w, me)).toEqual([]);
  expect(applyCommand(w, { c: 'recogniseHeirs', names: [{ firstName: 'Bianca', sex: 'f' }, { firstName: 'Ugo', sex: 'm' }] })).toEqual({ ok: true });
  const found = Object.values(w.persons).filter(({ kin }) => kin?.from === me).map(({ id }) => id);
  expect(parts(w)).toEqual(found.map((id) => [id, 500]));
  const all = foundOf(w, me);
  expect(all).toEqual(expect.arrayContaining(found));
  // Everybody there is, alive and dead, is read once for all the times it is asked.
  let reads = 0;
  const watched = { ...w, persons: new Proxy(w.persons, { ownKeys: (all) => { reads++; return Reflect.ownKeys(all); } }) };
  for (let i = 0; i < 20; i++) expect(foundOf(watched, me)).toEqual(all);
  expect(reads).toBe(1);
  // They stand in Casa, on their own, and in the tree under who joins them to the player; and are descendants everywhere.
  expect(familyView(w, me)!.found.map(({ person: { id }, relation, isHome }) => [id, relation, isHome])).toEqual(found.map((id) => [id, 'descendant', false]));
  const nodes = new Map(treeView(w, me, me, 4)!.nodes.map((one) => [one.id, one]));
  for (const id of found) {
    const above = nodes.get(id)!.parents;
    expect(above).toHaveLength(1);
    expect(nodes.get(above[0]!)!.parents).toEqual([me]);
    expect([nodes.get(id)!.generation, nodes.get(id)!.relation]).toEqual([-2, 'descendant']);
  }
  let hasWed = false;
  for (let year = 0; year < 10; year++) {
    // Of an age at which nobody dies: it is not about them.
    aged(w, 45);
    setExtra(w.persons[me]!, 'ills', undefined);
    advanceDays(w, 365);
    expect(w.playerId).toBe(me);
    transfer(w, WORLD, me, 1_000_000_00, 'seed');
    // Nobody of them can be kept from dying: whoever has gone is no failure of the rule.
    if (found.some((id) => w.persons[id]?.deathDay !== null)) break;
    expect(parts(w), `year ${year}`).toEqual(found.map((id) => [id, 500]));
    expect(found.map((id) => relationOf(w, me, id))).toEqual(['descendant', 'descendant']);
    hasWed ||= found.some((id) => kinOf(w, id).partners.length > 0);
  }
  // Not by when it is asked: opened again, or with one of them dead, it is the same.
  expect(foundOf(deserialize(serialize(w)), me)).toEqual(foundOf(w, me));
  // It was a wedding that broke it.
  if (!hasWed) beginWedding(w, found[0]!, mkPerson(w).id);
  expect(parts(w)).toEqual(found.map((id) => [id, 500]));
  // And once nobody remembers the parent they had in common.
  delete w.past[kinOf(w, found[0]!).parents[0]!];
  expect(parts(w)).toEqual(found.map((id) => [id, 500]));
  // And after the death they are still what they were to who has gone, in the book as well.
  w.persons[me]!.deathDay = w.day + 1;
  advanceDays(w, 1);
  const heir = w.passing!.playable[0]!;
  expect(applyCommand(w, { c: 'chooseHeir', personId: heir })).toEqual({ ok: true });
  expect(relationOf(w, me, heir)).toBe('descendant');
  expect(storyView(w, heir)!.chapters[1]!.relation).toBe('descendant');
}, 120_000);

it('nobody forgets the dead by whom alone somebody alive is a relative', () => {
  const w = withPlayer('large', { world: smallWorld(5, 0.02) }), { son, daughter } = addFamily(w), me = w.playerId!;
  const kin = (parents: Id[]) => { const { id } = mkPerson(w, { familyId: w.persons[me]!.familyId, birthDay: w.day - 30 * 366 }); setExtra(w.persons[id]!, 'kin', { parents, partners: [], children: [] }); return id; };
  void [son, daughter];
  // A cousin twice removed, by a chain of the dead of long ago: brother of the grandfather, his son, and she.
  const [father] = kinOf(w, me).parents;
  const chain = [70, 71, 72].map((n) => 1_900_000_000 + n);
  const dead = (id: Id, parentIds: Id[], childIds: Id[]) => { w.past[id] = { id, firstName: 'Avo', lastName: 'Bruni', sex: 'm', birthDay: w.day - 140 * 366, deathDay: w.day - 60 * 366, familyId: w.persons[me]!.familyId, parentIds, spouseIds: [], childIds, posts: [], wealth: null, fame: 0, why: ['kin'] }; };
  const last = kin([chain[2]!]);
  const old = w.persons[father!] ?? w.past[father!];
  expect(old).toBeDefined();
  if (w.persons[father!] !== undefined) setExtra(w.persons[father!]!, 'kin', { ...kinOf(w, father!), parents: [chain[0]!] });
  else w.past[father!]!.parentIds = [chain[0]!];
  dead(chain[0]!, [], [father!, chain[1]!]);
  dead(chain[1]!, [chain[0]!], [chain[2]!]);
  dead(chain[2]!, [chain[1]!], [last]);
  const relation = relationOf(w, me, last);
  forgetDistant(w);
  expect(chain.map((id) => w.past[id]!.why)).toEqual([['kin'], ['kin'], ['kin']]);
  expect(relationOf(w, me, last)).toBe(relation);
}, 60_000);
