import { expect, test } from 'vitest';
import { CrisisWatch } from '../../src/ui/crisis';
import type { CrisisNote, KeptSave } from '../../src/ui/crisis';
import { HEADER } from './helpers';

const save = (dateIso: string): KeptSave => ({ data: new ArrayBuffer(1), dateIso, savedAt: Date.parse(dateIso) });

/** A game whose months in the red are set by hand, with some free places. */
function game({ places = 5, months = 0, first = save('2027-01-01') as KeptSave | null } = {}) {
  let now = months;
  const kept: string[] = [];
  const notes: CrisisNote[] = [];
  const watch = new CrisisWatch({
    months: async () => now,
    keep: async ({ dateIso }) => {
      if (kept.length >= places) return false;
      kept.push(dateIso);
      return true;
    },
    report: (note) => void notes.push(note),
  }, { months, save: first });
  return {
    kept, notes, watch,
    /** A day passes with this much cash, and this many month ends in the red behind. */
    async day(cash: number, inTheRed: number) {
      now = inTheRed;
      watch.tick({ ...HEADER, cash });
      await new Promise((resolve) => setTimeout(resolve));
    },
  };
}

test('the save from before the crisis is kept once, at the first month end in the red', async () => {
  const g = game();
  g.watch.saved({ cash: 100 }, save('2027-04-01'));
  await g.day(-50, 0);
  // Already in the red, though no month has ended yet: not one to go back to.
  g.watch.saved({ cash: -50 }, save('2027-07-01'));
  expect(g.kept).toEqual([]);
  await g.day(-60, 1);
  await g.day(-70, 1);
  await g.day(-80, 2);
  expect(g.kept).toEqual(['2027-04-01']);
});

test('a second crisis keeps another, from after the first', async () => {
  const g = game();
  await g.day(-10, 1);
  // Money comes in, but the crisis is over only when a month ends well.
  g.watch.saved({ cash: 10 }, save('2027-04-01'));
  await g.day(10, 1);
  await g.day(-10, 2);
  expect(g.kept).toEqual(['2027-01-01']);
  await g.day(10, 0);
  g.watch.saved({ cash: 10 }, save('2027-07-01'));
  await g.day(-10, 1);
  expect(g.kept).toEqual(['2027-01-01', '2027-07-01']);
});

test('without a free place says so, until the crisis is over', async () => {
  const g = game({ places: 0 });
  await g.day(-10, 1);
  await g.day(-10, 2);
  expect(g.kept).toEqual([]);
  expect(g.notes).toEqual(['noPlace']);
  await g.day(10, 0);
  expect(g.notes).toEqual(['noPlace', null]);
});

test('a game opened in the middle of a crisis keeps nothing for it', async () => {
  const g = game({ months: 1 });
  await g.day(-10, 2);
  expect(g.kept).toEqual([]);
  await g.day(10, 0);
  g.watch.saved({ cash: 10 }, save('2027-07-01'));
  await g.day(-10, 1);
  expect(g.kept).toEqual(['2027-07-01']);
});

test('without a save from before there is nothing to keep, nor to say', async () => {
  const g = game({ first: null });
  await g.day(-10, 1);
  expect(g.kept).toEqual([]);
  expect(g.notes).toEqual([]);
});
