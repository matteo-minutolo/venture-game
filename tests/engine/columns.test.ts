/** Saves write accounts by columns and careers by rows: shorter, and the same world once opened. */
import { beforeAll, describe, expect, it } from 'vitest';
import { setExtra, unpackColumns } from '../../src/engine/columns';
import { prunePeople, rememberDeath } from '../../src/engine/memory';
import { createPerson } from '../../src/engine/people';
import { deserialize, SaveError, serialize } from '../../src/engine/save';
import { advanceDays } from '../../src/engine/tick';
import type { World } from '../../src/engine/types';
import { mkPerson, smallWorld, withPlayer } from './helpers';

/* eslint-disable @typescript-eslint/no-explicit-any -- the text of a save has no type */
describe('a save', () => {
  let w: World;
  let text: string;
  beforeAll(() => {
    w = smallWorld(701, 0.1);
    advanceDays(w, 800);
    text = serialize(w);
  }, 60_000);

  it('opens as the world it was, key by key and in the same order', () => {
    expect(Object.keys(w.past).length).toBeGreaterThan(0);
    expect(Object.keys(w.careers).length).toBeGreaterThan(0);
    expect(JSON.stringify(deserialize(text))).toBe(JSON.stringify(w));
    expect(serialize(deserialize(text))).toBe(text);
  });

  it('says nothing of the places that people have for what only some of them do, nor in which order it came', () => {
    const one = deserialize(text), ids = Object.keys(one.persons).map(Number), fields = (id: number) => Object.keys(one.persons[id]!).join();
    // All with the same fields, whatever they have in them, or the engine would be slower to read of anybody.
    expect(new Set([...ids, createPerson(one).id].map(fields)).size).toBe(1);
    const [some, other] = ids as [number, number];
    const kin = { parents: [], partners: [], children: [] };
    setExtra(one.persons[some]!, 'wed', { to: other, day: one.day });
    setExtra(one.persons[some]!, 'kin', kin);
    setExtra(one.persons[other]!, 'kin', kin);
    setExtra(one.persons[other]!, 'wed', { to: some, day: one.day });
    const written = [some, other].map((id) => (JSON.parse(serialize(one)) as { persons: Record<string, unknown[]> }).persons[id]!.at(-1) as object);
    expect(written.map((extra) => Object.keys(extra).filter((key) => key === 'kin' || key === 'wed'))).toEqual([['kin', 'wed'], ['kin', 'wed']]);
    setExtra(one.persons[some]!, 'wed', undefined);
    expect([fields(some) === fields(other), serialize(one).includes('undefined'), JSON.stringify(one.persons[some])]).toEqual([true, false, expect.not.stringContaining('"wed"')]);
  });

  it('is shorter than the world written plainly, and leaves the world as it was', () => {
    const before = JSON.stringify(w);
    serialize(w);
    expect(JSON.stringify(w)).toBe(before);
    expect(text.length).toBeLessThan(0.85 * before.length);
  });

  it('opens just the same if it is written plainly', () => {
    expect(JSON.stringify(deserialize(JSON.stringify(w)))).toBe(JSON.stringify(w));
  });

  it('keeps accounts that skip a month as they are', () => {
    const copy: World = structuredClone(w);
    const c = Object.values(copy.companies).find(({ history }) => history.length > 10)!;
    c.history.splice(4, 1);
    const raw = JSON.parse(serialize(copy));
    expect(raw.companies[c.id].history).toEqual(c.history);
    expect(JSON.stringify(deserialize(serialize(copy)))).toBe(JSON.stringify(copy));
  });

  it.each<[string, (raw: any, id: number) => void]>([
    ['a column shorter than the others', (raw, id) => raw.companies[id].history.cash.pop()],
    ['no column at all', (raw, id) => delete raw.companies[id].history.profit],
    ['a figure that is not one', (raw, id) => (raw.companies[id].history.revenue[3] = 'molto')],
    ['no first day', (raw, id) => delete raw.companies[id].history.from],
    ['a person not written whole', (raw) => (Object.values(raw.persons) as unknown[][]).find((row) => row.length === 12)!.pop()],
    ['a family not written whole', (raw) => (Object.values(raw.families) as unknown[][])[0]!.pop()],
    ['a family of nobody knows whom', (raw) => ((Object.values(raw.families) as unknown[][])[0]![1] = 'tutti')],
    ['a dead person not written whole', (raw) => (Object.values(raw.past) as unknown[][])[0]!.shift()],
  ])('is refused with %s', (_, damage) => {
    const raw = JSON.parse(text);
    damage(raw, w.companyIds.find((id) => w.companies[id]!.history.length > 10)!);
    expect(() => deserialize(JSON.stringify(raw))).toThrow(SaveError);
  });
});

it.each<[string, unknown]>([
  ['nothing', null], ['a word', 'x'], ['half a row', [1, 'Alfa', 'ceo']], ['a post of no kind', [1, 'Alfa', 'king', null, 0, 1, 1]],
  ['a day that is not one', [1, 'Alfa', 'ceo', null, 0, 'ieri', 1]], ['no name', [1, null, 'ceo', null, 0, 1, 1]],
])('a save with %s among the posts of somebody is refused, alive or dead', (_, post) => {
  const w = withPlayer('modest');
  const dead = mkPerson(w, { repIndustry: 0.7, deathDay: w.day });
  w.careers[w.playerId!] = [{ companyId: 1, companyName: 'Alfa', kind: 'ceo', area: null, from: 0, to: 1, major: true }];
  rememberDeath(w, dead.id, null, ['famous'], w.careers[w.playerId!]);
  prunePeople(w);
  expect(() => deserialize(serialize(w))).not.toThrow();
  for (const spoil of [(raw: any) => raw.past[dead.id].find((part: unknown) => Array.isArray(part)).push(post), (raw: any) => raw.careers[w.playerId!].push(post)]) {
    const raw = JSON.parse(serialize(w));
    spoil(raw);
    expect(() => deserialize(JSON.stringify(raw))).toThrow(SaveError);
  }
});

it('leaves what is not there, or is no world at all, to the checks that follow', () => {
  for (const raw of [{}, { companies: [], past: null, careers: 3 }, { companies: { 1: null }, past: { 1: 'x' }, careers: { 1: {} } }]) {
    const before = JSON.stringify(raw);
    unpackColumns(raw as any);
    expect(JSON.stringify(raw)).toBe(before);
  }
  const w = withPlayer('modest');
  expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
});
/* eslint-enable @typescript-eslint/no-explicit-any */
