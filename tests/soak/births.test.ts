/** Worlds of the size that is played, on the day they are made: each can be saved, and opens again as it was. About one in thirty could not (54 and 59 among them), for what is dated before the first day. */
import { expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { checkInvariants, createWorld, deserialize, loadDataPack, serialize } from '../../src/engine';
import { whole } from './games';
import { soakSeeds } from './players';

it.each([...soakSeeds(30), 54, 59])('a new world can be saved and opened again (seed %i)', (seed) => whole(() => {
  const w = createWorld(loadDataPack(rawFittizioIt), { seed, scale: 1 }), text = serialize(w);
  expect(checkInvariants(w)).toEqual([]);
  expect(serialize(deserialize(text))).toBe(text);
})(), 120_000);
