import 'fake-indexeddb/auto';
import { expect, test } from 'vitest';
import { createGame } from '../../src/storage/saves';
import { Keeper } from '../../src/ui/keeper';
import { OpenElsewhereError } from '../../src/ui/refusals';

test('of two tabs that both have a game, the one that gave way leaves the other alone', async () => {
  const { id } = await createGame('g');
  let gaveWay = 0;
  const right = Keeper.ofNew('g', () => void gaveWay++);
  // Both think they have it, as when one was asleep while the other asked.
  const [a, b] = await twoOf(id);
  expect(await b.isShared()).toBe(true);
  expect(b.isTaken).toBe(true);
  // The rightful one asks before deleting something: nobody contests the game any more.
  expect(await a.isShared()).toBe(false);
  expect(a.isTaken).toBe(false);
  const packed = { data: new ArrayBuffer(1), day: 0, dateIso: '2027-01-01', seed: 9, netWorth: 0, worth: { low: 0, high: 0, exact: true }, cash: 0, monthsInRed: 0, gameOver: false, hasRealNames: false };
  await expect(a.write(1, packed, '')).resolves.toMatchObject({ slot: 1 });
  await expect(b.write(1, packed, '')).rejects.toThrow(OpenElsewhereError);
  expect(gaveWay).toBe(0);
  for (const k of [a, b, right]) k.release();
});

/** Two keepers of one game: the second asks while the first cannot hear. */
async function twoOf(id: string): Promise<[Keeper, Keeper]> {
  const Real = globalThis.BroadcastChannel;
  const a = await Keeper.of('g', id, () => {});
  // A channel of its own for the asking, and the real one from then on.
  let deaf = true;
  globalThis.BroadcastChannel = class extends Real {
    override postMessage(m: unknown): void {
      if (!deaf) super.postMessage(m);
    }
  };
  const b = await Keeper.of('g', id, () => {});
  deaf = false;
  globalThis.BroadcastChannel = Real;
  return [a, b];
}
