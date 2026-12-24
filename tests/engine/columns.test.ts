/** Saves write accounts by columns and careers by rows: shorter, and the same world once opened. */
import { beforeAll, describe, expect, it } from 'vitest';
import { unpackColumns } from '../../src/engine/columns';
import { deserialize, SaveError, serialize } from '../../src/engine/save';
import { advanceDays } from '../../src/engine/tick';
import type { World } from '../../src/engine/types';
import { smallWorld, withPlayer } from './helpers';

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
  ])('is refused with %s', (_, damage) => {
    const raw = JSON.parse(text);
    damage(raw, w.companyIds.find((id) => w.companies[id]!.history.length > 10)!);
    expect(() => deserialize(JSON.stringify(raw))).toThrow(SaveError);
  });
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
