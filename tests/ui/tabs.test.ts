import { expect, test, vi } from 'vitest';
import { holdGame, holdNewGame, isHeldElsewhere } from '../../src/ui/tabs';

test('the first tab to take a game keeps it until it lets go', async () => {
  const taken = vi.fn();
  const first = await holdGame('a', taken);
  expect(first).not.toBeNull();
  expect(await holdGame('a')).toBeNull();
  expect(await isHeldElsewhere('a')).toBe(true);
  // Another game is nobody's.
  expect(await isHeldElsewhere('b')).toBe(false);
  first!.release();
  expect(await isHeldElsewhere('a')).toBe(false);
  expect(taken).not.toHaveBeenCalled();
});

test('a game just made is taken at once', async () => {
  const hold = holdNewGame('c', () => {});
  expect(await isHeldElsewhere('c')).toBe(true);
  hold.release();
});

test('of tabs that ask together only one gets the game', async () => {
  for (let i = 0; i < 5; i++) {
    const holds = await Promise.all([holdGame(`d${i}`), holdGame(`d${i}`), holdGame(`d${i}`)]);
    expect(holds.filter((h) => h !== null)).toHaveLength(1);
    holds.forEach((h) => h?.release());
  }
});

test('a tab that wakes up late takes its game back from the one that did not hear it', async () => {
  const taken = vi.fn();
  // The sleeping tab reads the question only once it wakes.
  const asleep = new BroadcastChannel('venture-game/e');
  const heard: { from: string }[] = [];
  asleep.onmessage = (e) => heard.push((e as MessageEvent<{ from: string }>).data);
  const second = await holdGame('e', taken);
  expect(second).not.toBeNull();
  asleep.postMessage({ t: 'held', from: 'x', to: heard[0]!.from });
  await vi.waitFor(() => expect(taken).toHaveBeenCalledTimes(1));
  second!.release();
  asleep.close();
});

test('a tab that has a game can ask whether another has it too', async () => {
  const first = (await holdGame('f'))!;
  expect(await first.isShared()).toBe(false);
  const taken = vi.fn();
  const second = holdNewGame('f', taken);
  expect(await second.isShared()).toBe(true);
  expect(taken).toHaveBeenCalled();
  first.release();
  second.release();
});
