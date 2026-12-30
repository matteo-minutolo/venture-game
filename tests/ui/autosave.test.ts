import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Header } from '../../src/engine/viewTypes';
import { StorageError } from '../../src/storage/saves';
import type { PackedWorld } from '../../src/storage/saves';
import { Autosave } from '../../src/ui/autosave';
import { HEADER } from './helpers';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const at = (dateIso: string, change: Partial<Header> = {}): Header =>
  ({ ...HEADER, dateIso, day: Date.parse(dateIso) / 86_400_000, ...change });

/** A game on the given day, whose client and storage answer when told to. */
function game({ fresh = false, start = '2027-02-10' } = {}) {
  let now = at(start);
  const packs: { resolve(change?: Partial<PackedWorld>): Promise<void>; reject(e: unknown): Promise<void> }[] = [];
  const written: string[] = [];
  const reports: string[] = [];
  let writing: () => Promise<void> = async () => {};
  const autosave = new Autosave({
    pack: () => new Promise((resolve, reject) => {
      const { day, dateIso } = now;
      packs.push({
        resolve: async (change = {}) => {
          resolve({ data: new ArrayBuffer(1), day, dateIso, seed: 9, netWorth: 0, worth: { low: 0, high: 0, exact: true }, cash: 0, monthsInRed: 0, gameOver: false, hasRealNames: false, ...change });
          await vi.advanceTimersByTimeAsync(0);
        },
        reject: async (e) => {
          reject(e as Error);
          await vi.advanceTimersByTimeAsync(0);
        },
      });
    }),
    write: async (p) => {
      await writing();
      written.push(p.dateIso);
    },
    report: (r) => void reports.push(r.phase === 'failed' ? `failed ${r.why}` : r.phase),
  }, now, fresh ? null : 'auto');
  return {
    autosave, packs, written, reports,
    failWith: (error: unknown) => void (writing = () => Promise.reject(error)),
    writeAgain: () => void (writing = async () => {}),
    day(iso: string, change?: Partial<Header>) {
      now = at(iso, change);
      autosave.tick(now);
    },
  };
}
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);

