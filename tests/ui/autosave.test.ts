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
          resolve({ data: new ArrayBuffer(1), day, dateIso, netWorth: 0, gameOver: false, ...change });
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
  }, now, fresh);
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

  test('is made on a pause, but at most every 20 seconds', async () => {
    const g = game();
    g.day('2027-02-11');
    g.autosave.paused();
    expect(g.packs).toHaveLength(1);
    await g.packs[0]!.resolve();
    await wait(5000);
    g.day('2027-02-12');
    g.autosave.paused();
    g.autosave.paused();
    expect(g.packs).toHaveLength(1);
    // Not forgotten: it is made as soon as it may.
    await wait(14_900);
    expect(g.packs).toHaveLength(1);
    await wait(200);
    expect(g.packs).toHaveLength(2);
    await g.packs[1]!.resolve();
    await wait(60_000);
    expect(g.packs).toHaveLength(2);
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

  test('does not wait when the quarter changes', async () => {
    const g = game();
    g.day('2027-03-30');
    g.autosave.paused();
    await g.packs[0]!.resolve();
    await wait(1000);
    g.day('2027-04-01');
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
    g.autosave.kept(g.autosave.mark());
    expect(g.autosave.hasUnsaved()).toBe(false);
    g.autosave.acted();
    expect(g.autosave.hasUnsaved()).toBe(true);
    g.autosave.kept(mark);
    expect(g.autosave.hasUnsaved()).toBe(true);
  });
});
