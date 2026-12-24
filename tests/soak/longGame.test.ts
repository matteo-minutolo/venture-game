/**
 * A game far longer than any other test plays: a small world left alone for 150 years and
 * saved every year, as the game saves it. Its world has already paid out as much money as
 * a full one after some 130 years, more than a number holds to the cent, which once made
 * every save be refused from then on. Minutes long, run by `npm run test:soak`.
 */
import { expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import {
  advanceDays, checkInvariants, createWorld, deserialize, loadDataPack, serialize, transfer, WORLD,
} from '../../src/engine';
import { whole } from './games';

const YEARS = 150;
/** Accounts of nobody: what they are given stays there. */
const IDLE = [3, 4, 5];

it(`a world can be saved and opened again every year for ${YEARS} years`, whole(() => {
  const w = createWorld(loadDataPack(rawFittizioIt), { seed: 7, scale: 0.05 });
  for (const id of IDLE) transfer(w, WORLD, id, 3e15, 'seed');
  for (let year = 1; year <= YEARS; year++) {
    advanceDays(w, 365);
    expect(checkInvariants(w), `year ${year}`).toEqual([]);
    const json = serialize(w);
    expect(serialize(deserialize(json)), `year ${year}`).toBe(json);
  }
  // All the money there is, to the cent: more than a number holds.
  const money = Object.entries(w.cash).reduce((sum, [id, cash]) => (Number(id) > WORLD + 1 ? sum + BigInt(cash) : sum), 0n);
  expect(money).toBeGreaterThan(BigInt(Number.MAX_SAFE_INTEGER));
}), 3_000_000);