describe('the automatic save', () => {
  test('is made at the start of each quarter, and not on other days', async () => {
    const g = game();
    g.day('2027-03-31');
    expect(g.packs).toHaveLength(0);
    g.day('2027-04-01');
    expect(g.packs).toHaveLength(1);
    await g.packs[0]!.resolve();
    await wait(10_000);
    g.day('2027-06-30');
    expect(g.packs).toHaveLength(1);
    // At high speed the first day itself may never be seen.
    g.day('2027-07-04');
    await g.packs[1]!.resolve();
    expect(g.written).toEqual(['2027-04-01', '2027-07-04']);
    expect(g.reports).toEqual(['saving', 'saved', 'saving', 'saved']);
  });

  test('of a new game is made at once, that of a loaded one waits', () => {
    const fresh = game({ fresh: true });
    fresh.autosave.begin();
    expect(fresh.packs).toHaveLength(1);
    const loaded = game();
    loaded.autosave.begin();
    loaded.autosave.paused();
    expect(loaded.packs).toHaveLength(0);
  });

  test('is made at once on a pause, unless one ended in the last 2 seconds', async () => {
    const g = game();
    g.day('2027-02-11');
    g.autosave.paused();
    expect(g.packs).toHaveLength(1);
    await wait(1000);
    await g.packs[0]!.resolve();
    // Two seconds from its end, not from its start.
    await wait(1500);
    g.autosave.resumed();
    g.day('2027-02-12');
    g.autosave.paused();
    g.autosave.paused();
    expect(g.packs).toHaveLength(1);
    // Not forgotten: it is made as soon as it may.
    await wait(400);
    expect(g.packs).toHaveLength(1);
    await wait(200);
    expect(g.packs).toHaveLength(2);
    await g.packs[1]!.resolve();
    await wait(3000);
    g.autosave.resumed();
    g.day('2027-02-13');
    g.autosave.paused();
    expect(g.packs).toHaveLength(3);
  });

  test('of what is not to be undone is made at once, whether time runs or not, and right after another', async () => {
    const g = game();
    g.autosave.acted();
    g.autosave.atOnce();
    expect(g.packs).toHaveLength(1);
    await g.packs[0]!.resolve();
    g.autosave.acted();
    g.autosave.atOnce();
    expect(g.packs).toHaveLength(2);
    // While one is under way: again, as soon as it is over.
    g.autosave.acted();
    g.autosave.atOnce();
    expect(g.packs).toHaveLength(2);
    await g.packs[1]!.resolve();
    expect(g.packs).toHaveLength(3);
    await g.packs[2]!.resolve();
    expect(g.autosave.hasUnsaved()).toBe(false);
  });

  test('on a pause while one is under way is made once more, after it', async () => {
    const g = game();
    g.day('2027-02-11');
    g.autosave.paused();
    g.day('2027-02-12');
    g.autosave.paused();
    expect(g.packs).toHaveLength(1);
    await g.packs[0]!.resolve();
    await wait(2000);
    expect(g.packs).toHaveLength(2);
    await g.packs[1]!.resolve();
    await wait(60_000);
    expect(g.packs).toHaveLength(2);
    expect(g.autosave.hasUnsaved()).toBe(false);
  });

  test('is made for the days that are heard of only after the pause', async () => {
    const g = game();
    g.autosave.paused();
    expect(g.packs).toHaveLength(0);
    g.day('2027-02-11');
    expect(g.packs).toHaveLength(1);
    await g.packs[0]!.resolve();
    g.autosave.resumed();
    await wait(5000);
    g.day('2027-02-12');
    expect(g.packs).toHaveLength(1);
  });

  test('put off for a quarter counts its 10 seconds from any save made meanwhile', async () => {
    const g = game();
    g.day('2027-04-01');
    await g.packs[0]!.resolve();
    await wait(3000);
    g.day('2027-07-01');
    await wait(6000);
    void g.autosave.leaving();
    await g.packs[1]!.resolve();
    g.day('2027-08-01');
    // Ten seconds from the first save, one from the second.
    await wait(1500);
    expect(g.packs).toHaveLength(2);
    await wait(8600);
    expect(g.packs).toHaveLength(3);
  });

  test('that failed is tried again every 15 seconds while nothing happens, until it goes well', async () => {
    const g = game();
    g.failWith(new StorageError('storageFull'));
    g.day('2027-04-01');
    await g.packs[0]!.resolve();
    for (let n = 1; n <= 3; n++) {
      await wait(14_900);
      expect(g.packs).toHaveLength(n);
      await wait(100);
      expect(g.packs).toHaveLength(n + 1);
      if (n === 3) g.writeAgain();
      await g.packs[n]!.resolve();
    }
    expect(g.reports.filter((r) => r !== 'saving')).toEqual([...Array(3).fill('failed storageFull'), 'saved']);
    await wait(120_000);
    expect(g.packs).toHaveLength(4);
  });

  test('that failed is not tried more often because others are asked for', async () => {
    const g = game();
    g.failWith(new StorageError('storageFull'));
    g.day('2027-02-11');
    g.autosave.paused();
    await g.packs[0]!.resolve();
    await wait(10_000);
    // A pause tries at once: the 15 seconds start again from there.
    g.autosave.paused();
    await g.packs[1]!.resolve();
    await wait(14_900);
    expect(g.packs).toHaveLength(2);
    await wait(200);
    expect(g.packs).toHaveLength(3);
    // Once one goes well by another way, nothing is left to try.
    g.writeAgain();
    await g.packs[2]!.resolve();
    await wait(60_000);
    expect(g.packs).toHaveLength(3);
  });

  test('that failed because nothing can be stored here is not tried again by itself', async () => {
    const g = game();
    g.failWith(new StorageError('unavailable'));
    g.day('2027-04-01');
    await g.packs[0]!.resolve();
    await wait(60_000);
    expect(g.packs).toHaveLength(1);
    expect(g.reports).toEqual(['saving', 'failed storageUnavailable']);
    // The next occasion is taken all the same.
    g.day('2027-07-01');
    expect(g.packs).toHaveLength(2);
  });

  test('that failed is not tried again once the game is closed', async () => {
    const g = game();
    g.failWith(new StorageError('storageFull'));
    g.day('2027-04-01');
    await g.packs[0]!.resolve();
    g.autosave.stop();
    await wait(60_000);
    expect(g.packs).toHaveLength(1);
  });

  // The rule: after any deletion there is soon an automatic save of the present, whatever else is kept.
  describe('after a deletion', () => {
    test('of the automatic save is made again, though a save by hand holds the same moment', async () => {
      const g = game();
      g.day('2027-02-15');
      g.autosave.kept(1, g.autosave.mark());
      g.autosave.dropped('auto');
      expect(g.packs).toHaveLength(1);
      await g.packs[0]!.resolve();
      expect(g.written).toEqual(['2027-02-15']);
      g.autosave.dropped(1);
      expect(g.autosave.hasUnsaved()).toBe(false);
      expect(g.packs).toHaveLength(1);
    });

    test('of the save by hand that alone held the present is made at once, however recent the last', async () => {
      const g = game();
      g.day('2027-04-01');
      await g.packs[0]!.resolve();
      g.day('2027-04-02');
      g.autosave.kept(1, g.autosave.mark());
      g.autosave.dropped(1);
      expect(g.packs).toHaveLength(2);
      await g.packs[1]!.resolve();
      expect(g.written).toEqual(['2027-04-01', '2027-04-02']);
    });

    test('is not forgotten if it could not be made', async () => {
      const g = game();
      const letGo = g.autosave.hold();
      g.autosave.kept(1, g.autosave.mark());
      g.autosave.dropped('auto');
      expect(g.packs).toHaveLength(0);
      letGo();
      g.failWith(new StorageError('storageFull'));
      await g.packs[0]!.resolve();
      g.writeAgain();
      await wait(3000);
      g.autosave.paused();
      expect(g.packs).toHaveLength(2);
      await g.packs[1]!.resolve();
      expect(g.written).toEqual(['2027-02-10']);
    });
  });

  test('knows the day of the last save there still is', async () => {
    const g = game();
    const day = (iso: string) => Date.parse(iso) / 86_400_000;
    expect(g.autosave.lastDay()).toBe(day('2027-02-10'));
    g.day('2027-02-12');
    g.autosave.kept(3, g.autosave.mark());
    g.day('2027-02-14');
    expect(g.autosave.lastDay()).toBe(day('2027-02-12'));
    g.autosave.dropped(3);
    expect(g.autosave.lastDay()).toBe(day('2027-02-10'));
    expect(game({ fresh: true }).autosave.lastDay()).toBeNull();
  });

  test('on a pause is not repeated if nothing has happened since', async () => {
    const g = game();
    g.day('2027-02-11');
    g.autosave.paused();
    await g.packs[0]!.resolve();
    await wait(30_000);
    g.autosave.paused();
    expect(g.packs).toHaveLength(1);
    // Something the player did counts, though no day has passed.
    g.autosave.acted();
    g.autosave.paused();
    expect(g.packs).toHaveLength(2);
  });

  test('at one month a second is made every 10 seconds, though quarters are shorter', async () => {
    const g = game({ start: '2027-01-01' });
    const started: number[] = [];
    let seen = 0;
    for (let ms = 100; ms <= 65_000; ms += 100) {
      await wait(100);
      g.day(new Date(Date.UTC(2027, 0, 1) + (ms / 1000) * 30 * 86_400_000).toISOString().slice(0, 10));
      if (g.packs.length > seen) {
        started.push(ms);
        await g.packs[seen++]!.resolve();
      }
    }
    expect(started.length).toBe(7);
    for (let i = 1; i < started.length; i++) {
      expect(started[i]! - started[i - 1]!).toBeGreaterThanOrEqual(10_000);
      expect(started[i]! - started[i - 1]!).toBeLessThanOrEqual(10_200);
    }
  });

  test('at full speed is made at most once in 10 seconds, and never forgotten', async () => {
    const g = game({ start: '2027-01-01' });
    const quarters = ['-01-01', '-04-01', '-07-01', '-10-01'];
    for (let i = 1; i < 100; i++) {
      g.day(`${2027 + Math.floor(i / 4)}${quarters[i % 4]}`);
      const last = g.packs.at(-1);
      if (last !== undefined) await last.resolve();
      await wait(300);
    }
    // Just under 30 seconds of play.
    expect(g.packs.length).toBe(3);
    // Time stops by itself, without a word to the autosave: the last quarter is still saved.
    await wait(10_000);
    expect(g.packs.length).toBe(4);
    await g.packs[3]!.resolve();
    expect(g.written.at(-1)).toBe('2051-10-01');
  });

  test('starts again when the save that held the game is deleted', async () => {
    const g = game();
    expect(g.autosave.hasUnsaved()).toBe(false);
    g.autosave.dropped('auto');
    expect(g.autosave.hasUnsaved()).toBe(true);
    expect(g.packs).toHaveLength(1);
    await g.packs[0]!.resolve();
    expect(g.autosave.hasUnsaved()).toBe(false);
    // Another place that held it no longer counts either.
    g.autosave.acted();
    g.autosave.kept(1, g.autosave.mark());
    expect(g.autosave.hasUnsaved()).toBe(false);
    g.autosave.dropped(2);
    expect(g.autosave.hasUnsaved()).toBe(false);
    g.autosave.dropped(1);
    expect(g.autosave.hasUnsaved()).toBe(true);
    void g.autosave.leaving();
    expect(g.packs).toHaveLength(2);
  });

  test('waits for its 10 seconds when the quarter changes', async () => {
    const g = game();
    g.day('2027-03-30');
    g.autosave.paused();
    await g.packs[0]!.resolve();
    await wait(1000);
    g.day('2027-04-01');
    expect(g.packs).toHaveLength(1);
    await wait(9000);
    expect(g.packs).toHaveLength(2);
  });

  test('asked for while another is under way is made once, after it', async () => {
    const g = game();
    g.day('2027-04-01');
    for (const day of ['2027-07-01', '2027-10-01', '2028-01-01']) g.day(day);
    g.autosave.leaving();
    expect(g.packs).toHaveLength(1);
    await g.packs[0]!.resolve();
    expect(g.packs).toHaveLength(2);
    await g.packs[1]!.resolve();
    expect(g.packs).toHaveLength(2);
    expect(g.written).toEqual(['2027-04-01', '2028-01-01']);
  });

  test('is made at once when the player leaves, who can wait for it', async () => {
    const g = game();
    g.day('2027-02-11');
    g.autosave.paused();
    await g.packs[0]!.resolve();
    g.day('2027-02-12');
    let left = false;
    void g.autosave.leaving().then(() => (left = true));
    expect(g.packs).toHaveLength(2);
    await wait(0);
    expect(left).toBe(false);
    await g.packs[1]!.resolve();
    expect(left).toBe(true);
  });

  test('is never made once the game is over', async () => {
    const g = game();
    g.day('2027-04-01', { gameOver: true });
    g.autosave.paused();
    void g.autosave.leaving();
    expect(g.packs).toHaveLength(0);

    // Nor if it ends between the day that asked for the save and the one that is saved.
    const late = game();
    late.day('2027-04-01');
    await late.packs[0]!.resolve({ gameOver: true });
    expect(late.written).toEqual([]);
    expect(late.reports).toEqual(['saving', 'idle']);
  });

  test('is made once of a story that has come to its end, which is there to be read again', async () => {
    const g = game();
    g.day('2027-04-01', { gameOver: true, ended: true });
    expect(g.packs).toHaveLength(1);
    await g.packs[0]!.resolve({ gameOver: true, ended: true });
    expect(g.written).toHaveLength(1);
    g.day('2027-07-01', { gameOver: true, ended: true });
    g.autosave.paused();
    void g.autosave.leaving();
    expect(g.packs).toHaveLength(1);
  });

  test('is never made of a broken world', async () => {
    const g = game();
    g.day('2027-04-01');
    g.autosave.stop();
    await g.packs[0]!.reject(new Error('the simulation has stopped'));
    g.day('2027-07-01');
    await wait(60_000);
    expect(g.packs).toHaveLength(1);
    expect(g.written).toEqual([]);
    expect(g.reports).toEqual(['saving', 'idle']);
  });

  test('waits while the player is choosing whether to go back to it', async () => {
    const g = game();
    const letGo = g.autosave.hold();
    g.day('2027-04-01');
    expect(g.packs).toHaveLength(0);
    letGo();
    expect(g.packs).toHaveLength(1);
  });

  test('that fails says why, and is tried again the next time', async () => {
    const g = game();
    g.failWith(new StorageError('storageFull'));
    g.day('2027-04-01');
    await g.packs[0]!.resolve();
    expect(g.reports).toEqual(['saving', 'failed storageFull']);
    expect(g.autosave.hasUnsaved()).toBe(true);
    g.writeAgain();
    await wait(10_000);
    g.day('2027-07-01');
    await g.packs[1]!.resolve();
    expect(g.reports.slice(2)).toEqual(['saving', 'saved']);
    expect(g.autosave.hasUnsaved()).toBe(false);
  });

  test('knows what a save by hand has kept already', () => {
    const g = game();
    expect(g.autosave.hasUnsaved()).toBe(false);
    g.day('2027-02-12');
    expect(g.autosave.hasUnsaved()).toBe(true);
    const mark = g.autosave.mark();
    g.autosave.kept(1, g.autosave.mark());
    expect(g.autosave.hasUnsaved()).toBe(false);
    g.autosave.acted();
    expect(g.autosave.hasUnsaved()).toBe(true);
    g.autosave.kept(1, mark);
    expect(g.autosave.hasUnsaved()).toBe(true);
  });
});
