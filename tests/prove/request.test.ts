import { expect, it } from 'vitest';
import { machinesFor, MOST_MACHINES, readRequest, shareOf, tasksOf } from '../../scripts/prove/request';

const read = (request: object, branch = 'prove/x') => readRequest(JSON.stringify(request), branch);
const screen = (...seeds: number[]) => ({ screens: [{ plays: ['prices'], seeds }] });

it('refuses the seeds kept for a final run, wherever they are asked for', () => {
  for (const seed of [531, 560, 561, 590, 661, 690, 801, 830, 1001, 1030, 1031, 1060, 1101, 1130, 1131, 1160, 1161, 1190, 1191, 1220]) {
    expect(() => read(screen(1, seed))).toThrow('kept for a final run');
    expect(() => read({ worlds: { seeds: [seed] } })).toThrow('kept for a final run');
    expect(() => read({ soak: { firstSeed: seed } })).toThrow('kept for a final run');
  }
  // The suite goes on for thirty seeds from the first.
  expect(() => read({ soak: { firstSeed: 502 } })).toThrow('531-560');
  for (const seed of [1, 530, 591, 660, 691, 800, 831, 1000, 1061]) expect(() => read(screen(seed))).not.toThrow();
  expect(() => read({ soak: { firstSeed: 501 } })).not.toThrow();
});

it('spends them only in a final run, on the branch that is named after them', () => {
  const finale = { finale: true, soak: { firstSeed: 531 } };
  expect(read(finale, 'prove/finale-531').finale).toBe(true);
  expect(() => read(finale, 'prove/x')).toThrow('must be prove/finale-531');
  expect(() => read({ soak: { firstSeed: 1 } }, 'prove/finale-531')).toThrow('kept for final runs');
  expect(() => read({ ...finale, soak: { firstSeed: 1 } }, 'prove/finale-531')).toThrow('one reserved range');
  expect(() => read({ ...finale, soak: { firstSeed: 540 } }, 'prove/finale-531')).toThrow('one reserved range');
});

it('refuses what it does not understand, and an empty request', () => {
  expect(() => read({})).toThrow('nothing to run');
  expect(() => read({ ...screen(1), seed: 3 })).toThrow();
  expect(() => read({ ...screen(1), variants: { a: ['--careful'] } })).toThrow();
});

it('hands out every game once, for every variant, and never to more machines than allowed', () => {
  const request = read({ ...screen(1, 2, 3), variants: { a: [], b: ['x.y=1'] }, worlds: { seeds: [1, 2] } });
  const tasks = tasksOf(request, [['flipper', 'stages']]);
  expect(tasks).toHaveLength(2 * 2 * 3 + 2 * 2);
  const shares = [0, 1, 2].map((machine) => shareOf(tasks, machine, 3));
  expect(new Set(shares.flat())).toEqual(new Set(tasks));
  expect(shares.flat()).toHaveLength(tasks.length);
  expect(machinesFor(read(screen(1)), tasksOf(read(screen(1)), [['flipper']]))).toBe(1);
  expect(machinesFor(read({ soak: { firstSeed: 1 } }), [])).toBe(MOST_MACHINES);
  // A file with many more games than the others takes as many by itself.
  expect(machinesFor(read({ soak: { firstSeed: 1, files: ['traits'] } }), [])).toBe(MOST_MACHINES);
  expect(machinesFor(read({ soak: { firstSeed: 1, files: ['market'] } }), [])).toBe(2);
});
