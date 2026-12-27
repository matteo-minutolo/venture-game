/** A world is made with some of its past already in it: whatever is dated then has to hold together, or the game that begins could never be saved. */
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { loadDataPack } from '../../src/engine/datapack';
import { checkInvariants } from '../../src/engine/invariants';
import { deserialize, serialize } from '../../src/engine/save';
import { createWorld } from '../../src/engine/worldgen';

/** Nothing ends before it begins, and it opens again as it was. */
function isSound(seed: number, scale: number): void {
  const w = createWorld(loadDataPack(rawFittizioIt), { seed, scale }), text = serialize(w);
  const early = Object.entries(w.careers).flatMap(([id, posts]) => posts.filter(({ from, to }) => from > to).map(({ companyId, kind }) => `${id}, ${kind} of ${companyId}`));
  expect(early, `seed ${seed}`).toEqual([]);
  expect(checkInvariants(w), `seed ${seed}`).toEqual([]);
  expect(serialize(deserialize(text)), `seed ${seed}`).toBe(text);
}

describe('a new world can be saved and opened again', () => {
  it('also where somebody loses their seat on a board as a holding is laid over the company', () => isSound(318, 0.1), 60_000);

  it('whatever its seed', () => {
    for (let seed = 1; seed <= 20; seed++) isSound(seed, 0.1);
  }, 120_000);
});
