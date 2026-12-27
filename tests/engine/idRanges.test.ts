/** The ids that are not the world's have ranges of their own, which neither meet nor go beyond what a browser keeps as a small whole number. */
import { expect, it } from 'vitest';
import { GREAT_FROM, GREAT_TO, isKinId, KIN_FROM, KIN_TO, newKinId } from '../../src/engine/kinIds';
import { toFamilies } from '../../src/engine/migrations/family';
import { deserialize, serialize } from '../../src/engine/save';
import { addFamily, mkWorld, withPlayer } from './helpers';

/** Beyond this browsers keep a number as a fraction: Node, where the engine is measured, only from twice as much on. */
const SMALL = 2 ** 30;
/** Of holdings, which come later: kept free, and the same in every version. */
const HOLDINGS: [number, number] = [900_000_000, 950_000_000];
const RANGES: [number, number][] = [HOLDINGS, [KIN_FROM, KIN_TO], [GREAT_FROM, GREAT_TO]];

it('ranges are one after the other, small enough for a browser and far above the ids of the world', () => {
  expect(RANGES.flat()).toEqual(RANGES.flat().sort((a, b) => a - b));
  for (const [from, to] of RANGES) expect([Number.isInteger(from), from < to, to <= SMALL]).toEqual([true, true, true]);
  // The largest world there may be takes a little more than a million ids a year.
  expect(RANGES[0]![0]).toBeGreaterThan(700 * 1_200_000);
});

it('whoever comes into the world for a family has an id of theirs, and keeps it in a save', () => {
  const w = withPlayer('large'), { spouse, former, daughter, son } = addFamily(w);
  const theirs = [former, spouse, son, daughter];
  expect(theirs.every(isKinId)).toBe(true);
  const again = deserialize(serialize(w));
  expect(theirs.map((id) => again.persons[id]!.id)).toEqual(theirs);
  expect(newKinId(again)).toBe(w.dynasty!.nextKinId);
});

it('a game of before begins from the same id', () => {
  const w = withPlayer('large', { world: mkWorld(3) });
  const { weights, years } = w.pack.params.bonds;
  const old = { ...w, pack: { ...w.pack, params: { ...w.pack.params, bonds: { ...w.pack.params.bonds, weights, years } } } };
  expect((toFamilies(old) as { dynasty: { nextKinId: number } }).dynasty.nextKinId).toBe(KIN_FROM);
});
