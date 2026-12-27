import { expect, it } from 'vitest';
import { isOfWorlds, machinesFor, MOST_MACHINES, overlapOf, readRequest, sharesOf, tasksOf } from '../../scripts/prove/request';

const read = (request: object, branch = 'prove/x') => readRequest(JSON.stringify(request), branch);
const screen = (...seeds: number[]) => ({ screens: [{ plays: ['prices'], seeds }] });

it('refuses the seeds kept for a final run, wherever they are asked for', () => {
  for (const seed of [531, 560, 561, 590, 661, 690, 801, 830, 1001, 1030, 1031, 1060, 1101, 1130, 1131, 1160, 1161, 1190, 1191, 1220, 1221, 1250, 1251, 1280, 1281, 1310, 1311, 1340, 1341, 1370, 1371, 1400, 1401, 1430, 1431, 1460]) {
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

it('a final run may go in parts, each with a name of its own, that never do the same twice on the same worlds', () => {
  const part = (files: string[] | undefined, branch: string) => read({ finale: true, soak: { firstSeed: 1001, ...(files && { files }) } }, branch);
  const [a, b] = [part(['founders', 'market'], 'prove/finale-1001-a'), part(['jobs'], 'prove/finale-1001-b2')];
  expect(overlapOf(a, b)).toBeNull();
  expect(overlapOf(a, part(['world', 'market'], 'prove/finale-1001-c'))).toBe('tests/soak/market, worlds 1001-1030');
  // The whole suite has all the files in it.
  expect(overlapOf(b, part(undefined, 'prove/finale-1001'))).toContain('tests/soak/jobs');
  expect(overlapOf(a, read({ finale: true, soak: { firstSeed: 531 } }, 'prove/finale-531'))).toBeNull();
  const played = (...seeds: number[]) => read({ finale: true, screens: [{ plays: ['prices'], seeds }] }, 'prove/finale-1001-d');
  expect(overlapOf(played(1001, 1002), played(1002))).toBe('screens, worlds 1002-1002');
  expect(overlapOf(played(1001), a)).toBeNull();
  for (const name of ['finale-1001a', 'finale-10011', 'finale-1002-a', 'finale-1001-']) expect(() => part(['jobs'], `prove/${name}`)).toThrow('must be prove/finale-1001, or that and -a');
  expect(() => read({ soak: { firstSeed: 1 } }, 'prove/finale-1001-a')).toThrow('kept for final runs');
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
  const shares = sharesOf(tasks, () => 1, 3);
  expect(new Set(shares.flat())).toEqual(new Set(tasks));
  expect(shares.flat()).toHaveLength(tasks.length);
  expect(machinesFor(20)).toBe(1);
  expect(machinesFor(2000)).toBe(5);
  expect(machinesFor(100_000)).toBe(MOST_MACHINES);
});

it('knows of which world a game is, to play again those that a mend has changed', () => {
  const worlds = [1407, 1412];
  for (const key of ['careful, medium start + 0, 20 years, seed 1407', 'a world left alone for 50 years, seed 1412', 'x.test.ts > "a" at work, seed 1407, twice']) expect(isOfWorlds(key, worlds), key).toBe(true);
  for (const key of ['careful, medium start + 0, 20 years, seed 1408', 'careful, seed 14070', 'enters after 1407, seed 1', 'a full world stays light and whole for 200 years']) expect(isOfWorlds(key, worlds), key).toBe(false);
  expect(isOfWorlds('careful, seed 1407', [])).toBe(false);
});
